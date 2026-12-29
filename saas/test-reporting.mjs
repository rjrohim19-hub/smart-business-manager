import test from "node:test";
import assert from "node:assert/strict";
import reporting from "../api/saas/_lib/reporting.js";

const { buildReport, readAll, phoneKey } = reporting;

test("report excludes returned and cancelled orders from current totals", () => {
  const report = buildReport({
    orders: [
      { id: "a", phone: "01700000000", customerName: "A", total: 1000, paidAmount: 400, status: "pending", createdAt: "2026-12-01T10:00:00Z" },
      { id: "b", phone: "01700000000", customerName: "A", total: 500, paidAmount: 500, status: "delivered", createdAt: "2026-12-02T10:00:00Z" },
      { id: "c", phone: "01700000000", total: 700, paidAmount: 700, status: "returned", createdAt: "2026-12-03T10:00:00Z" },
      { id: "d", phone: "01800000000", total: 900, paidAmount: 0, status: "cancelled", createdAt: "2026-12-04T10:00:00Z" }
    ],
    expenses: [{ amount: 150 }],
    customers: [{ id: "customer-a", name: "A", phone: "01700000000" }]
  });
  assert.equal(report.summary.orderCount, 4);
  assert.equal(report.summary.activeOrderCount, 2);
  assert.equal(report.summary.deliveredOrderCount, 1);
  assert.equal(report.summary.deliveredSales, 500);
  assert.equal(report.summary.collected, 900);
  assert.equal(report.summary.due, 600);
  assert.equal(report.summary.expenses, 150);
  assert.equal(report.summary.cashFlowAfterExpenses, 750);
  assert.equal(report.customerDues[0].due, 600);
});

test("phone normalization matches Bangladesh local and country-code formats", () => {
  assert.equal(phoneKey("+8801700000000"), "01700000000");
  assert.equal(phoneKey("01700-000000"), "01700000000");
});

test("report marks collections truncated only when records remain after the cap", () => {
  const report = buildReport({
    orders: [], expenses: [], customers: [],
    truncation: { orders: true, expenses: false, customers: false }
  });
  assert.equal(report.limits.ordersTruncated, true);
  assert.equal(report.limits.expensesTruncated, false);
});

test("readAll walks multiple Firestore pages and detects remaining records", async () => {
  const docs = Array.from({ length: 503 }, (_, i) => ({
    id: String(i),
    data: () => ({ createdAt: i })
  }));
  const collection = {
    orderBy() {
      let after = -1, limit = 500;
      const query = {
        limit(value) { limit = value; return query; },
        startAfter(doc) { after = Number(doc.id); return query; },
        async get() {
          const page = docs.filter(doc => Number(doc.id) > after).slice(0, limit);
          return { docs: page, empty: page.length === 0 };
        }
      };
      return query;
    }
  };
  const result = await readAll(collection, 1000);
  assert.equal(result.records.length, 503);
  assert.equal(result.truncated, false);
});
