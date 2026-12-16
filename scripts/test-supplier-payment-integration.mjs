import test from "node:test";
import assert from "node:assert/strict";
import { buildSupplierPaymentBundle } from "../manager/modules/purchases/supplier-payment-integration.mjs";

const base={id:"pay-01",businessId:"biz-a",supplierId:"sup-01",billId:"bill-01",amount:450,method:"bkash",date:"2026-12-16T10:00:00.000Z",reference:"TX-001",createdBy:"user-01"};

test("builds one linked supplier payment and finance expense with matching values",()=>{
 const bundle=buildSupplierPaymentBundle(base);
 assert.equal(bundle.supplierPayment.id,"pay-01");
 assert.equal(bundle.financeTransaction.id,"supplier-payment-pay-01");
 assert.equal(bundle.financeTransaction.type,"expense");
 assert.equal(bundle.financeTransaction.amount,450);
 assert.deepEqual(bundle.financeTransaction.source,{type:"supplier_payment",id:"pay-01"});
 assert.equal(bundle.supplierPayment.businessId,bundle.financeTransaction.businessId);
 assert.equal(bundle.operation,"create_supplier_payment_atomically");
});
test("uses stable tenant-scoped idempotency key and create-only write policy",()=>{
 const a=buildSupplierPaymentBundle(base), b=buildSupplierPaymentBundle(base);
 assert.equal(a.idempotencyKey,b.idempotencyKey);
 assert.equal(a.writePolicy.createOnly,true);
 assert.match(a.writePolicy.duplicateKeyBehavior,/do not create another expense/);
 assert.match(a.writePolicy.failureBehavior,/neither record/);
});
test("requires a positive payment and a valid payment method",()=>{
 assert.throws(()=>buildSupplierPaymentBundle({...base,amount:0}),/greater than zero/);
 assert.throws(()=>buildSupplierPaymentBundle({...base,method:"unknown"}),/payment method/);
});
test("keeps the void/reversal operation linked and atomic",()=>{
 const b=buildSupplierPaymentBundle(base);
 assert.match(b.writePolicy.voidBehavior,/both linked records voided in one atomic operation/);
});
