import { EventEmitter } from 'node:events';
import type { Quiz } from '@quizcraft/shared';
import { newPin, newSecret } from '../utils/random';
import { GameSession } from './GameSession';

export interface GameManagerOptions {
  maxPlayersPerGame: number;
  countdownMs?: number;
  /** How long a finished game stays around (so players can see final results). */
  finishedTtlMs?: number;
  /** How long a game may sit without any activity before it is closed. */
  idleTtlMs?: number;
}

interface ManagerEvents {
  created: [session: GameSession];
  closed: [session: GameSession, reason: string];
}

/** Registry of live games, keyed by PIN, with automatic cleanup of stale sessions. */
export class GameManager extends EventEmitter<ManagerEvents> {
  private readonly sessions = new Map<string, GameSession>();
  private sweeper: NodeJS.Timeout | null = null;

  constructor(private readonly options: GameManagerOptions) {
    super();
  }

  create(quiz: Quiz): { session: GameSession; hostKey: string } {
    let pin = newPin();
    for (let i = 0; this.sessions.has(pin); i++) {
      if (i > 50) throw new Error('Could not allocate a game PIN');
      pin = newPin();
    }
    const hostKey = newSecret();
    const session = new GameSession(pin, hostKey, quiz, {
      maxPlayers: this.options.maxPlayersPerGame,
      countdownMs: this.options.countdownMs,
    });
    this.sessions.set(pin, session);
    this.emit('created', session);
    return { session, hostKey };
  }

  get(pin: string): GameSession | undefined {
    return this.sessions.get(pin);
  }

  get size() {
    return this.sessions.size;
  }

  close(pin: string, reason: string) {
    const session = this.sessions.get(pin);
    if (!session) return;
    this.sessions.delete(pin);
    this.emit('closed', session, reason);
    session.dispose();
  }

  /** Remove finished or abandoned games. */
  sweep(now = Date.now()) {
    const finishedTtl = this.options.finishedTtlMs ?? 30 * 60_000;
    const idleTtl = this.options.idleTtlMs ?? 2 * 60 * 60_000;
    for (const [pin, s] of this.sessions) {
      if (s.phase === 'finished' && s.endedAt && now - s.endedAt > finishedTtl) {
        this.close(pin, 'The game has ended');
      } else if (now - s.lastActivityAt > idleTtl) {
        this.close(pin, 'The game was closed due to inactivity');
      }
    }
  }

  startSweeper(intervalMs = 60_000) {
    this.sweeper ??= setInterval(() => this.sweep(), intervalMs);
    this.sweeper.unref();
  }

  shutdown() {
    if (this.sweeper) clearInterval(this.sweeper);
    for (const pin of [...this.sessions.keys()]) this.close(pin, 'The server is restarting');
  }
}
