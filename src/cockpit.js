import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const COCKPIT_EXTRAS=Object.freeze(['Kabinlys','Belteskilt','Instrumentlys']);
export const COCKPIT_LOCATIONS=Object.freeze(Array.from({length:9},(_,i)=>Object.freeze(i<6?[(i-2.5)*.24,-.31,-1.38]:[(i-7)*.40,.63,-1.05])));
const startLabels=['1 Strøm','2 Lys','3 Motor','4 Klar','5 Rull','6 Fly'];
// Relative to the pilot's eyes. One mesh batch per color, one instanced
// button mesh, two optional label textures. No real aircraft checklist.
export function aircraftCockpit(){
 const root=new THREE.Group(),batches=new Map(),box=new THREE.BoxGeometry(1,1,1);
 const part=(color,x,y,z,w,h,d,rotation=0)=>{
  const g=box.toNonIndexed();g.scale(w,h,d);g.rotateZ(rotation);g.translate(x,y,z);
  if(!batches.has(color))batches.set(color,[]);batches.get(color).push(g);
 };
 part('#303e43',0,-.51,-1.52,2.45,.65,.33);
 part('#58676c',0,-.15,-1.53,2.48,.08,.40);
 part('#27343b',0,.81,-1.21,1.55,.38,.23);
 part('#65777c',0,.94,-1.65,2.5,.12,.62);
 for(const side of [-1,1]){
  part('#788b90',side*1.17,.18,-1.50,.12,1.5,.18,side*.12);
  part('#53666c',side*1.25,-.15,-.55,.17,.36,1.9);
  part('#2d3a40',side*.62,-.88,-.25,.48,.21,.42);
 }
 for(const [color,parts] of batches){const geo=mergeGeometries(parts);parts.forEach(p=>p.dispose());root.add(new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color})))}
 box.dispose();
 const buttonGeometry=new THREE.BoxGeometry(.21,.14,.09);
 const buttons=new THREE.InstancedMesh(buttonGeometry,new THREE.MeshBasicMaterial({color:0xffffff}),9);
 const matrix=new THREE.Matrix4();
 COCKPIT_LOCATIONS.forEach(([x,y,z],i)=>buttons.setMatrixAt(i,matrix.makeTranslation(x,y,z)));
 buttons.instanceMatrix.needsUpdate=true;buttons.computeBoundingSphere();root.add(buttons);
 const labelMeshes=[];
 if(typeof document!=='undefined'){
  for(const [labels,w,y,z] of [[startLabels,1.44,-.43,-1.346],[COCKPIT_EXTRAS,1.2,.50,-1.036]]){
   const c=document.createElement('canvas');c.width=512;c.height=64;const ctx=c.getContext('2d');
   if(!ctx)continue;
   ctx.fillStyle='#202c32';ctx.fillRect(0,0,c.width,c.height);
   ctx.fillStyle='#dbe8e8';ctx.font=labels.length===6?'bold 21px sans-serif':'bold 23px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
   labels.forEach((label,i)=>ctx.fillText(label,(i+.5)*c.width/labels.length,32,c.width/labels.length-3));
   const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
   const label=new THREE.Mesh(new THREE.PlaneGeometry(w,.105),new THREE.MeshBasicMaterial({map:tex}));label.position.set(0,y,z);root.add(label);labelMeshes.push(label);
  }
 }
 const cabinLamp=new THREE.Mesh(new THREE.BoxGeometry(.8,.075,.11),new THREE.MeshBasicMaterial({color:'#53615c'}));cabinLamp.position.set(0,.91,-.9);root.add(cabinLamp);
 const model={root,buttons,cabinLamp,labelMeshes,signature:''};setCockpitIndicators(model,0,[false,false,true]);return model;
}
export function setCockpitIndicators(model,started,extras){
 const signature=String(started)+extras.map(Boolean).join(',');if(signature===model.signature)return;
 model.signature=signature;
 for(let i=0;i<9;i++){const color=i<6?(i<started?'#68d59a':i===started?'#e9b459':'#77838a'):(extras[i-6]?'#68d59a':'#77838a');model.buttons.setColorAt(i,new THREE.Color(color))}
 model.buttons.instanceColor.needsUpdate=true;
 model.cabinLamp.material.color.set(extras[0]?'#fff0bc':'#53615c');
 for(const label of model.labelMeshes)label.material.color.set(extras[2]?'#ffffff':'#687778');
}
export function cockpitButtonAt(ray,model){
 const hit=ray.intersectObject(model.buttons,false)[0];return Number.isInteger(hit?.instanceId)?hit.instanceId:null;
}
