import { describe, expect, it } from 'vitest';
import { missingServerEnv } from './server-env';

const full = {
  PUBLIC_ENV: 'production',
  RESEND_API_KEY: 're_123',
  TURNSTILE_SECRET_KEY: '0x4AAA',
  CONTACT_FROM: 'Luis Morinigo Web <web@mail.luismorinigo.com>',
  PUBLIC_TURNSTILE_SITE_KEY: '0x4BBB',
};

describe('missingServerEnv', () => {
  it('requires nothing outside production', () => {
    expect(missingServerEnv({ PUBLIC_ENV: 'development' })).toEqual([]);
    expect(missingServerEnv({})).toEqual([]);
  });

  it('passes in production with every variable set', () => {
    expect(missingServerEnv(full)).toEqual([]);
  });

  it('names each empty or blank variable in production', () => {
    expect(missingServerEnv({ ...full, RESEND_API_KEY: '', CONTACT_FROM: '  ' })).toEqual([
      'RESEND_API_KEY',
      'CONTACT_FROM',
    ]);
    expect(missingServerEnv({ PUBLIC_ENV: 'production' })).toHaveLength(4);
  });
});
