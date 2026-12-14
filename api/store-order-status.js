const admin=require("firebase-admin");
function getDb(){if(!process.env.FIREBASE_SERVICE_ACCOUNT)throw new Error("FIREBASE_SERVICE_ACCOUNT is not configured");if(!admin.apps.length)admin.initializeApp({credential:admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT))});return admin.firestore()}
const clean=(v,n=120)=>String(v??"").trim().slice(0,n);
module.exports=async function(req,res){
 res.setHeader("Cache-Control","no-store");
 if(req.method!=="POST"){res.setHeader("Allow","POST");return res.status(405).end()}
 try{
  const db=getDb(),header=String(req.headers.authorization||"");
  if(!header.startsWith("Bearer "))return res.status(401).json({error:"Admin login required"});
  const user=await admin.auth().verifyIdToken(header.slice(7));
  const member=await db.collection("teamMembers").doc(user.uid).get();
  if(!member.exists||member.data().role!=="admin")return res.status(403).json({error:"Admin access required"});
  const b=req.body&&typeof req.body==="object"?req.body:{},orderId=clean(b.orderId,80),status=clean(b.status,40),courier=clean(b.courier,60),trackingNumber=clean(b.trackingNumber,100);
  if(!/^web_[a-f0-9-]{20,60}$/i.test(orderId)||!["Pending","Confirmed","Processing","Dispatched","Delivery Done","Returned","Cancelled"].includes(status))return res.status(400).json({error:"Invalid order update"});

  // Mirror the same update into every Admin Manager copy created at checkout.
  const storeOrderRef=db.collection("storeOrders").doc(orderId);
  const admins=await db.collection("teamMembers").where("role","==","admin").get();
  const managerRefs=admins.docs.map(d=>db.collection("users").doc(d.id).collection("orders").doc(orderId));
  const updated=await db.runTransaction(async tx=>{
   const storeOrder=await tx.get(storeOrderRef);
   if(!storeOrder.exists)return false;
   const managerOrders=await Promise.all(managerRefs.map(ref=>tx.get(ref)));
   const changes={status,courier,trackingNumber,updatedAt:admin.firestore.FieldValue.serverTimestamp()};
   tx.update(storeOrderRef,changes);
   managerOrders.forEach((snap,index)=>{
    if(snap.exists)tx.update(managerRefs[index],{
     status,courier,trackingNumber,
     storeOrderUpdatedAt:admin.firestore.FieldValue.serverTimestamp()
    });
   });
   return managerOrders.filter(snap=>snap.exists).length;
  });
  if(updated===false)return res.status(404).json({error:"Store order not found"});
  return res.status(200).json({ok:true,managerCopiesUpdated:updated});
 }catch(e){console.error("Store order status API:",e);return res.status(500).json({error:"অর্ডারের অবস্থা আপডেট করা যায়নি।"})}
};
