/**
 * Sales target calculations. Pure isolated domain layer; no UI/Firebase wiring.
 * Sales achievement counts delivered orders only; pending/returned orders are excluded.
 */
const VALID_PERIODS = new Set(["daily", "weekly", "monthly", "custom"]);
const DELIVERED = new Set(["delivered", "delivery done", "completed", "ডেলিভারি সম্পন্ন", "ডেলিভারি হয়েছে"]);

function required(value, field, max = 128) {
  const text = String(value ?? "").trim();
  if (!text) throw new TypeError(`${field} is required.`);
  if (text.length > max) throw new RangeError(`${field} is too long.`);
  return text;
}
function dateValue(value, field) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(`${field} must be a valid date.`);
  return date;
}
function money(value, field) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw new TypeError(`${field} must be a non-negative number.`);
  return Math.round((number + Number.EPSILON) * 100) / 100;
}
function orderDate(order) {
  return dateValue(order.deliveredAt || order.completedAt || order.updatedAt || order.createdAt, "order date");
}
function isDelivered(order) {
  const status = String(order.status ?? order.orderStatus ?? "").trim().toLowerCase();
  return DELIVERED.has(status);
}

/** Validate and normalize a sales target definition. */
export function createSalesTarget(target) {
  if (!target || typeof target !== "object" || Array.isArray(target)) {
    throw new TypeError("Sales target must be an object.");
  }
  const period = required(target.period, "period", 20).toLowerCase();
  if (!VALID_PERIODS.has(period)) throw new TypeError("Unsupported sales target period.");
  const startAt = dateValue(target.startAt, "startAt");
  const endAt = dateValue(target.endAt, "endAt");
  if (endAt < startAt) throw new RangeError("endAt must not be before startAt.");
  const metric = required(target.metric || "revenue", "metric", 20).toLowerCase();
  if (!new Set(["revenue", "orders"]).has(metric)) throw new TypeError("metric must be revenue or orders.");
  const goal = metric === "orders"
    ? Math.floor(money(target.goal, "goal"))
    : money(target.goal, "goal");
  if (goal <= 0) throw new RangeError("goal must be greater than zero.");
  return {
    id: required(target.id, "target id"),
    businessId: required(target.businessId, "businessId"),
    name: required(target.name || "Sales target", "name", 100),
    period, metric, goal,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    createdAt: dateValue(target.createdAt || new Date(), "createdAt").toISOString()
  };
}

/** Calculate target progress using delivered orders from the same business and date window. */
export function calculateSalesTargetProgress(targetInput, orders) {
  const target = createSalesTarget(targetInput);
  if (!Array.isArray(orders)) throw new TypeError("orders must be an array.");
  const start = new Date(target.startAt).getTime();
  const end = new Date(target.endAt).getTime();
  const seen = new Set();
  const eligible = orders.filter(order => {
    if (!order || order.businessId !== target.businessId || !isDelivered(order)) return false;
    const id = String(order.id ?? order.orderId ?? "").trim();
    if (!id || seen.has(id)) return false;
    const at = orderDate(order).getTime();
    if (at < start || at > end) return false;
    seen.add(id);
    return true;
  });
  const achievedRevenue = Math.round(eligible.reduce((sum, order) => {
    const amount = Number(order.totalAmount ?? order.total ?? order.grandTotal ?? 0);
    if (!Number.isFinite(amount) || amount < 0) throw new TypeError("Delivered order amount must be non-negative.");
    return sum + amount;
  }, 0) * 100) / 100;
  const achieved = target.metric === "orders" ? eligible.length : achievedRevenue;
  const remaining = Math.max(0, Math.round((target.goal - achieved + Number.EPSILON) * 100) / 100);
  const percentage = Math.round((achieved / target.goal) * 10000) / 100;
  return {
    targetId: target.id, businessId: target.businessId, metric: target.metric,
    goal: target.goal, achieved, remaining,
    percentage, completed: achieved >= target.goal,
    deliveredOrderCount: eligible.length, achievedRevenue
  };
}
