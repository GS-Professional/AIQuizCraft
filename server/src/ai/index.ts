import type { Env } from '../config/env';
import { GeminiProvider } from './providers/gemini';
import { MockProvider } from './providers/mock';
import { OpenAICompatibleProvider } from './providers/openai';
import type { LLMProvider } from './types';

/** Pick a provider from configuration. `auto` prefers Gemini → OpenAI-compatible → demo bank. */
export function createProvider(env: Env): LLMProvider {
  const choice = env.AI_PROVIDER;
  if ((choice === 'gemini' || choice === 'auto') && env.GEMINI_API_KEY) {
    return new GeminiProvider(env.GEMINI_API_KEY, env.GEMINI_MODEL);
  }
  if ((choice === 'openai' || choice === 'auto') && env.OPENAI_API_KEY) {
    return new OpenAICompatibleProvider(env.OPENAI_API_KEY, env.OPENAI_MODEL, env.OPENAI_BASE_URL);
  }
  return new MockProvider();
}

export { generateQuiz } from './generator';
export type { LLMProvider } from './types';
