import {berlinEndOfDay} from './bridge-client.mjs';
import {formatPilotThreadBody} from './pia-pilot-message.mjs';

// Owner-private TEST outbox. The external worker performs Microsoft operations separately.
const piaId = 'ef5f794b-6fc0-44f0-ab27-fe5ec635ba2c';
const pilotPlanId = 'PrliDqmamUSTP9gD83h1hZgAE3Bf';
const pilotBucketId = 'Xq_cpdwOXUOZV8XBB2UZ0ZgAPVR4';
const pilotTeamId = '1f17860c-eae3-4860-b28d-82dee7e0b9c9';
const pilotChannelId = '19:tyyGB0kM0Dn1G6LnxniH-jPgUTzeVFn7X9j7gehZocU1@thread.tacv2';
const martinId = '5cb8dcff-593c-4477-b878-180cf97f47cb';
const teamsWorkflow = 'teams-thread-v1';
const martinEmail = 'm.schweighofer@schweighofer.de';
const piaEmail = 'p.schweighofer@schweighofer.de';
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const berlin = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

export class PilotError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

function requireCondition(ok, message, status = 400) {
  if (!ok) throw new PilotError(message, status);
}

export function checkRecordId(id) {
  requireCondition(typeof id === 'string' && uuid.test(id), 'Ungültige Testfall-Kennung.');
}

function textValue(value, max, name) {
  requireCondition(typeof value === 'string' && value.trim().length > 0 && value.length <= max,
    name + ' fehlt oder ist zu lang.');
  return value.trim();
}

function validDate(day) {
  return typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    new Date(day + 'T12:00:00Z').toJSON()?.slice(0, 10) === day;
}

function berlinAppointment(value, due, now) {
  if (value === undefined) return null;
  requireCondition(value && validDate(value.date) && typeof value.time === 'string' &&
    /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value.time) && Number.isInteger(value.durationMinutes) &&
    value.durationMinutes >= 5 && value.durationMinutes <= 480, 'Terminangaben prüfen.');
  const local = value.date + ' ' + value.time;
  const localEpoch = Date.parse(value.date + 'T' + value.time + ':00Z');
  const times = [60,120].map(offset => localEpoch - offset * 60000)
    .filter(epoch => berlin.format(epoch) === local);
  requireCondition(times.length === 1, 'Terminzeit ist wegen der Zeitumstellung nicht eindeutig oder existiert nicht.');
  const start = times[0], end = start + value.durationMinutes * 60000;
  requireCondition(start > now.getTime(), 'Bitte einen zukünftigen Termin wählen.');
  requireCondition(berlin.format(end - 1).slice(0,10) <= due, 'Der Termin endet nach der Aufgabenfrist.');
  return {date:value.date,time:value.time,durationMinutes:value.durationMinutes,
    startUtc:new Date(start).toISOString(),endUtc:new Date(end).toISOString()};
}

export function pilotSnapshot(record, recordId, draftRevision, now = new Date()) {
  checkRecordId(recordId);
  requireCondition(record.id === recordId && record.deliveryDraft?.recipient === 'pia-test' &&
    !record.sourceId && !record.sourceUrl && !record.referenceOnly && !record.latestSource &&
    !record.manualOverride && record.kind === 'Aufgabe' && record.status !== 'Erledigt',
    'Nur einen eigenen, offenen TEST-Auftrag für Pia freigeben.');
  const title = textValue(record.title, 250, 'Titel');
  requireCondition(/(?:^|[^\p{L}\p{N}])TEST(?:$|[^\p{L}\p{N}])/iu.test(title),
    'Der Titel muss das eigene Wort TEST enthalten.');
  const instruction = textValue(record.nextAction, 4000, 'Arbeitsauftrag');
  requireCondition(validDate(record.due) && record.due >= berlin.format(now).slice(0,10),
    'Bitte eine aktuelle oder zukünftige Aufgabenfrist wählen.');
  const appointment = berlinAppointment(record.deliveryDraft.appointment, record.due, now);
  return {recordId,draftRevision,workflow:teamsWorkflow,title,instruction,due:record.due,appointment,
    plannerTitle:title,threadSubject:title,threadBody:formatPilotThreadBody(instruction,record.due,appointment),eventSubject:title,
    eventBody:'Dein Auftrag steht in Teams im Kanal „Mein Bereich – Pia“.',thread:{state:'pending'},
    task:{state:'pending'},event:{state:appointment ? 'pending' : 'not_requested'},feedback:null,completion:null,
    approvedAt:now.toISOString(),updatedAt:now.toISOString()};
}

