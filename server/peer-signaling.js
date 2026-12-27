// Trusted server adapter. No per-frame movement in PostgreSQL.
// Signal payloads can contain private ICE addresses: never log them; only
// authenticated intended recipients can read them, for at most 90 seconds.
// Expired rows are cleaned on active joins/polls; schedule an idle purge before deployment.
import {randomUUID} from 'node:crypto';
import {tokenDigest} from './auth.js';
import {validCityId as uuid} from './login.js';
import {validSignal} from '../src/peer-mesh.js';
const bad=code=>({ok:false,code});
const cursorOK=s=>typeof s==='string'&&/^\d{1,19}$/.test(s)&&BigInt(s)<=9223372036854775807n;
async function transaction(pool,token,fn){
 const digest=tokenDigest(token);if(!digest)return bad('UNAUTHENTICATED');
 const db=await pool.connect();
 try{
  await db.query('BEGIN');
  const result=await fn(db,digest);
  await db.query(result.ok?'COMMIT':'ROLLBACK');
  return result;
 }catch(e){await db.query('ROLLBACK').catch(()=>{});throw e}finally{db.release()}
}
async function identity(db,digest,lock=false){
 const {rows:[p]}=await db.query('SELECT p.id,p.city_id FROM ludd_city.session s JOIN ludd_city.player p ON p.id=s.player_id WHERE s.token_digest=$1 AND s.expires_at>now() AND NOT p.disabled'+(lock?' FOR UPDATE OF p':''),[digest]);
 return p;
}
async function lease(db,digest,epoch){
 const player=await identity(db,digest);if(!player)return bad('UNAUTHENTICATED');
 if(!uuid(epoch))return bad('INVALID_PEER_EPOCH');
 const {rows:[p]}=await db.query("SELECT r.player_id,r.city_id,r.epoch,(r.touched_at<now()-interval '5 seconds') AS refresh FROM ludd_city.peer_presence r WHERE r.player_id=$1 AND r.city_id=$2 AND r.session_digest=$3 AND r.epoch=$4 AND r.touched_at>now()-interval '30 seconds' FOR UPDATE",[player.id,player.city_id,digest,epoch]);
 return p?{ok:true,p}:bad('PEER_REJOIN_REQUIRED');
}
async function roster(db,cityId){
 const {rows}=await db.query("SELECT r.player_id AS id,r.epoch FROM ludd_city.peer_presence r JOIN ludd_city.player p ON p.id=r.player_id AND p.city_id=r.city_id JOIN ludd_city.session s ON s.token_digest=r.session_digest AND s.player_id=r.player_id WHERE r.city_id=$1 AND r.touched_at>now()-interval '30 seconds' AND s.expires_at>now() AND NOT p.disabled ORDER BY r.player_id LIMIT 4",[cityId]);
 return rows;
}
async function cleanup(db,cityId){
 await db.query("DELETE FROM ludd_city.peer_signal WHERE city_id=$1 AND created_at<now()-interval '90 seconds'",[cityId]);
}
// Repeated joins with the same still-live session are idempotent. A later login
// replaces the old presence epoch for that account, without touching its city.
export function joinPeer(pool,token){
 return transaction(pool,token,async(db,digest)=>{
  const player=await identity(db,digest,true);if(!player)return bad('UNAUTHENTICATED');
  const {rows:[r]}=await db.query("SELECT epoch,session_digest,(touched_at>now()-interval '30 seconds') AS active FROM ludd_city.peer_presence WHERE player_id=$1 FOR UPDATE",[player.id]);
  const epoch=r?.active&&r.session_digest===digest?r.epoch:randomUUID();
  await db.query('INSERT INTO ludd_city.peer_presence(player_id,city_id,session_digest,epoch,touched_at) VALUES($1,$2,$3,$4,now()) ON CONFLICT(player_id) DO UPDATE SET city_id=excluded.city_id,session_digest=excluded.session_digest,epoch=excluded.epoch,touched_at=now()',[player.id,player.city_id,digest,epoch]);
  await cleanup(db,player.city_id);
  return {ok:true,self:{id:player.id,epoch},roster:await roster(db,player.city_id)};
 });
}
export function pollPeer(pool,token,body){
 const epoch=body?.epoch,cursor=body?.cursor??'0';if(!cursorOK(cursor))return Promise.resolve(bad('INVALID_PEER_CURSOR'));
 return transaction(pool,token,async(db,digest)=>{
  const l=await lease(db,digest,epoch);if(!l.ok)return l;const p=l.p;
  if(p.refresh){await db.query('UPDATE ludd_city.peer_presence SET touched_at=now() WHERE player_id=$1',[p.player_id]);await cleanup(db,p.city_id)}
  const peers=await roster(db,p.city_id);
  // IDs are delivered strictly after the receiver's own cursor. Repeating an
  // uncertain poll returns the same messages until expiry. Only this epoch's
  // mailbox is visible. Never expose other players' candidates.
  const {rows:messages}=await db.query("SELECT m.id::text AS id,m.sender_id AS \"from\",m.sender_epoch AS \"fromEpoch\",m.recipient_id AS \"to\",m.recipient_epoch AS \"toEpoch\",m.type,m.payload FROM ludd_city.peer_signal m JOIN ludd_city.peer_presence sp ON sp.player_id=m.sender_id AND sp.epoch=m.sender_epoch AND sp.city_id=m.city_id JOIN ludd_city.session ss ON ss.token_digest=sp.session_digest AND ss.player_id=sp.player_id JOIN ludd_city.player sender ON sender.id=sp.player_id WHERE m.city_id=$1 AND m.recipient_id=$2 AND m.recipient_epoch=$3 AND m.id>$4::bigint AND m.created_at>now()-interval '90 seconds' AND sp.touched_at>now()-interval '30 seconds' AND ss.expires_at>now() AND NOT sender.disabled ORDER BY m.id LIMIT 64",[p.city_id,p.player_id,p.epoch,cursor]);
  return {ok:true,roster:peers,messages,cursor:messages.at(-1)?.id??cursor};
 });
}
export function postPeerSignal(pool,token,body){
 const epoch=body?.epoch,to=body?.to,toEpoch=body?.toEpoch,type=body?.type;
 if(!uuid(to)||!uuid(toEpoch)||!uuid(epoch))return Promise.resolve(bad('INVALID_PEER_SIGNAL'));
 return transaction(pool,token,async(db,digest)=>{
  const l=await lease(db,digest,epoch);if(!l.ok)return l;const p=l.p;
  // The authenticated identity replaces any caller-supplied sender fields.
  const payload=body?.payload;
  const envelope={from:p.player_id,fromEpoch:p.epoch,to,toEpoch,type,payload};
  if(to===p.player_id||!validSignal(envelope))return bad('INVALID_PEER_SIGNAL');
  const {rows:[target]}=await db.query("SELECT r.player_id FROM ludd_city.peer_presence r JOIN ludd_city.player p ON p.id=r.player_id AND p.city_id=r.city_id JOIN ludd_city.session s ON s.token_digest=r.session_digest AND s.player_id=r.player_id WHERE r.city_id=$1 AND r.player_id=$2 AND r.epoch=$3 AND r.touched_at>now()-interval '30 seconds' AND s.expires_at>now() AND NOT p.disabled",[p.city_id,to,toEpoch]);
  if(!target)return bad('PEER_NOT_AVAILABLE');
  // Sender lease is locked, so simultaneous ICE messages can't bypass the cap.
  const {rows:[rate]}=await db.query("SELECT count(*)::int AS n FROM ludd_city.peer_signal WHERE sender_id=$1 AND created_at>now()-interval '10 seconds'",[p.player_id]);
  if(rate.n>=96)return bad('PEER_RATE_LIMIT');
  // Copy only the allowed protocol fields, not arbitrary user objects.
  const clean=type==='ice'?{candidate:payload.candidate,sdpMid:payload.sdpMid??null,sdpMLineIndex:payload.sdpMLineIndex??null,usernameFragment:payload.usernameFragment??null}:{type,sdp:payload.sdp};
  await db.query('INSERT INTO ludd_city.peer_signal(city_id,sender_id,sender_epoch,recipient_id,recipient_epoch,type,payload) VALUES($1,$2,$3,$4,$5,$6,$7)',[p.city_id,p.player_id,p.epoch,to,toEpoch,type,JSON.stringify(clean)]);
  return {ok:true};
 });
}
export function leavePeer(pool,token,body){
 const epoch=body?.epoch;if(!uuid(epoch))return Promise.resolve(bad('INVALID_PEER_EPOCH'));
 return transaction(pool,token,async(db,digest)=>{
  const player=await identity(db,digest);if(!player)return bad('UNAUTHENTICATED');
  await db.query('DELETE FROM ludd_city.peer_presence WHERE player_id=$1 AND session_digest=$2 AND epoch=$3',[player.id,digest,epoch]);
  return {ok:true};
 });
}
