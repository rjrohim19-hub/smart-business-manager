/**
 * Due reminder eligibility helpers.
 * Pure design/test layer only: never sends SMS, WhatsApp, email or notifications.
 * Amounts and consent must come from trusted, tenant-scoped application data.
 */
function requiredText(value, field, max = 160) {
  const text = String(value ?? "").trim();
  if (!text) throw new TypeError(`${field} is required.`);
  if (text.length > max) throw new RangeError(`${field} exceeds ${max} characters.`);
  return text;
}
function validDate(value, field) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(`${field} must be a valid date.`);
  return date;
}
function nonNegativeInteger(value, field) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) throw new TypeError(`${field} must be a non-negative integer.`);
  return number;
}

/**
 * Returns eligible reminder drafts for manual review. No message is composed or sent.
 * Every account must already be fetched using the authenticated businessId on the server.
 */
export function buildDueReminderCandidates(accounts, options = {}) {
  if (!Array.isArray(accounts)) throw new TypeError("accounts must be an array.");
  const businessId = requiredText(options.businessId, "businessId", 128);
  const now = validDate(options.now || new Date(), "now");
  const minIntervalDays = options.minIntervalDays ?? 3;
  const maxReminders = options.maxReminders ?? 3;
  nonNegativeInteger(minIntervalDays, "minIntervalDays");
  nonNegativeInteger(maxReminders, "maxReminders");
  const minIntervalMs = minIntervalDays * 24 * 60 * 60 * 1000;
  const eligible = [], skipped = [];

  for (const account of accounts) {
    if (!account || account.businessId !== businessId) continue;
    const customerId = requiredText(account.customerId, "customerId", 128);
    const amountDue = Number(account.amountDue);
    if (!Number.isFinite(amountDue) || amountDue < 0) throw new TypeError("amountDue must be a non-negative finite number.");
    if (amountDue <= 0) { skipped.push({ customerId, reason: "no_due" }); continue; }
    if (account.reminderConsent !== true) { skipped.push({ customerId, reason: "consent_not_given" }); continue; }
    if (account.status === "disabled") { skipped.push({ customerId, reason: "account_disabled" }); continue; }
    const dueAt = validDate(account.dueAt, "dueAt");
    if (dueAt.getTime() > now.getTime()) { skipped.push({ customerId, reason: "not_due_yet" }); continue; }
    const reminderCount = nonNegativeInteger(account.reminderCount ?? 0, "reminderCount");
    if (reminderCount >= maxReminders) { skipped.push({ customerId, reason: "reminder_limit_reached" }); continue; }
    if (account.lastRemindedAt) {
      const last = validDate(account.lastRemindedAt, "lastRemindedAt");
      if (now.getTime() - last.getTime() < minIntervalMs) {
        skipped.push({ customerId, reason: "cooldown_active" }); continue;
      }
    }
    eligible.push({
      businessId,
      customerId,
      customerName: requiredText(account.customerName, "customerName", 120),
      phone: requiredText(account.phone, "phone", 32),
      amountDue: Math.round((amountDue + Number.EPSILON) * 100) / 100,
      dueAt: dueAt.toISOString(),
      reminderCount,
      channel: "manual_review"
    });
  }
  return { businessId, generatedAt: now.toISOString(), eligible, skipped };
}
