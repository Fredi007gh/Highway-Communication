import {env} from 'cloudflare:workers';
import {getDb} from '../../../db';
import {importedRecords} from '../../../db/schema';
import {z} from 'zod';
// Service-only endpoint. Platform private access and a separate secret are both required.
function allowed(req:Request){const key=(env as unknown as Record<string,string>).CEO_IMPORT_KEY;return !!key&&req.headers.get('Authorization')===`Bearer ${key}`;}
const item=z.object({id:z.string().uuid(),sourceId:z.string().min(1),sourceUrl:z.string().url(),sourceDate:z.string(),sourceStatus:z.string(),referenceOnly:z.boolean(),title:z.string().min(1).max(250),category:z.string(),owner:z.string(),due:z.string(),priority:z.string(),status:z.string(),repeat:z.literal('Keine'),kind:z.string(),notes:z.string(),proof:z.string(),proofNeeded:z.boolean(),checklist:z.array(z.object({text:z.string(),done:z.boolean()})),draft:z.literal(true)});
export async function GET(req:Request){if(!allowed(req))return new Response(null,{status:401});const rows=await getDb().select().from(importedRecords);return Response.json(rows.map(r=>JSON.parse(r.data)),{headers:{'Cache-Control':'no-store'}})}
export async function POST(req:Request){if(!allowed(req))return new Response(null,{status:401});let items;try{items=z.array(item).max(100).parse(await req.json())}catch{return Response.json({error:'Ungültiger Import'},{status:400})}if(!items.length)return Response.json({inserted:0});const result=await getDb().insert(importedRecords).values(items.map(i=>({id:i.id,data:JSON.stringify(i)}))).onConflictDoNothing().returning();return Response.json({inserted:result.length,unchanged:items.length-result.length});}
