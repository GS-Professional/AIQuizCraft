import type { GameReport, Quiz, QuizInput, QuizSource, QuizSummary, ReportSummary } from '@quizcraft/shared';

export type { QuizSummary, ReportSummary };

export interface NewQuiz extends QuizInput {
  source: QuizSource;
  model?: string;
}

/** Persistence is abstracted so the app runs with MongoDB in production and in-memory for dev/tests. */
export interface QuizRepository {
  create(data: NewQuiz): Promise<Quiz>;
  update(id: string, data: QuizInput): Promise<Quiz | null>;
  findById(id: string): Promise<Quiz | null>;
  list(limit?: number): Promise<QuizSummary[]>;
  delete(id: string): Promise<boolean>;
}

export interface ReportRepository {
  save(report: GameReport): Promise<void>;
  findById(id: string): Promise<GameReport | null>;
  list(limit?: number): Promise<ReportSummary[]>;
}

export interface Repositories {
  quizzes: QuizRepository;
  reports: ReportRepository;
  kind: 'mongo' | 'memory';
  close(): Promise<void>;
}

export const toQuizSummary = (q: Quiz): QuizSummary => ({
  id: q.id,
  title: q.title,
  topic: q.topic,
  difficulty: q.difficulty,
  questionCount: q.questions.length,
  source: q.source,
  createdAt: q.createdAt,
  updatedAt: q.updatedAt,
});

export const toReportSummary = (r: GameReport): ReportSummary => ({
  id: r.id,
  quizTitle: r.quizTitle,
  playerCount: r.playerCount,
  questionsPlayed: r.questionsPlayed,
  endedAt: r.endedAt,
  winner: r.leaderboard[0]?.nickname ?? null,
});
