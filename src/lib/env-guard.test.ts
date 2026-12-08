import { describe, expect, it } from 'vitest';
import { assertProductionEnv } from './env-guard';

describe('assertProductionEnv', () => {
  it('fails production naming the empty variables', () => {
    expect(() =>
      assertProductionEnv('production', { PUBLIC_TURNSTILE_SITE_KEY: '', OTHER: 'x' }),
    ).toThrow(/PUBLIC_TURNSTILE_SITE_KEY/);
    expect(() =>
      assertProductionEnv('production', { PUBLIC_TURNSTILE_SITE_KEY: undefined }),
    ).toThrow(/PUBLIC_TURNSTILE_SITE_KEY/);
  });

  it('passes production when every variable is set', () => {
    expect(() =>
      assertProductionEnv('production', { PUBLIC_TURNSTILE_SITE_KEY: '0x4AAA' }),
    ).not.toThrow();
  });

  it('allows empty variables outside production', () => {
    expect(() =>
      assertProductionEnv('development', { PUBLIC_TURNSTILE_SITE_KEY: '' }),
    ).not.toThrow();
  });
});
