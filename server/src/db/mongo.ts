import type { GameReport, Quiz } from '@quizcraft/shared';
import mongoose, { Schema } from 'mongoose';
import { newId } from '../utils/random';
import {
  toReportSummary,
  type QuizRepository,
  type QuizSummary,
  type ReportRepository,
  type Repositories,
} from './repositories';

const QuestionSubSchema = new Schema(
  {
    id: { type: String, required: true },
    type: { type: String, enum: ['mcq', 'true_false'], required: true },
    text: { type: String, required: true },
    options: { type: [String], required: true },
    correctIndex: { type: Number, required: true },
    explanation: { type: String, default: '' },
    timeLimitSec: { type: Number, required: true },
  },
  { _id: false },
);

const QuizMongoSchema = new Schema(
  {
    _id: { type: String, default: newId },
    title: { type: String, required: true },
    topic: { type: String, default: '' },
    description: { type: String, default: '' },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard', 'mixed'], default: 'medium' },
    source: { type: String, enum: ['ai', 'demo', 'manual'], required: true },
    model: { type: String },
    questions: { type: [QuestionSubSchema], required: true },
  },
  { timestamps: true, versionKey: false },
);
QuizMongoSchema.index({ updatedAt: -1 });

/** Reports are stored as a single document — they are written once and read whole. */
const ReportMongoSchema = new Schema(
  {
    _id: { type: String, required: true },
    endedAt: { type: Date, required: true, index: true },
    data: { type: Schema.Types.Mixed, required: true },
  },
  { versionKey: false },
);

const QuizModel = mongoose.model('Quiz', QuizMongoSchema);
const ReportModel = mongoose.model('Report', ReportMongoSchema);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toQuiz(doc: any): Quiz {
  return {
    id: String(doc._id),
    title: doc.title,
    topic: doc.topic ?? '',
    description: doc.description ?? '',
    difficulty: doc.difficulty,
    source: doc.source,
    model: doc.model ?? undefined,
    questions: (doc.questions ?? []).map((q: Quiz['questions'][number]) => ({
      id: q.id,
      type: q.type,
      text: q.text,
      options: [...q.options],
      correctIndex: q.correctIndex,
      explanation: q.explanation ?? '',
      timeLimitSec: q.timeLimitSec,
    })),
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

class MongoQuizRepository implements QuizRepository {
  async create(data: Parameters<QuizRepository['create']>[0]) {
    const doc = await QuizModel.create(data);
    return toQuiz(doc.toObject());
  }

  async update(id: string, data: Parameters<QuizRepository['update']>[1]) {
    const doc = await QuizModel.findByIdAndUpdate(id, data, { new: true, runValidators: true }).lean();
    return doc ? toQuiz(doc) : null;
  }

  async findById(id: string) {
    const doc = await QuizModel.findById(id).lean();
    return doc ? toQuiz(doc) : null;
  }

  async list(limit = 100): Promise<QuizSummary[]> {
    const docs = await QuizModel.aggregate([
      { $sort: { updatedAt: -1 } },
      { $limit: limit },
      {
        $project: {
          title: 1,
          topic: 1,
          difficulty: 1,
          source: 1,
          createdAt: 1,
          updatedAt: 1,
          questionCount: { $size: '$questions' },
        },
      },
    ]);
    return docs.map((d) => ({
      id: String(d._id),
      title: d.title,
      topic: d.topic ?? '',
      difficulty: d.difficulty,
      source: d.source,
      questionCount: d.questionCount,
      createdAt: new Date(d.createdAt).toISOString(),
      updatedAt: new Date(d.updatedAt).toISOString(),
    }));
  }

  async delete(id: string) {
    const res = await QuizModel.deleteOne({ _id: id });
    return res.deletedCount === 1;
  }
}

class MongoReportRepository implements ReportRepository {
  async save(report: GameReport) {
    await ReportModel.updateOne(
      { _id: report.id },
      { $set: { endedAt: new Date(report.endedAt), data: report } },
      { upsert: true },
    );
  }

  async findById(id: string) {
    const doc = await ReportModel.findById(id).lean<{ data: GameReport }>();
    return doc ? doc.data : null;
  }

  async list(limit = 100) {
    const docs = await ReportModel.find().sort({ endedAt: -1 }).limit(limit).lean<Array<{ data: GameReport }>>();
    return docs.map((d) => toReportSummary(d.data));
  }
}

export async function createMongoRepositories(uri: string): Promise<Repositories> {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8_000 });
  return {
    kind: 'mongo',
    quizzes: new MongoQuizRepository(),
    reports: new MongoReportRepository(),
    close: () => mongoose.disconnect(),
  };
}
