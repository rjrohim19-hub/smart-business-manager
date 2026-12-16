/**
 * Supplier and purchase-bill domain helpers.
 * No stock/inventory tracking, Firebase, UI or live accounting integration.
 */
const round = n => Math.round((n + Number.EPSILON) * 100) / 100;
function requiredText(value, field, max=160) {
  const text = String(value ?? "").trim();
  if (!text || text.length > max) throw new TypeError(field + " is required and must be at most " + max + " characters.");
  return text;
}
function money(value, field) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) throw new TypeError(field + " must be a finite non-negative amount.");
  return round(n);
}
function validDate(value, field) {
  const n = new Date(value).getTime();
  if (!Number.isFinite(n)) throw new TypeError(field + " must be a valid date.");
  return n;
}
export function normalizeSupplier(input) {
  if (!input || typeof input !== "object") throw new TypeError("supplier is required.");
  const businessId = requiredText(input.businessId, "businessId", 128);
  const name = requiredText(input.name, "name", 120);
  const phone = String(input.phone ?? "").trim();
  if (phone.length > 32) throw new TypeError("phone is too long.");
  const email = String(input.email ?? "").trim().toLowerCase();
  if (email.length > 160) throw new TypeError("email is too long.");
  const address = String(input.address ?? "").trim();
  if (address.length > 500) throw new TypeError("address is too long.");
  return {
    id: requiredText(input.id, "id", 128),
    businessId, name, phone, email, address,
    notes: String(input.notes ?? "").trim().slice(0, 1200),
    status: input.status === "inactive" ? "inactive" : "active"
  };
}
export function normalizePurchaseBill(input) {
  if (!input || typeof input !== "object") throw new TypeError("purchase bill is required.");
  const businessId = requiredText(input.businessId, "businessId", 128);
  const supplierId = requiredText(input.supplierId, "supplierId", 128);
  const billNumber = requiredText(input.billNumber, "billNumber", 80);
  const billDate = input.billDate;
  validDate(billDate, "billDate");
  const dueDate = input.dueDate ?? null;
  if (dueDate !== null) validDate(dueDate, "dueDate");
  const lines = Array.isArray(input.lines) ? input.lines : [];
  if (!lines.length || lines.length > 100) throw new TypeError("purchase bill must contain 1 to 100 lines.");
  const normalizedLines = lines.map((line, index) => ({
    description: requiredText(line?.description, "line " + (index+1) + " description", 180),
    quantity: (() => {
      const n=Number(line?.quantity);
      if (!Number.isFinite(n) || n <= 0) throw new TypeError("line quantity must be greater than zero.");
      return n;
    })(),
    unitCost: money(line?.unitCost, "line unitCost")
  }));
  const subtotal = round(normalizedLines.reduce((sum,line)=>sum+line.quantity*line.unitCost,0));
  const adjustment = Number(input.adjustment ?? 0);
  if (!Number.isFinite(adjustment)) throw new TypeError("adjustment must be finite.");
  const total = round(subtotal + adjustment);
  if (total < 0) throw new RangeError("purchase total cannot be negative.");
  return {
    id: requiredText(input.id, "id", 128), businessId, supplierId, billNumber,
    billDate, dueDate, lines: normalizedLines, subtotal,
    adjustment: round(adjustment), total,
    status: input.status === "voided" ? "voided" : "active"
  };
}
/**
 * Supplier balance is derived from purchase bills less recorded supplier payments.
 * Positive balance means the business owes the supplier.
 */
export function summarizeSupplierAccount({ bills, payments, businessId, supplierId }) {
  if (!Array.isArray(bills) || !Array.isArray(payments)) throw new TypeError("bills and payments must be arrays.");
  const tenant=requiredText(businessId,"businessId",128);
  const supplier=requiredText(supplierId,"supplierId",128);
  const selectedBills=bills.filter(b=>b && b.businessId===tenant && b.supplierId===supplier && b.status!=="voided");
  const selectedPayments=payments.filter(p=>p && p.businessId===tenant && p.supplierId===supplier && p.voided!==true);
  const billTotal=round(selectedBills.reduce((s,b)=>s+money(b.total,"bill total"),0));
  const paymentTotal=round(selectedPayments.reduce((s,p)=>s+money(p.amount,"payment amount"),0));
  if(paymentTotal>billTotal) {
    return {businessId:tenant,supplierId:supplier,billCount:selectedBills.length,billTotal,paymentTotal,amountPayable:0,supplierCredit:round(paymentTotal-billTotal)};
  }
  return {businessId:tenant,supplierId:supplier,billCount:selectedBills.length,billTotal,paymentTotal,amountPayable:round(billTotal-paymentTotal),supplierCredit:0};
}
export function validateSupplierPayment(input) {
  if (!input || typeof input !== "object") throw new TypeError("payment is required.");
  const method=requiredText(input.method,"method",40);
  if (!["cash","bkash","nagad","rocket","bank_transfer","other"].includes(method)) throw new TypeError("unsupported payment method.");
  validDate(input.date,"date");
  return {
    id:requiredText(input.id,"id",128),
    businessId:requiredText(input.businessId,"businessId",128),
    supplierId:requiredText(input.supplierId,"supplierId",128),
    billId:input.billId ? requiredText(input.billId,"billId",128) : null,
    amount:money(input.amount,"amount"),
    method, date:input.date,
    reference:String(input.reference??"").trim().slice(0,100)
  };
}
