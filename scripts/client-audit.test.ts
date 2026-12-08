import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { auditClient } from './client-audit.mjs';

function client(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'client-audit-'));
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), content);
  }
  return dir;
}

describe('auditClient', () => {
  it('passes a clean client', () => {
    expect(auditClient(client({ 'index.html': '<p>hola</p>', '_astro/a.js': 'x=1' }))).toEqual([]);
  });

  it('reports a secret name, in any nested file', () => {
    expect(auditClient(client({ '_astro/deep/a.js': 'env.RESEND_API_KEY' }))).toEqual([
      '_astro/deep/a.js: names RESEND_API_KEY',
    ]);
    expect(auditClient(client({ 'a.js': 'TURNSTILE_SECRET_KEY' }))).toEqual([
      'a.js: names TURNSTILE_SECRET_KEY',
    ]);
  });

  it('reports the value of a configured secret', () => {
    const dir = client({ 'a.js': 'k="re_live_123456"' });
    expect(auditClient(dir, { RESEND_API_KEY: ' re_live_123456 ' })).toEqual([
      'a.js: contains a secret value',
    ]);
  });

  it('ignores empty or very short secret values', () => {
    const dir = client({ 'a.js': 'abc' });
    expect(auditClient(dir, { RESEND_API_KEY: '', TURNSTILE_SECRET_KEY: 'abc' })).toEqual([]);
    expect(auditClient(client({ 'a.js': '12345678' }), { RESEND_API_KEY: '12345678' })).toEqual([
      'a.js: contains a secret value',
    ]);
  });

  it('reports any mention of Web3Forms', () => {
    expect(auditClient(client({ 'index.html': 'api.WEB3FORMS.com' }))).toEqual([
      'index.html: mentions web3forms',
    ]);
  });
});
