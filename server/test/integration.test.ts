import type { AddressInfo } from 'node:net';
import type {
  ClientToServerEvents,
  GenerateQuizResponse,
  HostView,
  PlayerView,
  Quiz,
  ServerToClientEvents,
} from '@quizcraft/shared';
import { io as connect, type Socket } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MockProvider } from '../src/ai/providers/mock';
import { createApp } from '../src/app';
import { createMemoryRepositories } from '../src/db/memory';
import { logger } from '../src/utils/logger';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const repos = createMemoryRepositories();
const { app, httpServer, io, manager } = createApp({
  repos,
  provider: new MockProvider(),
  logger,
  config: { aiTimeoutMs: 5000, maxPlayersPerGame: 50, generateRateLimitPerMin: 100, countdownMs: 50 },
});
let url = '';
const sockets: Client[] = [];

beforeAll(async () => {
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  url = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
});

afterAll(async () => {
  sockets.forEach((s) => s.disconnect());
  manager.shutdown();
  await io.close();
});

function client(): Promise<Client> {
  const s: Client = connect(url, { transports: ['websocket'], forceNew: true });
  sockets.push(s);
  return new Promise((resolve, reject) => {
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

/** Resolve with the first state that matches the predicate. */
function waitFor<E extends 'host:state' | 'player:state'>(
  s: Client,
  event: E,
  predicate: (v: E extends 'host:state' ? HostView : PlayerView) => boolean,
): Promise<E extends 'host:state' ? HostView : PlayerView> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), 5000);
    const handler = (view: never) => {
      if (predicate(view)) {
        clearTimeout(timeout);
        s.off(event, handler as never);
        resolve(view);
      }
    };
    s.on(event, handler as never);
  });
}

describe('REST API', () => {
  it('reports health and AI status', async () => {
    const health = await request(app).get('/api/health').expect(200);
    expect(health.body).toMatchObject({ status: 'ok', storage: 'memory' });
    const ai = await request(app).get('/api/ai/status').expect(200);
    expect(ai.body).toEqual({ provider: 'mock', model: 'demo-question-bank', demoMode: true });
  });

  it('validates generation requests', async () => {
    const res = await request(app).post('/api/quizzes/generate').send({ topic: 'x', numQuestions: 500 }).expect(400);
    expect(res.body.error).toBeTruthy();
    expect(res.body.details.length).toBeGreaterThan(0);
  });

  it('generates, lists, updates and deletes a quiz', async () => {
    const gen = await request(app)
      .post('/api/quizzes/generate')
      .send({ topic: 'Python basics', numQuestions: 5, difficulty: 'easy' })
      .expect(201);
    const { quiz, warnings } = gen.body as GenerateQuizResponse;
    expect(quiz.questions).toHaveLength(5);
    expect(quiz.source).toBe('demo');
    expect(warnings.some((w) => w.includes('Demo mode'))).toBe(true);

    const list = await request(app).get('/api/quizzes').expect(200);
    expect(list.body[0]).toMatchObject({ id: quiz.id, questionCount: 5 });

    const edited = { ...quiz, title: 'Edited title', questions: quiz.questions.slice(0, 2) };
    const upd = await request(app).put(`/api/quizzes/${quiz.id}`).send(edited).expect(200);
    expect(upd.body.title).toBe('Edited title');
    expect(upd.body.questions).toHaveLength(2);

    const bad = { ...edited, questions: [{ ...edited.questions[0], correctIndex: 9 }] };
    await request(app).put(`/api/quizzes/${quiz.id}`).send(bad).expect(400);

    await request(app).delete(`/api/quizzes/${quiz.id}`).expect(204);
    await request(app).get(`/api/quizzes/${quiz.id}`).expect(404);
  });

  it('returns JSON 404s for unknown API routes and games', async () => {
    await request(app).get('/api/nope').expect(404);
    await request(app).get('/api/games/999999').expect(404);
    await request(app).get('/api/games/abc').expect(400);
  });
});

