import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const tenantPath = require.resolve("../api/saas/_lib/tenant.js");
const handlerPath = require.resolve("../api/saas/businesses/[businessId]/payments.js");

test("payment POST writes the tenant businessId into the payment ledger", async () => {
  const writes = [];
  const orderSnapshot = {
    exists: true,
    data: () => ({ total: 500, paidAmount: 0 })
  };
  const orderRef = {
    snapshot: orderSnapshot,
    collection(name) {
      assert.equal(name, "payments");
      return { doc: id => ({ kind: "orderPayment", id }) };
    }
  };
  const businessRef = {
    firestore: {
      async runTransaction(callback) {
        const tx = {
          async get(ref) {
            if (ref === orderRef) return orderSnapshot;
            return { exists: false, data: () => ({}) };
          },
          create(ref, data) { writes.push({ operation: "create", ref, data }); },
          update(ref, data) { writes.push({ operation: "update", ref, data }); }
        };
        return callback(tx);
      }
    },
    collection(name) {
      if (name === "orders") return { doc: id => {
        assert.equal(id, "order_123");
        return orderRef;
      }};
      if (name === "paymentLedger") return { doc: id => ({ kind: "ledger", id }) };
      throw new Error("Unexpected collection: " + name);
    }
  };
  const tenantStub = {
    requireTenant: async () => ({ businessRef, businessId: "tenant_123", uid: "owner_123" }),
    readBody: req => req.body,
    fail(res, error) { return res.status(error.statusCode || 500).json({ error: error.message }); },
    admin: { firestore: { FieldValue: { serverTimestamp: () => "SERVER_TIMESTAMP" } } }
  };
  require.cache[tenantPath] = {
    id: tenantPath, filename: tenantPath, loaded: true, exports: tenantStub
  };
  delete require.cache[handlerPath];

  try {
    const handler = require(handlerPath);
    const response = {
      statusCode: 200,
      payload: null,
      setHeader() {},
      status(code) { this.statusCode = code; return this; },
      json(payload) { this.payload = payload; return this; }
    };
    await handler({
      method: "POST",
      headers: { authorization: "Bearer test-token" },
      query: { orderId: "order_123" },
      body: { amount: 100, method: "cash", idempotencyKey: "payment_key_123456789" }
    }, response);

    assert.equal(response.statusCode, 201);
    const ledgerWrite = writes.find(write => write.ref.kind === "ledger");
    assert.ok(ledgerWrite, "tenant-wide payment ledger entry should be created");
    assert.equal(ledgerWrite.data.businessId, "tenant_123");
    assert.equal(ledgerWrite.data.orderId, "order_123");
    assert.equal(ledgerWrite.data.amount, 100);
  } finally {
    delete require.cache[handlerPath];
    delete require.cache[tenantPath];
  }
});
