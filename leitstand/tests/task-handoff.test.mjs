import assert from 'node:assert/strict';
import {validateHandoff, verifyHandoff, submitHandoff} from '../lib/task-handoff.mjs';
export async function runTests() {
  let count=0;
  const draft={actorId:'owner',recordId:'record',title:'Lieferung nachverfolgen',instruction:'Wareneingang prüfen, sonst nachfragen.',dueDate:'2026-11-12',sourceUrl:'https://example.com/source'};
  const target={allowed:true,memberVerified:true,detailsSupported:true,planId:'plan',bucketId:'bucket',userId:'person'};
  const payload=validateHandoff(draft,target);
  const actual={id:'task',planId:'plan',bucketId:'bucket',title:payload.title,dueDate:payload.dueDate,instruction:payload.instruction,sourceUrls:[payload.sourceUrl],assigneeIds:['person']};
  assert.throws(()=>validateHandoff(draft,{...target,memberVerified:false}));count++;
  assert.throws(()=>validateHandoff(draft,{...target,detailsSupported:false}));count++;
  assert.throws(()=>validateHandoff({...draft,dueDate:'2026-02-30'},target));count++;
  assert.throws(()=>validateHandoff({...draft,sourceUrl:'https://user:secret@example.com'},target));count++;
  assert.equal(verifyHandoff(payload,{...actual,assigneeIds:['person','other']}),false);count++;
  assert.equal(verifyHandoff(payload,{...actual,sourceUrls:[]}),false);count++;
  function fixture(mode) {
    let op, creates=0;
    const store={async claim(p){if(op)return {created:false,operation:{...op}};op={id:'op',state:'reserved',payload:p};return {created:true,operation:{...op}}},async update(id,patch){op={...op,...patch};return {...op}}};
    const provider={async create(){creates++;if(mode==='timeout')throw Error('timeout');return {id:'task'}},async setDetails(){if(mode==='details')throw Error('failed')},async read(){return mode==='mismatch'?{...actual,dueDate:'2026-11-13'}:actual}};
    return {store,provider,get creates(){return creates}};
  }
  let f=fixture();assert.equal((await submitHandoff(payload,f)).state,'verified');assert.equal(f.creates,1);count++;
  f=fixture();await Promise.all([submitHandoff(payload,f),submitHandoff(payload,f)]);assert.equal(f.creates,1);count++;
  f=fixture('timeout');assert.equal((await submitHandoff(payload,f)).state,'creation_uncertain');await submitHandoff(payload,f);assert.equal(f.creates,1);count++;
  f=fixture('details');let result=await submitHandoff(payload,f);assert.equal(result.state,'verification_required');assert.equal(result.taskId,'task');await submitHandoff(payload,f);assert.equal(f.creates,1);count++;
  f=fixture('mismatch');assert.equal((await submitHandoff(payload,f)).state,'verification_required');count++;
  return {passed:count, scope:'Isolated core tests; no live Microsoft writes or database claim implementation tested.'};
}
