export const martinActions = ['Keine', 'Entscheidung', 'Freigabe', 'Anmeldung'] as const;
export type SourceComparison = {
  current: { label: string; date: string; url: string };
  earlier: { label: string; date: string; url: string };
  resolution: string;
};
export type DeliveryDraft={recipient:"martin"|"pia-test";appointment?:{date:string;time:string;durationMinutes:number}};
export type Item={deliveryDraft?:DeliveryDraft;id:string;title:string;category:string;owner:string;due:string;priority:string;status:string;repeat:string;kind:string;notes:string;proof:string;proofNeeded:boolean;checklist:{text:string;done:boolean}[];draft:boolean;revision?:number;updated?:string;history?:string[];sourceId?:string;sourceUrl?:string;sourceDate?:string;sourceStatus?:string;referenceOnly?:boolean;nextAction?:string;missingProof?:string;verifiedAt?:string;latestSource?:Item;manualOverride?:boolean;followUp?:string;dueBasis?:'Ungeprüft'|'Belegt'|'Vorschlag';ownerBasis?:'Ungeprüft'|'Belegt'|'Vorschlag';evidenceStatus?:'Offen'|'Gemeldet'|'Geprüft'|'Nicht erforderlich';evidenceCheckedAt?:string;evidenceCheckedBy?:string;consequence?:string;proposal?:string;martinAction?:typeof martinActions[number];martinQuestion?:string;waitingFor?:string;waitingOn?:string;sourceComparison?:SourceComparison};
export type Gap={id:string;title:string;service:string;state:string;tone:'red'|'amber'|'gray';date:string;text:string;next:string};
export type Overview={checkedAt?:string;sourceDate?:string;sourceVersion?:string;revision?:number;summary?:string;gaps:Gap[]};
export const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin'}).format(new Date());
export const isOverdue=(i:Item,date=today())=>!!i.due&&i.due<date&&i.status!=='Erledigt'&&i.dueBasis!=='Vorschlag';
export const followUpDue=(i:Item,date=today())=>!!i.followUp&&i.followUp<=date;
export function evidence(i:Item){if(i.evidenceStatus==='Geprüft'&&i.proof.trim()&&i.evidenceCheckedBy?.trim()&&i.evidenceCheckedAt)return 'Geprüft';if(i.status==='Erledigt'||i.evidenceStatus==='Gemeldet')return 'Gemeldet';if(i.proofNeeded||i.evidenceStatus==='Offen'||i.evidenceStatus==='Geprüft')return 'Offen';return 'Nicht erforderlich'}
export const needsEvidence=(i:Item)=>['Offen','Gemeldet'].includes(evidence(i));
export const evidenceLabel=(i:Item)=>({Geprüft:'Prüfung dokumentiert',Gemeldet:'Erledigt gemeldet · Nachweis offen',Offen:'Nachweis offen','Nicht erforderlich':'Nachweis nicht angefordert'}[evidence(i)]);
export const sourceOf=(i:Item)=>i.latestSource||i;
export function martinAction(i: Item) {
  if (i.status === 'Erledigt') return undefined;
  if (i.martinAction) return i.martinAction === 'Keine' ? undefined : i.martinAction;
  // Existing records already name Martin in the owner field when the decision is his.
  if (i.status === 'Entscheidung nötig' && i.ownerBasis !== 'Vorschlag' &&
      /^Martin(?: Schweighofer)?(?=$|[,:/])/i.test(i.owner.trim())) return 'Entscheidung';
  return undefined;
}

export const isWaiting = (i: Item) => i.status === 'Wartet auf Rückmeldung';

export const todayFilters = [
  ['today', 'Heute fällig'],
  ['martin', 'Braucht Martin'],
  ['waiting', 'Warten auf Rückmeldung'],
] as const;
export type TodayFilter = typeof todayFilters[number][0];

export function matchesToday(i: Item, filter: TodayFilter, date = today()) {
  if (filter === 'martin') return !!martinAction(i);
  if (filter === 'waiting') return isWaiting(i);
  return (i.due === date && i.status !== 'Erledigt') || followUpDue(i, date);
}

