import {wagerMatchDetails} from '../match.js';
import {PushDelivery,pushConfig,pushConfigured} from '../push.js';
import {suggestedLeg} from '../suggestions.js';
import {soccerBatch,soccerCompetitions,dailySportBatch} from '../soccer.js';
import {ESPNProvider} from '../espn.js';
import {stakeCents,leagues,parlayOdds} from '../domain.js';
import {D1Store} from './d1-store.js';
const ASSETS = {}; // Build embeds the existing public/ files here.
const security={'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https://a.espncdn.com; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"};
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...security,'Content-Type':'application/json','Cache-Control':'no-store',...extra}});
export async function settleHosted(store,p=new ESPNProvider(),{user,force=false,push}={}){
 const now=Date.now();const lease=await store.q("INSERT INTO jobs VALUES('settlement',?) ON CONFLICT(key) DO UPDATE SET lease_until=excluded.lease_until WHERE lease_until<? RETURNING key",now+120000,now).first();
 if(!lease)return {busy:true};
 let checked=0,errors=[];
 try{
  const pending=user?await store.userDueEvents(user,now,force):await store.dueEvents(now);
  for(let i=0;i<pending.length;i+=4)await Promise.all(pending.slice(i,i+4).map(async b=>{try{for(const r of await p.scores(b.league,[b.event_id]))await store.settle(r,p.source);checked++;}catch(e){errors.push(b.league+': '+e.message);}finally{await store.markChecked(b.event_id,b.league);}}));
  await store.recoverParlays();
  if(push)try{await push.deliver(user);}catch{}
  const remaining={n:(user?await store.userDueEvents(user):await store.dueEvents()).length};
  const health={checkedAt:Date.now(),checked,remaining:remaining.n,error:errors.length?errors.join('; '):null,cadence:'Cloud task hourly; retries on next run; no browser required'};
  if(!user)await store.q('INSERT INTO health VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value','settlement',JSON.stringify(health)).run();return health;
 }finally{await store.q("UPDATE jobs SET lease_until=0 WHERE key='settlement'").run();}
}
async function identity(request,secret){
 // Sites sign-in is the persistent identity for normal visitors, including installed PWAs.
 const signedIn=request.headers.get('oai-authenticated-user-id');if(signedIn)return {user:'chatgpt:'+signedIn};
 // Preserve signed browser sessions for authorized service verification without a visitor identity.
 if(!secret||secret.length<32)throw Error('Session secret is not configured');
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
 const cookie=(request.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(c=>c.startsWith('paperbet='))?.slice(9);const [id,sig]=cookie?.split('.')||[];
 if(/^[a-f0-9]{64}$/.test(id||'')&&/^[a-f0-9]{64}$/.test(sig||'')){const bytes=Uint8Array.from(sig.match(/../g),v=>parseInt(v,16));if(await crypto.subtle.verify('HMAC',key,bytes,new TextEncoder().encode(id)))return {user:id};}
 const user=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');const mac=Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(user))),n=>n.toString(16).padStart(2,'0')).join('');
 return {user,cookie:`paperbet=${user}.${mac}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=31536000`};
}
// Never retain fetch promises, queues, or response objects across Worker request lifetimes.
export async function handle(request,env,ctx={},p=new ESPNProvider()){
 const url=new URL(request.url);
 try{
  if(request.method==='POST'&&request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return json({error:'Cross-origin request blocked'},403);
  if(url.pathname==='/mcp'&&request.method==='POST'){
   const rpc=await request.json();let result;
   if(rpc.method==='server/discover')result={supportedVersions:['2026-07-28'],capabilities:{tools:{}}};
   else if(rpc.method==='tools/list')result={tools:[{name:'settle_paperbet',description:'Fetch genuine ESPN results and settle eligible virtual-money bets once. Never accepts odds or result overrides. Call without a browser.',inputSchema:{type:'object',properties:{},additionalProperties:false}},{name:'paperbet_health',description:'Read the last persisted PaperBet background settlement check.',inputSchema:{type:'object',properties:{},additionalProperties:false}}]};
   else if(rpc.method==='tools/call'){
    const store=new D1Store(env.DB);let data;
    if(rpc.params?.name==='settle_paperbet')data=await settleHosted(store,p,{push:new PushDelivery(store,pushConfig(env))});
    else if(rpc.params?.name==='paperbet_health')data=JSON.parse((await store.q("SELECT value FROM health WHERE key='settlement'").first())?.value||'null');
    else return json({jsonrpc:'2.0',id:rpc.id,error:{code:-32601,message:'Unknown tool'}});
    result={content:[{type:'text',text:JSON.stringify(data)}]};
   }else if(rpc.method==='notifications/initialized')return new Response(null,{status:204});
   else return json({jsonrpc:'2.0',id:rpc.id,error:{code:-32601,message:'Unknown method'}});
   return json({jsonrpc:'2.0',id:rpc.id,result});
  }
  if(!url.pathname.startsWith('/api/')){const a=ASSETS[url.pathname];if(!a)return json({error:'Not found'},404);if(!['GET','HEAD'].includes(request.method))return json({error:'Method not allowed'},405);return new Response(request.method==='HEAD'?null:Uint8Array.from(atob(a.body),c=>c.charCodeAt(0)),{headers:{...security,'Content-Type':a.type,'Cache-Control':['/','/sw.js','/app.js','/match-centre.js','/style.css','/manifest.webmanifest'].includes(url.pathname)?'no-cache':'public,max-age=300'}});}
  const store=new D1Store(env.DB);
  if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed'},405);
  let body={};if(request.method==='POST'){
   if(request.headers.get('origin')&&request.headers.get('origin')!==url.origin)return json({error:'Cross-origin request blocked'},403);
   if(request.headers.get('content-type')?.split(';')[0]!=='application/json')return json({error:'Use application/json'},415);
   if(Number(request.headers.get('content-length'))>16000)return json({error:'Request too large'},413);
   const reader=request.body?.getReader();let text='',size=0;const decoder=new TextDecoder();if(reader)while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>16000){await reader.cancel();return json({error:'Request too large'},413);}text+=decoder.decode(value,{stream:true});}body=JSON.parse(text||'{}');
  }
  // The independent Site is owner-private. Sites service authorization protects this
  // updater; no simulated outcome input exists. Never expose it on a public Site.
  if(url.pathname==='/api/admin/settle'&&request.method==='POST')return json(await settleHosted(store,p,{push:new PushDelivery(store,pushConfig(env))}));
  if(url.pathname.startsWith('/api/admin/'))return json({error:'Hosted reconciliation is unavailable; unresolved exceptions require reviewed implementation'},404);
  if(url.pathname==='/api/health'&&request.method==='GET')return json({version:'1.7.0',storage:'D1',source:p.source,settlement:JSON.parse((await store.q("SELECT value FROM health WHERE key='settlement'").first())?.value||'null')});
  const who=await identity(request,env.SESSION_SECRET),send=(data,status=200)=>json(data,status,who.cookie?{'Set-Cookie':who.cookie}:{}),user=who.user;
  if(url.pathname==='/api/state'&&request.method==='GET'){const resultCheck=await settleHosted(store,p,{user,force:url.searchParams.get('results')==='refresh',push:new PushDelivery(store,pushConfig(env))});return send({pushPublicKey:pushConfigured(pushConfig(env))?env.PUSH_PUBLIC_KEY:null,resultCheck,...(p.liveSnapshot?await p.liveSnapshot(await store.snapshot(user,Object.fromEntries(url.searchParams))):await store.snapshot(user,Object.fromEntries(url.searchParams))),identityMode:request.headers.has('oai-authenticated-user-id')?'ChatGPT sign-in':'browser session',parlaysSupported:true,connected:true,source:p.source,quota:null,settlement:JSON.parse((await store.q("SELECT value FROM health WHERE key='settlement'").first())?.value||'null')});}
  if(url.pathname==='/api/match'&&request.method==='GET'){
  const bet=await store.matchBet(user,url.searchParams.get('betId'),url.searchParams.get('leg'));
  if(!bet)return send({error:'Wager game not found'},404);
  return send(await wagerMatchDetails(p,bet));
 }
 if(url.pathname==='/api/push/status'&&request.method==='POST')return send(await new PushDelivery(store,pushConfig(env)).status(user,body.endpoint));
  if(url.pathname==='/api/push/subscribe'&&request.method==='POST')return send(await new PushDelivery(store,pushConfig(env)).subscribe(user,body.subscription));
  if(url.pathname==='/api/push/unsubscribe'&&request.method==='POST')return send(await new PushDelivery(store,pushConfig(env)).unsubscribe(user,body.endpoint));
  if(url.pathname==='/api/leagues'&&request.method==='GET')return send({leagues,soccerCompetitions,configured:true});
  if(url.pathname==='/api/soccer'&&request.method==='GET')return send(await soccerBatch(p,{date:url.searchParams.get('date'),timeZone:url.searchParams.get('timezone')||'UTC',batch:url.searchParams.get('batch'),fresh:url.searchParams.get('refresh')==='1'}));
  if(url.pathname==='/api/daily'&&request.method==='GET')return send(await dailySportBatch(p,{date:url.searchParams.get('date'),timeZone:url.searchParams.get('timezone')||'UTC',sport:url.searchParams.get('sport'),fresh:url.searchParams.get('refresh')==='1'}));
  if(url.pathname==='/api/suggestions'&&request.method==='GET')return send(await suggestedLeg(p,url.searchParams.get('league'),url.searchParams.get('event')));
  if(url.pathname==='/api/events'&&request.method==='GET'){const events=await p.events(url.searchParams.get('league'));return send({events,source:p.source,fetchedAt:Date.now(),coverage:p.coverage});}
  if(url.pathname==='/api/bets'&&request.method==='POST'){
   if(!/^[\w-]{16,100}$/.test(body.requestId||''))throw Error('Valid request identifier required');
   const duplicate=await store.duplicate(user,body.requestId);if(duplicate)return send({bet:duplicate});
   const stake=stakeCents(body.stake);
   if(body.legs!==undefined){
    if(!Array.isArray(body.legs)||body.legs.length<2||body.legs.length>8)throw Error('Choose 2–8 legs from different games');
    if(new Set(body.legs.map(l=>l.eventId)).size!==body.legs.length)throw Error('Same-game parlays are not supported');
    const verified=[];for(const l of body.legs){const event=await p.verify(l.league,l.eventId,l.bookmakerKey),outcome=event.outcomes.find(o=>o.name===l.selection);if(!outcome)throw Error('A parlay selection is no longer available');event.soccerTwoUp=l.soccerTwoUp===true&&event.sport==='Soccer'&&outcome.name!=='Draw';verified.push({event,outcome});}
    parlayOdds(verified);
    if(verified.some((l,i)=>l.outcome.price!==body.legs[i].odds))return send({error:'Parlay odds changed. Review every leg and accept the new prices.',legs:verified},409);
    return send({bet:await store.placeParlay(user,body.requestId,verified,stake,String(body.note||''),body.sessionId)},201);
   }
   const event=await p.verify(body.league,body.eventId,body.bookmakerKey),outcome=event.outcomes.find(o=>o.name===body.selection);
   if(!outcome)throw Error('Selection no longer available');event.soccerTwoUp=body.soccerTwoUp===true&&event.sport==='Soccer'&&outcome.name!=='Draw';if(outcome.price!==body.odds)return send({error:'Odds changed. Review and accept the new price.',event,outcome},409);
   return send({bet:await store.place(user,body.requestId,event,outcome,stake,String(body.note||''),body.sessionId)},201);
  }
  if(url.pathname==='/api/reset'&&request.method==='POST'){if(body.confirmation!=='RESET')throw Error('Reset confirmation required');await store.reset(user,body.starting);return send({ok:true});}
  if(url.pathname==='/api/note'&&request.method==='POST'){await store.q('UPDATE bets SET note=? WHERE id=? AND user_id=?',String(body.note||'').slice(0,2000),body.id,user).run();return send({ok:true});}
  if(url.pathname==='/api/export'&&request.method==='GET')return send({exportedAt:new Date().toISOString(),...await store.snapshot(user),allBets:await store.all('SELECT * FROM bets WHERE user_id=?',user),transactions:await store.all('SELECT * FROM transactions WHERE user_id=?',user),legs:await store.all('SELECT l.* FROM bet_legs l JOIN bets b ON b.id=l.bet_id WHERE b.user_id=?',user)});
  return json({error:'Not found'},404);
 }catch(e){const msg=String(e.message).replace(/^D1_ERROR: /,'').replace(/: SQLITE_CONSTRAINT.*$/,'');return json({error:/fetch failed/i.test(msg)?'Sports data connection failed. No bet was placed.':msg},400);}
}
export default {fetch:handle};
