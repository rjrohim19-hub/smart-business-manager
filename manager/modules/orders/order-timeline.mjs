/**
 * Immutable order timeline domain helpers.
 * Isolated design/test layer only; not wired to Firebase or the current UI.
 * Events are tenant- and order-scoped. Never store customer secrets in metadata.
 */
const EVENT_TYPES = new Set([
  "order_created", "status_changed", "payment_recorded",
  "return_recorded", "courier_updated", "note_added"
]);
const SAFE_METADATA_KEYS = new Set([
  "status", "previousStatus", "paymentMethod", "amount",
  "courier", "trackingId", "reason", "note"
]);

function requiredText(value, field, maxLength = 160) {
  const text = String(value ?? "").trim();
  if (!text) throw new TypeError(`${field} is required.`);
  if (text.length > maxLength) throw new RangeError(`${field} exceeds ${maxLength} characters.`);
  return text;
}
function validDate(value, field = "occurredAt") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new TypeError(`${field} must be a valid date.`);
  return date;
}
function safeMetadata(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("metadata must be an object.");
  }
  const output = {};
  for (const [key, value] of Object.entries(input)) {
    if (!SAFE_METADATA_KEYS.has(key) || value === undefined || value === null) continue;
    if (typeof value === "string") output[key] = value.trim().slice(0, key === "note" ? 500 : 180);
    else if (key === "amount" && Number.isFinite(Number(value))) output[key] = Math.round(Number(value) * 100) / 100;
    else if (typeof value === "number" && Number.isFinite(value)) output[key] = value;
  }
  return output;
}

/** Build a validated event; callers should persist it append-only on the server. */
export function createOrderTimelineEvent(event) {
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    throw new TypeError("Timeline event must be an object.");
  }
  const type = requiredText(event.type, "type", 40);
  if (!EVENT_TYPES.has(type)) throw new TypeError("Unsupported order timeline event type.");
  return {
    id: requiredText(event.id, "event id", 128),
    businessId: requiredText(event.businessId, "businessId", 128),
    orderId: requiredText(event.orderId, "orderId", 128),
    type,
    occurredAt: validDate(event.occurredAt || new Date()).toISOString(),
    actorId: requiredText(event.actorId, "actorId", 128),
    description: requiredText(event.description, "description", 240),
    metadata: safeMetadata(event.metadata),
    createdAt: validDate(event.createdAt || event.occurredAt || new Date(), "createdAt").toISOString()
  };
}

/** Return a chronological timeline for exactly one business and one order. */
export function getOrderTimeline(events, options = {}) {
  if (!Array.isArray(events)) throw new TypeError("timeline events must be an array.");
  const businessId = requiredText(options.businessId, "businessId", 128);
  const orderId = requiredText(options.orderId, "orderId", 128);
  const selected = events
    .filter(event => event && event.businessId === businessId && event.orderId === orderId && event.voided !== true)
    .map(createOrderTimelineEvent)
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt) || a.id.localeCompare(b.id));
  return { businessId, orderId, eventCount: selected.length, timeline: selected };
}

export const ORDER_TIMELINE_EVENT_TYPES = Object.freeze([...EVENT_TYPES]);
