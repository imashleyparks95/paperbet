"""Read-only ESPN coverage/odds investigation. No wagers, credentials or production writes."""
import json,urllib.request,datetime,concurrent.futures
from pathlib import Path
root=Path(__file__).resolve().parents[1]
coverage=json.loads((root/'docs/soccer-coverage-v1.3.0.json').read_text())
checks=[('soccer',slug,d) for slug,d in [('eng.1','20261129'),('uefa.champions','20261125'),('esp.1','20261130'),('ita.1','20261130'),('eng.fa','20260516'),('fifa.world','20260719')]]+[('football','nfl','20261130'),('basketball','nba','20261130'),('hockey','nhl','20261130')]
def check(item):
 sport,slug,date=item;url=f'https://site.api.espn.com/apis/site/v2/sports/{sport}/{slug}/scoreboard?dates={date}&limit=1000'
 try:
  with urllib.request.urlopen(url,timeout=15) as r:d=json.load(r)
  books={};ids=[];samples=[]
  for e in d.get('events',[]):
   for c in e.get('competitions',[]):
    if c.get('status',{}).get('type',{}).get('completed'):ids.append(str(e['id']))
    for o in c.get('odds',[]):
     if not o:continue
     name=o.get('provider',{}).get('name','Unknown');books[name]=books.get(name,0)+1
     ml=o.get('moneyline',{});samples.append({'eventId':e['id'],'bookmaker':name,'completeThreeWay':all(ml.get(s,{}).get('close',{}).get('odds') for s in ['home','draw','away'])})
  final=None
  if sport=='soccer' and ids:
   with urllib.request.urlopen(f'https://site.api.espn.com/apis/site/v2/sports/{sport}/{slug}/summary?event={ids[0]}',timeout=15) as r:s=json.load(r)
   comp=s.get('header',{}).get('competitions',[{}])[0];final={'eventId':ids[0],'status':comp.get('status'), 'scores':[{'teamId':t.get('id'),'score':t.get('score'),'linescores':t.get('linescores')} for t in comp.get('competitors',[])]}
  return {'sport':sport,'slug':slug,'date':date,'url':url,'fixtures':len(d.get('events',[])),'bookmakers':books,'moneylineObservations':samples,'finalObservation':final}
 except Exception as e:return {'sport':sport,'slug':slug,'date':date,'url':url,'error':str(e)}
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as ex:rows=list(ex.map(check,checks))
report={'checkedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'observations':rows,'bet365Observed':any('365' in b.lower() for row in rows for b in row.get('bookmakers',{}))}
(root/'docs/soccer-odds-investigation-v1.3.0.json').write_text(json.dumps(report,indent=2)+'\n')
for r in rows:print(r['slug'],r.get('fixtures'),r.get('bookmakers'),r.get('error',''), 'final period scores:',[s.get('linescores') for s in (r.get('finalObservation')or{}).get('scores',[])])
