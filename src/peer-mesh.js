// WebRTC peer mesh for ephemeral movement only. No authority over money, city,
// ownership or local physics. The authenticated signaling adapter is injected.
// A "presence" entry is a server-verified account plus a short-lived epoch.
import {validPose,POSE_HZ} from './shared-client.js';
const validId=s=>typeof s==='string'&&s.length>0&&s.length<=80&&/^[a-zA-Z0-9_-]+$/.test(s);
const validPeer=p=>p&&validId(p.id)&&validId(p.epoch);
const LABEL='ludd-pose-v1',MAX_BUFFER=16384,MAX_CANDIDATES=48;
const MAX_SDP=12000,MAX_ICE=1500;
export function validSignal(s){
 if(!s||!validId(s.from)||!validId(s.fromEpoch)||!validId(s.to)||!validId(s.toEpoch)||!s.payload)return false;
 const p=s.payload;
 if(s.type==='offer'||s.type==='answer')return p.type===s.type&&typeof p.sdp==='string'&&p.sdp.length>0&&p.sdp.length<=MAX_SDP;
 if(s.type==='ice')return typeof p.candidate==='string'&&p.candidate.length<=MAX_ICE&&
  (p.sdpMid==null||typeof p.sdpMid==='string'&&p.sdpMid.length<=64)&&
  (p.sdpMLineIndex==null||Number.isInteger(p.sdpMLineIndex)&&p.sdpMLineIndex>=0&&p.sdpMLineIndex<32)&&
  (p.usernameFragment==null||typeof p.usernameFragment==='string'&&p.usernameFragment.length<=128);
 return false;
}
export class PeerMesh {
 constructor({self,sendSignal,onPose=()=>{},onPeer=()=>{},rtcFactory=config=>new RTCPeerConnection(config),rtcConfig={iceServers:[]},now=()=>performance.now()}){
  if(!validPeer(self)||typeof sendSignal!=='function')throw Error('INVALID_PEER_CONFIG');
  this.self={id:self.id,epoch:self.epoch};this.sendSignal=sendSignal;this.onPose=onPose;this.onPeer=onPeer;
  this.rtcFactory=rtcFactory;this.rtcConfig=rtcConfig;this.now=now;this.peers=new Map();this.allowed=new Map();
  this.lastSent=-Infinity;this.seq=0;this.closed=false;
 }
 // The roster must come from authenticated presence rather than arbitrary ICE
 // messages. One live epoch per account; up to 3 remote peers.
 reconcile(roster){
  if(this.closed||!Array.isArray(roster)||roster.length>4||!roster.every(validPeer))return false;
  const unique=new Map(roster.map(p=>[p.id,p.epoch]));
  if(unique.size!==roster.length||unique.get(this.self.id)!==this.self.epoch)return false;
  unique.delete(this.self.id);this.allowed=unique;
  for(const [id,p] of this.peers)if(unique.get(id)!==p.epoch)this.drop(id,p);
  for(const [id,epoch] of unique)if(!this.peers.has(id))this.open(id,epoch);
  return true;
 }
 alive(p){return !this.closed&&this.peers.get(p.id)===p&&this.allowed.get(p.id)===p.epoch}
 async transmit(p,type,payload){
  if(!this.alive(p))return;
  const envelope={from:this.self.id,fromEpoch:this.self.epoch,to:p.id,toEpoch:p.epoch,type,payload};
  if(!validSignal(envelope))throw Error('INVALID_SIGNAL');
  await this.sendSignal(envelope);
 }
 queue(p,fn){
  p.chain=p.chain.then(async()=>{if(this.alive(p))await fn()}).catch(()=>{if(this.alive(p))this.drop(p.id,p)});
  return p.chain;
 }
 open(id,epoch){
  let pc;try{pc=this.rtcFactory(this.rtcConfig)}catch{return false}
  const initiator=this.self.id<id,p={id,epoch,pc,initiator,chain:Promise.resolve(),channel:null,ice:[],remote:false,lastSeq:-1,receivedAt:-Infinity};
  this.peers.set(id,p);
  pc.onicecandidate=e=>{if(e.candidate&&this.alive(p)){
   const c=e.candidate.toJSON?e.candidate.toJSON():e.candidate;
   this.queue(p,()=>this.transmit(p,'ice',{candidate:c.candidate,sdpMid:c.sdpMid??null,sdpMLineIndex:c.sdpMLineIndex??null,usernameFragment:c.usernameFragment??null}));
  }};
  pc.onconnectionstatechange=()=>{if(!this.alive(p))return;if(pc.connectionState==='failed'||pc.connectionState==='closed')this.drop(id,p)};
  pc.oniceconnectionstatechange=()=>{if(this.alive(p)&&pc.iceConnectionState==='failed')this.drop(id,p)};
  pc.ondatachannel=e=>{if(initiator||!this.alive(p)||p.channel||e.channel.label!==LABEL){e.channel.close();return}this.attach(p,e.channel)};
  if(initiator)this.queue(p,async()=>{
   // Unordered with no retransmissions: latest pose wins.
   this.attach(p,pc.createDataChannel(LABEL,{ordered:false,maxRetransmits:0}));
   const offer=await pc.createOffer();await pc.setLocalDescription(offer);
   await this.transmit(p,'offer',{type:'offer',sdp:pc.localDescription.sdp});
  });
  return true;
 }
 attach(p,channel){
  p.channel=channel;
  channel.onopen=()=>{if(this.alive(p))this.onPeer(p.id,true)};
  channel.onclose=()=>{if(this.alive(p))this.drop(p.id,p)};
  channel.onerror=()=>{if(this.alive(p))this.drop(p.id,p)};
  channel.onmessage=e=>{
   if(!this.alive(p)||typeof e.data!=='string'||e.data.length>512)return;
   let pose;try{pose=JSON.parse(e.data)}catch{return}
   if(!validPose(pose)||pose.seq<=p.lastSeq)return;
   // Bound accepted updates; local vehicle state is never modified by a peer.
   const now=this.now();if(now-p.receivedAt<35)return;
   p.lastSeq=pose.seq;p.receivedAt=now;
   this.onPose(p.id,{seq:pose.seq,mode:pose.mode,x:pose.x,y:pose.y,z:pose.z,yaw:pose.yaw,...(pose.look===undefined?{}:{look:pose.look})},now);
  };
 }
 handleSignal(s){
  if(this.closed||!validSignal(s)||s.to!==this.self.id||s.toEpoch!==this.self.epoch||s.from===this.self.id||this.allowed.get(s.from)!==s.fromEpoch)return Promise.resolve(false);
  const p=this.peers.get(s.from);if(!p||p.epoch!==s.fromEpoch)return Promise.resolve(false);
  if((s.type==='offer'&&p.initiator)||(s.type==='answer'&&!p.initiator))return Promise.resolve(false);
  // Do not await the sending peer here, otherwise two signal adapters can
  // deadlock. The adapter acknowledges the relay, not remote processing.
  return this.queue(p,async()=>{
   if(s.type==='ice'){
    const ice={candidate:s.payload.candidate,sdpMid:s.payload.sdpMid??null,sdpMLineIndex:s.payload.sdpMLineIndex??null,usernameFragment:s.payload.usernameFragment??null};
    if(!p.remote){if(p.ice.length<MAX_CANDIDATES)p.ice.push(ice);return}
    try{await p.pc.addIceCandidate(ice)}catch{/* Ignore an obsolete candidate. */}
    return;
   }
   if(p.remote)return;
   await p.pc.setRemoteDescription({type:s.type,sdp:s.payload.sdp});p.remote=true;
   for(const ice of p.ice){try{await p.pc.addIceCandidate(ice)}catch{}}
   p.ice=[];
   if(s.type==='offer'){
    const answer=await p.pc.createAnswer();await p.pc.setLocalDescription(answer);
    await this.transmit(p,'answer',{type:'answer',sdp:p.pc.localDescription.sdp});
   }
  });
 }
 publish(pose){
  if(this.closed)return 0;
  const now=this.now();if(!Number.isFinite(now)||now-this.lastSent<1000/POSE_HZ)return 0;
  const payload={seq:this.seq,mode:pose?.mode,x:pose?.x,y:pose?.y,z:pose?.z,yaw:pose?.yaw,...(pose?.look===undefined?{}:{look:pose.look})};
  if(!validPose(payload))return 0;
  this.seq++;this.lastSent=now;
  const message=JSON.stringify(payload);let sent=0;
  for(const p of this.peers.values())if(p.channel?.readyState==='open'&&p.channel.bufferedAmount<MAX_BUFFER){
   try{p.channel.send(message);sent++}catch{/* Lost channel: no local slowdown. */}
  }
  return sent;
 }
 drop(id,p=this.peers.get(id)){
  if(!p||this.peers.get(id)!==p)return;
  this.peers.delete(id);
  if(p.channel){p.channel.onclose=p.channel.onerror=p.channel.onmessage=p.channel.onopen=null;try{p.channel.close()}catch{}}
  p.pc.ondatachannel=p.pc.onicecandidate=p.pc.onconnectionstatechange=p.pc.oniceconnectionstatechange=null;
  try{p.pc.close()}catch{}
  this.onPeer(id,false);
 }
 close(){
  this.closed=true;this.allowed.clear();
  for(const [id,p] of [...this.peers])this.drop(id,p);
 }
}