const bootstrap = [
  'CREATE TABLE IF NOT EXISTS ceo_pia_pilots (record_id TEXT PRIMARY KEY NOT NULL, owner TEXT NOT NULL, revision INTEGER NOT NULL, data TEXT NOT NULL)',
  `CREATE TRIGGER IF NOT EXISTS ceo_block_martin_after_pia BEFORE INSERT ON ceo_task_handoffs
   WHEN EXISTS (SELECT 1 FROM ceo_pia_pilots WHERE record_id=NEW.record_id)
   BEGIN SELECT RAISE(ABORT, 'Pia pilot already approved'); END`,
];
export async function ensurePiaPilotTable(db) {
  await db.batch(bootstrap.map(sql => db.prepare(sql)));
}

async function tableExists(db) {
  return Boolean(await db.prepare("SELECT 1 AS found FROM sqlite_master WHERE type='table' AND name='ceo_pia_pilots'").first());
}

function decode(row) {
  return row ? {...JSON.parse(row.data),revision:row.revision} : null;
}

export async function readPilot(db, recordId, owner) {
  checkRecordId(recordId);
  if (!(await tableExists(db))) return null;
  const sql = 'SELECT data,revision FROM ceo_pia_pilots WHERE record_id=?' + (owner ? ' AND owner=?' : '');
  const params = owner ? [recordId,owner] : [recordId];
  return decode(await db.prepare(sql).bind(...params).first());
}

export async function listPilots(db, after = '') {
  if (after) checkRecordId(after);
  if (!(await tableExists(db))) return {pilots:[],nextCursor:null};
  const {results} = await db.prepare('SELECT data,revision FROM ceo_pia_pilots WHERE record_id>? ORDER BY record_id LIMIT 51')
    .bind(after).all();
  const pilots = results.slice(0,50).map(decode);
  return {pilots,nextCursor:results.length > 50 ? pilots[49].recordId : null};
}

export async function approvePilot(db, owner, request, now = new Date()) {
  requireCondition(owner && request?.approved === true && Number.isSafeInteger(request.revision) &&
    request.revision > 0, 'Gespeicherten Entwurf ausdrücklich freigeben.');
  const id = request.recordId;
  checkRecordId(id);
  await ensurePiaPilotTable(db);
  const prior = await readPilot(db,id,owner);
  if (prior) return prior;
  requireCondition(request.workflow === teamsWorkflow,
    'Die Zustellung an Pia wurde vereinfacht. Bitte lade den Leitstand neu und prüfe die Vorschau vor der Freigabe.',409);
  const row = await db.prepare('SELECT data,revision FROM ceo_records WHERE id=? AND owner=?').bind(id,owner).first();
  requireCondition(row && row.revision === request.revision,'Entwurf inzwischen geändert. Bitte neu laden.',409);
  const record = JSON.parse(row.data);
  const pilot = pilotSnapshot(record,id,row.revision,now);
  // The INSERT checks all mutable predicates in the same SQLite write transaction as the reservation.
  const result = await db.prepare(`INSERT INTO ceo_pia_pilots(record_id,owner,revision,data)
    SELECT id,owner,1,? FROM ceo_records WHERE id=? AND owner=? AND revision=?
    AND NOT EXISTS (SELECT 1 FROM ceo_task_handoffs WHERE record_id=?)
    AND NOT EXISTS (SELECT 1 FROM ceo_imported_records WHERE id=?)
    AND NOT EXISTS (SELECT 1 FROM ceo_sync_snapshot, json_each(ceo_sync_snapshot.data,'$.records') entries
                    WHERE json_extract(entries.value,'$.id')=?)
    ON CONFLICT(record_id) DO NOTHING RETURNING data,revision`)
    .bind(JSON.stringify(pilot),id,owner,row.revision,id,id,id).first();
  const saved = decode(result) || await readPilot(db,id,owner);
  requireCondition(saved, 'Keine Freigabe. Der Fall wurde bereits übergeben, importiert oder inzwischen bearbeitet.',409);
  return saved;
}

