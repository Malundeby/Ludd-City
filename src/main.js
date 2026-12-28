import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import './style.css';
import {SHORT_BUILD,benchmarkMetadata} from './build-info.js';
import {STEP,newFlight,advance,benchmarkPose,summarize,adaptScale} from './flight.js';
const $=id=>document.getElementById(id), canvas=$('world');
$('fly-build-id').textContent=SHORT_BUILD;
const notice=message=>{$('notice').textContent=message;$('notice').hidden=!message};
let renderer;
try{
 const context=canvas.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance',depth:true,stencil:false});
 if(!context)throw new Error('WebGL 2 er ikke tilgjengelig');
 renderer=new THREE.WebGLRenderer({canvas,context,antialias:false,alpha:false});
}catch(error){$('start').disabled=true;$('intro').querySelector('p').textContent='3D kunne ikke starte. '+error.message;throw error;}
renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(66,1,0.8,1800);
scene.background=new THREE.Color('#b1d7e4');scene.fog=new THREE.Fog('#b1d7e4',850,1780);
scene.add(new THREE.HemisphereLight('#e6f6ff','#82906a',2.1));
const sun=new THREE.DirectionalLight('#fff2d5',2.1);sun.position.set(-500,800,450);scene.add(sun);
const material=(color)=>new THREE.MeshLambertMaterial({color});
const mat={water:material('#418ba5'),grass:material('#88ac70'),sand:material('#ded1a8'),road:material('#59646b'),line:material('#efe5c3'),wings:material('#e9f1f1'),blue:material('#2f667d'),glass:material('#355365'),dark:material('#303a42'),roof:material('#b87059'),wall:material('#f5e9d5'),window:material('#426879'),trunk:material('#827052'),leaf:material('#568357')};
const box=new THREE.BoxGeometry(1,1,1);
const frontQuad=new THREE.PlaneGeometry(1,1);
const groundQuad=new THREE.PlaneGeometry(1,1);groundQuad.rotateX(-Math.PI/2);
// Merge static pieces by material before the very first render. No geometry
// or material state is rebuilt while flying.
function mergeStatic(parent){
 const batches=new Map();
 for(const child of [...parent.children]){
  if(!child.isMesh)continue;
  child.updateMatrix();
  const key=child.material;
  const geometry=child.geometry.index?child.geometry.toNonIndexed():child.geometry.clone();
  geometry.applyMatrix4(child.matrix);
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(geometry);parent.remove(child);
 }
 for(const [material,parts] of batches){
  const merged=mergeGeometries(parts,false);
  for(const p of parts)p.dispose();
  merged.computeBoundingSphere();parent.add(new THREE.Mesh(merged,material));
 }
}

