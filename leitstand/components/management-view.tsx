'use client';
import {PlannerHandoff} from './planner-handoff';
import {useEffect,useRef,useState} from 'react';
import {X,ArrowUpRight,FileCheck,Clock,Scale} from 'lucide-react';
import {Item,Gap,Overview,Visit,sourceOf,hasSourceConflict,evidenceLabel,evidence,needsEvidence,fmt,time,attentionScore,attentionReason,changeLabels,gapChange,hasOperationalChange,martinAction,isWaiting,sourceDifferences,TodayFilter} from '../lib/management';
export function EvidenceBadge({item}:{item:Item}){return <span className={'pill '+(needsEvidence(item)?'amber':'gray')}>{evidenceLabel(item)}</span>}
export function SourceHealth({overview,items}:{overview:Overview|null;items:Item[]}){return <details className="source-health"><summary><FileCheck size={17}/> Quellenstand & Abdeckung <span>{overview?.checkedAt?'Abgleich '+time(overview.checkedAt):'Abgleich unbekannt'}</span></summary><div className="source-facts"><div><strong>Technischer Abgleich</strong><p>{time(overview?.checkedAt)}</p><small>Wann der Leitstand zuletzt Daten übernommen hat.</small></div><div><strong>Gemeldeter Quellenstand</strong><p>{overview?.sourceDate||'Nicht belegt'}</p><small>{overview?.sourceVersion||'Version unbekannt'}</small></div><div><strong>Prüfabdeckung</strong><p>Je Vorgang und Ablauf gesondert prüfen.</p><small>Ein neuer Abgleich bestätigt weder vollständige Postfachabdeckung noch die Erledigung.</small></div></div><p>{overview?.summary||'Kein Quellenbericht verfügbar.'}</p><p className="hint">Neuere Fachbelege haben Vorrang vor älteren Zentralmeldungen. Fehlende Angaben bleiben offen. {items.filter(hasSourceConflict).length} Entwürfe weichen in Zuständigkeit, Frist, Status oder Nachweis vom Quellenstand ab.</p></details>}
export function Attention({items,gaps,onSelect,onGaps}:{items:Item[];gaps:Gap[];onSelect:(id:string)=>void;onGaps:()=>void}){
 const list=items.filter(i=>attentionScore(i)>0).sort((a,b)=>attentionScore(b)-attentionScore(a)||(a.due||'9999').localeCompare(b.due||'9999'));
 const failures=gaps.filter(g=>g.tone==='red');return <section className="attention"><div className="sectiontitle"><div><p className="eyebrow">DEIN ENTSCHEIDUNGSFOKUS</p><h2>Martin, das braucht dich</h2><p>{list.length} priorisierte Vorgänge · {failures.length} als Störung gekennzeichnete Meldungen</p></div><Scale size={22}/></div><div className="attention-grid">{list.slice(0,6).map(i=><button key={i.id} onClick={()=>onSelect(i.id)} className="attention-card"><span className="pill amber">{attentionReason(i)}</span><h3>{i.title}</h3><p><strong>Nächster Schritt</strong>{i.nextAction||sourceOf(i).nextAction||'Noch festzulegen'}</p><small>{i.owner||'Zuständigkeit offen'} · {i.due?(i.dueBasis==='Vorschlag'?'Terminvorschlag ':'Frist ')+fmt(i.due):'Frist offen'}</small><span className="cardlink">Sachlage & Entscheidung ansehen <ArrowUpRight size={16}/></span></button>)}{!list.length&&<p className="empty-focus">Keine Vorgänge nach den Fokusregeln. Offene Nachweise und nicht belegte Fristen bleiben in den jeweiligen Ansichten sichtbar.</p>}</div>{list.length>6&&<p className="hint">Die sechs höchstpriorisierten Vorgänge stehen oben. Der vollständige Bestand folgt darunter.</p>}{failures.map(g=><button className="failure-strip" key={g.title} onClick={onGaps}><span className="dot red"/><span><strong>{g.title}</strong><small>{g.state} · dokumentierter Stand {g.date}</small></span><ArrowUpRight size={18}/></button>)}</section>
}
export function TodayContext({item, mode}:{item:Item;mode:Exclude<TodayFilter,'today'>}){
 const deadline = item.due && item.dueBasis === 'Belegt' ? fmt(item.due) : 'Offen · nicht belegt';
 if(mode==='martin') return <div className="workflow-context">
   <p><strong>{martinAction(item)} · </strong>{item.martinQuestion || item.nextAction || 'Frage offen'}</p>
   <p><strong>Belegte Frist · </strong>{deadline}</p>
   <p><strong>Folge einer Verzögerung · </strong>{item.consequence || 'Offen'}</p>
 </div>;
 return <div className="workflow-context">
   <p><strong>Warten auf · </strong>{item.waitingFor || 'Offen'}</p>
   <p><strong>Ausstehend · </strong>{item.waitingOn || item.missingProof || 'Offen'}</p>
   <p><strong>Nachfassen am · </strong>{fmt(item.followUp)} · intern</p>
   <p><strong>Externe Frist · </strong>{deadline}</p>
 </div>;
}

