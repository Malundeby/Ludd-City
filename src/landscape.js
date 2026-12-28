import * as THREE from 'three';
import {LAND} from './city-state.js';

// Only extend outwards from the original building limits. The east shore
// ends inside the eight-metre buffer used by canNavigateWater.
export function coastWidth(t,east){
 const wave=.5+.24*Math.sin(t*.012)+.15*Math.sin(t*.043)+.10*Math.cos(t*.077);
 return east?3+5*wave:15+54*wave;
}
export function coastGeometry(){
 const xyz=[],uv=[],indices=[];
 const {minX:l,maxX:r,minZ:n,maxZ:s}=LAND;
 for(const [x,z,dx,dz,len] of [[l,n,1,0,r-l],[r,n,0,1,s-n],[r,s,-1,0,r-l],[l,s,0,-1,s-n]]){
  const steps=Math.ceil(len/15);
  for(let i=0;i<=steps;i++){
   const t=len*i/steps,width=coastWidth(t,dz===1),start=xyz.length/3;
   const corner=i===0?-1:i===steps?1:0;
   for(const [d,h] of [[0,.98],[width*.68,.04],[width,-1.15]]){
    const px=x+dx*t+dz*d+dx*corner*Math.min(3,d);
    const pz=z+dz*t-dx*d+dz*corner*Math.min(3,d);
    xyz.push(px,h,pz);uv.push(px/12,pz/12);
   }
   if(i)for(let j=start;j<start+2;j++)indices.push(j-3,j,j+1,j-3,j+1,j-2);
  }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geo.setIndex(indices);geo.computeVertexNormals();return geo;
}

// Fixed ridges beyond the playable perimeter, one draw call. Keep the
// eastern horizon open for the sea. No invisible hills under old saves.
export function ridges(){
 const xyz=[],colors=[],indices=[];
 const low=new THREE.Color('#617b61'),rock=new THREE.Color('#899395'),snow=new THREE.Color('#f7f6ec');
 for(const [dx,dz] of [[-1,0],[0,1],[0,-1]]){
  for(let i=0;i<=100;i++){
   const t=i*44-2200,base=xyz.length/3;
   for(let k=0;k<6;k++){
    const r=2010+k*117;
    const a=t*.006+dx*7+dz*3+k*.38;
    const y=k===0?-3:k*(66+24*Math.sin(a)+17*Math.cos(2.7*a)+9*Math.sin(6*a));
    xyz.push(dx*r-dz*t,y,dz*r+dx*t);
    const color=low.clone().lerp(rock,THREE.MathUtils.smoothstep(y,50,270)).lerp(snow,THREE.MathUtils.smoothstep(y,320,395));
    colors.push(color.r,color.g,color.b);
    const j=base+k;
    if(i&&k)indices.push(j-7,j-1,j,j-7,j,j-6);
   }
  }
 }
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
 g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 g.setIndex(indices);g.computeVertexNormals();
 return new THREE.Mesh(g,new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide}));
}
