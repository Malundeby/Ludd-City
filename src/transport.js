const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(v,to,k,dt)=>v+(to-v)*(1-Math.exp(-k*dt));
const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const FLIGHT_BUTTONS=['Strøm','Lys','Motor','Klar','Rull','Fly'];
export function makeAircraft({x=-650,z=0,y=120,yaw=0,jet=false}={}){
 return {x,z,y,yaw,pitch:0,roll:0,speed:0,jet,started:0,autopilot:false,crashed:false,ground:y<10};
}
export function aircraftSwitch(s,index){if(s.crashed||index!==s.started||s.started>=6)return false;s.started++;return true}
export function stepAircraft(s,keys,power,dt=1/60){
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
  if(s.y<4){s.y=4;if(s.speed>45||s.pitch<-.22){s.crashed=true;s.speed=0;s.roll=.3;s.pitch=-.1}else{s.ground=true;s.pitch=0;s.speed=0;s.started=0}}
 }
 return s;
}
export function makeBoat(z=0){return {x:920,z:clamp(z,-1850,1850),yaw:0,speed:0}}
export function stepBoat(s,keys,power,dt=1/60){
 s.speed=lerp(s.speed,clamp(power,0,100)*.20,1.7,dt);
 s.yaw+=((+keys.left)-(+keys.right))*dt*1.15;
 const x=s.x-Math.sin(s.yaw)*s.speed*dt,z=s.z-Math.cos(s.yaw)*s.speed*dt;
 if(x<690||x>1920||z< -1920||z>1920){s.speed=0;return s}
 s.x=x;s.z=z;return s;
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
