/** Server-only handoff core. No provider is enabled by importing this module.
 * Store.claim must atomically reserve UNIQUE(actorId, recordId); it returns
 * {created, operation}. Never delete uncertain reservations to retry creation.
 * Targets and people come from server-side directory/plan checks, not form IDs.
 */
export function validateHandoff(draft, target) {
  if (!draft || !target || !target.allowed || !target.memberVerified || !target.detailsSupported)
    throw new Error('Ziel, Person oder vollständige Übertragung nicht bestätigt.');
  for (const k of ['actorId', 'recordId', 'title', 'instruction', 'dueDate', 'sourceUrl'])
    if (typeof draft[k] !== 'string' || !draft[k].trim()) throw new Error('Übergabe unvollständig: ' + k);
  for (const k of ['planId', 'bucketId', 'userId'])
    if (typeof target[k] !== 'string' || !target[k]) throw new Error('Zielkennung fehlt.');
  if (draft.title.trim().length > 250 || draft.instruction.length > 4000) throw new Error('Text zu lang.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate)) throw new Error('Ungültiges Datum.');
  const day = new Date(draft.dueDate + 'T12:00:00Z');
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0,10) !== draft.dueDate)
    throw new Error('Ungültiges Kalenderdatum.');
  const url = new URL(draft.sourceUrl);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Ungültiger Quellenlink.');
  // This workflow creates a follow-up task, never a supplier delivery promise.
  return Object.freeze({actorId:draft.actorId, recordId:draft.recordId,
    title:draft.title.trim(), instruction:draft.instruction.trim(), dueDate:draft.dueDate,
    sourceUrl:url.href, planId:target.planId, bucketId:target.bucketId, userId:target.userId});
}

export function verifyHandoff(expected, actual) {
  if (!actual || !actual.id || actual.planId !== expected.planId || actual.bucketId !== expected.bucketId ||
      actual.title !== expected.title || actual.dueDate !== expected.dueDate ||
      actual.instruction !== expected.instruction || !actual.sourceUrls?.includes(expected.sourceUrl)) return false;
  const assignees = actual.assigneeIds;
  return Array.isArray(assignees) && assignees.length === 1 && assignees[0] === expected.userId;
}

/** Call only after authenticated POST, same-origin validation, explicit approval,
 * current revision check and a freshly verified provider target.
 * Provider adapter must normalize dates to Europe/Berlin calendar dates.
 * A provider success response alone is NOT a verified handoff.
 */
export async function submitHandoff(payload, {store, provider}) {
  const claim = await store.claim(payload);
  if (!claim.created) return claim.operation;
  const operationId = claim.operation.id;
  let taskId;
  try {
    // Persist intent before any external effect. A crash leaves a reservation.
    await store.update(operationId, {state:'creating'});
    const created = await provider.create(payload);
    if (!created?.id) throw new Error('Keine bestätigte Aufgabenkennung');
    taskId = created.id;
    await store.update(operationId, {state:'details_pending', taskId});
    await provider.setDetails(taskId, payload);
    const actual = await provider.read(taskId);
    if (!verifyHandoff(payload, actual) || actual.id !== taskId) throw new Error('Rücklese stimmt nicht mit Auftrag überein');
    return await store.update(operationId, {state:'verified', taskId});
  } catch {
    // A lost response may hide successful creation. Never automatically create again.
    return await store.update(operationId, {state:taskId?'verification_required':'creation_uncertain', ...(taskId?{taskId}:{})});
  }
}

/** Flow performs create + details + two independent connector reads in one call. */
export async function submitBridgeHandoff(payload,{store,bridge}) {
  const claim=await store.claim(payload);
  if(!claim.created)return claim.operation;
  const id=claim.operation.id;
  let taskId;
  try {
    await store.update(id,{state:'creating'});
    const result=await bridge.create(payload,id);
    taskId=result.taskId;
    if(!taskId)throw Error('Aufgabenkennung fehlt');
    await store.update(id,{state:'details_pending',taskId});
    if(result.actual?.id!==taskId || !verifyHandoff(payload,result.actual))throw Error('Rücklese nicht bestätigt');
    return await store.update(id,{state:'verified',taskId});
  }catch{
    return await store.update(id,{state:taskId?'verification_required':'creation_uncertain',...(taskId?{taskId}:{})});
  }
}
