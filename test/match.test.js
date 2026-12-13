import test from 'node:test';import assert from 'node:assert/strict';
import {matchFromSummary,wagerMatchDetails} from '../match.js';
import {ESPNProvider} from '../espn.js';import {Store} from '../store.js';
const bet={event_id:'espn:20261213:123',league:'soccer_epl',sport:'Soccer',home:'Home',away:'Away'};
const goal=(id,team,clock,value,period=1,type='goal')=>({id,team:{id:team},clock:{displayValue:clock,value},period:{number:period},scoringPlay:true,type:{type},participants:[{athlete:{displayName:'Test scorer'}}]});
const fixture=(goals=[],scores=[0,0],state='in')=>({_retrievedAt:1000,header:{competitions:[{id:'123',status:{type:{state,completed:state==='post',shortDetail:state==='post'?'FT':"65'"}},competitors:[{id:'h',homeAway:'home',team:{displayName:'Home'},score:String(scores[0])},{id:'a',homeAway:'away',team:{displayName:'Away'},score:String(scores[1])}]}]},keyEvents:goals});
test('live timeline maps goals by team ID, keeps stoppage-time order and shows score progression',()=>{
 const raw=fixture([goal('4','a',"61'",3610,2),goal('3','h',"45'+3'",2700),goal('1','h',"15'",890),goal('2','a',"45'+1'",2700)],[2,2]);
 raw.header.competitions[0].competitors.reverse();
 const d=matchFromSummary(raw,bet);assert.equal(d.status,'live');assert.equal(d.complete,true);assert.deepEqual(d.events.map(e=>e.id),['1','2','3','4']);assert.deepEqual(d.events.map(e=>e.side),['home','away','home','away']);assert.deepEqual(d.events[2].scores,[2,1]);assert.equal(d.events[3].player,'Test scorer');
});
test('knockout timeline labels extra time and own/penalty goals, excludes shootout entries',()=>{
 const raw=fixture([goal('1','h',"90'+4'",5400,2,'own-goal'),goal('2','a',"113'",6720,4,'penalty---scored'),{...goal('3','h',"120'",7200,5),shootout:true}],[1,1],'post');
 const d=matchFromSummary(raw,bet);assert.equal(d.events.length,2);assert.equal(d.events[1].phase,'Extra time');assert.equal(d.events[1].label,'Penalty goal');assert.equal(d.events[0].label,'Own goal');assert.equal(d.complete,true);
});
test('missing goals, unknown teams or VAR cannot create a verified progression or a false goalless match',()=>{
 for(const raw of [fixture([], [2,1]),fixture([goal('1','unknown',"5'",250)],[1,0]),{...fixture(),keyEvents:undefined},fixture([{id:'var',type:{type:'var'}}])]){
  const d=matchFromSummary(raw,bet);assert.equal(d.complete,false);assert.ok(d.warning);assert.ok(d.events.every(e=>e.scores===null));
 }
 assert.equal(matchFromSummary(fixture([], [0,0],'post'),bet).complete,true);
 assert.throws(()=>matchFromSummary(fixture(),{...bet,event_id:'espn:20261213:999'}),/identity/);
});
test('saved timeline fallback is explicitly dated and remaps competitor order without fetching unrelated events',async()=>{
 const saved={...bet,result:JSON.stringify({status:'final',verifiedAt:500,scores:[{id:'a',name:'Away',score:'0'},{id:'h',name:'Home',score:'1'}],regulationTimeline:{verified:true,goals:[{eventId:'g',teamId:'h',clock:"8'",period:1,scores:[0,1]}]}})};
 const d=await wagerMatchDetails({matchDetails:async()=>{throw Error('Outage');}},saved);assert.equal(d.saved,true);assert.deepEqual(d.events[0].scores,[1,0]);assert.equal(d.checkedAt,500);assert.match(d.warning,/saved/);
 await assert.rejects(wagerMatchDetails({},bet),/unavailable/);
});
test('ESPN match fetches use stable IDs and cache repeat openings',async()=>{
 let calls=0;const p=new ESPNProvider({fetcher:async url=>{calls++;assert.match(url,/soccer\/eng.1\/summary\?event=123$/);return new Response(JSON.stringify(fixture()));}});
 await p.matchDetails(bet);await p.matchDetails(bet);assert.equal(calls,1);
});
test('NHL goal timeline preserves period clock and supplied score, excluding shootout',()=>{
 const raw=fixture([], [1,0]);raw.scoringPlays=[{...goal('1','h','08:11',491),homeScore:1,awayScore:0},{...goal('2','a','00:00',0,5),shootout:true}];
 const d=matchFromSummary(raw,{...bet,sport:'Hockey'});assert.equal(d.complete,true);assert.equal(d.events[0].clock,'08:11');assert.equal(d.events[0].label,'Goal');assert.deepEqual(d.events[0].scores,[1,0]);
});
test('Node wager lookup restricts singles and parlay legs to the owner, including archived sessions',()=>{
 const s=new Store(':memory:'),session=s.active('u');const e=id=>({id,league:'soccer_epl',sport:'Soccer',home:'Home',away:'Away',start:Date.now()+3600000,period:'regulation_90',bookmaker:'Test',updated:Date.now(),outcomes:[{name:'Home',price:2}]});
 const single=s.place('u','timeline-request-1',e('123'),{name:'Home',price:2},100,'',session.id);
 const legs=['234','345'].map(id=>({event:e(id),outcome:{name:'Home',price:2}}));const parlay=s.placeParlay('u','timeline-request-2',legs,100,'',session.id);s.reset('u',100000);
 assert.equal(s.matchBet('u',single.id,null).event_id,'123');assert.equal(s.matchBet('u',parlay.id,'0').event_id,'234');assert.equal(s.matchBet('other',parlay.id,'0'),null);assert.equal(s.matchBet('u',parlay.id,'2'),null);assert.equal(s.matchBet('u',parlay.id,'-1'),null);assert.equal(s.matchBet('u',parlay.id,null),null);
});
test('NHL summaries can use plays rather than scoringPlays and provide only a display clock',()=>{
 const raw=fixture([], [1,0]);raw.plays=[{id:'start',scoringPlay:false}, {...goal('goal','h','2:56',undefined),homeScore:1,awayScore:0}];
 const d=matchFromSummary(raw,{...bet,sport:'Hockey'});assert.equal(d.complete,true);assert.equal(d.events.length,1);assert.equal(d.events[0].clock,'2:56');
});
test('standalone HTTP match route serves only the signed browser owner and performs no settlement',async()=>{
 const {createApp}=await import('../server.js'),{Readable}=await import('node:stream'),{createHmac}=await import('node:crypto');
 const store=new Store(':memory:'),secret='match-test-secret-with-more-than-thirty-two-characters',session=store.active('owner');
 const e={id:bet.event_id,league:bet.league,sport:bet.sport,home:'Home',away:'Away',start:Date.now()+3600000,period:'regulation_90',bookmaker:'Test',updated:Date.now()};
 const b=store.place('owner','node-match-request-1',e,{name:'Home',price:2},100,'',session.id);let calls=0;
 const {server}=createApp({store,secret,provider:{matchDetails:async row=>{calls++;assert.equal(row.event_id,bet.event_id);return matchFromSummary(fixture(),row);}}});
 const read=(owner)=>new Promise(resolve=>{const request=Readable.from([]);request.url='/api/match?betId='+b.id;request.method='GET';request.headers={host:'localhost',cookie:'paperbet='+owner+'.'+createHmac('sha256',secret).update(owner).digest('hex')};let status=200;server.emit('request',request,{setHeader(){},writeHead(code){status=code;},end(data){resolve({status,data:JSON.parse(data)});}});});
 assert.equal((await read('owner')).data.events.length,0);assert.equal((await read('another')).status,404);assert.equal(calls,1);assert.equal(store.active('owner').balance,99900);assert.equal(store.snapshot('owner').bets[0].status,'open');server.close();
});
