import test from 'node:test';
import assert from 'node:assert/strict';
import {SharedCityClient,RemotePoses,validPose} from '../src/shared-client.js';
const state=revision=>({revision,city:{balance:1000000},members:[]});
const response=(data,status=200)=>new Response(JSON.stringify(data),{status});
test('shared client resumes idempotent command after uncertain network result',async()=>{
 const ids=[];let attempt=0;
 const client=new SharedCityClient('https://api.example.test',{id:()=> 'command-id',fetcher:async(url,options)=>{
  if(url.endsWith('/login'))return response({ok:true,token:'opaque',playerId:'p'});
  if(url.endsWith('/snapshot'))return response({ok:true,state:state(0)});
  const b=JSON.parse(options.body);ids.push(b.requestId);attempt++;if(attempt===1)throw Error('offline');return response({ok:true,state:state(1)});
 }});
 await client.login('city','player','12345678');await assert.rejects(client.command('build',{object:{kind:'house'}}));assert.equal(client.snapshot.revision,0);
 await client.retry();assert.deepEqual(ids,['command-id','command-id']);assert.equal(client.snapshot.revision,1);
 assert.equal(client.accept(state(0)),false);client.logout();assert.equal(client.token,null);assert.equal(client.snapshot,null);
});
test('remote visuals interpolate and discard stale or invalid data',()=>{
 const p=new RemotePoses(),pose={seq:0,mode:'drive',x:0,y:1,z:0,yaw:Math.PI-.1};
 assert.ok(p.push('a',pose,0));assert.ok(p.push('a',{...pose,seq:1,x:20,yaw:-Math.PI+.1},200));const sample=p.sample('a',300);assert.equal(sample.x,10);assert.ok(Math.abs(sample.yaw-Math.PI)<.001);
 assert.equal(p.push('a',pose,400),false);assert.equal(validPose({...pose,x:Infinity}),false);assert.equal(p.sample('a',4000),null);
});

import {endpoint} from '../src/shared-client.js';
import {validSharedSnapshot,mayDemolish} from '../src/shared-view.js';
import {newCity,place} from '../src/city-state.js';
test('API endpoint refuses arbitrary cleartext, credentials and URL parameters',()=>{
 assert.throws(()=>endpoint('http://example.test','login'));
 assert.throws(()=>endpoint('https://user:pass@example.test','login'));
 assert.throws(()=>endpoint('https://example.test?redirect=bad','login'));
 assert.equal(endpoint('https://api.example.test/api/','login'),'https://api.example.test/api/login');
});
test('shared view checks membership, ownership and valid city before rendering',()=>{
 const city=newCity();const o=place(city,{kind:'house',x:0,z:0,angle:0}).object;o.ownerId='member';
 const s={revision:2,city,members:[{id:'mayor',role:'mayor',wallet:0},{id:'member',role:'member',wallet:20}],admissionsOpen:false};
 assert.ok(validSharedSnapshot(s,'member'));assert.ok(mayDemolish(s,'mayor',o));assert.ok(mayDemolish(s,'member',o));assert.equal(mayDemolish(s,'member',{ownerId:'mayor'}),false);
 assert.equal(validSharedSnapshot(s,'unknown'),false);
 assert.equal(validSharedSnapshot({...s,city:{...city,balance:-1}},'member'),false);
 assert.equal(validSharedSnapshot({...s,members:[s.members[0],s.members[0]]},'mayor'),false);
});
test('same or older revision is not rebuilt; revocation sends prior token then clears locally',async()=>{
 let accepted=0,revoked=null;
 const c=new SharedCityClient('https://api.example.test',{onSnapshot:()=>accepted++,fetcher:async(url,options)=>{
 if(url.endsWith('/login'))return response({ok:true,token:'opaque',playerId:'member'});
 if(url.endsWith('/logout')){revoked=options.headers.Authorization;return response({ok:true})}
 return response({ok:true,state:state(1)});
 }});
 await c.login('city','player','12345678');await c.refresh();assert.equal(accepted,1);
 await c.signOut();assert.equal(revoked,'Bearer opaque');assert.equal(c.token,null);
});
test('in-flight command cannot be submitted twice',async()=>{
 let resolve,requests=0;
 const c=new SharedCityClient('https://api.example.test',{id:()=> 'request',fetcher:async(url)=>{
 if(url.endsWith('/login'))return response({ok:true,token:'opaque',playerId:'member'});
 if(url.endsWith('/snapshot'))return response({ok:true,state:state(1)});
 requests++;return new Promise(r=>resolve=r);
 }});
 await c.login('city','player','12345678');
 const first=c.command('build');await assert.rejects(c.retry());await assert.rejects(c.command('build'));assert.equal(requests,1);
 resolve(response({ok:true,state:state(2)}));await first;
});
