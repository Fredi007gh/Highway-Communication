const dateLabel = day => day.split('-').reverse().join('.');

export function formatPilotThreadBody(instruction, due, appointment) {
  const lines = [instruction.trim()];
  if (due) lines.push('', 'Fällig am ' + dateLabel(due));
  if (appointment?.date && appointment.time) {
    lines.push('Termin am ' + dateLabel(appointment.date) + ' um ' + appointment.time + ' Uhr');
  }
  lines.push('', 'Fertig? Reagiere mit 👍 oder antworte mit „Erledigt“. Bei Fragen antworte hier.');
  return lines.join('\n');
}
