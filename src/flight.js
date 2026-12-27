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
 const q=p=>sorted[Math.min(sorted.length-1,Math.floor((sorted.length-1)*p))];
 return {frames:frames.length,averageFps:Math.round(1000/(frames.reduce((a,b)=>a+b,0)/frames.length)*10)/10,medianFrameMs:+q(.5).toFixed(1),p95FrameMs:+q(.95).toFixed(1),p99FrameMs:+q(.99).toFixed(1),over50ms:frames.filter(x=>x>50).length};
}