function mesh(geo,mat,x,y,z,sx=1,sy=1,sz=1,parent=scene){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m}
mesh(box,mat.water,0,-3,0,4000,4,4000);
mesh(box,mat.sand,-650,-1.4,0,2640,3,3900);
mesh(box,mat.grass,-670,0,0,2540,2,3800);
const roadRows=10, roadCols=20;
const lot=[];
for(let r=0;r<roadRows;r++)for(let c=0;c<roadCols;c++){
 const x=-1670+c*73,z=-650+r*115;
 lot.push({x,z,h:12+(r*19+c*7)%12,wall:['#f6e2bf','#e1e8e6','#c29479','#e5dcc2','#b6cbd4'][(r*3+c)%5],roof:['#9b594e','#5b7274','#876d64'][(r+c*2)%3]});
}
const roofShape=new THREE.Shape();roofShape.moveTo(-.5,0);roofShape.lineTo(0,.7);roofShape.lineTo(.5,0);roofShape.closePath();
const roofGeo=new THREE.ExtrudeGeometry(roofShape,{depth:1,bevelEnabled:false});roofGeo.translate(0,0,-.5);
const dummy=new THREE.Object3D();
function instances(geo,material,list){const m=new THREE.InstancedMesh(geo,material,list.length);list.forEach((v,i)=>{dummy.position.set(...v.p);dummy.scale.set(...v.s);dummy.rotation.set(0,v.rot||0,0);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);if(v.color)m.setColorAt(i,new THREE.Color(v.color));});m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();scene.add(m);return m;}
const white=material('#ffffff');
instances(box,white,lot.map(v=>({p:[v.x,v.h/2+1,v.z],s:[37,v.h,31],color:v.wall})));
instances(roofGeo,white,lot.map(v=>({p:[v.x,v.h+1,v.z],s:[41,9,35],color:v.roof})));
const windows=[];const doors=[];
for(const v of lot){for(const dx of [-11,11]){windows.push({p:[v.x+dx,v.h*.68+1,v.z+15.6],s:[7,6,.35]});windows.push({p:[v.x+dx,v.h*.68+1,v.z-15.6],s:[7,6,1],rot:Math.PI})}doors.push({p:[v.x,4,v.z+15.7],s:[6,6,.4]})}
instances(frontQuad,mat.window,windows);instances(frontQuad,mat.dark,doors);
const roads=[],lines=[];
for(let r=0;r<=roadRows;r++){let z=-708+r*115;roads.push({p:[-975,1.06,z],s:[1490,.15,18]});for(let c=0;c<28;c++)lines.push({p:[-1660+c*50,1.16,z],s:[15,.1,.8]});}
for(let c=0;c<=roadCols;c+=2){const x=-1706+c*73;roads.push({p:[x,1.07,-185],s:[16,.15,1160]});}
instances(box,mat.road,roads);instances(groundQuad,mat.line,lines);
const trees=[];for(let i=0;i<130;i++){const x=-1830+(i*137)%2200,z=(i*193)%3500-1750;if(z>=-730&&z<=500&&x< -160)continue; trees.push({x,z,h:7+i%6});}
instances(box,mat.trunk,trees.map(v=>({p:[v.x,4,v.z],s:[2,7,2]})));
instances(new THREE.ConeGeometry(1,1,5),mat.leaf,trees.map(v=>({p:[v.x,11,v.z],s:[6,v.h*1.6,6]})));
mesh(box,mat.road,170,1.2,810,74,.4,1240);
mesh(box,mat.road,35,1.2,1300,160,.4,160);
const runway=[];for(let i=0;i<24;i++)runway.push({p:[170,1.46,244+i*49],s:[1.8,.1,25]});instances(groundQuad,mat.line,runway);
const airport=mesh(box,mat.wall,80,9,1280,120,16,55);mesh(box,mat.blue,80,18,1280,128,3,60);
mesh(box,mat.sand,470,1.05,-750,220,.2,1000);
// Small fields and shoreline strips, no textures, no shadow maps.
const fields=[];
for(let i=0;i<7;i++)fields.push({p:[-1390+i*190,1.07,-1040],s:[152,1,370],color:['#83a069','#9cbb78','#a7b77a'][i%3]});
instances(groundQuad,white,fields);
const coast=[];
for(let i=0;i<18;i++)coast.push({p:[670+(i%3)*19,-.93,-1680+i*190],s:[1.2,1,72+(i%4)*11]});
instances(groundQuad,material('#74b4c4'),coast);
const plane=new THREE.Group();scene.add(plane);
function part(geo,material,x,y,z,sx,sy,sz){return mesh(geo,material,x,y,z,sx,sy,sz,plane)}
const profile=[[-16,0],[-15.7,.8],[-14.8,1.65],[-13,2.25],[-10,2.5],[8,2.5],[12,1.95],[15,1.15],[16,.4],[16.5,0]];
const fuselage=new THREE.LatheGeometry(profile.map(([z,r])=>new THREE.Vector2(r,z)),16);fuselage.rotateX(Math.PI/2);part(fuselage,mat.wings,0,0,0,1,1,1);
function wingShape(points,thickness){const shape=new THREE.Shape();points.forEach(([x,z],i)=>i?shape.lineTo(x,z):shape.moveTo(x,z));shape.closePath();const geo=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false});geo.rotateX(Math.PI/2);return geo;}
part(wingShape([[-2,-5],[-19,6],[-19,8],[-2,4],[2,4],[19,8],[19,6],[2,-5]],.45),mat.wings,0,-.4,0,1,1,1);
part(wingShape([[-1,8],[-8,13],[-8,15],[0,12],[8,15],[8,13],[1,8]],.4),mat.blue,0,1.5,0,1,1,1);
const fin=new THREE.Shape();fin.moveTo(8,1);fin.lineTo(14,1);fin.lineTo(14,7);fin.lineTo(11,7);fin.closePath();const finGeo=new THREE.ExtrudeGeometry(fin,{depth:.35,bevelEnabled:false});finGeo.rotateY(-Math.PI/2);part(finGeo,mat.blue,0,0,0,1,1,1);
const engineGeo=new THREE.CylinderGeometry(1.4,1.55,5.2,12);engineGeo.rotateX(Math.PI/2);
for(const x of [-8,8]){
 part(engineGeo,mat.blue,x,-2.05,1,1,1,1);
 part(new THREE.CircleGeometry(1.1,12),mat.dark,x,-2.05,-1.65,1,1,1).rotation.y=Math.PI;
 part(new THREE.TorusGeometry(1.27,.12,5,12),mat.wings,x,-2.05,-1.68,1,1,1);
 part(box,mat.wings,x,-1.15,1,.65,1.4,2.4);
}
part(box,material('#a1c5cd'),0,.18,-15,1.5,.5,.65);
for(const x of [-19,19])part(box,mat.blue,x,0,7,1.1,.65,2.5);
for(const x of [-.95,.95]){const m=part(box,mat.glass,x,1.38,-13.75,1.6,.65,.35);m.rotation.y=x>0?-.35:.35;}
for(let i=0;i<10;i++)for(const side of [-1,1])part(box,mat.glass,side*2.1,0.35,-8+i*1.8,.15,.65,.8);
mergeStatic(plane);
const cockpit=new THREE.Group();camera.add(cockpit);scene.add(camera);
mesh(box,mat.dark,0,-.76,-1.3,2.8,.5,.75,cockpit);mesh(box,mat.blue,0,-.5,-1.35,1.45,.08,.42,cockpit);mesh(box,mat.dark,-1.15,.15,-1.2,.09,2,.09,cockpit);mesh(box,mat.dark,1.15,.15,-1.2,.09,2,.09,cockpit);const instrumentGlow=material('#86b8ad');
for(let i=0;i<3;i++){mesh(box,mat.glass,-.55+i*.55,-.45,-1.39,.42,.20,.035,cockpit);mesh(box,instrumentGlow,-.55+i*.55,-.45,-1.36,.31,.12,.02,cockpit);}
mergeStatic(cockpit);cockpit.visible=false;
let state=newFlight(), keys={up:0,down:0,left:0,right:0}, started=false,paused=false,mode=0,quality='auto',scale=.75,activeTest=null,lastReport=null,accum=0,last=performance.now(),lastStats=last,lastAdjust=last,frameWindow=[],simTime=0;
const qualityScales={low:.65,medium:.9,high:1.25};
function resize(){const width=canvas.clientWidth,height=canvas.clientHeight;camera.aspect=width/Math.max(1,height);camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,scale));renderer.setSize(width,height,false);}
window.addEventListener('resize',()=>{cancelTest('Test avbrutt: skjermstørrelsen ble endret.');resize();});resize();
$('quality').addEventListener('change',()=>{quality=$('quality').value;scale=qualityScales[quality]||.75;resize();});
const orient=new THREE.Euler(0,0,0,'YXZ'),offset=new THREE.Vector3(),target=new THREE.Vector3(),orbit=new THREE.Euler(0,0,0,'YXZ');let orbitYaw=0,orbitPitch=0,drag=null;
function updateView(){
 plane.position.set(state.x,state.y,state.z);orient.set(state.pitch,state.yaw,state.roll);plane.rotation.copy(orient);
 if(mode===1){offset.set(0,1.55,-14.1).applyEuler(orient);camera.position.copy(plane.position).add(offset);camera.rotation.copy(orient);}
 else{orbit.set(orbitPitch,orbitYaw,0);offset.set(mode===2?57:0,mode===2?14:24,mode===2?4:65).applyEuler(orbit).applyEuler(orient);camera.position.copy(plane.position).add(offset);target.copy(plane.position).add(new THREE.Vector3(0,-8,-22).applyEuler(orient));camera.up.set(0,1,0);camera.lookAt(target);}
 plane.visible=mode!==1;cockpit.visible=mode===1;
}
function clearKeys(){Object.keys(keys).forEach(k=>keys[k]=0);document.querySelectorAll('[data-key]').forEach(e=>e.classList.remove('active'));}
function setKey(key,value){keys[key]=value;document.querySelector('[data-key="'+key+'"]').classList.toggle('active',!!value);}
for(const btn of document.querySelectorAll('[data-key]')){const key=btn.dataset.key;btn.addEventListener('pointerdown',e=>{e.preventDefault();btn.setPointerCapture(e.pointerId);setKey(key,1)});for(const evt of ['pointerup','pointercancel','lostpointercapture'])btn.addEventListener(evt,()=>setKey(key,0));}
let keymap={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
window.addEventListener('keydown',e=>{if(keymap[e.key]&&!['INPUT','SELECT'].includes(document.activeElement.tagName)){e.preventDefault();setKey(keymap[e.key],1)}});
window.addEventListener('keyup',e=>{if(keymap[e.key])setKey(keymap[e.key],0)});
window.addEventListener('blur',clearKeys);
canvas.addEventListener('pointerdown',e=>{if(!started||activeTest||mode===1)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id||activeTest)return;orbitYaw-=(e.clientX-drag.x)*.007;orbitPitch=Math.max(-.35,Math.min(.6,orbitPitch+(e.clientY-drag.y)*.006));drag.x=e.clientX;drag.y=e.clientY;});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{if(drag?.id===e.pointerId)drag=null;});

