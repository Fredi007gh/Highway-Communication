import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const team = '1f17860c-eae3-4860-b28d-82dee7e0b9c9';
const channel = '19:tyyGB0kM0Dn1G6LnxniH-jPgUTzeVFn7X9j7gehZocU1@thread.tacv2';
const martin = '5cb8dcff-593c-4477-b878-180cf97f47cb';
const pia = 'ef5f794b-6fc0-44f0-ab27-fe5ec635ba2c';

function checked(ok, message) {
  if (!ok) throw new Error(message);
}

function instant(value) {
  checked(typeof value === 'string' && /(?:Z|[+-]\d\d:\d\d)$/.test(value) &&
    Number.isFinite(Date.parse(value)), 'Beleg ohne eindeutigen Zeitpunkt.');
  return new Date(value).toISOString();
}

function plain(value) {
  return typeof value === 'string' ? value.replace(/\s+/gu, ' ').trim() : '';
}

function likeByPia(reaction) {
  const type = reaction.reaction_type ?? reaction.reactionType;
  checked(typeof type === 'string' && type.length > 0, 'Art der Reaktion nicht prüfbar.');
  if (type !== 'like' && type !== '👍') return false;
  const actor = reaction.user_id ?? reaction.actor_user_id ?? reaction.user?.user?.id ??
    reaction.actor_id ?? reaction.actor?.user?.id;
  checked(typeof actor === 'string', 'Urheber der Reaktion nicht prüfbar.');
  return actor === pia && !reaction.application_id &&
    (!reaction.actor_type || reaction.actor_type.toLowerCase() === 'user');
}

// Only classify evidence: this command has no network access or write operations.
export function piaThreadActivity({pilot, messages, reactionPages, readAt}) {
  checked(pilot?.workflow === 'teams-thread-v1' && pilot.thread?.state === 'verified' &&
    pilot.task?.state === 'verified', 'Kein verknüpfter Teams-Auftrag.');
  const when = instant(readAt);
  const id = pilot.thread.id;
  checked(Array.isArray(messages), 'Teams-Nachrichten fehlen.');
  const root = messages.find(message => message.message_id === id);
  checked(root && root.team_id === team && root.channel_id === channel &&
    root.parent_message_id === null && root.deleted_at === null &&
    root.author_user_id === martin && !root.author_application_id &&
    root.title === pilot.threadSubject && plain(root.content) === plain(pilot.threadBody) &&
    root.web_link === pilot.thread.webUrl, 'Ausgangsbeitrag hat sich geändert oder fehlt.');
  const created = instant(root.created_at);
  checked(created >= instant(pilot.approvedAt) && when >= created, 'Unplausible Zeit des Ausgangsbeitrags.');
  const actions = [];
  const seen = new Set();
  for (const reply of messages) {
    if (reply.parent_message_id !== id || reply.team_id !== team || reply.channel_id !== channel ||
        reply.author_user_id !== pia || reply.author_application_id || reply.deleted_at !== null) continue;
    const sourceId = reply.message_id;
    checked(typeof sourceId === 'string' && sourceId.length > 0 && sourceId !== id,
      'Nachrichtenkennung der Antwort fehlt.');
    if (seen.has(sourceId)) continue;
    seen.add(sourceId);
    const observedAt = instant(reply.created_at);
    checked(observedAt >= created && observedAt <= when, 'Antwort liegt außerhalb des Prüfzeitraums.');
    const text = typeof reply.content === 'string' ? reply.content.trim() : '';
    if (!text) continue;
    const evidence = {threadId:id, sourceId, senderId:pia, observedAt};
    if (text.toLowerCase() === 'erledigt') {
      actions.push({...evidence, action:'completion', kind:'reply', text:'Erledigt'});
    } else if (sourceId !== pilot.feedback?.sourceId &&
               (!pilot.feedback || observedAt > instant(pilot.feedback.observedAt))) {
      actions.push({...evidence, action:'feedback', text:text.slice(0,2000)});
    }
  }

  checked(Array.isArray(reactionPages) && reactionPages.length > 0, 'Reaktionsabfrage fehlt.');
  let count = 0;
  let totalCount;
  for (const [i,page] of reactionPages.entries()) {
    checked(page.team_id === team && page.channel_id === channel && page.message_id === id &&
      page.deleted_at === null && Array.isArray(page.reactions), 'Reaktionen gehören nicht zum aktiven Ausgangsbeitrag.');
    checked(Number.isSafeInteger(page.total_count) && page.total_count >= 0 &&
      (totalCount === undefined || totalCount === page.total_count), 'Reaktionen während des Abrufs geändert.');
    totalCount = page.total_count;
    count += page.reactions.length;
    if (i === reactionPages.length - 1) {
      checked(page.next_offset === null && count === totalCount, 'Reaktionsliste unvollständig.');
    } else {
      checked(page.reactions.length > 0 && page.next_offset === count, 'Reaktionsseiten nicht aufeinanderfolgend.');
    }
    for (const reaction of page.reactions) {
      if (!likeByPia(reaction)) continue;
      const observedAt = instant(reaction.created_at ?? reaction.created_date_time ?? reaction.createdDateTime ?? when);
      checked(observedAt >= created && observedAt <= when, 'Reaktion liegt außerhalb des Prüfzeitraums.');
      actions.push({action:'completion', kind:'reaction', reactionType:'like', threadId:id,
        senderId:pia, sourceId:id, observedAt});
    }
  }

  actions.sort((a,b) => a.observedAt.localeCompare(b.observedAt));
  let completionKnown = Boolean(pilot.completion);
  return actions.filter(entry => {
    if (entry.action !== 'completion') return true;
    if (completionKnown) return false;
    completionKnown = true;
    return true;
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    process.stdout.write(JSON.stringify(piaThreadActivity(JSON.parse(readFileSync(0,'utf8')))) + '\n');
  } catch (error) {
    process.stderr.write('Teams-Belege nicht übernommen: ' + error.message + '\n');
    process.exitCode = 1;
  }
}
