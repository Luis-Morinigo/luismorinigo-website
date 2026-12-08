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
  ['cf-turnstile-response', 'token-ok'],
  ['acepta', 'on'],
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
  const verify = vi.fn(async (token: string) => token === 'token-ok');
  const all: ContactDeps = {
    services,
    verify,
    limiter: createRateLimiter({ limit: 5, windowMs: 1000 }),
    send: async (message) => void sent.push(message),
    log: vi.fn(),
    ...overrides,
  };
  return { all, sent, services, verify };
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

  it('passes the token and the IP to the Turnstile check', async () => {
    const { all, verify } = deps();
    await handleContact(post(valid), '1.1.1.1', all);
    expect(verify).toHaveBeenCalledWith('token-ok', '1.1.1.1');
  });

  it('refuses a rejected or missing token without sending', async () => {
    const { all, sent, verify } = deps();
    const bad = valid.map(([k, v]): [string, string] =>
      k === 'cf-turnstile-response' ? [k, 'forged'] : [k, v],
    );
    expect(await read(await handleContact(post(bad), '1.1.1.1', all))).toEqual({
      status: 403,
      body: { ok: false, error: 'captcha' },
    });
    const missing = valid.filter(([k]) => k !== 'cf-turnstile-response');
    expect((await handleContact(post(missing), '1.1.1.1', all)).status).toBe(403);
    expect(verify).toHaveBeenLastCalledWith('', '1.1.1.1');
    expect(sent).toEqual([]);
  });

  it('reads a file in the token field as an empty token', async () => {
    const { all, verify } = deps();
    const body = new FormData();
    for (const [k, v] of valid.filter(([k]) => k !== 'cf-turnstile-response')) body.append(k, v);
    body.append('cf-turnstile-response', new Blob(['token-ok']), 't.txt');
    const request = new Request('http://localhost/api/contacto', { method: 'POST', body });
    expect((await handleContact(request, '1.1.1.1', all)).status).toBe(403);
    expect(verify).toHaveBeenCalledWith('', '1.1.1.1');
  });

  it('answers a send error when Turnstile cannot be reached, and logs it', async () => {
    const failure = new Error('siteverify down');
    const { all, sent } = deps({ verify: async () => Promise.reject(failure) });
    expect(await read(await handleContact(post(valid), '1.1.1.1', all))).toEqual({
      status: 502,
      body: { ok: false, error: 'send' },
    });
    expect(all.log).toHaveBeenCalledWith('contact: Turnstile could not verify the token', failure);
    expect(sent).toEqual([]);
  });

  it('checks the token before validating the fields', async () => {
    const { all, services } = deps();
    expect((await handleContact(post([['idioma', 'xx']]), '1.1.1.1', all)).status).toBe(403);
    expect(services).not.toHaveBeenCalled();
  });

  it('answers the errors by field without sending', async () => {
    const { all, sent, services } = deps();
    const response = await handleContact(
      post([
        ['idioma', 'xx'],
        ['cf-turnstile-response', 'token-ok'],
      ]),
      '1.1.1.1',
      all,
    );
    expect(await read(response)).toEqual({
      status: 422,
      body: {
        ok: false,
        error: 'invalid',
        errors: {
          name: 'required',
          email: 'required',
          mensaje: 'required',
          idioma: 'invalid',
          acepta: 'required',
        },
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
    const { all, sent, verify } = deps();
    const response = await handleContact(post([...valid, ['botcheck', 'on']]), '1.1.1.1', all);
    expect(await read(response)).toEqual({ status: 200, body: { ok: true } });
    expect(sent).toEqual([]);
    expect(verify).not.toHaveBeenCalled();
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
    expect(all.verify).toHaveBeenCalledTimes(5);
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
    expect(clientIp(request({ 'CF-Connecting-IP': '' }), '1.1.1.1')).toBe('1.1.1.1');
    expect(clientIp(request(), undefined)).toBe('unknown');
  });
});
