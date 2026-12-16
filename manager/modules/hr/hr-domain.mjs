/**
 * Employee & HR domain helpers.
 * Pure design/test layer only: no Firebase, UI, payroll automation or live writes.
 * Keep employee data minimal; do not collect national IDs or bank credentials here.
 */
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const text=(v,k,max=160)=>{const s=String(v??"").trim();if(!s||s.length>max)throw new TypeError(k+" is required and must be at most "+max+" characters.");return s;};
const optional=(v,max=160)=>String(v??"").trim().slice(0,max);
const amount=(v,k,{positive=false}={})=>{const n=Number(v);if(!Number.isFinite(n)||(positive?n<=0:n<0))throw new TypeError(k+" must be a finite "+(positive?"positive":"non-negative")+" amount.");return round(n);};
const date=v=>{const d=new Date(v);if(!Number.isFinite(d.getTime()))throw new TypeError("date must be valid.");return d;};
const day=v=>{const s=text(v,"date",10);if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||new Date(s+"T00:00:00Z").toISOString().slice(0,10)!==s)throw new TypeError("date must use a valid YYYY-MM-DD value.");return s;};
const METHODS=new Set(["cash","bkash","nagad","rocket","bank_transfer","other"]);

export function normalizeEmployee(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("employee is required.");
 const employmentType=input.employmentType||"full_time";
 if(!["full_time","part_time","contract"].includes(employmentType))throw new TypeError("unsupported employment type.");
 const status=input.status||"active";if(!["active","inactive"].includes(status))throw new TypeError("unsupported employee status.");
 if(input.startDate)day(input.startDate);
 return {id:text(input.id,"id",128),businessId:text(input.businessId,"businessId",128),name:text(input.name,"name",120),
  phone:optional(input.phone,32),email:optional(input.email,160).toLowerCase(),jobTitle:text(input.jobTitle,"jobTitle",80),
  employmentType,status,monthlySalary:amount(input.monthlySalary??0,"monthlySalary"),startDate:input.startDate||null,
  notes:optional(input.notes,1000)};
}

export function normalizeAttendance(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("attendance is required.");
 const status=input.status;if(!["present","absent","half_day","leave","holiday"].includes(status))throw new TypeError("unsupported attendance status.");
 const checkIn=input.checkIn?date(input.checkIn).toISOString():null,checkOut=input.checkOut?date(input.checkOut).toISOString():null;
 if(checkIn&&checkOut&&new Date(checkOut)<new Date(checkIn))throw new RangeError("checkOut cannot be earlier than checkIn.");
 if((checkIn||checkOut)&&!["present","half_day"].includes(status))throw new TypeError("check-in/out is allowed only for present or half-day attendance.");
 return {id:text(input.id,"id",128),businessId:text(input.businessId,"businessId",128),employeeId:text(input.employeeId,"employeeId",128),
  date:day(input.date),status,checkIn,checkOut,note:optional(input.note,240)};
}

export function summarizeAttendance(records,{businessId,employeeId,from,to}={}){
 if(!Array.isArray(records))throw new TypeError("records must be an array.");
 const tenant=text(businessId,"businessId",128),employee=text(employeeId,"employeeId",128);
 const start=from?day(from):"0000-01-01",end=to?day(to):"9999-12-31";if(start>end)throw new RangeError("from must be before or equal to to.");
 const selected=records.filter(r=>r&&r.businessId===tenant&&r.employeeId===employee&&r.date>=start&&r.date<=end).map(normalizeAttendance);
 const seen=new Set();for(const r of selected){if(seen.has(r.date))throw new Error("duplicate attendance record for employee and date.");seen.add(r.date);}
 const counts={present:0,absent:0,half_day:0,leave:0,holiday:0};for(const r of selected)counts[r.status]++;
 return {businessId:tenant,employeeId:employee,from:start,to:end,recordedDays:selected.length,counts,paidEquivalentDays:counts.present+counts.half_day*0.5};
}

