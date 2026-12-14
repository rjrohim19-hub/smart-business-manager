const crypto = require("node:crypto");

function clientIp(req) {
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return forwarded || String(req.socket?.remoteAddress || "unknown");
}

function privateHash(value) {
  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || "{}");
  if (!serviceAccount.private_key) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT private key is required for rate-limit hashing");
  }
  return crypto.createHmac("sha256", serviceAccount.private_key)
    .update(value)
    .digest("hex");
}

module.exports = async function consumeRateLimit(db, req, scope, limit, windowMs) {
  const ref = db.collection("apiRateLimits").doc(
    privateHash(scope + ":" + clientIp(req))
  );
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
      updatedAt: require("firebase-admin").firestore.FieldValue.serverTimestamp()
    });
    return { allowed: true };
  });
};
