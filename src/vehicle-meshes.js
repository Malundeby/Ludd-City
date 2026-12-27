import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const mesh=(group,geometry,color,x,y,z,w=1,h=1,d=1)=>{
 const m=new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({color}));m.position.set(x,y,z);m.scale.set(w,h,d);group.add(m);return m;
};
function compact(group){
 const batches=new Map();
 for(const child of [...group.children]){child.updateMatrix();const key=child.material.color.getHex();const geo=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone();geo.applyMatrix4(child.matrix);if(!batches.has(key))batches.set(key,[]);batches.get(key).push(geo);group.remove(child);child.material.dispose()}
 for(const [color,parts] of batches){const geometry=mergeGeometries(parts);parts.forEach(p=>p.dispose());geometry.computeBoundingSphere();group.add(new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({color})))}
 return group;
}
const box=new THREE.BoxGeometry(1,1,1),sphere=new THREE.SphereGeometry(1,16,10),cyl=new THREE.CylinderGeometry(1,1,1,12);
function wing(points,thickness){const shape=new THREE.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,z):shape.moveTo(x,z));shape.closePath();const g=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false});g.rotateX(Math.PI/2);return g}
export function aircraftModel(jet=false,variant='normal'){
 const damaged=variant==='damaged',rescue=variant==='rescue';
 const g=new THREE.Group(),white=jet?'#809399':'#edf1ee',blue=rescue?'#d97832':jet?'#42545c':'#326b85';
 const length=jet?11:16;mesh(g,sphere,white,0,0,damaged?length*.18:0,jet?1.6:2.4,jet?1.4:2.5,damaged?length*.82:length);
 mesh(g,wing([[-1,-4],[-(jet?9:19),5],[-(jet?9:19),7],[-1,4],[1,4],[jet?9:19,7],[jet?9:19,5],[1,-4]],.35),white,0,-.4,0);
 mesh(g,wing([[-1,7],[-6,11],[-6,13],[0,11],[6,13],[6,11],[1,7]],.3),blue,0,0,0);
 const fin=mesh(g,box,blue,0,2.2,length*.72,.55,4.5,4.3);fin.rotation.x=.3;
 if(!damaged)mesh(g,sphere,'#355263',0,1,-length*.70,jet?1.1:1.6,.68,jet?2.6:1.1);
 else{
  mesh(g,sphere,'#4e5553',0,0,-length*.64,jet?.8:1.35,jet?.82:1.48,.5);
  const panel=mesh(g,box,'#b9b8a9',jet?.5:.8,.05,-length*.62,jet?.7:1.2,jet?.8:1.4,.22);panel.rotation.y=.7;
 }
 if(rescue)for(const x of [-2.17,2.17])mesh(g,box,blue,x,-.35,0,.09,.37,17);
 const engineGeo=cyl.clone();engineGeo.rotateX(Math.PI/2);
 for(const x of jet?[-1.3,1.3]:[-8,8]){const z=jet?8.5:2;mesh(g,engineGeo,blue,x,-1.8,z,1.2,1.2,4);mesh(g,engineGeo,'#293238',x,-1.8,z-2.06,.83,.83,.14)}
 if(!jet)for(const x of [-2.17,2.17])for(let i=0;i<8;i++)mesh(g,box,'#446f85',x,.4,-7+i*1.9,.07,.55,.8);
 return compact(g);
}
// Generic original vehicles, with simple lofted silhouettes instead of
// brand-specific geometry. The rings create a rounded eight-sided body.
function carLoft(rings){
 const positions=[],indices=[],uv=[];
 for(const [z,w,b,t] of rings){
  const bevel=Math.min(.13,(t-b)*.24);
  for(const [x,y] of [[-w,b+bevel],[-w*.82,b],[w*.82,b],[w,b+bevel],[w,t-bevel],[w*.75,t],[-w*.75,t],[-w,t-bevel]])positions.push(x,y,z);
 }
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<8;j++){
  const a=i*8+j,b=i*8+(j+1)%8,c=(i+1)*8+(j+1)%8,d=(i+1)*8+j;
  indices.push(a,b,c,a,c,d);
 }
 for(let j=1;j<7;j++){indices.push(0,j+1,j);const a=(rings.length-1)*8;indices.push(a,a+j,a+j+1)}
 for(let i=0;i<rings.length;i++)for(let j=0;j<8;j++)uv.push(j/8,i/(rings.length-1));
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
}
export const CAR_TYPES=Object.freeze(['city','suv','van']);
export function carModel(kind='city'){
 const spec={
  city:{length:4.4,width:.92,base:.84,roof:1.48,front:-.85,rear:1.35,wheel:.4,color:'#bd5044'},
  suv:{length:4.65,width:1.01,base:1.02,roof:1.78,front:-1.03,rear:1.92,wheel:.47,color:'#54807d'},
  van:{length:4.95,width:1.04,base:1.12,roof:2.18,front:-1.27,rear:2.12,wheel:.43,color:'#e2e2d3'}
 }[kind]||{length:4.4,width:.92,base:.84,roof:1.48,front:-.85,rear:1.35,wheel:.4,color:'#bd5044'};
 const g=new THREE.Group(),{length:l,width:w,base:b,roof:r,front:f,rear:a,wheel,color}=spec;
 const bodyGeo=carLoft([[-l/2,w*.78,.32,b*.84],[-l*.37,w,.28,b],[-l*.13,w,.28,b+.04],[l*.24,w,.28,b+.05],[l*.42,w*.93,.32,b], [l/2,w*.78,.38,b*.88]]);
 mesh(g,bodyGeo,color,0,0,0);
 const glass=carLoft([[f,w*.8,b,.08+b],[f+.37,w*.79,b,r],[a-.35,w*.79,b,r],[a,w*.77,b,b+.07]]);
 mesh(g,glass,'#385664',0,0,0);
 mesh(g,box,color,0,r+.012,(f+a)/2,w*1.36,.11,Math.max(.3,a-f-.7));
 for(const side of [-1,1]){
  const pillar=mesh(g,box,color,side*w*.79,(b+r)*.5,kind==='city'?.35:.48,.075,r-b,.105);pillar.rotation.x=-.12;
  mesh(g,box,color,side*w*.97,b+.11,f+.33,.24,.16,.32);
  for(const z of [-l*.31,l*.31]){
   const tire=mesh(g,cyl,'#252c30',side*w*.95,wheel,z,wheel,.30,wheel);tire.rotation.z=Math.PI/2;
   const hub=mesh(g,cyl,'#aab3b2',side*(w+.14),wheel,z,wheel*.53,.055,wheel*.53);hub.rotation.z=Math.PI/2;
  }
  mesh(g,box,'#f8edc6',side*w*.49,b*.83,-l/2-.025,w*.55,.17,.055);
  mesh(g,box,'#a83732',side*w*.54,b*.87,l/2+.025,w*.42,.20,.05);
 }
 mesh(g,box,'#252c30',0,.46,-l/2-.06,w*1.25,.18,.10);
 g.userData.kind=kind;return compact(g);
}
export function carCabinModel(){
 const g=new THREE.Group();
 mesh(g,box,'#35434a',0,1.02,-.80,1.73,.32,.56);
 mesh(g,box,'#aab7b8',0,1.20,-.86,1.55,.07,.34);
 mesh(g,box,'#26333a',-.36,1.20,-.54,.53,.16,.16);
 const wheel=new THREE.TorusGeometry(.205,.036,7,14);
 const steering=mesh(g,wheel,'#28353a',-.37,1.24,-.35);steering.rotation.x=-.26;
 mesh(g,box,'#52646b',-.37,1.24,-.35,.12,.12,.06);
 mesh(g,box,'#4f6267',.27,1.12,-.51,.32,.14,.12);
 mesh(g,box,'#35434a',0,.80,.18,.16,.24,.48);
 return compact(g);
}
export function boatModel(){
 const g=new THREE.Group();const hull=mesh(g,sphere,'#e9e8dc',0,.1,0,2.8,1.3,7);mesh(g,box,'#286b82',0,.08,0,4.6,.7,10.6);
 mesh(g,box,'#ede3cb',0,1,1,3.8,1.5,4.2);mesh(g,box,'#365366',0,1.9,0,3.1,.65,2.5);
 mesh(g,box,'#eceeea',0,2.35,.2,3.7,.2,3.4);mesh(g,box,'#ca644a',0,2.7,1.5,.5,.7,.5);return compact(g);
}
// Individual low-poly vehicles with shared geometry when cloned. Three
// material batches per carriage keep the articulated train cheap to draw.
export function trainCarModel(engine=false){
 const g=new THREE.Group(),body=engine?'#416b7d':'#e5e9df',trim='#355b6c',dark='#29363c';
 mesh(g,box,body,0,2.15,0,3.05,3.15,10.6);
 mesh(g,box,body,0,3.82,0,2.8,.35,10.1);
 mesh(g,box,trim,0,1.13,0,3.12,.34,10.8);
 mesh(g,box,trim,0,2.9,-5.32,2.6,.85,.12);
 if(engine){
  mesh(g,box,body,0,1.5,-5.6,2.7,1.7,1.15);
  mesh(g,box,trim,0,2.85,-6.2,2.2,.76,.12);
  for(const x of [-.9,.9])mesh(g,box,body,x,1.5,-6.21,.36,.36,.11);
 }else for(const side of [-1,1])for(let j=0;j<4;j++)mesh(g,box,trim,side*1.53,2.85,-3.7+j*2.45,.08,.82,1.55);
 for(const side of [-1,1])for(const off of [-3.6,3.6]){const w=mesh(g,cyl,dark,side*1.29,.52,off,.54,.28,.54);w.rotation.z=Math.PI/2}
 mesh(g,box,dark,0,.8,5.7,.62,.35,1.5);return compact(g);
}
export function trainModel(){
 const g=new THREE.Group();
 for(let i=0;i<3;i++){const z=i*12;mesh(g,box,i?'#e4e7df':'#426d84',0,2.2,z,3.1,3.3,11);mesh(g,box,'#52646b',0,3.95,z,3.2,.3,10.8);mesh(g,box,'#385d72',0,2.8,z-5.55,2.65,.8,.1);
 for(const side of [-1,1])for(let j=0;j<4;j++)mesh(g,box,'#436b80',side*1.56,2.9,z-3.7+j*2.5,.08,.8,1.6);
 for(const side of [-1,1])for(const off of [-3.6,3.6]){const w=mesh(g,cyl,'#283236',side*1.3,.5,z+off,.55,.3,.55);w.rotation.z=Math.PI/2}
 }return compact(g);
}

