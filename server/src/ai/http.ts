import { AIError } from '../utils/errors';

/** POST JSON and map transport/HTTP failures to typed, retry-aware errors. */
export async function postJSON(
  url: string,
  body: unknown,
  headers: Record<string, string>,
  signal?: AbortSignal,
): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError' || (err as Error).name === 'TimeoutError') {
      throw new AIError('The AI provider took too long to respond', true);
    }
    throw new AIError(`Could not reach the AI provider: ${(err as Error).message}`, true);
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    const retryable = res.status === 429 || res.status >= 500;
    const hint =
      res.status === 401 || res.status === 403
        ? 'Check your API key.'
        : res.status === 429
          ? 'Rate limit or quota exceeded.'
          : '';
    throw new AIError(
      `AI provider returned HTTP ${res.status}. ${hint} ${text.slice(0, 300)}`.trim(),
      retryable,
      res.status,
    );
  }
  return res.json();
}
