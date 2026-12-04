import type { GenerateQuizRequest, Question } from '@quizcraft/shared';
import type { Logger } from '../utils/logger';
import { AIError } from '../utils/errors';
import type { Rng } from '../utils/random';
import { fingerprint, parseQuizResponse } from './parse';
import { buildQuizPrompt } from './prompt';
import type { LLMProvider } from './types';

export interface GeneratedQuiz {
  title: string;
  questions: Question[];
  warnings: string[];
  provider: string;
  model: string;
  isDemo: boolean;
}

export interface GeneratorOptions {
  timeoutMs: number;
  /** Max LLM round-trips used to "top up" when some questions were rejected. */
  maxRounds?: number;
  /** Retries per round for transient errors (429 / 5xx / timeouts / bad JSON). */
  maxRetries?: number;
  baseDelayMs?: number;
  rng?: Rng;
  logger?: Pick<Logger, 'info' | 'warn'>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Exponential backoff with jitter for retryable AI errors. */
export async function withRetry<T>(
  fn: (attempt: number) => Promise<T>,
  { maxRetries, baseDelayMs }: { maxRetries: number; baseDelayMs: number },
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      const retryable = err instanceof AIError && err.retryable;
      if (!retryable || attempt === maxRetries) break;
      await sleep(baseDelayMs * 2 ** attempt + Math.random() * baseDelayMs);
    }
  }
  throw lastError;
}

const titleCase = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
    .slice(0, 60);

/**
 * Generate a validated quiz.
 *  1. Prompt the model for N questions (structured JSON output).
 *  2. Parse + validate + repair; drop anything unsafe; de-duplicate.
 *  3. If fewer than N survived, ask again for the remainder (telling the model what to avoid).
 */
export async function generateQuiz(
  req: GenerateQuizRequest,
  provider: LLMProvider,
  opts: GeneratorOptions,
): Promise<GeneratedQuiz> {
  const maxRounds = opts.maxRounds ?? 3;
  const maxRetries = opts.maxRetries ?? 2;
  const baseDelayMs = opts.baseDelayMs ?? 800;

  const collected: Question[] = [];
  const seen = new Set<string>();
  const warnings: string[] = [];
  let title: string | null = null;
  let totalRejected = 0;

  for (let round = 0; round < maxRounds && collected.length < req.numQuestions; round++) {
    const needed = req.numQuestions - collected.length;
    const prompt = buildQuizPrompt(
      req,
      needed,
      collected.map((q) => q.text),
    );

    const result = await withRetry(
      async () => {
        const raw = await provider.generateJSON(prompt, { signal: AbortSignal.timeout(opts.timeoutMs) });
        return parseQuizResponse(raw, {
          allowedTypes: req.questionTypes,
          timeLimitSec: req.timeLimitSec,
          rng: opts.rng,
        });
      },
      { maxRetries, baseDelayMs },
    );

    title ??= result.title;
    totalRejected += result.rejected.length;
    if (result.rejected.length) {
      opts.logger?.warn({ round, rejected: result.rejected }, 'AI questions rejected by validator');
    }

    let added = 0;
    for (const q of result.questions) {
      const key = fingerprint(q.text);
      if (seen.has(key) || collected.length >= req.numQuestions) continue;
      seen.add(key);
      collected.push(q);
      added++;
    }
    opts.logger?.info({ round, added, total: collected.length, wanted: req.numQuestions }, 'AI generation round');
    if (added === 0) break; // Model is not producing anything new — stop burning tokens.
  }

  if (collected.length === 0) {
    throw new AIError('The AI could not produce any valid questions for this topic. Try rephrasing it.');
  }
  if (collected.length < req.numQuestions) {
    warnings.push(`Generated ${collected.length} of ${req.numQuestions} requested questions.`);
  }
  if (totalRejected > 0) {
    warnings.push(`${totalRejected} low-quality question(s) were automatically discarded.`);
  }
  if (provider.isDemo) {
    warnings.push('Demo mode: no AI API key configured, so questions come from a built-in sample bank.');
  }

  return {
    title: title ?? titleCase(req.topic),
    questions: collected,
    warnings,
    provider: provider.name,
    model: provider.model,
    isDemo: provider.isDemo,
  };
}
