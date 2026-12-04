import { describe, expect, it } from 'vitest';
import { extractJson, parseQuizResponse, stripOptionLabel } from '../src/ai/parse';
import { AIError } from '../src/utils/errors';

import type { ParseOptions } from '../src/ai/parse';

const opts: ParseOptions = { allowedTypes: ['mcq', 'true_false'], timeLimitSec: 20 };
const parse = (raw: unknown, o: Partial<ParseOptions> = {}) =>
  parseQuizResponse(typeof raw === 'string' ? raw : JSON.stringify(raw), { ...opts, ...o });

const mcq = (overrides: Record<string, unknown> = {}) => ({
  type: 'mcq',
  question: 'What is the capital of France?',
  options: ['Paris', 'Berlin', 'Madrid', 'Rome'],
  correctIndex: 0,
  explanation: 'Paris is the capital.',
  ...overrides,
});

describe('extractJson', () => {
  it('parses plain JSON', () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
  });
  it('strips markdown code fences', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });
  it('finds JSON wrapped in chatty text', () => {
    expect(extractJson('Sure! Here is your quiz: {"a":[1,2]} Hope it helps')).toEqual({ a: [1, 2] });
  });
  it('throws a retryable AIError on garbage', () => {
    try {
      extractJson('not json at all');
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(AIError);
      expect((err as AIError).retryable).toBe(true);
    }
  });
});

describe('stripOptionLabel', () => {
  it.each([
    ['A) Paris', 'Paris'],
    ['b. Berlin', 'Berlin'],
    ['(C) Madrid', 'Madrid'],
    ['4: Rome', 'Rome'],
    ['A - Lisbon', 'Lisbon'],
    ['Apple', 'Apple'],
    ['A.I. systems', 'A.I. systems'],
  ])('%s → %s', (input, expected) => {
    expect(stripOptionLabel(input)).toBe(expected);
  });
});

describe('parseQuizResponse', () => {
  it('accepts a valid question and keeps the correct answer after shuffling', () => {
    for (let i = 0; i < 20; i++) {
      const { questions } = parse({ title: 'Geo', questions: [mcq()] });
      const q = questions[0]!;
      expect(q.options).toHaveLength(4);
      expect(q.options[q.correctIndex]).toBe('Paris');
      expect(q.timeLimitSec).toBe(20);
    }
  });

  it('actually shuffles options (removes position bias)', () => {
    const rng = () => 0; // deterministic: always swaps with index 0
    const { questions } = parseQuizResponse(JSON.stringify({ questions: [mcq()] }), {
      ...opts,
      allowedTypes: ['mcq'],
      rng,
    });
    expect(questions[0]!.correctIndex).not.toBe(0);
  });

  it('resolves the answer from text, letters and 1-based-free variations', () => {
    const { questions } = parse({
      questions: [
        mcq({ correctIndex: undefined, answer: 'Paris' }),
        mcq({
          question: 'Largest planet?',
          options: ['A) Mars', 'B) Jupiter', 'C) Venus', 'D) Earth'],
          correctIndex: undefined,
          correctAnswer: 'B',
        }),
        mcq({ question: 'Smallest prime?', options: ['1', '2', '3', '4'], correctIndex: '1' }),
      ],
    });
    expect(questions).toHaveLength(3);
    expect(questions[0]!.options[questions[0]!.correctIndex]).toBe('Paris');
    expect(questions[1]!.options[questions[1]!.correctIndex]).toBe('Jupiter');
    expect(questions[2]!.options[questions[2]!.correctIndex]).toBe('2');
  });

  it('canonicalises true/false questions', () => {
    const { questions } = parse({
      questions: [
        { type: 'true_false', question: 'The sun is a star.', options: ['true', 'false'], correctIndex: 0 },
        { type: 'True/False', question: 'Water boils at 50°C at sea level.', options: ['Yes', 'No'], answer: 'No' },
        { type: 'true_false', question: 'Humans have 4 lungs.', answer: false },
      ],
    });
    expect(questions.map((q) => q.options)).toEqual([
      ['True', 'False'],
      ['True', 'False'],
      ['True', 'False'],
    ]);
    expect(questions.map((q) => q.correctIndex)).toEqual([0, 1, 1]);
  });

  it('rejects out-of-range answers, missing text and duplicate options', () => {
    const { questions, rejected } = parse({
      questions: [
        mcq({ correctIndex: 7 }),
        mcq({ question: '' }),
        mcq({ question: 'Dupes?', options: ['Same', 'same', 'SAME', 'Other'], correctIndex: 3 }),
      ],
    });
    expect(questions).toHaveLength(0);
    expect(rejected.map((r) => r.reason)).toEqual([
      'could not determine correct answer',
      'missing question text',
      'not enough distinct options',
    ]);
  });

  it('drops question types that were not requested', () => {
    const { questions, rejected } = parse(
      {
        questions: [
          mcq(),
          { type: 'true_false', question: 'Sky is blue?', options: ['True', 'False'], correctIndex: 0 },
        ],
      },
      { allowedTypes: ['mcq'] },
    );
    expect(questions).toHaveLength(1);
    expect(rejected[0]!.reason).toMatch(/not requested/);
  });

  it('removes duplicate questions', () => {
    const { questions, rejected } = parse({ questions: [mcq(), mcq({ question: 'what is the capital of France' })] });
    expect(questions).toHaveLength(1);
    expect(rejected[0]!.reason).toBe('duplicate question');
  });

  it('trims extra options to the correct answer + 3 distractors', () => {
    const { questions } = parse({ questions: [mcq({ options: ['Paris', 'A', 'B', 'C', 'D', 'E'], correctIndex: 0 })] });
    expect(questions[0]!.options).toHaveLength(4);
    expect(questions[0]!.options).toContain('Paris');
  });

  it('accepts a bare array of questions', () => {
    const { questions, title } = parse([mcq()]);
    expect(questions).toHaveLength(1);
    expect(title).toBeNull();
  });

  it('throws when there is no questions array', () => {
    expect(() => parse({ foo: 'bar' })).toThrow(AIError);
  });
});
