import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeFinancialTransaction,
  summarizeFinancialTransactions,
  validateFinancialTransaction
} from "../manager/modules/finance/finance-domain.mjs";

const base = {
  id: "txn-1", businessId: "biz-a", type: "income", amount: 1200,
  category: "Sales", date: "2026-12-02T10:00:00.000Z", paymentMethod: "bKash"
};

test("validates and normalizes a financial transaction", () => {
  assert.equal(validateFinancialTransaction(base), true);
  const normalized = normalizeFinancialTransaction(base);
  assert.equal(normalized.amount, 1200);
  assert.equal(normalized.date, "2026-12-02T10:00:00.000Z");
  assert.equal(normalized.businessId, "biz-a");
});

test("rejects missing tenant, unsupported type, invalid date and non-positive amount", () => {
  assert.throws(() => validateFinancialTransaction({ ...base, businessId: "" }), /businessId/);
  assert.throws(() => validateFinancialTransaction({ ...base, type: "transfer" }), /income or expense/);
  assert.throws(() => validateFinancialTransaction({ ...base, amount: 0 }), /greater than zero/);
  assert.throws(() => validateFinancialTransaction({ ...base, date: "not-a-date" }), /valid date/);
});

test("summarizes income, expenses, category totals and closing balance", () => {
  const entries = [
    base,
    { ...base, id: "txn-2", type: "expense", amount: 350, category: "Courier", paymentMethod: "Cash" },
    { ...base, id: "txn-3", businessId: "biz-b", amount: 900 },
    { ...base, id: "txn-4", voided: true, amount: 500 }
  ];
  const result = summarizeFinancialTransactions(entries, { businessId: "biz-a", openingBalance: 200 });
  assert.equal(result.transactionCount, 2);
  assert.equal(result.income, 1200);
  assert.equal(result.expense, 350);
  assert.equal(result.net, 850);
  assert.equal(result.openingBalance, 200);
  assert.equal(result.closingBalance, 1050);
  assert.equal(result.incomeByCategory.Sales, 1200);
  assert.equal(result.expenseByCategory.Courier, 350);
});

test("applies inclusive date filters and refuses unscoped business summaries", () => {
  const result = summarizeFinancialTransactions([base], {
    businessId: "biz-a", from: "2026-12-02", to: "2026-12-02T23:59:59.999Z"
  });
  assert.equal(result.income, 1200);
  assert.throws(() => summarizeFinancialTransactions([base]), /businessId/);
});

test("does not silently combine transactions from another business", () => {
  const result = summarizeFinancialTransactions([
    base, { ...base, id: "other", businessId: "biz-b", amount: 99999 }
  ], { businessId: "biz-a" });
  assert.equal(result.income, 1200);
});
