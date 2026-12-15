const admin=require("firebase-admin");
function getDb(){if(!process.env.FIREBASE_SERVICE_ACCOUNT)throw new Error("FIREBASE_SERVICE_ACCOUNT is not configured");if(!admin.apps.length)admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});return admin.firestore()}
module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).end()}
 try{
  const header=String(req.headers.authorization||"");if(!header.startsWith("Bearer "))return res.status(401).json({isAdmin:false});
  const db=getDb();
  const user=await admin.auth().verifyIdToken(header.slice(7));
  const member=await db.collection("teamMembers").doc(user.uid).get();
  if(!member.exists||member.data().role!=="admin")return res.status(403).json({isAdmin:false});
  return res.status(200).json({isAdmin:true});
 }catch(e){console.error("Admin access check:",e);return res.status(503).json({isAdmin:false,error:"Admin access check unavailable"})}
};
