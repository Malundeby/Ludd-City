import {CATALOG,LAND} from './city-state.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(v,to,k,dt)=>v+(to-v)*(1-Math.exp(-k*dt));
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const FLIGHT_BUTTONS=['Strøm','Lys','Motor','Klar','Rull','Fly'];
export function makeAircraft({x=-650,z=0,y=120,yaw=0,jet=false}={}){
 return {x,z,y,yaw,pitch:0,roll:0,speed:0,jet,started:0,autopilot:false,crashed:false,ground:y<10};
}
export function aircraftSwitch(s,index){if(s.crashed||index!==s.started||s.started>=6)return false;s.started++;return true}
export function stepAircraft(s,keys,power,dt=1/60,runways=null){
 if(s.crashed||s.started<6)return s;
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
// Follow connected rail endpoints. Reversing preserves the train's orientation.
// At a junction choose the straightest connected continuation.
export function stepTrainNetwork(s,tracks,keys,dt=1/60){
 let track=tracks.find(t=>t.id===s.trackId);if(!track)return s;
 s.direction=s.direction||1;const desired=((+keys.up)-(+keys.down))*18;
 s.speed=lerp(s.speed,desired,2,dt);
 let length=trackLength(track),next=s.distance+s.speed*s.direction*dt;
 if(next<0||next>length){
  const end=next>length,ex=end?track.x2:track.x,ez=end?track.z2:track.z;
  const mx=(track.x2-track.x)/length*(end?1:-1),mz=(track.z2-track.z)/length*(end?1:-1);
  let best=null;
  for(const t of tracks){if(t.id===track.id)continue;const l=trackLength(t);if(l<1)continue;
   for(const start of [true,false]){
    const x=start?t.x:t.x2,z=start?t.z:t.z2,gap=Math.hypot(x-ex,z-ez);if(gap>5)continue;
    const dx=(t.x2-t.x)/l*(start?1:-1),dz=(t.z2-t.z)/l*(start?1:-1),score=mx*dx+mz*dz-gap*.05;
    if(score>-.6&&(!best||score>best.score))best={t,start,score,l};
   }
  }
  if(best){const overflow=Math.abs(next-(end?length:0));track=best.t;length=best.l;s.trackId=track.id;s.direction=(best.start?1:-1)*(s.speed>=0?1:-1);next=best.start?overflow:length-overflow}
  else{s.speed=0;next=clamp(next,0,length)}
 }
 s.distance=clamp(next,0,length);const t=s.distance/length;s.x=track.x+(track.x2-track.x)*t;s.z=track.z+(track.z2-track.z)*t;
 s.yaw=Math.atan2((track.x-track.x2)*s.direction,(track.z-track.z2)*s.direction);return s;
}
