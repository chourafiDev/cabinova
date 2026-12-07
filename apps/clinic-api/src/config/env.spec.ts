import { describe, expect, it } from 'vitest';
import { validateEnv } from './env.js';

const base = {
  DATABASE_URL: 'postgresql://u:p@localhost/db',
  TENANT_SECRETS_KEY: Buffer.alloc(32).toString('base64'),
};

describe('validateEnv', () => {
  it('treats an empty value as unset (KEY= in an env file)', () => {
    const env = validateEnv({
      ...base,
      GOOGLE_REDIRECT_URI: '',
      S3_ENDPOINT: '',
      MEDICINES_DATABASE_URL: '',
      EMAIL_FROM: '',
    });
    expect(env.GOOGLE_REDIRECT_URI).toBeUndefined();
    expect(env.S3_ENDPOINT).toBeUndefined();
    expect(env.EMAIL_FROM).toBe('Cabinova <onboarding@resend.dev>');
  });

  it('still rejects a value that is set but wrong', () => {
    expect(() => validateEnv({ ...base, S3_ENDPOINT: 'not a url' })).toThrow(
      /S3_ENDPOINT/,
    );
  });
});
