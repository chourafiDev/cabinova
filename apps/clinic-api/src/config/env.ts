import { z } from 'zod';

const base64Key = z
  .string()
  .refine((v) => Buffer.from(v, 'base64').length === 32, {
    message: 'must be 32 bytes, base64-encoded (openssl rand -base64 32)',
  });

const envSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'production', 'test'])
      .default('development'),
    PORT: z.coerce.number().default(4100),
    /**
     * Catalog database (read: which cabinet a subdomain is, its status,
     * offer and database credentials). In production, a role limited to
     * those tables.
     */
    DATABASE_URL: z.url(),
    /**
     * The shared medicines database (the AMMPS list), read only: ideally a
     * role allowed nothing but SELECT; every session is also set read-only.
     * Optional: without it, ordonnances suggest the doctor's own medicines only.
     */
    MEDICINES_DATABASE_URL: z.url().optional(),
    /** Express "trust proxy": the clinic Next.js app proxies /api here. */
    TRUST_PROXY: z.string().default('loopback'),
    /** Requests at least this slow are logged, with their database time (see app.setup.ts). */
    SLOW_REQUEST_MS: z.coerce.number().int().min(0).default(500),
    /** "true": log every request's timing, not only the slow ones. */
    LOG_ALL_REQUESTS: z.stringbool().default(false),
    /**
     * Same master key as admin-api: decrypts each cabinet's database
     * password (tenant_secrets).
     */
    TENANT_SECRETS_KEY: base64Key,
    TENANT_SECRETS_KEY_VERSION: z.coerce.number().int().min(1).default(1),
    TENANT_SECRETS_PREVIOUS_KEYS: z.string().optional(),
    /** Cabinets answer at <subdomain>.<TENANT_BASE_DOMAIN> (and <subdomain>.localhost outside production). */
    TENANT_BASE_DOMAIN: z.string().default('cabinova.ma'),
    /**
     * Clinic app address in invitation links, "{subdomain}" replaced.
     * Defaults to https://<subdomain>.<TENANT_BASE_DOMAIN> in production and
     * http://<subdomain>.localhost:3002 otherwise.
     */
    CLINIC_APP_URL: z
      .string()
      .refine((v) => v.includes('{subdomain}'), {
        message: 'must contain {subdomain}',
      })
      .optional(),
    /**
     * Same Resend key as admin-api (Équipe invitations). Optional: without
     * it, e-mails are logged and the owner copies the link instead.
     */
    RESEND_API_KEY: z.string().optional(),
    /** "from" address when the platform configuration sets none. */
    EMAIL_FROM: z.string().default('Cabinova <onboarding@resend.dev>'),
    /**
     * Super Admin app origin (it serves the platform logo at
     * /api/branding/logo). Without it, e-mails show the letter mark.
     */
    PLATFORM_WEB_ORIGIN: z.url().optional(),
    /**
     * Team meetings (Google Meet): the OAuth client of Cabinova's Google
     * Cloud project. Without them, the feature says it isn't set up.
     */
    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    /**
     * Where Google sends the responsible doctor back, registered as is in
     * the OAuth client: one address for every cabinet (Google doesn't take
     * wildcards). Defaults to this API on localhost outside production.
     */
    GOOGLE_REDIRECT_URI: z.url().optional(),
    /**
     * Optional: DeepSeek, for the assistant (a feature switched on per
     * cabinet in Super Admin). Without the key, the assistant is off
     * everywhere. Questions and the admin data the tools return go to
     * DeepSeek's servers; never medical content. https://platform.deepseek.com/api_keys
     */
    DEEPSEEK_API_KEY: z.string().optional(),
    DEEPSEEK_BASE_URL: z.url().default('https://api.deepseek.com'),
    DEEPSEEK_MODEL: z.string().default('deepseek-flash'),
    /**
     * Patients' documents: an S3-compatible bucket, Cloudflare R2 in
     * production (https://<account id>.r2.cloudflarestorage.com, region
     * "auto"). Without them, the Documents tab says it isn't set up.
     */
    S3_ENDPOINT: z.url().optional(),
    S3_REGION: z.string().default('auto'),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    /** Tests and CI only, see admin-api/test/docker-compose.yml. */
    NEON_WS_PROXY: z.string().optional(),
  })
  .refine((env) => !(env.NODE_ENV === 'production' && env.NEON_WS_PROXY), {
    message: 'NEON_WS_PROXY is for tests only',
    path: ['NEON_WS_PROXY'],
  })
  .refine(
    (env) =>
      !env.GOOGLE_CLIENT_ID ||
      (env.GOOGLE_CLIENT_SECRET &&
        (env.GOOGLE_REDIRECT_URI || env.NODE_ENV !== 'production')),
    {
      message:
        'GOOGLE_CLIENT_ID needs GOOGLE_CLIENT_SECRET (and GOOGLE_REDIRECT_URI in production)',
      path: ['GOOGLE_CLIENT_ID'],
    },
  )
  .refine(
    (env) => {
      const set = [
        env.S3_ENDPOINT,
        env.S3_BUCKET,
        env.S3_ACCESS_KEY_ID,
        env.S3_SECRET_ACCESS_KEY,
      ].filter(Boolean).length;
      return set === 0 || set === 4;
    },
    {
      message:
        'S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY go together',
      path: ['S3_ENDPOINT'],
    },
  );

export type Env = z.infer<typeof envSchema>;

/**
 * Used by ConfigModule: fails fast at boot on a missing/invalid variable.
 * An empty value ("KEY=" in an env file) counts as unset: optional settings
 * fall back to their default instead of failing as an invalid URL.
 */
export function validateEnv(config: Record<string, unknown>): Env {
  const set = Object.fromEntries(
    Object.entries(config).filter(([, value]) => value !== ''),
  );
  const parsed = envSchema.safeParse(set);
  if (!parsed.success) {
    throw new Error(
      `Invalid environment variables:\n${z.prettifyError(parsed.error)}`,
    );
  }
  return parsed.data;
}
