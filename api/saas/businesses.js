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

async function authenticate(req) {
  const authorization = String(req.headers.authorization || "");
  if (!authorization.startsWith("Bearer ")) {
    const error = new Error("unauthenticated");
    error.statusCode = 401;
    throw error;
  }
  const decoded = await admin.auth().verifyIdToken(authorization.slice(7));
  return decoded.uid;
}

async function listBusinesses(db, uid) {
  const indexRef = db.collection("userBusinessMemberships").doc(uid).collection("businesses");
  const indexSnapshot = await indexRef.get();

  const businesses = await Promise.all(indexSnapshot.docs.map(async indexDoc => {
    const businessId = indexDoc.id;
    const businessRef = db.collection("businesses").doc(businessId);
    const memberRef = businessRef.collection("members").doc(uid);
    const [businessSnapshot, memberSnapshot] = await Promise.all([
      businessRef.get(),
      memberRef.get()
    ]);

    if (!businessSnapshot.exists || !memberSnapshot.exists) return null;
    const business = businessSnapshot.data();
    const member = memberSnapshot.data();
    if (business.status !== "active" || member.status !== "active") return null;

    return {
      businessId,
      name: business.name || "",
      slug: business.slug || "",
      businessType: business.businessType || "",
      role: member.role || "staff",
      status: business.status,
      planId: business.planId || "starter"
    };
  }));

  return businesses.filter(Boolean).sort((a, b) => a.name.localeCompare(b.name));
}

module.exports = async function businessesHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  try {
    const db = getDb();
    const uid = await authenticate(req);

    if (req.method === "GET") {
      const businesses = await listBusinesses(db, uid);
      return res.status(200).json({ businesses });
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

    const businessRef = db.collection("businesses").doc();
    // Bangla names may not transliterate to a safe URL slug; generate one when omitted.
    const slug = requestedSlug || `biz-${businessRef.id.slice(0, 12)}`;
    const slugRef = db.collection("businessSlugs").doc(slug);
    const memberRef = businessRef.collection("members").doc(uid);
    const membershipIndexRef = db.collection("userBusinessMemberships").doc(uid)
      .collection("businesses").doc(businessRef.id);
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
      transaction.create(membershipIndexRef, {
        businessId: businessRef.id,
        role: "owner",
        status: "active",
        joinedAt: now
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
    if (error && (error.statusCode === 401 || (typeof error.code === "string" && error.code.startsWith("auth/")))) {
      return res.status(401).json({ error: "invalid_token" });
    }
    console.error("SaaS businesses API failed:", error);
    return res.status(503).json({ error: "businesses_api_unavailable" });
  }
};
