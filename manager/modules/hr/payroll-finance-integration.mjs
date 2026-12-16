/**
 * HR payroll -> Finance contract.
 * Finance expense is recorded only for verified actual salary payments, never
 * when a payroll draft or approved payable is created.
 */
import { normalizeFinancialTransaction } from "../finance/finance-domain.mjs";
import { normalizePayroll, normalizePayrollPayment } from "./hr-domain.mjs";
export function buildPayrollFinanceCommand({payroll,payment,actorId}){
 const p=normalizePayroll(payroll),pay=normalizePayrollPayment(payment);
 if(p.status!=="approved")throw new Error("payroll must be approved before payment.");
 if(p.businessId!==pay.businessId||p.employeeId!==pay.employeeId||p.id!==pay.payrollId)throw new Error("payroll and payment must reference the same business and employee.");
 if(!pay.verified)throw new Error("actual salary payment must be verified before Finance recording.");
 const transaction=normalizeFinancialTransaction({
  id:"payroll-payment-"+pay.id,businessId:p.businessId,type:"expense",amount:pay.amount,
  category:"Employee Salary",date:pay.date,paymentMethod:pay.method,reference:pay.reference,
  note:"Verified salary payment for "+p.period,source:{type:"payroll_payment",id:pay.id},createdBy:actorId||""
 });
 return {operation:"record_verified_payroll_payment",businessId:p.businessId,employeeId:p.employeeId,payrollId:p.id,paymentId:pay.id,
  idempotencyKey:"payroll-payment:"+p.businessId+":"+pay.id,transaction,
  writePolicy:{mode:"server-only-atomic-create",createOnly:true,duplicateBehavior:"return-existing-result; no duplicate salary expense",
   verifyActualCashMovement:true,clientWrites:false}};
}
