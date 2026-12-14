const admin = require("firebase-admin");
const consumeRateLimit = require("../lib/rate-limit");

function getDb() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) throw new Error("FIREBASE_SERVICE_ACCOUNT is not configured");
  if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  return admin.firestore();
}
function clean(v, n=500) { return String(v ?? "").replace(/[<>]/g, "").trim().slice(0,n); }
function outputText(data) {
  if (typeof data.output_text === "string") return data.output_text;
  for (const item of data.output || []) for (const part of item.content || []) if (part.type === "output_text") return part.text || "";
  return "";
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") { res.setHeader("Allow","POST"); return res.status(405).json({error:"Method not allowed"}); }
  if (!process.env.OPENAI_API_KEY) return res.status(503).json({error:"AI Assistant চালু করতে Vercel Preview Environment-এ OPENAI_API_KEY সেট করতে হবে।"});
  let db;
  try { db=getDb(); } catch(e) { console.error("Shop assistant setup:",e.message); return res.status(503).json({error:"পণ্যের সার্ভার এখনো প্রস্তুত নয়।"}); }
  try {
    const rate=await consumeRateLimit(db,req,"shop-assistant",12,10*60*1000);
    if(!rate.allowed){res.setHeader("Retry-After",String(rate.retryAfter));return res.status(429).json({error:"অনেক প্রশ্ন করা হয়েছে। একটু পরে আবার চেষ্টা করুন।"});}
    const body=req.body&&typeof req.body==="object"?req.body:{};
    const message=clean(body.message,500);
    if(!message)return res.status(400).json({error:"আপনার প্রশ্নটি লিখুন বা বলুন।"});
    const snap=await db.collection("publicProducts").where("published","==",true).get();
    const products=snap.docs.map(d=>{const p=d.data();return {id:d.id,name:clean(p.name,120),category:clean(p.category,40),description:clean(p.description,300),price:Number(p.price||0),offerPrice:Number(p.offerPrice??p.price??0),deliveryCharge:Number(p.deliveryCharge||0),imageUrl:/^https:\/\//i.test(String(p.imageUrl||""))?String(p.imageUrl):"",sizes:Array.isArray(p.sizes)?p.sizes.slice(0,12):[],colors:Array.isArray(p.colors)?p.colors.slice(0,12):[]};}).slice(0,100);
    const instructions = "তুমি Rubaiya Garments-এর বাংলা ভয়েস-শপিং সহকারী। সহজ, ভদ্র ও সংক্ষিপ্ত বাংলায় উত্তর দাও। কেবল দেওয়া LIVE CATALOG-এর তথ্য ব্যবহার করবে; দাম, স্টক, ডেলিভারি বা নীতি বানাবে না। গ্রাহক কোনো পণ্য দেখতে চাইলে প্রাসঙ্গিক product id productIds-এ দেবে (সর্বোচ্চ 4টি), অন্যথায় খালি array। ক্যাটালগে না থাকলে স্পষ্ট বলবে নেই। অর্ডার নিজে সম্পন্ন হয়েছে বলবে না; পণ্যের কার্ডের অর্ডার বাটন ব্যবহার করতে বলবে। বর্তমানে শুধু Cash on Delivery সক্রিয়; bKash/Nagad চালু বলবে না। অবশ্যই শুধু JSON দেবে, schema: {reply:string, productIds:string[]}.";
    const response=await fetch("https://api.openai.com/v1/responses",{
      method:"POST",
      headers:{"Authorization":"Bearer "+process.env.OPENAI_API_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-5.5",instructions,input:"LIVE CATALOG:\n"+JSON.stringify(products)+"\n\nCUSTOMER: "+message,max_output_tokens:350,store:false})
    });
    const data=await response.json();
    if(!response.ok){console.error("OpenAI shop assistant:",data.error?.message||response.status);return res.status(502).json({error:"AI উত্তর দিতে পারেনি। একটু পরে আবার চেষ্টা করুন।"});}
    const raw=outputText(data);
    let parsed;
    try { const match=raw.match(/\{[\s\S]*\}/); parsed=JSON.parse(match?match[0]:raw); } catch { parsed={reply:raw,productIds:[]}; }
    const allowed=new Set(products.map(p=>p.id));
    const productIds=Array.isArray(parsed.productIds)?[...new Set(parsed.productIds.map(x=>String(x)))].filter(id=>allowed.has(id)).slice(0,4):[];
    const reply=clean(parsed.reply||"আপনাকে কীভাবে সাহায্য করতে পারি?",700);
    return res.status(200).json({reply,productIds,products:products.filter(p=>productIds.includes(p.id))});
  } catch(e) { console.error("Shop assistant error:",e); return res.status(500).json({error:"এই মুহূর্তে সহকারী কাজ করছে না।"}); }
};
module.exports.config = { api: { bodyParser: { sizeLimit: "32kb" } } };
