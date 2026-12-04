import { z } from 'zod';

/**
 * Single source of truth for validation rules.
 * These schemas are used by the server (API + socket payload validation)
 * and by the client (form validation), so both sides always agree.
 */
export const LIMITS = {
  topicMax: 200,
  sourceTextMax: 12_000,
  audienceMax: 100,
  minQuestions: 1,
  maxQuestionsGenerate: 25,
  maxQuestionsQuiz: 50,
  minTimeLimitSec: 5,
  maxTimeLimitSec: 120,
  titleMax: 120,
  descriptionMax: 500,
  questionMax: 300,
  optionMax: 120,
  explanationMax: 400,
  nicknameMax: 20,
} as const;

export const DifficultySchema = z.enum(['easy', 'medium', 'hard', 'mixed']);
export const QuestionTypeSchema = z.enum(['mcq', 'true_false']);
export const QuizSourceSchema = z.enum(['ai', 'demo', 'manual']);

export const TimeLimitSchema = z.number().int().min(LIMITS.minTimeLimitSec).max(LIMITS.maxTimeLimitSec);

export const QuestionSchema = z
  .object({
    id: z.string().min(1).max(64),
    type: QuestionTypeSchema,
    text: z.string().trim().min(3, 'Question text is too short').max(LIMITS.questionMax),
    options: z.array(z.string().trim().min(1, 'Options cannot be empty').max(LIMITS.optionMax)).min(2).max(4),
    correctIndex: z.number().int().min(0),
    explanation: z.string().trim().max(LIMITS.explanationMax).default(''),
    timeLimitSec: TimeLimitSchema,
  })
  .superRefine((q, ctx) => {
    if (q.correctIndex >= q.options.length) {
      ctx.addIssue({ code: 'custom', path: ['correctIndex'], message: 'Correct answer must be one of the options' });
    }
    if (q.type === 'true_false' && q.options.length !== 2) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'True/False questions must have exactly 2 options' });
    }
    const normalized = q.options.map((o) => o.trim().toLowerCase());
    if (new Set(normalized).size !== normalized.length) {
      ctx.addIssue({ code: 'custom', path: ['options'], message: 'Options must be unique' });
    }
  });

export const QuizInputSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(LIMITS.titleMax),
  topic: z.string().trim().max(LIMITS.topicMax).default(''),
  description: z.string().trim().max(LIMITS.descriptionMax).default(''),
  difficulty: DifficultySchema.default('medium'),
  questions: z.array(QuestionSchema).min(1, 'A quiz needs at least one question').max(LIMITS.maxQuestionsQuiz),
});

export const GenerateQuizRequestSchema = z.object({
  topic: z.string().trim().min(2, 'Please describe a topic').max(LIMITS.topicMax),
  sourceText: z.string().trim().max(LIMITS.sourceTextMax).optional(),
  numQuestions: z.number().int().min(LIMITS.minQuestions).max(LIMITS.maxQuestionsGenerate).default(10),
  difficulty: DifficultySchema.default('medium'),
  questionTypes: z.array(QuestionTypeSchema).min(1).default(['mcq']),
  timeLimitSec: TimeLimitSchema.default(20),
  audience: z.string().trim().max(LIMITS.audienceMax).optional(),
  language: z.string().trim().min(2).max(40).default('English'),
});

export const PinSchema = z.string().regex(/^\d{6}$/, 'Game PIN must be 6 digits');

export const NicknameSchema = z
  .string()
  .trim()
  .min(1, 'Nickname is required')
  .max(LIMITS.nicknameMax, `Nickname must be at most ${LIMITS.nicknameMax} characters`)
  .regex(/^[\p{L}\p{N} _.\-!?]+$/u, 'Nickname contains unsupported characters');

export const CreateGameRequestSchema = z.object({ quizId: z.string().min(1) });

export const HostJoinPayloadSchema = z.object({ pin: PinSchema, hostKey: z.string().min(10).max(200) });
export const PlayerJoinPayloadSchema = z.object({
  pin: PinSchema,
  nickname: NicknameSchema,
  playerId: z.string().min(1).max(64).optional(),
});
export const AnswerPayloadSchema = z.object({
  questionIndex: z.number().int().min(0),
  optionIndex: z.number().int().min(0).max(3),
});
export const KickPayloadSchema = z.object({ playerId: z.string().min(1).max(64) });

export type Difficulty = z.infer<typeof DifficultySchema>;
export type QuestionType = z.infer<typeof QuestionTypeSchema>;
export type QuizSource = z.infer<typeof QuizSourceSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type QuizInput = z.infer<typeof QuizInputSchema>;
export type GenerateQuizRequest = z.infer<typeof GenerateQuizRequestSchema>;
export type GenerateQuizRequestInput = z.input<typeof GenerateQuizRequestSchema>;
export type HostJoinPayload = z.infer<typeof HostJoinPayloadSchema>;
export type PlayerJoinPayload = z.infer<typeof PlayerJoinPayloadSchema>;
export type AnswerPayload = z.infer<typeof AnswerPayloadSchema>;
export type KickPayload = z.infer<typeof KickPayloadSchema>;

export interface Quiz extends QuizInput {
  id: string;
  source: QuizSource;
  model?: string;
  createdAt: string;
  updatedAt: string;
}