function observationTime(value, earliest, previous, now) {
  requireCondition(typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value) &&
    Number.isFinite(Date.parse(value)), 'UTC-Zeitpunkt der Rückprüfung fehlt.');
  const epoch = Date.parse(value);
  requireCondition(epoch >= Date.parse(earliest) && epoch <= now.getTime() + 60000,
    'Zeitpunkt außerhalb des Pilotzeitraums.');
  requireCondition(!previous || epoch > Date.parse(previous),'Rückmeldung inzwischen aktualisiert.',409);
  return new Date(epoch).toISOString();
}

const rsvpValues = ['none','notResponded','tentativelyAccepted','accepted','declined'];

// Teams and Outlook may represent paragraph breaks differently on readback.
function sameDisplayText(actual, expected) {
  return typeof actual === 'string' && actual.trim().replace(/\s+/gu,' ') === expected.trim().replace(/\s+/gu,' ');
}

function messageLink(value, messageId) {
  try {
    const link = new URL(value);
    const path = link.pathname.split('/').map(decodeURIComponent);
    const group = link.searchParams.get('groupId');
    const parent = link.searchParams.get('parentMessageId');
    if (link.protocol === 'https:' && !link.username && !link.password && !link.port &&
        ['teams.microsoft.com','teams.cloud.microsoft'].includes(link.hostname) &&
        path.length === 5 && path[1] === 'l' && path[2] === 'message' && path[3] === pilotChannelId &&
        path[4] === messageId && (!group || group === pilotTeamId) && (!parent || parent === messageId)) return link.href;
  } catch { /* Handle missing or malformed Microsoft links like any other mismatch. */ }
  throw new PilotError('Der Link führt nicht zum bestätigten Auftragsbeitrag.');
}

function requirePiaThread(current, changes) {
  requireCondition(current.workflow === teamsWorkflow && current.thread?.state === 'verified' &&
    changes.threadId === current.thread.id && changes.senderId === piaId,
    'Nur Pias Antwort oder Reaktion auf den bestätigten Auftragsbeitrag übernehmen.');
}

function acceptCompletion(current, changes, now) {
  requirePiaThread(current,changes);
  const {kind,threadId} = changes;
  const sourceId = textValue(changes.sourceId,512,'Nachrichtenkennung');
  const isReply = kind === 'reply' && sourceId !== threadId && typeof changes.text === 'string' &&
    changes.text.trim().toLowerCase() === 'erledigt';
  const isLike = kind === 'reaction' && sourceId === threadId && changes.reactionType === 'like';
  requireCondition(isReply || isLike,'Zur Erledigung ist Pias 👍 am Auftragsbeitrag oder ihre Antwort „Erledigt“ erforderlich.');
  const observedAt = observationTime(changes.observedAt,current.thread.reservedAt,null,now);
  if (current.completion) return current;
  return {...current,updatedAt:now.toISOString(),completion:{kind,threadId,sourceId,observedAt}};
}

