import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHandoffStore} from '../lib/task-handoff-store.mjs';
import {submitBridgeHandoff} from '../lib/task-handoff.mjs';
import {berlinEndOfDay} from '../lib/bridge-client.mjs';
export async function runIntegrationTests(){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec(readFileSync(new URL('../drizzle/0003_milky_madrox.sql',import.meta.url),'utf8'));
 sqlite.exec("CREATE TABLE ceo_records(id TEXT PRIMARY KEY,owner TEXT,revision INTEGER); INSERT INTO ceo_records VALUES('ok','m',2),('partial','m',2),('lost','m',2),('stale','m',3)");
 const db={prepare(sql){return {bind(...args){return {async first(){return sqlite.prepare(sql).get(...args)||null}}}}}};
 const store=createHandoffStore(db,'m',2);
 const payload={actorId:'m',recordId:'ok',title:'Test',instruction:'Do',dueDate:'2026-11-10',sourceUrl:'https://example.com/',planId:'p',bucketId:'b',userId:'u'};
 let calls=0;
 const bridge={async create(p){calls++;if(p.recordId==='lost')throw Error('lost');return {taskId:'t'+p.recordId,actual:p.recordId==='partial'?null:{...p,id:'t'+p.recordId,sourceUrls:[p.sourceUrl],assigneeIds:['u']}}}};
 try{
  const result=await Promise.all([submitBridgeHandoff(payload,{store,bridge}),submitBridgeHandoff(payload,{store,bridge})]);
  assert.equal(calls,1);assert.ok(result.some(r=>r.state==='verified'));
  assert.equal((await submitBridgeHandoff({...payload,recordId:'partial'},{store,bridge})).state,'verification_required');
  assert.equal((await submitBridgeHandoff({...payload,recordId:'lost'},{store,bridge})).state,'creation_uncertain');
  await submitBridgeHandoff({...payload,recordId:'lost'},{store,bridge});assert.equal(calls,3);
  await assert.rejects(()=>submitBridgeHandoff({...payload,recordId:'stale'},{store,bridge}));assert.equal(calls,3);
  assert.equal(berlinEndOfDay('2026-11-10'),'2026-11-10T22:59:59.000Z');
  assert.equal(berlinEndOfDay('2026-07-10'),'2026-07-10T21:59:59.000Z');
  assert.equal(berlinEndOfDay('2026-03-29'),'2026-03-29T21:59:59.000Z');
  assert.equal(berlinEndOfDay('2026-10-25'),'2026-10-25T22:59:59.000Z');
  return {passed:true,scope:'Concurrent duplicate, stale revision, partial write, lost response, Berlin DST'};
 }finally{sqlite.close()}
}
