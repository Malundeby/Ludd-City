import test from 'node:test';
import assert from 'node:assert/strict';
import {PeerSession} from '../src/peer-session.js';
const self={id:'a',epoch:'e-a'},other={id:'b',epoch:'e-b'},roster=[self,other];
class Mesh {
 constructor(options){this.options=options;this.messages=[];this.closed=false;this.sent=[]}
 reconcile(roster){this.roster=roster;return roster.some(p=>p.id===self.id&&p.epoch===self.epoch)}
 async handleSignal(m){this.messages.push(m)}
 publish(p){this.sent.push(p);return 1}
 close(){this.closed=true}
}
function fixture(){
 const calls=[],states=[],meshes=[];let time=0;let poll={ok:true,roster,messages:[],cursor:'0'};
 const client={token:'session',playerId:'a',request:async(route,body)=>{
  calls.push({route,body});if(route==='peer/join')return {ok:true,self,roster};
  if(route==='peer/poll'){if(poll instanceof Error)throw poll;return poll}return {ok:true};
 }};
 const session=new PeerSession({client,meshFactory:o=>{const m=new Mesh(o);meshes.push(m);return m},onState:(...s)=>states.push(s),now:()=>time});
 return {session,client,calls,states,meshes,setPoll:v=>poll=v,setTime:v=>time=v};
}
test('peer session binds signaling to authenticated self, polls cursor and samples remote motion',async()=>{
 const f=fixture();assert.ok(await f.session.connect());assert.equal(f.meshes.length,1);
 await f.meshes[0].options.sendSignal({to:'b',toEpoch:'e-b',type:'offer',payload:{type:'offer',sdp:'fake'},from:'forged'});
 assert.deepEqual(f.calls.at(-1).body,{epoch:'e-a',to:'b',toEpoch:'e-b',type:'offer',payload:{type:'offer',sdp:'fake'}});
 const msg={id:'1',from:'b',fromEpoch:'e-b',to:'a',toEpoch:'e-a',type:'answer',payload:{type:'answer',sdp:'fake'}};
 f.setPoll({ok:true,roster,messages:[msg],cursor:'1'});assert.ok(await f.session.pollOnce());
 assert.equal(f.session.cursor,'1');assert.deepEqual(f.meshes[0].messages,[msg]);
 f.meshes[0].options.onPeer('b',true);
 f.meshes[0].options.onPose('b',{seq:0,mode:'walk',x:2,y:1,z:0,yaw:0},0);
 f.setTime(100);assert.deepEqual(f.session.samples().map(p=>p.id),['b']);
 f.setTime(3500);assert.deepEqual(f.session.samples(),[]);
 assert.equal(f.session.publish({mode:'walk'}),1);
 await f.session.disconnect();assert.equal(f.calls.at(-1).route,'peer/leave');assert.ok(f.meshes[0].closed);
 assert.equal(f.session.publish({}),0);assert.deepEqual(f.session.samples(),[]);
});
test('replacement requires explicit reconnect; transient signal outage leaves local peer transport intact',async()=>{
 const f=fixture();await f.session.connect();
 f.setPoll(Error('network'));assert.equal(await f.session.pollOnce(),false);assert.ok(f.session.mesh);
 f.setPoll(Object.assign(Error('PEER_REJOIN_REQUIRED'),{code:'PEER_REJOIN_REQUIRED'}));
 assert.equal(await f.session.pollOnce(),false);assert.equal(f.session.mesh,null);assert.ok(f.meshes[0].closed);
 assert.deepEqual(f.states.at(-1),['rejoin',0]);assert.equal(await f.session.pollOnce(),false);
});
test('a disconnect while join is pending cannot create a ghost peer mesh',async()=>{
 const f=fixture();let complete;f.client.request=()=>new Promise(r=>complete=r);
 const connecting=f.session.connect();await f.session.disconnect(false);
 complete({ok:true,self,roster});assert.equal(await connecting,false);
 assert.equal(f.meshes.length,0);assert.equal(f.session.mesh,null);
});
