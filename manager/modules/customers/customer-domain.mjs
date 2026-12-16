/**
 * Customer profile and ledger domain helpers.
 * Isolated design/test layer only; not wired to Firebase or the current UI.
 * Positive balance means the customer owes the business; negative means a
 * customer credit is owed. All amounts are BDT and all records are tenant-scoped.
 */
function requiredText(value, field, maxLength = 160) {
  const text = String(value ?? "").trim();
  if (!text) throw new TypeError(`${field} is required.`);
  if (text.length > maxLength) throw new RangeError(`${field} exceeds ${maxLength} characters.`);
  return text;
}

function validDate(value, field = "date") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(`${field} must be a valid date.`);
  return date;
}

function positiveAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) throw new TypeError("amount must be greater than zero.");
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/** Normalize common Bangladesh mobile formats without changing non-BD numbers. */
export function normalizeCustomerPhone(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const compact = raw.replace(/[\s()-]/g, "");
  if (/^01\d{9}$/.test(compact)) return `+88${compact}`;
  if (/^8801\d{9}$/.test(compact)) return `+${compact}`;
  if (/^\+8801\d{9}$/.test(compact)) return compact;
  return compact;
}

export function normalizeCustomerProfile(profile) {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
    throw new TypeError("Customer profile must be an object.");
  }
  const phone = normalizeCustomerPhone(profile.phone);
  if (!phone) throw new TypeError("Customer phone is required.");
  return {
    id: requiredText(profile.id, "customer id", 128),
    businessId: requiredText(profile.businessId, "businessId", 128),
    name: requiredText(profile.name, "customer name", 120),
    phone,
    address: String(profile.address || "").trim().slice(0, 500),
    notes: String(profile.notes || "").trim().slice(0, 2000),
    tags: Array.isArray(profile.tags)
      ? [...new Set(profile.tags.map(tag => String(tag).trim()).filter(Boolean))].slice(0, 20)
      : [],
    createdAt: validDate(profile.createdAt || new Date(), "createdAt").toISOString(),
    updatedAt: validDate(profile.updatedAt || new Date(), "updatedAt").toISOString(),
    createdBy: String(profile.createdBy || "").trim()
  };
}

/**
 * Ledger entries are immutable events:
 * charge increases the amount owed, payment reduces it, adjustment is signed.
 * Corrections should be new reversing entries, not silent edits/deletions.
 */
export function validateCustomerLedgerEntry(entry) {
  if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
    throw new TypeError("Ledger entry must be an object.");
  }
  requiredText(entry.id, "ledger entry id", 128);
  requiredText(entry.businessId, "businessId", 128);
  requiredText(entry.customerId, "customerId", 128);
  if (!["charge", "payment", "adjustment"].includes(entry.type)) {
    throw new TypeError("Ledger type must be charge, payment or adjustment.");
  }
  if (entry.type === "adjustment") {
    const amount = Number(entry.amount);
    if (!Number.isFinite(amount) || amount === 0) throw new TypeError("Adjustment amount must be a non-zero finite number.");
  } else {
    positiveAmount(entry.amount);
  }
  validDate(entry.date);
  requiredText(entry.description || entry.type, "description", 180);
  return true;
}

export function summarizeCustomerLedger(entries, options = {}) {
  if (!Array.isArray(entries)) throw new TypeError("ledger entries must be an array.");
  const businessId = requiredText(options.businessId, "businessId", 128);
  const customerId = requiredText(options.customerId, "customerId", 128);
  const from = options.from ? validDate(options.from, "from").getTime() : -Infinity;
  const to = options.to ? validDate(options.to, "to").getTime() : Infinity;
  if (from > to) throw new RangeError("from date must be before or equal to to date.");

  const selected = entries.filter(entry =>
    entry && entry.businessId === businessId && entry.customerId === customerId &&
    entry.voided !== true && validDate(entry.date).getTime() >= from &&
    validDate(entry.date).getTime() <= to
  );
  let charges = 0, payments = 0, adjustments = 0;
  const timeline = selected.map(entry => {
    validateCustomerLedgerEntry(entry);
    const amount = Number(entry.amount);
    let delta;
    if (entry.type === "charge") { charges += amount; delta = amount; }
    else if (entry.type === "payment") { payments += amount; delta = -amount; }
    else { adjustments += amount; delta = amount; }
    return {
      id: String(entry.id),
      type: entry.type,
      amount,
      balanceDelta: delta,
      date: validDate(entry.date).toISOString(),
      description: String(entry.description || entry.type),
      paymentMethod: String(entry.paymentMethod || "")
    };
  }).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  charges = Math.round((charges + Number.EPSILON) * 100) / 100;
  payments = Math.round((payments + Number.EPSILON) * 100) / 100;
  adjustments = Math.round((adjustments + Number.EPSILON) * 100) / 100;
  const balance = Math.round((charges - payments + adjustments + Number.EPSILON) * 100) / 100;
  return {
    businessId, customerId, entryCount: timeline.length,
    charges, payments, adjustments, balance,
    amountDue: Math.max(0, balance),
    customerCredit: Math.max(0, -balance),
    timeline
  };
}
