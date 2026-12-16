/**
 * Pure finance-domain helpers for Smart Business Manager.
 * Design/test layer only: this module is not connected to Firebase or the UI.
 * Amounts are positive BDT numbers; transaction type determines the direction.
 */
const TYPES = new Set(["income", "expense"]);

function numberAmount(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new TypeError("Transaction amount must be a finite number greater than zero.");
  }
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function validDate(value) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError("Transaction date must be a valid date.");
  return date;
}

export function validateFinancialTransaction(transaction) {
  if (!transaction || typeof transaction !== "object" || Array.isArray(transaction)) {
    throw new TypeError("Transaction must be an object.");
  }
  if (!String(transaction.id || "").trim()) throw new TypeError("Transaction id is required.");
  if (!String(transaction.businessId || "").trim()) throw new TypeError("businessId is required.");
  if (!TYPES.has(transaction.type)) throw new TypeError("Transaction type must be income or expense.");
  numberAmount(transaction.amount);
  validDate(transaction.date);
  if (!String(transaction.category || "").trim()) throw new TypeError("Transaction category is required.");
  return true;
}

export function normalizeFinancialTransaction(transaction) {
  validateFinancialTransaction(transaction);
  return {
    id: String(transaction.id).trim(),
    businessId: String(transaction.businessId).trim(),
    type: transaction.type,
    amount: numberAmount(transaction.amount),
    category: String(transaction.category).trim(),
    date: validDate(transaction.date).toISOString(),
    paymentMethod: String(transaction.paymentMethod || "Cash").trim(),
    reference: String(transaction.reference || "").trim(),
    note: String(transaction.note || "").trim(),
    source: transaction.source && typeof transaction.source === "object"
      ? { type: String(transaction.source.type || ""), id: String(transaction.source.id || "") }
      : null,
    createdAt: transaction.createdAt ? validDate(transaction.createdAt).toISOString() : new Date().toISOString(),
    createdBy: String(transaction.createdBy || "").trim()
  };
}

/**
 * Summarize only the selected business' recorded financial transactions.
 * This deliberately does not infer cash income from order totals: order sales,
 * customer receivables and actual money received are different measures.
 */
export function summarizeFinancialTransactions(transactions, options = {}) {
  if (!Array.isArray(transactions)) throw new TypeError("transactions must be an array.");
  const businessId = String(options.businessId || "").trim();
  if (!businessId) throw new TypeError("businessId is required to prevent cross-business aggregation.");

  const from = options.from ? validDate(options.from).getTime() : -Infinity;
  const to = options.to ? validDate(options.to).getTime() : Infinity;
  if (from > to) throw new RangeError("from date must be before or equal to to date.");
  const openingBalance = Number(options.openingBalance || 0);
  if (!Number.isFinite(openingBalance)) throw new TypeError("openingBalance must be finite.");

  const selected = transactions
    .filter(entry => entry && entry.businessId === businessId && entry.voided !== true)
    .filter(entry => {
      const timestamp = validDate(entry.date).getTime();
      return timestamp >= from && timestamp <= to;
    });
  let income = 0, expense = 0;
  const incomeByCategory = {}, expenseByCategory = {}, byPaymentMethod = {};
  for (const entry of selected) {
    validateFinancialTransaction(entry);
    const amount = numberAmount(entry.amount);
    const category = String(entry.category).trim();
    const method = String(entry.paymentMethod || "Cash").trim() || "Cash";
    if (entry.type === "income") {
      income += amount;
      incomeByCategory[category] = (incomeByCategory[category] || 0) + amount;
    } else {
      expense += amount;
      expenseByCategory[category] = (expenseByCategory[category] || 0) + amount;
    }
    byPaymentMethod[method] = (byPaymentMethod[method] || 0) + (entry.type === "income" ? amount : -amount);
  }
  income = Math.round((income + Number.EPSILON) * 100) / 100;
  expense = Math.round((expense + Number.EPSILON) * 100) / 100;
  const net = Math.round((income - expense + Number.EPSILON) * 100) / 100;
  return {
    businessId,
    transactionCount: selected.length,
    income,
    expense,
    net,
    openingBalance: Math.round((openingBalance + Number.EPSILON) * 100) / 100,
    closingBalance: Math.round((openingBalance + net + Number.EPSILON) * 100) / 100,
    incomeByCategory,
    expenseByCategory,
    byPaymentMethod
  };
}
