import { GenerateQuizRequestSchema, QuizInputSchema, type GenerateQuizResponse } from '@quizcraft/shared';
import { Router, type RequestHandler } from 'express';
import { generateQuiz, type LLMProvider } from '../ai';
import type { QuizRepository } from '../db/repositories';
import { HttpError } from '../utils/errors';
import type { Logger } from '../utils/logger';

interface Deps {
  quizzes: QuizRepository;
  provider: LLMProvider;
  aiTimeoutMs: number;
  generateLimiter: RequestHandler;
  logger: Logger;
}

export function quizRoutes({ quizzes, provider, aiTimeoutMs, generateLimiter, logger }: Deps) {
  const router = Router();

  /** Prompt → validated quiz, saved as a draft the educator can review/edit before hosting. */
  router.post('/generate', generateLimiter, async (req, res) => {
    const request = GenerateQuizRequestSchema.parse(req.body);
    const started = Date.now();
    const generated = await generateQuiz(request, provider, { timeoutMs: aiTimeoutMs, logger });
    const quiz = await quizzes.create({
      title: generated.title,
      topic: request.topic,
      description: request.audience ? `For ${request.audience}` : '',
      difficulty: request.difficulty,
      questions: generated.questions,
      source: generated.isDemo ? 'demo' : 'ai',
      model: `${generated.provider}:${generated.model}`,
    });
    logger.info(
      { quizId: quiz.id, questions: quiz.questions.length, ms: Date.now() - started, model: quiz.model },
      'Quiz generated',
    );
    const body: GenerateQuizResponse = { quiz, warnings: generated.warnings };
    res.status(201).json(body);
  });

  router.get('/', async (_req, res) => {
    res.json(await quizzes.list());
  });

  router.post('/', async (req, res) => {
    const input = QuizInputSchema.parse(req.body);
    res.status(201).json(await quizzes.create({ ...input, source: 'manual' }));
  });

  router.get('/:id', async (req, res) => {
    const quiz = await quizzes.findById(req.params.id);
    if (!quiz) throw new HttpError(404, 'Quiz not found');
    res.json(quiz);
  });

  router.put('/:id', async (req, res) => {
    const input = QuizInputSchema.parse(req.body);
    const quiz = await quizzes.update(req.params.id, input);
    if (!quiz) throw new HttpError(404, 'Quiz not found');
    res.json(quiz);
  });

  router.delete('/:id', async (req, res) => {
    if (!(await quizzes.delete(req.params.id))) throw new HttpError(404, 'Quiz not found');
    res.status(204).end();
  });

  return router;
}