$('power').addEventListener('input',()=>{$('power-label').textContent=$('power').value+'%'});
$('start').onclick=()=>{started=true;frameWindow=[];lastStats=lastAdjust=last=performance.now();$('intro').hidden=true;};
$('camera').onclick=()=>{if(activeTest)return;mode=(mode+1)%3;orbitYaw=orbitPitch=0;$('camera').textContent=['Kamera: ute','Kamera: inne','Kamera: side'][mode];};
$('pause').onclick=()=>{if(activeTest){cancelTest('Test avbrutt.');return;}paused=!paused;clearKeys();$('pause').textContent=paused?'Fortsett':'Pause';notice(paused?'Pause':'');};
$('toggle').onclick=()=>{let d=$('details');d.hidden=!d.hidden;$('toggle').textContent=d.hidden?'+':'−';$('toggle').setAttribute('aria-expanded',String(!d.hidden))};
$('reset').onclick=()=>{cancelTest('');state=newFlight();simTime=0;accum=0;clearKeys();paused=false;$('pause').textContent='Pause';notice('');};
function lockTest(on){$('quality').disabled=on;$('camera').disabled=on;$('power').disabled=on;document.querySelectorAll('[data-key]').forEach(e=>e.disabled=on);$('benchmark').textContent=on?'Avbryt test':'Start 60 sek test';}
function cancelTest(message){if(!activeTest)return;activeTest=null;lockTest(false);$('result').textContent=message;}
$('benchmark').onclick=()=>{if(activeTest){cancelTest('Test avbrutt.');return;}started=true;$('intro').hidden=true;paused=false;$('pause').textContent='Pause';state=newFlight();accum=0;simTime=0;mode=0;orbitYaw=orbitPitch=0;$('camera').textContent='Kamera: ute';clearKeys();frameWindow=[];lastStats=lastAdjust=last=performance.now();activeTest={start:last,frames:[],maxTriangles:0,maxCalls:0,scales:new Set(),quality,route:'ellipse-v2'};lastReport=null;$('export').hidden=true;lockTest(true);$('result').textContent='Automatisk flyrute: varmer opp 5 sek.';notice('');};
function finishTest(){const test=activeTest;const summary=summarize(test.frames);if(!summary){cancelTest('Ingen gyldige bilder målt. Prøv igjen.');return;}
 lastReport={...benchmarkMetadata(screen,canvas,devicePixelRatio),version:'0.1.1',route:test.route,date:new Date().toISOString(),quality:test.quality,scales:[...test.scales],houses:lot.length,durationSeconds:60,...summary,maxTriangles:test.maxTriangles,maxDrawCalls:test.maxCalls};
 const pass=summary&&summary.averageFps>=30&&summary.p95FrameMs<=40&&summary.over50ms<=test.frames.length*.05&&test.maxCalls<=100&&test.maxTriangles<=150000;
 lastReport.performanceTargetMet=!!pass;activeTest=null;lockTest(false);$('result').textContent=(pass?'Målet nådd':'Målet ikke nådd')+'\n'+summary.averageFps+' FPS · 95% ≤ '+summary.p95FrameMs+' ms\n'+test.maxCalls+' tegnekall · '+test.maxTriangles.toLocaleString('nb-NO')+' trekanter';$('export').hidden=false;}
