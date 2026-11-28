import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {test} from 'node:test';
import {approvePilot, applyReceipt, changePilot, listPilots, pilotSnapshot, readPilot} from '../lib/pia-pilot-store.mjs';

const id = 'fc337470-4931-4ac2-adcc-876b57912345';
const other = 'fc337470-4931-4ac2-adcc-876b57913210';
const piaId = 'ef5f794b-6fc0-44f0-ab27-fe5ec635ba2c';
const time = new Date('2026-11-21T08:00:00Z');
const after = new Date('2026-11-21T08:01:00Z');
const testRecord = {id,kind:'Aufgabe',status:'Offen',title:'TEST Empfang',nextAction:'Eingang prüfen.',due:'2026-11-23',
  deliveryDraft:{recipient:'pia-test',appointment:{date:'2026-11-23',time:'09:00',durationMinutes:15}}};

function setup() {
  const sql = new DatabaseSync(':memory:');
  for (const file of ['0000_glorious_changeling','0001_damp_jackpot','0002_ceo_sync','0003_milky_madrox'])
    sql.exec(readFileSync(new URL('../drizzle/' + file + '.sql',import.meta.url),'utf8'));
  function statement(query, args = []) {
    const prepared = sql.prepare(query);
    return {bind:(...params) => statement(query,params),first:async () => prepared.get(...args) || null,
      all:async () => ({results:prepared.all(...args)}),run:() => prepared.run(...args)};
  }
  const db = {prepare:statement,batch:async statements => {sql.exec('BEGIN');try {
    for (const statement of statements) statement.run();
    sql.exec('COMMIT');
  } catch (e) { sql.exec('ROLLBACK');throw e; }}};
  for (const record of [testRecord,{...testRecord,id:other}]) {
    sql.prepare('INSERT INTO ceo_records(id,owner,data,revision) VALUES(?,?,?,?)')
      .run(record.id,'martin',JSON.stringify(record),1);
  }
  return {db,sql};
}

function approve(db, recordId = id) {
  return approvePilot(db,'martin',{recordId,revision:1,approved:true,workflow:'teams-thread-v1'},time);
}

test('initial deployment, revision check, isolation and retry after a lost approval response', async () => {
  const {db,sql} = setup();
  try {
    assert.deepEqual(await listPilots(db),{pilots:[],nextCursor:null});
    assert.equal(await readPilot(db,id,'martin'),null);
    await assert.rejects(approvePilot(db,'outside',{recordId:id,revision:1,approved:true,workflow:'teams-thread-v1'},time));
    await assert.rejects(approvePilot(db,'martin',{recordId:id,revision:2,approved:true,workflow:'teams-thread-v1'},time));
    await assert.rejects(approvePilot(db,'martin',{recordId:id,revision:1,approved:true},time),/neu und prüfe/);
    const [a,b] = await Promise.all([approve(db),approve(db)]);
    assert.deepEqual(a,b);
    assert.equal(a.appointment.startUtc,'2026-11-23T08:00:00.000Z');
    assert.equal(a.appointment.endUtc,'2026-11-23T08:15:00.000Z');
    assert.equal(a.revision,1);
    assert.equal(a.plannerTitle,'TEST Empfang');assert.equal(a.eventSubject,'TEST Empfang');
    assert.equal(a.threadSubject,'TEST Empfang');assert.equal(a.workflow,'teams-thread-v1');
    assert.ok(a.threadBody.includes(a.instruction));assert.ok(a.threadBody.includes('👍'));
    assert.ok(!a.eventBody.includes('https:'));assert.ok(!a.threadBody.includes(id));
    assert.equal(await readPilot(db,id,'outside'),null);
    assert.equal((await listPilots(db)).pilots.length,1);
    assert.deepEqual(await approve(db),a);
    assert.deepEqual(await approvePilot(db,'martin',{recordId:id,revision:1,approved:true},time),a);
  } finally {sql.close();}
});

