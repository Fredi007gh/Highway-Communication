import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {createHandoffStore} from '../lib/task-handoff-store.mjs';
import {submitHandoff} from '../lib/task-handoff.mjs';
export async function runStoreTests(){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(readFileSync(new URL('../drizzle/0003_milky_madrox.sql',import.meta.url),'utf8'));
 sqlite.exec("CREATE TABLE ceo_records(id TEXT PRIMARY KEY,owner TEXT,revision INTEGER); INSERT INTO ceo_records VALUES('r1','martin',2),('r2','martin',2)");
 // D1 API shim, real SQLite statements and constraints; not a Cloudflare service test.
 const db={prepare(sql){return {bind(...args){return {async first(){return sqlite.prepare(sql).get(...args)||null}}}}}};
 const a=createHandoffStore(db,'martin',2), b=createHandoffStore(db,'martin',2), outsider=createHandoffStore(db,'other',2);
 const p={actorId:'martin',recordId:'r1',title:'Task',dueDate:'2026-11-12',instruction:'Do it',sourceUrl:'https://example.com/',planId:'p',bucketId:'b',userId:'u'};
 let count=0;
 try{
 const claims=await Promise.all([a.claim(p),b.claim(p)]);
 assert.equal(claims.filter(c=>c.created).length,1);count++;
 const id=claims[0].operation.id;
 await assert.rejects(()=>outsider.read(id));count++;
 await assert.rejects(()=>outsider.claim(p));count++;
 await assert.rejects(()=>a.update(id,{state:'verified',taskId:'t'}));count++;
 await a.update(id,{state:'creating'});await a.update(id,{state:'creation_uncertain'});
 assert.equal((await b.claim(p)).created,false);count++;
 await assert.rejects(()=>a.update(id,{state:'creating'}));count++;
 let calls=0;
 const provider={async create(){calls++;return {id:'t2'}},async setDetails(){throw Error('timeout')},async read(){throw Error('not expected')}};
 const result=await submitHandoff({...p,recordId:'r2'},{store:a,provider});
 assert.equal(result.state,'verification_required');assert.equal(result.taskId,'t2');count++;
 await submitHandoff({...p,recordId:'r2'},{store:b,provider});assert.equal(calls,1);count++;
 await assert.rejects(()=>a.update(result.id,{state:'verified',taskId:'wrong'}));count++;
 await a.update(result.id,{state:'verified',taskId:'t2'});
 await assert.rejects(()=>a.update(result.id,{state:'creating'}));count++;
 return {passed:count,scope:'Actual SQLite schema and SQL adapter; D1 transport and Microsoft writes not tested'};
 }finally{sqlite.close()}
}
