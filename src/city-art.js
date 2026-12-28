// Original, deterministic low-poly scenery. All pieces fit existing instanced
// geometry batches; the facade layer is hidden at high altitude/distance.
import {CATALOG,profile,roadLength,LEVEL,LANDING} from './city-state.js';
import {groundBlocked,pointOnLine,roadMarkClear} from './ground-motion.js';

export function localPiece(o) {
 const {x,z,angle=0}=o,a=Math.cos(angle),b=Math.sin(angle);
 return (list,lx,y,lz,w,h,d,color,rot=angle)=>list.push({x:x+lx*a+lz*b,y,z:z-lx*b+lz*a,w,h,d,color,angle:rot});
}
export function roadJoins(city,index) {
 const result=new Map();
 for(const o of city.objects) {
  if(o.kind!=='road')continue;
  for(const [x,z] of [[o.x,o.z],[o.x2,o.z2]]) {
   const key=Math.round(x*10)+','+Math.round(z*10);
   if(result.has(key)||groundBlocked(index,x,z,5))continue;
   const cell=index.cells.get(Math.floor(x/index.cellSize)+','+Math.floor(z/index.cellSize))||[];
   if(cell.length>128)continue;
   if(cell.some(other=>other!==o&&other.kind==='road'&&pointOnLine(other,x,z))) {
    result.set(key,{x,y:1.147+profile(o,Math.hypot(x-o.x,z-o.z)),z,w:10,h:1,d:10,color:'#58656a'});
   }
  }
 }
 return [...result.values()];
}
export function residentialArt(o,boxes,roofs,trees,marks,facades) {
 const c=CATALOG[o.kind],piece=localPiece(o),angle=o.angle||0,id=o.id||0;
 const low=o.kind==='house'||o.kind==='row',row=o.kind==='row';
 const colors=['#d4b595','#e5d5b3','#b7725f','#d4ddd1','#c4d4dc','#e2cbb5'];
 const roofColors=['#904e40','#5e7178','#695f59'];
 const wall=colors[id%colors.length],trim='#f0e6d3';
 const w=c.width*(low?.84:.94),d=c.depth*(low?.78:.94);
 const height=o.kind==='tower'?112:o.kind==='apartment'?28:row?9:8;
 // A small garden fits the reserved footprint; larger buildings have a plinth.
 piece(marks,0,1.024,0,c.width-.15,1,c.depth-.15,low?'#9fb781':'#b8b9ab');
 if(low)marks[marks.length-1].surface='yard';
 piece(boxes,0,1+height/2,0,w,height,d,wall);
 if(low)boxes[boxes.length-1].surface='siding';
 if(low){
  piece(roofs,0,1+height,0,w+1,4.7,d+1,roofColors[id%3]);
  piece(boxes,-w*.22,1+height+2.2,-d*.12,1,3.6,1,'#876451');
  piece(boxes,-w*.22,1+height+4,-d*.12,1.25,.28,1.25,'#685752');
  // Existing footprint remains the conservative collision boundary.
  const front=(d+c.depth)/4;
  piece(marks,0,1.035,front,row?w*.84:2.3,1,(c.depth-d)/2,'#d6c5a7');
  for(const sx of [-1,1])piece(trees,sx*(c.width/2-1.35),1.9,c.depth/2-1.35,.85,1.8,.85,'#608659');
 }else{
  piece(boxes,0,1.4,0,c.width, .8,c.depth,'#a4a99e');
  piece(boxes,0,1+height+.35,0,w+.7,.7,d+.7,'#778887');
  piece(boxes,0,1+height+1.4,0,w*.38,1.8,d*.38,'#b5b8ac');
 }
 const floors=o.kind==='tower'?14:o.kind==='apartment'?5:1;
 const cols=row?6:o.kind==='house'?3:4,sideCols=low?2:3;
 const frame=(lx,y,lz,width,tall,rot,nx,nz)=>{
  piece(facades,lx,y,lz,width+.25,tall+.25,1,trim,rot);
  piece(facades,lx+nx*.028,y,lz+nz*.028,width,tall,1,'#42677b',rot);
 };
 for(let f=0;f<floors;f++){
  const y=1+(f+(low?.65:.55))*height/floors;
  for(const side of [-1,1]){
   for(let col=0;col<cols;col++)frame(-w/2+(col+.5)*w/cols,y,side*(d/2+.04),Math.min(2.8,w/cols*.55),Math.min(2.5,height/floors*.39),angle+(side<0?Math.PI:0),0,side);
   for(let col=0;col<sideCols;col++)frame(side*(w/2+.04),y,-d/2+(col+.5)*d/sideCols,Math.min(2.5,d/sideCols*.55),Math.min(2.5,height/floors*.39),angle+side*Math.PI/2,side,0);
  }
 }
 const doors=row?[-w/3,0,w/3]:[0];
 for(const lx of doors){
  piece(facades,lx,2.65,d/2+.08,2.25,3.25,1,trim);
  piece(facades,lx,2.62,d/2+.11,1.85,2.95,1,['#765746','#42665c','#7a5149'][id%3]);
  piece(boxes,lx,1.12,d/2+.35,2.55,.24,.65,'#b8b4a5');
 }
}
export function airportArt(o,boxes,marks,facades){
 const piece=localPiece(o),angle=o.angle||0;
 // Retain the original playable runway and access coordinates.
 piece(boxes,-34,1.085,202.5,10,.12,37,'#58656a');
 boxes[boxes.length-1].surface='asphalt';
 piece(boxes,-34,1.12,186,27,.16,8,'#8a9699');
 piece(boxes,0,1.2,0,38,.35,400,'#626c70');
 boxes[boxes.length-1].surface='asphalt';
 for(let j=-180;j<=180;j+=20)piece(marks,0,1.4,j,.6,1,9,'#f2ebcd');
 for(const end of [-1,1]){
  for(let x=-12;x<=12;x+=4)piece(marks,x,1.401,end*189,1.65,1,10,'#f3edda');
  for(const x of [-17,17])piece(marks,x,1.401,end*96,.32,1,184,'#dbd9c8');
 }
 // Apron, taxi connector, terminal and control tower: scenery, not new
 // airport collision or taxi mechanics.
 piece(boxes,-34,1.09,103,27,.14,62,'#969b96');
 piece(boxes,-19,1.14,104,14,.16,14,'#7d8583');
 for(let j=77;j<132;j+=9)piece(marks,-34,1.17,j,8,1,.22,'#e8dfbb');
 piece(boxes,-34,5,160,24,8,48,'#e8e0cb');
 piece(boxes,-34,10,160,26,2,50,'#597e87');
 piece(facades,-34,5.0,184.05,19,3.6,1,'#476f80',angle);
 piece(facades,-34,5,135.95,19,3.6,1,'#476f80',angle+Math.PI);
 for(const x of [-46.05,-21.95])piece(facades,x,5,160,39,3.4,1,'#476f80',angle+(x< -34?-Math.PI/2:Math.PI/2));
 for(const x of [-40,-34,-28])piece(facades,x,2.7,184.09,2.4,3.2,1,'#d9e5df');
 piece(boxes,34,7,-155,8,12,8,'#d6d4c6');
 piece(boxes,34,14,-155,12,3,12,'#50727e');
 piece(boxes,34,16,-155,13,1,13,'#d5d8ce');
}

