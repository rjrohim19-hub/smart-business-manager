/**
 * Dashboard notification domain helpers.
 * Pure, tenant-scoped design/test layer; not connected to UI, Firebase or push delivery.
 * Notification content must not include customer contact details or private credentials.
 */
const TYPES = new Set([
  "order_created", "order_status_changed", "payment_received",
  "customer_due", "due_reminder_ready", "sales_target_reached",
  "expense_recorded", "system_notice"
]);
const SEVERITIES = new Set(["info", "success", "warning", "critical"]);
const ALLOWED_METADATA = new Set(["orderId", "customerId", "amount", "status", "targetId", "expenseId"]);
function textValue(value, field, max = 180) {
  const valueText = String(value ?? "").trim();
  if (!valueText) throw new TypeError(`${field} is required.`);
  if (valueText.length > max) throw new RangeError(`${field} exceeds ${max} characters.`);
  return valueText;
}
function validDate(value, field = "createdAt") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(`${field} must be a valid date.`);
  return date.toISOString();
}
function safeMetadata(metadata = {}) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new TypeError("metadata must be an object.");
  }
  const result = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (!ALLOWED_METADATA.has(key)) continue;
    if (typeof value === "string") result[key] = value.slice(0, 120);
    else if (typeof value === "number" && Number.isFinite(value)) result[key] = value;
    else if (typeof value === "boolean") result[key] = value;
  }
  return result;
}
export function normalizeDashboardNotification(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("notification must be an object.");
  }
  const type = textValue(input.type, "type", 48);
  if (!TYPES.has(type)) throw new TypeError("Unsupported notification type.");
  const severity = input.severity || "info";
  if (!SEVERITIES.has(severity)) throw new TypeError("Unsupported notification severity.");
  return {
    id: textValue(input.id, "id", 128),
    businessId: textValue(input.businessId, "businessId", 128),
    type,
    severity,
    title: textValue(input.title, "title", 100),
    body: textValue(input.body, "body", 240),
    createdAt: validDate(input.createdAt),
    entityType: input.entityType ? textValue(input.entityType, "entityType", 32) : "",
    entityId: input.entityId ? textValue(input.entityId, "entityId", 128) : "",
    metadata: safeMetadata(input.metadata),
    audience: Array.isArray(input.audience)
      ? [...new Set(input.audience.filter(role => ["owner", "admin", "manager", "staff"].includes(role)))]
      : ["owner", "admin"]
  };
}
/** Filter notifications to the active tenant and optional role/user state. */
export function getDashboardNotifications(notifications, options = {}) {
  if (!Array.isArray(notifications)) throw new TypeError("notifications must be an array.");
  const businessId = textValue(options.businessId, "businessId", 128);
  const role = options.role || "owner";
  if (!["owner", "admin", "manager", "staff"].includes(role)) throw new TypeError("Invalid member role.");
  const readIds = new Set(Array.isArray(options.readIds) ? options.readIds.map(String) : []);
  const dismissedIds = new Set(Array.isArray(options.dismissedIds) ? options.dismissedIds.map(String) : []);
  const selected = notifications
    .filter(item => item && item.businessId === businessId && !dismissedIds.has(String(item.id)))
    .map(normalizeDashboardNotification)
    .filter(item => item.audience.includes(role))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
  return {
    businessId,
    items: selected.map(item => ({ ...item, isRead: readIds.has(item.id) })),
    unreadCount: selected.filter(item => !readIds.has(item.id)).length
  };
}
export function createNotificationReadState(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("read state must be an object.");
  return {
    businessId: textValue(input.businessId, "businessId", 128),
    userId: textValue(input.userId, "userId", 128),
    notificationId: textValue(input.notificationId, "notificationId", 128),
    readAt: validDate(input.readAt, "readAt")
  };
}
