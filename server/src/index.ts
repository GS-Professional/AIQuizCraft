import { createProvider } from './ai';
import { createApp, defaultClientDist } from './app';
import { env } from './config/env';
import { createMemoryRepositories } from './db/memory';
import type { Repositories } from './db/repositories';
import { logger } from './utils/logger';

async function main() {
  let repos: Repositories;
  if (env.MONGODB_URI) {
    const { createMongoRepositories } = await import('./db/mongo');
    repos = await createMongoRepositories(env.MONGODB_URI);
    logger.info('Connected to MongoDB');
  } else {
    repos = createMemoryRepositories();
    logger.warn('MONGODB_URI not set — using in-memory storage (data resets on restart)');
  }

  const provider = createProvider(env);
  if (provider.isDemo) {
    logger.warn('No AI API key configured — running in DEMO mode with a built-in question bank');
  } else {
    logger.info({ provider: provider.name, model: provider.model }, 'AI provider ready');
  }

  const { httpServer, io, manager } = createApp({
    repos,
    provider,
    logger,
    config: {
      corsOrigins: env.CORS_ORIGIN?.split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      aiTimeoutMs: env.AI_TIMEOUT_MS,
      maxPlayersPerGame: env.MAX_PLAYERS_PER_GAME,
      generateRateLimitPerMin: env.GENERATE_RATE_LIMIT_PER_MIN,
      clientDist: defaultClientDist,
    },
  });

  httpServer.listen(env.PORT, env.HOST, () => {
    logger.info(`QuizCraft AI server listening on http://${env.HOST}:${env.PORT}`);
  });

  const shutdown = async (signal: string) => {
    logger.info(`${signal} received, shutting down gracefully`);
    manager.shutdown();
    io.close();
    httpServer.close();
    await repos.close();
    process.exit(0);
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start server');
  process.exit(1);
});
