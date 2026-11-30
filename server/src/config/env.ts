import { z } from 'zod';

const originList = z
  .string()
  .trim()
  .min(1)
  .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean))
  .pipe(z.array(z.url({ protocol: /^https?$/ })).min(1));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  MONGODB_URI: z
    .string()
    .trim()
    .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  CLIENT_ORIGIN: originList,
});

export interface Config {
  readonly env: 'development' | 'test' | 'production';
  readonly isProduction: boolean;
  readonly port: number;
  readonly mongodbUri: string;
  readonly clientOrigins: readonly string[];
}

export class ConfigError extends Error {
  override readonly name = 'ConfigError';
}

/**
 * Pure: validates an env-like object and returns typed config.
 * Throws ConfigError listing every missing/invalid variable at once.
 */
export function loadConfig(source: NodeJS.ProcessEnv): Config {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const lines = result.error.issues.map((issue) => {
      const key = issue.path.join('.') || '(root)';
      const reason = source[key] === undefined ? 'is required but not set' : issue.message;
      return `  - ${key}: ${reason}`;
    });
    throw new ConfigError(
      `Invalid environment configuration:\n${lines.join('\n')}\n` +
        'See server/.env.example for the full list of variables.',
    );
  }

  const env = result.data;
  return Object.freeze({
    env: env.NODE_ENV,
    isProduction: env.NODE_ENV === 'production',
    port: env.PORT,
    mongodbUri: env.MONGODB_URI,
    clientOrigins: Object.freeze(env.CLIENT_ORIGIN),
  });
}

function loadOrExit(): Config {
  try {
    return loadConfig(process.env);
  } catch (error) {
    if (error instanceof ConfigError) {
      // Fail fast with a readable message instead of a stack trace.
      console.error(`\n${error.message}\n`);
      process.exit(1);
    }
    throw error;
  }
}

export const config: Config = loadOrExit();
