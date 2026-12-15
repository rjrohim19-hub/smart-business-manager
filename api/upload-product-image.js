const admin = require("firebase-admin");
const crypto = require("crypto");

function initAdmin() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) throw new Error("Firebase admin is not configured");
  if (!admin.apps.length) admin.initializeApp({
    credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))
  });
}

function signParams(params, secret) {
  const canonical = Object.keys(params).sort().map(key => key + "=" + params[key]).join("&");
  return crypto.createHash("sha1").update(canonical + secret).digest("hex");
}

module.exports = async function(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }

  try {
    initAdmin();
    const authHeader = String(req.headers.authorization || "");
    if (!authHeader.startsWith("Bearer ")) return res.status(401).json({ error: "Admin login required" });

    const decoded = await admin.auth().verifyIdToken(authHeader.slice(7));
    const member = await admin.firestore().collection("teamMembers").doc(decoded.uid).get();
    if (!member.exists || member.data().role !== "admin") return res.status(403).json({ error: "Admin access required" });

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;
    if (!cloudName || !apiKey || !apiSecret) {
      return res.status(503).json({ error: "Cloudinary সংযোগ সম্পূর্ণ হয়নি। Preview Environment Variables পরীক্ষা করুন।" });
    }

    const imageData = String(req.body?.imageData || "");
    const match = imageData.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return res.status(400).json({ error: "JPG, PNG বা WebP ছবি নির্বাচন করুন।" });

    const buffer = Buffer.from(match[2], "base64");
    if (!buffer.length || buffer.length > 3 * 1024 * 1024) {
      return res.status(400).json({ error: "ছবির আকার ৩ MB-এর কম হতে হবে।" });
    }

    const params = {
      asset_folder: "rubaiya-garments/products",
      public_id: "product_" + crypto.randomUUID(),
      timestamp: String(Math.floor(Date.now() / 1000))
    };
    const signature = signParams(params, apiSecret);
    const form = new FormData();
    form.append("file", new Blob([buffer], { type: match[1] }), params.public_id);
    form.append("api_key", apiKey);
    form.append("timestamp", params.timestamp);
    form.append("asset_folder", params.asset_folder);
    form.append("public_id", params.public_id);
    form.append("signature", signature);

    const response = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(cloudName) + "/image/upload", {
      method: "POST",
      body: form
    });
    const result = await response.json();
    if (!response.ok || !result.secure_url) {
      console.error("Cloudinary upload failed:", result.error?.message || response.status);
      return res.status(502).json({ error: "Cloudinary-তে ছবি আপলোড হয়নি। API Key/Secret ও Cloud Name পরীক্ষা করুন।" });
    }

    return res.status(200).json({ ok: true, imageUrl: result.secure_url, publicId: result.public_id });
  } catch (error) {
    console.error("Product image upload:", error);
    return res.status(500).json({ error: "ছবি আপলোড করা যায়নি। আবার চেষ্টা করুন।" });
  }
};

module.exports.config = { api: { bodyParser: { sizeLimit: "4.5mb" } } };
