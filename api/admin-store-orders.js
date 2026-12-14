const admin=require("firebase-admin");
function getDb(){
 if(!process.env.FIREBASE_SERVICE_ACCOUNT)throw new Error("FIREBASE_SERVICE_ACCOUNT is not configured");
 if(!admin.apps.length)admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
 return admin.firestore();
}
module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).end()}
 try{
  const db=getDb();
  const header=String(req.headers.authorization||"");
  if(!header.startsWith("Bearer "))return res.status(401).json({error:"Admin login required"});
  const decoded=await admin.auth().verifyIdToken(header.slice(7));
  const member=await db.collection("teamMembers").doc(decoded.uid).get();
  if(!member.exists||member.data().role!=="admin")return res.status(403).json({error:"Admin access required"});
  const snap=await db.collection("storeOrders").limit(200).get();
  const orders=snap.docs.map(d=>({orderId:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
  return res.status(200).json({orders});
 }catch(e){console.error("Admin store orders:",e);return res.status(500).json({error:"অর্ডার লোড করা যায়নি।"})}
};
