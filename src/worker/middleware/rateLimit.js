// Best-effort per-IP limiter (memory is per Worker instance).
// For strict limits use Cloudflare's Rate Limiting binding.
const hits = new Map();

export function rateLimit(max = 30, windowMs = 10 * 60 * 1000) {
  return async (c, next) => {
    const ip = c.req.header("CF-Connecting-IP") || "local";
    const key = `${c.req.path}:${ip}`;
    const now = Date.now();
    const recent = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (recent.length >= max) {
      return c.json({ success: false, message: "Bahut zyada requests. Thodi der baad try karein." }, 429);
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 5000) hits.clear();
    await next();
  };
}
