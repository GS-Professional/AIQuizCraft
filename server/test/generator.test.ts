import { GenerateQuizRequestSchema } from '@quizcraft/shared';
import { describe, expect, it, vi } from 'vitest';
import { generateQuiz } from '../src/ai/generator';
import { MockProvider } from '../src/ai/providers/mock';
import type { LLMProvider } from '../src/ai/types';
import { AIError } from '../src/utils/errors';

const request = (overrides: Record<string, unknown> = {}) =>
  GenerateQuizRequestSchema.parse({ topic: 'Space', numQuestions: 3, ...overrides });

const q = (n: number) => ({
  type: 'mcq',
  question: `Question number ${n}?`,
  options: [`Right ${n}`, `Wrong A${n}`, `Wrong B${n}`, `Wrong C${n}`],
  correctIndex: 0,
  explanation: '',
});

function fakeProvider(responses: Array<string | Error>): LLMProvider & { calls: number } {
  const provider = {
    name: 'fake',
    model: 'fake-1',
    isDemo: false,
    calls: 0,
    async generateJSON() {
      const next = responses[Math.min(provider.calls++, responses.length - 1)]!;
      if (next instanceof Error) throw next;
      return next;
    },
  };
  return provider;
}

const fast = { timeoutMs: 1000, baseDelayMs: 1 };

describe('generateQuiz', () => {
  it('returns validated questions and the model title', async () => {
    const provider = fakeProvider([JSON.stringify({ title: 'Cosmos', questions: [q(1), q(2), q(3)] })]);
    const result = await generateQuiz(request(), provider, fast);
    expect(result.title).toBe('Cosmos');
    expect(result.questions).toHaveLength(3);
    expect(result.warnings).toEqual([]);
    expect(provider.calls).toBe(1);
  });

  it('retries transient failures and malformed JSON', async () => {
    const provider = fakeProvider([
      new AIError('rate limited', true, 429),
      'definitely not json',
      JSON.stringify({ questions: [q(1), q(2), q(3)] }),
    ]);
    const result = await generateQuiz(request(), provider, fast);
    expect(result.questions).toHaveLength(3);
    expect(provider.calls).toBe(3);
    expect(result.title).toBe('Space'); // falls back to the topic
  });

  it('does not retry non-retryable errors', async () => {
    const provider = fakeProvider([new AIError('bad key', false, 401)]);
    await expect(generateQuiz(request(), provider, fast)).rejects.toThrow('bad key');
    expect(provider.calls).toBe(1);
  });

  it('tops up when the model returns too few valid questions', async () => {
    const provider = fakeProvider([
      JSON.stringify({ questions: [q(1), { ...q(2), correctIndex: 9 }] }),
      JSON.stringify({ questions: [q(1), q(3), q(4)] }),
    ]);
    const generateSpy = vi.spyOn(provider, 'generateJSON');
    const result = await generateQuiz(request(), provider, fast);
    expect(result.questions.map((x) => x.text)).toEqual([
      'Question number 1?',
      'Question number 3?',
      'Question number 4?',
    ]);
    // The second prompt must tell the model what to avoid.
    expect(generateSpy.mock.calls[1]![0].user).toContain('Do NOT repeat');
    expect(result.warnings.join(' ')).toMatch(/discarded/);
  });

  it('returns a partial quiz with a warning when the model keeps failing to add new questions', async () => {
    const provider = fakeProvider([JSON.stringify({ questions: [q(1)] })]);
    const result = await generateQuiz(request(), provider, fast);
    expect(result.questions).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/Generated 1 of 3/);
  });

  it('fails clearly when nothing valid comes back', async () => {
    const provider = fakeProvider([JSON.stringify({ questions: [] })]);
    await expect(generateQuiz(request(), provider, fast)).rejects.toThrow(/could not produce/);
  });

  it('works end-to-end with the offline demo provider', async () => {
    const result = await generateQuiz(
      request({ topic: 'JavaScript closures', numQuestions: 8, questionTypes: ['mcq', 'true_false'] }),
      new MockProvider(),
      fast,
    );
    expect(result.isDemo).toBe(true);
    expect(result.questions).toHaveLength(8);
    expect(result.questions.some((x) => x.type === 'true_false')).toBe(true);
    // Correct answers should be spread across positions after shuffling.
    expect(new Set(result.questions.filter((x) => x.type === 'mcq').map((x) => x.correctIndex)).size).toBeGreaterThan(
      1,
    );
  });
});