test('operational imports, previous Martin transfers, and competing transfers are excluded atomically', async () => {
  const {db,sql} = setup();
  const insertMartin = recordId => sql.prepare(`INSERT INTO ceo_task_handoffs
    (id,actor_id,record_id,draft_revision,approved_payload,state,created_at,updated_at) VALUES
    (?, 'martin', ?, 1, '{}', 'reserved', '', '')`).run(recordId,recordId);
  try {
    insertMartin(other);
    await assert.rejects(approve(db,other));
    sql.prepare("INSERT INTO ceo_sync_snapshot VALUES('current',?,1)").run(JSON.stringify({records:[{id}]}));
    await assert.rejects(approve(db));
    sql.exec('DELETE FROM ceo_sync_snapshot');
    sql.prepare("INSERT INTO ceo_imported_records VALUES(?,'{}')").run(id);
    await assert.rejects(approve(db));
    sql.exec('DELETE FROM ceo_imported_records');
    await approve(db);
    assert.throws(() => insertMartin(id),/Pia pilot/);
  } finally {sql.close();}
});

test('date, assignment and source guards, and independent short Planner titles', () => {
  const record = structuredClone(testRecord);
  const build = (when = time) => pilotSnapshot(record,id,1,when);
  for (const [day,hour] of [['2026-11-20','09:00'],['2026-02-30','09:00'],['2026-11-21','08:59'],['2026-11-23','25:00']]) {
    Object.assign(record.deliveryDraft.appointment,{date:day,time:hour}); assert.throws(build);
  }
  for (const day of ['2026-03-29','2026-10-25']) {
    Object.assign(record.deliveryDraft.appointment,{date:day,time:'02:30'});
    assert.throws(() => build(new Date('2026-01-01T12:00:00Z')),/Zeitumstellung/);
  }
  record.deliveryDraft.appointment = undefined;
  assert.equal(build().event.state,'not_requested');
  record.title = 'Latest';assert.throws(build,/Wort TEST/);
  record.title = 'TEST';record.nextAction = 'X'.repeat(300);assert.equal(build().plannerTitle,'TEST');
  record.nextAction = 'X'.repeat(4001);assert.throws(build,/zu lang/);
  record.nextAction = 'ok';record.sourceUrl = 'https://example.org';assert.throws(build,/eigenen/);
});

