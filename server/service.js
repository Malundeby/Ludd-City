// Database adapter accepts a node-postgres compatible pool; only call on a trusted server.
import {tokenDigest} from './auth.js';
import {applyCommand,advanceActiveClock} from './commands.js';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function runCommand(pool,token,requestId,command){
 const digest=tokenDigest(token);
 if(!digest||typeof requestId!=='string'||!uuid.test(requestId))return {ok:false,code:'INVALID_REQUEST'};
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  const {rows:[player]}=await client.query(
   'SELECT p.id,p.city_id FROM ludd_city.session s JOIN ludd_city.player p ON p.id=s.player_id WHERE s.token_digest=$1 AND s.expires_at>now() AND NOT p.disabled',[digest]);
  if(!player){await client.query('ROLLBACK');return {ok:false,code:'UNAUTHENTICATED'}}
  const {rows:[row]}=await client.query('SELECT revision,snapshot FROM ludd_city.city WHERE id=$1 FOR UPDATE',[player.city_id]);
  if(!row)throw Error('CITY_MISSING');
  const {rows:[receipt]}=await client.query('SELECT revision FROM ludd_city.command_receipt WHERE city_id=$1 AND player_id=$2 AND request_id=$3',[player.city_id,player.id,requestId]);
  if(receipt){await client.query('COMMIT');return {ok:true,duplicate:true,revision:Number(receipt.revision),state:row.snapshot}}
  const result=applyCommand(row.snapshot,player.id,command);
  if(!result.ok){await client.query('ROLLBACK');return result}
  await client.query('UPDATE ludd_city.city SET revision=$2,snapshot=$3,updated_at=now() WHERE id=$1',[player.city_id,result.state.revision,JSON.stringify(result.state)]);
  await client.query('INSERT INTO ludd_city.command_receipt(city_id,player_id,request_id,revision) VALUES($1,$2,$3,$4)',[player.city_id,player.id,requestId,result.state.revision]);
  await client.query('COMMIT');return result;
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
}

// A short, authenticated foreground heartbeat advances a single shared clock.
// Row lock prevents duplicated time/earnings across devices; database time is
// read after acquiring the lock (not a timestamp supplied by the browser).
export async function heartbeat(pool,token){
 const digest=tokenDigest(token);if(!digest)return {ok:false,code:'UNAUTHENTICATED'};
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  const {rows:[player]}=await client.query('SELECT p.city_id FROM ludd_city.session s JOIN ludd_city.player p ON p.id=s.player_id WHERE s.token_digest=$1 AND s.expires_at>now() AND NOT p.disabled',[digest]);
  if(!player){await client.query('ROLLBACK');return {ok:false,code:'UNAUTHENTICATED'}}
  const {rows:[row]}=await client.query('SELECT snapshot FROM ludd_city.city WHERE id=$1 FOR UPDATE',[player.city_id]);
  if(!row)throw Error('CITY_MISSING');
  const {rows:[clock]}=await client.query('SELECT floor(extract(epoch from clock_timestamp())*1000)::bigint AS ms');
  const result=advanceActiveClock(row.snapshot,Number(clock.ms));
  if(!result.ok){await client.query('ROLLBACK');return result}
  if(result.changed)await client.query('UPDATE ludd_city.city SET revision=$2,snapshot=$3,updated_at=now() WHERE id=$1',[player.city_id,result.state.revision,JSON.stringify(result.state)]);
  await client.query('COMMIT');return {ok:true,state:result.state};
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
}
