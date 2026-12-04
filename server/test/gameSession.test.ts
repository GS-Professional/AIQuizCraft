import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameSession } from '../src/game/GameSession';
import { GameError } from '../src/utils/errors';
import { makeQuiz } from './helpers';

const COUNTDOWN = 3000;

function setup(questionCount = 3, maxPlayers = 100) {
  const session = new GameSession('123456', 'super-secret-host-key', makeQuiz(questionCount, 10), {
    maxPlayers,
    countdownMs: COUNTDOWN,
  });
  const changes: string[] = [];
  session.on('change', (scope) => changes.push(scope.type));
  return { session, changes };
}

/** Move from lobby/leaderboard into the answering phase of the next question. */
function toQuestion(session: GameSession) {
  session.next();
  expect(session.phase).toBe('countdown');
  vi.advanceTimersByTime(COUNTDOWN);
  expect(session.phase).toBe('question');
}

describe('GameSession', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('verifies the host key in constant time', () => {
    const { session } = setup();
    expect(session.verifyHostKey('super-secret-host-key')).toBe(true);
    expect(session.verifyHostKey('wrong')).toBe(false);
  });

  it('enforces unique nicknames, capacity and bans', () => {
    const { session } = setup(3, 2);
    const { player: alice } = session.addPlayer('Alice');
    expect(() => session.addPlayer('alice')).toThrow('already taken');
    session.addPlayer('Bob');
    expect(() => session.addPlayer('Carol')).toThrow('full');

    session.removePlayer(alice.id, true);
    expect(() => session.addPlayer('Alice', alice.id)).toThrow('removed');
    // Nickname is free again after removal
    expect(() => session.addPlayer('Alice')).not.toThrow();
  });

  it('reconnects an existing player by id without creating a duplicate', () => {
    const { session } = setup();
    const { player } = session.addPlayer('Alice');
    session.setConnection(player.id, false);
    const again = session.addPlayer('Whatever', player.id);
    expect(again.reconnected).toBe(true);
    expect(again.player.nickname).toBe('Alice');
    expect(session.players.size).toBe(1);
  });

  it('cannot start without players', () => {
    const { session } = setup();
    expect(() => session.next()).toThrow(GameError);
  });

  it('runs a full game: countdown → question → reveal → leaderboard → finished', () => {
    const { session } = setup(2);
    const finished = vi.fn();
    session.on('finished', finished);
    const { player: alice } = session.addPlayer('Alice');
    const { player: bob } = session.addPlayer('Bob');

    // Q1 (correct = 0)
    toQuestion(session);
    expect(session.playerView(alice.id)!.question).not.toHaveProperty('correctIndex');
    vi.advanceTimersByTime(1000);
    session.submitAnswer(alice.id, { questionIndex: 0, optionIndex: 0 });
    expect(session.phase).toBe('question');
    vi.advanceTimersByTime(4000);
    session.submitAnswer(bob.id, { questionIndex: 0, optionIndex: 2 });

    // Everyone answered → ends early
    expect(session.phase).toBe('reveal');
    expect(alice.score).toBe(950); // 1s of 10s → 1000 * (1 - 0.1/2)
    expect(bob.score).toBe(0);
    expect(session.hostView().distribution).toEqual([1, 0, 1, 0]);
    expect(session.playerView(bob.id)!.lastResult).toMatchObject({ answered: true, correct: false, correctIndex: 0 });

    session.next();
    expect(session.phase).toBe('leaderboard');
    expect(session.hostView().leaderboard.map((e) => e.nickname)).toEqual(['Alice', 'Bob']);
    expect(session.playerView(bob.id)!.gapToNext).toEqual({ nickname: 'Alice', points: 950 });

    // Q2 (correct = 1) — nobody answers, timer expires
    toQuestion(session);
    vi.advanceTimersByTime(10_000);
    expect(session.phase).toBe('reveal');
    expect(alice.streak).toBe(0);

    session.next(); // last question → finished
    expect(session.phase).toBe('finished');
    expect(finished).toHaveBeenCalledOnce();
    const report = session.report!;
    expect(report.questionsPlayed).toBe(2);
    expect(report.leaderboard[0]).toMatchObject({ rank: 1, nickname: 'Alice', score: 950, correctCount: 1 });
    expect(report.questions[0]).toMatchObject({ answeredCount: 2, correctCount: 1, accuracy: 0.5 });
    expect(report.questions[1]).toMatchObject({ answeredCount: 0, correctCount: 0, accuracy: 0 });
    expect(() => session.next()).toThrow('over');
  });

  it('rejects late, duplicate, wrong-question and out-of-range answers', () => {
    const { session } = setup();
    const { player } = session.addPlayer('Alice');
    session.addPlayer('Bob');
    expect(() => session.submitAnswer(player.id, { questionIndex: 0, optionIndex: 0 })).toThrow('closed');

    toQuestion(session);
    expect(() => session.submitAnswer(player.id, { questionIndex: 1, optionIndex: 0 })).toThrow('closed');
    expect(() => session.submitAnswer(player.id, { questionIndex: 0, optionIndex: 3 + 1 })).toThrow('Invalid');
    session.submitAnswer(player.id, { questionIndex: 0, optionIndex: 1 });
    expect(() => session.submitAnswer(player.id, { questionIndex: 0, optionIndex: 1 })).toThrow('already');
    expect(() => session.submitAnswer('ghost', { questionIndex: 0, optionIndex: 1 })).toThrow('not part');
  });

  it('applies streak bonuses across consecutive correct answers', () => {
    const { session } = setup(3);
    const { player } = session.addPlayer('Solo');
    for (let i = 0; i < 3; i++) {
      toQuestion(session);
      session.submitAnswer(player.id, { questionIndex: i, optionIndex: i % 4 }); // instant & correct
      expect(session.phase).toBe('reveal');
      if (i < 2) session.next(); // → leaderboard
    }
    // 1000 + 1100 + 1200
    expect(player.score).toBe(3300);
    expect(player.streak).toBe(3);
  });

  it('ends the question early when the only unanswered player disconnects', () => {
    const { session } = setup();
    const { player: a } = session.addPlayer('A');
    const { player: b } = session.addPlayer('B');
    toQuestion(session);
    session.submitAnswer(a.id, { questionIndex: 0, optionIndex: 0 });
    session.setConnection(b.id, false);
    expect(session.phase).toBe('reveal');
  });

  it('host can end the game early and the running question is scored', () => {
    const { session } = setup(5);
    const { player } = session.addPlayer('A');
    session.addPlayer('B');
    toQuestion(session);
    session.submitAnswer(player.id, { questionIndex: 0, optionIndex: 0 });
    session.end();
    expect(session.phase).toBe('finished');
    expect(session.report!.questionsPlayed).toBe(1);
    expect(player.score).toBeGreaterThan(0);
  });

  it('only exposes the roster in the lobby and never leaks the answer during a question', () => {
    const { session } = setup();
    session.addPlayer('A');
    expect(session.hostView().players).toHaveLength(1);
    session.next();
    expect(session.hostView().players).toHaveLength(0);
    vi.advanceTimersByTime(COUNTDOWN);
    expect(session.hostView().question).not.toHaveProperty('correctIndex');
  });
});