test('existing v19 rows still support original reservations, search recovery, IDs and feedback', async () => {
  const {db,sql} = setup();
  try {
    await approve(db);
    const pilot = {recordId:id,approvedAt:time.toISOString(),due:testRecord.due,
      plannerTitle:'TEST Empfang – Eingang prüfen. [PIA-' + id + ']',eventSubject:'TEST Empfang [PIA-' + id + ']',
      task:{state:'pending'},event:{state:'pending'},feedback:null,
      appointment:{startUtc:'2026-11-23T08:00:00.000Z',endUtc:'2026-11-23T08:15:00.000Z'}};
    sql.prepare('UPDATE ceo_pia_pilots SET data=? WHERE record_id=?').run(JSON.stringify(pilot),id);
    const change = (revision, action, part, extra = {}) => changePilot(db,{recordId:id,expectedRevision:revision,action,part,...extra},after);
    await assert.rejects(changePilot(db,{recordId:id,expectedRevision:1,action:'reserve',part:'task'},new Date('2026-11-24T08:00:00Z')));
    const results = await Promise.allSettled([change(1,'reserve','task'),change(1,'reserve','task')]);
    assert.equal(results.filter(r => r.status === 'fulfilled').length,1);
    await assert.rejects(change(2,'reserve','task'));
    await change(2,'uncertain','task');await assert.rejects(change(3,'reserve','task'));
    await assert.rejects(change(3,'reserve','event'));
    const task = {title:pilot.plannerTitle,id:'task-id',assigneeIds:[piaId],planId:'PrliDqmamUSTP9gD83h1hZgAE3Bf',
      bucketId:'Xq_cpdwOXUOZV8XBB2UZ0ZgAPVR4',dueUtc:'2026-11-23T22:59:59.000Z',percentComplete:0,
      observedAt:'2026-11-21T08:00:50Z'};
    for (const bad of [{assigneeIds:[piaId,'someone']},{planId:'wrong'},{bucketId:'wrong'},{dueUtc:'2026-11-23T00:00:00Z'}])
      await assert.rejects(change(3,'observe','task',{...task,...bad}));
    await change(3,'observe','task',task);
    await assert.rejects(changePilot(db,{recordId:id,expectedRevision:4,action:'reserve',part:'event'},new Date('2026-11-23T08:01:00Z')));
    await change(4,'reserve','event');
    const event = {subject:pilot.eventSubject,id:'calendar-id',observedAt:'2026-11-21T08:00:50Z',
      response:'notResponded',organizer:'m.schweighofer@schweighofer.de',attendeeAddresses:['p.schweighofer@schweighofer.de'],
      cancelled:false,startUtc:pilot.appointment.startUtc,endUtc:pilot.appointment.endUtc};
    for (const bad of [{subject:'other'},{cancelled:true},{organizer:'other'},{attendeeAddresses:[...event.attendeeAddresses,'other']}])
      await assert.rejects(change(5,'observe','event',{...event,...bad}));
    const eventRead = await change(5,'observe','event',event);
    assert.equal(eventRead.task.state,'verified');
    assert.equal(eventRead.event.response,'notResponded');
    await assert.rejects(change(6,'observe','task',{...task,percentComplete:100,observedAt:'2026-11-21T08:00:49Z'}));
    await assert.rejects(change(6,'observe','task',{...task,id:'unrelated',observedAt:'2026-11-21T08:00:51Z'}));
    const done = await change(6,'observe','task',{...task,percentComplete:100,observedAt:'2026-11-21T08:00:51Z'});
    assert.equal(done.task.id,'task-id');assert.equal(done.task.percentComplete,100);
    const feedback = {senderId:piaId,sourceId:'message-id',text:'Angekommen.',observedAt:'2026-11-21T08:00:58Z'};
    await assert.rejects(change(7,'feedback',undefined,{...feedback,text:' '}));
    await assert.rejects(change(7,'feedback',undefined,{...feedback,senderId:'martin'}));
    const final = await change(7,'feedback',undefined,feedback);
    assert.equal(final.revision,8);assert.equal(final.feedback.text,'Angekommen.');
    assert.equal((await change(8,'feedback',undefined,feedback)).revision,8);
    assert.throws(() => applyReceipt(final,{action:'feedback',...feedback,text:'Different.'},after));
    const renamed = {...event,subject:'Handytest im Team',observedAt:'2026-11-21T08:00:59Z'};
    for (const bad of [{id:'another-event'},{subject:' '},{cancelled:true},{organizer:'other'},
      {attendeeAddresses:[]},{startUtc:'2026-11-23T09:00:00Z'},{endUtc:'2026-11-23T10:00:00Z'}])
      await assert.rejects(change(8,'observe','event',{...renamed,...bad}));
    await change(8,'observe','event',renamed);
    const confirmed = await change(9,'observe','event',{...renamed,response:'accepted',observedAt:after.toISOString()});
    assert.equal(confirmed.eventSubject,pilot.eventSubject);
    assert.equal(confirmed.event.subject,renamed.subject);
    assert.equal(confirmed.event.response,'accepted');
    assert.equal((await readPilot(db,id,'martin')).event.id,event.id);
  } finally {sql.close();}
});

