import test from "node:test";
import assert from "node:assert/strict";
import { createSalesTarget, calculateSalesTargetProgress } from "../manager/modules/targets/sales-target-domain.mjs";

const target = {
  id: "target-1", businessId: "biz-a", name: "December Sales",
  period: "monthly", metric: "revenue", goal: 10000,
  startAt: "2026-12-01T00:00:00.000Z", endAt: "2026-12-31T23:59:59.999Z",
  createdAt: "2026-12-01T00:00:00.000Z"
};
const orders = [
  { id: "o1", businessId: "biz-a", status: "Delivered", total: 2500, deliveredAt: "2026-12-02T10:00:00Z" },
  { id: "o2", businessId: "biz-a", status: "delivery done", totalAmount: 1500, deliveredAt: "2026-12-10T10:00:00Z" },
  { id: "o3", businessId: "biz-a", status: "Pending", total: 4000, createdAt: "2026-12-12T10:00:00Z" },
  { id: "o4", businessId: "biz-a", status: "Returned", total: 9000, updatedAt: "2026-12-13T10:00:00Z" },
  { id: "o5", businessId: "biz-b", status: "Delivered", total: 8000, deliveredAt: "2026-12-14T10:00:00Z" },
  { id: "o6", businessId: "biz-a", status: "Delivered", total: 5000, deliveredAt: "2027-01-01T00:00:00Z" }
];

test("validates and normalizes target definitions", () => {
  assert.equal(createSalesTarget(target).goal, 10000);
  assert.throws(() => createSalesTarget({ ...target, period: "yearly" }), /Unsupported/);
  assert.throws(() => createSalesTarget({ ...target, goal: 0 }), /greater than zero/);
  assert.throws(() => createSalesTarget({ ...target, endAt: "2026-11-01" }), /before/);
  assert.throws(() => createSalesTarget({ ...target, metric: "profit" }), /metric/);
});

test("counts only delivered orders for the same business and target date range", () => {
  const result = calculateSalesTargetProgress(target, orders);
  assert.equal(result.achieved, 4000);
  assert.equal(result.achievedRevenue, 4000);
  assert.equal(result.deliveredOrderCount, 2);
  assert.equal(result.remaining, 6000);
  assert.equal(result.percentage, 40);
  assert.equal(result.completed, false);
});

test("supports order-count targets and prevents duplicate order counting", () => {
  const orderTarget = { ...target, metric: "orders", goal: 2 };
  const result = calculateSalesTargetProgress(orderTarget, [...orders, orders[0]]);
  assert.equal(result.achieved, 2);
  assert.equal(result.percentage, 100);
  assert.equal(result.completed, true);
  assert.equal(result.remaining, 0);
});

test("caps remaining at zero and keeps achievement percentage truthful above 100", () => {
  const result = calculateSalesTargetProgress({ ...target, goal: 1000 }, orders);
  assert.equal(result.achieved, 4000);
  assert.equal(result.remaining, 0);
  assert.equal(result.percentage, 400);
  assert.equal(result.completed, true);
});

test("requires tenant scope and rejects malformed order amounts", () => {
  assert.throws(() => calculateSalesTargetProgress({ ...target, businessId: "" }, orders), /businessId/);
  assert.throws(() => calculateSalesTargetProgress(target, [{ id: "bad", businessId: "biz-a", status: "Delivered", total: -5, deliveredAt: "2026-12-02" }]), /non-negative/);
});

test("requires an array of orders", () => {
  assert.throws(() => calculateSalesTargetProgress(target, null), /array/);
});
