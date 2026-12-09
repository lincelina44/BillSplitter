// Authenticate before Multer and external API calls. Limits are per process.
function createOcrSecurity({ supabaseUrl, publishableKey, fetchUser = globalThis.fetch, now = Date.now, perUserLimit = 10, globalLimit = 120, windowMs = 60_000 }) {
  if (!supabaseUrl || !publishableKey) throw new Error("Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in server/.env.");
  const url = new URL(supabaseUrl);
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("SUPABASE_URL must be a trusted HTTPS URL.");
  const authUrl = `${url.origin}/auth/v1/user`;
  let windowStart = now(), globalCount = 0;
  const userCounts = new Map();
  function resetWindow() {
    const time = now();
    if (time - windowStart >= windowMs || time < windowStart) {
      windowStart = time;
      globalCount = 0;
      userCounts.clear();
    }
  }
  function limitResponse(res) {
    res.set("Retry-After", String(Math.max(1, Math.ceil((windowStart + windowMs - now()) / 1000))));
    return res.status(429).json({ error: "Too many receipt requests. Try again later." });
  }
  return async function protectOcr(req, res, next) {
    res.set("Cache-Control", "no-store");
    const header = req.get("Authorization") || "";
    const match = /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(header);
    if (!match || header.length > 8192) return res.status(401).json({ error: "Sign in to scan receipts." });
    resetWindow();
    if (globalCount >= globalLimit) return limitResponse(res);
    globalCount++;
    let user;
    try {
      const response = await fetchUser(authUrl, {
        headers: { apikey: publishableKey, Authorization: `Bearer ${match[1]}` },
        signal: AbortSignal.timeout(5000),
        redirect: "error",
      });
      if ([400, 401, 403].includes(response.status)) {
        return res.status(401).json({ error: "Invalid or expired session. Sign in again." });
      }
      if (!response.ok) return res.status(503).json({ error: "Authentication service temporarily unavailable." });
      user = await response.json();
    } catch {
      return res.status(503).json({ error: "Authentication service temporarily unavailable." });
    }
    if (typeof user?.id !== "string" || !user.id) return res.status(401).json({ error: "Invalid session." });
    resetWindow();
    const count = userCounts.get(user.id) || 0;
    if (count >= perUserLimit) return limitResponse(res);
    userCounts.set(user.id, count + 1);
    return next();
  };
}

module.exports = { createOcrSecurity };
