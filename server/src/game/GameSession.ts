import { EventEmitter } from 'node:events';
import { timingSafeEqual } from 'node:crypto';
import {
  COUNTDOWN_MS,
  type AnswerPayload,
  type GamePhase,
  type GameReport,
  type HostView,
  type LeaderboardEntry,
  type PlayerView,
  type PublicQuestion,
  type Question,
  type Quiz,
  type RevealedQuestion,
} from '@quizcraft/shared';
import { GameError } from '../utils/errors';
import { newId } from '../utils/random';
import { calculatePoints, rankPlayers } from './scoring';

export interface Player {
  id: string;
  nickname: string;
  score: number;
  streak: number;
  correctCount: number;
  totalCorrectMs: number;
  lastPoints: number;
  rank: number;
  prevRank: number;
  joinedAt: number;
  connected: boolean;
  socketId: string | null;
}

interface AnswerRecord {
  optionIndex: number;
  responseMs: number;
  correct: boolean;
  points: number;
}

/** Who needs to be told about a state change. Lets the transport layer avoid needless fan-out. */
export type ChangeScope = { type: 'all' } | { type: 'host' } | { type: 'player'; playerId: string };

export interface SessionOptions {
  maxPlayers: number;
  countdownMs?: number;
}

export interface GameSessionEvents {
  change: [scope: ChangeScope];
  finished: [report: GameReport];
}

const HOST_LEADERBOARD_SIZE = 10;
const PLAYER_LEADERBOARD_SIZE = 5;

/**
 * One live game. A pure, transport-agnostic state machine:
 *
 *   lobby → countdown → question → reveal → leaderboard → countdown → … → finished
 *
 * The server owns the clock: question deadlines are enforced here, answers are timed
 * server-side, and the correct answer is never exposed to players before the reveal.
 */
export class GameSession extends EventEmitter<GameSessionEvents> {
  readonly id = newId();
  readonly createdAt = Date.now();
  readonly quiz: Quiz;

  phase: GamePhase = 'lobby';
  questionIndex = -1;
  endsAt: number | null = null;
  startedAt: number | null = null;
  endedAt: number | null = null;
  lastActivityAt = Date.now();
  hostConnected = false;
  report: GameReport | null = null;

  readonly players = new Map<string, Player>();
  private readonly nicknames = new Set<string>();
  private readonly banned = new Set<string>();
  private readonly answers: Array<Map<string, AnswerRecord>> = [];
  private readonly playersAtQuestion: number[] = [];
  private revealedCount = 0;
  private ranked: Player[] = [];
  private questionStartedAt = 0;
  private timer: NodeJS.Timeout | null = null;
  private readonly countdownMs: number;

  constructor(
    readonly pin: string,
    private readonly hostKey: string,
    quiz: Quiz,
    private readonly options: SessionOptions,
  ) {
    super();
    // Snapshot the quiz so edits made while the game runs don't affect it.
    this.quiz = structuredClone(quiz);
    this.countdownMs = options.countdownMs ?? COUNTDOWN_MS;
  }

  // ───────────────────────────── host actions ─────────────────────────────