export function applyReceipt(current, changes, now = new Date()) {
  const {action,part} = changes;
  const updated = {...current,updatedAt:now.toISOString()};
  const isTeams = current.workflow === teamsWorkflow;
  if (action === 'completion') return acceptCompletion(current,changes,now);
  if (action === 'feedback') {
    requireCondition(changes.senderId === piaId, 'Nur nachgewiesene Rückmeldungen von Pia übernehmen.');
    const sourceId = textValue(changes.sourceId, 512, 'Nachrichtenkennung');
    const text = textValue(changes.text, 2000, 'Rückmeldung');
    if (isTeams) {
      requirePiaThread(current,changes);
      requireCondition(sourceId !== current.thread.id && text.toLowerCase() !== 'erledigt',
        'Eine eigenständige Rückfrage im Auftragsbeitrag angeben.');
    }
    if (current.feedback?.sourceId === sourceId) {
      requireCondition(current.feedback.text === text, 'Die bestehende Nachricht weicht ab.',409);
      return current;
    }
    requireCondition(current.task.state === 'verified' || current.event.state === 'verified',
      'Vor der ersten bestätigten Zustellung gibt es keine Pilotrückmeldung.',409);
    const observedAt = observationTime(changes.observedAt,isTeams ? current.thread.reservedAt : current.approvedAt,
      current.feedback?.observedAt,now);
    return {...updated,feedback:{sourceId,text,observedAt}};
  }
  requireCondition(part === 'event' || part === 'task' || (isTeams && part === 'thread'),'Unbekannter Zustellschritt.');
  const old = current[part];
  if (action === 'reserve') {
    requireCondition(old.state === 'pending','Zustellschritt bereits beansprucht oder nicht angefordert.',409);
    requireCondition(current.due >= berlin.format(now).slice(0,10) &&
      (!current.appointment || Date.parse(current.appointment.startUtc) > now.getTime()),
      'Die Aufgabenfrist oder der vorgesehene Termin ist abgelaufen. Keine neue Zustellung.',409);
    if (part !== 'task') requireCondition(current.task.state === 'verified','Zuerst die Planner-Aufgabe bestätigen.',409);
    if (isTeams && part === 'event') requireCondition(current.thread.state === 'verified',
      'Vor der Einladung zuerst den Auftragsbeitrag bestätigen.',409);
    return {...updated,[part]:{state:'reserved',reservedAt:now.toISOString()}};
  }
  if (action === 'created') {
    requireCondition(isTeams && ['reserved','uncertain','verified'].includes(old.state),
      'Keine reservierte Zustellung für diesen Erstellungsbeleg.',409);
    const id = textValue(changes.id,1024,'Microsoft-Kennung');
    requireCondition(!old.id || old.id === id,'Microsoft-Kennung darf nicht ersetzt werden.',409);
    if (old.id) return current;
    return {...updated,[part]:{...old,id}};
  }
  if (action === 'uncertain') {
    requireCondition(old.state === 'reserved','Nur reservierte Zustellungen als unklar markieren.',409);
    return {...updated,[part]:{...old,state:'uncertain'}};
  }
  requireCondition(action === 'observe','Unbekannte Pilotaktion.');
  requireCondition(['reserved','uncertain','verified'].includes(old.state),'Kein Zustellversuch vorhanden.',409);
  const id = textValue(changes.id, 1024, 'Microsoft-Kennung');
  requireCondition(!old.id || old.id === id,'Microsoft-Kennung darf nicht ersetzt werden.',409);
  if (isTeams) requireCondition(old.id === id,'Die bei der Erstellung erhaltene Microsoft-Kennung fehlt.',409);
  const observedAt = observationTime(changes.observedAt,isTeams ? old.reservedAt : current.approvedAt,
    old.observedAt,now);
  let observation;
  if (part === 'task') {
    requireCondition(changes.title === current.plannerTitle && changes.planId === pilotPlanId &&
      changes.bucketId === pilotBucketId && Array.isArray(changes.assigneeIds) &&
      changes.assigneeIds.length === 1 && changes.assigneeIds[0] === piaId &&
      typeof changes.dueUtc === 'string' && Date.parse(changes.dueUtc) === Date.parse(berlinEndOfDay(current.due)) &&
      Number.isInteger(changes.percentComplete) && changes.percentComplete >= 0 && changes.percentComplete <= 100,
      'Plan, Bucket, Titel, Fälligkeit, alleinige Zuständigkeit und Fortschritt prüfen.');
    observation = {percentComplete:changes.percentComplete};
    if (current.completion && !current.completion.confirmedAt && changes.percentComplete === 100 &&
        Date.parse(observedAt) >= Date.parse(current.completion.observedAt))
      updated.completion = {...current.completion,confirmedAt:observedAt};
  } else if (part === 'thread') {
    requireCondition(changes.teamId === pilotTeamId && changes.channelId === pilotChannelId &&
      changes.senderId === martinId && changes.replyToId === null && changes.subject === current.threadSubject &&
      sameDisplayText(changes.bodyText,current.threadBody), 'Ziel, Absender und Inhalt des Auftragsbeitrags prüfen.');
    observation = {webUrl:messageLink(changes.webUrl,id)};
  } else {
    const appointment = current.appointment;
    // The first readback binds the original invitation. Later its organizer may rename that same legacy event.
    const linkedLegacyEvent = current.workflow === undefined && old.state === 'verified' && old.id === id;
    const subject = textValue(changes.subject,1024,'Kalenderbetreff');
    requireCondition(appointment && (linkedLegacyEvent || changes.subject === current.eventSubject) && changes.cancelled === false &&
      typeof changes.organizer === 'string' && changes.organizer.toLowerCase() === martinEmail &&
      Array.isArray(changes.attendeeAddresses) && changes.attendeeAddresses.length === 1 &&
      typeof changes.attendeeAddresses[0] === 'string' && changes.attendeeAddresses[0].toLowerCase() === piaEmail &&
      typeof changes.startUtc === 'string' && Date.parse(changes.startUtc) === Date.parse(appointment.startUtc) &&
      typeof changes.endUtc === 'string' && Date.parse(changes.endUtc) === Date.parse(appointment.endUtc) &&
      (!isTeams || sameDisplayText(changes.bodyText,current.eventBody)) &&
      rsvpValues.includes(changes.response),'Kalenderrückprüfung stimmt nicht mit der Einladung überein.');
    observation = {subject,response:changes.response};
  }
  return {...updated,[part]:{...old,state:'verified',id,observedAt,...observation}};
}