// Flat landings, continuous sloped deck and a solid triangular retaining wall.
export function rampArt(o,boxes,marks,wedges,index){
 const length=roadLength(o),angle=Math.atan2(o.x2-o.x,o.z2-o.z);
 const at=d=>({x:o.x+Math.sin(angle)*d,z:o.z+Math.cos(angle)*d,angle});
 const slope=(o.h1-o.h0)/(length-2*LANDING);
 const spans=slope?[[0,LANDING,0],[LANDING,length-LANDING,slope],[length-LANDING,length,0]]:[[0,length,0]];
 for(const [a,b,grade] of spans){
  const mid=(a+b)/2,y=profile(o,mid),center=at(mid);
  boxes.push({...center,y:1.085+y,w:10,h:.12,d:(b-a)*Math.hypot(1,grade),pitch:-Math.atan(grade),surface:'asphalt',color:'#58656a'});
  if(grade)wedges.push({...center,y:1.04+y,w:9.94,h:LEVEL,d:b-a,angle:angle+(grade<0?Math.PI:0),color:'#999487'});
  else if(y)boxes.push({...center,y:1.04+y/2,w:9.94,h:y,d:b-a,color:'#999487'});
 }
 for(let d=10;d<length-9;d+=Math.max(12,length/85)){
  const p=at(d);
  if(roadMarkClear(index,o,p.x,p.z))marks.push({...p,y:1.16+profile(o,d),w:.25,h:1,d:5,pitch:-Math.atan(slope),color:'#e6e3cc'});
 }
}