export function normalizeLeaveRequest(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("leave request is required.");
 const startDate=day(input.startDate),endDate=day(input.endDate);if(startDate>endDate)throw new RangeError("leave end date must not be before start date.");
 const type=input.type||"casual";if(!["casual","sick","annual","unpaid","other"].includes(type))throw new TypeError("unsupported leave type.");
 const status=input.status||"pending";if(!["pending","approved","rejected","cancelled"].includes(status))throw new TypeError("unsupported leave status.");
 return {id:text(input.id,"id",128),businessId:text(input.businessId,"businessId",128),employeeId:text(input.employeeId,"employeeId",128),
  type,startDate,endDate,days:Math.round((Date.parse(endDate+"T00:00:00Z")-Date.parse(startDate+"T00:00:00Z"))/86400000)+1,
  reason:optional(input.reason,500),status,decisionNote:optional(input.decisionNote,240)};
}
export function decideLeaveRequest(input,decision){
 const leave=normalizeLeaveRequest(input);
 if(leave.status!=="pending")throw new Error("only pending leave requests can be decided.");
 if(!["approved","rejected"].includes(decision.status))throw new TypeError("decision must be approved or rejected.");
 return {...leave,status:decision.status,decisionNote:optional(decision.note,240)};
}

export function normalizePayroll(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("payroll is required.");
 const period=text(input.period,"period",7);if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(period))throw new TypeError("period must use YYYY-MM.");
 const baseSalary=amount(input.baseSalary,"baseSalary"),allowances=amount(input.allowances??0,"allowances"),deductions=amount(input.deductions??0,"deductions");
 const gross=round(baseSalary+allowances),net=round(gross-deductions);if(net<0)throw new RangeError("payroll net amount cannot be negative.");
 const status=input.status||"draft";if(!["draft","approved","voided"].includes(status))throw new TypeError("unsupported payroll status.");
 return {id:text(input.id,"id",128),businessId:text(input.businessId,"businessId",128),employeeId:text(input.employeeId,"employeeId",128),
  period,baseSalary,allowances,deductions,gross,net,status,approvedAt:input.approvedAt?date(input.approvedAt).toISOString():null};
}
export function normalizePayrollPayment(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("payroll payment is required.");
 const method=text(input.method,"method",40);if(!METHODS.has(method))throw new TypeError("unsupported payment method.");
 return {id:text(input.id,"id",128),businessId:text(input.businessId,"businessId",128),employeeId:text(input.employeeId,"employeeId",128),
  payrollId:text(input.payrollId,"payrollId",128),amount:amount(input.amount,"amount",{positive:true}),method,
  date:date(input.date).toISOString(),reference:optional(input.reference,100),verified:input.verified===true,voided:input.voided===true};
}
export function summarizeEmployeePayroll({payrolls,payments,businessId,employeeId}){
 if(!Array.isArray(payrolls)||!Array.isArray(payments))throw new TypeError("payrolls and payments must be arrays.");
 const tenant=text(businessId,"businessId",128),employee=text(employeeId,"employeeId",128);
 const active=payrolls.filter(p=>p&&p.businessId===tenant&&p.employeeId===employee&&p.status!=="voided").map(normalizePayroll);
 const ids=new Set();for(const p of active){if(ids.has(p.id))throw new Error("duplicate payroll record.");ids.add(p.id);}
 const selectedPayments=payments.filter(p=>p&&p.businessId===tenant&&p.employeeId===employee&&p.voided!==true).map(normalizePayrollPayment);
 const payrollById=new Map(active.map(p=>[p.id,p]));
 let approvedPayable=0,paid=0;for(const p of active)if(p.status==="approved")approvedPayable+=p.net;
 for(const payment of selectedPayments){const p=payrollById.get(payment.payrollId);if(!p||p.status!=="approved")throw new Error("payment must reference an approved payroll in the same business.");if(!payment.verified)throw new Error("unverified payroll payment cannot affect the account.");paid+=payment.amount;}
 approvedPayable=round(approvedPayable);paid=round(paid);
 return {businessId:tenant,employeeId:employee,approvedPayrollCount:active.filter(p=>p.status==="approved").length,approvedPayable,paid,amountDue:round(Math.max(0,approvedPayable-paid)),employeeCredit:round(Math.max(0,paid-approvedPayable))};
}
