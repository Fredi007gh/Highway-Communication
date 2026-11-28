/** D1-compatible persistence. actorId is obtained from authenticated request identity. */
export function createHandoffStore(db, actorId, draftRevision, uuid = () => crypto.randomUUID()) {
  if (!actorId || !Number.isInteger(draftRevision) || draftRevision < 0) throw Error('Ungültiger Auftrag');
  const decode = r => r && ({id:r.id,state:r.state,taskId:r.task_id||undefined,payload:JSON.parse(r.approved_payload),revision:r.draft_revision});
  async function read(id) {
    const row = await db.prepare('SELECT * FROM ceo_task_handoffs WHERE id=? AND actor_id=?').bind(id,actorId).first();
    if (!row) throw Error('Übergabe nicht verfügbar');
    return decode(row);
  }
  return {
    read,
    async readByRecord(recordId) {
      return decode(await db.prepare('SELECT * FROM ceo_task_handoffs WHERE actor_id=? AND record_id=?').bind(actorId,recordId).first());
    },
    async claim(payload) {
      if (payload.actorId !== actorId) throw Error('Fremder Auftrag');
      const id=uuid(), now=new Date().toISOString();
      const row=await db.prepare(`INSERT INTO ceo_task_handoffs
        (id,actor_id,record_id,draft_revision,approved_payload,state,created_at,updated_at)
        SELECT ?,?,?,?,?,'reserved',?,? FROM ceo_records WHERE id=? AND owner=? AND revision=?
        ON CONFLICT(actor_id,record_id) DO NOTHING RETURNING *`)
        .bind(id,actorId,payload.recordId,draftRevision,JSON.stringify(payload),now,now,payload.recordId,actorId,draftRevision).first();
      if(row)return {created:true,operation:decode(row)};
      const prior=await db.prepare('SELECT * FROM ceo_task_handoffs WHERE actor_id=? AND record_id=?').bind(actorId,payload.recordId).first();
      if(!prior)throw Error('Reservierung konnte nicht gelesen werden');
      return {created:false,operation:decode(prior)};
    },
    async update(id, patch) {
      const old=await read(id);
      const allowed={reserved:['creating','creation_uncertain'],creating:['details_pending','creation_uncertain','verification_required'],details_pending:['verified','verification_required'],verification_required:['verified','verification_required'],creation_uncertain:[],verified:[]};
      if(!allowed[old.state]?.includes(patch.state))throw Error('Unzulässiger Zustandswechsel');
      if(old.taskId && patch.taskId && old.taskId!==patch.taskId)throw Error('Aufgabenkennung darf nicht ersetzt werden');
      const taskId=patch.taskId||old.taskId||null;
      if(['details_pending','verification_required','verified'].includes(patch.state)&&!taskId)throw Error('Aufgabenkennung fehlt');
      const row=await db.prepare(`UPDATE ceo_task_handoffs SET state=?,task_id=?,updated_at=?
        WHERE id=? AND actor_id=? AND state=? RETURNING *`)
        .bind(patch.state,taskId,new Date().toISOString(),id,actorId,old.state).first();
      if(!row)throw Error('Übergabe inzwischen geändert');
      return decode(row);
    }
  };
}
