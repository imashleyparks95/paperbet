import {matchFromSummary} from './match.js';
import {leagues} from './domain.js';
import {soccerCompetitions} from './soccer.js';
const paths={americanfootball_nfl:'football/nfl',americanfootball_ncaaf:'football/college-football',basketball_nba:'basketball/nba',basketball_ncaab:'basketball/mens-college-basketball',baseball_mlb:'baseball/mlb',icehockey_nhl:'hockey/nhl',soccer_epl:'soccer/eng.1',soccer_uefa_champs_league:'soccer/uefa.champions',soccer_spain_la_liga:'soccer/esp.1',soccer_germany_bundesliga:'soccer/ger.1',soccer_italy_serie_a:'soccer/ita.1',soccer_france_ligue_one:'soccer/fra.1',soccer_usa_mls:'soccer/usa.1'};
for(const c of soccerCompetitions)paths[c.key]='soccer/'+c.slug;
const day=t=>new Date(t).toISOString().slice(0,10).replaceAll('-','');
export function decimalAmerican(value){const s=String(value).trim().toUpperCase();if(s==='EVEN'||s==='EVS')return 2;if(!/^[+-]?\d+$/.test(s))return null;const n=Number(s);return Math.abs(n)>=100?(n>0?1+n/100:1+100/-n):null;}
// A final, complete regulation timeline is required. Missing/VAR-ambiguous data is never guessed.
export function regulationGoalTimeline(competition,scores,keyEvents,{live=false}={}){
 const unverified={verified:false,leaders:[],goals:[]};
 if(!Array.isArray(keyEvents)||!Array.isArray(scores)||scores.length!==2)return unverified;
 if(live){const status=competition.status?.type,period=Number(competition.status?.period);if(period>2||status?.state!=='in'||!([1,2].includes(period)||['STATUS_FIRST_HALF','STATUS_SECOND_HALF','STATUS_HALFTIME'].includes(status.name)))return unverified;}else if(!keyEvents.some(e=>e.type?.type==='end-regular-time'&&Number(e.period?.number)===2))return unverified;
 const regulation=keyEvents.filter(e=>[1,2].includes(Number(e.period?.number)));
 if(regulation.some(e=>/var|cancel|disallow|overturn/i.test((e.type?.type||'')+' '+(e.type?.text||''))))return unverified;
 const scoring=regulation.filter(e=>e.scoringPlay===true),validTypes=new Set(['goal','goal---header','own-goal','penalty---scored','penalty-scored','penalty-kick---scored']);
 if(scoring.some(e=>!e.id||!validTypes.has(e.type?.type)||!scores.some(t=>String(t.id)===String(e.team?.id))||!Number.isFinite(e.clock?.value)||e.clock.value<0))return unverified;
 if(new Set(scoring.map(e=>String(e.id))).size!==scoring.length)return unverified;
 const extraMinute=e=>{const m=/^(\d+)'?\+(\d+)'?$/.exec(e.clock?.displayValue||'');return m?Number(m[1])+Number(m[2]):null;};
 const order=(a,b)=>{const base=Number(a.period.number)-Number(b.period.number)||a.clock.value-b.clock.value;if(base)return base;const am=extraMinute(a),bm=extraMinute(b);if(am!==null&&bm!==null&&am!==bm)return am-bm;const aw=Date.parse(a.wallclock),bw=Date.parse(b.wallclock);return Number.isFinite(aw)&&Number.isFinite(bw)?aw-bw:0;};
 scoring.sort(order);
 if(scoring.some((e,i)=>i&&order(e,scoring[i-1])===0))return unverified;
 const count=scores.map(()=>0),leaders=[],goals=[];
 for(const e of scoring){const index=scores.findIndex(t=>String(t.id)===String(e.team.id));count[index]++;const point={eventId:String(e.id),teamId:String(e.team.id),teamName:scores[index].name,period:Number(e.period.number),clock:e.clock.displayValue||String(e.clock.value),scores:[...count]};goals.push(point);if(count[index]-count[1-index]>=2&&!leaders.some(l=>l.teamId===point.teamId))leaders.push(point);}
 if(scores.some((s,i)=>!/^\d+$/.test(String(s.score))||count[i]!==Number(s.score)))return unverified;
 return {verified:true,scope:live?'live_regulation':'final_regulation',leaders,goals,source:'ESPN summary keyEvents; verified regulation period totals'};
}

