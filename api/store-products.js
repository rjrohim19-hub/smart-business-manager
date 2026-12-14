const admin = require("firebase-admin");
function db() {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) throw new Error("FIREBASE_SERVICE_ACCOUNT is not configured");
  if (!admin.apps.length) admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});
  return admin.firestore();
}
function clean(v,n=500){return String(v??"").trim().slice(0,n)}
module.exports=async function(req,res){
  res.setHeader("Cache-Control","no-store");
  let store;try{store=db()}catch(e){return res.status(503).json({error:"সার্ভার কনফিগার করা হয়নি।"})}
  if(req.method==="GET"){
    try{
      const header=String(req.headers.authorization||"");
      if(header.startsWith("Bearer ")){
        const decoded=await admin.auth().verifyIdToken(header.slice(7));
        const member=await store.collection("teamMembers").doc(decoded.uid).get();
        if(!member.exists||member.data().role!=="admin")return res.status(403).json({error:"Admin access required"});
        const snap=await store.collection("publicProducts").get();
        const products=await Promise.all(snap.docs.map(async d=>{const internal=await store.collection("internalProducts").doc(d.id).get();return {id:d.id,...d.data(),cost:internal.exists?Number(internal.data().cost||0):0}}));
        return res.status(200).json({products,admin:true});
      }
      const snap=await store.collection("publicProducts").where("published","==",true).get();
      return res.status(200).json({products:snap.docs.map(d=>({id:d.id,...d.data()}))});
    }catch(e){console.error(e);return res.status(500).json({error:"পণ্য লোড করা যায়নি।"})}
  }
  if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return res.status(405).end()}
  try{
    const header=String(req.headers.authorization||"");
    if(!header.startsWith("Bearer "))return res.status(401).json({error:"Admin login required"});
    const decoded=await admin.auth().verifyIdToken(header.slice(7));
    const member=await store.collection("teamMembers").doc(decoded.uid).get();
    if(!member.exists||member.data().role!=="admin")return res.status(403).json({error:"Admin access required"});
    const b=req.body&&typeof req.body==="object"?req.body:{};
    const id=clean(b.id,100)||("p_"+require("crypto").randomUUID());
    const name=clean(b.name,120),description=clean(b.description,1000),category=clean(b.category,40);
    const price=Number(b.price),offerPrice=Number(b.offerPrice||b.price),cost=Number(b.cost||0);
    const imageUrl=clean(b.imageUrl,1500),published=b.published!==false;
    if(!name||!Number.isFinite(price)||price<=0||!Number.isFinite(offerPrice)||offerPrice<=0||offerPrice>price||!Number.isFinite(cost)||cost<0)return res.status(400).json({error:"পণ্যের নাম ও সঠিক দাম দিন। অফার মূল্য নিয়মিত দামের বেশি হতে পারবে না।"});
    if(imageUrl&&!/^https:\/\//i.test(imageUrl))return res.status(400).json({error:"ছবির HTTPS লিংক দিতে হবে।"});
    const safe={name,description,category,price,offerPrice,imageUrl,published,updatedAt:admin.firestore.FieldValue.serverTimestamp()};
    await store.runTransaction(async tx=>{
      tx.set(store.collection("publicProducts").doc(id),safe,{merge:true});
      tx.set(store.collection("internalProducts").doc(id),{cost,updatedAt:admin.firestore.FieldValue.serverTimestamp()},{merge:true});
    });
    return res.status(200).json({ok:true,id});
  }catch(e){console.error("Product API:",e);return res.status(500).json({error:"পণ্য সংরক্ষণ করা যায়নি।"})}
};
