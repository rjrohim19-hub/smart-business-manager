/**
 * Pure command builder for a future server-side atomic supplier payment write.
 * The caller must persist both records in one Firestore transaction/batch after
 * verifying auth, membership, supplier and bill ownership. This module does not
 * write to Firebase and must never be called as a client-side security boundary.
 */
import { validateSupplierPayment } from "./purchase-domain.mjs";
import { normalizeFinancialTransaction } from "../finance/finance-domain.mjs";

export function buildSupplierPaymentBundle(input) {
  const payment = validateSupplierPayment(input);
  if (payment.amount <= 0) throw new TypeError("supplier payment amount must be greater than zero.");
  if (input.businessId !== payment.businessId || input.supplierId !== payment.supplierId) {
    throw new TypeError("supplier payment tenant and supplier identifiers must match.");
  }
  const transactionId = "supplier-payment-" + payment.id;
  const financeTransaction = normalizeFinancialTransaction({
    id: transactionId,
    businessId: payment.businessId,
    type: "expense",
    amount: payment.amount,
    category: "Supplier Payment",
    date: payment.date,
    paymentMethod: payment.method,
    reference: payment.reference,
    note: input.note || "Supplier payment",
    source: { type: "supplier_payment", id: payment.id },
    createdBy: input.createdBy || ""
  });
  return {
    operation: "create_supplier_payment_atomically",
    idempotencyKey: "supplier-payment:" + payment.businessId + ":" + payment.id,
    supplierPayment: payment,
    financeTransaction,
    writePolicy: {
      mode: "server-only-atomic",
      createOnly: true,
      sameBusinessIdRequired: true,
      duplicateKeyBehavior: "return-existing-result; do not create another expense",
      failureBehavior: "commit neither record",
      voidBehavior: "append audited reversal and mark both linked records voided in one atomic operation"
    }
  };
}