export function compareToday(a: Item, b: Item, filter: TodayFilter) {
  if (filter === 'waiting') {
    const followUpOrder = (a.followUp || '9999').localeCompare(b.followUp || '9999');
    if (followUpOrder) return followUpOrder;
  }
  const deadline = (i: Item) => (filter !== 'today' && i.dueBasis !== 'Belegt') ? '9999' : i.due || '9999';
  return deadline(a).localeCompare(deadline(b));
}

export function sourceDifferences(i: Item) {
  const src = i.latestSource;
  if (!src) return [];
  const fields = [
    ['Zuständigkeit', i.owner, src.owner, i.ownerBasis, src.ownerBasis],
    ['Frist', fmt(i.due), fmt(src.due), i.dueBasis, src.dueBasis],
    ['Bearbeitungsstatus', i.status, src.status],
    ['Nächster Schritt', i.nextAction, src.nextAction],
    ['Fehlender Nachweis', i.missingProof, src.missingProof],
    ['Nachweisstatus', evidenceLabel(i), evidenceLabel(src)],
    ['Nachweisreferenz', i.proof, src.proof],
  ];
  return fields.flatMap(([label, draft, source, draftBasis, sourceBasis]) => {
    const value = (v?: string, basis?: string) => (v?.trim() || 'Offen') + (basis ? ' · ' + basis : '');
    return (draft || '') === (source || '') && draftBasis === sourceBasis ? [] :
      [{label: label!, draft: value(draft, draftBasis), source: value(source, sourceBasis)}];
  });
}
export const hasSourceConflict = (i: Item) => sourceDifferences(i).length > 0;
export const fmt=(d?:string)=>d?new Date(d+'T12:00:00').toLocaleDateString('de-DE',{day:'2-digit',month:'short',year:'numeric'}):'Offen';
export const time=(s?:string)=>s?(Number.isNaN(Date.parse(s))?s:new Date(s).toLocaleString('de-DE',{timeZone:'Europe/Berlin'})):'Nicht belegt';
export function attentionScore(i:Item,date=today()){if(i.status==='Entscheidung nötig')return 100;if(i.status!=='Erledigt'&&i.priority==='Kritisch')return 90;if(isOverdue(i,date))return 80;if(i.kind==='Entscheidung'&&i.status!=='Erledigt')return 70;if(i.status!=='Erledigt'&&i.due===date)return 60;if(followUpDue(i,date))return 50;return 0}
export const attentionReason=(i:Item)=>i.status==='Entscheidung nötig'?'Entscheidung offen':i.status!=='Erledigt'&&i.priority==='Kritisch'?'Kritische Priorität · Prüfvorschlag':isOverdue(i)?'Frist überschritten':i.kind==='Entscheidung'&&i.status!=='Erledigt'?'Beschluss offen':i.due===today()?'Heute fällig':'Wiedervorlage';
const fingerprint=(v:unknown)=>{const s=JSON.stringify(v);let a=2166136261;for(let n=0;n<s.length;n++)a=Math.imul(a^s.charCodeAt(n),16777619);return (a>>>0).toString(36)};
export type Stamp={all:string;status:string;evidence:string;assignment:string;source:string;priority:string;impact?:ImpactStamp};
export type Visit={version:1;seenAt:string;items:Record<string,Stamp>;gaps:Record<string,{hash:string;tone:string}>};
export function stamp(item:Item):Stamp{const i=sourceOf(item);return {all:fingerprint([i.title,i.status,i.priority,i.owner,i.due,i.nextAction,i.missingProof,i.sourceStatus,i.proof,i.proofNeeded,i.evidenceStatus,i.followUp,i.consequence,i.proposal,i.notes,i.kind,i.repeat,i.checklist,i.dueBasis,i.ownerBasis,i.evidenceCheckedBy,i.evidenceCheckedAt]),status:fingerprint(i.status),evidence:fingerprint([i.proof,i.proofNeeded,i.evidenceStatus,i.missingProof,i.evidenceCheckedBy,i.evidenceCheckedAt]),assignment:fingerprint([i.owner,i.due,i.followUp,i.ownerBasis,i.dueBasis]),source:fingerprint([i.nextAction,i.sourceStatus]),priority:fingerprint(i.priority),impact:impactStamp(i)}}
export const gapKey=(g:Gap)=>g.id+'|'+g.title;
export function visit(items:Item[],gaps:Gap[],seenAt=new Date().toISOString()):Visit{return {version:1,seenAt,items:Object.fromEntries(items.map(i=>[i.id,stamp(i)])),gaps:Object.fromEntries(gaps.map(g=>[gapKey(g),{hash:fingerprint([g.state,g.tone,g.text,g.next]),tone:g.tone}]))}}
type ImpactStamp = {
  deadline: string;
  owner: string;
  blocking: string;
  evidence: string;
  sourceComparison: string;
};

