import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {D1Store} from '../worker/d1-store.js';
import {handle,settleHosted} from '../worker/index.js';
import {ESPNProvider} from '../espn.js';
// Real SQLite statements/triggers with the D1 async API. No production fixtures.
class SQLiteD1 {
 constructor(path=':memory:',migrate=true){this.db=new DatabaseSync(path);this.db.exec('PRAGMA foreign_keys=ON');if(migrate)for(const f of ['0000_ledger.sql','0001_atomic.sql','0002_parlays.sql','0003_push.sql'])this.db.exec(readFileSync(new URL('../drizzle/'+f,import.meta.url),'utf8'));}
 prepare(sql){const db=this.db;return {bind(...args){const s=db.prepare(sql);return {async first(){return s.get(...args)||null;},async all(){return {results:s.all(...args)};},async run(){return {meta:s.run(...args)};}};}};}
 batch(statements){const operation=(this.tail||Promise.resolve()).then(async()=>{this.db.exec('BEGIN IMMEDIATE');try{const out=[];for(const s of statements)out.push(await s.run());this.db.exec('COMMIT');return out;}catch(e){this.db.exec('ROLLBACK');throw e;}});this.tail=operation.catch(()=>{});return operation;}
}
const event=()=>({id:'test-fixture-only',league:'basketball_nba',sport:'Basketball',home:'Fixture Home',away:'Fixture Away',start:Date.now()+3600000,period:'including_overtime',bookmaker:'Test only',bookmakerKey:'test',updated:Date.now(),outcomes:[{name:'Fixture Home',price:2.5},{name:'Fixture Away',price:1.5}]});
const final=()=>({id:'test-fixture-only',sport_key:'basketball_nba',completed:true,authoritative:true,status:'final',period:'including_overtime',scores:[{name:'Fixture Home',score:'101'},{name:'Fixture Away',score:'99'}]});
test('D1 atomic triggers prevent concurrent overspend and duplicate debits; persistence and settlement exactly once',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'paperbet-d1-')),path=join(dir,'db');let db=new SQLiteD1(path),s=new D1Store(db);
 try{const session=await s.active('test'),e=event();await Promise.all(Array.from({length:10},()=>s.place('test','same-request',e,e.outcomes[0],2000,'',session.id)));assert.equal((await s.active('test')).balance,98000);assert.equal((await s.snapshot('test')).bets.length,1);
 const rs=await Promise.allSettled(['race-a','race-b'].map(k=>s.place('test',k,e,e.outcomes[0],60000,'',session.id)));assert.equal(rs.filter(r=>r.status==='fulfilled').length,1);assert.equal((await s.active('test')).balance,38000);
 db.db.close();db=new SQLiteD1(path,false);s=new D1Store(db);assert.equal((await s.active('test')).balance,38000);
 await s.settle(final(),'test-only');await s.settle(final(),'test-only');assert.equal((await s.active('test')).balance,193000);assert.equal((await s.all("SELECT * FROM transactions WHERE kind='settlement'")).length,2);
 await s.reset('test',10000);assert.equal((await s.active('test')).balance,10000);assert.equal((await s.snapshot('test')).sessions.length,2);
 }finally{db.db.close();rmSync(dir,{recursive:true});}
});
test('Worker HTTP: recheck odds, explicit acceptance, dedup, identity, CSRF, failure without debit',async()=>{
 const db=new SQLiteD1(),env={DB:db,SESSION_SECRET:'test-only-secret-at-least-32-characters'},p={source:'Test only',events:async()=>[event()],verify:async()=>event(),scores:async()=>[final()]};
 let cookie;const req=async(path,body,headers={})=>{const r=await handle(new Request('https://paperbet.test/api/'+path,{headers:{...(cookie?{cookie}:{}),...(body?{'content-type':'application/json'}:{}),...headers},...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env,{},p);if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return r;};
 const state=await(await req('state')).json();const body={requestId:'worker-request-0001',sessionId:state.session.id,eventId:event().id,league:event().league,bookmakerKey:'test',selection:'Fixture Home',odds:2,stake:'20.00'};
 assert.equal((await req('bets',body)).status,409);assert.equal((await(await req('state')).json()).session.balance,100000);
 body.odds=2.5;assert.equal((await req('bets',body)).status,201);assert.equal((await req('bets',body)).status,200);assert.equal((await(await req('state')).json()).session.balance,98000);
 assert.equal((await req('bets',{...body,requestId:'another-request-0001'},{origin:'https://evil.test'})).status,403);
 const other=await handle(new Request('https://paperbet.test/api/state',{headers:{'oai-authenticated-user-id':'other'}}),env,{},p);assert.equal((await other.json()).session.balance,100000);
 p.verify=async()=>{throw Error('Feed unavailable');};assert.equal((await req('bets',{...body,requestId:'failure-request-0001'})).status,400);assert.equal((await(await req('state')).json()).session.balance,98000);
 // No browser request participates in this settlement job.
 await new D1Store(db).q('UPDATE bets SET start=?',Date.now()-1000).run();await settleHosted(new D1Store(db),p);await settleHosted(new D1Store(db),p);
 assert.equal((await(await req('state')).json()).session.balance,103000);assert.ok((await(await req('health')).json()).settlement.checkedAt);
 db.db.close();
});
test('D1 batch reset rollback, stale session, archived settlement, ambiguous final and failure health',async()=>{
 const db=new SQLiteD1(),s=new D1Store(db),u=await s.active('x'),e=event();await s.place('x','archive',e,e.outcomes[0],2000,'',u.id);await s.reset('x',50000);
 await assert.rejects(()=>s.place('x','stale',e,e.outcomes[0],100,'',u.id));await s.settle({...final(),completed:false,status:'postponed'},'test');assert.equal((await s.q('SELECT * FROM sessions WHERE id=?',u.id).first()).balance,98000);
 await s.settle(final(),'test');assert.equal((await s.q('SELECT * FROM sessions WHERE id=?',u.id).first()).balance,103000);assert.equal((await s.active('x')).balance,50000);
 const active=await s.active('x');await s.place('x','outage',e,e.outcomes[0],100,'',active.id);await s.q('UPDATE bets SET start=?',Date.now()-1000).run();const h=await settleHosted(s,{scores:async()=>{throw Error('Test outage');}});assert.match(h.error,/Test outage/);assert.equal((await s.active('x')).balance,49900);db.db.close();
});
test('ESPN uses supported individual UTC dates and safe default fetch binding',async()=>{
 const original=globalThis.fetch,seen=[];let p;
 globalThis.fetch=async function(url){assert.notEqual(this,p,'Worker global fetch must not receive provider as this');seen.push(new URL(url));return new Response('{"events":[]}');};
 try{p=new ESPNProvider();assert.deepEqual(await p.events('americanfootball_nfl'),[]);assert.equal(seen.length,8);assert.ok(seen.every(u=>/^\d{8}$/.test(u.searchParams.get('dates'))));assert.equal(new Set(seen.map(u=>u.searchParams.get('dates'))).size,8);}finally{globalThis.fetch=original;}
 const raw={id:'null-test-only',competitions:[{date:new Date(Date.now()+3600000).toISOString(),status:{type:{state:'pre',name:'STATUS_SCHEDULED'}},competitors:[{id:'1',homeAway:'home',team:{displayName:'Test Home'}},{id:'2',homeAway:'away',team:{displayName:'Test Away'}}],odds:[null]}]};
 assert.equal(new ESPNProvider().normalize(raw,{sport:'Soccer'}),null);
});
const parlayLegs=()=>[1,2].map((n)=>{const e={...event(),id:'test-parlay-'+n,outcomes:[{name:'Fixture Home',price:n===1?2.5:2},{name:'Fixture Away',price:1.5}]};return {event:e,outcome:e.outcomes[0]};});
const legFinal=(n,extra={})=>({...final(),id:'test-parlay-'+n,...extra});
test('parlay debits once, keeps immutable leg prices, waits for all winners and pays once',async()=>{
 const db=new SQLiteD1(),s=new D1Store(db),a=await s.active('parlay'),legs=parlayLegs();
 const ticket=await s.placeParlay('parlay','parlay-request',legs,2000,'',a.id);await s.placeParlay('parlay','parlay-request',legs,2000,'',a.id);
 assert.equal(ticket.odds,5);assert.equal((await s.active('parlay')).balance,98000);assert.equal((await s.all('SELECT * FROM bet_legs')).length,2);
 await s.settle(legFinal(1),'test-only');assert.equal((await s.active('parlay')).balance,98000);assert.equal((await s.snapshot('parlay')).bets[0].status,'open');
 await s.settle(legFinal(2),'test-only');await s.settle(legFinal(2),'test-only');await s.recoverParlays();
 assert.equal((await s.active('parlay')).balance,108000);assert.equal((await s.snapshot('parlay')).bets[0].status,'won');assert.equal((await s.all("SELECT * FROM transactions WHERE kind='settlement'")).length,1);db.db.close();
});
test('parlay loses on any lost leg; void reduction, all void refund and ambiguous result handling',async()=>{
 for(const mode of ['loss','one-void','all-void','ambiguous']){
  const db=new SQLiteD1(),s=new D1Store(db),a=await s.active(mode);await s.placeParlay(mode,'request-'+mode,parlayLegs(),2000,'',a.id);
  const voided={status:'voided',voidConfirmed:true,authoritative:true};
  await s.settle(legFinal(1,mode==='loss'?{scores:[{name:'Fixture Home',score:'1'},{name:'Fixture Away',score:'2'}]}:mode==='ambiguous'?{completed:false,status:'postponed'}:voided),'test');
  await s.settle(legFinal(2,mode==='all-void'?voided:{}),'test');
  const b=(await s.snapshot(mode)).bets[0];assert.equal(b.status,({loss:'lost','one-void':'won','all-void':'void',ambiguous:'unresolved'})[mode]);assert.equal((await s.active(mode)).balance,({loss:98000,'one-void':102000,'all-void':100000,ambiguous:98000})[mode]);db.db.close();
 }
});
test('parlay rejects same-game and overspend, atomically rolls back legs, preserves archived payouts and recovers interruptions',async()=>{
 const db=new SQLiteD1(),s=new D1Store(db),a=await s.active('u'),legs=parlayLegs();
 await assert.rejects(()=>s.placeParlay('u','duplicate-game',[legs[0],legs[0]],2000,'',a.id));
 await assert.rejects(()=>s.placeParlay('u','too-much',legs,100001,'',a.id));assert.equal((await s.all('SELECT * FROM bets')).length,0);assert.equal((await s.all('SELECT * FROM bet_legs')).length,0);
 const b=await s.placeParlay('u','valid',legs,2000,'',a.id);await s.reset('u',50000);
 // Simulate a process interruption after recording final legs but before ticket aggregation.
 await s.q("UPDATE bet_legs SET status='won' WHERE bet_id=?",b.id).run();await s.recoverParlays();await s.recoverParlays();
 assert.equal((await s.active('u')).balance,50000);assert.equal((await s.q('SELECT balance FROM sessions WHERE id=?',a.id).first()).balance,108000);db.db.close();
});
test('HTTP parlay rechecks every leg and requires explicit acceptance; job polls real leg identifiers only',async()=>{
 const db=new SQLiteD1(),env={DB:db,SESSION_SECRET:'test-secret-with-at-least-32-characters'},legs=parlayLegs(),seen=[];
 const p={source:'Test only',verify:async(key,id)=>legs.find(l=>l.event.id===id).event,scores:async(key,ids)=>{seen.push(...ids);return ids.map(id=>({...final(),id}));}};
 const userHeaders={'oai-authenticated-user-id':'parlay-test','content-type':'application/json'},req=(path,body)=>handle(new Request('https://paperbet.test/api/'+path,{headers:userHeaders,...(body?{method:'POST',body:JSON.stringify(body)}:{})}),env,{},p);
 const st=await(await req('state')).json(),body={requestId:'parlay-http-request-0001',sessionId:st.session.id,stake:'20.00',legs:legs.map(l=>({eventId:l.event.id,league:l.event.league,bookmakerKey:l.event.bookmakerKey,selection:l.outcome.name,odds:l.outcome.price}))};body.legs[1].odds=3;
 assert.equal((await req('bets',body)).status,409);assert.equal((await(await req('state')).json()).session.balance,100000);body.legs[1].odds=2;assert.equal((await req('bets',body)).status,201);assert.equal((await req('bets',body)).status,200);
 await new D1Store(db).q('UPDATE bet_legs SET start=?',Date.now()-1000).run();await settleHosted(new D1Store(db),p);
 assert.deepEqual(seen.sort(),['test-parlay-1','test-parlay-2']);const state=await(await req('state')).json();assert.equal(state.session.balance,108000);assert.equal(state.bets[0].legs.length,2);db.db.close();
});
test('Worker soccer daily endpoint groups competitions without ledger writes and isolates feed failures',async()=>{
 const db=new SQLiteD1(),s=new D1Store(db),before=await s.all('SELECT * FROM sessions');const p={source:'Test only',fixtures:async(c,w)=>{if(c.slug==='eng.1')throw Error('Test outage');return {events:c.slug==='uefa.champions'?[{...event(),league:c.key,start:w.start+3600000}]:[]};}};
 const r=await handle(new Request('https://paperbet.test/api/soccer?date=2026-12-01&timezone=Pacific%2FKiritimati&batch=0',{headers:{'oai-authenticated-user-id':'test'}}),{DB:db},{},p);const data=await r.json();assert.equal(r.status,200);assert.equal(data.competitions.length,5);assert.equal(data.competitions[0].key,'soccer_uefa_champs_league');assert.equal(data.competitions[0].events.length,1);assert.match(data.competitions[1].error,/outage/);assert.deepEqual(await s.all('SELECT * FROM sessions'),before);db.db.close();
});
test('new soccer competition singles and cross-competition D1 parlays settle regulation results exactly once',async()=>{
 const db=new SQLiteD1(),s=new D1Store(db),a=await s.active('soccer');const competitions=['soccer_fa_cup','soccer_uefa_conference_league'];const legs=competitions.map((league,i)=>{const e={...event(),id:'soccer-test-'+i,league,sport:'Soccer',period:'regulation_90',outcomes:[{id:'draw',name:'Draw',price:3.2},{id:'h',name:'Fixture Home',price:2.5},{id:'a',name:'Fixture Away',price:2.5}]};return {event:e,outcome:e.outcomes[0]};});
 await s.place('soccer','single-soccer',legs[0].event,legs[0].outcome,1000,'journal',a.id);const ticket=await s.placeParlay('soccer','cross-competition',legs,1000,'journal',a.id);assert.equal((await s.active('soccer')).balance,98000);
 for(const l of legs){const r={...final(),id:l.event.id,sport_key:l.event.league,period:'unverified_period',scores:[{name:'Fixture Home',score:'4'},{name:'Fixture Away',score:'3'}]};await s.settle(r,'Test extra-time ambiguity');}assert.equal((await s.active('soccer')).balance,98000);
 for(const l of legs){const r={...final(),id:l.event.id,sport_key:l.event.league,period:'regulation_90',scores:[{name:'Fixture Home',score:'1'},{name:'Fixture Away',score:'1'}]};await s.settle(r,'Test regulation');await s.settle(r,'Test retry');}
 assert.equal((await s.active('soccer')).balance,98000+3200+Math.round(1000*ticket.odds));assert.equal((await s.snapshot('soccer')).bets.length,2);assert.equal((await s.all("SELECT * FROM transactions WHERE kind='settlement'")).length,2);db.db.close();
});
test('an interrupted Worker request cannot poison later requests with its queued/inflight promises',async()=>{
 const {AsyncLocalStorage}=await import('node:async_hooks');const context=new AsyncLocalStorage(),original=globalThis.fetch;const pending=[];let secondFetches=0;
 const payload=url=>JSON.stringify({leagues:[{slug:new URL(url).pathname.split('/').at(-2)}],events:[]});
 globalThis.fetch=function(url){if(context.getStore()==='ended-request')return new Promise(resolve=>pending.push(()=>resolve(new Response(payload(url)))));secondFetches++;return Promise.resolve(new Response(payload(url)));};
 const request=()=>new Request('https://paperbet.test/api/soccer?date=2026-12-01&timezone=UTC&batch=0',{headers:{'oai-authenticated-user-id':'test'}}),env={DB:{}};
 let first;try{first=context.run('ended-request',()=>handle(request(),env));await new Promise(r=>setImmediate(r));assert.equal(pending.length,4);const second=await Promise.race([context.run('new-request',()=>handle(request(),env)),new Promise((_,reject)=>setTimeout(()=>reject(Error('New request reused another request’s unresolved promises')),250))]);const data=await second.json();assert.equal(second.status,200);assert.equal(data.competitions.length,5);assert.ok(data.competitions.every(c=>!c.error));assert.equal(secondFetches,5);}finally{try{for(let round=0;round<3;round++){while(pending.length)pending.shift()();await new Promise(r=>setImmediate(r));}if(first)await first;}finally{globalThis.fetch=original;}}
});
test('D1 soccer early-payout singles and parlay legs retain rules and settle exactly once',async()=>{
 const db=new SQLiteD1(),s=new D1Store(db),a=await s.active('two-up');const legs=[1,2].map(n=>{const e={...event(),id:'two-up-'+n,league:n===1?'soccer_fa_cup':'soccer_epl',sport:'Soccer',period:'regulation_90',soccerTwoUp:true};return {event:e,outcome:e.outcomes[0]};});
 await s.place('two-up','single-rule',legs[0].event,legs[0].outcome,1000,'',a.id);const ticket=await s.placeParlay('two-up','parlay-rule',legs,1000,'',a.id);assert.equal((await s.active('two-up')).balance,98000);
 for(const l of legs){const r={id:l.event.id,sport_key:l.event.league,period:'regulation_90',status:'final',completed:true,authoritative:true,scores:[{name:'Fixture Home',score:'2'},{name:'Fixture Away',score:'3'}],regulationTimeline:{verified:true,leaders:[{teamName:'Fixture Home',teamId:'h'}]}};await s.settle(r,'Test final timeline');await s.settle(r,'Test duplicate');}
 const snapshot=await s.snapshot('two-up');assert.equal(snapshot.session.balance,98000+2500+Math.round(1000*ticket.odds));const parent=snapshot.bets.find(b=>b.league==='parlay');assert.ok(parent.legs.every(l=>JSON.parse(l.market).soccerTwoUp));assert.ok(parent.legs.every(l=>JSON.parse(l.result).settlementReason==='two_goal_lead'));assert.equal((await s.all("SELECT * FROM transactions WHERE kind='settlement'")).length,2);db.db.close();
});
test('Worker placement records requested two-goal rule only for soccer team selections',async()=>{
 const db=new SQLiteD1(),e={...event(),sport:'Soccer',league:'soccer_epl',period:'regulation_90',outcomes:[{name:'Fixture Home',price:2.5},{name:'Draw',price:3}]},p={source:'Test only',verify:async()=>structuredClone(e)},env={DB:db};const headers={'oai-authenticated-user-id':'rule-test','content-type':'application/json'};const state=await(await handle(new Request('https://paperbet.test/api/state',{headers}),env,{},p)).json();
 for(const [i,name]of ['Fixture Home','Draw'].entries()){const body={requestId:'new-rule-request-'+i,sessionId:state.session.id,eventId:e.id,league:e.league,bookmakerKey:'test',selection:name,odds:e.outcomes[i].price,stake:'1',soccerTwoUp:true};const r=await handle(new Request('https://paperbet.test/api/bets',{headers,method:'POST',body:JSON.stringify(body)}),env,{},p);assert.equal(r.status,201);assert.equal(JSON.parse((await r.json()).bet.market).soccerTwoUp,i===0);}db.db.close();
});
test('opening state retries due results and live early-payout parlay legs without duplicate credits',async()=>{const db=new SQLiteD1(),s=new D1Store(db),user='chatgpt:live-owner',session=await s.active(user);try{const e={...event(),id:'live-match',league:'soccer_epl',sport:'Soccer',period:'regulation_90',homeId:'h',awayId:'a',soccerTwoUp:true},other={...e,id:'future-match'};await s.placeParlay(user,'live-ticket-request',[{event:e,outcome:e.outcomes[0]},{event:other,outcome:other.outcomes[0]}],1000,'',session.id);await s.q('UPDATE bet_legs SET start=? WHERE event_id=?',Date.now()-1000,e.id).run();let calls=0;const p={source:'Test only',scores:async(key,ids)=>{calls++;return [{id:e.id,sport_key:e.league,status:'live',completed:false,authoritative:true,period:e.period,scores:[{id:'h',name:e.home,score:'2'},{id:'a',name:e.away,score:'0'}],regulationTimeline:{verified:true,scope:'live_regulation',leaders:[{teamId:'h',teamName:e.home}],goals:[]}}];}};const request=()=>handle(new Request('https://paperbet.test/api/state?results=refresh',{headers:{'oai-authenticated-user-id':'live-owner'}}),{DB:db},{},p);let r=await request();assert.equal(r.status,200);let state=await r.json();assert.equal(state.bets[0].legs[0].status,'won');assert.equal(state.bets[0].legs[1].status,'open');assert.equal(state.session.balance,99000);await request();assert.equal(calls,1);assert.equal((await s.active(user)).balance,99000);}finally{db.db.close();}});
test('hosted push subscriptions enforce ownership and settlement trigger queues each wager',async()=>{const {PushDelivery}=await import('../push.js'),pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']),raw=Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url'),privateJwk=JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey)),db=new SQLiteD1(),store=new D1Store(db),env={DB:db,PUSH_PUBLIC_KEY:raw,PUSH_PRIVATE_JWK:privateJwk},endpoint='https://web.push.apple.com/test-fixture';const sub={endpoint,keys:{p256dh:raw,auth:Buffer.alloc(16,1).toString('base64url')}};try{const req=(user,body)=>handle(new Request('https://paperbet.test/api/push/subscribe',{method:'POST',headers:{'oai-authenticated-user-id':user,'content-type':'application/json'},body:JSON.stringify(body)}),env);assert.equal((await req('owner',{subscription:sub})).status,200);assert.equal((await req('other',{subscription:sub})).status,400);const session=await store.active('chatgpt:owner'),e=event();await store.place('chatgpt:owner','push-test-request',e,e.outcomes[0],1000,'',session.id);await store.settle(final(),'Test fixture');assert.equal((await store.all("SELECT * FROM push_outbox WHERE kind='settlement'")).length,1);assert.equal((await store.active('chatgpt:owner')).balance,101500);const payload=await(await handle(new Request('https://paperbet.test/api/state',{headers:{'oai-authenticated-user-id':'owner'}}),env,{}, {source:'Test only',scores:async()=>[]})).json();assert.equal(payload.pushPublicKey,raw);assert.ok(!JSON.stringify(payload).includes(privateJwk));}finally{db.db.close();}});
test('hosted timeline endpoint validates wager ownership and parlay index without changing the ledger',async()=>{
 const db=new SQLiteD1(),s=new D1Store(db),u='chatgpt:timeline-owner',session=await s.active(u),e=event();
 const b=await s.place(u,'timeline-worker-0001',e,e.outcomes[0],100,'',session.id);
 const legs=[{event:{...e,id:'leg-one'},outcome:e.outcomes[0]},{event:{...e,id:'leg-two'},outcome:e.outcomes[0]}];
 const parlay=await s.placeParlay(u,'timeline-worker-0002',legs,100,'',session.id);
 let requested=[];const p={matchDetails:async bet=>{requested.push(bet.event_id);return {events:[],source:'Test fixture'};}};
 const req=(id,leg,owner='timeline-owner')=>handle(new Request('https://paperbet.test/api/match?'+new URLSearchParams({betId:id,...(leg===null?{}:{leg})}),{headers:{'oai-authenticated-user-id':owner}}),{DB:db},{},p);
 assert.equal((await req(b.id,null)).status,200);assert.equal((await req(parlay.id,'0')).status,200);assert.equal((await req(parlay.id,'0','another')).status,404);assert.equal((await req(parlay.id,'9')).status,404);assert.equal((await req(parlay.id,null)).status,404);
 assert.deepEqual(requested,[e.id,'leg-one']);assert.equal((await s.active(u)).balance,99800);assert.equal((await s.q('SELECT COUNT(*) n FROM transactions').first()).n,3);
});
