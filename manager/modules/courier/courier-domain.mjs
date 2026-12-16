/**
 * Courier and delivery domain helpers.
 * Pure design/test layer only: no courier API calls, Firebase writes or UI.
 */
const PROVIDERS = new Set(["steadfast","sundarban","other"]);
const STATUSES = new Set(["booking_pending","booked","picked_up","in_transit","delivered","delivery_failed","returned","cancelled"]);
const TRANSITIONS = {
 booking_pending:["booked","cancelled"],
 booked:["picked_up","cancelled"],
 picked_up:["in_transit","delivery_failed","returned"],
 in_transit:["delivered","delivery_failed","returned"],
 delivery_failed:["in_transit","returned","cancelled"],
 delivered:[],
 returned:[],
 cancelled:[]
};
const text=(v,k,max=160)=>{const s=String(v??"").trim();if(!s||s.length>max)throw new TypeError(k+" is required and must be at most "+max+" characters.");return s;};
const money=(v,k)=>{const n=Number(v);if(!Number.isFinite(n)||n<0)throw new TypeError(k+" must be a finite non-negative amount.");return Math.round((n+Number.EPSILON)*100)/100;};
const date=(v,k)=>{const d=new Date(v);if(!Number.isFinite(d.getTime()))throw new TypeError(k+" must be a valid date.");return d.toISOString();};

export function normalizeShipment(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("shipment is required.");
 const provider=text(input.provider,"provider",32).toLowerCase();
 if(!PROVIDERS.has(provider))throw new TypeError("unsupported courier provider.");
 const status=input.status||"booking_pending";
 if(!STATUSES.has(status))throw new TypeError("unsupported shipment status.");
 const codAmount=money(input.codAmount??0,"codAmount");
 const deliveryCharge=money(input.deliveryCharge??0,"deliveryCharge");
 const orderTotal=money(input.orderTotal??0,"orderTotal");
 if(codAmount>orderTotal+deliveryCharge)throw new RangeError("COD amount cannot exceed order total plus delivery charge.");
 return {
  id:text(input.id,"shipment id",128),businessId:text(input.businessId,"businessId",128),
  orderId:text(input.orderId,"orderId",128),provider,
  providerName:provider==="other"?text(input.providerName,"providerName",80):provider==="steadfast"?"Steadfast":"Sundarban",
  trackingId:String(input.trackingId??"").trim().slice(0,100),
  status,deliveryCharge,codAmount,orderTotal,
  recipientName:text(input.recipientName,"recipientName",120),
  recipientPhone:text(input.recipientPhone,"recipientPhone",32),
  destination:text(input.destination,"destination",500),
  bookedAt:input.bookedAt?date(input.bookedAt,"bookedAt"):null,
  deliveredAt:input.deliveredAt?date(input.deliveredAt,"deliveredAt"):null,
  createdAt:date(input.createdAt??new Date(),"createdAt")
 };
}

export function transitionShipment(shipment,nextStatus,options={}){
 const current=normalizeShipment(shipment);
 if(!STATUSES.has(nextStatus))throw new TypeError("unsupported shipment status.");
 if(!TRANSITIONS[current.status].includes(nextStatus))throw new Error("invalid shipment status transition: "+current.status+" -> "+nextStatus);
 const occurredAt=date(options.occurredAt??new Date(),"occurredAt");
 const trackingId=options.trackingId===undefined?current.trackingId:String(options.trackingId).trim().slice(0,100);
 if(["booked","picked_up","in_transit"].includes(nextStatus)&&!trackingId)throw new TypeError("trackingId is required after courier booking.");
 return {...current,status:nextStatus,trackingId,bookedAt:nextStatus==="booked"?(current.bookedAt??occurredAt):current.bookedAt,deliveredAt:nextStatus==="delivered"?occurredAt:null};
}

export function createShipmentEvent(input){
 if(!input||typeof input!=="object"||Array.isArray(input))throw new TypeError("shipment event is required.");
 const type=text(input.type,"event type",40);
 if(!["shipment_created","status_changed","tracking_updated","charge_updated","delivery_note"].includes(type))throw new TypeError("unsupported shipment event type.");
 const metadata={};
 if(input.metadata&&typeof input.metadata==="object"&&!Array.isArray(input.metadata)){
  for(const key of ["status","previousStatus","trackingId","courier","deliveryCharge","reason","note"]){
   const value=input.metadata[key];if(value===undefined||value===null)continue;
   if(key==="deliveryCharge")metadata[key]=money(value,key);
   else metadata[key]=String(value).trim().slice(0,key==="note"?300:120);
  }
 }
 return {id:text(input.id,"event id",128),businessId:text(input.businessId,"businessId",128),shipmentId:text(input.shipmentId,"shipmentId",128),orderId:text(input.orderId,"orderId",128),type,occurredAt:date(input.occurredAt??new Date(),"occurredAt"),actorId:text(input.actorId,"actorId",128),description:text(input.description,"description",240),metadata};
}

export function getShipmentTimeline(events,{businessId,shipmentId}={}){
 if(!Array.isArray(events))throw new TypeError("shipment events must be an array.");
 const tenant=text(businessId,"businessId",128),id=text(shipmentId,"shipmentId",128);
 const selected=events.filter(e=>e&&e.businessId===tenant&&e.shipmentId===id).map(createShipmentEvent).sort((a,b)=>a.occurredAt.localeCompare(b.occurredAt)||a.id.localeCompare(b.id));
 return {businessId:tenant,shipmentId:id,eventCount:selected.length,timeline:selected};
}
export const COURIER_PROVIDERS=Object.freeze([...PROVIDERS]);
export const SHIPMENT_STATUSES=Object.freeze([...STATUSES]);
