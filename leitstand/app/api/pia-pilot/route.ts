import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '../../chatgpt-auth';
import {approvePilot, PilotError, pilotFailure, readJson, readPilot, responseHeaders} from '../../../lib/pia-pilot-store.mjs';

export const dynamic = 'force-dynamic';
const db = (env as unknown as {DB:D1Database}).DB;

export async function GET(req:Request) {
  try {
    const user = await getChatGPTUser();
    if (!user) throw new PilotError('Bitte im privaten Leitstand anmelden.',401);
    const recordId = new URL(req.url).searchParams.get('recordId');
    const pilot = await readPilot(db,recordId,user.userId);
    return Response.json({pilot},{headers:responseHeaders});
  } catch (error) { return pilotFailure(error); }
}

export async function POST(req:Request) {
  try {
    if (req.headers.get('origin') !== new URL(req.url).origin)
      throw new PilotError('Unzulässiger Ursprung.',403);
    const user = await getChatGPTUser();
    if (!user) throw new PilotError('Bitte im privaten Leitstand anmelden.',401);
    const request = await readJson(req,1024);
    const pilot = await approvePilot(db,user.userId,request);
    return Response.json({pilot},{headers:responseHeaders});
  } catch (error) { return pilotFailure(error); }
}