function impactStamp(i: Item): ImpactStamp {
  return {
    deadline: fingerprint([i.due, i.dueBasis]),
    owner: fingerprint([i.owner, i.ownerBasis]),
    blocking: fingerprint([i.status === 'Wartet auf Rückmeldung', martinAction(i), i.waitingFor, i.waitingOn, i.martinQuestion]),
    evidence: fingerprint([i.proof, evidence(i), i.evidenceCheckedBy, i.evidenceCheckedAt]),
    sourceComparison: fingerprint(i.sourceComparison || null),
  };
}

export function changeLabels(i: Item, previous: Visit | null) {
  if (!previous) return [];
  const old = previous.items[i.id], now = stamp(i);
  if (!old) return ['Neu im Bestand'];
  const src = sourceOf(i);
  const labels: string[] = [];
  if (old.status !== now.status) {
    labels.push(src.status === 'Entscheidung nötig' ? 'Entscheidung erforderlich' :
      src.status === 'Wartet auf Rückmeldung' ? 'Rückmeldung ausstehend' : 'Bearbeitungsstatus geändert');
  }
  if (old.impact && now.impact) {
    if (old.impact.deadline !== now.impact.deadline) labels.push(src.due ? 'Frist geändert' : 'Frist jetzt offen');
    if (old.impact.owner !== now.impact.owner) labels.push('Zuständigkeit geändert');
    if (old.status === now.status && old.impact.blocking !== now.impact.blocking) labels.push('Handlungsbedarf geändert');
    if (old.impact.sourceComparison !== now.impact.sourceComparison) labels.push('Quellenabweichung geändert');
    if (old.impact.evidence !== now.impact.evidence) {
      labels.push(evidence(src) === 'Geprüft' ? 'Nachweisprüfung dokumentiert' : 'Nachweisstand geändert');
    }
  } else if (old.assignment !== now.assignment) {
    labels.push('Zuständigkeit / Termin geändert');
  }
  if (old.evidence !== now.evidence && !labels.some(l => l.startsWith('Nachweis'))) labels.push('Nachweisstand geändert');
  if (old.priority !== now.priority) labels.push('Priorität geändert');
  if (old.source !== now.source) labels.push('Quellenmeldung geändert');
  return labels.length ? labels : old.all === now.all ? [] : ['Inhalt geändert'];
}

export const hasOperationalChange = (labels: string[]) =>
  labels.some(label => label !== 'Inhalt geändert' && label !== 'Quellenmeldung geändert');
export function gapChange(g:Gap,previous:Visit|null){if(!previous)return '';const old=previous.gaps[gapKey(g)],now=visit([], [g]).gaps[gapKey(g)];return !old?'Neue Prozessmeldung':old.hash===now.hash?'':old.tone==='red'&&g.tone!=='red'?'Störungsmeldung geändert · Erholung laut Quelle':g.tone==='red'&&old.tone!=='red'?'Neue Störungsmeldung':'Prozessmeldung geändert'}
