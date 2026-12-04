export interface LLMPrompt {
  system: string;
  user: string;
}

export interface LLMCallOptions {
  signal?: AbortSignal;
  temperature?: number;
}

/**
 * Minimal provider contract. Every provider must return a raw string that *should* be JSON.
 * Parsing/validation is deliberately NOT the provider's job — it happens in one place
 * (`parse.ts`) so every model is held to the same rules.
 */
export interface LLMProvider {
  readonly name: string;
  readonly model: string;
  readonly isDemo: boolean;
  generateJSON(prompt: LLMPrompt, options?: LLMCallOptions): Promise<string>;
}
