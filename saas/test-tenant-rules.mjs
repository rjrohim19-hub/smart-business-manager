
async function check(label, operation) {
  try {
    await operation();
    console.log(`PASS ${label}`);
  } catch (error) {
    console.error(`FAIL ${label}: ${error?.code || error?.message || error}`);
    throw error;
  }
}

import { readFile } from "node:fs/promises";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails
} from "@firebase/rules-unit-testing";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc
} from "firebase/firestore";

const projectId = "demo-smart-business-manager-saas-rules";
const rules = await readFile(new URL("./firestore.rules", import.meta.url), "utf8");
const testEnv = await initializeTestEnvironment({ projectId, firestore: { rules } });

const ownerUid = "owner-a";
const managerUid = "manager-a";
const staffUid = "staff-a";
const inactiveUid = "inactive-a";
const outsiderUid = "outsider-b";
const businessA = "business-a";
const businessB = "business-b";

try {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "businesses", businessA), { name: "Business A", status: "active" });
    await setDoc(doc(db, "businesses", businessB), { name: "Business B", status: "active" });
    await setDoc(doc(db, "businesses", "suspended-business"), { name: "Suspended", status: "suspended" });

    const members = [
      [businessA, ownerUid, "owner", "active"],
      [businessA, managerUid, "manager", "active"],
      [businessA, staffUid, "staff", "active"],
      [businessA, inactiveUid, "admin", "disabled"],
      [businessB, outsiderUid, "owner", "active"]
    ];
    for (const [businessId, uid, role, status] of members) {
      await setDoc(doc(db, "businesses", businessId, "members", uid), { uid, role, status });
    }

    await setDoc(doc(db, "businesses", businessA, "orders", "order-a1"), { total: 1500 });
    await setDoc(doc(db, "businesses", businessB, "orders", "order-b1"), { total: 900 });
    await setDoc(doc(db, "businesses", businessA, "customers", "customer-a1"), { name: "Customer A" });
    await setDoc(doc(db, "businesses", businessB, "customers", "customer-b1"), { name: "Customer B" });
    await setDoc(doc(db, "businesses", businessA, "expenses", "expense-a1"), { amount: 300 });
    await setDoc(doc(db, "businesses", businessA, "paymentLedger", "payment-a1"), { orderId: "order-a1", amount: 250 });
    await setDoc(doc(db, "businesses", businessA, "orders", "order-a1", "payments", "payment-a1"), { amount: 250 });
    await setDoc(doc(db, "businesses", businessA, "expenses", "expense-a1"), { amount: 300 });
    await setDoc(doc(db, "businesses", businessA, "auditLogs", "event-a1"), { action: "seed" });
    await setDoc(doc(db, "businesses", "suspended-business", "orders", "suspended-order"), { total: 10 });
  });

  const owner = testEnv.authenticatedContext(ownerUid).firestore();
  const manager = testEnv.authenticatedContext(managerUid).firestore();
  const staff = testEnv.authenticatedContext(staffUid).firestore();
  const inactive = testEnv.authenticatedContext(inactiveUid).firestore();
  const outsider = testEnv.authenticatedContext(outsiderUid).firestore();
  const anonymous = testEnv.unauthenticatedContext().firestore();

  // Active tenant membership grants access only inside that business.
  await check("assertion 1", () => assertSucceeds(getDoc(doc(owner, "businesses", businessA))));
  await check("assertion 2", () => assertSucceeds(getDoc(doc(owner, "businesses", businessA, "orders", "order-a1"))));
  await check("assertion 3", () => assertSucceeds(getDoc(doc(owner, "businesses", businessA, "paymentLedger", "payment-a1"))));
  await check("assertion 4", () => assertFails(setDoc(doc(owner, "businesses", businessA, "paymentLedger", "forged"), { amount: 999 })));
  await check("assertion 5", () => assertSucceeds(getDoc(doc(manager, "businesses", businessA, "paymentLedger", "payment-a1"))));
  await check("assertion 6", () => assertFails(getDoc(doc(staff, "businesses", businessA, "paymentLedger", "payment-a1"))));
  await check("assertion 7", () => assertFails(getDoc(doc(staff, "businesses", businessA, "orders", "order-a1", "payments", "payment-a1"))));
  await check("assertion 8", () => assertFails(getDoc(doc(manager, "businesses", businessA, "expenses", "expense-a1"))));
  await check("assertion 6", () => assertFails(getDoc(doc(owner, "businesses", businessB))));
  await check("assertion 4", () => assertFails(getDoc(doc(owner, "businesses", businessB, "orders", "order-b1"))));
  await check("assertion 5", () => assertFails(getDoc(doc(outsider, "businesses", businessA, "orders", "order-a1"))));
  await check("assertion 6", () => assertSucceeds(getDoc(doc(outsider, "businesses", businessB, "orders", "order-b1"))));

  // All client-side mutations are denied; authenticated tenant APIs perform writes.
  // This prevents clients from bypassing server validation and payment ledger invariants.
  await check("assertion 7", () => assertFails(setDoc(doc(manager, "businesses", businessA, "orders", "order-a2"), { total: 2000 })));
  await check("assertion 8", () => assertFails(updateDoc(doc(manager, "businesses", businessA, "customers", "customer-a1"), { name: "Updated" })));
  await check("assertion 9", () => assertFails(setDoc(doc(manager, "businesses", businessA, "expenses", "expense-a2"), { amount: 100 })));
  await check("assertion 10", () => assertFails(getDocs(collection(manager, "businesses", businessA, "members"))));
  await check("assertion 11", () => assertFails(setDoc(doc(manager, "businesses", businessA, "members", "new-user"), { role: "admin", status: "active" })));

  // Staff is read-only in this initial conservative rules baseline.
  await check("assertion 12", () => assertSucceeds(getDoc(doc(staff, "businesses", businessA, "orders", "order-a1"))));
  await check("assertion 13", () => assertFails(setDoc(doc(staff, "businesses", businessA, "orders", "staff-order"), { total: 1 })));
  await check("assertion 14", () => assertFails(updateDoc(doc(staff, "businesses", businessA, "customers", "customer-a1"), { name: "Tampered" })));

  // Owner/admin can read membership and audit data; mutations still go through APIs.
  await check("assertion 15", () => assertFails(setDoc(doc(owner, "businesses", businessA, "expenses", "expense-a3"), { amount: 100 })));
  await check("assertion 16", () => assertSucceeds(getDocs(collection(owner, "businesses", businessA, "members"))));
  await check("assertion 17", () => assertFails(updateDoc(doc(owner, "businesses", businessA, "members", managerUid), { role: "owner" })));
  await check("assertion 18", () => assertFails(deleteDoc(doc(owner, "businesses", businessA, "members", managerUid))));
  await check("assertion 19", () => assertSucceeds(getDoc(doc(owner, "businesses", businessA, "auditLogs", "event-a1"))));
  await check("assertion 20", () => assertFails(setDoc(doc(owner, "businesses", businessA, "auditLogs", "forged"), { action: "forged" })));

  // Disabled memberships and suspended tenants are denied.
  await check("assertion 21", () => assertFails(getDoc(doc(inactive, "businesses", businessA))));
  await check("assertion 22", () => assertFails(getDoc(doc(inactive, "businesses", businessA, "orders", "order-a1"))));
  await check("assertion 23", () => assertFails(getDoc(doc(owner, "businesses", "suspended-business", "orders", "suspended-order"))));

  // Anonymous users cannot read tenant data; no legacy or unlisted collection is exposed.
  await check("assertion 24", () => assertFails(getDoc(doc(anonymous, "businesses", businessA))));
  await check("assertion 25", () => assertFails(getDoc(doc(anonymous, "businesses", businessA, "orders", "order-a1"))));
  await check("assertion 26", () => assertFails(getDoc(doc(owner, "users", ownerUid))));
  await check("assertion 27", () => assertFails(getDoc(doc(owner, "businesses", businessA, "financialTransactions", "private"))));

  console.log("SaaS tenant rules tests passed: cross-tenant isolation, membership status, role boundaries, suspended tenants and default-deny paths.");
} finally {
  await testEnv.cleanup();
}
