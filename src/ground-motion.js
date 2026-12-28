import {raised,roadSample,CATALOG,LAND,roadLength,isLine} from './city-state.js';
const BLOCKERS=new Set(['house','apartment','row','tower','lake']);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function groundRadius(mode){return mode==='drive'?2.85:.55}
function candidates(index,x,z,r=0){
 if(!index)return [];
 const out=new Set(),s=index.cellSize;
 for(let i=Math.floor((x-r)/s);i<=Math.floor((x+r)/s);i++)for(let j=Math.floor((z-r)/s);j<=Math.floor((z+r)/s);j++){
  for(const o of index.cells.get(i+','+j)||[])out.add(o);
 }
 return out;
}
export function roadHeight(index,x,z){
 if(!index?.hasRamps)return 0;
 const cell=index.cells.get(Math.floor(x/index.cellSize)+','+Math.floor(z/index.cellSize))||[];
 for(const o of cell)if(raised(o)){
  const s=roadSample(o,x,z);
  if(s.along>=-1e-6&&s.along<=s.length+1e-6&&Math.abs(s.side)<=5)return s.height;
 }
 return 0;
}
export function roadPitch(index,actor){
 const dx=Math.sin(actor.heading),dz=Math.cos(actor.heading);
 const change=roadHeight(index,actor.x-dx,actor.z-dz)-roadHeight(index,actor.x+dx,actor.z+dz);
 return Math.abs(change)>.251?0:Math.atan2(change,2);
}
// The sides are retaining walls, not teleporters. The fixed step is at most
// 0.4 m of travel at 24 m/s. Allow the designed 1:8 grade plus tolerance.
function canMove(index,actor,x,z,r){
 if(groundBlocked(index,x,z,r))return false;
 if(!index?.hasRamps)return true;
 const y=roadHeight(index,x,z);
 if(Math.abs(y-roadHeight(index,actor.x,actor.z))>.015+Math.hypot(x-actor.x,z-actor.z)*.13)return false;
 // Keep the front of the vehicle outside walls before its centre hits.
 // Probe only in the direction of motion so reversing is always possible.
 const distance=Math.hypot(x-actor.x,z-actor.z);
 if(distance<1e-8)return true;
 const probe=roadHeight(index,x+(x-actor.x)*r/distance,z+(z-actor.z)*r/distance);
 return Math.abs(probe-y)<=.015+r*.13;
}
function circleHits(o,x,z,r){
 const a=o.angle||0,c=Math.cos(a),s=Math.sin(a),dx=x-o.x,dz=z-o.z,lx=dx*c-dz*s,lz=dx*s+dz*c;
 const ox=Math.max(0,Math.abs(lx)-CATALOG[o.kind].width/2),oz=Math.max(0,Math.abs(lz)-CATALOG[o.kind].depth/2);
 return ox*ox+oz*oz<r*r;
}
export function groundBlocked(index,x,z,r){
 if(x<LAND.minX+r||x>LAND.maxX-r||z<LAND.minZ+r||z>LAND.maxZ-r)return true;
 for(const o of candidates(index,x,z,r))if(BLOCKERS.has(o.kind)&&circleHits(o,x,z,r))return true;
 return false;
}
export function pointOnLine(o,x,z){
 if(!isLine(o.kind))return false;
 const dx=o.x2-o.x,dz=o.z2-o.z,l=roadLength(o);if(!l)return false;
 const along=((x-o.x)*dx+(z-o.z)*dz)/l,side=((x-o.x)*dz-(z-o.z)*dx)/l;
 return along>=0&&along<=l&&Math.abs(side)<=CATALOG[o.kind].width/2;
}
export function onRoad(index,x,z){for(const o of candidates(index,x,z))if(o.kind==='road'&&pointOnLine(o,x,z))return true;return false}
export function roadMarkClear(index,road,x,z,halfLength=2.5){
 const length=roadLength(road),ux=(road.x2-road.x)/length,uz=(road.z2-road.z)/length;
 for(const t of [-halfLength,0,halfLength]){
  const px=x+ux*t,pz=z+uz*t;
  const cell=index.cells.get(Math.floor(px/index.cellSize)+','+Math.floor(pz/index.cellSize))||[];
  // Suppress decoration in an unusually crowded cell rather than risking
  // unbounded road-marking work on older tablets.
  if(cell.length>128)return false;
  for(const o of cell)if(o.id!==road.id&&isLine(o.kind)&&pointOnLine(o,px,pz))return false;
 }
 return true;
}
export function safeGroundSpawn(index,x,z,mode){
 if(!Number.isFinite(x)||!Number.isFinite(z))return null;
 const r=groundRadius(mode),px=clamp(x,LAND.minX+r,LAND.maxX-r),pz=clamp(z,LAND.minZ+r,LAND.maxZ-r);
 if(!groundBlocked(index,px,pz,r))return {x:px,z:pz};
 for(const d of [3,6,12,24,36,64,96,128,200])for(let i=0;i<16;i++){
  const a=i*Math.PI/8,nx=clamp(px+Math.cos(a)*d,LAND.minX+r,LAND.maxX-r),nz=clamp(pz+Math.sin(a)*d,LAND.minZ+r,LAND.maxZ-r);
  if(!groundBlocked(index,nx,nz,r))return {x:nx,z:nz};
 }
 return null;
}
// Local fixed-step arcade movement. The full car hull, not merely its center,
// stays outside building/lake footprints; steering remains possible at rest.
export function stepGround(actor,keys,mode,dt,index){
 if(!Number.isFinite(dt)||dt<=0)return actor;dt=Math.min(.1,dt);
 const drive=mode==='drive',r=groundRadius(mode);
 if(groundBlocked(index,actor.x,actor.z,r)){
  const safe=safeGroundSpawn(index,actor.x,actor.z,mode);if(safe){actor.x=safe.x;actor.z=safe.z}actor.speed=0;return actor;
 }
 const f=Number(!!keys.up)-Number(!!keys.down),steer=Number(!!keys.left)-Number(!!keys.right);
 actor.heading=Math.atan2(Math.sin(actor.heading+steer*dt*(drive?1.3:2.1)),Math.cos(actor.heading+steer*dt*(drive?1.3:2.1)));
 // A short forward probe prevents the motor from repeatedly creeping
 // into a wall when the accelerator is held. Reverse/turn remain possible.
 if(drive&&f&&!canMove(index,actor,actor.x-Math.sin(actor.heading)*f*.20,actor.z-Math.cos(actor.heading)*f*.20,r)){actor.speed=0;return actor}
 const max=drive?(onRoad(index,actor.x,actor.z)?24:16):5,desired=f*(drive&&f<0?8:max);
 actor.speed+=(desired-actor.speed)*Math.min(1,dt*(drive?2:10));
 const nx=actor.x-Math.sin(actor.heading)*actor.speed*dt,nz=actor.z-Math.cos(actor.heading)*actor.speed*dt;
 if(canMove(index,actor,nx,nz,r)){actor.x=nx;actor.z=nz}
 else if(!drive){
  // Walking can slide along a wall without feeling stuck on its corners.
  if(canMove(index,actor,nx,actor.z,r))actor.x=nx;
  if(canMove(index,actor,actor.x,nz,r))actor.z=nz;
  actor.speed*=.3;
 }else actor.speed=0;
 return actor;
}
