import {CATALOG,LAND} from './city-state.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(v,to,k,dt)=>v+(to-v)*(1-Math.exp(-k*dt));
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const FLIGHT_BUTTONS=['Strøm','Lys','Motor','Klar','Rull','Fly'];
export function makeAircraft({x=-650,z=0,y=120,yaw=0,jet=false}={}){
 return {x,z,y,yaw,pitch:0,roll:0,speed:0,jet,started:0,autopilot:false,landing:null,crashed:false,ground:y<10};
}
export function aircraftSwitch(s,index){if(s.crashed||index!==s.started||s.started>=6)return false;s.started++;return true}
export function stepAircraft(s,keys,power,dt=1/60,runways=null){
 if(s.crashed||s.started<6)return s;
 if(s.landing){
  const airportMissing=Array.isArray(runways)&&!runways.some(o=>o.id===s.landing.airportId&&o.x===s.landing.airportX&&o.z===s.landing.airportZ&&o.angle===s.landing.airportAngle);
  if(airportMissing){s.landing=null;s.autopilot=false;if(s.ground){s.speed=0;s.started=0}return s}
  if(s.landing.phase!=='rollout'&&(keys.up||keys.down||keys.left||keys.right))cancelAutoLanding(s);
  else return stepAutoLanding(s,dt);
 }
 const target=power*(s.jet?2.5:1.1)+18;
 s.speed=lerp(s.speed,target,.85,dt);
 const steer=(+keys.left)-(+keys.right),lift=(+keys.up)-(+keys.down);
 let turn=s.autopilot?0:steer,climb=s.autopilot?clamp((135-s.y)/90,-.2,.2):lift*.34;
 // Soft turn near the map border; never teleport a fast-moving plane.
 if(Math.abs(s.x)>1720||Math.abs(s.z)>1720){const inward=Math.atan2(s.x,s.z);turn=clamp(angleDelta(inward,s.yaw)*1.7,-1,1)}
 if(s.ground){climb=s.speed>35?.15:0;if(s.speed>38){s.ground=false;s.y=5}}
 s.pitch=lerp(s.pitch,climb,3.3,dt);s.roll=lerp(s.roll,turn*.42,3.1,dt);s.yaw+=turn*dt*.62;
 s.x=clamp(s.x-Math.sin(s.yaw)*s.speed*Math.cos(s.pitch)*dt,-1920,1920);
 s.z=clamp(s.z-Math.cos(s.yaw)*s.speed*Math.cos(s.pitch)*dt,-1920,1920);
 if(!s.ground){s.y=Math.min(650,s.y+s.speed*Math.sin(s.pitch)*dt);
  if(s.y<4){s.y=4;const safe=canTouchDown(s,runways);if(!safe){s.crashed=true;s.speed=0;s.roll=.22;s.pitch=-.1;s.autopilot=false}else{s.ground=true;s.pitch=0;s.roll=0;s.speed=0;s.started=0;s.autopilot=false}}
 }
 return s;
}
// The city airport geometry has a 38 x 400 m runway. This is forgiving
// arcade landing logic, not a real-world aviation simulation.
export function runwaySpawn(o){
 return {x:o.x+Math.sin(o.angle)*150,z:o.z+Math.cos(o.angle)*150,y:4,yaw:o.angle};
}
export function runwayUnder(s,runways){
 return runways.find(o=>{
  const dx=s.x-o.x,dz=s.z-o.z,c=Math.cos(o.angle),sn=Math.sin(o.angle);
  const lx=dx*c-dz*sn,lz=dx*sn+dz*c,delta=Math.abs(angleDelta(s.yaw,o.angle));
  return Math.abs(lx)<=17&&Math.abs(lz)<=194&&(delta<.64||delta>Math.PI-.64);
 })||null;
}
export function canTouchDown(s,runways=null){
 if(runways===null)return s.speed<=45&&s.pitch>=-.22; // standalone flight fixture
 if(!runways.length)return s.x<648&&s.x> -1898&&Math.abs(s.z)<1898&&s.speed<=42&&s.pitch>=-.23;
 return !!runwayUnder(s,runways)&&s.speed<=55&&s.pitch>=-.31;
}
// Arcade landing assist. This is a smooth, bounded game route, not a
// simulation of real flight procedures. The only destination is an existing
// player-built airport; time is advanced by the same local fixed-step clock.
const mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
function cubic(a,b,c,d,t){const u=1-t;return u*u*u*a+3*u*u*t*b+3*u*t*t*c+t*t*t*d}
export function beginAutoLanding(s,airport){
 if(!s||s.crashed||s.ground||s.started!==6||s.landing||!airport||!Number.isFinite(airport.x)||!Number.isFinite(airport.z)||!Number.isFinite(airport.angle))return false;
 const options=[airport.angle,airport.angle+Math.PI].map(yaw=>{
  const dx=Math.sin(yaw),dz=Math.cos(yaw),x=airport.x+dx*255,z=airport.z+dz*255;
  const score=Math.hypot(s.x-x,s.z-z)+Math.abs(angleDelta(s.yaw,yaw))*80+(Math.abs(x)>1880||Math.abs(z)>1880?100000:0);
  return {yaw,dx,dz,x,z,score};
 }).sort((a,b)=>a.score-b.score);
 const chosen=options[0],approachX=clamp(chosen.x,-1880,1880),approachZ=clamp(chosen.z,-1880,1880);
 const dist=Math.hypot(approachX-s.x,approachZ-s.z),handle=clamp(dist*.3,30,300);
 s.landing={airportId:airport.id,airportX:airport.x,airportZ:airport.z,airportAngle:airport.angle,yaw:chosen.yaw,
  fromX:s.x,fromZ:s.z,fromY:s.y,approachX,approachZ,
  c1x:clamp(s.x-Math.sin(s.yaw)*handle,-1900,1900),c1z:clamp(s.z-Math.cos(s.yaw)*handle,-1900,1900),
  c2x:clamp(approachX+chosen.dx*handle,-1900,1900),c2z:clamp(approachZ+chosen.dz*handle,-1900,1900),
  touchX:airport.x+chosen.dx*65,touchZ:airport.z+chosen.dz*65,stopX:airport.x-chosen.dx*80,stopZ:airport.z-chosen.dz*80,
  phase:'approach',elapsed:0,duration:clamp(Math.max(dist/105,Math.abs(s.y-45)/22),5,28)};
 s.autopilot=true;return true;
}
export function cancelAutoLanding(s){
 if(!s.landing||s.landing.phase==='rollout')return false;
 s.landing=null;s.autopilot=false;return true;
}
function landingMotion(s,x,y,z,dt){
 const dx=x-s.x,dy=y-s.y,dz=z-s.z,h=Math.hypot(dx,dz),old=s.yaw;
 if(h>1e-5)s.yaw=Math.atan2(-dx,-dz);
 s.pitch=clamp(Math.atan2(dy,Math.max(h,.001)),-.25,.25);
 s.roll=clamp(angleDelta(s.yaw,old)*2.4,-.28,.28);
 s.speed=clamp(h/Math.max(dt,.0001),0,260);s.x=x;s.y=y;s.z=z;
}
export function stepAutoLanding(s,dt=1/60){
 const p=s.landing;if(!p)return s;dt=clamp(dt,0,.1);if(!dt)return s;
 p.elapsed=Math.min(p.duration,p.elapsed+dt);const t=p.elapsed/p.duration;
 if(p.phase==='approach'){
  const x=cubic(p.fromX,p.c1x,p.c2x,p.approachX,t),z=cubic(p.fromZ,p.c1z,p.c2z,p.approachZ,t);
  landingMotion(s,x,mix(p.fromY,45,smooth(t)),z,dt);
  if(t>=1){s.x=p.approachX;s.z=p.approachZ;s.y=45;p.phase='final';p.elapsed=0;p.duration=5.3}
 }else if(p.phase==='final'){
  landingMotion(s,mix(p.approachX,p.touchX,t),mix(45,4,smooth(t)),mix(p.approachZ,p.touchZ,t),dt);
  if(t>=1){s.x=p.touchX;s.z=p.touchZ;s.y=4;s.yaw=p.yaw;s.pitch=s.roll=0;s.ground=true;p.phase='rollout';p.elapsed=0;p.duration=7}
 }else{
  const u=1-(1-t)*(1-t);landingMotion(s,mix(p.touchX,p.stopX,u),4,mix(p.touchZ,p.stopZ,u),dt);
  s.yaw=p.yaw;s.pitch=s.roll=0;
  if(t>=1){s.x=p.stopX;s.z=p.stopZ;s.y=4;s.speed=0;s.ground=true;s.started=0;s.autopilot=false;s.landing=null}
 }
 return s;
}
// The fictional free rescue aircraft flies over the crash site before the
// player is returned to a repaired plane. Fixed-time, purely local cinematic.
export function makeRescueFlight(crash,airport=null){
 if(!crash?.crashed)return null;
 let dx=airport?airport.x-crash.x:-350,dz=airport?airport.z-crash.z:220;
 let distance=Math.hypot(dx,dz);if(distance<180){dx=-350;dz=220;distance=Math.hypot(dx,dz)}
 const length=clamp(distance,260,760),ux=dx/distance,uz=dz/distance;
 const fromX=clamp(crash.x+ux*length,-1920,1920),fromZ=clamp(crash.z+uz*length,-1920,1920);
 const toX=clamp(crash.x-ux*70,-1920,1920),toZ=clamp(crash.z-uz*70,-1920,1920);
 const yaw=Math.atan2(fromX-toX,fromZ-toZ),duration=clamp(Math.hypot(toX-fromX,toZ-fromZ)/90,4,9);
 return {fromX,fromZ,toX,toZ,x:fromX,z:fromZ,y:125,yaw,elapsed:0,duration,done:false};
}
export function stepRescueFlight(s,dt=1/60){
 if(!s||s.done)return s;
 s.elapsed=Math.min(s.duration,s.elapsed+Math.max(0,Math.min(.1,dt)));
 const t=s.elapsed/s.duration;
 s.x=s.fromX+(s.toX-s.fromX)*t;s.z=s.fromZ+(s.toZ-s.fromZ)*t;
 s.y=125-78*t+16*Math.sin(Math.PI*t);s.done=t>=1;if(s.done){s.x=s.toX;s.z=s.toZ;s.y=47}return s;
}
export function makeBoat(z=0){return {x:920,z:clamp(z,-1850,1850),yaw:0,speed:0}}
export function stepBoat(s,keys,power,dt=1/60,navigable=null){
 s.speed=lerp(s.speed,clamp(power,0,100)*.20,1.7,dt);
 s.yaw+=((+keys.left)-(+keys.right))*dt*1.15;
 const x=s.x-Math.sin(s.yaw)*s.speed*dt,z=s.z-Math.cos(s.yaw)*s.speed*dt;
 if(navigable?(!navigable(s.x,s.z)||!navigable(x,z)):(x<690||x>1920||z< -1920||z>1920)){s.speed=0;return s}
 s.x=x;s.z=z;return s;
}
// The lake surface follows the exact rotated building footprint. A hull
// margin keeps boats clear of the visible shoreline, and pier rectangles
// are solid obstacles. Lakes remain lightweight surface geometry.
function localWaterPoint(o,x,z){
 const dx=x-o.x,dz=z-o.z,c=Math.cos(o.angle||0),sn=Math.sin(o.angle||0);
 return {x:dx*c-dz*sn,z:dx*sn+dz*c};
}
export function canNavigateWater(s,x,z,lakes=[],harbors=[]){
 if(!Number.isFinite(x)||!Number.isFinite(z))return false;
 const radius=s.ferry?16:8;
 if(s.waterId!==null&&s.waterId!==undefined){
  const lake=lakes.find(o=>o.id===s.waterId);if(!lake||s.ferry)return false;
  const local=localWaterPoint(lake,x,z);
  return Math.abs(local.x)<=CATALOG.lake.width/2-radius-2&&Math.abs(local.z)<=CATALOG.lake.depth/2-radius-2;
 }
 if(x<LAND.maxX+radius+8||x>1920-radius||Math.abs(z)>1920-radius)return false;
 for(const port of harbors){
  const local=localWaterPoint(port,x,z);
  if(Math.abs(local.x)<CATALOG.harbor.width/2+radius&&Math.abs(local.z)<CATALOG.harbor.depth/2+radius)return false;
 }
 return true;
}
export function makeWatercraft(aim,lakes=[],harbors=[],ferry=false){
 const radius=ferry?16:8,seaX=Math.max(730,Math.min(1800,aim.x+160));
 const sea={x:seaX,z:clamp(aim.z,-1830,1830),y:-.6,yaw:-Math.PI/2,speed:0,ferry,waterId:null,waterKind:'sea'};
 // Prefer the closest port when one is in the vicinity of the current map
 // view. Ferries prefer a port over the open sea irrespective of view.
 let port=null,portDistance=Infinity;
 for(const o of harbors){const d=Math.hypot(o.x-aim.x,o.z-aim.z);if(d<portDistance){port=o;portDistance=d}}
 let best=sea;
 if(port&&(ferry||portDistance<360)){
  const halfX=Math.abs(Math.cos(port.angle||0))*CATALOG.harbor.width/2+Math.abs(Math.sin(port.angle||0))*CATALOG.harbor.depth/2;
  const fromX=Math.max(LAND.maxX+radius+12,port.x+halfX+radius+12);
  for(const offset of [0,55,-55,110,-110]){
   const candidate={...sea,x:fromX,z:clamp(port.z+offset,-1830,1830),waterKind:'harbor'};
   if(canNavigateWater(candidate,candidate.x,candidate.z,lakes,harbors)){best=candidate;break}
  }
 }
 if(!ferry){
  let nearest=Math.hypot(best.x-aim.x,best.z-aim.z);
  for(const o of lakes){
   const local=localWaterPoint(o,aim.x,aim.z);
   const d=Math.hypot(Math.max(0,Math.abs(local.x)-CATALOG.lake.width/2),Math.max(0,Math.abs(local.z)-CATALOG.lake.depth/2));
   if(d<nearest){nearest=d;best={x:o.x,z:o.z,y:1.55,yaw:o.angle||0,speed:0,ferry:false,waterId:o.id,waterKind:'lake'}}
  }
 }
 // If a port is directly under the default spawn, move farther offshore.
 if(!canNavigateWater(best,best.x,best.z,lakes,harbors)){
  for(const x of [920,1100,1450,1800]){const candidate={...sea,x};if(canNavigateWater(candidate,candidate.x,candidate.z,lakes,harbors)){best=candidate;break}}
 }
 return best;
}
export const trackLength=t=>Math.hypot(t.x2-t.x,t.z2-t.z);
export function makeTrain(track){return {trackId:track.id,distance:0,speed:0,x:track.x,z:track.z,yaw:Math.atan2(track.x-track.x2,track.z-track.z2)}}
export function stepTrain(s,track,keys,dt=1/60){
 const length=trackLength(track);if(length<1)return s;
 const desired=((+keys.up)-(+keys.down))*18;
 s.speed=lerp(s.speed,desired,2,dt);s.distance=clamp(s.distance+s.speed*dt,0,length);
 if((s.distance===0&&s.speed<0)||(s.distance===length&&s.speed>0))s.speed=0;
 const t=s.distance/length;s.x=track.x+(track.x2-track.x)*t;s.z=track.z+(track.z2-track.z)*t;return s;
}
// Rail adjacency is cached when the city changes, not searched across the
// whole town in every frame. A small endpoint bucket cap bounds pathological
// cities with hundreds of overlapping rail endpoints.
const RAIL_GAP=5,railKey=(track,end)=>track.id+':'+(end?'1':'0');
const endpoint=(t,end)=>({x:end?t.x2:t.x,z:end?t.z2:t.z});
function continuation(track,end,candidate,enterEnd){
 if(candidate.id===track.id)return null;const length=trackLength(track),l=trackLength(candidate);if(length<1||l<1)return null;
 const a=endpoint(track,end),b=endpoint(candidate,enterEnd),gap=Math.hypot(a.x-b.x,a.z-b.z);if(gap>RAIL_GAP)return null;
 const mx=(track.x2-track.x)/length*(end?1:-1),mz=(track.z2-track.z)/length*(end?1:-1);
 const dx=(candidate.x2-candidate.x)/l*(enterEnd?-1:1),dz=(candidate.z2-candidate.z)/l*(enterEnd?-1:1),score=mx*dx+mz*dz-gap*.05;
 return score>-.6?{track:candidate,enterEnd,score,length:l}:null;
}
const bestFirst=(a,b)=>b.score-a.score||a.track.id-b.track.id||Number(a.enterEnd)-Number(b.enterEnd);
export function makeRailNetwork(tracks){
 const byId=new Map(),buckets=new Map(),adjacent=new Map();
 const cell=(x,z)=>Math.floor(x/RAIL_GAP)+','+Math.floor(z/RAIL_GAP);
 for(const track of tracks){if(trackLength(track)<1)continue;byId.set(track.id,track);
  for(const end of [false,true]){const p=endpoint(track,end),key=cell(p.x,p.z);if(!buckets.has(key))buckets.set(key,[]);const bucket=buckets.get(key);if(bucket.length<64)bucket.push({track,end})}
 }
 for(const track of byId.values())for(const end of [false,true]){
  const p=endpoint(track,end),cx=Math.floor(p.x/RAIL_GAP),cz=Math.floor(p.z/RAIL_GAP),options=[];
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const c of buckets.get((cx+dx)+','+(cz+dz))||[]){
   const next=continuation(track,end,c.track,c.end);if(next)options.push(next);
  }
  options.sort(bestFirst);adjacent.set(railKey(track,end),options.slice(0,8));
 }
 return {byId,adjacent};
}
function railById(network,id){return Array.isArray(network)?network.find(t=>t.id===id):network.byId.get(id)}
function railChoice(s,network,track,end){
 let choices;
 if(Array.isArray(network)){choices=[];for(const t of network)for(const enterEnd of [false,true]){const c=continuation(track,end,t,enterEnd);if(c)choices.push(c)}choices.sort(bestFirst)}
 else choices=network.adjacent.get(railKey(track,end))||[];
 const remembered=s.connections?.get(railKey(track,end));
 return choices.find(c=>c.track.id===remembered?.id&&c.enterEnd===remembered?.end)||choices[0]||null;
}
function railPose(track,direction,distance){
 const t=distance/trackLength(track);
 return {x:track.x+(track.x2-track.x)*t,z:track.z+(track.z2-track.z)*t,yaw:Math.atan2((track.x-track.x2)*direction,(track.z-track.z2)*direction)};
}
export function makeCityTrain(track){
 const s=makeTrain(track);s.direction=1;s.distance=Math.min(30,trackLength(track));
 Object.assign(s,railPose(track,s.direction,s.distance));return s;
}
// Follow the straightest connection, remembering chosen links for reversal
// and coach placement. Old or demolished links are validated against graph.
export function stepTrainNetwork(s,network,keys,dt=1/60){
 let track=railById(network,s.trackId);if(!track){s.speed=0;return s}
 s.direction=s.direction||1;const desired=((+keys.up)-(+keys.down))*18;
 s.speed=lerp(s.speed,desired,2,dt);let length=trackLength(track),next=s.distance+s.speed*s.direction*dt;
 if(next<0||next>length){
  const end=next>length,best=railChoice(s,network,track,end);
  if(best){
   const overflow=Math.abs(next-(end?length:0)),previous=track;
   s.connections=s.connections||new Map();
   s.connections.set(railKey(previous,end),{id:best.track.id,end:best.enterEnd});
   s.connections.set(railKey(best.track,best.enterEnd),{id:previous.id,end});
   track=best.track;length=best.length;s.trackId=track.id;
   s.direction=(best.enterEnd?-1:1)*(s.speed>=0?1:-1);
   next=best.enterEnd?length-overflow:overflow;
  }else{s.speed=0;next=clamp(next,0,length)}
 }
 s.distance=clamp(next,0,length);Object.assign(s,railPose(track,s.direction,s.distance));return s;
}
// Walk backward along the occupied graph to place each carriage separately.
// Return null if the constructed track is too short, rather than placing a
// coach on a road or grass. At most 12 short segments for one coach.
export function sampleTrainBehind(s,network,offset){
 if(!Number.isFinite(offset)||offset<0)return null;
 let track=railById(network,s.trackId),distance=s.distance,direction=s.direction||1,remaining=offset;
 for(let n=0;n<12&&track;n++){
  const length=trackLength(track),available=direction>0?distance:length-distance;
  if(remaining<=available+.00001)return railPose(track,direction,clamp(distance-remaining*direction,0,length));
  remaining-=available;
  const best=railChoice(s,network,track,direction<0);if(!best)return null;
  track=best.track;distance=best.enterEnd?best.length:0;direction=best.enterEnd?1:-1;
 }
 return null;
}
