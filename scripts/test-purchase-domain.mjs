import test from "node:test";
import assert from "node:assert/strict";
import { normalizeSupplier, normalizePurchaseBill, summarizeSupplierAccount, validateSupplierPayment } from "../manager/modules/purchases/purchase-domain.mjs";

test("normalizes a supplier with tenant scope",()=>{
 const s=normalizeSupplier({id:"s1",businessId:"b1",name:" Fabric House ",phone:"01700000000",email:"BUY@EXAMPLE.COM"});
 assert.equal(s.name,"Fabric House"); assert.equal(s.email,"buy@example.com"); assert.equal(s.businessId,"b1");
});
test("calculates purchase bill totals without creating stock quantities",()=>{
 const b=normalizePurchaseBill({id:"p1",businessId:"b1",supplierId:"s1",billNumber:"INV-1",billDate:"2026-12-01",lines:[{description:"Fabric",quantity:5,unitCost:100},{description:"Buttons",quantity:10,unitCost:2}],adjustment:20});
 assert.equal(b.subtotal,520); assert.equal(b.total,540); assert.equal(b.lines.length,2);
 assert.equal("stockAdded" in b,false);
});
test("derives supplier payable from bills less recorded payments and filters tenants",()=>{
 const r=summarizeSupplierAccount({
  businessId:"b1",supplierId:"s1",
  bills:[{businessId:"b1",supplierId:"s1",total:1000},{businessId:"b2",supplierId:"s1",total:9000}],
  payments:[{businessId:"b1",supplierId:"s1",amount:400},{businessId:"b2",supplierId:"s1",amount:8000}]
 });
 assert.equal(r.billTotal,1000); assert.equal(r.paymentTotal,400); assert.equal(r.amountPayable,600);
});
test("shows supplier credit when payments exceed active bills and ignores voided rows",()=>{
 const r=summarizeSupplierAccount({businessId:"b1",supplierId:"s1",bills:[{businessId:"b1",supplierId:"s1",total:100,status:"voided"}],payments:[{businessId:"b1",supplierId:"s1",amount:150}]});
 assert.equal(r.amountPayable,0); assert.equal(r.supplierCredit,150); assert.equal(r.billCount,0);
});
test("validates payment method and required tenant identifiers",()=>{
 assert.throws(()=>validateSupplierPayment({id:"x",businessId:"b1",supplierId:"s1",amount:10,method:"cheque",date:"2026-12-01"}),/payment method/);
 assert.throws(()=>summarizeSupplierAccount({bills:[],payments:[],supplierId:"s1"}),/businessId/);
});