  verifyHostKey(candidate: string): boolean {
    const a = Buffer.from(candidate);
    const b = Buffer.from(this.hostKey);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  get totalQuestions() {
    return this.quiz.questions.length;
  }

  private get currentQuestion(): Question | undefined {
    return this.quiz.questions[this.questionIndex];
  }

  /** The single "advance" action the host uses — its meaning depends on the phase. */
  next(): void {
    this.touch();
    switch (this.phase) {
      case 'lobby':
        if (this.players.size === 0) throw new GameError('Wait for at least one player to join');
        this.startedAt = Date.now();
        this.startCountdown(0);
        return;
      case 'countdown':
        this.startQuestion();
        return;
      case 'question':
        this.endQuestion();
        return;
      case 'reveal':
        if (this.questionIndex >= this.totalQuestions - 1) this.finish();
        else this.setPhase('leaderboard');
        return;
      case 'leaderboard':
        this.startCountdown(this.questionIndex + 1);
        return;
      case 'finished':
        throw new GameError('The game is already over');
    }
  }

  /** End the game early (scores the running question first, if any). */
  end(): void {
    if (this.phase === 'finished') return;
    if (this.phase === 'question') this.endQuestion();
    this.finish();
  }

  // ───────────────────────────── player actions ─────────────────────────────

  addPlayer(nickname: string, playerId?: string): { player: Player; reconnected: boolean } {
    this.touch();
    if (playerId && this.banned.has(playerId)) {
      throw new GameError('You were removed from this game by the host');
    }
    const existing = playerId ? this.players.get(playerId) : undefined;
    if (existing) return { player: existing, reconnected: true };

    if (this.phase === 'finished') throw new GameError('This game has already ended');
    if (this.players.size >= this.options.maxPlayers) throw new GameError('This game is full');
    const key = nickname.trim().toLowerCase();
    if (this.nicknames.has(key)) throw new GameError('That nickname is already taken');

    const player: Player = {
      id: newId(),
      nickname: nickname.trim(),
      score: 0,
      streak: 0,
      correctCount: 0,
      totalCorrectMs: 0,
      lastPoints: 0,
      rank: 0,
      prevRank: 0,
      joinedAt: Date.now() + this.players.size / 1000, // stable tiebreaker for same-ms joins
      connected: true,
      socketId: null,
    };
    this.players.set(player.id, player);
    this.nicknames.add(key);
    this.recomputeRanks();
    this.emit('change', { type: 'host' });
    return { player, reconnected: false };
  }

  setConnection(playerId: string, connected: boolean, socketId: string | null = null): void {
    const player = this.players.get(playerId);
    if (!player) return;
    player.connected = connected;
    player.socketId = connected ? socketId : null;
    this.emit('change', { type: 'host' });
    if (!connected) this.maybeEndQuestionEarly();
  }

  removePlayer(playerId: string, ban = false): boolean {
    const player = this.players.get(playerId);
    if (!player) return false;
    this.players.delete(playerId);
    this.nicknames.delete(player.nickname.toLowerCase());
    if (ban) this.banned.add(playerId);
    this.recomputeRanks();
    this.emit('change', { type: this.phase === 'lobby' ? 'host' : 'all' });
    this.maybeEndQuestionEarly();
    return true;
  }

  submitAnswer(playerId: string, { questionIndex, optionIndex }: AnswerPayload): void {
    const player = this.players.get(playerId);
    if (!player) throw new GameError('You are not part of this game');
    const question = this.currentQuestion;
    if (this.phase !== 'question' || questionIndex !== this.questionIndex || !question) {
      throw new GameError('Answers are closed for this question');
    }
    const now = Date.now();
    if (this.endsAt !== null && now > this.endsAt) throw new GameError("Time's up!");
    if (optionIndex < 0 || optionIndex >= question.options.length) throw new GameError('Invalid option');

    const answers = this.answers[this.questionIndex]!;
    if (answers.has(playerId)) throw new GameError('You already answered this question');

    answers.set(playerId, {
      optionIndex,
      responseMs: Math.max(0, now - this.questionStartedAt),
      correct: optionIndex === question.correctIndex,
      points: 0, // awarded on reveal so nothing leaks early
    });
    this.touch();
    this.emit('change', { type: 'player', playerId });
    this.emit('change', { type: 'host' });
    this.maybeEndQuestionEarly();
  }

  // ───────────────────────────── state machine ─────────────────────────────

  private startCountdown(index: number) {
    this.clearTimer();
    this.questionIndex = index;
    this.endsAt = Date.now() + this.countdownMs;
    this.setPhase('countdown', false);
    this.timer = setTimeout(() => this.startQuestion(), this.countdownMs);
  }

  private startQuestion() {
    const question = this.currentQuestion;
    if (!question) return this.finish();
    this.clearTimer();
    const durationMs = question.timeLimitSec * 1000;
    this.questionStartedAt = Date.now();
    this.endsAt = this.questionStartedAt + durationMs;
    this.answers[this.questionIndex] = new Map();
    this.playersAtQuestion[this.questionIndex] = this.connectedCount();
    this.setPhase('question', false);
    this.timer = setTimeout(() => this.endQuestion(), durationMs);
  }

  private maybeEndQuestionEarly() {
    if (this.phase !== 'question') return;
    const answers = this.answers[this.questionIndex];
    if (!answers) return;
    let connected = 0;
    for (const p of this.players.values()) {
      if (!p.connected) continue;
      connected++;
      if (!answers.has(p.id)) return;
    }
    if (connected > 0) this.endQuestion();
  }

  private endQuestion() {
    if (this.phase !== 'question') return;
    const question = this.currentQuestion!;
    const answers = this.answers[this.questionIndex]!;
    const timeLimitMs = question.timeLimitSec * 1000;
    this.clearTimer();

    for (const p of this.players.values()) {
      p.prevRank = p.rank;
      const answer = answers.get(p.id);
      if (answer?.correct) {
        p.streak += 1;
        answer.points = calculatePoints({
          correct: true,
          responseMs: answer.responseMs,
          timeLimitMs,
          streak: p.streak,
        });
        p.score += answer.points;
        p.correctCount += 1;
        p.totalCorrectMs += answer.responseMs;
        p.lastPoints = answer.points;
      } else {
        p.streak = 0;
        p.lastPoints = 0;
      }
    }
    this.revealedCount = this.questionIndex + 1;
    this.recomputeRanks();
    this.endsAt = null;
    this.setPhase('reveal', false);
  }

  private finish() {
    if (this.phase === 'finished') return;
    this.clearTimer();
    this.endedAt = Date.now();
    this.endsAt = null;
    this.report = this.buildReport();
    this.setPhase('finished', false);
    this.emit('finished', this.report);
  }

  private setPhase(phase: GamePhase, clearDeadline = true) {
    this.phase = phase;
    if (clearDeadline) this.endsAt = null;
    this.emit('change', { type: 'all' });
  }

  private recomputeRanks() {
    this.ranked = rankPlayers(this.players.values());
    this.ranked.forEach((p, i) => (p.rank = i + 1));
  }

  private connectedCount() {
    let n = 0;
    for (const p of this.players.values()) if (p.connected) n++;
    return n;
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private touch() {
    this.lastActivityAt = Date.now();
  }

  dispose() {
    this.clearTimer();
    this.removeAllListeners();
  }

  // ───────────────────────────── views ─────────────────────────────

  private publicQuestion(): PublicQuestion | null {
    const q = this.currentQuestion;
    if (!q) return null;
    return { index: this.questionIndex, type: q.type, text: q.text, options: q.options, timeLimitSec: q.timeLimitSec };
  }

  private revealedQuestion(): RevealedQuestion | null {
    const pub = this.publicQuestion();
    const q = this.currentQuestion;
    if (!pub || !q) return null;
    return { ...pub, correctIndex: q.correctIndex, explanation: q.explanation };
  }

  private distribution(index: number): number[] {
    const q = this.quiz.questions[index];
    const counts = new Array<number>(q?.options.length ?? 0).fill(0);
    for (const a of this.answers[index]?.values() ?? []) {
      counts[a.optionIndex] = (counts[a.optionIndex] ?? 0) + 1;
    }
    return counts;
  }

  private leaderboard(size: number): LeaderboardEntry[] {
    return this.ranked.slice(0, size).map((p) => ({
      id: p.id,
      nickname: p.nickname,
      score: p.score,
      rank: p.rank,
      prevRank: p.prevRank,
      streak: p.streak,
      lastPoints: p.lastPoints,
    }));
  }

  private base() {
    return {
      pin: this.pin,
      phase: this.phase,
      quizTitle: this.quiz.title,
      questionIndex: this.questionIndex,
      totalQuestions: this.totalQuestions,
      serverNow: Date.now(),
      endsAt: this.endsAt,
    };
  }

  hostView(): HostView {
    const { phase } = this;
    const revealed = phase === 'reveal' || phase === 'leaderboard';
    return {
      ...this.base(),
      question:
        phase === 'countdown' || phase === 'question'
          ? this.publicQuestion()
          : revealed
            ? this.revealedQuestion()
            : null,
      // The full roster is only needed in the lobby; skip it later to keep payloads small.
      players:
        phase === 'lobby'
          ? [...this.players.values()].map((p) => ({
              id: p.id,
              nickname: p.nickname,
              score: p.score,
              connected: p.connected,
            }))
          : [],
      playerCount: this.players.size,
      connectedCount: this.connectedCount(),
      answeredCount: this.answers[this.questionIndex]?.size ?? 0,
      distribution: revealed ? this.distribution(this.questionIndex) : null,
      leaderboard: phase === 'lobby' ? [] : this.leaderboard(HOST_LEADERBOARD_SIZE),
      report: phase === 'finished' ? this.report : null,
    };
  }

  playerView(playerId: string): PlayerView | null {
    const p = this.players.get(playerId);
    if (!p) return null;
    const { phase } = this;
    const answer = this.answers[this.questionIndex]?.get(playerId);
    const showResult =
      (phase === 'reveal' || phase === 'leaderboard' || phase === 'finished') &&
      this.questionIndex >= 0 &&
      this.questionIndex < this.revealedCount;
    const above = p.rank > 1 ? this.ranked[p.rank - 2] : undefined;

    return {
      ...this.base(),
      question: phase === 'question' ? this.publicQuestion() : phase === 'reveal' ? this.revealedQuestion() : null,
      me: {
        id: p.id,
        nickname: p.nickname,
        score: p.score,
        rank: p.rank,
        streak: p.streak,
        correctCount: p.correctCount,
      },
      myAnswer: phase === 'question' || phase === 'reveal' ? (answer?.optionIndex ?? null) : null,
      questionsPlayed: this.revealedCount,
      lastResult: showResult
        ? {
            questionIndex: this.questionIndex,
            answered: !!answer,
            correct: !!answer?.correct,
            points: answer?.points ?? 0,
            correctIndex: this.currentQuestion?.correctIndex ?? -1,
          }
        : null,
      leaderboard: phase === 'leaderboard' || phase === 'finished' ? this.leaderboard(PLAYER_LEADERBOARD_SIZE) : [],
      playerCount: this.players.size,
      gapToNext: above ? { nickname: above.nickname, points: above.score - p.score } : null,
    };
  }

  private buildReport(): GameReport {
    const questions = this.quiz.questions.slice(0, this.revealedCount).map((q, index) => {
      const answers = [...(this.answers[index]?.values() ?? [])];
      const correctCount = answers.filter((a) => a.correct).length;
      const denominator = Math.max(this.playersAtQuestion[index] ?? 0, answers.length, 1);
      return {
        index,
        text: q.text,
        options: q.options,
        correctIndex: q.correctIndex,
        distribution: this.distribution(index),
        answeredCount: answers.length,
        correctCount,
        accuracy: correctCount / denominator,
        avgResponseMs: answers.length
          ? Math.round(answers.reduce((sum, a) => sum + a.responseMs, 0) / answers.length)
          : 0,
      };
    });

    return {
      id: this.id,
      pin: this.pin,
      quizId: this.quiz.id,
      quizTitle: this.quiz.title,
      startedAt: new Date(this.startedAt ?? this.createdAt).toISOString(),
      endedAt: new Date(this.endedAt ?? Date.now()).toISOString(),
      playerCount: this.players.size,
      questionsPlayed: this.revealedCount,
      totalQuestions: this.totalQuestions,
      leaderboard: this.ranked.map((p) => ({
        rank: p.rank,
        nickname: p.nickname,
        score: p.score,
        correctCount: p.correctCount,
      })),
      questions,
    };
  }
}
