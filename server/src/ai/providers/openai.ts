import { AIError } from '../../utils/errors';
import { postJSON } from '../http';
import type { LLMCallOptions, LLMPrompt, LLMProvider } from '../types';

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: string | null }; finish_reason?: string }>;
}

/**
 * Works with any OpenAI-compatible Chat Completions API:
 * OpenAI, Groq, OpenRouter, Together, Ollama (http://localhost:11434/v1), LM Studio, ...
 */
export class OpenAICompatibleProvider implements LLMProvider {
  readonly name = 'openai';
  readonly isDemo = false;

  constructor(
    private readonly apiKey: string,
    readonly model: string,
    private readonly baseUrl: string,
  ) {}

  async generateJSON(prompt: LLMPrompt, options: LLMCallOptions = {}): Promise<string> {
    const data = (await postJSON(
      `${this.baseUrl.replace(/\/+$/, '')}/chat/completions`,
      {
        model: this.model,
        temperature: options.temperature ?? 0.7,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: prompt.system },
          { role: 'user', content: prompt.user },
        ],
      },
      { Authorization: `Bearer ${this.apiKey}` },
      options.signal,
    )) as ChatCompletionResponse;

    const text = data.choices?.[0]?.message?.content ?? '';
    if (!text) throw new AIError('The AI returned an empty response.', true);
    return text;
  }
}
