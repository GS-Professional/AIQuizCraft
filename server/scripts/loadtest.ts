/**
 * Load test & bot simulator.
 *
 *   # Full benchmark: creates a quiz + game, a scripted host drives it, N bots play.
 *   npm run loadtest -- --players 500 --questions 5
 *
 *   # Just add bots to a game you're hosting in the browser (great for demos):
 *   npm run loadtest -- --pin 123456 --players 25
 *
 * Measures: join latency, answer-ack latency and server→client fan-out latency
 * (time between the server emitting a new question and each bot receiving it).
 */
import type {
  ClientToServerEvents,
  CreateGameResponse,
  GenerateQuizResponse,
  PlayerView,
  ServerToClientEvents,
} from '@quizcraft/shared';
import { io, type Socket } from 'socket.io-client';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .join(' ')
    .split('--')
    .filter(Boolean)
    .map((p) => {
      const [k, v] = p.trim().split(/\s+/);
      return [k, v ?? 'true'];
    }),
) as Record<string, string>;

const URL = args.url ?? 'http://localhost:4000';
const PLAYERS = Number(args.players ?? 100);
const QUESTIONS = Number(args.questions ?? 5);
const EXISTING_PIN = args.pin;
const ACCURACY = Number(args.accuracy ?? 0.6);

const NAMES = [
  'Aarav',
  'Priya',
  'Rohan',
  'Ananya',
  'Kabir',
  'Diya',
  'Arjun',
  'Meera',
  'Vihaan',
  'Isha',
  'Aditya',
  'Sara',
  'Kiran',
  'Nisha',
  'Dev',
  'Tara',
  'Ravi',
  'Zara',
  'Neel',
  'Pooja',
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const percentile = (xs: number[], p: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]!;
};
const stats = (label: string, xs: number[]) =>
  console.log(
    `  ${label.padEnd(26)} n=${String(xs.length).padEnd(6)} p50=${percentile(xs, 50).toFixed(1)}ms  p95=${percentile(xs, 95).toFixed(1)}ms  p99=${percentile(xs, 99).toFixed(1)}ms  max=${Math.max(0, ...xs).toFixed(1)}ms`,
  );

async function api<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${URL}/api${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${path} → HTTP ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

function connect(): Promise<Client> {
  const s: Client = io(URL, { transports: ['websocket'], forceNew: true, reconnection: false });
  return new Promise((resolve, reject) => {
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

const joinLatency: number[] = [];
const ackLatency: number[] = [];
const fanoutLatency: number[] = [];

async function spawnBot(pin: string, index: number, answerKey?: Map<number, number>): Promise<Client> {
  const s = await connect();
  const nickname = `${NAMES[index % NAMES.length]}${index >= NAMES.length ? Math.floor(index / NAMES.length) : ''}`;
  let answeredIndex = -1;

  s.on('player:state', (view: PlayerView) => {
    if (view.phase !== 'question' || !view.question || answeredIndex === view.questionIndex) return;
    answeredIndex = view.questionIndex;
    fanoutLatency.push(Date.now() - view.serverNow);
    const options = view.question.options.length;
    const known = answerKey?.get(view.questionIndex);
    const choice = known !== undefined && Math.random() < ACCURACY ? known : Math.floor(Math.random() * options);
    const thinkMs = 300 + Math.random() * Math.min(8000, view.question.timeLimitSec * 600);
    setTimeout(() => {
      const t = performance.now();
      s.emit('player:answer', { questionIndex: view.questionIndex, optionIndex: choice }, () => {
        ackLatency.push(performance.now() - t);
      });
    }, thinkMs);
  });

  const t = performance.now();
  let res = await s.emitWithAck('player:join', { pin, nickname });
  if (!res.ok && res.error.includes('taken')) {
    res = await s.emitWithAck('player:join', { pin, nickname: `${nickname}${Math.floor(Math.random() * 90 + 10)}` });
  }
  joinLatency.push(performance.now() - t);
  if (!res.ok) throw new Error(`Bot ${nickname} failed to join: ${res.error}`);
  return s;
}

async function main() {
  console.log(`\n⚡ QuizCraft load test → ${URL}`);

  // ── Bot-only mode ──
  if (EXISTING_PIN) {
    console.log(`Adding ${PLAYERS} bots to game ${EXISTING_PIN}… (Ctrl+C to stop)`);
    for (let i = 0; i < PLAYERS; i++) {
      await spawnBot(EXISTING_PIN, i);
      await sleep(80); // a natural trickle of joins
    }
    console.log('All bots joined. They will answer every question randomly.');
    return;
  }

  // ── Full benchmark ──
  const { quiz } = await api<GenerateQuizResponse>('/quizzes/generate', {
    topic: 'Data structures and algorithms',
    numQuestions: QUESTIONS,
    timeLimitSec: 10,
  });
  const answerKey = new Map(quiz.questions.map((q, i) => [i, q.correctIndex]));
  const { pin, hostKey } = await api<CreateGameResponse>('/games', { quizId: quiz.id });
  console.log(`Game ${pin} · ${quiz.questions.length} questions · ${PLAYERS} players`);

  const host = await connect();
  await host.emitWithAck('host:join', { pin, hostKey });

  const started = performance.now();
  const bots: Client[] = [];
  const BATCH = 50;
  for (let i = 0; i < PLAYERS; i += BATCH) {
    bots.push(
      ...(await Promise.all(
        Array.from({ length: Math.min(BATCH, PLAYERS - i) }, (_, j) => spawnBot(pin, i + j, answerKey)),
      )),
    );
  }
  console.log(`✓ ${bots.length} players joined in ${((performance.now() - started) / 1000).toFixed(2)}s`);

  const waitPhase = (phase: string) =>
    new Promise<void>((resolve) => {
      const h = (v: { phase: string }) => {
        if (v.phase === phase) {
          host.off('host:state', h);
          resolve();
        }
      };
      host.on('host:state', h);
    });

  for (let q = 0; q < quiz.questions.length; q++) {
    const reveal = waitPhase('reveal');
    await host.emitWithAck('host:next'); // lobby/leaderboard → countdown (→ question automatically)
    await reveal; // ends early once every bot answered
    process.stdout.write(`  question ${q + 1}/${quiz.questions.length} done\r`);
    const lastQuestion = q === quiz.questions.length - 1;
    const next = waitPhase(lastQuestion ? 'finished' : 'leaderboard');
    await host.emitWithAck('host:next');
    await next;
  }

  const final = await new Promise<{ report: { leaderboard: Array<{ nickname: string; score: number }> } | null }>(
    (resolve) => {
      host.once('host:state', resolve as never);
      host.emit('host:join', { pin, hostKey }, () => {});
    },
  );

  console.log(`\n✓ Game finished in ${((performance.now() - started) / 1000).toFixed(1)}s\n`);
  stats('join (ack)', joinLatency);
  stats('answer (ack)', ackLatency);
  stats('question fan-out', fanoutLatency);
  const top = final.report?.leaderboard
    .slice(0, 3)
    .map((p) => `${p.nickname} (${p.score})`)
    .join(', ');
  if (top) console.log(`\n  🏆 Podium: ${top}`);
  console.log(`  ${(ackLatency.length / QUESTIONS).toFixed(0)} answers/question processed\n`);

  bots.forEach((b) => b.disconnect());
  host.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
