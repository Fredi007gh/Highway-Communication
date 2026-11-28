'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import type {ReactNode} from 'react';
import {today, type DeliveryDraft, type Item} from '../lib/management';
import {formatPilotThreadBody} from '../lib/pia-pilot-message.mjs';

type DeliveryState = 'pending' | 'reserved' | 'uncertain' | 'verified';
type ResponseStatus = 'none' | 'notResponded' | 'tentativelyAccepted' | 'accepted' | 'declined';
type DeliveryResult = {state:DeliveryState; id?:string; observedAt?:string};
type Pilot = {
  recordId:string; revision:number; draftRevision:number; approvedAt:string; updatedAt:string;
  title:string; instruction:string; due:string; appointment:DeliveryDraft['appointment'] | null;
  task:DeliveryResult & {percentComplete?:number};
  event:Omit<DeliveryResult,'state'> & {state:DeliveryState | 'not_requested'; response?:ResponseStatus};
  workflow?:'teams-thread-v1'; threadSubject?:string; threadBody?:string;
  thread?:DeliveryResult & {webUrl?:string};
  completion?:{kind:'reaction'|'reply'; observedAt:string; confirmedAt?:string} | null;
  feedback:{text:string; sourceId:string; observedAt:string} | null;
};

const responses:Record<ResponseStatus,string> = {
  none:'Antwort ausstehend', notResponded:'Antwort ausstehend', accepted:'Zugesagt',
  tentativelyAccepted:'Mit Vorbehalt zugesagt', declined:'Abgesagt',
};
const deliveryStates:Record<DeliveryState | 'not_requested',string> = {
  pending:'Zur Verarbeitung vorgemerkt', reserved:'In Bearbeitung', uncertain:'Ergebnis unklar – Rückprüfung erforderlich',
  verified:'In Microsoft bestätigt', not_requested:'Keine Einladung vorgesehen',
};
const berlinClock = new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const showDate = (iso:string) => iso.split('-').reverse().join('.');

function checkDraft(item:Item) {
  if (item.sourceId || item.sourceUrl || item.referenceOnly) return 'Für den Pilot ist ein eigener Testentwurf erforderlich.';
  if (!/\bTEST\b/i.test(item.title)) return 'Ergänze im Titel das Wort „TEST“.';
  if (!item.nextAction?.trim()) return 'Ergänze den Arbeitsauftrag für Pia.';
  const now = new Date();
  const day = today();
  if (!item.due || item.due < day) return 'Wähle eine aktuelle oder zukünftige Fälligkeit.';
  const date = item.deliveryDraft?.appointment;
  if (!date) return '';
  if (!date.date || !date.time || date.date < day || (date.date === day && date.time <= berlinClock.format(now))) {
    return 'Wähle für die Einladung einen zukünftigen Termin.';
  }
  if (date.date > item.due) return 'Der Termin muss spätestens am Fälligkeitstag stattfinden.';
  return '';
}

function verifiedThreadLink(thread:Pilot['thread']) {
  if (thread?.state !== 'verified' || !thread.webUrl) return null;
  try {
    const url = new URL(thread.webUrl);
    return url.protocol === 'https:' && ['teams.microsoft.com','teams.cloud.microsoft'].includes(url.hostname)
      && url.pathname.startsWith('/l/message/') ? url.href : null;
  } catch {
    return null;
  }
}

function taskStatus(task:Pilot['task']) {
  if (task.state !== 'verified') return deliveryStates[task.state];
  if (task.percentComplete === 100) return 'Erledigt';
  if (task.percentComplete === 0) return 'Offen';
  return typeof task.percentComplete === 'number' ? task.percentComplete+' % erledigt' : 'Fortschritt ausstehend';
}

function statusTime(value:string) {
  return new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',dateStyle:'short',timeStyle:'short'}).format(new Date(value));
}

function ThreadPreview({title,body,example}:{title:string;body:string;example:boolean}) {
  const panel = useRef<HTMLDetailsElement>(null);
  useEffect(()=>{
    if (window.location.hash !== '#pia-auftragsvorschau' || !panel.current) return;
    panel.current.open = true;
    panel.current.scrollIntoView({block:'start'});
  },[]);

  return <details id="pia-auftragsvorschau" className="pilot-thread-preview" ref={panel}>
    <summary>{example ? 'So sieht der nächste Auftrag für Pia aus' : 'Teams-Beitrag ansehen'}</summary>
    {example && <p className="hint">Beispiel für den nächsten Test</p>}
    <article aria-label="Vorschau des Teams-Beitrags">
      <strong>{title}</strong>
      <p>{body}</p>
    </article>
  </details>;
}

