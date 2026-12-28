// Integration test ONLY. Requires disposable, local PostgreSQL named ludd_test.
// Never run this against Neon or any real account.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import {provisionHousehold} from './provision.js';
import {createHandler} from './http.js';
const url=new URL(process.env.LUDD_TEST_DATABASE_URL||'postgres://127.0.0.1/ludd_test');
if(url.hostname!=='127.0.0.1'||url.pathname!=='/ludd_test')throw Error('Only disposable local ludd_test database is permitted');
const require=createRequire(new URL('./vercel/package.json',import.meta.url));
const {Pool}=require('pg');
const pool=new Pool({connectionString:url.href,max:5});
const origin='https://test.example';
const handler=createHandler({pool,origin,pepper:'test-only-pepper-not-a-production-secret',networkFromRequest:()=> '127.0.0.1',peerSignaling:true});
async function call(route,body,token){
 const h={origin};if(body!==undefined)h['content-type']='application/json';if(token)h.authorization='Bearer '+token;
 const r=await handler(new Request('https://api.test/'+route,{headers:h,method:body===undefined?'GET':'POST',...(body===undefined?{}:{body:JSON.stringify(body)})}));
 return {status:r.status,data:await r.json()};
}
try{
 const schema=await readFile(new URL('./schema.sql',import.meta.url),'utf8');
 await pool.query(schema);
 await pool.query(await readFile(new URL('./peer-schema.sql',import.meta.url),'utf8'));
 await assert.rejects(provisionHousehold(pool,['A','B','C','D','E']),/INVALID_MEMBER_COUNT/);
 await assert.rejects(provisionHousehold(pool,['Test User','test user']),/DUPLICATE_NICKNAME/);
 const family=await provisionHousehold(pool,['Mayor Test','Member Test','Guest Test','Fourth Test']);
 const [mayor,member,guest]=family.players;
 const signIn=async p=>{const r=await call('login',{cityId:family.cityId,nickname:p.nickname,code:p.code});assert.equal(r.status,200);assert.ok(typeof r.data.token==='string');return r.data.token};
 const [mayorToken,memberToken]=await Promise.all([signIn(mayor),signIn(member)]);
 const snap=await call('snapshot',undefined,mayorToken);assert.equal(snap.status,200);const rev=snap.data.state.revision;assert.equal(snap.data.state.members.length,4);assert.equal(snap.data.state.admissionsOpen,false);
 const req1={requestId:randomUUID(),command:{type:'build',revision:rev,object:{kind:'house',x:0,z:0,angle:0,ownerId:'fake'}}};
 const req2={requestId:randomUUID(),command:{type:'build',revision:rev,object:{kind:'house',x:50,z:0,angle:0,ownerId:'fake'}}};
 const results=await Promise.all([call('command',req1,mayorToken),call('command',req2,memberToken)]);
 assert.equal(results.filter(r=>r.status===200).length,1);assert.equal(results.filter(r=>r.status===409).length,1);
 const winner=results[0].status===200?0:1,token=winner===0?mayorToken:memberToken,request=winner===0?req1:req2;
 const replay=await call('command',request,token);assert.equal(replay.status,200);assert.equal(replay.data.duplicate,true);
 const after=await call('snapshot',undefined,memberToken);assert.equal(after.data.state.city.balance,1000000);assert.equal(after.data.state.city.objects.length,1);
 assert.equal(after.data.state.city.objects[0].ownerId,winner===0?mayor.id:member.id);
 // A member may never determine city treasury through a salary command.
 const pay={requestId:randomUUID(),command:{type:'pay',revision:after.data.state.revision,memberId:member.id,amount:25000}};
 assert.equal((await call('command',pay,memberToken)).status,400);
 const paid=await call('command',pay,mayorToken);assert.equal(paid.status,200);assert.equal(paid.data.state.city.balance,975000);
 const demo={requestId:randomUUID(),command:{type:'demolish',revision:paid.data.state.revision,id:after.data.state.city.objects[0].id}};
 assert.equal((await call('command',demo,mayorToken)).status,200);
 assert.equal((await call('snapshot',undefined)).status,401);
 // Real signaling SQL: identity/epoch binding, private mailbox, replay cursor,
 // cross-city rejection, replacement, expiry and logout cascade.
 assert.equal((await call('peer/join',{})).status,401);
 const mj=await call('peer/join',{},mayorToken),pj=await call('peer/join',{},memberToken);
 assert.equal(mj.status,200);assert.equal(pj.status,200);
 const m=mj.data.self,p=pj.data.self;assert.equal(m.id,mayor.id);assert.equal(p.id,member.id);
 const rejoin=await call('peer/join',{},mayorToken);assert.equal(rejoin.data.self.epoch,m.epoch);
 assert.equal(rejoin.data.roster.length,2);
 const offer={epoch:m.epoch,to:p.id,toEpoch:p.epoch,type:'offer',payload:{type:'offer',sdp:'synthetic offer'},from:'forged'};
 assert.equal((await call('peer/signal',offer,mayorToken)).status,200);
 const inbox=await call('peer/poll',{epoch:p.epoch,cursor:'0'},memberToken);
 assert.equal(inbox.status,200);assert.equal(inbox.data.messages.length,1);
 assert.equal(inbox.data.messages[0].from,m.id);assert.equal(inbox.data.messages[0].payload.sdp,'synthetic offer');
 assert.equal((await call('peer/poll',{epoch:p.epoch,cursor:'0'},memberToken)).data.messages[0].id,inbox.data.cursor);
 assert.equal((await call('peer/poll',{epoch:p.epoch,cursor:inbox.data.cursor},memberToken)).data.messages.length,0);
 assert.equal((await call('peer/poll',{epoch:m.epoch,cursor:'0'},mayorToken)).data.messages.length,0);
 assert.equal((await call('peer/signal',{...offer,epoch:randomUUID()},mayorToken)).status,400);
 assert.equal((await call('peer/poll',{epoch:p.epoch,cursor:'-1'},memberToken)).status,400);
 const other=await provisionHousehold(pool,['Other Test']);
 const outside=other.players[0];
 const outsideLogin=await call('login',{cityId:other.cityId,nickname:outside.nickname,code:outside.code});
 const outsiderToken=outsideLogin.data.token;assert.equal(outsideLogin.status,200);
 const outsideJoin=await call('peer/join',{},outsiderToken);assert.equal(outsideJoin.status,200);
 assert.equal(outsideJoin.data.roster.length,1);
 assert.equal((await call('peer/signal',{...offer,to:outside.id,toEpoch:outsideJoin.data.self.epoch},mayorToken)).status,400);
 assert.equal((await call('peer/poll',{epoch:outsideJoin.data.self.epoch,cursor:'0'},outsiderToken)).data.messages.length,0);
 const fourth=family.players[3],t1=await signIn(fourth),j1=await call('peer/join',{},t1);
 const t2=await signIn(fourth),j2=await call('peer/join',{},t2);
 assert.notEqual(j1.data.self.epoch,j2.data.self.epoch);
 assert.equal((await call('peer/poll',{epoch:j1.data.self.epoch,cursor:'0'},t1)).data.code,'PEER_REJOIN_REQUIRED');
 assert.equal((await call('peer/leave',{epoch:j1.data.self.epoch},t1)).status,200);
 assert.equal((await call('peer/poll',{epoch:j2.data.self.epoch,cursor:'0'},t2)).status,200);
 assert.equal((await call('peer/leave',{epoch:j2.data.self.epoch},t2)).status,200);
 await pool.query("UPDATE ludd_city.peer_signal SET created_at=now()-interval '91 seconds' WHERE sender_id=$1",[m.id]);
 assert.equal((await call('peer/poll',{epoch:p.epoch,cursor:'0'},memberToken)).data.messages.length,0);
 await pool.query("INSERT INTO ludd_city.peer_signal(city_id,sender_id,sender_epoch,recipient_id,recipient_epoch,type,payload) SELECT $1,$2,$3,$4,$5,'ice','{}'::jsonb FROM generate_series(1,96)",[family.cityId,m.id,m.epoch,p.id,p.epoch]);
 assert.equal((await call('peer/signal',offer,mayorToken)).status,429);
 assert.equal((await call('logout',{},memberToken)).status,200);
 assert.equal((await call('peer/poll',{epoch:p.epoch,cursor:'0'},memberToken)).status,401);
 assert.ok(!(await call('peer/poll',{epoch:m.epoch,cursor:'0'},mayorToken)).data.roster.some(x=>x.id===p.id));
 assert.equal((await call('snapshot',undefined,memberToken)).status,401);
 assert.equal((await call('snapshot',undefined,mayorToken)).status,200);
 // Server clock: force a synthetic 6 second active gap near midnight in the
 // disposable fixture. Two concurrent heartbeats must award only one day.
 const beforeClock=await call('snapshot',undefined,mayorToken);
 const clockState=beforeClock.data.state;clockState.city.elapsed=89;
 clockState.clock={lastActiveAt:Date.now()-6000};
 await pool.query('UPDATE ludd_city.city SET snapshot=$2 WHERE id=$1',[family.cityId,JSON.stringify(clockState)]);
 const beats=await Promise.all([call('heartbeat',{},mayorToken),call('heartbeat',{},mayorToken)]);
 assert.ok(beats.every(r=>r.status===200));const finalClock=await call('snapshot',undefined,mayorToken);
 assert.equal(finalClock.data.state.city.day,clockState.city.day+1);
 assert.equal(finalClock.data.state.revision,clockState.revision+1);
 assert.equal(finalClock.data.state.city.balance,clockState.city.balance+25000);
 assert.equal((await call('heartbeat',{},memberToken)).status,401);
 // Account lock after five invalid attempts. No credentials logged.
 const wrong=guest.code==='0000000000'?'1111111111':'0000000000';
 for(let i=0;i<5;i++)assert.equal((await call('login',{cityId:family.cityId,nickname:guest.nickname,code:wrong})).status,401);
 assert.equal((await call('login',{cityId:family.cityId,nickname:guest.nickname,code:guest.code})).status,429);
 console.log('Postgres integration passed: schema, provisioning, login, four-member boundary, concurrent revisions, idempotent replay, role permissions, salary, lockout, authenticated peer signaling, leases, replay cursor and cross-city isolation.');
}finally{await pool.end()}
