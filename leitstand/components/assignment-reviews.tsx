const root = 'https://schweighofer.sharepoint.de/sites/GF-Vorgangsmanagement/Lists/';
const reviews = [
  {code:'HON',name:'Hohenlohe Nord',path:'MailZuordnungsprotokoll',list:'Mail-Zuordnungsprotokoll',hint:'In der Liste die Ansicht „HON – Prüfung mobil“ auswählen.'},
  {code:'HOS',name:'Hohenlohe Süd',path:'HOS%20%20Prfung',list:'HOS – Prüfung'},
  {code:'EBO',name:'Ellwanger Berge Ost',path:'EBO%20%20Prfung',list:'EBO – Prüfung'},
  {code:'EBW',name:'Ellwanger Berge West',path:'EBW%20%20Prfung',list:'EBW – Prüfung'},
  {code:'FHN',name:'Frankenhöhe Nord',path:'FHN%20%20Prfung',list:'FHN – Prüfung'},
  {code:'FHS',name:'Frankenhöhe Süd',path:'FHS%20Prfung',list:'FHS Prüfung'},
];

export function AssignmentReviews(){
  return <section aria-labelledby="reviews-heading" className="assignment-reviews">
    <div className="sectiontitle"><div><h2 id="reviews-heading">E-Mail-Zuordnungen prüfen</h2><p>Alle sechs Betriebe an einem Ort.</p></div></div>
    <p>Hier entscheidest du, zu welchem Vorgang eine E-Mail gehört. Öffne die jeweilige Prüfliste, prüfe den Vorschlag und speichere deine Entscheidung dort.</p>
    <div className="review-status" role="note"><strong>Offene Anzahl: noch nicht angebunden</strong><p>Die Links öffnen die aktuellen SharePoint-Listen. Diese Übersicht zählt offene Prüfungen noch nicht automatisch. Eine leere gefilterte Ansicht ist kein Nachweis, dass alle E-Mails verarbeitet wurden.</p></div>
    <div className="review-grid">{reviews.map(r=><article key={r.code}>
      <span className="pill gray">{r.code}</span><h3>{r.name}</h3><p>{r.list}</p>
      <p className="review-help">{r.hint||'Für ausstehende Entscheidungen die offene Prüfansicht verwenden.'}</p>
      <a href={root+r.path} target="_blank" rel="noopener noreferrer" aria-label={`${r.code}: Prüfliste in SharePoint öffnen`}>Prüfliste öffnen ↗</a>
    </article>)}</div>
    <p className="hint">Die Prüflisten bleiben die maßgebliche Ablage für Zuordnungsentscheidungen. Eine bestätigte Zuordnung bedeutet nicht, dass die zugehörige Aufgabe in Planner erledigt ist. Die vorhandenen Microsoft-Zugriffsrechte gelten weiter.</p>
  </section>;
}
