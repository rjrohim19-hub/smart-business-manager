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
const rules = await readFile(new URL("../firestore.rules", import.meta.url), "utf8");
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
  await assertSucceeds(getDoc(doc(owner, "businesses", businessA)));
  await assertSucceeds(getDoc(doc(owner, "businesses", businessA, "orders", "order-a1")));
  await assertFails(getDoc(doc(owner, "businesses", businessB)));
  await assertFails(getDoc(doc(owner, "businesses", businessB, "orders", "order-b1")));
  await assertFails(getDoc(doc(outsider, "businesses", businessA, "orders", "order-a1")));
  await assertSucceeds(getDoc(doc(outsider, "businesses", businessB, "orders", "order-b1")));

  // All client-side mutations are denied; authenticated tenant APIs perform writes.
  // This prevents clients from bypassing server validation and payment ledger invariants.
  await assertFails(setDoc(doc(manager, "businesses", businessA, "orders", "order-a2"), { total: 2000 }));
  await assertFails(updateDoc(doc(manager, "businesses", businessA, "customers", "customer-a1"), { name: "Updated" }));
  await assertFails(setDoc(doc(manager, "businesses", businessA, "expenses", "expense-a2"), { amount: 100 }));
  await assertFails(getDocs(collection(manager, "businesses", businessA, "members")));
  await assertFails(setDoc(doc(manager, "businesses", businessA, "members", "new-user"), { role: "admin", status: "active" }));

  // Staff is read-only in this initial conservative rules baseline.
  await assertSucceeds(getDoc(doc(staff, "businesses", businessA, "orders", "order-a1")));
  await assertFails(setDoc(doc(staff, "businesses", businessA, "orders", "staff-order"), { total: 1 }));
  await assertFails(updateDoc(doc(staff, "businesses", businessA, "customers", "customer-a1"), { name: "Tampered" }));

  // Owner/admin can read membership and audit data; mutations still go through APIs.
  await assertFails(setDoc(doc(owner, "businesses", businessA, "expenses", "expense-a3"), { amount: 100 }));
  await assertSucceeds(getDocs(collection(owner, "businesses", businessA, "members")));
  await assertFails(updateDoc(doc(owner, "businesses", businessA, "members", managerUid), { role: "owner" }));
  await assertFails(deleteDoc(doc(owner, "businesses", businessA, "members", managerUid)));
  await assertSucceeds(getDoc(doc(owner, "businesses", businessA, "auditLogs", "event-a1")));
  await assertFails(setDoc(doc(owner, "businesses", businessA, "auditLogs", "forged"), { action: "forged" }));

  // Disabled memberships and suspended tenants are denied.
  await assertFails(getDoc(doc(inactive, "businesses", businessA)));
  await assertFails(getDoc(doc(inactive, "businesses", businessA, "orders", "order-a1")));
  await assertFails(getDoc(doc(owner, "businesses", "suspended-business", "orders", "suspended-order")));

  // Anonymous users cannot read tenant data; no legacy or unlisted collection is exposed.
  await assertFails(getDoc(doc(anonymous, "businesses", businessA)));
  await assertFails(getDoc(doc(anonymous, "businesses", businessA, "orders", "order-a1")));
  await assertFails(getDoc(doc(owner, "users", ownerUid)));
  await assertFails(getDoc(doc(owner, "businesses", businessA, "financialTransactions", "private")));

  console.log("SaaS tenant rules tests passed: cross-tenant isolation, membership status, role boundaries, suspended tenants and default-deny paths.");
} finally {
  await testEnv.cleanup();
}
