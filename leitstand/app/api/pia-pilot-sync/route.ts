import {env} from 'cloudflare:workers';
import {changePilot, listPilots, PilotError, pilotFailure, readJson, readPilot, responseHeaders} from '../../../lib/pia-pilot-store.mjs';

export const dynamic = 'force-dynamic';
const db = (env as unknown as {DB:D1Database}).DB;

// On this owner-private deployment Sites dispatch authenticates and consumes the
// service token. Browser visitors cannot acknowledge a Microsoft operation.
function checkService(req:Request) {
  if (req.headers.has('origin') || req.headers.has('sec-fetch-site') ||
      req.headers.has('oai-authenticated-user-id') || req.headers.has('oai-authenticated-user-email'))
    throw new PilotError('Nur für den privaten Pilotabgleich.',403);
}

export async function GET(req:Request) {
  try {
    checkService(req);
    const query = new URL(req.url).searchParams;
    if (query.has('recordId')) {
      const pilot = await readPilot(db,query.get('recordId'),null);
      return Response.json({pilot},{headers:responseHeaders});
    }
    return Response.json(await listPilots(db,query.get('after') || ''),{headers:responseHeaders});
  } catch (error) { return pilotFailure(error); }
}

export async function POST(req:Request) {
  try {
    checkService(req);
    // A thread readback can contain the full approved instruction in UTF-8.
    const changes = await readJson(req,32768);
    return Response.json({pilot:await changePilot(db,changes)},{headers:responseHeaders});
  } catch (error) { return pilotFailure(error); }
}