describe('Live game over WebSockets', () => {
  it('plays a complete game with two players and persists a report', async () => {
    const gen = await request(app)
      .post('/api/quizzes/generate')
      .send({ topic: 'DSA', numQuestions: 2, timeLimitSec: 5 })
      .expect(201);
    const quiz = gen.body.quiz as Quiz;
    const { body: game } = await request(app).post('/api/games').send({ quizId: quiz.id }).expect(201);
    expect(game.pin).toMatch(/^\d{6}$/);

    const lookup = await request(app).get(`/api/games/${game.pin}`).expect(200);
    expect(lookup.body).toMatchObject({ phase: 'lobby', playerCount: 0 });

    // Host authenticates
    const host = await client();
    const badHost = await client();
    expect(await badHost.emitWithAck('host:join', { pin: game.pin, hostKey: 'wrong-key-123' })).toMatchObject({
      ok: false,
    });
    expect(await host.emitWithAck('host:join', { pin: game.pin, hostKey: game.hostKey })).toEqual({ ok: true });
    // A non-host cannot control the game
    expect(await badHost.emitWithAck('host:next')).toMatchObject({ ok: false });

    // Players join
    const alice = await client();
    const bob = await client();
    const aliceJoin = await alice.emitWithAck('player:join', { pin: game.pin, nickname: 'Alice' });
    expect(aliceJoin.ok).toBe(true);
    expect(await bob.emitWithAck('player:join', { pin: game.pin, nickname: 'ALICE' })).toMatchObject({
      ok: false,
      error: 'That nickname is already taken',
    });
    expect((await bob.emitWithAck('player:join', { pin: game.pin, nickname: 'Bob' })).ok).toBe(true);
    await waitFor(host, 'host:state', (v) => v.players.length === 2);

    // Start → countdown → question
    const aliceQuestion = waitFor(alice, 'player:state', (v) => v.phase === 'question');
    expect(await host.emitWithAck('host:next')).toEqual({ ok: true });
    const q1 = await aliceQuestion;
    expect(q1.question).not.toHaveProperty('correctIndex'); // anti-cheat
    const correct = quiz.questions[0]!.correctIndex;

    const aliceReveal = waitFor(alice, 'player:state', (v) => v.phase === 'reveal');
    const bobReveal = waitFor(bob, 'player:state', (v) => v.phase === 'reveal');
    expect(await alice.emitWithAck('player:answer', { questionIndex: 0, optionIndex: correct })).toEqual({ ok: true });
    expect(await alice.emitWithAck('player:answer', { questionIndex: 0, optionIndex: correct })).toMatchObject({
      ok: false,
    });
    await bob.emitWithAck('player:answer', { questionIndex: 0, optionIndex: (correct + 1) % 2 });

    const ar = await aliceReveal;
    const br = await bobReveal;
    expect(ar.lastResult).toMatchObject({ correct: true });
    expect(ar.lastResult!.points).toBeGreaterThan(500);
    expect(br.lastResult).toMatchObject({ correct: false, points: 0 });
    expect(ar.me.rank).toBe(1);

    // Reconnection: Bob drops and comes back with his player id
    bob.disconnect();
    const bob2 = await client();
    const rejoin = await bob2.emitWithAck('player:join', {
      pin: game.pin,
      nickname: 'Bob',
      playerId: br.me.id,
    });
    expect(rejoin).toEqual({ ok: true, playerId: br.me.id });

    // Leaderboard → Q2 → host ends the game
    await host.emitWithAck('host:next'); // leaderboard
    const q2 = waitFor(bob2, 'player:state', (v) => v.phase === 'question' && v.questionIndex === 1);
    await host.emitWithAck('host:next');
    await q2;
    const finished = waitFor(host, 'host:state', (v) => v.phase === 'finished');
    await host.emitWithAck('host:end');
    const final = await finished;
    expect(final.report?.leaderboard[0]?.nickname).toBe('Alice');

    // Report is persisted asynchronously
    await new Promise((r) => setTimeout(r, 50));
    const reports = await request(app).get('/api/reports').expect(200);
    expect(reports.body[0]).toMatchObject({ quizTitle: quiz.title, playerCount: 2, winner: 'Alice' });
    const detail = await request(app).get(`/api/reports/${reports.body[0].id}`).expect(200);
    expect(detail.body.questions).toHaveLength(2);
  });

  it('lets the host kick a player', async () => {
    const quiz = (await request(app).post('/api/quizzes/generate').send({ topic: 'Web', numQuestions: 1 })).body
      .quiz as Quiz;
    const { body: game } = await request(app).post('/api/games').send({ quizId: quiz.id });
    const host = await client();
    await host.emitWithAck('host:join', { pin: game.pin, hostKey: game.hostKey });
    const troll = await client();
    const { playerId } = (await troll.emitWithAck('player:join', { pin: game.pin, nickname: 'Troll' })) as {
      playerId: string;
    };
    const kicked = new Promise<void>((resolve) => troll.once('player:kicked', () => resolve()));
    expect(await host.emitWithAck('host:kick', { playerId })).toEqual({ ok: true });
    await kicked;
    expect(await troll.emitWithAck('player:join', { pin: game.pin, nickname: 'Troll2', playerId })).toMatchObject({
      ok: false,
    });
  });
});