export function cabinModel(){
 const g=new THREE.Group(),wall='#e7e8df',trim='#b7c8c7',seat='#4a7385',back='#3c637a';
 mesh(g,box,'#7c898b',0,-1.55,0,4.4,.18,24);
 mesh(g,box,wall,0,1.9,0,4.5,.2,24);
 for(const side of [-1,1]){
  // Window openings are actual gaps in the wall, not opaque blue blocks.
  const x=side*2.15;
  mesh(g,box,wall,x,-.73,0,.15,1.74,24);
  mesh(g,box,wall,x,1.39,0,.15,1.04,24);
  mesh(g,box,trim,side*1.70,1.43,-2,.80,.45,17.0);
  let prev=-12;
  for(let i=0;i<7;i++){
   const z=-8+i*2.1,start=z-.49,end=z+.49;
   mesh(g,box,wall,x,.50,(prev+start)/2,.15,.84,start-prev);
   mesh(g,box,trim,x,.10,z,.18,.12,.98);mesh(g,box,trim,x,.90,z,.18,.12,.98);prev=end;
   mesh(g,box,seat,side*1.38,-.7,z,1.2,.35,.72);
   mesh(g,box,back,side*1.38,-.1,z+.36,1.2,1.2,.22);
   mesh(g,box,'#dce3de',side*1.38,.47,z+.36,.80,.25,.24);
   for(const edge of [-.54,.54])mesh(g,box,back,side*1.38+edge,-.35,z,.12,.12,.72);
  }
  mesh(g,box,wall,x,.50,(prev+12)/2,.15,.84,12-prev);
 }
 mesh(g,box,wall,0,.1,-11.9,4.4,3.3,.2);
 mesh(g,box,wall,0,.1,11.9,4.4,3.3,.2);
 // Rear lavatory on starboard side, with real room partition and fixtures.
 mesh(g,box,wall,-1.4,.05,8.2,1.6,3.1,.2);
 mesh(g,box,wall,.50,.05,10.05,.14,3.1,3.5);
 mesh(g,box,wall,.65,.05,8.2,.22,3.1,.19);
 mesh(g,box,wall,2.03,.05,8.2,.22,3.1,.19);
 mesh(g,box,'#edf0e6',1.36,-1.10,10.92,.65,.7,.85);
 mesh(g,sphere,'#edf0e6',1.36,-.65,10.68,.40,.14,.50);
 mesh(g,box,'#dce3de',1.36,-.34,11.22,.61,.37,.24);
 mesh(g,box,'#dce3de',1.98,-.60,8.93,.44,.18,.70);
 mesh(g,box,'#637e87',2.04,.31,8.93,.04,.70,.61);
 mesh(g,box,'#d7e7e8',0,1.72,-2,.42,.07,17);
 compact(g);
 const door=mesh(g,box,'#8fa3a4',1.34,.05,8.20,1.2,3.03,.12);door.name='lavatory-door';
 const belt=mesh(g,box,'#54636b',0,1.39,7.95,.56,.19,.09);belt.name='cabin-belt-indicator';
 door.geometry.computeBoundingSphere();belt.geometry.computeBoundingSphere();g.userData.cabinSignature='';return g;
}
export function setCabinVisuals(cabin,{doorOpen=false,light=false,belt=false}={}){
 const signature=[doorOpen,light,belt].join(',');if(cabin.userData.cabinSignature===signature)return;
 cabin.userData.cabinSignature=signature;
 for(const child of cabin.children){if(child.material?.emissive){child.material.emissive.set('#d2d9d0');child.material.emissiveIntensity=light?.23:.06}}
 cabin.getObjectByName('lavatory-door').position.x=doorOpen?2.47:1.34;
 cabin.getObjectByName('cabin-belt-indicator').material.color.set(belt?'#f4bd59':'#54636b');
}

export function ferryModel(){
 const g=new THREE.Group();
 mesh(g,sphere,'#b8c9cc',0,-.35,0,5.2,1.3,15);
 mesh(g,box,'#e7e5dd',0,.3,0,9.2,1.8,25);
 mesh(g,box,'#787e80',0,1.29,0,7.5,.2,22);
 for(const side of [-1,1]){
  mesh(g,box,'#d9ded8',side*4.2,1.8,0,.35,1.2,23);
  mesh(g,box,'#2f657c',side*4.45,.2,0,.18,.45,24);
 }
 mesh(g,box,'#ecece2',0,3,4,6.2,2.4,9);
 mesh(g,box,'#405b6b',0,3.5,-.55,5.4,.9,.12);
 mesh(g,box,'#405b6b',0,3.5,8.55,5.4,.9,.12);
 mesh(g,box,'#d6deda',0,4.3,4,6.8,.3,9.5);
 for(const x of [-1.7,1.7])mesh(g,box,'#b86449',x,5.2,6,.7,1.6,.8);
 return compact(g);
}
