export const STEP=1/60;
export function newFlight(){return {x:100,y:220,z:1050,yaw:0.28,pitch:0,roll:0,speed:72}}
const approach=(v,target,k,dt)=>v+(target-v)*(1-Math.exp(-k*dt));
export function advance(s,controls,dt=STEP){
 const speed=25+controls.power*1.05;
 s.speed=approach(s.speed,speed,1.1,dt);
 s.pitch=approach(s.pitch,(controls.up-controls.down)*0.32,3.4,dt);
 s.roll=approach(s.roll,(controls.left-controls.right)*0.50,3.2,dt);
 s.yaw+=(controls.left-controls.right)*dt*0.7;
 s.x-=Math.sin(s.yaw)*Math.cos(s.pitch)*s.speed*dt;
 s.z-=Math.cos(s.yaw)*Math.cos(s.pitch)*s.speed*dt;
 s.y=Math.max(30,Math.min(620,s.y+s.speed*Math.sin(s.pitch)*dt));
 // Wrap only outside the test island, no crash or penalty in this prototype.
 if(s.x>1900)s.x=-1900;if(s.x< -1900)s.x=1900;
 if(s.z>1900)s.z=-1900;if(s.z< -1900)s.z=1900;
 return s;
}
export function benchmarkControls(t){return {power:55,up:0,down:0,left:t%16>=9?1:0,right:0}}
export function summarize(frames){
 if(!frames.length)return null;
 const sorted=[...frames].sort((a,b)=>a-b);
 const q=p=>sorted[Math.min(sorted.length-1,Math.max(0,Math.ceil(sorted.length*p)-1))];
 return {frames:frames.length,averageFps:Math.round(1000/(frames.reduce((a,b)=>a+b,0)/frames.length)*10)/10,medianFrameMs:+q(.5).toFixed(1),p95FrameMs:+q(.95).toFixed(1),p99FrameMs:+q(.99).toFixed(1),over50ms:frames.filter(x=>x>50).length};
}

// The performance route is wall-clock indexed, so the same ground is sampled
// on a fast computer and on a slow device. Manual flight remains fixed-step.
export function benchmarkPose(seconds){
 const phase=Math.PI/2+seconds*(Math.PI*2/60),rate=Math.PI*2/60;
 const vx=-1350*rate*Math.sin(phase),vz=950*rate*Math.cos(phase);
 return {x:-440+1350*Math.cos(phase),y:220+24*Math.sin(phase*2),z:950*Math.sin(phase),yaw:Math.atan2(-vx,-vz),pitch:Math.atan2(48*rate*Math.cos(phase*2),Math.hypot(vx,vz)),roll:.22,speed:Math.hypot(vx,vz)};
}
export function adaptScale(current,stats){
 if(!stats)return current;
 // Hysteresis avoids oscillation near the 30 FPS target.
 if(stats.averageFps<29||stats.p95FrameMs>45)return Math.max(.42,Math.round((current-.10)*100)/100);
 if(stats.averageFps>52&&stats.p95FrameMs<24)return Math.min(1,Math.round((current+.04)*100)/100);
 return current;
}
