import {validPoseLook} from './appearance.js';
// Deployment-independent shared-city client. All authoritative operations use HTTPS.
// The game only activates this when an API base is explicitly configured at build time.
export function endpoint(base,path){const u=new URL(base);if((u.protocol!=='https:'&&!(u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)))||u.username||u.password||u.search||u.hash)throw Error('INSECURE_API');return u.href.replace(/\/$/,'')+'/'+path}
export class SharedCityClient {
 constructor(base,{fetcher=(...args)=>globalThis.fetch(...args),onSnapshot=()=>{},onState=()=>{},validate=()=>true,id=()=>crypto.randomUUID(),timeout=10000}={}){endpoint(base,'snapshot');this.base=base;this.fetcher=fetcher;this.validate=validate;this.timeout=timeout;this.sending=false;this.onSnapshot=onSnapshot;this.onState=onState;this.id=id;this.token=null;this.snapshot=null;this.pending=null;this.generation=0;}
 async request(path,body,method='POST'){
  const generation=this.generation,headers={'Accept':'application/json'};if(body!==undefined)headers['Content-Type']='application/json';if(this.token)headers.Authorization='Bearer '+this.token;
  const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),this.timeout);
  let res,data;try{res=await this.fetcher(endpoint(this.base,path),{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',signal:abort.signal});data=await res.json()}finally{clearTimeout(timer)}
  if(generation!==this.generation)throw Error('SESSION_CHANGED');if(!data.ok){if(data.code==='UNAUTHENTICATED')this.logout();throw Object.assign(Error(data.code||'NETWORK_ERROR'),{code:data.code,status:res.status})}return data;
 }
 accept(state){if(!state||!Number.isSafeInteger(state.revision)||!state.city||!Array.isArray(state.members)||!this.validate(state,this.playerId))throw Error('INVALID_SNAPSHOT');if(this.snapshot&&state.revision<=this.snapshot.revision)return false;this.snapshot=state;this.onSnapshot(state);return true}
 async login(cityId,nickname,code){this.logout();const data=await this.request('login',{cityId,nickname,code});if(typeof data.token!=='string'||!data.token||typeof data.playerId!=='string'||!data.playerId)throw Error('INVALID_LOGIN_RESPONSE');this.token=data.token;this.playerId=data.playerId;try{await this.refresh();this.onState('connected')}catch(e){this.logout();throw e}}
 async refresh(){if(!this.token)return false;const data=await this.request('snapshot',undefined,'GET');return this.accept(data.state)}
 async heartbeat(){if(!this.token)return false;const data=await this.request('heartbeat',{});return this.accept(data.state)}
 async command(type,fields={}){
  if(!this.token||!this.snapshot)throw Error('NOT_CONNECTED');if(this.pending||this.sending)throw Error('COMMAND_PENDING');
  this.pending={requestId:this.id(),command:{...fields,type,revision:this.snapshot.revision}};
  return this.retry();
 }
 async retry(){
  const pending=this.pending;if(!pending||this.sending)throw Error('NO_PENDING_COMMAND');this.sending=true;const generation=this.generation;
  try{const result=await this.request('command',pending);this.accept(result.state);if(this.pending===pending)this.pending=null;return result}
  catch(e){if(e.status&&e.status<500){if(this.pending===pending)this.pending=null;if(e.code==='STALE_REVISION')await this.refresh()}else if(generation===this.generation)this.onState('retry');throw e}finally{if(generation===this.generation)this.sending=false}
 }
 async signOut(){const revocation=this.token?this.request('logout',{}).catch(()=>{}):null;this.logout();await revocation}
 logout(){this.generation++;this.sending=false;this.token=null;this.playerId=null;this.pending=null;this.snapshot=null;this.onState('offline')}
}
export const POSE_HZ=5,POSE_STALE_MS=3000;
const finite=Number.isFinite,angleDelta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function validPose(p){
 return p&&Number.isSafeInteger(p.seq)&&p.seq>=0&&['walk','drive','boat','ferry','train','plane','jet'].includes(p.mode)&&[p.x,p.y,p.z,p.yaw].every(finite)&&Math.abs(p.x)<=2000&&Math.abs(p.z)<=2000&&p.y>=-3&&p.y<=700&&validPoseLook(p.mode,p.look);
}
// Only remote visuals use network interpolation. Never feed network frames into own physics.
export class RemotePoses {
 constructor(){this.players=new Map()}
 push(id,pose,now){if(typeof id!=='string'||!validPose(pose)||!finite(now))return false;const old=this.players.get(id);if(old&&pose.seq<=old.to.seq&&now-old.time<POSE_STALE_MS)return false;const from=old&&old.to.mode===pose.mode?this.sample(id,now):null;this.players.set(id,{from:from||pose,to:{...pose},time:now});return true}
 sample(id,now){const s=this.players.get(id);if(!s)return null;if(now-s.time>POSE_STALE_MS){this.players.delete(id);return null}const t=Math.max(0,Math.min(1,(now-s.time)/(1000/POSE_HZ)));return {...s.to,x:s.from.x+(s.to.x-s.from.x)*t,y:s.from.y+(s.to.y-s.from.y)*t,z:s.from.z+(s.to.z-s.from.z)*t,yaw:s.from.yaw+angleDelta(s.from.yaw,s.to.yaw)*t}}
}
