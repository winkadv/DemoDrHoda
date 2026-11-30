/**
 * In-process sliding-window limits (plan 10.2: one app instance, no shared store). `check` looks,
 * `record` counts, so only accepted submissions use up a visitor's allowance.
 */
export class RateLimiter {
  private hits = new Map<string, number[]>();

  private recent(key: string, windowMs: number, now: number) {
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (list.length) this.hits.set(key, list);
    else this.hits.delete(key);
    return list;
  }

  /** True when another hit is allowed. */
  check(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
    return this.recent(key, windowMs, now).length < limit;
  }

  record(key: string, now = Date.now()) {
    const list = this.hits.get(key) ?? [];
    list.push(now);
    this.hits.set(key, list);
  }
}

const globalForLimits = globalThis as unknown as { appRateLimiter?: RateLimiter };
/** The process-wide limiter used by the server actions. */
export const limiter = () => (globalForLimits.appRateLimiter ??= new RateLimiter());

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
