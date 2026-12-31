import type { NextFunction, Request, Response } from "express";

/**
 * Minimal fixed-window rate limiter (no extra dependency).
 *
 * CodeQL rule js/missing-rate-limiting flags handlers that perform
 * filesystem, authorization or database work without rate limiting.
 * This middleware bounds how often a client (by IP) can hit a route
 * within a window, answering 429 with Retry-After once the budget is
 * exhausted. Counters are per-process and reset on restart, which is
 * sufficient for this single-instance server.
 */
export interface RateLimitOptions {
  /** Maximum requests allowed per window and per client key. */
  max: number;
  /** Window length in milliseconds. */
  windowMs: number;
  /** Optional custom key extractor; defaults to the client IP. */
  keyGenerator?: (req: Request) => string;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export function rateLimit(options: RateLimitOptions) {
  const buckets = new Map<string, Bucket>();
  const keyOf =
    options.keyGenerator ??
    ((req: Request) => req.ip ?? req.socket?.remoteAddress ?? "unknown");

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const key = keyOf(req);
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > options.max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.set("Retry-After", String(retryAfterSeconds));
      res.status(429).json({ error: "too many requests" });
      return;
    }
    if (typeof next === "function") next();
  };
}
