import type {
  AIStatusResponse,
  CreateGameResponse,
  GameLookupResponse,
  GameReport,
  GenerateQuizRequestInput,
  GenerateQuizResponse,
  Quiz,
  QuizInput,
  QuizSummary,
  ReportSummary,
} from '@quizcraft/shared';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly details?: Array<{ path: string; message: string }>,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...init.headers },
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection.', 0);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status, data.details);
  return data as T;
}

const json = (body: unknown) => JSON.stringify(body);

export const api = {
  aiStatus: () => request<AIStatusResponse>('/ai/status'),

  generateQuiz: (body: GenerateQuizRequestInput) =>
    request<GenerateQuizResponse>('/quizzes/generate', { method: 'POST', body: json(body) }),
  listQuizzes: () => request<QuizSummary[]>('/quizzes'),
  getQuiz: (id: string) => request<Quiz>(`/quizzes/${id}`),
  createQuiz: (body: QuizInput) => request<Quiz>('/quizzes', { method: 'POST', body: json(body) }),
  updateQuiz: (id: string, body: QuizInput) => request<Quiz>(`/quizzes/${id}`, { method: 'PUT', body: json(body) }),
  deleteQuiz: (id: string) => request<void>(`/quizzes/${id}`, { method: 'DELETE' }),

  createGame: (quizId: string) => request<CreateGameResponse>('/games', { method: 'POST', body: json({ quizId }) }),
  lookupGame: (pin: string) => request<GameLookupResponse>(`/games/${pin}`),

  listReports: () => request<ReportSummary[]>('/reports'),
  getReport: (id: string) => request<GameReport>(`/reports/${id}`),
};
