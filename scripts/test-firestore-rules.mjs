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
  updateDoc,
  query,
  where
} from "firebase/firestore";

const projectId = "demo-smart-business-manager-rules";
const rules = await readFile(new URL("../firestore.rules", import.meta.url), "utf8");
const testEnv = await initializeTestEnvironment({ projectId, firestore: { rules } });

const adminUid = "admin-user";
const staffUid = "staff-user";
const customerUid = "customer-user";
const otherUid = "other-user";

try {
  await testEnv.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await setDoc(doc(db, "teamMembers", adminUid), { role: "admin" });
    await setDoc(doc(db, "teamMembers", staffUid), { role: "staff" });
    await setDoc(doc(db, "publicProducts", "published"), { published: true, name: "Public jacket" });
    await setDoc(doc(db, "publicProducts", "hidden"), { published: false, name: "Hidden jacket" });
    await setDoc(doc(db, "internalProducts", "published"), { cost: 500 });
    await setDoc(doc(db, "adminNotifications", adminUid, "items", "notice-1"), {
      read: false, title: "New order", createdAt: new Date()
    });
    await setDoc(doc(db, "users", adminUid, "orders", "existing"), { id: "existing", price: 1200 });
    await setDoc(doc(db, "users", otherUid, "orders", "private"), { id: "private" });
    await setDoc(doc(db, "storeOrders", "web_order"), { status: "Pending" });
    await setDoc(doc(db, "businessData", adminUid, "customerProfiles", "legacy-1"), {
      key: "01700000000", name: "Legacy private customer", phone: "01700000000"
    });
    await setDoc(doc(db, "businessData", adminUid, "backups", "backup-1"), {
      createdAt: new Date(), label: "Admin backup"
    });
    await setDoc(doc(db, "businessData", staffUid, "backups", "staff-backup"), {
      createdAt: new Date(), label: "Staff backup"
    });
    await setDoc(doc(db, "customerProfiles", adminUid, "items", "profile-1"), {
      key: "01700000000", name: "Private customer", phone: "01700000000"
    });
  });

  const admin = testEnv.authenticatedContext(adminUid).firestore();
  const staff = testEnv.authenticatedContext(staffUid).firestore();
  const customer = testEnv.authenticatedContext(customerUid).firestore();
  const anonymous = testEnv.unauthenticatedContext().firestore();

  // Admin membership and Manager cloud order sync.
  await assertSucceeds(getDoc(doc(admin, "teamMembers", adminUid)));
  await assertFails(getDocs(collection(admin, "teamMembers")));
  await assertFails(setDoc(doc(admin, "teamMembers", customerUid), { role: "admin" }));
  await assertFails(updateDoc(doc(admin, "teamMembers", staffUid), { role: "admin" }));
  await assertFails(deleteDoc(doc(admin, "teamMembers", staffUid)));
  await assertSucceeds(getDoc(doc(admin, "users", adminUid, "orders", "existing")));
  await assertSucceeds(setDoc(doc(admin, "users", adminUid, "orders", "new"), { id: "new" }));
  await assertSucceeds(updateDoc(doc(admin, "users", adminUid, "orders", "existing"), { price: 1300 }));
  await assertSucceeds(deleteDoc(doc(admin, "users", adminUid, "orders", "existing")));
  await assertFails(getDoc(doc(admin, "users", otherUid, "orders", "private")));

  // Legacy customer profiles and backups are private to the owning Admin.
  await assertSucceeds(getDoc(doc(admin, "businessData", adminUid, "customerProfiles", "legacy-1")));
  await assertFails(getDoc(doc(admin, "businessData", staffUid, "customerProfiles", "legacy-1")));
  await assertFails(getDoc(doc(staff, "businessData", adminUid, "customerProfiles", "legacy-1")));
  await assertFails(setDoc(doc(staff, "businessData", staffUid, "customerProfiles", "forged"), { name: "forged" }));
  await assertSucceeds(getDoc(doc(admin, "businessData", adminUid, "backups", "backup-1")));
  await assertSucceeds(setDoc(doc(admin, "businessData", adminUid, "backups", "backup-2"), { label: "New backup" }));
  await assertFails(getDoc(doc(staff, "businessData", adminUid, "backups", "backup-1")));
  await assertFails(getDoc(doc(admin, "businessData", staffUid, "backups", "staff-backup")));
  await assertFails(getDoc(doc(customer, "businessData", adminUid, "customerProfiles", "legacy-1")));
  await assertFails(getDoc(doc(anonymous, "businessData", adminUid, "customerProfiles", "legacy-1")));
  await assertFails(getDoc(doc(staff, "businessData", "unscoped")));
  await assertSucceeds(getDoc(doc(admin, "customerProfiles", adminUid, "items", "profile-1")));
  await assertSucceeds(setDoc(doc(admin, "customerProfiles", adminUid, "items", "profile-2"), { name: "New profile" }));
  await assertFails(getDoc(doc(admin, "customerProfiles", otherUid, "items", "profile-1")));
  await assertFails(getDoc(doc(staff, "customerProfiles", adminUid, "items", "profile-1")));
  await assertFails(setDoc(doc(staff, "customerProfiles", staffUid, "items", "forged"), { name: "forged" }));
  await assertFails(getDoc(doc(customer, "customerProfiles", adminUid, "items", "profile-1")));
  await assertFails(getDoc(doc(anonymous, "customerProfiles", adminUid, "items", "profile-1")));

  // Admin notifications: own read access and read-flag-only updates.
  await assertSucceeds(getDocs(collection(admin, "adminNotifications", adminUid, "items")));
  await assertSucceeds(updateDoc(doc(admin, "adminNotifications", adminUid, "items", "notice-1"), { read: true }));
  await assertFails(updateDoc(doc(admin, "adminNotifications", adminUid, "items", "notice-1"), { read: false }));
  await assertFails(updateDoc(doc(admin, "adminNotifications", adminUid, "items", "notice-1"), { title: "Tampered" }));
  await assertFails(setDoc(doc(admin, "adminNotifications", adminUid, "items", "forged"), { read: false }));
  await assertFails(getDocs(collection(admin, "adminNotifications", otherUid, "items")));

  // API rate-limit counters are never exposed to browser clients.
  await assertFails(getDoc(doc(admin, "apiRateLimits", "ip-hash")));
  await assertFails(setDoc(doc(admin, "apiRateLimits", "ip-hash"), { count: 1 }));
  await assertFails(getDoc(doc(anonymous, "apiRateLimits", "ip-hash")));

  // Product permissions.
  await assertSucceeds(getDoc(doc(admin, "publicProducts", "hidden")));
  await assertSucceeds(getDoc(doc(admin, "internalProducts", "published")));
  await assertSucceeds(setDoc(doc(admin, "publicProducts", "new"), { published: true }));
  await assertSucceeds(getDocs(collection(admin, "publicProducts")));
  await assertSucceeds(getDocs(query(collection(customer, "publicProducts"), where("published", "==", true))));
  await assertSucceeds(getDocs(query(collection(anonymous, "publicProducts"), where("published", "==", true))));
  await assertFails(getDocs(collection(customer, "publicProducts")));
  await assertFails(getDocs(collection(anonymous, "publicProducts")));
  await assertSucceeds(setDoc(doc(admin, "internalProducts", "new"), { cost: 400 }));
  await assertSucceeds(getDoc(doc(admin, "storeProducts", "legacy-public")));

  // Staff cannot access owner-only legacy data, backups, or Admin financial/order data.
  await assertFails(getDoc(doc(staff, "users", staffUid, "orders", "private")));
  await assertSucceeds(getDoc(doc(staff, "publicProducts", "published")));
  await assertFails(getDocs(collection(staff, "publicProducts")));
  await assertFails(getDoc(doc(staff, "internalProducts", "published")));
  await assertFails(setDoc(doc(staff, "publicProducts", "staff-product"), { published: true }));
  await assertFails(getDoc(doc(staff, "adminNotifications", staffUid, "items", "notice-1")));

  // Ordinary customer and anonymous visitors.
  await assertFails(getDoc(doc(customer, "users", customerUid, "orders", "private")));
  await assertFails(setDoc(doc(customer, "users", customerUid, "orders", "forged"), { id: "forged" }));
  await assertFails(getDoc(doc(customer, "businessData", "sample")));
  await assertSucceeds(getDoc(doc(customer, "publicProducts", "published")));
  await assertFails(getDoc(doc(customer, "publicProducts", "hidden")));
  await assertFails(getDoc(doc(customer, "internalProducts", "published")));
  await assertSucceeds(getDoc(doc(customer, "storeProducts", "legacy-public")));
  await assertFails(getDoc(doc(customer, "storeOrders", "web_order")));
  await assertSucceeds(getDoc(doc(anonymous, "publicProducts", "published")));
  await assertSucceeds(getDoc(doc(anonymous, "storeProducts", "legacy-public")));
  await assertFails(getDoc(doc(anonymous, "storeOrders", "web_order")));

  console.log("Firestore Rules tests passed: role escalation protection, Admin/Staff access, published catalog queries, private customer profiles, notifications, products and order isolation.");
} finally {
  await testEnv.cleanup();
}
