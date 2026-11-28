'use client';
import {deliveryBlockReason} from '../lib/delivery-policy.mjs';
import {useEffect,useState} from 'react';
import type {Item} from '../lib/management';
import {PiaPilotHandoff} from './pia-pilot-handoff';
type HandoffProps = {item:Item;onEdit:()=>void};

export function PlannerHandoff({item,onEdit}:HandoffProps){
 return <PiaPilotHandoff key={item.id + ':' + item.revision} item={item} onEdit={onEdit} martin={<MartinHandoff item={item} onEdit={onEdit}/>}/>;
}

function MartinHandoff({item,onEdit}:HandoffProps){
 const deliveryBlock=deliveryBlockReason(item.deliveryDraft);
 const appointment=item.deliveryDraft?.appointment;
 const title=item.title,instruction=item.nextAction||'',due=item.due||'';
 const [operation,setOperation]=useState<{state:string;taskId?:string}|null>(null),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function refresh(){setLoading(true);try{const r=await fetch('/api/handoffs?recordId='+encodeURIComponent(item.id));if(!r.ok)throw Error();const data:any=await r.json();setOperation(data.operation);setError('');}catch{setError('Übergabestatus nicht verfügbar. Bitte neu laden.');}finally{setLoading(false);}}
 useEffect(()=>{void refresh();},[item.id,item.revision]);
 async function submit(){setBusy(true);setError('');try{const r=await fetch('/api/handoffs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({recordId:item.id,revision:item.revision,approved:true,title,instruction,dueDate:due,sourceUrl:item.sourceUrl||window.location.origin+'/?record='+encodeURIComponent(item.id)})});const data:any=await r.json();if(!r.ok)throw Error(data.error);setOperation(data.operation);}catch(e){setError(e instanceof Error?e.message:'Übergabe unklar. Status neu laden.');}finally{setBusy(false);}}
 const blocked=item.referenceOnly||/planner\.|tasks\.office\.com/i.test(item.sourceUrl||'');
 const missing=[!title.trim()?'Titel':null,!instruction.trim()?'Arbeitsauftrag':null,!due?'Erledigen bis':null].filter(Boolean);
 return <section className="planner-handoff"><h3>Auftrag prüfen und übergeben</h3><p>Vorgesehener Empfänger: <strong>Martin Schweighofer</strong></p><p className="hint">Planner · CEO E-Mails · Keine Weitergabe an Betriebe.</p>{appointment?<p>Geplante Einladung: {appointment.date} um {appointment.time} Uhr · {appointment.durationMinutes} Minuten · Europe/Berlin. Noch nicht versendet.</p>:<p className="hint">Kein Kalendertermin vorgesehen.</p>}
 {loading?<p role="status">Übergabestatus wird geprüft …</p>:operation?<div role="status"><strong>{operation.state==='verified'?'✅ In Planner angelegt und geprüft':operation.state==='verification_required'?'Aufgabe angelegt – Rückprüfung offen':'Übergabe noch nicht abschließend bestätigt'}</strong><p>{operation.state==='verified'?'Der übertragene Auftrag wurde in Planner zurückgelesen. Spätere Änderungen im Leitstand werden noch nicht nach Planner übertragen.':'Keine erneute Anlage. Der bestehende Auftrag muss zuerst geprüft werden.'}</p>{operation.taskId&&<small>Aufgabenkennung: {operation.taskId}</small>}</div>:blocked?<p>Dieser Vorgang verweist bereits auf eine Aufgabe. Nutze die vorhandene Quelle; es wird keine zweite Aufgabe erstellt.</p>:!item.revision?<p>Speichere den Auftrag zuerst als Entwurf.</p>:<><dl className="handoff-review"><div><dt>Arbeitsauftrag</dt><dd className="preserve-lines">{instruction||'Noch nicht ausgefüllt'}</dd></div><div><dt>Erledigen bis</dt><dd>{due?new Intl.DateTimeFormat('de-DE',{timeZone:'UTC'}).format(new Date(due+'T12:00:00Z')):'Noch nicht festgelegt'}</dd></div></dl>{missing.length>0&&<p className="hint">Bitte ergänzen: {missing.join(', ')}. Öffne dafür „Auftrag bearbeiten“.</p>}<button type="button" disabled={busy} onClick={onEdit}>Auftrag bearbeiten</button><button type="button" className="primary" disabled={busy||!!error||!!deliveryBlock||missing.length>0} onClick={submit}>{busy?'Übergabe läuft …':deliveryBlock?'Übergabe noch nicht verfügbar':'Aufgabe für mich in Planner anlegen'}</button><p className="hint">{deliveryBlock||"Dieser Klick überträgt den oben gezeigten Auftrag. Ein gespeicherter Entwurf allein wird nicht übertragen."}</p></>}
 {error&&<p role="alert">{error}</p>}{(error||operation)&&<button type="button" disabled={busy||loading} onClick={refresh}>Status neu laden</button>}
 </section>;
}
