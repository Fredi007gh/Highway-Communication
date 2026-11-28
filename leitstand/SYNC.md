# CEO-Leitstand: wiederkehrender Quellenabgleich
Project: appgprj_6af01a24a78081919b7686ba4a3af4c5
Owner-private audience must remain unchanged. No M365 writes or messages.
Use Sites get_site each run. Require owner-private access, use returned
siwc_bypass_bearer_token only in OAI-Sites-Authorization to its current_live_url.
GET /api/sync returns the previous snapshot and revision. PUT /api/sync atomically
updates the shared source snapshot with expectedRevision; GET independently verifies.
No visitor identity is supplied; never write /api/records (user-owned drafts).
scripts/sync-snapshot.py PAYLOAD uses hidden PTY stdin {url,service}, checks the
expected revision, performs PUT and readback. Credentials never enter files.
Routine updates need no deployment. Source acquisition uses the task's Library
and Teams connections, not the Site bypass credential.
Sources:
- Register libfile_4af7b4ed97f88191a4a75e52c8e38cc8: current offene_punkte only;
  omit private/family topics, credentials, full mail bodies.
- Coordination libfile_cccf0b59f6ec8191b5cd93ddf87bb911: current service state and
  latest scoped run evidence; no lease mutation and no duplicate mailbox scans.
- Handover libfile_00c64eec20888191889e3ff1a9fb86c6: newest relevant section.
- FHN libfile_223cfb1e432c81918f6c498078575462; FHS libfile_a48bc8676248819194cf104f66d7bf1b;
  HON libfile_f0d3f055ddac81919df7703a84adad0b; EBO libfile_cf50b8f11e14819195cf501db6ccb231.
Read newest relevant sections; register may lag behind its source protocols.
Read linked Planner tasks via fetch_planner_task only, retain exact IDs from current
snapshot/source. No new Planner tasks, no operational changes.
Payload schema is app/api/sync/route.ts, base Item schema app/api/records/route.ts.
Preserve all prior IDs and sourceIds. Reuse sourceId for same matter; do not duplicate
a revision or an existing Checks/Planner case. Retain missing/uncertain records
with explicit evidence gap, never silently delete or reopen. New source identities
get UUIDs once. Keep originals linked; no Checks reports/data copied.
Optional workflow fields: martinAction (Entscheidung, Freigabe, Anmeldung, Keine),
martinQuestion, waitingFor and waitingOn. Use only documented assignments or
dependencies. Use followUp for internal follow-up, never as an external due date.
When a documented newer specialist source supersedes an older report, preserve the
two references as sourceComparison {current, earlier, resolution}, with each
reference containing label, date (YYYY-MM-DD) and an HTTPS URL. Determine precedence
during reconciliation, particularly for FHN, FHS and HON. Omit the comparison if
either source or the discrepancy is unverified. The comparison belongs to the
source snapshot and does not overwrite the owner draft.
Every record: sourceDate/sourceStatus, nextAction, missingProof, verifiedAt,
owner (unknown if not evidenced), real due only, draft=true, referenceOnly for
existing cases. Suggested priorities/checklists must remain labelled proposals.
A reported completion is distinct from independent evidence; proofNeeded stays true
until that evidence is actually read. Never infer completion from filing, receipt,
0 search results, or a successful automation envelope.
Set checkedAt to actual reconciliation time, sourceDate/version to actual source.
Retain per-card evidence dates. If a source fails, mark stale/unknown, do not stamp
the source fresh or change business status from missing evidence. In gaps distinguish
documented failure, pending handoff, paused coverage, historical failure and success
within a bounded window. Include last successful scoped run/coverage where evidenced.
Manual drafts are preserved server-side; latestSource is shown separately. Conflicts
require fresh snapshot and deliberate remerge, never blind repeat. Verify GET equals
the PUT data. On uncertain write first GET; no duplicate retry. On access failure keep
last good snapshot; report specific blocker. Do not change audience or mint credentials.
