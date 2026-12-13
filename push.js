// RFC 8291 encrypted Web Push and RFC 8292 VAPID. Subscription secrets stay server-side.
export const pushSchema=`
CREATE TABLE IF NOT EXISTS push_subscriptions(endpoint TEXT PRIMARY KEY,user_id TEXT NOT NULL,created_at INTEGER NOT NULL,p256dh TEXT NOT NULL,auth TEXT NOT NULL,lease_until INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS push_user ON push_subscriptions(user_id);
CREATE TABLE IF NOT EXISTS push_outbox(endpoint TEXT NOT NULL REFERENCES push_subscriptions(endpoint) ON DELETE CASCADE,bet_id TEXT NOT NULL,settled_at INTEGER NOT NULL,kind TEXT NOT NULL DEFAULT 'settlement',attempts INTEGER NOT NULL DEFAULT 0,next_attempt INTEGER NOT NULL DEFAULT 0,sent_at INTEGER,PRIMARY KEY(endpoint,bet_id,settled_at,kind));
CREATE TRIGGER IF NOT EXISTS push_on_settlement AFTER UPDATE OF status ON bets
WHEN NEW.status IN ('won','lost','void') AND OLD.status NOT IN ('won','lost','void') AND NEW.settled_at IS NOT NULL
BEGIN
 INSERT OR IGNORE INTO push_outbox(endpoint,bet_id,settled_at) SELECT endpoint,NEW.id,NEW.settled_at FROM push_subscriptions WHERE user_id=NEW.user_id AND created_at<=NEW.settled_at;
END;
CREATE TRIGGER IF NOT EXISTS push_on_placed AFTER INSERT ON bets
WHEN NEW.status='open' AND NEW.start>NEW.placed_at
BEGIN
 INSERT OR IGNORE INTO push_outbox(endpoint,bet_id,settled_at,kind,next_attempt) SELECT endpoint,NEW.id,NEW.start,'starting',MAX(NEW.placed_at,NEW.start-900000) FROM push_subscriptions WHERE user_id=NEW.user_id;
END;
`;
const pushEncode=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const pushDecode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
export function pushConfig(env){return {publicKey:env.PUSH_PUBLIC_KEY||'',privateJwk:env.PUSH_PRIVATE_JWK||'',subject:env.PUSH_SUBJECT||'https://paperbet-parks.diladiop.chatgpt.site'};}
export function pushConfigured(c){try{const j=JSON.parse(c.privateJwk);return /^[\w-]{87}$/.test(c.publicKey)&&j.kty==='EC'&&j.crv==='P-256'&&j.d&&pushEncode(new Uint8Array([4,...pushDecode(j.x),...pushDecode(j.y)]))===c.publicKey;}catch{return false;}}
export function pushEndpoint(value){if(typeof value!=='string'||value.length>4096)throw Error('Invalid push subscription');let u;try{u=new URL(value);}catch{throw Error('Invalid push subscription');}const allowed=u.hostname==='web.push.apple.com'||u.hostname.endsWith('.push.apple.com')||u.hostname==='fcm.googleapis.com'||u.hostname==='updates.push.services.mozilla.com'||u.hostname.endsWith('.notify.windows.com');if(!allowed||u.protocol!=='https:'||u.port||u.username||u.password||u.hash)throw Error('Unsupported push service');return u.href;}
export async function pushAuthorization(endpoint,c,now=Date.now()){
 const enc=new TextEncoder(),head=pushEncode(enc.encode(JSON.stringify({typ:'JWT',alg:'ES256'}))),claims=pushEncode(enc.encode(JSON.stringify({aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+3600,sub:c.subject}))),input=head+'.'+claims;
 const key=await crypto.subtle.importKey('jwk',JSON.parse(c.privateJwk),{name:'ECDSA',namedCurve:'P-256'},false,['sign']),signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(input));
 return 'vapid t='+input+'.'+pushEncode(signature)+', k='+c.publicKey;
}
export class PushDelivery {
 constructor(store,config,{fetcher=(...args)=>fetch(...args)}={}){this.store=store;this.config=config;this.fetcher=fetcher;}
 query(sql,...params){if(this.store.q)return this.store.q(sql,...params);const stmt=this.store.db.prepare(sql);return {all:async()=>({results:stmt.all(...params)}),first:async()=>stmt.get(...params),run:async()=>stmt.run(...params)};}
 async subscribe(user,subscription){if(!pushConfigured(this.config))throw Error('Notifications are not configured');const endpoint=pushEndpoint(subscription?.endpoint),keys=subscription?.keys;try{if(pushDecode(keys?.p256dh||'').length!==65||pushDecode(keys?.auth||'').length!==16)throw Error();await crypto.subtle.importKey('raw',pushDecode(keys.p256dh),{name:'ECDH',namedCurve:'P-256'},false,[]);}catch{throw Error('Invalid notification encryption keys');}const old=await this.query('SELECT user_id FROM push_subscriptions WHERE endpoint=?',endpoint).first();if(old&&old.user_id!==user)throw Error('This device subscription belongs to another session. Disable notifications and try again.');if(!old)await this.query('INSERT INTO push_subscriptions(endpoint,user_id,created_at,p256dh,auth) VALUES(?,?,?,?,?)',endpoint,user,Date.now(),keys.p256dh,keys.auth).run();else await this.query('UPDATE push_subscriptions SET p256dh=?,auth=? WHERE endpoint=? AND user_id=?',keys.p256dh,keys.auth,endpoint,user).run();await this.query("INSERT OR IGNORE INTO push_outbox(endpoint,bet_id,settled_at,kind,next_attempt) SELECT ?,id,start,'starting',MAX(?,start-900000) FROM bets WHERE user_id=? AND status='open' AND start>?",endpoint,Date.now(),user,Date.now()).run();return {enabled:true};}
 async status(user,endpoint){pushEndpoint(endpoint);return {enabled:!!await this.query('SELECT endpoint FROM push_subscriptions WHERE endpoint=? AND user_id=?',endpoint,user).first()};}
 async unsubscribe(user,endpoint){pushEndpoint(endpoint);await this.query('DELETE FROM push_subscriptions WHERE endpoint=? AND user_id=?',endpoint,user).run();return {enabled:false};}
 async deliver(user){
  if(!pushConfigured(this.config))return {configured:false};const now=Date.now();await this.query("UPDATE push_outbox SET sent_at=-1 WHERE kind='starting' AND sent_at IS NULL AND (settled_at<=? OR bet_id IN (SELECT id FROM bets WHERE status<>'open'))",now).run();const where=user?' AND s.user_id=?':'',params=user?[now,user]:[now];
  const subs=(await this.query(`SELECT s.* FROM push_subscriptions s WHERE EXISTS(SELECT 1 FROM push_outbox o WHERE o.endpoint=s.endpoint AND o.sent_at IS NULL AND o.next_attempt<=?)${where} LIMIT 3`,...params).all()).results;let sent=0,expired=0,failed=0;
  for(const s of subs){const claimed=await this.query('UPDATE push_subscriptions SET lease_until=? WHERE endpoint=? AND lease_until<? RETURNING endpoint',now+120000,s.endpoint,now).first();if(!claimed)continue;
   try{const items=(await this.query('SELECT o.bet_id,o.settled_at,o.kind,o.attempts,b.status,b.stake,b.odds,b.payout FROM push_outbox o JOIN bets b ON b.id=o.bet_id WHERE o.endpoint=? AND o.sent_at IS NULL AND o.next_attempt<=? ORDER BY o.settled_at LIMIT 8',s.endpoint,now).all()).results;
    for(const item of items){let response;try{const body=await encryptPush(item.kind==='starting'?startingNotice(item):settlementNotice(item),s);response=await this.fetcher(pushEndpoint(s.endpoint),{method:'POST',headers:{Authorization:await pushAuthorization(s.endpoint,this.config),TTL:item.kind==='starting'?String(Math.max(1,Math.floor((item.settled_at-Date.now())/1000))):'86400',Urgency:'normal','Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream'},body,redirect:'error',signal:AbortSignal.timeout(8000)});}catch{response={status:503,ok:false};}
     if(response.status===404||response.status===410){await this.query('DELETE FROM push_subscriptions WHERE endpoint=?',s.endpoint).run();expired++;break;}
     if(response.ok){await this.query('UPDATE push_outbox SET sent_at=? WHERE endpoint=? AND bet_id=? AND settled_at=? AND kind=? AND sent_at IS NULL',Date.now(),s.endpoint,item.bet_id,item.settled_at,item.kind).run();sent++;}
     else{await this.query('UPDATE push_outbox SET attempts=attempts+1,next_attempt=? WHERE endpoint=? AND bet_id=? AND settled_at=? AND kind=?',now+Math.min(86400000,60000*2**Math.min(item.attempts,10)),s.endpoint,item.bet_id,item.settled_at,item.kind).run();failed++;}
    }
   }finally{await this.query('UPDATE push_subscriptions SET lease_until=0 WHERE endpoint=?',s.endpoint).run();}
  }
  return {configured:true,sent,expired,failed};
 }
}
const pushJoin=(...arrays)=>{const bytes=new Uint8Array(arrays.reduce((n,a)=>n+a.length,0));let offset=0;for(const a of arrays){bytes.set(a,offset);offset+=a.length;}return bytes;};
async function pushHmac(key,data){const k=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']);return new Uint8Array(await crypto.subtle.sign('HMAC',k,data));}
export async function encryptPush(payload,subscription){
 const enc=new TextEncoder(),receiver=pushDecode(subscription.p256dh),auth=pushDecode(subscription.auth),pair=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']),sender=new Uint8Array(await crypto.subtle.exportKey('raw',pair.publicKey)),peer=await crypto.subtle.importKey('raw',receiver,{name:'ECDH',namedCurve:'P-256'},false,[]),secret=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:peer},pair.privateKey,256)),salt=crypto.getRandomValues(new Uint8Array(16));
 const prkKey=await pushHmac(auth,secret),ikm=await pushHmac(prkKey,pushJoin(enc.encode('WebPush: info\0'),receiver,sender,new Uint8Array([1]))),prk=await pushHmac(salt,ikm),cek=(await pushHmac(prk,pushJoin(enc.encode('Content-Encoding: aes128gcm\0'),new Uint8Array([1])))).slice(0,16),nonce=(await pushHmac(prk,pushJoin(enc.encode('Content-Encoding: nonce\0'),new Uint8Array([1])))).slice(0,12),plain=enc.encode(JSON.stringify(payload));
 if(plain.length>3000)throw Error('Notification too large');const key=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']),cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},key,pushJoin(plain,new Uint8Array([2]))));return pushJoin(salt,new Uint8Array([0,0,16,0,65]),sender,cipher);
}
export function settlementNotice(b){
 const dollars=n=>(n/100).toLocaleString('en-US',{style:'currency',currency:'USD'}),american=b.odds>=2?'+'+Math.round((b.odds-1)*100):String(Math.round(-100/(b.odds-1))),base='Bet settled - your wager of '+dollars(b.stake)+' with odds of '+american+' has settled as ';
 return {title:b.status==='won'?'🟢 Bet settled · Win':b.status==='lost'?'Bet settled · Loss':'Bet settled · Voided',body:base+(b.status==='won'?'a win! Winnings: '+dollars(b.payout-b.stake)+' profit · Total return: '+dollars(b.payout):b.status==='lost'?'a loss.':'void. Your '+dollars(b.stake)+' stake was returned.'),tag:'paperbet-'+b.bet_id+'-'+b.settled_at,url:'/#bets',status:b.status};
}

export function startingNotice(b){const dollars=(b.stake/100).toLocaleString('en-US',{style:'currency',currency:'USD'}),odds=b.odds>=2?'+'+Math.round((b.odds-1)*100):String(Math.round(-100/(b.odds-1)));return {title:'Bet starting soon',body:'Bet starting soon - your wager of '+dollars+' with odds of '+odds+' is about to start soon.',tag:'paperbet-starting-'+b.bet_id+'-'+b.settled_at,url:'/#bets',status:'starting'};}
