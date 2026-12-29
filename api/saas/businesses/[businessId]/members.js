const { requireTenant, readBody, fail, admin } = require("../../_lib/tenant");

module.exports = async function membersHandler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "POST", "PATCH", "DELETE"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST, PATCH, DELETE");
    return res.status(405).json({ error: "method_not_allowed" });
  }

  try {
    const { db, businessRef, businessId, uid, role } = await requireTenant(req, ["owner", "admin"]);
    const membersRef = businessRef.collection("members");
    const indexRef = db.collection("userBusinessMemberships").doc(uid).collection("businesses");

    if (req.method === "GET") {
      const snapshot = await membersRef.limit(200).get();
      const members = await Promise.all(snapshot.docs.map(async doc => {
        const data = doc.data();
        let user = null;
        try { user = await admin.auth().getUser(doc.id); } catch (_) {}
        return {
          uid: doc.id,
          email: user ? user.email || "" : "",
          displayName: user ? user.displayName || "" : "",
          role: data.role || "staff",
          status: data.status || "inactive",
          joinedAt: data.joinedAt || null
        };
      }));
      return res.status(200).json({ members });
    }

    if (role !== "owner") return res.status(403).json({ error: "owner_required" });
    const body = readBody(req);
    if (!body) return res.status(400).json({ error: "invalid_json_body" });

    if (req.method === "POST") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const memberRole = ["admin", "manager", "staff"].includes(body.role) ? body.role : "staff";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        return res.status(400).json({ error: "invalid_member_email" });
      }
      let user;
      try { user = await admin.auth().getUserByEmail(email); }
      catch (error) {
        if (error.code === "auth/user-not-found") return res.status(404).json({ error: "user_must_register_first" });
        throw error;
      }
      if (user.uid === uid) return res.status(409).json({ error: "owner_already_has_access" });
      const memberRef = membersRef.doc(user.uid);
      const memberIndexRef = db.collection("userBusinessMemberships").doc(user.uid).collection("businesses").doc(businessId);
      const now = admin.firestore.FieldValue.serverTimestamp();
      await db.runTransaction(async tx => {
        const existing = await tx.get(memberRef);
        if (existing.exists && existing.data().status === "active") {
          const conflict = new Error("member_already_active"); conflict.statusCode = 409; throw conflict;
        }
        tx.set(memberRef, {
          uid: user.uid, role: memberRole, status: "active",
          permissions: {}, joinedAt: now, updatedAt: now
        }, { merge: true });
        tx.set(memberIndexRef, {
          businessId, role: memberRole, status: "active", joinedAt: now, updatedAt: now
        }, { merge: true });
      });
      return res.status(201).json({ member: { uid: user.uid, email: user.email || email, displayName: user.displayName || "", role: memberRole, status: "active" } });
    }

    const targetUid = typeof body.uid === "string" ? body.uid.trim() : "";
    if (!targetUid || targetUid.length > 128 || targetUid.includes("/") || targetUid === uid) {
      return res.status(400).json({ error: "invalid_member_uid" });
    }
    const memberRef = membersRef.doc(targetUid);
    const memberIndexRef = db.collection("userBusinessMemberships").doc(targetUid).collection("businesses").doc(businessId);
    const snapshot = await memberRef.get();
    if (!snapshot.exists || snapshot.data().role === "owner") return res.status(404).json({ error: "member_not_found" });

    if (req.method === "PATCH") {
      const current = snapshot.data();
      const nextRole = body.role === undefined ? current.role : body.role;
      const nextStatus = body.status === undefined ? current.status : body.status;
      if (!["admin", "manager", "staff"].includes(nextRole) || !["active", "inactive"].includes(nextStatus)) {
        return res.status(400).json({ error: "invalid_member_role_or_status" });
      }
      const now = admin.firestore.FieldValue.serverTimestamp();
      await db.runTransaction(async tx => {
        const latest = await tx.get(memberRef);
        if (!latest.exists || latest.data().role === "owner") {
          const missing = new Error("member_not_found"); missing.statusCode = 404; throw missing;
        }
        tx.update(memberRef, { role: nextRole, status: nextStatus, updatedAt: now });
        tx.set(memberIndexRef, { businessId, role: nextRole, status: nextStatus, updatedAt: now }, { merge: true });
      });
      return res.status(200).json({ updated: true, uid: targetUid, role: nextRole, status: nextStatus });
    }

    await db.runTransaction(async tx => {
      const latest = await tx.get(memberRef);
      if (!latest.exists || latest.data().role === "owner") {
        const missing = new Error("member_not_found"); missing.statusCode = 404; throw missing;
      }
      tx.update(memberRef, { status: "inactive", updatedAt: admin.firestore.FieldValue.serverTimestamp() });
      tx.set(memberIndexRef, { businessId, status: "inactive", updatedAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
    });
    return res.status(200).json({ removed: true, uid: targetUid });
  } catch (error) { return fail(res, error); }
};
