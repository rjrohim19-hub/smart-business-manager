import test from "node:test";
import assert from "node:assert/strict";
import { normalizeDashboardNotification, getDashboardNotifications, createNotificationReadState } from "../manager/modules/notifications/dashboard-notification-domain.mjs";

const base = {
  id: "n-1", businessId: "biz-a", type: "payment_received", severity: "success",
  title: "Payment received", body: "A customer payment was recorded.",
  createdAt: "2026-12-16T10:00:00.000Z", audience: ["owner", "admin", "manager"],
  metadata: { amount: 250, customerId: "cust-1", phone: "+8801712345678", secret: "do-not-copy" }
};

test("normalizes supported notification fields and allowlists metadata", () => {
  const item = normalizeDashboardNotification(base);
  assert.equal(item.metadata.amount, 250);
  assert.equal(item.metadata.customerId, "cust-1");
  assert.equal("phone" in item.metadata, false);
  assert.equal("secret" in item.metadata, false);
});
test("rejects unknown types and invalid severity", () => {
  assert.throws(() => normalizeDashboardNotification({ ...base, type: "unknown" }), /Unsupported notification type/);
  assert.throws(() => normalizeDashboardNotification({ ...base, severity: "urgent" }), /Unsupported notification severity/);
});
test("tenant and role filters are applied and newest appears first", () => {
  const result = getDashboardNotifications([
    base,
    { ...base, id: "n-2", createdAt: "2026-12-16T11:00:00.000Z" },
    { ...base, id: "other", businessId: "biz-b" }
  ], { businessId: "biz-a", role: "manager", readIds: ["n-2"] });
  assert.deepEqual(result.items.map(item => item.id), ["n-2", "n-1"]);
  assert.equal(result.unreadCount, 1);
  assert.equal(result.items[0].isRead, true);
});
test("dismissed notifications are excluded and staff audience is respected", () => {
  const result = getDashboardNotifications([
    { ...base, audience: ["staff"] },
    { ...base, id: "n-2", audience: ["staff"] }
  ], { businessId: "biz-a", role: "staff", dismissedIds: ["n-1"] });
  assert.deepEqual(result.items.map(item => item.id), ["n-2"]);
});
test("read state is tenant and user scoped", () => {
  const state = createNotificationReadState({
    businessId: "biz-a", userId: "uid-1", notificationId: "n-1",
    readAt: "2026-12-16T12:00:00.000Z"
  });
  assert.equal(state.userId, "uid-1");
  assert.throws(() => createNotificationReadState({ businessId: "biz-a", notificationId: "n-1", readAt: "bad" }), /userId/);
});
test("requires business scope", () => {
  assert.throws(() => getDashboardNotifications([base], {}), /businessId/);
});
