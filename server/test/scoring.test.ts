import { describe, expect, it } from 'vitest';
import { calculatePoints, rankPlayers } from '../src/game/scoring';

describe('calculatePoints', () => {
  const base = { correct: true, timeLimitMs: 20_000, streak: 1 };

  it('awards 0 for wrong answers', () => {
    expect(calculatePoints({ ...base, correct: false, responseMs: 100 })).toBe(0);
  });

  it('awards 1000 for an instant correct answer and 500 at the buzzer', () => {
    expect(calculatePoints({ ...base, responseMs: 0 })).toBe(1000);
    expect(calculatePoints({ ...base, responseMs: 20_000 })).toBe(500);
  });

  it('scales linearly with response time', () => {
    expect(calculatePoints({ ...base, responseMs: 10_000 })).toBe(750);
  });

  it('clamps response times outside the window', () => {
    expect(calculatePoints({ ...base, responseMs: -50 })).toBe(1000);
    expect(calculatePoints({ ...base, responseMs: 99_999 })).toBe(500);
  });

  it('adds a capped streak bonus', () => {
    expect(calculatePoints({ ...base, responseMs: 0, streak: 2 })).toBe(1100);
    expect(calculatePoints({ ...base, responseMs: 0, streak: 4 })).toBe(1300);
    expect(calculatePoints({ ...base, responseMs: 0, streak: 50 })).toBe(1500);
  });
});

describe('rankPlayers', () => {
  it('orders by score, then faster total time, then join order', () => {
    const ranked = rankPlayers([
      { id: 'slow', score: 1000, totalCorrectMs: 9000, joinedAt: 1 },
      { id: 'top', score: 2000, totalCorrectMs: 9999, joinedAt: 5 },
      { id: 'fast', score: 1000, totalCorrectMs: 3000, joinedAt: 2 },
      { id: 'late', score: 1000, totalCorrectMs: 3000, joinedAt: 3 },
    ]);
    expect(ranked.map((p) => p.id)).toEqual(['top', 'fast', 'late', 'slow']);
  });
});
