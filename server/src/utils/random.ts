import { randomBytes, randomInt, randomUUID } from 'node:crypto';

export type Rng = () => number;

export const newId = (): string => randomUUID();

/** Short id for questions (stable across edits, readable in JSON). */
export const shortId = (): string => randomBytes(6).toString('base64url');

/** Cryptographically strong secret used to authenticate the host of a game. */
export const newSecret = (): string => randomBytes(24).toString('base64url');

/** 6 digit PIN that never starts with 0 (easier to read out loud). */
export const newPin = (): string => String(randomInt(100_000, 1_000_000));

/** Unbiased Fisher–Yates shuffle. Returns a new array. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j] as T, arr[i] as T];
  }
  return arr;
}