export async function changePilot(db, changes, now = new Date()) {
  requireCondition(changes && Number.isSafeInteger(changes.expectedRevision) && changes.expectedRevision > 0,
    'Gültigen Versionsstand angeben.');
  const current = await readPilot(db,changes.recordId);
  requireCondition(current,'Pilotfall nicht gefunden.',404);
  requireCondition(current.revision === changes.expectedRevision,'Pilot inzwischen geändert. Neu lesen.',409);
  const next = applyReceipt(current,changes,now);
  if (next === current) return current;
  const {revision,...data} = next;
  let sql = 'UPDATE ceo_pia_pilots SET data=?,revision=revision+1 WHERE record_id=? AND revision=?';
  const params = [JSON.stringify(data),current.recordId,revision];
  if (changes.action === 'created') {
    // Two approved orders may have the same human-readable title. Never reuse a provider object.
    sql += ' AND NOT EXISTS (SELECT 1 FROM ceo_pia_pilots other WHERE other.record_id<>? AND json_extract(other.data,?)=?)';
    params.push(current.recordId,'$.' + changes.part + '.id',data[changes.part].id);
  }
  const result = await db.prepare(sql + ' RETURNING data,revision').bind(...params).first();
  requireCondition(result,'Pilot inzwischen geändert oder Microsoft-Kennung bereits zugeordnet. Neu lesen.',409);
  return decode(result);
}

export const responseHeaders = {'Cache-Control':'private, no-store'};
export function pilotFailure(error) {
  const known = error instanceof PilotError;
  return Response.json({error:known ? error.message : 'Pilotdaten derzeit nicht verfügbar. Status erneut lesen.'},
    {status:known ? error.status : 503,headers:responseHeaders});
}

export async function readJson(request, maxLength) {
  requireCondition(request.headers.get('content-type')?.split(';')[0].toLowerCase() === 'application/json', 'JSON erforderlich.',415);
  requireCondition(Number(request.headers.get('content-length') || 0) <= maxLength, 'Anfrage zu groß.',413);
  const body = await request.text();
  requireCondition(body.length <= maxLength,'Anfrage zu groß.',413);
  try {
    const data = JSON.parse(body);
    requireCondition(data && typeof data === 'object' && !Array.isArray(data),'JSON-Objekt erforderlich.');
    return data;
  } catch { throw new PilotError('Ungültiges JSON-Objekt.'); }
}
