import test from 'node:test';
import assert from 'node:assert/strict';
import {PeerMesh,validSignal} from '../src/peer-mesh.js';
class Channel {
 constructor(label,options={}){this.label=label;this.options=options;this.readyState='open';this.bufferedAmount=0;this.sent=[]}
 send(s){this.sent.push(s)}
 close(){this.readyState='closed'}
 receive(value){this.onmessage?.({data:JSON.stringify(value)})}
}
class PC {
 constructor(config){this.config=config;this.candidates=[];this.closed=false;this.connectionState='new'}
 createDataChannel(label,options){return this.channel=new Channel(label,options)}
 async createOffer(){return {type:'offer',sdp:'synthetic offer'}}
 async createAnswer(){return {type:'answer',sdp:'synthetic answer'}}
 async setLocalDescription(d){this.localDescription=d}
 async setRemoteDescription(d){this.remoteDescription=d}
 async addIceCandidate(c){this.candidates.push(c)}
 close(){this.closed=true}
}
const a={id:'a',epoch:'epoch-a'},b={id:'b',epoch:'epoch-b'};
const pose={mode:'plane',x:1,y:100,z:3,yaw:0};
const wire=(from,to,type,payload)=>({from:from.id,fromEpoch:from.epoch,to:to.id,toEpoch:to.epoch,type,payload});
function fixture(self){
 let t=0;const signals=[],pcs=[],received=[],peers=[];
 const mesh=new PeerMesh({self,sendSignal:async s=>{signals.push(s)},now:()=>t,rtcFactory:config=>{const pc=new PC(config);pcs.push(pc);return pc},onPose:(...args)=>received.push(args),onPeer:(...args)=>peers.push(args)});
 return {mesh,signals,pcs,received,peers,setTime:v=>t=v};
}
test('only lower ID offers, ICE arriving before offer queues; one epoch per account',async()=>{
 const A=fixture(a),B=fixture(b);
 assert.equal(A.mesh.reconcile([a,b]),true);assert.equal(B.mesh.reconcile([a,b]),true);
 await A.mesh.peers.get('b').chain;
 assert.equal(A.signals.length,1);assert.equal(A.signals[0].type,'offer');assert.equal(B.signals.length,0);
 const ice=wire(a,b,'ice',{candidate:'candidate:synthetic',sdpMid:'0',sdpMLineIndex:0});
 await B.mesh.handleSignal(ice);assert.equal(B.pcs[0].candidates.length,0);
 await B.mesh.handleSignal(A.signals[0]);
 assert.equal(B.pcs[0].remoteDescription.type,'offer');assert.equal(B.pcs[0].candidates.length,1);
 assert.equal(B.signals[0].type,'answer');
 await A.mesh.handleSignal(B.signals[0]);assert.equal(A.pcs[0].remoteDescription.type,'answer');
 assert.deepEqual(A.pcs[0].channel.options,{ordered:false,maxRetransmits:0});
 assert.deepEqual(A.pcs[0].config,{iceServers:[]});
 A.mesh.reconcile([a,b]);assert.equal(A.pcs.length,1);
 assert.equal(A.mesh.reconcile([a,b,{id:'b',epoch:'bad'}]),false);
 assert.equal(A.mesh.reconcile([a,b,{id:'c',epoch:'c'},{id:'d',epoch:'d'},{id:'e',epoch:'e'}]),false);
 A.mesh.close();B.mesh.close();assert.ok(A.pcs[0].closed);assert.ok(B.pcs[0].closed);
});
test('movement sends at 5 Hz and skips congested channels; invalid poses do not mutate local',async()=>{
 const A=fixture(a);A.mesh.reconcile([a,b]);await A.mesh.peers.get('b').chain;
 const ch=A.pcs[0].channel;assert.equal(A.mesh.publish(pose),1);
 assert.equal(A.mesh.publish(pose),0);A.setTime(199);assert.equal(A.mesh.publish(pose),0);
 A.setTime(200);assert.equal(A.mesh.publish(pose),1);assert.deepEqual(ch.sent.map(JSON.parse).map(p=>p.seq),[0,1]);
 A.setTime(400);ch.bufferedAmount=50000;assert.equal(A.mesh.publish(pose),0);assert.equal(ch.sent.length,2);
 A.setTime(600);ch.bufferedAmount=0;assert.equal(A.mesh.publish({...pose,y:999}),0);
 ch.receive({...pose,seq:5,object:{evil:true}});assert.equal(A.received.length,1);assert.deepEqual(A.received[0][1],{seq:5,...pose});
 A.setTime(650);ch.receive({...pose,seq:3});assert.equal(A.received.length,1);
 ch.receive({...pose,seq:6,x:99999});assert.equal(A.received.length,1);
 ch.receive({...pose,seq:6});assert.equal(A.received.length,2);
 A.mesh.close();assert.equal(A.mesh.publish(pose),0);
});
test('unknown or stale signaling cannot establish a connection; epoch replacement closes previous peer',async()=>{
 const A=fixture(a);A.mesh.reconcile([a,b]);await A.mesh.peers.get('b').chain;
 assert.equal(await A.mesh.handleSignal(wire({id:'stranger',epoch:'s'},a,'answer',{type:'answer',sdp:'no'})),false);
 assert.equal(await A.mesh.handleSignal(wire(b,{...a,epoch:'old'},'answer',{type:'answer',sdp:'old'})),false);
 assert.equal(validSignal(wire(b,a,'answer',{type:'answer',sdp:'x'.repeat(13000)})),false);
 assert.equal(validSignal(wire(b,a,'ice',{candidate:'x',sdpMLineIndex:-1})),false);
 const next={...b,epoch:'replacement'};A.mesh.reconcile([a,next]);await A.mesh.peers.get('b').chain;
 assert.equal(A.pcs.length,2);assert.ok(A.pcs[0].closed);
 assert.equal(await A.mesh.handleSignal(wire(b,a,'answer',{type:'answer',sdp:'old'})),false);
 await A.mesh.handleSignal(wire(next,a,'answer',{type:'answer',sdp:'valid'}));assert.equal(A.pcs[1].remoteDescription.sdp,'valid');
 A.mesh.reconcile([a]);assert.equal(A.mesh.peers.size,0);assert.ok(A.pcs[1].closed);A.mesh.close();
});
test('non-initiator accepts only a single matching movement channel',async()=>{
 const B=fixture(b);B.mesh.reconcile([a,b]);
 const unexpected=new Channel('money');B.pcs[0].ondatachannel({channel:unexpected});assert.equal(unexpected.readyState,'closed');
 const ch=new Channel('ludd-pose-v1',{ordered:false,maxRetransmits:0});B.pcs[0].ondatachannel({channel:ch});
 const duplicate=new Channel('ludd-pose-v1');B.pcs[0].ondatachannel({channel:duplicate});assert.equal(duplicate.readyState,'closed');
 ch.onopen();assert.deepEqual(B.peers,[['a',true]]);
 ch.receive({...pose,seq:1});assert.equal(B.received.length,1);
 B.mesh.close();assert.ok(B.pcs[0].closed);
});
