import * as THREE from 'three';

const memoryKey='ludd-city-render-v1';
export function initialScale(storage,now=Date.now()){
 try{
  const {scale,time}=JSON.parse((storage||window.localStorage).getItem(memoryKey));
  if(Number.isFinite(scale)&&scale>=.42&&scale<=1&&Number.isFinite(time)&&
     now>=time&&now-time<7*86400000)return scale;
 }catch{}
 return .75;
}
export function rememberScale(scale){
 try{localStorage.setItem(memoryKey,JSON.stringify({scale,time:Date.now()}))}catch{}
}

// Reuse the existing yard quad. Bake the soft foundation shadow once.
function yardMap(){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=128;
 const ctx=canvas.getContext('2d');
 if(!ctx)return null;
 const pixels=ctx.createImageData(128,128);
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const r=Math.max(Math.abs(x-65)/53,Math.abs(y-62)/49);
  const light=255-93*THREE.MathUtils.smoothstep(1.18-r,0,.23);
  pixels.data.set([light,light,light,255],4*(128*y+x));
 }
 ctx.putImageData(pixels,0,0);
 const map=new THREE.CanvasTexture(canvas);
 map.colorSpace=THREE.SRGBColorSpace;
 return map;
}

// Project in metres before yaw. Neighbouring road pieces share world coordinates.
export function project(material,kind){
 material.customProgramCacheKey=()=>kind;
 material.onBeforeCompile=shader=>{
  const coords=kind==='asphalt'?'(instanceMatrix*vec4(position,1.)).xz / 5.0':
   kind==='tiles'?'vec2(p.z, -abs(p.x)+p.y) / vec2(4.5,5.0)':
   'vec2(abs(normal.x)>.5?p.z:p.x, abs(normal.y)>.5?p.z:p.y) / 5.0';
  shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   #if defined(USE_MAP) && defined(USE_INSTANCING)
    vec3 p=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
    vMapUv=${coords};
   #endif`);
 };
}

export function scenery(scene,renderer,camera,canvas){
 const materials={};
 for(const name of ['grass','sand','asphalt','tiles','siding','yard','shore']){
  materials[name]=new THREE.MeshLambertMaterial();
 }
 materials.yard.map=yardMap();
 for(const name of ['asphalt','tiles','siding'])project(materials[name],name);
 const dome=new THREE.Mesh(new THREE.SphereGeometry(1870,40,12,0,2*Math.PI,0,Math.PI/2),
  new THREE.MeshBasicMaterial({side:THREE.BackSide,depthWrite:false,fog:false}));
 dome.visible=false;
 dome.renderOrder=100;
 scene.add(dome);
 const files=import.meta.glob('./photo/*.jpg',{eager:true,import:'default'});
 const loader=new THREE.TextureLoader();
 const jobs=Object.entries(files).map(async ([path,url])=>{
  const key=path.split('/').pop().split('.')[0];
  const map=await loader.loadAsync(url);
  map.colorSpace=THREE.SRGBColorSpace;
  if(key!=='sky')map.wrapS=map.wrapT=THREE.RepeatWrapping;
  if(key==='grass')map.repeat.set(2550/14,3800/14);
  if(key==='sand'){
   const coast=map.clone();
   coast.repeat.set(1,1);
   materials.shore.map=coast;
   materials.shore.needsUpdate=true;
   map.repeat.set(7,7);
  }
  renderer.initTexture(map);
  const mat=key==='sky'?dome.material:materials[key];
  mat.map=map;
  mat.needsUpdate=true;
  if(key==='grass'||key==='sand')mat.color.set('#ffffff');
  if(key==='sand')materials.shore.color.set('#ffffff');
 });
 Promise.allSettled(jobs).then(results=>{
  canvas.dataset.photos=String(results.filter(r=>r.status==='fulfilled').length);
 });
 return {materials,update(weather){
  dome.visible=!!dome.material.map&&weather===0;
  if(dome.visible)dome.position.copy(camera.position);
 }};
}

// Preserve detail up close. Drop upper-floor/window batches first when
// automatic resolution has already fallen on a slower device.
const ranges=[
 {height:78,distance:180},
 {height:125,distance:280},
 {height:160,distance:380}
];
export function detailRange(scale){
 return ranges[scale<=.65?0:scale<1?1:2];
}
