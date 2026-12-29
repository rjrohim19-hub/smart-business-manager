const admin = require("firebase-admin");

function getDb() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    throw new Error("FIREBASE_SERVICE_ACCOUNT is not configured");
  }
  if (!admin.apps.length) {
    admin.initializeApp({
      credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))
    });
  }
  return admin.firestore();
}

function parseBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch { return null; }
  }
  return null;
}

function normalizeSlug(value) {
  return String(value || "")
    .normalize("NFKD")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

module.exports = async function createBusiness(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  const authorization = String(req.headers.authorization || "");
  if (!authorization.startsWith("Bearer ")) {
    return res.status(401).json({ error: "unauthenticated" });
  }

  const body = parseBody(req);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "invalid_json_body" });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const businessType = typeof body.businessType === "string" ? body.businessType.trim() : "";
  const requestedSlug = typeof body.slug === "string" && body.slug.trim() ? normalizeSlug(body.slug) : "";

  if (!name || name.length > 100) {
    return res.status(400).json({ error: "invalid_business_name", message: "Name is required and must be at most 100 characters." });
  }
  if (!businessType || businessType.length > 60) {
    return res.status(400).json({ error: "invalid_business_type", message: "Business type is required and must be at most 60 characters." });
  }
  if (requestedSlug && (requestedSlug.length < 3 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(requestedSlug))) {
    return res.status(400).json({ error: "invalid_slug", message: "Slug must contain 3–48 lowercase letters, numbers or hyphens." });
  }

  try {
    const db = getDb();
    const decoded = await admin.auth().verifyIdToken(authorization.slice(7));
    const uid = decoded.uid;
    const businessRef = db.collection("businesses").doc();
    // Bangla names may not transliterate to a safe URL slug; generate one when omitted.
    const slug = requestedSlug || `biz-${businessRef.id.slice(0, 12)}`;
    const slugRef = db.collection("businessSlugs").doc(slug);
    const memberRef = businessRef.collection("members").doc(uid);
    const now = admin.firestore.FieldValue.serverTimestamp();

    await db.runTransaction(async transaction => {
      const slugSnapshot = await transaction.get(slugRef);
      if (slugSnapshot.exists) {
        const conflict = new Error("slug_taken");
        conflict.code = "SLUG_TAKEN";
        throw conflict;
      }

      transaction.create(businessRef, {
        name,
        slug,
        businessType,
        ownerUid: uid,
        status: "active",
        planId: "starter",
        createdAt: now,
        updatedAt: now
      });
      transaction.create(memberRef, {
        uid,
        role: "owner",
        status: "active",
        permissions: {},
        joinedAt: now
      });
      transaction.create(slugRef, {
        businessId: businessRef.id,
        createdAt: now
      });
    });

    return res.status(201).json({
      business: {
        businessId: businessRef.id,
        name,
        slug,
        businessType,
        role: "owner",
        status: "active",
        planId: "starter"
      }
    });
  } catch (error) {
    if (error && error.code === "SLUG_TAKEN") {
      return res.status(409).json({ error: "slug_taken", message: "This business address is already in use." });
    }
    if (error && typeof error.code === "string" && error.code.startsWith("auth/")) {
      return res.status(401).json({ error: "invalid_token" });
    }
    console.error("SaaS business creation failed:", error);
    return res.status(503).json({ error: "business_creation_unavailable" });
  }
};
