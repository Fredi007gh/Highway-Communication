// Capabilities are deliberately closed until the Microsoft flow supports them.
// Always evaluate the SAVED record on the server, never trust request recipient IDs.
export function deliveryBlockReason(draft) {
  if (draft === undefined) return null; // existing Martin-only records
  if (!draft || !['martin','pia-test'].includes(draft.recipient))
    return 'Empfänger nicht bestätigt. Auftrag zuerst bearbeiten.';
  if (draft.recipient === 'pia-test')
    return 'Testauftrag gespeichert: Die Microsoft-Anbindung für Pia ist noch nicht freigeschaltet. Es wird nichts an Pia oder ersatzweise an Martin übertragen.';
  if (draft.appointment !== undefined)
    return 'Terminentwurf gespeichert: Die Kalenderanbindung ist noch nicht freigeschaltet. Aufgabe und Einladung wurden nicht übertragen.';
  return null;
}
