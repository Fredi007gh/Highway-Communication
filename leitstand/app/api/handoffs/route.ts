import {deliveryBlockReason} from '../../../lib/delivery-policy.mjs';
import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {createBridgeClient} from '../../../lib/bridge-client.mjs';
import {createHandoffStore} from '../../../lib/task-handoff-store.mjs';
import {validateHandoff,submitBridgeHandoff} from '../../../lib/task-handoff.mjs';
const target={allowed:true,memberVerified:true,detailsSupported:true,planId:'x02TslaIw0uwPNoEZgEA0JgAAcPv',bucketId:'A4MXlG_XtEmbft_qTjKjGJgANyBz',userId:'5cb8dcff-593c-4477-b878-180cf97f47cb'};
const runtime=env as unknown as Record<string,any>;
const headers={'Cache-Control':'private, no-store'};
const publicState=(o:any)=>o?{id:o.id,state:o.state,taskId:o.taskId}:null;
export async function GET(req:Request){
 const u=await getChatGPTUser();if(!u)return Response.json({error:'Anmeldung erforderlich'},{status:401});
 if(new URL(req.url).searchParams.get('health')==='1'){
  try{return Response.json(await createBridgeClient(runtime).health(),{headers});}
  catch(e){const known=['Bridge-Konfiguration ungültig.','Microsoft-Anmeldung fehlgeschlagen.','Microsoft-Anmeldeantwort ungültig.','Bridge-Verbindung fehlgeschlagen.','Unerwarteter Bridge-Status.'];const m=e instanceof Error?e.message:'';return Response.json({error:known.includes(m)?m:'Verbindungsprüfung technisch fehlgeschlagen.'},{status:503,headers});}
 }
 const id=new URL(req.url).searchParams.get('recordId');if(!id)return Response.json({error:'Vorgang fehlt'},{status:400});
 const store=createHandoffStore(runtime.DB,u.userId,0);
 return Response.json({operation:publicState(await store.readByRecord(id))},{headers});
}
export async function POST(req:Request){
 if(req.headers.get('origin')!==new URL(req.url).origin)return Response.json({error:'Unzulässiger Ursprung'},{status:403});
 const u=await getChatGPTUser();if(!u)return Response.json({error:'Anmeldung erforderlich'},{status:401});
 if(!req.headers.get('content-type')?.startsWith('application/json'))return Response.json({error:'JSON erforderlich'},{status:415});
 const text=await req.text();if(text.length>12000)return Response.json({error:'Auftrag zu groß'},{status:413});
 let d,payload;try{
  d=JSON.parse(text);
  if(d.approved!==true||!Number.isInteger(d.revision)||d.revision<1||typeof d.recordId!=='string')throw Error();
  payload=validateHandoff({...d,actorId:u.userId},target);
 }catch{return Response.json({error:'Bitte Titel, Auftrag, gültige Fälligkeit und HTTPS-Quelle prüfen.'},{status:400});}
 const store=createHandoffStore(runtime.DB,u.userId,d.revision);
 const prior=await store.readByRecord(d.recordId);
 if(prior)return Response.json({operation:publicState(prior)},{headers});
 const row=await runtime.DB.prepare('SELECT data,revision FROM ceo_records WHERE id=? AND owner=?').bind(d.recordId,u.userId).first();
 if(!row||row.revision!==d.revision)return Response.json({error:'Entwurf zuerst speichern oder neu laden.'},{status:409});
 const record=JSON.parse(row.data);
 const blockedDelivery=deliveryBlockReason(record.deliveryDraft);
 if(blockedDelivery)return Response.json({error:blockedDelivery},{status:409,headers});
 if(record.referenceOnly||/planner\.|tasks\.office\.com/i.test(record.sourceUrl||''))return Response.json({error:'Dieser Vorgang verweist bereits auf eine Aufgabe.'},{status:409});
 try{
  const bridge=createBridgeClient(runtime);
  await bridge.health();
  const operation=await submitBridgeHandoff(payload,{store,bridge});
  return Response.json({operation:publicState(operation)},{headers});
 }catch{return Response.json({error:'Übergabe konnte nicht bestätigt werden. Status neu laden; nicht erneut anlegen.'},{status:503,headers});}
}
