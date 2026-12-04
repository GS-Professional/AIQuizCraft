import type { GameReport, Quiz } from '@quizcraft/shared';
import { newId } from '../utils/random';
import {
  toQuizSummary,
  toReportSummary,
  type QuizRepository,
  type ReportRepository,
  type Repositories,
} from './repositories';

const clone = <T>(v: T): T => structuredClone(v);

export class MemoryQuizRepository implements QuizRepository {
  private readonly items = new Map<string, Quiz>();

  async create(data: Parameters<QuizRepository['create']>[0]): Promise<Quiz> {
    const now = new Date().toISOString();
    const quiz: Quiz = { ...clone(data), id: newId(), createdAt: now, updatedAt: now };
    this.items.set(quiz.id, quiz);
    return clone(quiz);
  }

  async update(id: string, data: Parameters<QuizRepository['update']>[1]): Promise<Quiz | null> {
    const existing = this.items.get(id);
    if (!existing) return null;
    const updated: Quiz = { ...existing, ...clone(data), updatedAt: new Date().toISOString() };
    this.items.set(id, updated);
    return clone(updated);
  }

  async findById(id: string) {
    const q = this.items.get(id);
    return q ? clone(q) : null;
  }

  async list(limit = 100) {
    return [...this.items.values()]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, limit)
      .map(toQuizSummary);
  }

  async delete(id: string) {
    return this.items.delete(id);
  }
}

export class MemoryReportRepository implements ReportRepository {
  private readonly items = new Map<string, GameReport>();

  async save(report: GameReport) {
    this.items.set(report.id, clone(report));
  }

  async findById(id: string) {
    const r = this.items.get(id);
    return r ? clone(r) : null;
  }

  async list(limit = 100) {
    return [...this.items.values()]
      .sort((a, b) => b.endedAt.localeCompare(a.endedAt))
      .slice(0, limit)
      .map(toReportSummary);
  }
}

export function createMemoryRepositories(): Repositories {
  return {
    kind: 'memory',
    quizzes: new MemoryQuizRepository(),
    reports: new MemoryReportRepository(),
    close: async () => {},
  };
}