// ESPN scoreboard form is newest-first; dated summary results verify this convention.
export function soccerRecentForm(value){
 if(typeof value!=='string'||!/^[WDL]{1,20}$/i.test(value))return [];
 return value.toUpperCase().slice(0,5).split('').reverse();
}
// US viewing metadata only; unspecified geography remains explicitly unspecified.
export function espnWatchListings(c){
 const geo=Array.isArray(c.geoBroadcasts)?c.geoBroadcasts:[];
 const rows=geo.length?geo.filter(b=>!b.region||String(b.region).toLowerCase()==='us').map(b=>({name:b.media?.shortName||b.media?.name,region:b.region?'us':'unspecified'})):(Array.isArray(c.broadcasts)?c.broadcasts:[]).flatMap(b=>(Array.isArray(b.names)?b.names:[]).map(name=>({name,region:'unspecified'})));
 const seen=new Set();return rows.filter(b=>{if(typeof b.name!=='string')return false;b.name=b.name.trim().slice(0,100);const key=b.name.toLowerCase();if(!key||seen.has(key))return false;seen.add(key);return true;});
}
export class ESPNProvider {
 constructor({fetcher=(...args)=>fetch(...args),sharedCache=globalThis.caches?.default}={}){this.fetcher=fetcher;this.key=true;this.source='ESPN public scoreboard';this.cache=new Map();this.inflight=new Map();this.quota=null;this.blockedUntil=0;this.activeRequests=0;this.queue=[];this.sharedCache=sharedCache;}
 async limited(fn){if(this.activeRequests>=4)await new Promise(resolve=>this.queue.push(resolve));else this.activeRequests++;try{return await fn();}finally{const next=this.queue.shift();if(next)next();else this.activeRequests--;}}
 async request(path,ttl=45000,{shared=true}={}){
  const old=this.cache.get(path);if(ttl>0&&old&&Date.now()-old.at<ttl)return old.data;
  const flightKey=(ttl===0?'verify:':'browse:')+path;if(this.inflight.has(flightKey))return this.inflight.get(flightKey);
  if(Date.now()<this.blockedUntil)throw Error('Public sports feed rate-limited. Please try again later.');
  const promise=this.limited(async()=>{const url='https://site.api.espn.com/apis/site/v2/sports/'+path;
   if(ttl>0&&shared&&this.sharedCache){try{const saved=await this.sharedCache.match(url);if(saved){const data=await saved.json();if(Date.now()-data._retrievedAt<ttl){this.cache.set(path,{data,at:data._retrievedAt});return data;}}}catch{}}
   if(Date.now()<this.blockedUntil)throw Error('Public sports feed rate-limited. Please try again later.');
   const r=await this.fetcher(url,{signal:AbortSignal.timeout(10000),headers:{Accept:'application/json','Cache-Control':'no-cache'}});
   if(!r.ok){if(r.status===429)this.blockedUntil=Date.now()+60000;throw Error('Public sports feed unavailable ('+r.status+')');}
   if(Number(r.headers.get('age')||0)>120)throw Error('Public feed response is stale; betting unavailable');
   const data=await r.json();data._retrievedAt=Date.now();this.cache.set(path,{data,at:data._retrievedAt});
   if(this.cache.size>240)this.cache.delete(this.cache.keys().next().value);
   if(ttl>0&&shared&&this.sharedCache)try{await this.sharedCache.put(url,new Response(JSON.stringify(data),{headers:{'Content-Type':'application/json','Cache-Control':'public,max-age='+Math.max(1,Math.floor(ttl/1000))}}));}catch{}
   return data;
  }).finally(()=>this.inflight.delete(flightKey));this.inflight.set(flightKey,promise);return promise;
 }
 // Refresh presentation status without touching accepted bets, money or settlement.
 async liveSnapshot(snapshot){
  const pending=snapshot.bets.flatMap(b=>b.legs?.length?b.legs:[b]).filter(b=>['open','live','unresolved'].includes(b.status)&&b.start<=Date.now());
  const pages=new Map();
  await Promise.all(pending.map(async b=>{try{const parsed=this.parseId(b.event_id);if(!paths[b.league])return;const key=b.league+':'+parsed.date;if(!pages.has(key))pages.set(key,this.request(paths[b.league]+'/scoreboard?limit=1000&dates='+parsed.date,30000).catch(()=>null));const data=await pages.get(key);const raw=data?.events?.find(e=>String(e.id)===parsed.id),status=raw?.competitions?.[0]?.status?.type||raw?.status?.type;
   if(!status)return;b.matchStatus=({STATUS_POSTPONED:'postponed',STATUS_CANCELED:'canceled',STATUS_CANCELLED:'canceled',STATUS_SUSPENDED:'suspended',STATUS_DELAYED:'delayed',STATUS_ABANDONED:'abandoned'})[status.name]||(status.state==='in'?'live':status.state==='post'?'final':'scheduled');b.liveCheckedAt=data._retrievedAt;b.matchStatusText=status.shortDetail||status.description||b.matchStatus;
   if(b.matchStatus==='live'){const teams=raw.competitions?.[0]?.competitors||[],read=side=>{const t=teams.find(t=>t.homeAway===side),value=typeof t?.score==='object'?(t.score.displayValue??t.score.value):t?.score;return t?.team?.displayName&&/^\d+$/.test(String(value))?{name:t.team.displayName,score:String(value)}:null;};const home=read('home'),away=read('away');if(home&&away)b.liveScore={home,away};}

  }catch{}}));
  for(const b of snapshot.bets)if(b.legs?.length&&['open','live','unresolved'].includes(b.status)&&b.legs.some(l=>l.matchStatus==='live'))b.matchStatus='live';
  return snapshot;
 }
 async matchDetails(bet){
  const parsed=this.parseId(bet.event_id);if(!paths[bet.league])throw Error('Unsupported competition');
  const data=await this.request(paths[bet.league]+'/summary?event='+parsed.id,30000);
  return matchFromSummary(data,bet);
 }
 async sports(){return leagues.filter(l=>paths[l.key]);}
 normalize(raw,l,{fixtures=false,retrievedAt=Date.now(),bookmakerKey}={}){
  const c=raw.competitions?.[0],status=c?.status?.type||raw.status?.type;if(!c)return null;
  const h=c.competitors?.find(t=>t.homeAway==='home'),a=c.competitors?.find(t=>t.homeAway==='away'),start=Date.parse(c.date||raw.date);
  if(!h?.team?.displayName||!a?.team?.displayName||!Number.isFinite(start))return null;
  const scheduled=status?.state==='pre'&&status?.name==='STATUS_SCHEDULED'&&c.timeValid!==false;
  if(!fixtures&&(!scheduled||start<=Date.now()))return null;
  const candidates=(c.odds||[]).filter(Boolean).filter(o=>bookmakerKey===undefined||String(o.provider?.id||'espn')===bookmakerKey).sort((a,b)=>Number(/bet\s*365/i.test(b.provider?.name||''))-Number(/bet\s*365/i.test(a.provider?.name||'')));
  let chosen=null;for(const o of candidates){const ml=o.moneyline;if(!ml)continue;const home=decimalAmerican(ml.home?.close?.odds),away=decimalAmerican(ml.away?.close?.odds),draw=decimalAmerican(ml.draw?.close?.odds);if(!home||!away||(l.sport==='Soccer'&&!draw))continue;chosen={o,home,away,draw};break;}
  if(!chosen&&!fixtures)return null;
  const outcomes=chosen?[{id:String(h.id),name:h.team.displayName,price:chosen.home},{id:String(a.id),name:a.team.displayName,price:chosen.away}]:[];
  if(chosen&&l.sport==='Soccer')outcomes.push({id:'draw',name:'Draw',price:chosen.draw});
  const states={STATUS_POSTPONED:'postponed',STATUS_CANCELED:'canceled',STATUS_CANCELLED:'canceled',STATUS_SUSPENDED:'suspended',STATUS_ABANDONED:'abandoned',STATUS_DELAYED:'delayed'};
  const matchStatus=states[status?.name]||(status?.state==='post'?'final':status?.state==='in'?'live':scheduled?'scheduled':'unresolved');
  return {id:'espn:'+day(start)+':'+raw.id,providerEventId:String(raw.id),league:l.key,leagueName:l.name,sport:l.sport,period:l.period,home:h.team.displayName,away:a.team.displayName,homeId:String(h.id),awayId:String(a.id),neutralSite:c.neutralSite===true,watchListings:espnWatchListings(c),homeForm:l.sport==='Soccer'?soccerRecentForm(h.form):[],awayForm:l.sport==='Soccer'?soccerRecentForm(a.form):[],homeCrest:h.team.logo||h.team.logos?.[0]?.href||null,awayCrest:a.team.logo||a.team.logos?.[0]?.href||null,start,bookmaker:chosen?.o.provider?.name||null,bookmakerKey:chosen?String(chosen.o.provider?.id||'espn'):null,updated:retrievedAt,source:this.source,freshness:'retrieved',outcomes,status:matchStatus,statusText:status?.shortDetail||status?.description||matchStatus,bettable:scheduled&&start>Date.now()&&!!chosen,homeScore:status?.state!=='pre'?h.score:null,awayScore:status?.state!=='pre'?a.score:null};
 }
 async fixtures(competition,window,{fresh=false}={}){
  const pages=await Promise.allSettled(window.days.map(d=>this.request(paths[competition.key]+'/scoreboard?limit=1000&dates='+d,fresh?0:45000)));
  const good=pages.filter(p=>p.status==='fulfilled').map(p=>p.value),errors=pages.filter(p=>p.status==='rejected').map(p=>p.reason.message);
  if(!good.length)throw Error(errors[0]||'Competition unavailable');
  if(good.some(p=>!p.leagues?.some(l=>l.slug===competition.slug)))throw Error('Competition unavailable: feed identity could not be verified');
  const rows=new Map();for(const page of good)for(const raw of page.events||[]){const e=this.normalize(raw,competition,{fixtures:true,retrievedAt:page._retrievedAt});if(e&&e.start>=window.start&&e.start<window.end)rows.set(e.providerEventId,e);}
  return {events:[...rows.values()].sort((a,b)=>a.start-b.start),logo:good[0].leagues?.[0]?.logos?.[0]?.href||null,error:errors.length?errors.join('; '):null};
 }
 async events(key){const l=leagues.find(l=>l.key===key);if(!l||!paths[key])throw Error('Unsupported league');const days=Array.from({length:8},(_,i)=>day(Date.now()+i*86400000));const rows=[];for(let i=0;i<days.length;i+=4){const pages=await Promise.all(days.slice(i,i+4).map(d=>this.request(paths[key]+'/scoreboard?limit=1000&dates='+d)));for(const page of pages)rows.push(...(page.events||[]));}const unique=[...new Map(rows.map(e=>[String(e.id),e])).values()];this.coverage={retrievedAt:Date.now(),fixtures:unique.length,days:8};return unique.map(e=>this.normalize(e,l)).filter(Boolean).sort((a,b)=>a.start-b.start);}
 parseId(id){const m=/^espn:(\d{8}):(\d+)$/.exec(id);if(!m)throw Error('Invalid public-feed event identifier');return {date:m[1],id:m[2]};}
 async verify(key,id,bookmakerKey){const parsed=this.parseId(id),l=leagues.find(l=>l.key===key);if(!l||!paths[key])throw Error('Unsupported league');const data=await this.request(paths[key]+'/scoreboard?limit=1000&dates='+parsed.date,0);const raw=data.events?.find(e=>String(e.id)===parsed.id),e=raw&&this.normalize(raw,l,{bookmakerKey,retrievedAt:data._retrievedAt});if(!e||e.id!==id||e.bookmakerKey!==bookmakerKey)throw Error('Event closed, market unavailable or source changed. Refresh the games list.');return e;}
 async scores(key,pending=[]){const l=leagues.find(l=>l.key===key);if(!l||!paths[key])throw Error('Unsupported league');const results=[];for(const id of pending){const parsed=this.parseId(id);const data=await this.request(paths[key]+'/summary?event='+parsed.id,60000);const c=data.header?.competitions?.find(c=>String(c.id)===parsed.id);if(!c)continue;const status=c.status?.type;const final=status?.completed===true&&status.state==='post'&&['STATUS_FINAL','STATUS_FULL_TIME','STATUS_FINAL_OVERTIME','STATUS_FINAL_SO','STATUS_FINAL_AET','STATUS_FINAL_PEN','STATUS_FINAL_PENALTIES'].includes(status.name);let period=l.period;let scores=c.competitors?.map(t=>({id:String(t.id),name:t.team?.displayName,score:typeof t.score==='object'?t.score.value:t.score}));if(l.sport==='Soccer'&&final){const regulation=c.competitors?.map(t=>{const lines=t.linescores||[];const numbered=lines.some(p=>p.period!==undefined),first=numbered?lines.find(p=>Number(p.period)===1):lines[0],second=numbered?lines.find(p=>Number(p.period)===2):lines[1];const halfScore=p=>p?.value===undefined?p?.displayValue:p.value;const one=halfScore(first),two=halfScore(second);return {id:String(t.id),name:t.team?.displayName,score:first&&second&&/^\d+$/.test(String(one))&&/^\d+$/.test(String(two))?String(Number(one)+Number(two)):null};});if(regulation?.every(s=>s.score!==null))scores=regulation;else period='unverified_period';}
 const liveTimeline=l.sport==='Soccer'&&status?.state==='in'?regulationGoalTimeline(c,scores,data.keyEvents,{live:true}):null;
 const names={STATUS_POSTPONED:'postponed',STATUS_CANCELED:'canceled',STATUS_SUSPENDED:'suspended',STATUS_ABANDONED:'abandoned'};results.push({id,sport_key:key,completed:final,authoritative:final||liveTimeline?.verified===true,status:final?'final':names[status?.name]||(status?.state==='in'?'live':'unresolved'),period,scores,finalScores:c.competitors?.map(t=>({id:String(t.id),name:t.team?.displayName,score:typeof t.score==='object'?t.score.value:t.score})),regulationTimeline:l.sport==='Soccer'&&final&&period==='regulation_90'?regulationGoalTimeline(c,scores,data.keyEvents):liveTimeline,source:this.source,providerEventId:parsed.id,verifiedAt:Date.now()});}return results;}
}
