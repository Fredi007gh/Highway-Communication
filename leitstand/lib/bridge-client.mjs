/** Server-only Microsoft bridge transport. Never import from a client component. */
const TENANT = '08d5ecd5-5450-4351-a9da-cd19db88ceb5';
const CLIENT = 'd4b5e08b-f6c1-46b2-9810-dc11b140a9c6';
const ENDPOINT = 'https://default08d5ecd554504351a9dacd19db88ce.b5.environment.api.powerplatform.com/powerautomate/automations/direct/cu/25/workflows/bce5398330624cd4a2b5fa2f44fd2f94/triggers/manual/paths/invoke?api-version=1';

export function createBridgeClient(env, {fetchImpl = fetch, now = Date.now} = {}) {
  if (env.LEITSTAND_BRIDGE_TENANT_ID !== TENANT || env.LEITSTAND_BRIDGE_CLIENT_ID !== CLIENT ||
      !env.LEITSTAND_BRIDGE_CLIENT_SECRET || new URL(env.LEITSTAND_BRIDGE_URL).href !== ENDPOINT)
    throw new Error('Bridge-Konfiguration ungültig.');
  let cached;
  async function token() {
    if (cached && cached.until > now()) return cached.value;
    const res = await fetchImpl(`https://login.microsoftonline.com/${TENANT}/oauth2/v2.0/token`, {
      method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(15000),
      body: new URLSearchParams({client_id: CLIENT, client_secret: env.LEITSTAND_BRIDGE_CLIENT_SECRET,
        grant_type: 'client_credentials',
        // The audience requires its trailing slash; a single slash gives HTTP 403.
        scope: 'https://service.flow.microsoft.com//.default'})
    });
    if (!res.ok) throw new Error('Microsoft-Anmeldung fehlgeschlagen.');
    const data = await res.json();
    if (typeof data.access_token !== 'string' || !Number.isFinite(data.expires_in) || data.expires_in <= 60)
      throw new Error('Microsoft-Anmeldeantwort ungültig.');
    cached = {value: data.access_token, until: now() + (data.expires_in - 60) * 1000};
    return cached.value;
  }
  return Object.freeze({
    // Caller must hold a durable operation reservation; never retry create.
    async create(payload, requestId) {
      const accessToken = await token();
      const response = await fetchImpl(ENDPOINT, {method:'POST', redirect:'manual',
        signal:AbortSignal.timeout(90000),
        headers:{Authorization:`Bearer ${accessToken}`, 'Content-Type':'application/json'},
        body:JSON.stringify({operation:'create',requestId,title:payload.title,
          instruction:payload.instruction,sourceUrl:payload.sourceUrl,
          dueDateTime:berlinEndOfDay(payload.dueDate)})});
      if (!response.ok) throw Error('Übergabe nicht bestätigt.');
      const data = await response.json();
      if(data.bridge !== 'CEO-Leitstand-Bridge' || data.requestId !== requestId) throw Error('Antwort nicht zuordenbar.');
      const task=data.task, details=data.details;
      const references=details?.references;
      const sourceUrls=Array.isArray(references)?references.map(r=>r.resourceLink):Object.keys(references||{}).map(k=>k.replace(/%2E/gi,'.'));
      return {taskId:data.taskId, actual:task && details && task.id===details.id && Number.isFinite(Date.parse(task.dueDateTime)) ? {
        id:task.id,planId:task.planId,bucketId:task.bucketId,title:task.title,
        dueDate:new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(task.dueDateTime)),
        instruction:details.description,assigneeIds:Object.keys(task.assignments||{}),sourceUrls
      }:null};
    },
    async health() {
      const accessToken = await token();
      const response = await fetchImpl(ENDPOINT, {method: 'POST', redirect: 'manual',
        signal: AbortSignal.timeout(30000),
        headers: {'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json'},
        body: JSON.stringify({operation:'health', requestId:crypto.randomUUID()})});
      if (!response.ok) {cached = undefined; throw new Error('Bridge-Verbindung fehlgeschlagen.');}
      const result = await response.json();
      if (result.bridge !== 'CEO-Leitstand-Bridge' || result.status !== 'pilot_ready' || result.taskWritesEnabled !== true)
        throw new Error('Unerwarteter Bridge-Status.');
      return {connected:true, taskWritesEnabled:true};
    }
  });
}

export function berlinEndOfDay(day) {
  const noon=new Date(day+'T12:00:00Z');
  const localHour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',hour:'2-digit',hourCycle:'h23'}).format(noon));
  return new Date(Date.parse(day+'T23:59:59Z')-(localHour-12)*3600000).toISOString();
}
