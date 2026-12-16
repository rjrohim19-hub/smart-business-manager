import test from "node:test";
import assert from "node:assert/strict";
import { buildDueReminderCandidates } from "../manager/modules/reminders/due-reminder-domain.mjs";

const base = {
  businessId: "biz-a", customerId: "cust-1", customerName: "Rahim",
  phone: "+8801712345678", amountDue: 500, dueAt: "2026-12-01T00:00:00.000Z",
  reminderConsent: true, reminderCount: 0
};
const options = { businessId: "biz-a", now: "2026-12-16T00:00:00.000Z" };

test("creates a manual-review candidate for an overdue consenting customer", () => {
  const result = buildDueReminderCandidates([base], options);
  assert.equal(result.eligible.length, 1);
  assert.equal(result.eligible[0].amountDue, 500);
  assert.equal(result.eligible[0].channel, "manual_review");
});
test("does not include another business tenant", () => {
  const result = buildDueReminderCandidates([{ ...base, businessId: "biz-b" }], options);
  assert.equal(result.eligible.length, 0);
});
test("suppresses customers without explicit reminder consent", () => {
  const result = buildDueReminderCandidates([{ ...base, reminderConsent: false }], options);
  assert.equal(result.eligible.length, 0);
  assert.equal(result.skipped[0].reason, "consent_not_given");
});
test("suppresses cleared and not-yet-due accounts", () => {
  const result = buildDueReminderCandidates([
    { ...base, amountDue: 0 },
    { ...base, customerId: "cust-2", dueAt: "2026-12-20T00:00:00.000Z" }
  ], options);
  assert.deepEqual(result.skipped.map(item => item.reason), ["no_due", "not_due_yet"]);
});
test("enforces reminder cap and cooldown", () => {
  const result = buildDueReminderCandidates([
    { ...base, reminderCount: 3 },
    { ...base, customerId: "cust-2", lastRemindedAt: "2026-12-15T00:00:00.000Z" }
  ], options);
  assert.deepEqual(result.skipped.map(item => item.reason), ["reminder_limit_reached", "cooldown_active"]);
});
test("rejects invalid amounts and missing business scope", () => {
  assert.throws(() => buildDueReminderCandidates([{ ...base, amountDue: -1 }], options), /amountDue/);
  assert.throws(() => buildDueReminderCandidates([base], { now: options.now }), /businessId/);
});
