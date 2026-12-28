import test from 'node:test';
import assert from 'node:assert/strict';
import {newSharedCity,applyCommand,admitMember,advanceSharedDay} from '../server/commands.js';
import {hashCode,verifyCode,newSessionToken,tokenDigest} from '../server/auth.js';
const build=(s,x=0)=>({revision:s.revision,type:'build',object:{kind:'house',angle:0,x,z:0,ownerId:'fake'}});
test('all members can build for free with zero balance but cannot forge ownership',()=>{
 let s=admitMember(newSharedCity('mayor'),'member').state;
 s.city.balance=0;
 s=applyCommand(s,'member',build(s)).state;
 assert.equal(s.city.balance,0);assert.equal(s.city.objects[0].ownerId,'member');
 assert.equal(applyCommand(s,'stranger',build(s,50)).code,'NOT_MEMBER');
 assert.equal(applyCommand(s,'member',build({...s,revision:0},50)).code,'STALE_REVISION');
 for(const id of ['third','fourth'])s=admitMember(s,id).state;
 for(const [i,id] of ['mayor','third','fourth'].entries()){const result=applyCommand(s,id,{revision:s.revision,type:'build',object:{kind:'tower',x:100+i*80,z:0,angle:0}});assert.ok(result.ok);s=result.state;}
 assert.equal(s.city.balance,0);assert.equal(s.city.objects.length,4);
});
test('mayor can remove all objects, members only their own',()=>{
 let s=admitMember(newSharedCity('mayor'),'member').state;
 s=applyCommand(s,'mayor',build(s)).state;
 assert.equal(applyCommand(s,'member',{type:'demolish',id:1,revision:s.revision}).code,'NOT_OWNER');
 s=applyCommand(s,'member',build(s,50)).state;
 assert.ok(applyCommand(s,'member',{type:'demolish',id:2,revision:s.revision}).ok);
 assert.ok(applyCommand(s,'mayor',{type:'demolish',id:2,revision:s.revision}).ok);
});
test('salary, admissions, four person limit and trusted income',()=>{
 let s=admitMember(newSharedCity('mayor'),'member').state;
 const pay={type:'pay',memberId:'member',amount:1000,revision:s.revision};
 assert.equal(applyCommand(s,'member',pay).code,'MAYOR_ONLY');
 assert.equal(applyCommand(s,'mayor',{...pay,amount:-100}).ok,false);
 s=applyCommand(s,'mayor',pay).state;assert.equal(s.members[1].wallet,1000);
 assert.equal(s.city.balance,999000);s=admitMember(s,'third').state;s=admitMember(s,'fourth').state;
 assert.equal(admitMember(s,'fifth').ok,false);
 s=applyCommand(s,'mayor',{type:'admissions',revision:s.revision,open:false}).state;
 assert.equal(admitMember(s,'fifth').ok,false);
 assert.equal(applyCommand(s,'mayor',{type:'income',revision:s.revision}).ok,false);
 assert.ok(advanceSharedDay(s).state.city.balance>s.city.balance);
});
test('code is salted and session tokens are hashed',async()=>{
 const a=await hashCode('12345678'),b=await hashCode('12345678');
 assert.notEqual(a,b);assert.ok(await verifyCode('12345678',a));assert.equal(await verifyCode('12345679',a),false);
 assert.equal(await verifyCode('x',a),false);const t=newSessionToken();assert.equal(t.length,43);assert.equal(tokenDigest(t).length,64);assert.equal(tokenDigest('bad'),null);
});
import {createHandler} from '../server/http.js';
test('HTTP boundary denies other origins and unauthenticated commands before SQL',async()=>{
 const handler=createHandler({pool:{connect(){throw Error('unexpected SQL')}},origin:'https://example.test',pepper:'a'.repeat(32),networkFromRequest:()=> 'test'});
 const req=(path,origin,method='POST',body='{}')=>new Request('https://api.example.test/'+path,{method,headers:{origin},...(method==='POST'?{body}: {})});
 assert.equal((await handler(req('command','https://wrong.test'))).status,403);
 assert.equal((await handler(req('command','https://example.test'))).status,401);
 assert.equal((await handler(req('login','https://example.test','POST','x'.repeat(17000)))).status,400);
 assert.equal((await handler(req('login','https://example.test','OPTIONS'))).status,204);
});
import {normalizeNick,generateCode,provisionHousehold} from '../server/provision.js';
test('operator provisioning limits membership, hashes codes, locks admissions',async()=>{
 const query=[];const client={async query(sql,params){query.push({sql,params});return {rows:[]}},release(){}};
 const pool={async connect(){return client}};
 assert.equal(normalizeNick('Test Spiller'),'test spiller');assert.match(generateCode(),/^\d{10}$/);
 await assert.rejects(provisionHousehold(pool,['same','SAME']));
 const result=await provisionHousehold(pool,['Mayor Test','Member Test']);const cityRow=query.find(x=>x.sql.startsWith('INSERT INTO ludd_city.city'));
 const state=JSON.parse(cityRow.params[2]);assert.equal(state.members.length,2);assert.equal(state.admissionsOpen,false);
 for(const p of result.players){const row=query.find(x=>x.sql.startsWith('INSERT INTO ludd_city.player')&&x.params[0]===p.id);assert.notEqual(row.params[3],p.code);assert.ok(await verifyCode(p.code,row.params[3]))}
});

import {advanceActiveClock} from '../server/commands.js';
test('authoritative clock counts active time once, no offline windfall or duplicate day',()=>{
 let s=newSharedCity('mayor');const income=25000;
 const beat=now=>{const r=advanceActiveClock(s,now);assert.ok(r.ok);s=r.state;return r.changed};
 assert.equal(beat(1000),true);assert.equal(s.city.elapsed,0);
 assert.equal(beat(2000),false);assert.equal(beat(7000),true);assert.equal(s.city.elapsed,6);
 // Several players at essentially the same time must not multiply time.
 assert.equal(beat(7001),false);assert.equal(beat(7002),false);
 for(let t=13000;t<=91000;t+=6000)beat(t);
 assert.equal(s.city.day,2);assert.equal(s.city.balance,1000000+income);assert.equal(s.revision,1);assert.equal(s.city.elapsed,0);
 assert.equal(beat(91001),false);assert.equal(beat(200000),true);
 assert.equal(s.city.day,2);assert.equal(s.city.elapsed,0);assert.equal(beat(206000),true);assert.equal(s.city.elapsed,6);
 assert.equal(advanceActiveClock(s,NaN).ok,false);
});