export function Changes({items,gaps,previous,onSelect,onGaps,onAcknowledge,storageError,impactOnly,onImpactOnly}:{items:Item[];gaps:Gap[];previous:Visit|null;onSelect:(id:string)=>void;onGaps:()=>void;onAcknowledge:()=>void;storageError:string;impactOnly:boolean;onImpactOnly:(value:boolean)=>void}){
 const changed=items.map(i=>({i,labels:changeLabels(i,previous)})).filter(({labels})=>labels.length>0);
 const process=gaps.map(g=>({g,label:gapChange(g,previous)})).filter(({label})=>label);
 const visible=changed.filter(({labels})=>!impactOnly||hasOperationalChange(labels));
 const visibleProcess=process.filter(({label})=>!impactOnly||label!=='Prozessmeldung geändert');
 return <section className="changes-panel">
   <div className="sectiontitle"><div><h2>Änderungen seit deinem letzten gesehenen Stand</h2><p>{previous?'Vergleich mit '+time(previous.seenAt):'Noch kein Vergleichsstand in diesem Browser'}</p></div>
   <button className="secondary" onClick={onAcknowledge}>{previous?'Aktuellen Stand als gesehen markieren':'Vergleich ab jetzt starten'}</button></div>
   <p className="hint">Der Vergleich nutzt Quellenstände in diesem Browser. Ein neuer Abrufzeitpunkt allein zählt nicht als Änderung.</p>
   {storageError&&<p role="status" className="error">{storageError}</p>}
   {previous&&<div className="focus-filters" role="group" aria-label="Änderungen filtern">
     <button className="secondary" aria-pressed={impactOnly} onClick={()=>onImpactOnly(true)}>Mit Auswirkung</button>
     <button className="secondary" aria-pressed={!impactOnly} onClick={()=>onImpactOnly(false)}>Alle Änderungen <span>{changed.length+process.length}</span></button>
   </div>}
   {previous&&!visible.length&&!visibleProcess.length&&<p className="empty-focus">{impactOnly?'Keine Änderungen mit Auswirkung im Vergleichsstand erkannt.':'Keine inhaltlichen Änderungen gegenüber deinem gespeicherten Vergleichsstand erkannt.'}</p>}
   {visible.map(({i,labels})=><button className="change-row" key={i.id} onClick={()=>onSelect(i.id)}><span><strong>{i.title}</strong><small>{labels.join(' · ')}</small></span><ArrowUpRight size={18}/></button>)}
   {visibleProcess.map(({g,label})=><button className="change-row" key={g.id+'|'+g.title} onClick={onGaps}><span><strong>{g.title}</strong><small>{label} · {g.date}</small></span><ArrowUpRight size={18}/></button>)}
 </section>;
}

