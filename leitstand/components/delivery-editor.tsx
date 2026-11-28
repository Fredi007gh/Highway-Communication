'use client';
import type {DeliveryDraft} from '../lib/management';
export function DeliveryEditor({value,onChange}:{value?:DeliveryDraft;onChange:(value:DeliveryDraft)=>void}) {
 const draft=value||{recipient:'martin' as const},event=draft.appointment;
 return <fieldset className="workflow-fields"><legend>Empfänger und Termin</legend>
 <label>Vorgesehener Empfänger<select value={draft.recipient} onChange={e=>onChange({...draft,recipient:e.target.value as DeliveryDraft['recipient']})}>
 <option value="martin">Martin Schweighofer · für mich</option><option value="pia-test">Pia Schweighofer · Test-Betriebsleitung</option></select></label>
 {draft.recipient==='pia-test'&&<p className="hint">Wähle für den Pilot einen eigenen Testfall mit „TEST“ im Titel.</p>}
 <label>Kalender<select value={event?'invitation':'none'} onChange={e=>onChange({...draft,appointment:e.target.value==='invitation'?{date:'',time:'',durationMinutes:15}:undefined})}><option value="none">Nur Aufgabe · kein Termin</option><option value="invitation">Zusätzlich Termineinladung vorbereiten</option></select></label>
 {event&&<><div className="formgrid"><label>Termindatum<input required type="date" value={event.date} onInput={e=>onChange({...draft,appointment:{...event,date:e.currentTarget.value}})} onChange={e=>onChange({...draft,appointment:{...event,date:e.target.value}})}/></label><label>Uhrzeit<input required type="time" value={event.time} onInput={e=>onChange({...draft,appointment:{...event,time:e.currentTarget.value}})} onChange={e=>onChange({...draft,appointment:{...event,time:e.target.value}})}/></label><label>Dauer in Minuten<input required type="number" min={5} max={480} value={event.durationMinutes} onChange={e=>onChange({...draft,appointment:{...event,durationMinutes:Number(e.target.value)}})}/></label></div><p className="hint">{draft.recipient==='pia-test'?'Ortszeit Berlin. Nach deiner Freigabe wird Pia aus Martins Outlook-Kalender eingeladen.':'Ortszeit Berlin. Für Martin lässt sich der Termin als Entwurf speichern.'}</p></>}
 </fieldset>;
}
