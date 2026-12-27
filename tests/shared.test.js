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