function SourceComparison({item}:{item:Item}){
 const src=sourceOf(item), differences=sourceDifferences(item);
 const comparison=src.sourceComparison;
 return <>
   {comparison&&<section className="detail-section"><h3>Belegte Quellenabweichung</h3>
     <dl className="detail-facts">
       <div><dt>Maßgeblicher Beleg</dt><dd><a href={comparison.current.url} target="_blank" rel="noreferrer">{comparison.current.label} ↗</a><small>{fmt(comparison.current.date)}</small></dd></div>
       <div><dt>Ältere Meldung</dt><dd><a href={comparison.earlier.url} target="_blank" rel="noreferrer">{comparison.earlier.label} ↗</a><small>{fmt(comparison.earlier.date)}</small></dd></div>
     </dl><p>{comparison.resolution}</p>
   </section>}
   {item.manualOverride&&<section className="detail-section">
     <h3>{differences.length?'Abweichungen zwischen Entwurf und Quelle':'Eigener Entwurf vorhanden'}</h3>
     {differences.map(d=><div key={d.label}>
       <h4>{d.label}</h4><div className="comparison">
         <div><b>Dein Entwurf</b><p className="preserve-lines">{d.draft}</p></div>
         <div><b>Aktuelle Quelle</b><p className="preserve-lines">{d.source}</p></div>
       </div>
     </div>)}
   </section>}
 </>;
}
export function Detail({item,onClose,onEdit}:{item:Item;onClose:()=>void;onEdit:(i:Item)=>void}){const src=sourceOf(item),ref=useRef<HTMLElement>(null),[modal,setModal]=useState(false);useEffect(()=>{const q=matchMedia('(max-width: 759px)');const update=()=>setModal(q.matches);update();q.addEventListener('change',update);return()=>q.removeEventListener('change',update)},[]);useEffect(()=>{const prior=document.activeElement as HTMLElement;ref.current?.focus();const handler=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();onClose()}if(modal&&e.key==='Tab'){const nodes=ref.current?.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,[tabindex="0"]');if(!nodes?.length)return;const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===ref.current)){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}};ref.current?.addEventListener('keydown',handler);const node=ref.current;const old=document.body.style.overflow;if(modal)document.body.style.overflow='hidden';return()=>{node?.removeEventListener('keydown',handler);document.body.style.overflow=old;prior?.focus()}},[item.id,modal]);return <div className="detail-wrap"><section className="detail-panel" ref={ref} tabIndex={-1} role={modal?'dialog':'region'} aria-modal={modal||undefined} aria-labelledby="detail-title"><div className="detail-head"><span className="eyebrow">VORGANG · ENTWURF</span><button aria-label="Details schließen" onClick={onClose}><X size={22}/></button></div><h2 id="detail-title">{item.title}</h2><div className="status-pair"><span className="pill gray">Bearbeitung: {item.status}</span><EvidenceBadge item={item}/></div><PlannerHandoff key={item.id+':'+item.revision} item={item} onEdit={()=>onEdit(structuredClone(item))}/><dl className="detail-facts"><div><dt>Zuständigkeit</dt><dd>{item.owner||'Offen'}<small>{item.ownerBasis||'Grundlage ungeprüft'}</small></dd></div><div><dt>Frist</dt><dd>{fmt(item.due)}<small>{item.due?item.dueBasis||'Grundlage ungeprüft':'Nicht belegt'}</small></dd></div><div><dt>Wiedervorlage</dt><dd>{fmt(item.followUp)}<small>Eigene Planung · keine Benachrichtigung</small></dd></div><div><dt>Nachweisprüfung</dt><dd>{evidence(item)==='Geprüft'?`${item.evidenceCheckedBy} · ${fmt(item.evidenceCheckedAt)}`:'Nicht dokumentiert'}</dd></div></dl>{martinAction(item)&&<section className="detail-section"><h3>Braucht Martin</h3><TodayContext item={item} mode="martin"/></section>}{isWaiting(item)&&<section className="detail-section"><h3>Warten auf Rückmeldung</h3><TodayContext item={item} mode="waiting"/></section>}<section className="detail-section"><h3>Sachlage</h3><p className="preserve-lines">{item.notes||'Keine zusätzliche Sachlage dokumentiert.'}</p><h3>Konsequenz / Risiko</h3><p>{item.consequence||'Noch nicht bewertet. Keine Auswirkung aus fehlenden Angaben ableiten.'}</p><h3>Entscheidungsvorschlag</h3><p>{item.proposal||'Noch kein begründeter Vorschlag dokumentiert.'}</p><h3>Arbeitsauftrag</h3><p>{item.nextAction||src.nextAction||'Noch festzulegen'}</p><h3>Fehlender Nachweis</h3><p>{item.missingProof||src.missingProof|| (needsEvidence(item)?'Noch konkret zu benennen':'Kein fehlender Nachweis benannt')}</p><h3>Hinterlegte Nachweisreferenz</h3><p className="preserve-lines">{item.proof||'Keine Referenz hinterlegt.'}</p><p className="hint">Eine Rückmeldung oder ein Link allein bestätigt keine unabhängige Prüfung.</p></section>{item.sourceId&&<section className="sourcebox"><h3>Quelle & Entwurf getrennt</h3><p>{item.sourceId}</p><p><strong>Quellenstand:</strong> {src.sourceDate||'Unbekannt'}</p><p><strong>Quellenprüfung:</strong> {time(src.verifiedAt)} · kein Erledigungsnachweis</p><p>{src.sourceStatus||'Quellenstatus unbekannt'}</p><SourceComparison item={item}/>{src.sourceUrl&&<a href={src.sourceUrl} target="_blank" rel="noreferrer">Originalvorgang öffnen ↗</a>}</section>}<div className="detail-actions"><button className="primary" onClick={()=>onEdit(structuredClone(item))}>Auftrag bearbeiten</button><button className="secondary" onClick={()=>onEdit({...structuredClone(item),followUp:item.followUp||''})}><Clock size={16}/> Wiedervorlage planen</button></div></section></div>}
