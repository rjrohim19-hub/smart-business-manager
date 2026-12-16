import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const schema = JSON.parse(await readFile(new URL("../saas/SCHEMA.json", import.meta.url), "utf8"));
assert.equal(schema.version, 1, "Schema version must be explicitly versioned");
assert.equal(schema.status, "design-baseline-not-production", "Do not present the design as a live SaaS runtime");
assert.equal(schema.tenant.collection, "businesses");
assert.equal(schema.tenant.id, "server-generated-immutable");
assert.equal(schema.tenant.fields.ownerUid.serverManaged, true);
assert.equal(schema.tenant.fields.status.serverManaged, true);
assert.equal(schema.tenant.fields.planId.serverManaged, true);
assert.deepEqual(schema.membership.fields.role.values, ["owner", "admin", "manager", "staff"]);
assert.deepEqual(schema.membership.fields.status.values, ["invited", "active", "disabled"]);

const requiredCollections = ["orders", "customers", "expenses", "financialTransactions", "cashAccounts", "notes", "notifications", "auditLogs", "customerLedger", "orderTimeline", "salesTargets", "dueReminderPreferences", "reminderEvents", "notificationUserState", "suppliers", "purchaseBills", "supplierPayments", "shipments", "shipmentEvents", "employees", "attendanceRecords", "leaveRequests", "payrollRecords", "payrollPayments"];
for (const name of requiredCollections) assert.ok(schema.tenantCollections.includes(name), `Missing tenant collection: ${name}`);
for (const invariant of [
  "Every tenant-owned record is nested beneath businesses/{businessId}.",
  "The server verifies Firebase ID token and active membership on every protected request.",
  "A client-provided businessId never grants access.",
  "Clients cannot create or modify owner, role, planId, status, or auditLogs.",
  "Public catalog projections must not contain cost, margin, customer, or private order data."
]) assert.ok(schema.invariants.includes(invariant), `Missing security invariant: ${invariant}`);
assert.ok(schema.invariants.includes("Customer account balances are derived from immutable, tenant-scoped ledger events; they are not edited as a standalone balance field."));
assert.equal(schema.customerModel.ledger.fields.type.values.join(","), "charge,payment,adjustment");
assert.equal(schema.orderTimelineModel.fields.type.values.join(","), "order_created,status_changed,payment_recorded,return_recorded,courier_updated,note_added");
assert.equal(schema.orderTimelineModel.immutability, "append-only; corrections are new events");
assert.deepEqual(schema.salesTargetModel.fields.period.values, ["daily", "weekly", "monthly", "custom"]);
assert.deepEqual(schema.salesTargetModel.fields.metric.values, ["revenue", "orders"]);
assert.ok(schema.salesTargetModel.achievementRule.includes("unique delivered orders"));
assert.ok(schema.invariants.includes("Sales target progress is calculated from unique delivered orders within the same tenant and target date window; pending and returned orders are excluded."));
assert.equal(schema.dueReminderModel.fields.reminderConsent.default, false);
assert.equal(schema.dueReminderModel.delivery, "manual-review-only; no automatic SMS, WhatsApp or email sending");
assert.ok(schema.invariants.some(value => value.includes("Due reminders require explicit customer consent")));
assert.equal(schema.dashboardNotificationModel.delivery, "in-app only; no automatic push, SMS, WhatsApp or email delivery");
assert.ok(schema.invariants.some(value => value.includes("Dashboard notifications are tenant-scoped")));
assert.ok(schema.invariants.some(value => value.includes("delivered order revenue is separate from recorded cash receipts")));
assert.ok(schema.reportingModel.profitAndCashFlow.salesRevenue.includes("delivered/completed"));
assert.ok(schema.reportingModel.profitAndCashFlow.receivables.includes("never included in cash received"));
assert.ok(schema.invariants.some(value => value.includes("Supplier balances are derived")));
assert.equal(schema.supplierPurchaseModel.stockTracking, "explicitly excluded; purchase quantities never mutate inventory or product stock");
assert.ok(schema.supplierPurchaseModel.payableRule.includes("positive=business owes supplier"));
assert.equal(schema.supplierPurchaseModel.financeIntegration.writeMode, "server-only atomic create of both records; all-or-nothing");
assert.equal(schema.supplierPurchaseModel.financeIntegration.reportingRule, "supplierPayments are payable-allocation records; financialTransactions are the sole cash/expense source; never sum both as expenses");
assert.equal(schema.supplierPurchaseModel.financeIntegration.clientWrites, false);
assert.ok(schema.invariants.some(value => value.includes("server-only atomic, idempotent operation")));
assert.deepEqual(schema.dashboardNotificationModel.fields.metadata.allowlistedKeys, ["orderId","customerId","amount","status","targetId","expenseId"]);
assert.deepEqual(schema.orderTimelineModel.fields.metadata.allowlistedKeys, ["status","previousStatus","paymentMethod","amount","courier","trackingId","reason","note"]);
assert.deepEqual(schema.courierDeliveryModel.providers, ["steadfast","sundarban","other"]);
assert.ok(schema.courierDeliveryModel.statuses.includes("delivered"));
assert.ok(schema.courierDeliveryModel.codAccounting.includes("not cash received"));
assert.ok(schema.courierDeliveryModel.eventPolicy.includes("append-only"));
assert.equal(schema.courierDeliveryModel.clientWrites, false);
assert.equal(schema.courierDeliveryModel.financeIntegration.orderTimelineEvent, "courier_updated");
assert.ok(schema.courierDeliveryModel.financeIntegration.codRemittance.condition.includes("actual courier remittance is verified"));
assert.ok(schema.courierDeliveryModel.financeIntegration.courierFee.condition.includes("actually paid"));
assert.equal(schema.courierDeliveryModel.financeIntegration.clientWrites, false);
assert.ok(schema.invariants.some(value => value.includes("Courier status changes append")));
assert.ok(schema.invariants.some(value => value.includes("Courier COD remittance is Finance income only after verified receipt")));
assert.ok(schema.invariants.some(value => value.includes("COD remittance and delivery charges")));
assert.ok(!schema.tenantCollections.some(name => /inventory|stock/i.test(name)), "Inventory/stock tracking is outside this product scope");
assert.equal(schema.employeeHrModel.attendanceFields.status.values.join(","), "present,absent,half_day,leave,holiday");
assert.ok(schema.employeeHrModel.attendanceRule.includes("one attendance record per employee"));
assert.equal(schema.employeeHrModel.payrollFields.status.values.join(","), "draft,approved,voided");
assert.ok(schema.employeeHrModel.payableRule.includes("approved payroll net less verified"));
assert.equal(schema.employeeHrModel.financeIntegration.clientWrites, false);
assert.ok(schema.employeeHrModel.financeIntegration.condition.includes("actual salary cash movement is verified"));
assert.ok(schema.employeeHrModel.privacy.excluded.includes("nationalId"));
assert.ok(schema.invariants.some(value => value.includes("Finance records salary expense only after an actual salary payment is verified")));
console.log("Professional platform schema validation passed (design baseline only).");
