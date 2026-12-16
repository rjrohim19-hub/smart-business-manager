/**
 * Profit and cash-flow reporting helpers.
 * Design/test layer only; no Firebase, UI or live accounting integration.
 * Sales revenue is delivered order value; cash flow is recorded money movement.
 * These measures are intentionally never added together.
 */
function amount(value, field) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new TypeError(`${field} must be a finite non-negative amount.`);
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
function dateMs(value, field) {
  const n = new Date(value).getTime();
  if (!Number.isFinite(n)) throw new TypeError(`${field} must be a valid date.`);
  return n;
}
function round(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

/**
 * Summarize delivered sales and actual recorded cash movements for one tenant.
 * Orders need businessId, status, date/createdAt and totalAmount/total/grandTotal.
 * Transactions are the authoritative record of money received/paid.
 */
export function summarizeProfitAndCashFlow({ orders, transactions, businessId, from, to, openingCashBalance = 0 }) {
  if (!Array.isArray(orders) || !Array.isArray(transactions)) {
    throw new TypeError("orders and transactions must be arrays.");
  }
  const tenant = String(businessId || "").trim();
  if (!tenant) throw new TypeError("businessId is required to prevent cross-business reporting.");
  const start = from ? dateMs(from, "from") : -Infinity;
  const end = to ? dateMs(to, "to") : Infinity;
  if (start > end) throw new RangeError("from must be before or equal to to.");
  const opening = Number(openingCashBalance);
  if (!Number.isFinite(opening)) throw new TypeError("openingCashBalance must be finite.");

  const delivered = orders.filter(order => {
    if (!order || order.businessId !== tenant || !["delivered", "completed"].includes(String(order.status || "").toLowerCase())) return false;
    const when = dateMs(order.date || order.createdAt, "order date");
    return when >= start && when <= end;
  });
  const salesRevenue = round(delivered.reduce((sum, order) => {
    const raw = order.totalAmount ?? order.total ?? order.grandTotal;
    return sum + amount(raw, "delivered order total");
  }, 0));

  const selected = transactions.filter(tx => {
    if (!tx || tx.businessId !== tenant || tx.voided === true) return false;
    const when = dateMs(tx.date, "transaction date");
    return when >= start && when <= end;
  });
  let cashReceived = 0, cashPaid = 0, otherIncome = 0;
  for (const tx of selected) {
    const value = amount(tx.amount, "transaction amount");
    if (tx.type === "income") {
      cashReceived += value;
      // Order-linked receipts are cash flow, not additional earned revenue.
      if (!["order", "order_payment", "customer_payment"].includes(String(tx.source?.type || ""))) otherIncome += value;
    } else if (tx.type === "expense") {
      cashPaid += value;
    } else {
      throw new TypeError("Transaction type must be income or expense.");
    }
  }
  cashReceived = round(cashReceived);
  cashPaid = round(cashPaid);
  otherIncome = round(otherIncome);
  const operatingExpenses = cashPaid;
  const resultBeforeProductCosts = round(salesRevenue + otherIncome - operatingExpenses);
  const netCashMovement = round(cashReceived - cashPaid);
  return {
    businessId: tenant,
    deliveredOrderCount: delivered.length,
    transactionCount: selected.length,
    salesRevenue,
    otherIncome,
    operatingExpenses,
    profitBeforeUnrecordedProductCosts: resultBeforeProductCosts,
    cashReceived,
    cashPaid,
    netCashMovement,
    openingCashBalance: round(opening),
    closingCashBalance: round(opening + netCashMovement),
    notes: [
      "Sales revenue counts delivered/completed orders only.",
      "Cash received and paid come only from recorded financial transactions.",
      "Order-linked customer payments are not added again as sales revenue.",
      "Product purchase costs are not included unless separately recorded as expenses; the result is before any unrecorded product costs.",
      "Customer receivables are not cash received."
    ]
  };
}
