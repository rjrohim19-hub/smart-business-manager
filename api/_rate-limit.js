const crypto = require("node:crypto");

function clientIp(req) {
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || String(req.socket?.remoteAddress || "unknown");
}

module.exports = async function consumeRateLimit(db, req, scope, limit, windowMs) {
  const ipHash = crypto.createHash("sha256")
    .update(clientIp(req))
    .digest("hex");
  const ref = db.collection("apiRateLimits").doc(crypto.createHash("sha256")
    .update(scope + ":" + ipHash)
    .digest("hex"));
  const now = Date.now();

  return db.runTransaction(async tx => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : {};
    const startedAt = Number(data.windowStartedAt || 0);
    const count = Number(data.count || 0);
    const active = startedAt > 0 && now - startedAt < windowMs;
    const nextCount = active ? count + 1 : 1;
    const nextStart = active ? startedAt : now;

    if (nextCount > limit) {
      return {
        allowed: false,
        retryAfter: Math.max(1, Math.ceil((nextStart + windowMs - now) / 1000))
      };
    }

    tx.set(ref, {
      windowStartedAt: nextStart,
      count: nextCount,
      updatedAt: adminTimestamp()
    });
    return { allowed: true };
  });
};

function adminTimestamp() {
  const admin = require("firebase-admin");
  return admin.firestore.FieldValue.serverTimestamp();
}
