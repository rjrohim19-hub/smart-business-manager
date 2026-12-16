import test from "node:test";
import assert from "node:assert/strict";
import { createOrderTimelineEvent, getOrderTimeline } from "../manager/modules/orders/order-timeline.mjs";

const base = {
  id: "evt-1", businessId: "biz-a", orderId: "ord-1",
  type: "order_created", occurredAt: "2026-12-01T10:00:00Z",
  actorId: "user-1", description: "অর্ডার তৈরি হয়েছে",
  metadata: { status: "Pending", customerPhone: "01712345678", secret: "do-not-store" }
};

test("creates a tenant-scoped immutable timeline event with allowlisted metadata", () => {
  const event = createOrderTimelineEvent(base);
  assert.equal(event.businessId, "biz-a");
  assert.equal(event.metadata.status, "Pending");
  assert.equal("customerPhone" in event.metadata, false);
  assert.equal("secret" in event.metadata, false);
});

test("rejects missing identity, invalid event types and invalid dates", () => {
  assert.throws(() => createOrderTimelineEvent({ ...base, businessId: "" }), /businessId/);
  assert.throws(() => createOrderTimelineEvent({ ...base, type: "customer_address_changed" }), /Unsupported/);
  assert.throws(() => createOrderTimelineEvent({ ...base, occurredAt: "not-a-date" }), /valid date/);
});

test("sorts events chronologically and isolates both business and order", () => {
  const events = [
    { ...base, id: "evt-2", type: "status_changed", occurredAt: "2026-12-02T10:00:00Z", description: "স্ট্যাটাস পরিবর্তন" },
    { ...base, id: "evt-0", occurredAt: "2026-11-30T10:00:00Z" },
    { ...base, id: "evt-other-business", businessId: "biz-b" },
    { ...base, id: "evt-other-order", orderId: "ord-2" },
    { ...base, id: "evt-void", voided: true }
  ];
  const result = getOrderTimeline(events, { businessId: "biz-a", orderId: "ord-1" });
  assert.equal(result.eventCount, 2);
  assert.deepEqual(result.timeline.map(item => item.id), ["evt-0", "evt-2"]);
});

test("requires explicit business and order scope", () => {
  assert.throws(() => getOrderTimeline([], { orderId: "ord-1" }), /businessId/);
  assert.throws(() => getOrderTimeline([], { businessId: "biz-a" }), /orderId/);
});

test("validates metadata shape and bounds long notes", () => {
  assert.throws(() => createOrderTimelineEvent({ ...base, metadata: [] }), /metadata must be an object/);
  const event = createOrderTimelineEvent({ ...base, metadata: { note: "x".repeat(600) } });
  assert.equal(event.metadata.note.length, 500);
});
