/**
 * Kahoot-style scoring:
 *  - Correct answers earn between 500 and 1000 points depending on speed
 *    (answering instantly = 1000, answering at the buzzer = 500).
 *  - Consecutive correct answers add a streak bonus of +100 per streak step, capped at +500.
 *  - Wrong / missing answers earn 0 and reset the streak.
 */
export const BASE_POINTS = 1000;
export const STREAK_STEP = 100;
export const MAX_STREAK_BONUS = 500;

export interface PointsInput {
  correct: boolean;
  responseMs: number;
  timeLimitMs: number;
  /** Streak count INCLUDING this answer (1 = first correct in a row). */
  streak: number;
}

export function calculatePoints({ correct, responseMs, timeLimitMs, streak }: PointsInput): number {
  if (!correct || timeLimitMs <= 0) return 0;
  const ratio = Math.min(Math.max(responseMs / timeLimitMs, 0), 1);
  const speedPoints = Math.round(BASE_POINTS * (1 - ratio / 2));
  const streakBonus = Math.min(Math.max(streak - 1, 0) * STREAK_STEP, MAX_STREAK_BONUS);
  return speedPoints + streakBonus;
}

export interface Rankable {
  id: string;
  score: number;
  /** Sum of response times for correct answers — faster players win ties. */
  totalCorrectMs: number;
  joinedAt: number;
}

/** Deterministic ordering: score desc → total correct response time asc → join order asc. */
export function compareForRanking(a: Rankable, b: Rankable): number {
  return b.score - a.score || a.totalCorrectMs - b.totalCorrectMs || a.joinedAt - b.joinedAt;
}

export function rankPlayers<T extends Rankable>(players: Iterable<T>): T[] {
  return [...players].sort(compareForRanking);
}
