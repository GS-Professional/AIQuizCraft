import { AIError } from '../../utils/errors';
import { postJSON } from '../http';
import type { LLMCallOptions, LLMPrompt, LLMProvider } from '../types';

/** Gemini structured-output schema (OpenAPI subset) — the model is constrained to this shape. */
const RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    title: { type: 'STRING' },
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          type: { type: 'STRING', enum: ['mcq', 'true_false'] },
          question: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'STRING' } },
          correctIndex: { type: 'INTEGER' },
          explanation: { type: 'STRING' },
        },
        required: ['type', 'question', 'options', 'correctIndex', 'explanation'],
        propertyOrdering: ['type', 'question', 'options', 'correctIndex', 'explanation'],
      },
    },
  },
  required: ['title', 'questions'],
  propertyOrdering: ['title', 'questions'],
};

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  promptFeedback?: { blockReason?: string };
}

export class GeminiProvider implements LLMProvider {
  readonly name = 'gemini';
  readonly isDemo = false;

  constructor(
    private readonly apiKey: string,
    readonly model: string,
  ) {}

  async generateJSON(prompt: LLMPrompt, options: LLMCallOptions = {}): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;
    const data = (await postJSON(
      url,
      {
        systemInstruction: { parts: [{ text: prompt.system }] },
        contents: [{ role: 'user', parts: [{ text: prompt.user }] }],
        generationConfig: {
          temperature: options.temperature ?? 0.7,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
        },
      },
      { 'x-goog-api-key': this.apiKey },
      options.signal,
    )) as GeminiResponse;

    if (data.promptFeedback?.blockReason) {
      throw new AIError(`The request was blocked by the AI safety filter (${data.promptFeedback.blockReason}).`);
    }
    const candidate = data.candidates?.[0];
    const text = candidate?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
    if (!text) {
      throw new AIError(
        `The AI returned an empty response (finishReason: ${candidate?.finishReason ?? 'unknown'}).`,
        true,
      );
    }
    return text;
  }
}
