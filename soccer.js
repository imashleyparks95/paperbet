// Priority is part of the product contract. MLS remains in domain.js for old wagers.
export const soccerCompetitions = [
 ['soccer_uefa_champs_league','UEFA Champions League','uefa.champions','🇪🇺'],
 ['soccer_epl','English Premier League','eng.1','🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}'],
 ['soccer_spain_la_liga','Spanish La Liga','esp.1','🇪🇸'],
 ['soccer_italy_serie_a','Italian Serie A','ita.1','🇮🇹'],
 ['soccer_germany_bundesliga','German Bundesliga','ger.1','🇩🇪'],
 ['soccer_france_ligue_one','French Ligue 1','fra.1','🇫🇷'],
 ['soccer_efl_championship','EFL Championship','eng.2','🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}'],
 ['soccer_uefa_europa_league','UEFA Europa League','uefa.europa','🇪🇺'],
 ['soccer_uefa_conference_league','UEFA Conference League','uefa.europa.conf','🇪🇺'],
 ['soccer_fa_cup','FA Cup','eng.fa','🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}'],
 ['soccer_efl_cup','EFL Cup (Carabao Cup)','eng.league_cup','🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}'],
 ['soccer_copa_del_rey','Copa del Rey','esp.copa_del_rey','🇪🇸'],
 ['soccer_fifa_world_cup','FIFA World Cup','fifa.world','🌐'],
 ['soccer_uefa_euro','UEFA European Championship (EURO)','uefa.euro','🇪🇺'],
 ['soccer_fifa_club_world_cup','FIFA Club World Cup','fifa.cwc','🌐'],
 ['soccer_uefa_nations_league','UEFA Nations League','uefa.nations','🇪🇺'],
 ['soccer_copa_america','Copa América','conmebol.america','🌎'],
 ['soccer_concacaf_gold_cup','CONCACAF Gold Cup','concacaf.gold','🌎'],
 ['soccer_fa_community_shield','FA Community Shield','eng.charity','🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}'],
 ['soccer_uefa_super_cup','UEFA Super Cup','uefa.super_cup','🇪🇺'],
 ['soccer_turkey_super_league','Turkish Süper Lig','tur.1','🇹🇷'],
 ['soccer_portugal_primeira_liga','Primeira Liga (Liga Portugal Betclic)','por.1','🇵🇹'],
 ['soccer_netherlands_eredivisie','Dutch Eredivisie','ned.1','🇳🇱'],
 ['soccer_germany_dfb_pokal','DFB-Pokal','ger.dfb_pokal','🇩🇪'],
 ['soccer_italy_coppa_italia','Coppa Italia','ita.coppa_italia','🇮🇹'],
 ['soccer_italy_supercoppa','Supercoppa Italiana','ita.super_cup','🇮🇹'],
 ['soccer_france_coupe_de_france','Coupe de France','fra.coupe_de_france','🇫🇷']
].map(([key,name,slug,flag],priority)=>({key,name,slug,flag,priority,sport:'Soccer',period:'regulation_90'}));
export function soccerWindow(selectedDate,timeZone='UTC'){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(selectedDate||'')||!Number.isFinite(Date.parse(selectedDate))||new Date(selectedDate).toISOString().slice(0,10)!==selectedDate)throw Error('Invalid fixture date');
 const fmt=new Intl.DateTimeFormat('en-US',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
 const at=t=>{const p=Object.fromEntries(fmt.formatToParts(t).map(p=>[p.type,p.value]));return `${p.year}-${p.month}-${p.day}`;};
 const boundary=d=>{const center=Date.parse(d+'T00:00:00Z');let low=center-36*3600000,high=center+36*3600000;while(high-low>1){const middle=Math.floor((low+high)/2);if(at(middle)<d)low=middle;else high=middle;}return high;};
 const next=new Date(Date.parse(selectedDate)+86400000).toISOString().slice(0,10),start=boundary(selectedDate),end=boundary(next);
 if(end<=start||at(start)!==selectedDate)throw Error('This date does not exist in the selected timezone');
 const days=[];for(let t=Math.floor(start/86400000)*86400000;t<end;t+=86400000)days.push(new Date(t).toISOString().slice(0,10).replaceAll('-',''));
 return {date:selectedDate,timeZone,start,end,days};
}
export async function soccerBatch(provider,{date,timeZone='UTC',batch=null,fresh=false}={}){
 if(typeof provider.fixtures!=='function')throw Error('Daily soccer fixtures are unavailable with this data source');
 const window=soccerWindow(date,timeZone);if(batch!==null&&(!/^\d+$/.test(String(batch))||!Number.isSafeInteger(Number(batch))||Number(batch)>=Math.ceil(soccerCompetitions.length/5)))throw Error('Invalid competition batch');
 const list=batch===null?soccerCompetitions:soccerCompetitions.slice(Number(batch)*5,Number(batch)*5+5);
 // Each Worker request owns its limiter and in-flight promises. Cached response data is shared.
 const competitions=await Promise.all(list.map(async c=>{try{const page=await provider.fixtures(c,window,{fresh});return {...c,...page};}catch(e){return {...c,events:[],error:String(e.message),unavailable:true};}}));
 return {date,timeZone,competitions,totalCompetitions:soccerCompetitions.length,totalBatches:Math.ceil(soccerCompetitions.length/5),source:provider.source,fetchedAt:Date.now(),partial:competitions.some(c=>c.error)};
}

// Daily Home overview: same fixture/market rules, grouped in the requested sport order.
export const dailySportOrder=['Soccer','Football','Basketball','Hockey','Baseball'];
export const dailyCompetitions=[
 ['americanfootball_nfl','NFL','football/nfl','Football','including_overtime'],
 ['americanfootball_ncaaf','College football','football/college-football','Football','including_overtime'],
 ['basketball_nba','NBA','basketball/nba','Basketball','including_overtime'],
 ['basketball_ncaab','College basketball','basketball/mens-college-basketball','Basketball','including_overtime'],
 ['icehockey_nhl','NHL','hockey/nhl','Hockey','including_shootout'],
 ['baseball_mlb','MLB','baseball/mlb','Baseball','including_extra_innings']
].map(([key,name,path,sport,period],i)=>({key,name,slug:path.split('/')[1],sport,period,priority:soccerCompetitions.length+i,flag:{Football:'🏈',Basketball:'🏀',Hockey:'🏒',Baseball:'⚾'}[sport]}));
export async function dailySportBatch(provider,{date,timeZone='UTC',sport,fresh=false}={}){
 if(!dailySportOrder.slice(1).includes(sport))throw Error('Unsupported daily sport');
 if(typeof provider.fixtures!=='function')throw Error('Daily fixtures unavailable for this source');
 const window=soccerWindow(date,timeZone),list=dailyCompetitions.filter(c=>c.sport===sport);
 const competitions=await Promise.all(list.map(async c=>{try{return {...c,...await provider.fixtures(c,window,{fresh})};}catch(e){return {...c,events:[],error:String(e.message),unavailable:true};}}));
 return {date,timeZone,sport,competitions,source:provider.source,fetchedAt:Date.now(),partial:competitions.some(c=>c.error)};
}
