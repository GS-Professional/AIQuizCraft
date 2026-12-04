import {
  CreateGameRequestSchema,
  PinSchema,
  type CreateGameResponse,
  type GameLookupResponse,
} from '@quizcraft/shared';
import { Router } from 'express';
import type { QuizRepository, ReportRepository } from '../db/repositories';
import type { GameManager } from '../game/GameManager';
import { HttpError } from '../utils/errors';

export function gameRoutes(manager: GameManager, quizzes: QuizRepository) {
  const router = Router();

  /** Start a live session for a saved quiz. The host key authenticates the host's socket. */
  router.post('/', async (req, res) => {
    const { quizId } = CreateGameRequestSchema.parse(req.body);
    const quiz = await quizzes.findById(quizId);
    if (!quiz) throw new HttpError(404, 'Quiz not found');
    const { session, hostKey } = manager.create(quiz);
    const body: CreateGameResponse = { pin: session.pin, hostKey };
    res.status(201).json(body);
  });

  /** Lets the join screen validate a PIN before asking for a nickname. */
  router.get('/:pin', (req, res) => {
    const pin = PinSchema.parse(req.params.pin);
    const session = manager.get(pin);
    if (!session) throw new HttpError(404, 'No game found with that PIN');
    const body: GameLookupResponse = {
      pin,
      quizTitle: session.quiz.title,
      phase: session.phase,
      playerCount: session.players.size,
    };
    res.json(body);
  });

  return router;
}

export function reportRoutes(reports: ReportRepository) {
  const router = Router();
  router.get('/', async (_req, res) => {
    res.json(await reports.list());
  });
  router.get('/:id', async (req, res) => {
    const report = await reports.findById(req.params.id);
    if (!report) throw new HttpError(404, 'Report not found');
    res.json(report);
  });
  return router;
}
