import { describe, expect, it } from 'vitest';
import { createRateLimiter } from './rate-limit';

const hour = 60 * 60 * 1000;

function limiter(limit = 5) {
  let time = 0;
  const instance = createRateLimiter({ limit, windowMs: hour, now: () => time });
  return { instance, advance: (ms: number) => (time += ms) };
}

describe('createRateLimiter', () => {
  it('allows the quota and refuses the next attempt', () => {
    const { instance } = limiter();
    for (let i = 0; i < 5; i++) expect(instance.take('1.1.1.1')).toBe(true);
    expect(instance.take('1.1.1.1')).toBe(false);
  });

  it('counts each key on its own', () => {
    const { instance } = limiter(1);
    expect(instance.take('a')).toBe(true);
    expect(instance.take('b')).toBe(true);
    expect(instance.take('a')).toBe(false);
  });

  it('frees an attempt when it leaves the window', () => {
    const { instance, advance } = limiter(2);
    instance.take('a');
    advance(hour / 2);
    instance.take('a');
    expect(instance.take('a')).toBe(false);
    advance(hour / 2 - 1);
    expect(instance.take('a')).toBe(false);
    advance(1);
    expect(instance.take('a')).toBe(true);
    expect(instance.take('a')).toBe(false);
  });

  it('does not count refused attempts', () => {
    const { instance, advance } = limiter(1);
    instance.take('a');
    advance(hour - 1);
    expect(instance.take('a')).toBe(false);
    advance(1);
    expect(instance.take('a')).toBe(true);
  });

  it('keeps working after dropping expired keys', () => {
    const { instance, advance } = limiter(1);
    for (let i = 0; i <= 10_001; i++) instance.take(`ip-${i}`);
    expect(instance.take('ip-5')).toBe(false);
    advance(hour);
    expect(instance.take('new')).toBe(true);
    expect(instance.take('ip-5')).toBe(true);
    expect(instance.take('ip-10001')).toBe(true);
  });

  it('does not track a key whose attempts are refused', () => {
    const { instance } = limiter(0);
    expect(instance.take('a')).toBe(false);
    expect(instance.size()).toBe(0);
  });

  it('drops expired keys once it tracks more than 10 000', () => {
    const { instance, advance } = limiter(2);
    for (let i = 0; i < 10_000; i++) instance.take(`old-${i}`);
    instance.take('kept');
    advance(hour / 2);
    instance.take('kept'); // first attempt old, last one recent: still tracked
    advance(hour / 2); // the old keys' only attempt is exactly one window old: expired
    expect(instance.size()).toBe(10_001);
    instance.take('new');
    expect(instance.size()).toBe(2);
  });

  it('does not drop keys while it tracks 10 000 or fewer', () => {
    const { instance, advance } = limiter(1);
    for (let i = 0; i < 9_999; i++) instance.take(`old-${i}`);
    advance(hour);
    instance.take('a'); // 9 999 keys before this attempt: no pruning
    instance.take('b'); // exactly 10 000 before this attempt: still no pruning
    expect(instance.size()).toBe(10_001);
    instance.take('c'); // more than 10 000: drops the expired ones, then adds 'c'
    expect(instance.size()).toBe(3);
  });
});
