import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeCustomerPhone,
  normalizeCustomerProfile,
  summarizeCustomerLedger,
  validateCustomerLedgerEntry
} from "../manager/modules/customers/customer-domain.mjs";

const profile = {
  id: "cust-a", businessId: "biz-a", name: "Test Customer",
  phone: "01712345678", address: "Dhaka", tags: ["regular", "regular", "online"]
};
const entries = [
  { id: "l1", businessId: "biz-a", customerId: "cust-a", type: "charge", amount: 1500, date: "2026-12-01", description: "Order #1" },
  { id: "l2", businessId: "biz-a", customerId: "cust-a", type: "payment", amount: 500, date: "2026-12-02", description: "bKash payment", paymentMethod: "bKash" },
  { id: "l3", businessId: "biz-a", customerId: "cust-a", type: "adjustment", amount: -100, date: "2026-12-03", description: "Return adjustment" },
  { id: "l4", businessId: "biz-b", customerId: "cust-a", type: "charge", amount: 90000, date: "2026-12-03", description: "Other business" },
  { id: "l5", businessId: "biz-a", customerId: "cust-b", type: "charge", amount: 80000, date: "2026-12-03", description: "Other customer" },
  { id: "l6", businessId: "biz-a", customerId: "cust-a", type: "charge", amount: 300, date: "2026-12-04", description: "Voided", voided: true }
];

test("normalizes Bangladesh mobile numbers", () => {
  assert.equal(normalizeCustomerPhone("01712-345 678"), "+8801712345678");
  assert.equal(normalizeCustomerPhone("+8801712345678"), "+8801712345678");
});

test("normalizes a customer profile and deduplicates tags", () => {
  const normalized = normalizeCustomerProfile(profile);
  assert.equal(normalized.phone, "+8801712345678");
  assert.deepEqual(normalized.tags, ["regular", "online"]);
  assert.equal(normalized.businessId, "biz-a");
});

test("requires customer identity and business scope", () => {
  assert.throws(() => normalizeCustomerProfile({ ...profile, phone: "" }), /phone/);
  assert.throws(() => normalizeCustomerProfile({ ...profile, businessId: "" }), /businessId/);
});

test("validates ledger entries and requires signed non-zero adjustments", () => {
  assert.equal(validateCustomerLedgerEntry(entries[0]), true);
  assert.throws(() => validateCustomerLedgerEntry({ ...entries[0], type: "refund" }), /charge, payment or adjustment/);
  assert.throws(() => validateCustomerLedgerEntry({ ...entries[0], type: "adjustment", amount: 0 }), /non-zero/);
});

test("calculates due, payment history and adjustment without mixing tenants/customers", () => {
  const result = summarizeCustomerLedger(entries, { businessId: "biz-a", customerId: "cust-a" });
  assert.equal(result.entryCount, 3);
  assert.equal(result.charges, 1500);
  assert.equal(result.payments, 500);
  assert.equal(result.adjustments, -100);
  assert.equal(result.balance, 900);
  assert.equal(result.amountDue, 900);
  assert.equal(result.customerCredit, 0);
  assert.equal(result.timeline[1].paymentMethod, "bKash");
});

test("shows customer credit when payments exceed charges", () => {
  const result = summarizeCustomerLedger([
    { ...entries[0], amount: 200 },
    { ...entries[1], amount: 450 }
  ], { businessId: "biz-a", customerId: "cust-a" });
  assert.equal(result.balance, -250);
  assert.equal(result.amountDue, 0);
  assert.equal(result.customerCredit, 250);
});

test("supports inclusive date filters and refuses unscoped ledgers", () => {
  const result = summarizeCustomerLedger(entries, {
    businessId: "biz-a", customerId: "cust-a",
    from: "2026-12-02", to: "2026-12-03T23:59:59.999Z"
  });
  assert.equal(result.entryCount, 2);
  assert.throws(() => summarizeCustomerLedger(entries, { customerId: "cust-a" }), /businessId/);
});
