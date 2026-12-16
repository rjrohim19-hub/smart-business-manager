/**
 * Courier -> Order Timeline and Finance integration command builders.
 * Pure contract only. The future API must verify membership/order/shipment and
 * persist all requested records in one server-side atomic operation.
 */
import { normalizeFinancialTransaction } from "../finance/finance-domain.mjs";
import { createOrderTimelineEvent } from "../orders/order-timeline.mjs";

const kinds = new Set(["cod_remittance_received","courier_fee_paid"]);
const money = value => {
 const n=Number(value);
 if(!Number.isFinite(n)||n<=0) throw new TypeError("amount must be greater than zero.");
 return Math.round((n+Number.EPSILON)*100)/100;
};
const required = (v,k) => {const s=String(v??"").trim();if(!s)throw new TypeError(k+" is required.");return s;};

export function buildCourierStatusOrderEvent(input) {
 const shipment=input.shipment;
 if(!shipment||shipment.businessId!==input.businessId||shipment.orderId!==input.orderId) {
  throw new Error("shipment and order must belong to the same business.");
 }
 return createOrderTimelineEvent({
  id:required(input.eventId,"eventId"),businessId:required(input.businessId,"businessId"),
  orderId:required(input.orderId,"orderId"),type:"courier_updated",
  occurredAt:input.occurredAt,actorId:required(input.actorId,"actorId"),
  description:required(input.description,"description"),
  metadata:{courier:shipment.providerName,status:shipment.status,trackingId:shipment.trackingId,reason:input.reason||""}
 });
}

/**
 * Create a Finance transaction only after a real cash event is verified:
 * COD remittance received => income; courier fee actually paid => expense.
 * A delivery status update alone must never call this helper.
 */
export function buildCourierFinanceCommand(input) {
 const shipment=input.shipment;
 if(!shipment||shipment.businessId!==input.businessId||shipment.orderId!==input.orderId) {
  throw new Error("shipment and order must belong to the same business.");
 }
 if(!kinds.has(input.kind)) throw new TypeError("unsupported courier financial event.");
 const amount=money(input.amount);
 if(input.kind==="cod_remittance_received" && shipment.status!=="delivered") {
  throw new Error("COD remittance can only be recorded for a delivered shipment.");
 }
 const type=input.kind==="cod_remittance_received"?"income":"expense";
 const transactionId="courier-"+input.kind+"-"+required(input.eventId,"eventId");
 const transaction=normalizeFinancialTransaction({
  id:transactionId,businessId:input.businessId,type,amount,
  category:type==="income"?"Courier COD Remittance":"Courier Delivery Cost",
  date:input.date,paymentMethod:input.paymentMethod||"Cash",
  reference:input.reference||shipment.trackingId,
  note:input.note|| (type==="income"?"Verified COD remittance received":"Verified courier delivery fee paid"),
  source:{type:"courier_shipment",id:required(input.eventId,"eventId")},
  createdBy:input.actorId||""
 });
 return {
  operation:"record_verified_courier_cash_event",
  idempotencyKey:"courier-finance:"+input.businessId+":"+input.eventId,
  businessId:input.businessId,orderId:input.orderId,shipmentId:shipment.id,
  kind:input.kind,transaction,
  writePolicy:{
   mode:"server-only-atomic-create",
   createOnly:true,
   duplicateBehavior:"return-existing-result; do not create another financial transaction",
   verifyActualCashMovement:true,
   rejectStatusOnlyEvidence:true,
   failureBehavior:"commit neither finance transaction nor linked audit event"
  }
 };
}
