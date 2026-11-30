// Read-only integration of the built production Worker and genuine ESPN responses.
import worker from '../dist/server/index.js';import {writeFileSync} from 'node:fs';
const observations=[];
for(const date of ['2026-11-29','2026-12-01']){
 let dbCalls=0;const start=Date.now();const r=await worker.fetch(new Request('https://paperbet.test/api/soccer?'+new URLSearchParams({date,timezone:'Europe/London'}),{headers:{'oai-authenticated-user-id':'read-only-local-probe'}}),{DB:{prepare(){dbCalls++;throw Error('Read-only fixture probing must not access ledger');}}});const data=await r.json();
 if(r.status!==200)throw Error(JSON.stringify(data));const groups=data.competitions.filter(c=>c.events.length),events=groups.flatMap(c=>c.events);
 const observation={date,status:r.status,elapsedMs:Date.now()-start,competitionsChecked:data.competitions.length,groups:groups.map(c=>({name:c.name,priority:c.priority,fixtures:c.events.length,bettable:c.events.filter(e=>e.bettable).length})),errors:data.competitions.filter(c=>c.error).map(c=>({name:c.name,error:c.error})),fixtures:events.length,bettable:events.filter(e=>e.bettable).length,bookmakers:[...new Set(events.map(e=>e.bookmaker).filter(Boolean))],dbCalls};observations.push(observation);console.log(JSON.stringify(observation));if(dbCalls)throw Error('Unexpected ledger write');
}
writeFileSync('docs/worker-soccer-live-v1.3.0.json',JSON.stringify({checkedAt:new Date().toISOString(),source:'Built production Worker / real ESPN; no ledger operations',observations},null,2)+'\n');
