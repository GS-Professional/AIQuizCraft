import { LIMITS, QuestionSchema, type Question, type QuestionType } from '@quizcraft/shared';
import { z } from 'zod';
import { AIError } from '../utils/errors';
import { shortId, shuffle, type Rng } from '../utils/random';

/**
 * LLM output is untrusted input. This module turns "probably JSON" into
 * fully validated `Question` objects, repairing what can be repaired safely and
 * rejecting the rest — never letting a malformed question reach a live game.
 */

/** Lenient shape: accept the common variations different models produce. */
const RawQuestionSchema = z
  .object({
    type: z.string().optional(),
    question: z.string().optional(),
    text: z.string().optional(),
    options: z.array(z.union([z.string(), z.number(), z.boolean()])).optional(),
    choices: z.array(z.union([z.string(), z.number(), z.boolean()])).optional(),
    correctIndex: z.union([z.number(), z.string()]).optional(),
    answer: z.union([z.string(), z.number(), z.boolean()]).optional(),
    correctAnswer: z.union([z.string(), z.number(), z.boolean()]).optional(),
    explanation: z.string().optional(),
  })
  .loose();

const RawQuizSchema = z.object({
  title: z.string().optional(),
  questions: z.array(z.unknown()),
});

export interface ParseOptions {
  allowedTypes: QuestionType[];
  timeLimitSec: number;
  rng?: Rng;
}

export interface ParseResult {
  title: string | null;
  questions: Question[];
  rejected: Array<{ index: number; reason: string }>;
}

/** Extract a JSON value from raw model text (handles ```json fences and chatty prefixes). */
export function extractJson(raw: string): unknown {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    // Fall back to the outermost {...} or [...] block.
    const candidates: Array<[string, string]> = [
      ['{', '}'],
      ['[', ']'],
    ];
    for (const [open, close] of candidates) {
      const start = cleaned.indexOf(open);
      const end = cleaned.lastIndexOf(close);
      if (start !== -1 && end > start) {
        try {
          return JSON.parse(cleaned.slice(start, end + 1));
        } catch {
          /* try next */
        }
      }
    }
    throw new AIError('The AI response was not valid JSON', true);
  }
}

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Strip "A) ", "b. ", "(C) ", "1) " style labels that models like to prepend. */
export const stripOptionLabel = (s: string) => collapse(s.replace(/^\s*(?:\(?[A-Da-d1-4][).:]|[A-Da-d]\s-)\s+/, ''));

const TRUE_WORDS = new Set(['true', 't', 'yes']);
const FALSE_WORDS = new Set(['false', 'f', 'no']);

/** Resolve the correct option index from the many ways a model can express it. */
function resolveCorrectIndex(raw: z.infer<typeof RawQuestionSchema>, options: string[]): number | null {
  if (typeof raw.correctIndex === 'number' && Number.isInteger(raw.correctIndex)) {
    return raw.correctIndex >= 0 && raw.correctIndex < options.length ? raw.correctIndex : null;
  }
  if (typeof raw.correctIndex === 'string' && /^\d+$/.test(raw.correctIndex.trim())) {
    const idx = Number(raw.correctIndex.trim());
    return idx < options.length ? idx : null;
  }
  const answer = raw.correctAnswer ?? raw.answer ?? raw.correctIndex;
  if (answer === undefined) return null;
  if (typeof answer === 'boolean') return answer ? 0 : 1; // only meaningful for TF (True, False)
  const a = collapse(String(answer)).toLowerCase();
  // Letter answer: "B" or "b)"
  const letter = /^\(?([a-d])\)?[.):]?$/.exec(a);
  if (letter?.[1]) {
    const idx = letter[1].charCodeAt(0) - 97;
    return idx < options.length ? idx : null;
  }
  // Text answer: match option text (with or without label).
  const idx = options.findIndex((o) => o.toLowerCase() === stripOptionLabel(a).toLowerCase());
  return idx === -1 ? null : idx;
}