$('export').onclick=()=>{if(!lastReport)return;const url=URL.createObjectURL(new Blob([JSON.stringify(lastReport,null,2)],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='flytest-resultat.json';document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)};
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearKeys();cancelTest('Test avbrutt: siden gikk i bakgrunnen.');}last=performance.now();accum=0;});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();cancelTest('Grafikkminnet ble mistet.');paused=true;notice('Grafikken stoppet. Last siden på nytt.');});
const fpsText=$('fps'), stats=$('stats');let lastIdleDraw=-Infinity;
function frame(now){
 requestAnimationFrame(frame);
 const previous=last,raw=now-previous;last=now;
 if(document.hidden||renderer.getContext().isContextLost())return;
 if(!started||paused){fpsText.textContent='–';if(now-lastIdleDraw<125)return;lastIdleDraw=now;frameWindow=[];}else if(raw>0)frameWindow.push(raw);
 if(activeTest){state=benchmarkPose((now-activeTest.start)/1000-5);accum=0;}else if(started&&!paused){accum+=Math.min(raw/1000,.15);let steps=0;while(accum>=STEP&&steps<9){advance(state,{...keys,power:Number($('power').value)});simTime+=STEP;accum-=STEP;steps++;}}
 updateView();renderer.render(scene,camera);
 if(activeTest){let elapsed=(now-activeTest.start)/1000;if(elapsed>=5){const interval=Math.min(now,activeTest.start+65000)-Math.max(previous,activeTest.start+5000);if(interval>0)activeTest.frames.push(interval);activeTest.maxTriangles=Math.max(activeTest.maxTriangles,renderer.info.render.triangles);activeTest.maxCalls=Math.max(activeTest.maxCalls,renderer.info.render.calls);activeTest.scales.add(scale);const second=Math.min(60,Math.floor(elapsed-5));if(second!==activeTest.lastSecond){activeTest.lastSecond=second;$('result').textContent='Flyr automatisk · '+second+'/60 sek.';}if(elapsed>=65)finishTest();}}
 if(now-lastStats>=1000){const avg=frameWindow.length?1000*frameWindow.length/frameWindow.reduce((a,b)=>a+b,0):0;fpsText.textContent=started&&!paused?avg.toFixed(0):'–';$('speed').textContent=Math.round(state.speed*3.6);$('altitude').textContent=Math.round(state.y);stats.textContent=lot.length+' hus · '+renderer.info.render.calls+' tegnekall\n'+renderer.info.render.triangles.toLocaleString('nb-NO')+' trekanter\n'+canvas.width+' × '+canvas.height+' px';if(started&&!paused&&quality==='auto'&&now-lastAdjust>2500){const next=adaptScale(scale,summarize(frameWindow));if(next!==scale){scale=next;resize();}lastAdjust=now;}frameWindow=[];lastStats=now;}
}
updateView();requestAnimationFrame(frame);
