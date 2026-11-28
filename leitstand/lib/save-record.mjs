// Recover a lost write response by reading; never repeat a write automatically.
const fields=['deliveryDraft','id','title','category','owner','due','priority','status','repeat','kind','notes','proof','proofNeeded','checklist','sourceId','sourceUrl','sourceDate','sourceStatus','referenceOnly','nextAction','missingProof','verifiedAt','followUp','dueBasis','ownerBasis','evidenceStatus','evidenceCheckedAt','evidenceCheckedBy','consequence','proposal','martinAction','martinQuestion','waitingFor','waitingOn'];
const trimmed=new Set(['title','martinQuestion','waitingFor','waitingOn']);
export function sameDraft(expected,actual){
 return !!actual&&actual.revision>(expected.revision??0)&&fields.every(key=>{
  let a=expected[key],b=actual[key];
  if(trimmed.has(key)){a=typeof a==='string'?a.trim():a;b=typeof b==='string'?b.trim():b;}
  return JSON.stringify(a)===JSON.stringify(b);
 });
}
export async function saveRecord(payload,request=fetch){
 let failure;
 try{
  const response=await request('/api/records',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  if(response.ok)return {record:await response.json(),recovered:false};
  const data=await response.json().catch(()=>({}));
  failure=new Error(data.error||'Speichern nicht bestätigt. Deine Eingaben bleiben geöffnet.');
  if(response.status!==409&&response.status<500)throw Object.assign(failure,{definitive:true});
 }catch(error){if(error.definitive)throw error;failure=error;}
 try{
  const response=await request('/api/records',{cache:'no-store'});
  if(response.ok){const rows=await response.json();const current=rows.find(row=>row.id===payload.id);
   if(sameDraft(payload,current))return {record:current,recovered:true};
   if(current&&current.revision>(payload.revision??0))throw Object.assign(new Error('Der gespeicherte Stand weicht von deinen Eingaben ab. Deine Eingaben bleiben geöffnet; bitte den aktuellen Vorgang separat vergleichen. Es wurde nichts überschrieben.'),{conflict:true});
  }
 }catch(error){if(error.conflict)throw error;}
 throw new Error('Speicherung konnte nicht bestätigt werden. Deine Eingaben bleiben geöffnet. Bei einer Verbindungsunterbrechung kann der Auftrag bereits gespeichert sein. Bitte später erneut prüfen.');
}
