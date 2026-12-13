// Presentation only. These timelines never write bets or decide settlements.
const matchScore=value=>{const s=typeof value==='object'?(value?.displayValue??value?.value):value;return /^\d+$/.test(String(s))?Number(s):null;};
const goalKinds=new Set(['goal','goal---header','own-goal','penalty---scored','penalty-scored','penalty-kick---scored']);
export function matchFromSummary(data,bet){
 const id=/^espn:\d{8}:(\d+)$/.exec(bet.event_id)?.[1];
 const c=data.header?.competitions?.find(c=>String(c.id)===id);
 if(!id||!c)throw Error('Match feed identity could not be verified');
 const teams=['home','away'].map(side=>{const t=c.competitors?.find(t=>t.homeAway===side);if(!t?.id||!t.team?.displayName)throw Error('Match teams unavailable');return {id:String(t.id),name:t.team.displayName,side,score:matchScore(t.score)};});
 if(teams[0].id===teams[1].id)throw Error('Match team identities are ambiguous');
 const status=c.status?.type||{},soccer=bet.sport==='Soccer',hockey=bet.sport==='Hockey';
 const raw=soccer?data.keyEvents:Array.isArray(data.scoringPlays)?data.scoringPlays:Array.isArray(data.plays)?data.plays.filter(e=>e.scoringPlay===true):undefined,events=[],seen=new Set();let omitted=0;
 const scoring=(Array.isArray(raw)?raw:[]).filter(e=>soccer?e.scoringPlay===true:true).filter(e=>!e.shootout&&!/shootout/i.test((e.type?.type||e.type?.abbreviation||'')+' '+(e.period?.type||''))&&!/shootout|^SO$/i.test(e.period?.displayValue||'')&&(!soccer||Number(e.period?.number)<=4));
 const minutes=e=>{const m=/^(\d+)'?\+(\d+)'?$/.exec(e.clock?.displayValue||'');return m?Number(m[1])+Number(m[2]):Number(e.clock?.value);};
 // Soccer clocks count up. Other sports' scoringPlays are already chronological.
 if(soccer)scoring.sort((a,b)=>Number(a.period?.number)-Number(b.period?.number)||Number(a.clock?.value)-Number(b.clock?.value)||minutes(a)-minutes(b)||Date.parse(a.wallclock)-Date.parse(b.wallclock));
 const running=[0,0];
 for(const e of scoring){
  const team=teams.find(t=>t.id===String(e.team?.id)),period=Number(e.period?.number),clock=e.clock?.displayValue;
  if(!e.id||seen.has(String(e.id))){if(!e.id)omitted++;continue;}seen.add(String(e.id));
  if(!team||typeof clock!=='string'||!clock.trim()||(soccer&&(!Number.isFinite(Number(e.clock?.value))||Number(e.clock.value)<0))||!Number.isFinite(period)||period<1||(soccer&&!goalKinds.has(e.type?.type))){omitted++;continue;}
  const index=teams.indexOf(team);if(soccer)running[index]++;
  const type=e.type?.type||'',scores=soccer?[...running]:[matchScore(e.homeScore),matchScore(e.awayScore)];
  events.push({id:String(e.id),teamId:team.id,teamName:team.name,side:team.side,clock,period,
   phase:soccer?(period<=2?'Regulation':'Extra time'):e.period?.displayValue||('Period '+period),
   label:soccer?type==='own-goal'?'Own goal':/penalty/.test(type)?'Penalty goal':'Goal':hockey?'Goal':e.type?.text||'Score',
   player:(e.participants?.find(p=>p.type==='scorer')||e.participants?.[0])?.athlete?.displayName||null,scores:scores.every(s=>s!==null)?scores:null});
 }
 const total=teams.every(t=>t.score!==null)?teams.reduce((n,t)=>n+t.score,0):null;
 // VAR/canceled events can make the running progression uncertain. Keep the feed
 // entries visible but never present guessed score progressions as verified.
 const ambiguous=soccer&&Array.isArray(raw)&&raw.some(e=>/var|cancel|disallow|overturn/i.test((e.type?.type||'')+' '+(e.type?.text||'')));
 const complete=Array.isArray(raw)&&!omitted&&!ambiguous&&(soccer?total!==null&&running.every((n,i)=>n===teams[i].score):total===0&&events.length===0||Boolean(events.length&&events.every(e=>e.scores)&&events.at(-1).scores.every((n,i)=>n===teams[i].score)));
 if(!complete&&soccer)for(const e of events)e.scores=null;
 return {eventId:bet.event_id,league:bet.league,sport:bet.sport,teams,status:status.state==='in'?'live':status.completed===true?'final':status.state==='pre'?'scheduled':'unresolved',statusText:status.shortDetail||status.detail||status.description||'Status unavailable',
  events,complete,scope:soccer?'Match goals · Regulation and any extra time · Shootouts excluded':hockey?'Match goals · Shootouts excluded':'Scoring plays',
  warning:complete?null:events.length?'Partial goal or scoring data. Score progressions could not be fully verified.':'Goal or scoring details are not available from this feed yet.',
  checkedAt:data._retrievedAt||Date.now(),source:'ESPN match summary',saved:false};
}
export function savedMatchDetails(bet){
 let r;try{r=typeof bet.result==='string'?JSON.parse(bet.result):bet.result;}catch{}
 const timeline=r?.regulationTimeline,rows=r?.scores;
 if(!timeline?.verified||!Array.isArray(rows)||rows.length!==2||rows.some(t=>!t.id)||!Array.isArray(timeline.goals))return null;
 const teams=['home','away'].map(side=>{const t=rows.find(t=>t.name===bet[side]);return t?{id:String(t.id),name:t.name,side,score:matchScore(t.score)}:null;});
 if(teams.some(t=>!t))return null;
 const events=timeline.goals.map(g=>{const t=teams.find(t=>t.id===String(g.teamId));if(!t)return null;return {id:g.eventId,teamId:t.id,teamName:t.name,side:t.side,clock:g.clock,period:g.period,phase:'Regulation',label:'Goal',scores:teams.map(t=>g.scores[rows.findIndex(r=>String(r.id)===t.id)])};}).filter(Boolean);
 return {eventId:bet.event_id,league:bet.league,sport:bet.sport,teams,events,complete:events.length===timeline.goals.length,status:r.status||'unresolved',statusText:'Saved result',scope:'Saved regulation goals · Extra time and shootouts excluded',checkedAt:r.verifiedAt||bet.settled_at||bet.checked_at||null,source:r.source||'ESPN saved result',saved:true,warning:'Live match feed unavailable. Showing the last saved regulation timeline, which may predate the final whistle.'};
}
export async function wagerMatchDetails(provider,bet){
 try{if(!provider.matchDetails)throw Error('Match timelines are unavailable for this provider');return await provider.matchDetails(bet);}
 catch(error){const saved=savedMatchDetails(bet);if(saved)return saved;throw Error('Match timeline unavailable. '+(provider.matchDetails?'Refresh to try again.':'This data provider does not supply match timelines.'));}
}
