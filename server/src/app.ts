import fs from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AIStatusResponse } from '@quizcraft/shared';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { Server } from 'socket.io';
import type { LLMProvider } from './ai';
import type { Repositories } from './db/repositories';
import { GameManager } from './game/GameManager';
import { errorHandler, notFound } from './middleware/error';
import { gameRoutes, reportRoutes } from './routes/games';
import { quizRoutes } from './routes/quizzes';
import { registerSocketHandlers, type IOServer } from './socket';
import type { Logger } from './utils/logger';

export interface AppConfig {
  corsOrigins?: string[];
  aiTimeoutMs: number;
  maxPlayersPerGame: number;
  generateRateLimitPerMin: number;
  countdownMs?: number;
  /** Directory of the built React app to serve (production). */
  clientDist?: string;
}

export interface AppDeps {
  repos: Repositories;
  provider: LLMProvider;
  logger: Logger;
  config: AppConfig;
}

/** Builds the HTTP + WebSocket server without listening — makes integration testing easy. */
export function createApp({ repos, provider, logger, config }: AppDeps) {
  const app = express();
  const httpServer = createServer(app);
  const manager = new GameManager({
    maxPlayersPerGame: config.maxPlayersPerGame,
    countdownMs: config.countdownMs,
  });

  const corsOptions = config.corsOrigins?.length ? { origin: config.corsOrigins, credentials: true } : undefined;

  const io: IOServer = new Server(httpServer, {
    cors: corsOptions,
    maxHttpBufferSize: 64 * 1024, // payloads are tiny; reject anything large
    pingInterval: 20_000,
    pingTimeout: 20_000,
  });

  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          connectSrc: ["'self'", 'ws:', 'wss:'],
          imgSrc: ["'self'", 'data:'],
          styleSrc: ["'self'", "'unsafe-inline'"],
          upgradeInsecureRequests: null,
        },
      },
    }),
  );
  app.use(compression());
  if (corsOptions) app.use(cors(corsOptions));
  app.use(express.json({ limit: '100kb' }));

  const generateLimiter = rateLimit({
    windowMs: 60_000,
    limit: config.generateRateLimitPerMin,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { error: 'Too many quiz generations. Please wait a minute and try again.' },
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', uptime: Math.round(process.uptime()), activeGames: manager.size, storage: repos.kind });
  });

  app.get('/api/ai/status', (_req, res) => {
    const body: AIStatusResponse = { provider: provider.name, model: provider.model, demoMode: provider.isDemo };
    res.json(body);
  });

  app.use(
    '/api/quizzes',
    quizRoutes({ quizzes: repos.quizzes, provider, aiTimeoutMs: config.aiTimeoutMs, generateLimiter, logger }),
  );
  app.use('/api/games', gameRoutes(manager, repos.quizzes));
  app.use('/api/reports', reportRoutes(repos.reports));
  app.use('/api', notFound);

  // Serve the React build in production (single deployable unit).
  if (config.clientDist && fs.existsSync(path.join(config.clientDist, 'index.html'))) {
    app.use(express.static(config.clientDist, { maxAge: '1h', index: false }));
    app.use((req, res, next) => {
      if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/socket.io')) return next();
      res.sendFile(path.join(config.clientDist!, 'index.html'));
    });
  }

  app.use(errorHandler(logger));

  registerSocketHandlers(io, manager, repos.reports, logger);
  manager.startSweeper();

  return { app, httpServer, io, manager };
}

export const defaultClientDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../client/dist');
