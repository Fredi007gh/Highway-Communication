import {getDb} from '../../../db';
import {syncSnapshots,importedRecords} from '../../../db/schema';
import {eq} from 'drizzle-orm';
import {z} from 'zod';
import {input} from '../records/route';
const gap=z.object({title:z.string(),service:z.string(),state:z.string(),tone:z.enum(['red','amber','gray']),date:z.string(),text:z.string(),next:z.string(),id:z.string()});
const sourceLink = z.object({
  label: z.string().trim().min(1).max(250),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  url: z.string().url().refine(value => value.startsWith('https://')),
});
const sourceComparison = z.object({
  current: sourceLink,
  earlier: sourceLink,
  resolution: z.string().trim().min(1).max(1000),
}).refine(value => value.current.date >= value.earlier.date);
const schema=z.object({expectedRevision:z.number().int().nonnegative(),checkedAt:z.string().datetime(),sourceVersion:z.string(),sourceDate:z.string(),records:z.array(input.extend({sourceId:z.string().min(1),nextAction:z.string(),missingProof:z.string(),verifiedAt:z.string(),sourceComparison:sourceComparison.optional()})).max(100),gaps:z.array(gap).max(30),summary:z.string()});
// Shared source snapshot only. Owner-private Sites dispatch authenticates browser/service callers.
// User-owned records are never written here. Preserve private audience.
export async function GET(req:Request){const rows=await getDb().select().from(syncSnapshots);return Response.json(rows[0]?{...JSON.parse(rows[0].data),revision:rows[0].revision}:{revision:0},{headers:{'Cache-Control':'no-store'}})}
export async function PUT(req:Request){
 const origin=req.headers.get('origin');if(origin&&origin!==new URL(req.url).origin)return new Response(null,{status:403});
 
 if(Number(req.headers.get('content-length'))>900000)return new Response(null,{status:413});
 let d;try{const raw=await req.text();if(raw.length>900000)return new Response(null,{status:413});d=schema.parse(JSON.parse(raw))}catch{return Response.json({error:'Ungültiger Abgleich'},{status:400})}
 const db=getDb(), old=(await db.select().from(syncSnapshots))[0];
 if((old?.revision??0)!==d.expectedRevision)return Response.json({error:'Abgleich inzwischen geändert'},{status:409});
 if(old&&d.checkedAt<JSON.parse(old.data).checkedAt)return Response.json({error:'Veralteter Abgleich'},{status:409});
 if(new Set(d.records.map(i=>i.sourceId)).size!==d.records.length||new Set(d.records.map(i=>i.id)).size!==d.records.length)return Response.json({error:'Doppelte Quellenidentität'},{status:400});
 const previous=[...(await db.select().from(importedRecords)).map(r=>JSON.parse(r.data)),...(old?JSON.parse(old.data).records:[])];
 if(previous.some(p=>!d.records.some(i=>i.sourceId===p.sourceId)))return Response.json({error:"Bestehende Quellreferenz fehlt; keine stillschweigende Löschung"},{status:409});
 for(const i of d.records){if(previous.some(p=>(p.sourceId===i.sourceId&&p.id!==i.id)||(p.id===i.id&&p.sourceId!==i.sourceId)))return Response.json({error:'Quellenidentität geändert'},{status:409});i.draft=true}
 const data=JSON.stringify(d), revision=d.expectedRevision+1;
 const result=old?await db.update(syncSnapshots).set({data,revision}).where(eq(syncSnapshots.revision,d.expectedRevision)).returning():await db.insert(syncSnapshots).values({id:'current',data,revision}).onConflictDoNothing().returning();
 if(!result.length)return Response.json({error:'Paralleler Abgleich; neu lesen'},{status:409});
 return Response.json({revision,records:d.records.length,checkedAt:d.checkedAt});
}
