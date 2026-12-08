import { describe, expect, it } from 'vitest';
import { appLoginUrl, defaultAppLoginUrl } from './app-login';

describe('appLoginUrl', () => {
  it('uses the platform login by default, in the page language', () => {
    expect(defaultAppLoginUrl).toBe('https://app.luismorinigo.com/login');
    expect(appLoginUrl(undefined, 'es', true)).toBe('https://app.luismorinigo.com/login?lang=es');
    expect(appLoginUrl('  ', 'en', true)).toBe('https://app.luismorinigo.com/login?lang=en');
  });

  it('uses the configured URL, trimmed, keeping its query', () => {
    expect(appLoginUrl(' https://x.test/entrar?from=web ', 'en', true)).toBe(
      'https://x.test/entrar?from=web&lang=en',
    );
  });

  it('replaces a lang already in the URL', () => {
    expect(appLoginUrl('https://x.test/login?lang=fr', 'es', true)).toBe(
      'https://x.test/login?lang=es',
    );
  });

  it('allows https in every environment', () => {
    expect(appLoginUrl('https://x.test/login', 'es', false)).toBe('https://x.test/login?lang=es');
  });

  it('allows http only outside production', () => {
    expect(appLoginUrl('http://localhost:5180/login', 'es', false)).toBe(
      'http://localhost:5180/login?lang=es',
    );
    expect(() => appLoginUrl('http://localhost:5180/login', 'es', true)).toThrow(
      'PUBLIC_APP_LOGIN_URL must use https, got "http://localhost:5180/login"',
    );
  });

  it('rejects other schemes and malformed values', () => {
    expect(() => appLoginUrl('javascript:alert(1)', 'es', false)).toThrow(
      'PUBLIC_APP_LOGIN_URL must use http or https, got "javascript:alert(1)"',
    );
    expect(() => appLoginUrl('/login', 'es', false)).toThrow(
      'PUBLIC_APP_LOGIN_URL must be an absolute URL, got "/login"',
    );
  });
});
