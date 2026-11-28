import assert from 'node:assert/strict';
import {test} from 'node:test';
import {piaThreadActivity} from '../scripts/pia-thread-activity.mjs';

const team = '1f17860c-eae3-4860-b28d-82dee7e0b9c9';
const channel = '19:tyyGB0kM0Dn1G6LnxniH-jPgUTzeVFn7X9j7gehZocU1@thread.tacv2';
const pia = 'ef5f794b-6fc0-44f0-ab27-fe5ec635ba2c';
const martin = '5cb8dcff-593c-4477-b878-180cf97f47cb';
const rootMessage = {message_id:'100',team_id:team,channel_id:channel,author_user_id:martin,
  author_application_id:null,created_at:'2026-11-21T09:05:00Z',parent_message_id:null,
  title:'TEST – Eingang prüfen',content:'Bitte Eingang prüfen.',deleted_at:null,web_link:'https://teams.microsoft.com/l/message/example/100'};
const pilot = {workflow:'teams-thread-v1',thread:{state:'verified',id:'100',webUrl:rootMessage.web_link},
  task:{state:'verified',id:'task'},threadSubject:rootMessage.title,threadBody:rootMessage.content,
  approvedAt:'2026-11-21T09:00:00Z',feedback:null,completion:null};
const empty = {team_id:team,channel_id:channel,message_id:'100',deleted_at:null,reactions:[],total_count:0,next_offset:null};
const like = {reaction_type:'like',user_id:pia};
function reply(id,content,options={}) {
  return {...rootMessage,message_id:id,parent_message_id:'100',author_user_id:pia,
    created_at:'2026-11-21T09:06:00Z',content,...options};
}
function classify(replies=[],pages=[empty],override={}) {
  return piaThreadActivity({pilot,readAt:'2026-11-21T09:07:00Z',messages:[rootMessage,...replies],
    reactionPages:pages,...override});
}
test('standalone human answer is a completion; questions, negation and quotes are feedback', () => {
  const actions=classify([reply('r1','  erledigt  '),reply('r2','Noch nicht erledigt'),
    reply('r3','> Erledigt'),reply('r4','Erledigt?')]);
  assert.deepEqual(actions.map(a=>a.action),['completion','feedback','feedback','feedback']);
  assert.equal(actions[0].sourceId,'r1');
  assert.equal(actions[0].threadId,'100');
});
test('wrong parent, coordinate, author, app and deleted messages are ignored',()=>{
  assert.deepEqual(classify([
    reply('a','Erledigt',{parent_message_id:'other'}),reply('b','Erledigt',{channel_id:'other'}),
    reply('c','Erledigt',{author_user_id:martin}),reply('d','Erledigt',{author_application_id:'bot'}),
    reply('e','Erledigt',{deleted_at:'2026-11-21T09:06:10Z'})]),[]);
});
test('only a root thumbs up by Pia counts; duplicate signals and already known signals are skipped',()=>{
  const page = {...empty,reactions:[{reaction_type:'heart',user_id:pia},
    {reaction_type:'like',user_id:martin},like],total_count:3};
  assert.deepEqual(classify([], [page]).map(x=>[x.kind,x.sourceId]),[['reaction','100']]);
  assert.deepEqual(classify([reply('a','Erledigt')], [page]).map(x=>x.kind),['reply']);
  assert.deepEqual(classify([], [page], {pilot:{...pilot,completion:{kind:'reply'}}}),[]);
  assert.throws(()=>classify([], [{...page,message_id:'different'}]));
  assert.throws(()=>classify([], [{...empty,reactions:[{reaction_type:'like',display_name:'Pia'}],total_count:1}]));
});
test('both part pages are required; actual legacy releases and a changed or deleted root fail closed',()=>{
  const first={...empty,total_count:2,next_offset:1,reactions:[{reaction_type:'heart',user_id:pia}]};
  const second={...empty,total_count:2,reactions:[like]};
  assert.equal(classify([], [first,second]).length,1);
  assert.throws(()=>classify([], [first]));
  assert.throws(()=>classify([], [second,first]));
  assert.throws(()=>classify([], [empty], {messages:[{...rootMessage,content:'Geänderter Auftrag'}]}));
  assert.throws(()=>classify([], [empty], {messages:[{...rootMessage,deleted_at:'2026-11-21T09:06:00Z'}]}));
  assert.throws(()=>classify([], [empty], {pilot:{...pilot,workflow:undefined}}));
});
