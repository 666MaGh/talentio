type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
};

const buckets = new Map<string, number[]>();

// Buckets outlive any single window (each caller passes its own), so the
// sweep uses a generous horizon: a timestamp older than this cannot count
// toward any limit in use, and its bucket can be dropped.
const SWEEP_HORIZON_MS = 24 * 60 * 60 * 1000;
const SWEEP_MIN_INTERVAL_MS = 60 * 1000;
const SWEEP_SIZE_TRIGGER = 10_000;

let lastSweepAt = 0;

function sweepBuckets(now: number) {
  if (now - lastSweepAt < SWEEP_MIN_INTERVAL_MS && buckets.size < SWEEP_SIZE_TRIGGER) {
    return;
  }
  lastSweepAt = now;
  for (const [key, timestamps] of buckets) {
    if (pruneBucket(timestamps, now, SWEEP_HORIZON_MS).length === 0) {
      buckets.delete(key);
    }
  }
}

function pruneBucket(timestamps: number[], now: number, windowMs: number): number[] {
  return timestamps.filter((timestamp) => now - timestamp < windowMs);
}

export function consumeRateLimit(
  namespace: string,
  identifier: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  sweepBuckets(now);
  const key = `${namespace}:${identifier}`;
  const current = pruneBucket(buckets.get(key) ?? [], now, windowMs);

  if (current.length >= limit) {
    const oldestWithinWindow = current[0];
    const retryAfterMs = Math.max(0, windowMs - (now - oldestWithinWindow));
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    };
  }

  current.push(now);
  buckets.set(key, current);

  return { allowed: true, retryAfterSeconds: 0 };
}

export function getRequestIp(headers: Headers): string {
  // Behind a reverse proxy the rightmost x-forwarded-for entry is the peer
  // address the last trusted hop observed; earlier entries are client-set
  // and spoofable, so they are ignored. Turn TRUST_PROXY_HEADERS off when
  // running without a proxy — then these headers do not exist and every
  // caller shares one bucket instead of rotating attacker-chosen ones.
  const trustProxy = process.env.TRUST_PROXY_HEADERS !== "false";
  if (trustProxy) {
    const forwardedFor = headers.get("x-forwarded-for");
    if (forwardedFor) {
      const entries = forwardedFor
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
      const ip = entries[entries.length - 1];
      if (ip) return ip;
    }
  }

  const realIp = headers.get("x-real-ip");
  if (realIp?.trim()) return realIp.trim();

  const cloudflareIp = headers.get("cf-connecting-ip");
  if (cloudflareIp?.trim()) return cloudflareIp.trim();

  return "unknown";
}