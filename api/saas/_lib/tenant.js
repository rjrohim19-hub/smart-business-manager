const admin = require("firebase-admin");

function getDb() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) throw new Error("FIREBASE_SERVICE_ACCOUNT is not configured");
  if (!admin.apps.length) {
    admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  }
  return admin.firestore();
}

async function requireTenant(req, allowedRoles) {
  const header = String(req.headers.authorization || "");
  if (!header.startsWith("Bearer ")) {
    const error = new Error("unauthenticated"); error.statusCode = 401; throw error;
  }
  const decoded = await admin.auth().verifyIdToken(header.slice(7));
  const businessId = String(req.query.businessId || "").trim();
  if (!businessId || !/^[A-Za-z0-9_-]{5,128}$/.test(businessId)) {
    const error = new Error("invalid_business_id"); error.statusCode = 400; throw error;
  }
  const db = getDb();
  const businessRef = db.collection("businesses").doc(businessId);
  const memberRef = businessRef.collection("members").doc(decoded.uid);
  const [businessSnap, memberSnap] = await Promise.all([businessRef.get(), memberRef.get()]);
  if (!businessSnap.exists || businessSnap.data().status !== "active") {
    const error = new Error("business_not_found"); error.statusCode = 404; throw error;
  }
  if (!memberSnap.exists || memberSnap.data().status !== "active") {
    const error = new Error("forbidden"); error.statusCode = 403; throw error;
  }
  const role = memberSnap.data().role;
  if (allowedRoles && !allowedRoles.includes(role)) {
    const error = new Error("forbidden"); error.statusCode = 403; throw error;
  }
  return { db, uid: decoded.uid, businessId, role, businessRef };
}

function readBody(req) {
  if (req.body && typeof req.body === "object" && !Array.isArray(req.body)) return req.body;
  if (typeof req.body === "string") { try { const value = JSON.parse(req.body); return value && typeof value === "object" && !Array.isArray(value) ? value : null; } catch (_) { return null; } }
  return null;
}

function fail(res, error) {
  const status = error.statusCode || (String(error.code || "").startsWith("auth/") ? 401 : 503);
  if (status >= 500) console.error("SaaS tenant API failed:", error);
  return res.status(status).json({ error: status >= 500 ? "service_unavailable" : error.message });
}

module.exports = { getDb, requireTenant, readBody, fail, admin };