// Internal operator tool only. No public registration or default passwords.
import {randomInt,randomUUID} from 'node:crypto';
import {hashCode} from './auth.js';
import {newSharedCity,admitMember} from './commands.js';
import {validNickname} from './login.js';
export function normalizeNick(n){if(!validNickname(n))throw Error('INVALID_NICKNAME');return n.normalize('NFC').toLowerCase()}
export function generateCode(){return Array.from({length:10},()=>randomInt(10)).join('')}
// Call only from a trusted admin operator after explicit account provisioning approval.
// Caller must deliver the returned codes privately, never log or commit them.
export async function provisionHousehold(pool,nicknames){
 if(!Array.isArray(nicknames)||nicknames.length<1||nicknames.length>4)throw Error('INVALID_MEMBER_COUNT');
 const normalized=nicknames.map(normalizeNick);
 if(new Set(normalized).size!==normalized.length)throw Error('DUPLICATE_NICKNAME');
 const id=randomUUID(),players=[];
 for(const nickname of normalized){const code=generateCode();players.push({id:randomUUID(),nickname,code,hash:await hashCode(code)})}
 let state=newSharedCity(players[0].id);for(const p of players.slice(1))state=admitMember(state,p.id).state;
 state.admissionsOpen=false;for(const member of state.members)member.nickname=players.find(p=>p.id===member.id).nickname;
 const client=await pool.connect();
 try{
  await client.query('BEGIN');
  await client.query('INSERT INTO ludd_city.city(id,revision,snapshot) VALUES($1,$2,$3)',[id,state.revision,JSON.stringify(state)]);
  for(const p of players)await client.query('INSERT INTO ludd_city.player(id,city_id,nickname,code_hash) VALUES($1,$2,$3,$4)',[p.id,id,p.nickname,p.hash]);
  await client.query('COMMIT');
  return {cityId:id,players:players.map(({id,nickname,code})=>({id,nickname,code}))};
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
}
