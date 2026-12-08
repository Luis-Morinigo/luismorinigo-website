import { describe, expect, it, vi } from 'vitest';
import type { ContactMessage } from './contact-form';
import { clientIp, handleContact, type ContactDeps } from './contact-handler';
import { createRateLimiter } from './rate-limit';

const valid: [string, string][] = [
  ['name', 'Ana'],
  ['email', 'ana@empresa.com'],
  ['mensaje', 'Hola'],
  ['idioma', 'en'],
  ['servicios', 'Finance'],
];

function post(entries: [string, string][]) {
  const body = new FormData();
  for (const [k, v] of entries) body.append(k, v);
  return new Request('http://localhost/api/contacto', { method: 'POST', body });
}

function deps(overrides: Partial<ContactDeps> = {}) {
  const sent: ContactMessage[] = [];
  const services = vi.fn(async (locale: 'es' | 'en') =>
    locale === 'en' ? ['Finance'] : ['Finanzas'],
  );
  const all: ContactDeps = {
    services,
    limiter: createRateLimiter({ limit: 5, windowMs: 1000 }),
    send: async (message) => void sent.push(message),
    log: vi.fn(),
    ...overrides,
  };
  return { all, sent, services };
}

const read = async (response: Response) => ({
  status: response.status,
  body: await response.json(),
});

describe('handleContact', () => {
  it('sends a valid message and answers ok', async () => {
    const { all, sent, services } = deps();
    const response = await handleContact(post(valid), '1.1.1.1', all);
    expect(await read(response)).toEqual({ status: 200, body: { ok: true } });
    expect(response.headers.get('Content-Type')).toMatch(/^application\/json/);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(services).toHaveBeenCalledWith('en');
    expect(sent).toEqual([
      {
        name: 'Ana',
        email: 'ana@empresa.com',
        mensaje: 'Hola',
        telefono: '',
        servicios: ['Finance'],
        idioma: 'en',
      },
    ]);
  });

  it('answers the errors by field without sending', async () => {
    const { all, sent, services } = deps();
    const response = await handleContact(post([['idioma', 'xx']]), '1.1.1.1', all);
    expect(await read(response)).toEqual({
      status: 422,
      body: {
        ok: false,
        error: 'invalid',
        errors: { name: 'required', email: 'required', mensaje: 'required', idioma: 'invalid' },
      },
    });
    expect(services).toHaveBeenCalledWith('es');
    expect(sent).toEqual([]);
  });

  it('checks services against the language of the submission', async () => {
    const { all } = deps();
    const spanishService = valid.map(([k, v]): [string, string] =>
      k === 'servicios' ? [k, 'Finanzas'] : [k, v],
    );
    const response = await handleContact(post(spanishService), '1.1.1.1', all);
    expect(await read(response)).toMatchObject({
      status: 422,
      body: { errors: { servicios: 'invalid' } },
    });
  });

  it('drops a honeypot submission with a success', async () => {
    const { all, sent } = deps();
    const response = await handleContact(post([...valid, ['botcheck', 'on']]), '1.1.1.1', all);
    expect(await read(response)).toEqual({ status: 200, body: { ok: true } });
    expect(sent).toEqual([]);
  });

  it('does not count honeypot submissions against the limit', async () => {
    const { all } = deps({ limiter: createRateLimiter({ limit: 1, windowMs: 1000 }) });
    await handleContact(post([...valid, ['botcheck', 'on']]), '1.1.1.1', all);
    expect((await handleContact(post(valid), '1.1.1.1', all)).status).toBe(200);
  });

  it('refuses the sixth submission of an IP in the window', async () => {
    const { all, sent } = deps();
    for (let i = 0; i < 5; i++) {
      expect((await handleContact(post(valid), '1.1.1.1', all)).status).toBe(200);
    }
    expect(await read(await handleContact(post(valid), '1.1.1.1', all))).toEqual({
      status: 429,
      body: { ok: false, error: 'rateLimited' },
    });
    expect(sent).toHaveLength(5);
    expect((await handleContact(post(valid), '2.2.2.2', all)).status).toBe(200);
  });

  it('answers a send failure and logs it', async () => {
    const failure = new Error('resend down');
    const { all } = deps({ send: async () => Promise.reject(failure) });
    expect(await read(await handleContact(post(valid), '1.1.1.1', all))).toEqual({
      status: 502,
      body: { ok: false, error: 'send' },
    });
    expect(all.log).toHaveBeenCalledWith('contact: the message could not be sent', failure);
  });

  it('rejects a body that is not a form', async () => {
    const { all, sent } = deps();
    const request = new Request('http://localhost/api/contacto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(await read(await handleContact(request, '1.1.1.1', all))).toEqual({
      status: 400,
      body: { ok: false, error: 'invalid' },
    });
    expect(sent).toEqual([]);
  });

  it('logs to the console by default', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { all } = deps({ send: async () => Promise.reject(new Error('x')), log: undefined });
    await handleContact(post(valid), '1.1.1.1', all);
    expect(spy).toHaveBeenCalledWith('contact: the message could not be sent', expect.any(Error));
    spy.mockRestore();
  });
});

describe('clientIp', () => {
  const request = (headers: Record<string, string> = {}) =>
    new Request('http://localhost/', { headers });

  it('prefers the Cloudflare header', () => {
    expect(clientIp(request({ 'CF-Connecting-IP': ' 9.9.9.9 ' }), '1.1.1.1')).toBe('9.9.9.9');
  });

  it('falls back to the connection address, then to a fixed key', () => {
    expect(clientIp(request(), '1.1.1.1')).toBe('1.1.1.1');
    expect(clientIp(request({ 'CF-Connecting-IP': ' ' }), '1.1.1.1')).toBe('1.1.1.1');
    expect(clientIp(request(), undefined)).toBe('unknown');
  });
});
