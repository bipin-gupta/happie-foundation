import { z } from 'zod';

const originList = z
  .string()
  .trim()
  .min(1)
  .transform((value) => value.split(',').map((origin) => origin.trim()).filter(Boolean))
  .pipe(z.array(z.url({ protocol: /^https?$/ })).min(1));

/**
 * Express "trust proxy": how many proxy hops (or which proxy IPs) to trust
 * when reading the client IP from X-Forwarded-For.
 * "false" (default) | a hop count like "1" | comma-separated IPs/subnets.
 * "true" is rejected: it trusts any client-supplied header, so anyone could
 * fake their IP and bypass rate limits.
 */
const trustProxy = z
  .string()
  .trim()
  .default('false')
  .transform((value, ctx): false | number | string[] => {
    const lower = value.toLowerCase();
    if (lower === 'false' || lower === '') return false;
    if (/^\d+$/.test(value)) return Number(value);
    if (lower === 'true') {
      ctx.addIssue({
        code: 'custom',
        message: '"true" trusts any X-Forwarded-For header; use a hop count (e.g. 1) or proxy IPs',
      });
      return z.NEVER;
    }
    return value.split(',').map((part) => part.trim()).filter(Boolean);
  });

/** Optional variable where an empty value (e.g. `CLOUDINARY_API_KEY=` in .env) means "not set". */
const optionalNonEmpty = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined));

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  MONGODB_URI: z
    .string()
    .trim()
    .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
  CLIENT_ORIGIN: originList,
  SESSION_SECRET: z.string().min(32, 'must be at least 32 characters'),
  TRUST_PROXY: trustProxy,
  CLOUDINARY_CLOUD_NAME: optionalNonEmpty,
  CLOUDINARY_API_KEY: optionalNonEmpty,
  CLOUDINARY_API_SECRET: optionalNonEmpty,
}).superRefine((env, ctx) => {
  // Cloudinary is optional in development (uploads return 503) but required in production.
  const keys = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'] as const;
  const set = keys.filter((key) => env[key]);
  if (env.NODE_ENV === 'production' || (set.length > 0 && set.length < keys.length)) {
    for (const key of keys) {
      if (!env[key]) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message:
            env.NODE_ENV === 'production'
              ? 'is required in production'
              : 'set all three CLOUDINARY_* variables, or none',
        });
      }
    }
  }
});

export interface Config {
  readonly env: 'development' | 'test' | 'production';
  readonly isProduction: boolean;
  readonly port: number;
  readonly mongodbUri: string;
  readonly clientOrigins: readonly string[];
  readonly sessionSecret: string;
  readonly trustProxy: false | number | readonly string[];
  /** Null when Cloudinary isn't configured (development only). */
  readonly cloudinary: { cloudName: string; apiKey: string; apiSecret: string } | null;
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
      const reason =
        source[key] === undefined && issue.code !== 'custom' ? 'is required but not set' : issue.message;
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
    sessionSecret: env.SESSION_SECRET,
    trustProxy: Array.isArray(env.TRUST_PROXY) ? Object.freeze(env.TRUST_PROXY) : env.TRUST_PROXY,
    cloudinary:
      env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
        ? Object.freeze({
            cloudName: env.CLOUDINARY_CLOUD_NAME,
            apiKey: env.CLOUDINARY_API_KEY,
            apiSecret: env.CLOUDINARY_API_SECRET,
          })
        : null,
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
