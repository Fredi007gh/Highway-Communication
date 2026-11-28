import assert from 'node:assert/strict';
import {createBridgeClient} from '../lib/bridge-client.mjs';
export async function runBridgeTests() {
  const env = {LEITSTAND_BRIDGE_TENANT_ID:'08d5ecd5-5450-4351-a9da-cd19db88ceb5',
    LEITSTAND_BRIDGE_CLIENT_ID:'d4b5e08b-f6c1-46b2-9810-dc11b140a9c6',
    LEITSTAND_BRIDGE_CLIENT_SECRET:'test-only-secret',
    LEITSTAND_BRIDGE_URL:'https://default08d5ecd554504351a9dacd19db88ce.b5.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/25/workflows/bce5398330624cd4a2b5fa2f44fd2f94/triggers/manual/paths/invoke?api-version=1'};
  let calls = [], time = 0;
  const fetchImpl = async (url, init) => {
    calls.push({url,init});
    return url.includes('login.microsoftonline.com')
      ? Response.json({access_token:'test-token',expires_in:3600})
      : Response.json({bridge:'CEO-Leitstand-Bridge',status:'pilot_ready',taskWritesEnabled:true});
  };
  const client = createBridgeClient(env,{fetchImpl,now:()=>time});
  assert.deepEqual(await client.health(),{connected:true,taskWritesEnabled:true});
  assert.equal(calls[0].init.body.get('scope'),'https://service.flow.microsoft.com//.default');
  assert.equal(calls[1].init.headers.Authorization,'Bearer test-token');
  assert.ok(calls.every(c=>c.init.redirect==='manual'));
  await client.health(); assert.equal(calls.length,3);
  time=3540000; await client.health(); assert.equal(calls.length,5);
  assert.throws(()=>createBridgeClient({...env,LEITSTAND_BRIDGE_URL:'https://example.com/steal'}));
  assert.throws(()=>createBridgeClient({...env,LEITSTAND_BRIDGE_CLIENT_ID:'other'}));
  const denied=createBridgeClient(env,{fetchImpl:async()=>new Response('secret server diagnostics',{status:403})});
  await assert.rejects(denied.health(),e=>e.message==='Microsoft-Anmeldung fehlgeschlagen.');
  const bad=createBridgeClient(env,{fetchImpl:async(url,init)=>url.includes('login.microsoftonline.com')
    ? fetchImpl(url,init):Response.json({bridge:'CEO-Leitstand-Bridge',status:'connection_only',taskWritesEnabled:true})});
  await assert.rejects(bad.health(),/Unerwarteter Bridge-Status/);
  return {passed:true,checks:10};
}
