import {createHmac} from 'node:crypto';
import {newSessionToken,tokenDigest,validCode,verifyCode} from './auth.js';
const dummyHash='scrypt-v1:'+'0'.repeat(32)+':'+'0'.repeat(128);
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const validNickname=s=>typeof s==='string'&&/^[\p{L}\p{N}_ -]{2,24}$/u.test(s)&&s.trim()===s;
const bucket=(pepper,key)=>createHmac('sha256',pepper).update(key).digest('hex');
export const validCityId=s=>typeof s==='string'&&uuid.test(s);
export async function login(pool,body,{networkKey,pepper,now=Date.now()}){
 // networkKey is derived from the trusted hosting proxy, not a client-supplied JSON field.
 if(!networkKey||typeof pepper!=='string'||pepper.length<32)throw Error('AUTH_NOT_CONFIGURED');
 const nickname=validNickname(body?.nickname)?body.nickname.normalize('NFC').toLowerCase():'invalid';
 const cityId=validCityId(body?.cityId)?body.cityId:'00000000-0000-0000-0000-000000000000';
 const code=validCode(body?.code)?body.code:'00000000';
 const valid=validNickname(body?.nickname)&&validCityId(body?.cityId)&&validCode(body?.code);
 const buckets=[{digest:bucket(pepper,'account:'+cityId+':'+nickname),limit:5},{digest:bucket(pepper,'network:'+networkKey),limit:25}].sort((a,b)=>a.digest.localeCompare(b.digest));
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  const rows=[];
  for(const b of buckets){
   await client.query('INSERT INTO ludd_city.login_limit(bucket_digest) VALUES($1) ON CONFLICT DO NOTHING',[b.digest]);
   const {rows:[row]}=await client.query('SELECT failures,window_started,blocked_until FROM ludd_city.login_limit WHERE bucket_digest=$1 FOR UPDATE',[b.digest]);
   rows.push({...b,...row});
  }
  if(rows.some(r=>r.blocked_until&&new Date(r.blocked_until).getTime()>now)){await client.query('COMMIT');return {ok:false,code:'TRY_LATER'}}
  const {rows:[player]}=await client.query('SELECT id,code_hash,disabled FROM ludd_city.player WHERE city_id=$1 AND nickname=$2',[cityId,nickname]);
  const checked=await verifyCode(code,player?.code_hash||dummyHash);
  if(!valid||!player||player.disabled||!checked){
   for(const r of rows){
    const expired=now-new Date(r.window_started).getTime()>600000 || (r.blocked_until&&new Date(r.blocked_until).getTime()<=now);
    const failures=(expired?0:r.failures)+1;
    await client.query('UPDATE ludd_city.login_limit SET failures=$2,window_started=$3,blocked_until=$4 WHERE bucket_digest=$1',[r.digest,failures,expired?new Date(now):r.window_started,failures>=r.limit?new Date(now+900000):null])
   }
   await client.query('COMMIT');return {ok:false,code:'INVALID_LOGIN'};
  }
  // Reset only the successful account bucket, not the aggregate network bucket.
  await client.query('UPDATE ludd_city.login_limit SET failures=0,window_started=$2,blocked_until=NULL WHERE bucket_digest=$1',[bucket(pepper,'account:'+cityId+':'+nickname),new Date(now)]);
  const token=newSessionToken(),expiresAt=new Date(now+12*3600000);
  await client.query('INSERT INTO ludd_city.session(token_digest,player_id,expires_at) VALUES($1,$2,$3)',[tokenDigest(token),player.id,expiresAt]);
  await client.query('COMMIT');return {ok:true,token,expiresAt:expiresAt.toISOString(),playerId:player.id};
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
}
export async function getSnapshot(pool,token){
 const digest=tokenDigest(token);if(!digest)return {ok:false,code:'UNAUTHENTICATED'};
 const {rows:[row]}=await pool.query('SELECT c.snapshot,p.id AS player_id FROM ludd_city.session s JOIN ludd_city.player p ON p.id=s.player_id JOIN ludd_city.city c ON c.id=p.city_id WHERE s.token_digest=$1 AND s.expires_at>now() AND NOT p.disabled',[digest]);
 return row?{ok:true,state:row.snapshot,playerId:row.player_id}:{ok:false,code:'UNAUTHENTICATED'};
}

// Revokes only the presenting session. Repeated revocation is harmless.
export async function revokeSession(pool,token){
 const digest=tokenDigest(token);if(!digest)return {ok:false,code:'UNAUTHENTICATED'};
 await pool.query('DELETE FROM ludd_city.session WHERE token_digest=$1',[digest]);
 return {ok:true};
}
