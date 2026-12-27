// Connects authenticated shared-city HTTP signaling to the ephemeral mesh.
// Called by foreground UI timers, never awaited by the local physics loop.
import {PeerMesh} from './peer-mesh.js';
import {RemotePoses} from './shared-client.js';
const cursorOK=v=>typeof v==='string'&&/^\d{1,19}$/.test(v)&&BigInt(v)<=9223372036854775807n;
export class PeerSession {
 constructor({client,meshFactory=options=>new PeerMesh(options),rtcConfig={iceServers:[]},onState=()=>{},now=()=>performance.now()}){
  this.client=client;this.meshFactory=meshFactory;this.rtcConfig=rtcConfig;this.onState=onState;this.now=now;
  this.poses=new RemotePoses();this.connected=new Set();this.mesh=null;this.self=null;this.cursor='0';this.generation=0;this.busy=false;
 }
 active(g){return g===this.generation&&!!this.client.token}
 notify(state){this.onState(state,this.connected.size)}
 async connect(){
  if(this.busy||this.mesh||!this.client.token)return false;
  this.busy=true;const g=this.generation;this.notify('connecting');
  try{
   const r=await this.client.request('peer/join',{});
   if(!this.active(g))return false;
   if(!r.self||r.self.id!==this.client.playerId)throw Error('INVALID_PEER_IDENTITY');
   this.self=r.self;
   const mesh=this.meshFactory({self:r.self,rtcConfig:this.rtcConfig,now:this.now,
    sendSignal:s=>{if(!this.active(g))throw Error('PEER_CLOSED');return this.client.request('peer/signal',{epoch:r.self.epoch,to:s.to,toEpoch:s.toEpoch,type:s.type,payload:s.payload})},
    onPose:(id,pose,now)=>{if(this.active(g))this.poses.push(id,pose,now)},
    onPeer:(id,up)=>{if(!this.active(g))return;if(up)this.connected.add(id);else{this.connected.delete(id);this.poses.players.delete(id)}this.notify('connected')}
   });
   this.mesh=mesh;if(!mesh.reconcile(r.roster))throw Error('INVALID_PEER_ROSTER');
   this.cursor='0';this.notify('connected');return true;
  }catch(e){
   if(this.active(g)){this.disconnect(false);this.notify('offline')}
   return false;
  }finally{if(g===this.generation)this.busy=false}
 }
 async pollOnce(){
  if(this.busy||!this.mesh||!this.client.token)return false;
  this.busy=true;const g=this.generation,mesh=this.mesh,epoch=this.self.epoch;
  try{
   const r=await this.client.request('peer/poll',{epoch,cursor:this.cursor});
   if(!this.active(g)||this.mesh!==mesh)return false;
   if(!mesh.reconcile(r.roster)||!Array.isArray(r.messages)||r.messages.length>64||!cursorOK(r.cursor)||BigInt(r.cursor)<BigInt(this.cursor))throw Error('INVALID_PEER_ROSTER');
   // Process server-issued mailbox order. A retried cursor is harmless.
   for(const message of r.messages){
    if(!this.active(g)||this.mesh!==mesh)return false;
    await mesh.handleSignal(message);
   }
   if(!this.active(g)||this.mesh!==mesh)return false;
   this.cursor=r.cursor;this.notify('connected');return true;
  }catch(e){
   if(this.active(g)){
    if(['PEER_REJOIN_REQUIRED','INVALID_PEER_ROSTER'].includes(e?.code||e?.message)){this.disconnect(false);this.notify('rejoin')}
    else this.notify('network');
   }
   return false;
  }finally{if(g===this.generation)this.busy=false}
 }
 publish(pose){return this.mesh?.publish(pose)||0}
 samples(now=this.now()){
  const samples=[];for(const id of this.connected){const p=this.poses.sample(id,now);if(p)samples.push({id,...p})}
  return samples;
 }
 // Stop immediately; best-effort server leave may outlive the UI. If a login
 // is replaced, don't rejoin automatically and kick the other device.
 disconnect(sendLeave=true){
  const self=this.self,canLeave=sendLeave&&self&&this.client.token;
  this.generation++;this.busy=false;this.mesh?.close();this.mesh=null;this.self=null;this.cursor='0';
  this.connected.clear();this.poses.players.clear();this.notify('idle');
  if(canLeave)return this.client.request('peer/leave',{epoch:self.epoch}).catch(()=>{});
  return Promise.resolve();
 }
}