function normalizeQuestion(
  input: unknown,
  opts: ParseOptions,
): { ok: true; question: Question } | { ok: false; reason: string } {
  const parsed = RawQuestionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: 'not an object with question fields' };
  const raw = parsed.data;

  const text = collapse(raw.question ?? raw.text ?? '');
  if (text.length < 3) return { ok: false, reason: 'missing question text' };
  if (text.length > LIMITS.questionMax) return { ok: false, reason: 'question text too long' };

  let options = (raw.options ?? raw.choices ?? []).map((o) => stripOptionLabel(String(o))).filter(Boolean);

  const looksTF =
    raw.type?.toLowerCase().replace(/[^a-z]/g, '') === 'truefalse' ||
    (options.length === 2 && options.every((o) => TRUE_WORDS.has(o.toLowerCase()) || FALSE_WORDS.has(o.toLowerCase())));
  const type: QuestionType = looksTF ? 'true_false' : 'mcq';
  if (!opts.allowedTypes.includes(type)) return { ok: false, reason: `type "${type}" not requested` };

  let correctIndex: number | null;
  if (type === 'true_false') {
    // Canonicalise to ["True", "False"] whatever the model wrote.
    const idx = resolveCorrectIndex(raw, options.length === 2 ? options : ['True', 'False']);
    if (idx === null) return { ok: false, reason: 'could not determine correct answer' };
    const chosen = (options[idx] ?? (idx === 0 ? 'true' : 'false')).toLowerCase();
    correctIndex = TRUE_WORDS.has(chosen) ? 0 : FALSE_WORDS.has(chosen) ? 1 : idx;
    options = ['True', 'False'];
  } else {
    correctIndex = resolveCorrectIndex(raw, options);
    if (correctIndex === null) return { ok: false, reason: 'could not determine correct answer' };
    const correctText = options[correctIndex] as string;

    // De-duplicate options (case-insensitive) while keeping the correct one.
    const seen = new Set<string>();
    options = options.filter((o) => {
      const key = o.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    // Keep the correct answer + up to 3 distractors.
    const distractors = options.filter((o) => o !== correctText).slice(0, 3);
    if (distractors.length < 2) return { ok: false, reason: 'not enough distinct options' };
    if ([correctText, ...distractors].some((o) => o.length > LIMITS.optionMax)) {
      return { ok: false, reason: 'option too long' };
    }
    // Shuffle to remove LLM position bias (models put the right answer first far too often).
    options = shuffle([correctText, ...distractors], opts.rng);
    correctIndex = options.indexOf(correctText);
  }

  const candidate = {
    id: shortId(),
    type,
    text,
    options,
    correctIndex,
    explanation: collapse(raw.explanation ?? '').slice(0, LIMITS.explanationMax),
    timeLimitSec: opts.timeLimitSec,
  };
  const valid = QuestionSchema.safeParse(candidate);
  if (!valid.success) return { ok: false, reason: valid.error.issues[0]?.message ?? 'invalid question' };
  return { ok: true, question: valid.data };
}

export function parseQuizResponse(raw: string, opts: ParseOptions): ParseResult {
  let json = extractJson(raw);
  if (Array.isArray(json)) json = { questions: json };
  const quiz = RawQuizSchema.safeParse(json);
  if (!quiz.success) throw new AIError('The AI response did not contain a "questions" array', true);

  const questions: Question[] = [];
  const rejected: ParseResult['rejected'] = [];
  const seenTexts = new Set<string>();

  quiz.data.questions.forEach((item, index) => {
    const result = normalizeQuestion(item, opts);
    if (!result.ok) {
      rejected.push({ index, reason: result.reason });
      return;
    }
    const key = fingerprint(result.question.text);
    if (seenTexts.has(key)) {
      rejected.push({ index, reason: 'duplicate question' });
      return;
    }
    seenTexts.add(key);
    questions.push(result.question);
  });

  const title = quiz.data.title ? collapse(quiz.data.title).slice(0, LIMITS.titleMax) : null;
  return { title: title || null, questions, rejected };
}

/** Normalised text used for duplicate detection. */
export const fingerprint = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
