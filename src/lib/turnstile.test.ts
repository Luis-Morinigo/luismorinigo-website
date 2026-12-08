import { describe, expect, it, vi } from 'vitest';
import { siteverifyUrl, turnstileKey, turnstileTestKeys, verifyTurnstile } from './turnstile';

describe('turnstileKey', () => {
  it('returns the configured key, trimmed', () => {
    expect(turnstileKey('site', ' 0x4AAA ', true)).toBe('0x4AAA');
    expect(turnstileKey('secret', '0x4BBB', false)).toBe('0x4BBB');
  });

  it("uses Cloudflare's test keys outside production", () => {
    expect(turnstileKey('site', undefined, false)).toBe(turnstileTestKeys.site);
    expect(turnstileKey('secret', ' ', false)).toBe(turnstileTestKeys.secret);
  });

  it('refuses a missing key in production, naming it', () => {
    expect(() => turnstileKey('site', '', true)).toThrow(/Turnstile site key/);
    expect(() => turnstileKey('secret', undefined, true)).toThrow(/Turnstile secret key/);
  });
});

function fakeFetch(body: unknown, status = 200) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
}

describe('verifyTurnstile', () => {
  it('posts the secret, token and IP to siteverify', async () => {
    const spy = fakeFetch({ success: true });
    expect(await verifyTurnstile('tok', '9.9.9.9', { secret: 's3', fetch: spy })).toBe(true);
    const [url, init] = spy.mock.calls[0];
    expect(url).toBe(siteverifyUrl);
    expect(siteverifyUrl).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify');
    expect(init?.method).toBe('POST');
    expect(init?.signal).toBeInstanceOf(AbortSignal);
    expect(Object.fromEntries(init?.body as URLSearchParams)).toEqual({
      secret: 's3',
      response: 'tok',
      remoteip: '9.9.9.9',
    });
  });

  it('leaves out an unknown IP', async () => {
    const spy = fakeFetch({ success: true });
    await verifyTurnstile('tok', 'unknown', { secret: 's3', fetch: spy });
    expect((spy.mock.calls[0][1]?.body as URLSearchParams).has('remoteip')).toBe(false);
  });

  it('rejects a token Cloudflare does not accept', async () => {
    const options = { secret: 's3' };
    expect(
      await verifyTurnstile('t', '1.1.1.1', { ...options, fetch: fakeFetch({ success: false }) }),
    ).toBe(false);
    expect(await verifyTurnstile('t', '1.1.1.1', { ...options, fetch: fakeFetch({}) })).toBe(false);
    expect(
      await verifyTurnstile('t', '1.1.1.1', { ...options, fetch: fakeFetch({ success: 'true' }) }),
    ).toBe(false);
  });

  it('rejects an empty token without asking Cloudflare', async () => {
    const spy = fakeFetch({ success: true });
    expect(await verifyTurnstile(' ', '1.1.1.1', { secret: 's3', fetch: spy })).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  });

  it('throws when siteverify fails', async () => {
    await expect(
      verifyTurnstile('t', '1.1.1.1', { secret: 's3', fetch: fakeFetch({}, 500) }),
    ).rejects.toThrow('Turnstile siteverify answered 500');
  });

  it('aborts after the timeout', async () => {
    const slow = vi.fn<typeof fetch>(
      (_url, init) =>
        new Promise((_resolve, reject) =>
          init?.signal?.addEventListener('abort', () => reject(init.signal?.reason)),
        ),
    );
    await expect(
      verifyTurnstile('t', '1.1.1.1', { secret: 's3', fetch: slow, timeoutMs: 20 }),
    ).rejects.toThrow();
  });
});