test('thread delivery binds original create receipts and accepts only Pia on the exact root', async () => {
  const {db,sql} = setup();
  try {
    let pilot = await approve(db);
    const channel = '19:tyyGB0kM0Dn1G6LnxniH-jPgUTzeVFn7X9j7gehZocU1@thread.tacv2';
    const team = '1f17860c-eae3-4860-b28d-82dee7e0b9c9';
    const martin = '5cb8dcff-593c-4477-b878-180cf97f47cb';
    const when = new Date('2026-11-21T08:01:00Z');
    const stamp = () => when.toISOString();
    const change = async (action,part,fields = {}) => {
      pilot = await changePilot(db,{recordId:id,expectedRevision:pilot.revision,action,part,...fields},when);
      return pilot;
    };
    const task = {id:'task',title:pilot.plannerTitle,bucketId:'Xq_cpdwOXUOZV8XBB2UZ0ZgAPVR4',
      planId:'PrliDqmamUSTP9gD83h1hZgAE3Bf',assigneeIds:[piaId],percentComplete:0,
      dueUtc:'2026-11-23T22:59:59.000Z',observedAt:stamp()};
    await assert.rejects(change('reserve','thread'));
    await change('reserve','task');
    await assert.rejects(change('observe','task',task));
    await change('created','task',{id:'task'});
    const revision = pilot.revision;
    await change('created','task',{id:'task'});assert.equal(pilot.revision,revision);
    await assert.rejects(change('created','task',{id:'lookalike'}));
    await change('observe','task',task);
    await assert.rejects(change('reserve','event'));
    await change('reserve','thread');
    await change('uncertain','thread');await assert.rejects(change('reserve','thread'));
    await change('created','thread',{id:'123'});
    const thread = {id:'123',subject:pilot.threadSubject,bodyText:pilot.threadBody,teamId:team,channelId:channel,
      senderId:martin,replyToId:null,webUrl:'https://teams.cloud.microsoft/l/message/'+encodeURIComponent(channel)+'/123',
      observedAt:stamp()};
    for (const bad of [{id:'124'},{bodyText:'andere Aufgabe'},{subject:'andere Aufgabe'},{senderId:piaId},{channelId:'anderer'},
      {teamId:'anderes'},{replyToId:'123'},{webUrl:thread.webUrl.replace('/123','/124')},{webUrl:thread.webUrl+'?groupId=another'},
      {webUrl:thread.webUrl.replace('teams.cloud.microsoft','example.org')}])
      await assert.rejects(change('observe','thread',{...thread,...bad}));
    await change('observe','thread',thread);
    await change('reserve','event');await change('created','event',{id:'event'});
    const event = {id:'event',subject:pilot.eventSubject,bodyText:pilot.eventBody,cancelled:false,
      startUtc:pilot.appointment.startUtc,endUtc:pilot.appointment.endUtc,response:'accepted',
      organizer:'m.schweighofer@schweighofer.de',attendeeAddresses:['p.schweighofer@schweighofer.de'],observedAt:stamp()};
    await assert.rejects(change('observe','event',{...event,bodyText:'Bitte Planner öffnen ...'}));
    await change('observe','event',event);
    when.setUTCMinutes(2);
    await assert.rejects(change('observe','event',{...event,subject:'Umbenannt',observedAt:stamp()}));
    const context = {sourceId:'reply',threadId:'123',senderId:piaId,observedAt:stamp()};
    const reply = {...context,kind:'reply',text:'Erledigt'};
    for (const bad of [{threadId:'another'},{senderId:martin},{sourceId:'123'},{text:'Ist es erledigt?'},
      {text:'Nicht erledigt'},{kind:'reaction',reactionType:'like'},{kind:'reaction',sourceId:'123',reactionType:'heart'}])
      await assert.rejects(change('completion',undefined,{...reply,...bad}));
    await assert.rejects(change('feedback',undefined,{...context,threadId:'another',text:'Frage'}));
    await change('feedback',undefined,{...context,text:'Wo ist die Unterlage?'});
    const before = pilot;
    const reacted = applyReceipt(before,{action:'completion',...context,sourceId:'123',kind:'reaction',reactionType:'like'},when);
    assert.equal(reacted.completion.kind,'reaction');
    await change('completion',undefined,reply);
    assert.equal(pilot.completion.kind,'reply');assert.equal(pilot.task.percentComplete,0);
    const signaled = pilot.revision;
    await change('completion',undefined,reply);assert.equal(pilot.revision,signaled);
    await change('observe','task',{...task,observedAt:stamp(),percentComplete:100});
    assert.equal(pilot.completion.confirmedAt,stamp());
    when.setUTCMinutes(3);
    await change('observe','task',{...task,observedAt:stamp(),percentComplete:0});
    assert.equal(pilot.task.percentComplete,0);assert.ok(pilot.completion.confirmedAt);
    const second = await approve(db,other);
    const reserved = await changePilot(db,{recordId:other,expectedRevision:second.revision,action:'reserve',part:'task'},when);
    await assert.rejects(changePilot(db,{recordId:other,expectedRevision:reserved.revision,action:'created',part:'task',id:'task'},when));
  } finally {sql.close();}
});