export function PiaPilotHandoff({item,onEdit,martin}:{item:Item;onEdit:()=>void;martin:ReactNode}) {
  const [pilot,setPilot] = useState<Pilot|null>(null);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const submitting = useRef(false);
  const pilotDraft = item.deliveryDraft?.recipient === 'pia-test';

  const load = useCallback(async (signal?:AbortSignal) => {
    setLoading(true);
    try {
      const response = await fetch('/api/pia-pilot?recordId='+encodeURIComponent(item.id),{cache:'no-store',signal});
      if (!response.ok) throw Error();
      const data = await response.json() as {pilot:Pilot|null;error?:string};
      if (data.pilot !== null && data.pilot?.recordId !== item.id) throw Error();
      setPilot(data.pilot);
      setError('');
    } catch {
      if (!signal?.aborted) setError('Der Pilotstatus konnte nicht geladen werden. Bitte aktualisiere den Status.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  },[item.id]);

  useEffect(()=>{
    const controller = new AbortController();
    void load(controller.signal);
    return ()=>controller.abort();
  },[load]);

  async function release() {
    if (submitting.current || pilot || error || !pilotDraft) return;
    submitting.current = true;
    setBusy(true);
    try {
      const response = await fetch('/api/pia-pilot',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({recordId:item.id,revision:item.revision,approved:true,workflow:'teams-thread-v1'}),
      });
      const data = await response.json() as {pilot:Pilot|null;error?:string};
      if (!response.ok || data.pilot?.recordId !== item.id) {
        throw Error(data.error || 'Freigabe unbestätigt. Bitte aktualisiere den Status.');
      }
      setPilot(data.pilot);
      setError('');
    } catch (e) {
      setError(e instanceof Error && !(e instanceof TypeError) ? e.message : 'Freigabe unbestätigt. Bitte aktualisiere den Status.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  if (loading && !pilot) return <section className="planner-handoff" role="status">Übergabestatus wird geladen …</section>;
  if (!pilot && !pilotDraft) return <>{martin}</>;

  const appointment = pilot ? pilot.appointment : item.deliveryDraft?.appointment;
  const due = pilot ? pilot.due : item.due;
  const problem = pilot ? '' : checkDraft(item);
  const teamsPilot = pilot?.workflow === 'teams-thread-v1';
  const threadUrl = verifiedThreadLink(pilot?.thread);
  const legacy = !!pilot && !teamsPilot;
  const previewTitle = legacy ? 'TEST – Öffnungszeiten am Eingang' : (pilot?.threadSubject ?? item.title);
  const previewBody = pilot?.threadBody ?? formatPilotThreadBody(
    legacy ? 'Bitte prüfe, ob die Öffnungszeiten am Eingang gut lesbar sind.' : (item.nextAction ?? ''),
    due, appointment,
  );
  return <section className="planner-handoff">
    <h3>{pilot && !teamsPilot ? 'Bisheriger Testauftrag für Pia' : 'Auftrag für Pia in Teams'}</h3>
    {legacy && <p>Dieser Test lief über Planner, Outlook und Teams.</p>}
    {previewTitle && <ThreadPreview example={legacy} title={previewTitle} body={previewBody}/>}
    <dl className="handoff-review">
      <div><dt>Auftrag</dt><dd>{pilot ? pilot.title : item.title}</dd></div>
      <div><dt>Arbeitsauftrag</dt><dd className="preserve-lines">{(pilot ? pilot.instruction : item.nextAction) || 'Bitte ergänzen'}</dd></div>
      <div><dt>Fällig am</dt><dd>{due ? showDate(due) : 'Bitte ergänzen'}</dd></div>
      {appointment && <div><dt>Kalendertermin mit Pia</dt><dd>{showDate(appointment.date)} um {appointment.time} Uhr · {appointment.durationMinutes} Minuten</dd></div>}
    </dl>
    {pilot ? <>
      <dl className="handoff-review" aria-live="polite">
        {teamsPilot && pilot.thread && <div><dt>Beitrag in „Mein Bereich – Pia“</dt><dd>{pilot.thread.state === 'verified' ? 'Veröffentlicht' : deliveryStates[pilot.thread.state]}{threadUrl && <> · <a href={threadUrl} target="_blank" rel="noreferrer">Beitrag öffnen</a></>}</dd></div>}
        <div><dt>{teamsPilot ? 'Aufgabenstatus' : 'Planner-Aufgabe'}</dt><dd>{taskStatus(pilot.task)}</dd></div>
        {teamsPilot && pilot.completion && <div><dt>Pias Erledigtmeldung</dt><dd>{statusTime(pilot.completion.observedAt)} Uhr{!pilot.completion.confirmedAt && ' · Abgleich mit Planner ausstehend'}</dd></div>}
        {pilot.event.state !== 'not_requested' && <div><dt>Outlook-Einladung</dt><dd>{pilot.event.state === 'verified' ? (pilot.event.response ? responses[pilot.event.response] : 'Antwortstatus ausstehend') : deliveryStates[pilot.event.state]}</dd></div>}
        {(pilot.feedback || !teamsPilot) && <div><dt>{teamsPilot ? 'Pias Nachricht zum Auftrag' : 'Pias Rückmeldung'}</dt><dd className="preserve-lines">{pilot.feedback ? pilot.feedback.text+' · '+statusTime(pilot.feedback.observedAt)+' Uhr' : 'Noch keine Rückmeldung erfasst'}</dd></div>}
      </dl>
      <p className="hint">Freigegeben am {statusTime(pilot.approvedAt)} Uhr. Letzte Änderung am {statusTime(pilot.updatedAt)} Uhr.</p>
    </> : <>
      <p>Pia erhält den Auftrag in ihrem privaten Teams-Kanal „Mein Bereich – Pia“.</p>
      {problem && <p className="hint">{problem}</p>}
      <button className="primary" type="button" disabled={busy || loading || !!error || !!problem || !item.revision} onClick={release}>
        {busy ? 'Freigabe wird gespeichert …' : appointment ? 'Auftrag mit Termin freigeben' : 'Auftrag freigeben'}
      </button>
      <button type="button" disabled={busy} onClick={onEdit}>Auftrag bearbeiten</button>
      <p className="hint">Der nächste Prüflauf stellt den freigegebenen Auftrag zu.</p>
    </>}
    {error && <p role="alert">{error}</p>}
    {(error || pilot) && <button type="button" disabled={busy || loading} onClick={()=>void load()}>{loading ? 'Wird aktualisiert …' : 'Status aktualisieren'}</button>}
  </section>;
}
