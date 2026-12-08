export interface RateLimiter {
  /** Records an attempt for `key`; false when the key already used its quota. */
  take(key: string): boolean;
  /** Keys currently tracked (memory use). */
  size(): number;
}

/**
 * Sliding-window limit kept in the process memory: the landing runs as a single
 * instance (spec 86). Keys whose attempts all expired are dropped as it goes.
 */
export function createRateLimiter(options: {
  limit: number;
  windowMs: number;
  now?: () => number;
}): RateLimiter {
  const { limit, windowMs, now = Date.now } = options;
  const hits = new Map<string, number[]>();

  const prune = (at: number) => {
    for (const [key, times] of hits) {
      if (times[times.length - 1] <= at - windowMs) hits.delete(key);
    }
  };

  return {
    take(key) {
      const at = now();
      if (hits.size > 10_000) prune(at);
      const recent = hits.get(key)?.filter((t) => t > at - windowMs) ?? [];
      if (recent.length >= limit) return false;
      hits.set(key, [...recent, at]);
      return true;
    },
    size: () => hits.size,
  };
}
