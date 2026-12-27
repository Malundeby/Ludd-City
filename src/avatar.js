import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {decodeStyle,validStyleCode} from './appearance.js';
const sphere=new THREE.SphereGeometry(1,12,8),box=new THREE.BoxGeometry(1,1,1);
function geo(base,x,y,z,w,h,d){const g=base.index?base.toNonIndexed():base.clone();g.scale(w,h,d);g.translate(x,y,z);return g}
function combine(parts){const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());g.computeBoundingSphere();return g}
const head=combine([geo(sphere,0,2.60,0,.43,.48,.43),...[-.55,.55].map(x=>geo(sphere,x,1.18,0,.15,.18,.15))]);
const shirt=combine([geo(box,0,1.75,0,.82,1.08,.50),...[-.55,.55].map(x=>geo(box,x,1.64,0,.24,.75,.35))]);
const hair=combine([geo(sphere,0,2.88,.064,.45,.25,.43)]);
const eyes=combine([-0.15,0.15].map(x=>geo(sphere,x,2.65,-.39,.055,.055,.035)));
const pants=combine([geo(box,0,-.49,0,.31,.97,.34)]);
const shoe=combine([geo(box,0,-.98,-.08,.34,.20,.48)]);
const cap=combine([geo(sphere,0,2.98,.02,.48,.21,.46),geo(box,0,2.91,-.36,.62,.065,.38)]);
const beanie=combine([geo(sphere,0,3,.02,.46,.22,.43),geo(sphere,0,3.23,.02,.09,.09,.09)]);
sphere.dispose();box.dispose();
export function createAvatar(code=0){
 const root=new THREE.Group(),materials={skin:new THREE.MeshLambertMaterial(),shirt:new THREE.MeshLambertMaterial(),hair:new THREE.MeshLambertMaterial(),pants:new THREE.MeshLambertMaterial(),dark:new THREE.MeshLambertMaterial({color:'#293944'}),hat:new THREE.MeshLambertMaterial({color:'#d8a451'})};
 const add=(g,m,parent=root)=>{const mesh=new THREE.Mesh(g,m);parent.add(mesh);return mesh};
 add(head,materials.skin);add(shirt,materials.shirt);add(hair,materials.hair);add(eyes,materials.dark);
 const capMesh=add(cap,materials.hat),beanieMesh=add(beanie,materials.hat),legs=[];
 for(const x of [-.23,.23]){const leg=new THREE.Group();leg.position.set(x,1.22,0);add(pants,materials.pants,leg);add(shoe,materials.dark,leg);root.add(leg);legs.push(leg)}
 const model={root,materials,legs,capMesh,beanieMesh,code:-1};
 applyAvatarStyle(model,code);return model;
}
export function applyAvatarStyle(model,code){
 if(!validStyleCode(code))code=0;if(model.code===code)return;
 const style=decodeStyle(code);model.code=code;
 for(const key of ['skin','shirt','hair','pants'])model.materials[key].color.set(style[key]);
 model.capMesh.visible=style.hat==='cap';model.beanieMesh.visible=style.hat==='beanie';
}
export function poseAvatar(model,phase,amplitude=0){for(let i=0;i<model.legs.length;i++)model.legs[i].rotation.x=Math.sin(phase+i*Math.PI)*amplitude}
export function disposeAvatar(model){for(const material of Object.values(model.materials))material.dispose()}
