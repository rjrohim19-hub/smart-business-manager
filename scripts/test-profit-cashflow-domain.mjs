import test from "node:test";
import assert from "node:assert/strict";
import { summarizeProfitAndCashFlow } from "../manager/modules/finance/profit-cashflow-domain.mjs";

const orders = [
  { id: "o1", businessId: "biz-a", status: "delivered", totalAmount: 1000, date: "2026-12-02" },
  { id: "o2", businessId: "biz-a", status: "pending", totalAmount: 500, date: "2026-12-02" },
  { id: "o3", businessId: "biz-b", status: "delivered", totalAmount: 9000, date: "2026-12-02" }
];
const transactions = [
  { id: "t1", businessId: "biz-a", type: "income", amount: 400, date: "2026-12-02", source: { type: "customer_payment", id: "o1" } },
  { id: "t2", businessId: "biz-a", type: "income", amount: 100, date: "2026-12-02", source: { type: "other", id: "x" } },
  { id: "t3", businessId: "biz-a", type: "expense", amount: 250, date: "2026-12-02" },
  { id: "t4", businessId: "biz-a", type: "expense", amount: 999, date: "2026-12-02", voided: true },
  { id: "t5", businessId: "biz-b", type: "income", amount: 8000, date: "2026-12-02" }
];

test("separates delivered sales, other income, expenses and actual cash flow", () => {
  const r = summarizeProfitAndCashFlow({ orders, transactions, businessId: "biz-a", openingCashBalance: 50 });
  assert.equal(r.deliveredOrderCount, 1);
  assert.equal(r.salesRevenue, 1000);
  assert.equal(r.otherIncome, 100);
  assert.equal(r.operatingExpenses, 250);
  assert.equal(r.profitBeforeUnrecordedProductCosts, 850);
  assert.equal(r.cashReceived, 500);
  assert.equal(r.cashPaid, 250);
  assert.equal(r.netCashMovement, 250);
  assert.equal(r.closingCashBalance, 300);
});

test("filters by inclusive date window and tenant", () => {
  const r = summarizeProfitAndCashFlow({
    orders, transactions, businessId: "biz-a",
    from: "2026-12-02T00:00:00.000Z", to: "2026-12-02T23:59:59.999Z"
  });
  assert.equal(r.salesRevenue, 1000);
  assert.equal(r.cashReceived, 500);
});

test("requires tenant scope, arrays and valid transaction types", () => {
  assert.throws(() => summarizeProfitAndCashFlow({ orders, transactions }), /businessId/);
  assert.throws(() => summarizeProfitAndCashFlow({ orders: {}, transactions, businessId: "biz-a" }), /arrays/);
  assert.throws(() => summarizeProfitAndCashFlow({
    orders, transactions: [{ businessId: "biz-a", type: "transfer", amount: 1, date: "2026-12-02" }], businessId: "biz-a"
  }), /income or expense/);
});

test("does not count customer payment again as sales revenue and excludes voided records", () => {
  const r = summarizeProfitAndCashFlow({ orders, transactions, businessId: "biz-a" });
  assert.equal(r.salesRevenue, 1000);
  assert.equal(r.cashReceived, 500);
  assert.equal(r.transactionCount, 3);
});
