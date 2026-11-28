import {getChatGPTUser} from '../../chatgpt-auth';
import {getDb} from '../../../db';
import {syncSnapshots} from '../../../db/schema';
export async function GET(){if(!await getChatGPTUser())return new Response(null,{status:401});const row=(await getDb().select().from(syncSnapshots))[0];if(!row)return Response.json({checkedAt:null,gaps:[],summary:'Noch kein Quellenabgleich.'});const {checkedAt,sourceDate,sourceVersion,gaps,summary}=JSON.parse(row.data);return Response.json({checkedAt,sourceDate,sourceVersion,gaps,summary,revision:row.revision},{headers:{'Cache-Control':'private, no-store'}})}
