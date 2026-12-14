import assert from "node:assert/strict";
import consumeRateLimit from "../lib/rate-limit.js";

process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ private_key: "test-only-hmac-secret" });
const records = new Map();
const db = {
  collection(name) {
    return {
      doc(id) { return { id: name + "/" + id }; }
    };
  },
  async runTransaction(callback) {
    return callback({
      async get(ref) {
        const value = records.get(ref.id);
        return { exists: Boolean(value), data: () => value };
      },
      set(ref, value) { records.set(ref.id, value); }
    });
  }
};
const originalNow = Date.now;
let now = 1_800_000_000_000;
Date.now = () => now;
const req = ip => ({ headers: { "x-forwarded-for": ip } });

try {
  for (let i = 0; i < 5; i++) {
    const result = await consumeRateLimit(db, req("203.0.113.10"), "orders", 5, 600_000);
    assert.equal(result.allowed, true, "first five requests should pass");
  }
  const blocked = await consumeRateLimit(db, req("203.0.113.10"), "orders", 5, 600_000);
  assert.equal(blocked.allowed, false, "sixth request should be blocked");
  assert.equal(blocked.retryAfter, 600);

  const otherIp = await consumeRateLimit(db, req("203.0.113.11"), "orders", 5, 600_000);
  assert.equal(otherIp.allowed, true, "another IP should have an independent bucket");

  const otherScope = await consumeRateLimit(db, req("203.0.113.10"), "tracking", 20, 600_000);
  assert.equal(otherScope.allowed, true, "another API scope should have an independent bucket");

  now += 600_001;
  const afterWindow = await consumeRateLimit(db, req("203.0.113.10"), "orders", 5, 600_000);
  assert.equal(afterWindow.allowed, true, "requests should be allowed after the window resets");
  console.log("Rate-limit tests passed: threshold, Retry-After, IP isolation, scope isolation and window reset.");
} finally {
  Date.now = originalNow;
}
