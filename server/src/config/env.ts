import path from 'node:path';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

// Load `.env` from the repo root (npm workspaces run scripts from /server) or the current dir.
loadDotenv({ path: [path.resolve(process.cwd(), '../.env'), path.resolve(process.cwd(), '.env')], quiet: true });

/** Treat empty strings in .env files as "not set". */
const optionalString = z.preprocess((v) => (v === '' ? undefined : v), z.string().optional());

const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  HOST: z.string().default('0.0.0.0'),
  PORT: z.coerce.number().int().positive().default(4000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  /** Comma separated list of allowed origins. Only needed when client and server are on different origins. */
  CORS_ORIGIN: optionalString,
  /** When unset the app uses an in-memory store (great for local dev & demos). */
  MONGODB_URI: optionalString,

  AI_PROVIDER: z.enum(['auto', 'gemini', 'openai', 'mock']).default('auto'),
  GEMINI_API_KEY: optionalString,
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  OPENAI_API_KEY: optionalString,
  OPENAI_BASE_URL: z.string().url().default('https://api.openai.com/v1'),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),
  AI_TIMEOUT_MS: z.coerce.number().int().positive().default(45_000),

  MAX_PLAYERS_PER_GAME: z.coerce.number().int().positive().default(500),
  GENERATE_RATE_LIMIT_PER_MIN: z.coerce.number().int().positive().default(10),
});

export type Env = z.infer<typeof EnvSchema>;

function loadEnv(): Env {
  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    // eslint-disable-next-line no-console
    console.error(`Invalid environment configuration:\n${details}`);
    process.exit(1);
  }
  return parsed.data;
}

export const env = loadEnv();
export const isProd = env.NODE_ENV === 'production';
