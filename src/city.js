import {coastGeometry,ridges} from './landscape.js';
import {scenery,initialScale,rememberScale,detailRange} from './scenery.js';
import * as THREE from 'three';
import {raised,LEVEL,FREE_BUILDING,LAND,CATALOG,newCity,parseCity,checkPlacement,place,bulldoze,hitObject,cityStats,tickCity,cost,roadLength,isLine,makeDemoCity,createSpatialIndex,explainPlacement,findAirportSite,snapLinePoint,grantExploration} from './city-state.js';
import {adaptScale,summarize,benchmarkPose} from './flight.js';
import './city.css';
import {SHORT_BUILD,benchmarkMetadata} from './build-info.js';
import {roadHeight,roadPitch,stepGround,safeGroundSpawn,roadMarkClear} from './ground-motion.js';
import {rampArt,localPiece,roadJoins,residentialArt,airportArt} from './city-art.js';
import {GameSound} from './sound.js';
import {makeAircraft,aircraftSwitch,stepAircraft,stepBoat,makeCityTrain,makeRailNetwork,stepTrainNetwork,sampleTrainBehind,FLIGHT_BUTTONS,runwaySpawn,makeRescueFlight,stepRescueFlight,makeWatercraft,canNavigateWater,beginAutoLanding,cancelAutoLanding} from './transport.js';
import {SharedCityClient} from './shared-client.js';
import {PeerSession} from './peer-session.js';
import {validSharedSnapshot,mayDemolish,sharedError} from './shared-view.js';
import {encodeStyle,decodeStyle,STYLE_FIELDS} from './appearance.js';
import {createAvatar,applyAvatarStyle,poseAvatar,disposeAvatar} from './avatar.js';
import {makeCabinState,cabinActions,stepCabin,useCabinToilet,useCabinSeat,cabinEyeHeight} from './cabin.js';
import {aircraftCockpit,setCockpitIndicators,cockpitButtonAt,COCKPIT_EXTRAS} from './cockpit.js';
import {aircraftModel,boatModel,trainCarModel,cabinModel,setCabinVisuals,ferryModel,carModel,carCabinModel,CAR_TYPES} from './vehicle-meshes.js';
const $=id=>document.getElementById(id), canvas=$('world'), fmt=n=>Math.round(n).toLocaleString('nb-NO');
$('build-id').textContent=SHORT_BUILD;
const status=s=>{$('status').textContent=s};
const STORAGE='ludd-city-local-v1',sound=new GameSound();
let city=newCity(),storageOK=true,originalCity=null,cityIndex=null,tracks=[],railGraph=makeRailNetwork([]),runways=[],lakes=[],harbors=[],activeBench=null,benchReport=null,shared=null,localCity=null,sharedBusy=false,sharedPolling=false,peerSession=null;
const peerVisuals=new Map();
try{const raw=localStorage.getItem(STORAGE);if(raw){const parsed=parseCity(raw);if(parsed)city=parsed;else storageOK=false;}}catch{storageOK=false}
function save(){if(originalCity||localCity)return;try{if(!storageOK)return;localStorage.setItem(STORAGE,JSON.stringify(city));$('save-label').textContent='Lagret på enheten'}catch{$('save-label').textContent='Kun i denne økten';storageOK=false}}
if(FREE_BUILDING){document.querySelectorAll('[data-kind] small').forEach(el=>el.textContent='Gratis');$('money').parentElement.firstElementChild.textContent='BYGGEKASSE';}
function showStats(){const s=cityStats(city);$('explore-grant').hidden=!!(FREE_BUILDING||localCity||originalCity||city.explorationGranted||!storageOK);$('money').textContent=FREE_BUILDING?'∞ kr':fmt(city.balance)+' kr';$('population').textContent=fmt(s.population);$('day').textContent=city.day;$('economy').textContent=FREE_BUILDING?'Fri bygging for alle · Fornøyde: '+s.happiness+' % · Lønnskasse: '+fmt(city.balance)+' kr.':'Fornøyde: '+s.happiness+' % · Neste dag: +'+fmt(s.income)+' kr. Foreløpig økonomi.';if(pending&&mode==='build')updatePreview()}
let renderer;
try{const context=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:true,stencil:false,powerPreference:'high-performance'});if(!context)throw Error('WebGL 2 mangler');renderer=new THREE.WebGLRenderer({canvas,context,antialias:false,alpha:false});}catch(e){status('3D kunne ikke starte: '+e.message);$('fallback').hidden=false;throw e}
renderer.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,1,.25,1900);
scene.background=new THREE.Color('#b0d6e3');scene.fog=new THREE.Fog('#b0d6e3',800,1750);
const sceneryView=scenery(scene,renderer,camera,canvas),surfaces=sceneryView.materials;
const ambient=new THREE.HemisphereLight('#e3f2ff','#bda586',1.95);scene.add(ambient);
const sun=new THREE.DirectionalLight('#fff0d5',2.35);sun.position.set(-500,900,400);scene.add(sun);
const mat=c=>new THREE.MeshLambertMaterial({color:c}), white=mat('#fff'), box=new THREE.BoxGeometry(1,1,1), quad=new THREE.PlaneGeometry(1,1);quad.rotateX(-Math.PI/2);
const wedge=box.clone(),vertices=wedge.attributes.position;
for(let i=0;i<vertices.count;i++)if(vertices.getZ(i)<0)vertices.setY(i,-.5);
wedge.computeVertexNormals();
const roofShape=new THREE.Shape();roofShape.moveTo(-.5,0);roofShape.lineTo(0,.7);roofShape.lineTo(.5,0);roofShape.closePath();
const facadeGeo=new THREE.PlaneGeometry(1,1),joinGeo=new THREE.CircleGeometry(.5,12);joinGeo.rotateX(-Math.PI/2);
const roofGeo=new THREE.ExtrudeGeometry(roofShape,{depth:1,bevelEnabled:false});roofGeo.translate(0,0,-.5);
const cone=new THREE.ConeGeometry(1,1,7), sphere=new THREE.SphereGeometry(1,10,7), cylinder=new THREE.CylinderGeometry(1,1,1,12);
const dummy=new THREE.Object3D(), ccolor=new THREE.Color();
function mesh(geo,material,x,y,z,sx,sy,sz,parent=scene){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(sx,sy,sz);parent.add(m);return m}
mesh(box,mat('#438da6'),0,-3,0,4000,4,4000);
surfaces.shore.color.set('#ded1a0');
scene.add(new THREE.Mesh(coastGeometry(),surfaces.shore),ridges());
surfaces.grass.color.set('#8cac73');
mesh(box,surfaces.grass,-625,0,0,2550,2,3800);
const staticGroup=new THREE.Group(),buildGroup=new THREE.Group();scene.add(staticGroup,buildGroup);
function addBatch(group,geo,items){
 const batches=new Map();
 for(const item of items){
  const key=item.surface||(geo===roofGeo?'tiles':geo===joinGeo?'asphalt':'plain');
  if(!batches.has(key))batches.set(key,[]);
  batches.get(key).push(item);
 }
 for(const [key,list] of batches)instanceBatch(group,geo,list,surfaces[key]||white);
}
function instanceBatch(group,geo,items,material){
 const batch=new THREE.InstancedMesh(geo,material,items.length);items.forEach((a,i)=>{dummy.position.set(a.x,a.y,a.z);dummy.scale.set(a.w,a.h,a.d);dummy.rotation.set(a.pitch||0,a.angle||0,0,'YXZ');dummy.updateMatrix();batch.setMatrixAt(i,dummy.matrix);ccolor.set(a.color);
 if(material===surfaces.asphalt)ccolor.multiplyScalar(3);
 if(material===surfaces.tiles)ccolor.multiplyScalar(1.95);
 batch.setColorAt(i,ccolor);});batch.instanceMatrix.needsUpdate=true;batch.computeBoundingSphere();batch.userData.detail=geo===facadeGeo;group.add(batch)}
const fields=[],treeTrunks=[],treeLeaves=[];
for(let i=0;i<18;i++){const x=-1740+(i*193)%2180,z=-1700+(i*317)%3150;if(Math.abs(x+650)<480&&Math.abs(z)<550)continue;fields.push({x,y:1.012,z,w:130+i%3*35,h:1,d:115+i%4*25,color:['#80a66c','#a0b77b','#aabb82'][i%3]})}
for(let i=0;i<90;i++){let x=-1800+(i*173)%2360,z=-1790+(i*317)%3500;if(Math.abs(x+650)<500&&Math.abs(z)<500)continue;treeTrunks.push({x,y:3,z,w:.7,h:4,d:.7,color:'#806449'});treeLeaves.push({x,y:7,z,w:3.5,h:8,d:3.5,color:'#507b53'})}
addBatch(staticGroup,quad,fields);const nature=new THREE.Group();scene.add(nature);
function rebuildNature(){for(const child of [...nature.children]){nature.remove(child);child.dispose()}const visible=treeTrunks.map((t,i)=>hitObject(city,t.x,t.z)?-1:i).filter(i=>i>=0);addBatch(nature,box,visible.map(i=>treeTrunks[i]));addBatch(nature,cone,visible.map(i=>treeLeaves[i]))}
// Instances are rebuilt only on a city edit; no per-building draw calls or per-frame geometry.
function piecesFor(o,boxes,roofs,trees,marks,facades,joins,wedges){
 if(raised(o)){rampArt(o,boxes,marks,wedges,cityIndex);return}
 const {kind,x,z}=o,c=CATALOG[kind],piece=localPiece(o);
 if(isLine(kind)){const len=roadLength(o),ang=Math.atan2(o.x2-x,o.z2-z),mx=(x+o.x2)/2,mz=(z+o.z2)/2;boxes.push({surface:kind==='road'?'asphalt':null,x:mx,y:kind==='rail'?1.07:1.085,z:mz,w:c.width,h:.12,d:len,color:kind==='rail'?'#8b8271':'#58656a',angle:ang});if(kind==='rail'){for(const side of [-1,1])boxes.push({surface:kind==='road'?'asphalt':null,x:mx+Math.cos(ang)*side*1.3,y:1.24,z:mz-Math.sin(ang)*side*1.3,w:.14,h:.16,d:len,color:'#4b555a',angle:ang});for(let l=2;l<len-1;l+=Math.max(3,len/85))marks.push({x:x+(o.x2-x)*l/len,y:1.16,z:z+(o.z2-z)*l/len,w:4,h:1,d:.4,color:'#685a4e',angle:ang})}else for(let l=5;l<len-3;l+=Math.max(12,len/85)){const px=x+(o.x2-x)*l/len,pz=z+(o.z2-z)*l/len;if(roadMarkClear(cityIndex,o,px,pz))marks.push({x:px,y:1.155,z:pz,w:.25,h:1,d:5,color:'#e6e3cc',angle:ang})}return}
 if(kind==='lake'){piece(boxes,0,1.035,0,c.width,.07,c.depth,'#d6c496');piece(boxes,0,1.08,0,c.width-3,.13,c.depth-3,'#4a97ac');piece(marks,0,1.152,0,c.width*.84,1,c.depth*.79,'#559fb1');return}
 if(kind==='beach'){piece(boxes,0,1.08,0,c.width,.13,c.depth,'#ffffff');boxes[boxes.length-1].surface='sand';return}
 if(kind==='harbor'){piece(boxes,0,1.2,0,c.width,.6,c.depth,'#9f9278');for(const lx of [-15,15])for(const lz of [-38,-15,15,38])piece(boxes,lx,.1,lz,1.4,3,1.4,'#67655e');piece(boxes,0,4,-38,20,5,10,'#eee1c6');for(let z=-20;z<=30;z+=10)piece(marks,0,1.51,z,.55,1,4,'#e9dfbd');return}
 if(kind==='park'){piece(boxes,0,1.15,0,c.width,.28,c.depth,'#71a165');for(const lx of [-8,8])for(const lz of [-8,8]){piece(boxes,lx,3,lz,.7,4,.7,'#79563d');piece(trees,lx,6,lz,3.5,7,3.5,'#517c4e')}piece(boxes,0,1.35,0,2,.2,20,'#d8c7a0');piece(boxes,0,1.36,0,20,.2,2,'#d8c7a0');for(const side of [-1,1]){piece(boxes,side*3,1.9,3,2.7,.22,.9,'#977451');piece(boxes,side*3,2.25,3.35,2.7,.7,.15,'#977451');for(const leg of [-1,1])piece(boxes,side*3+leg,1.55,3,.18,.6,.65,'#6c746b')}return}
 if(kind==='airport'){airportArt(o,boxes,marks,facades);return}
 residentialArt(o,boxes,roofs,trees,marks,facades);
}
function rebuild(){
 cityIndex=createSpatialIndex(city);tracks=city.objects.filter(o=>o.kind==='rail');railGraph=makeRailNetwork(tracks);runways=city.objects.filter(o=>o.kind==='airport');lakes=city.objects.filter(o=>o.kind==='lake');harbors=city.objects.filter(o=>o.kind==='harbor');rebuildNature();
 for(const child of [...buildGroup.children]){buildGroup.remove(child);if(child.dispose)child.dispose()}
 // Spatial batches: cull 250m cells before drawing; near/far limits remain predictable.
 const buckets=new Map(),geometries=[box,roofGeo,cone,quad,facadeGeo,joinGeo,wedge],empty=()=>geometries.map(()=>[]);
 const bucket=(x,z)=>{const k=Math.floor(x/250)+','+Math.floor(z/250);if(!buckets.has(k))buckets.set(k,empty());return buckets.get(k)};
 for(const o of city.objects){const x=isLine(o.kind)?(o.x+o.x2)/2:o.x,z=isLine(o.kind)?(o.z+o.z2)/2:o.z;piecesFor(o,...bucket(x,z))}
 for(const join of roadJoins(city,cityIndex))bucket(join.x,join.z)[5].push(join);
 // A small city benefits from one batch per geometry; larger cities group 1km regions.
 if(buckets.size<12){const union=empty();for(const lists of buckets.values())for(let i=0;i<geometries.length;i++)lists[i].forEach(item=>union[i].push(item));geometries.forEach((g,i)=>addBatch(buildGroup,g,union[i]))}
 else{const broad=new Map();for(const [k,lists] of buckets){const [x,z]=k.split(',').map(Number),key=Math.floor(x/4)+','+Math.floor(z/4);if(!broad.has(key))broad.set(key,empty());for(let i=0;i<geometries.length;i++)lists[i].forEach(item=>broad.get(key)[i].push(item))}for(const lists of broad.values())geometries.forEach((g,i)=>addBatch(buildGroup,g,lists[i]))}
}
const previewMat=new THREE.MeshBasicMaterial({color:'#f5d376',transparent:true,opacity:.55,depthWrite:false});
const preview=mesh(box,previewMat,0,1.25,0,1,.45,1);preview.visible=false;
const airportGhost=new THREE.Group();scene.add(airportGhost);airportGhost.visible=false;
const ghostRunway=new THREE.MeshBasicMaterial({color:'#36474f',transparent:true,opacity:.7,depthWrite:false});
const ghostBuilding=new THREE.MeshBasicMaterial({color:'#f4edcd',transparent:true,opacity:.85,depthWrite:false});
mesh(box,ghostRunway,0,1,0,38,.12,400,airportGhost);mesh(box,ghostBuilding,-34,1,160,24,.2,48,airportGhost);mesh(box,ghostRunway,-34,1,202.5,10,.13,37,airportGhost);
const roadDot=mesh(cylinder,new THREE.MeshBasicMaterial({color:'#ffda72'}),0,1.35,0,2,.5,2);roadDot.visible=false;
let avatarLook=0;try{avatarLook=encodeStyle(JSON.parse(localStorage.getItem('ludd-city-style')||'{}'))}catch{}
const avatarModel=createAvatar(avatarLook),avatar=avatarModel.root;scene.add(avatar);
const styleKeys=Object.keys(STYLE_FIELDS),wardrobePreview=$('wardrobe-preview');
function refreshWardrobe(){const style=decodeStyle(avatarLook);for(const key of styleKeys){$(key+'-color').value=style[key];if(key!=='hat')wardrobePreview.style.setProperty('--'+key,style[key])}wardrobePreview.dataset.hat=style.hat;canvas.dataset.avatarStyle=String(avatarLook);applyAvatarStyle(avatarModel,avatarLook)}
function saveStyle(){avatarLook=encodeStyle(Object.fromEntries(styleKeys.map(key=>[key,$(key+'-color').value])));refreshWardrobe();try{localStorage.setItem('ludd-city-style',JSON.stringify(decodeStyle(avatarLook)))}catch{}}
for(const key of styleKeys)$(key+'-color').onchange=saveStyle;refreshWardrobe();
$('sound').onclick=async()=>{$('sound').textContent='Lyd: '+(await sound.toggle()?'på':'av')};
let carKind='city';try{const saved=localStorage.getItem('ludd-city-car');if(CAR_TYPES.includes(saved))carKind=saved}catch{}
const carModels=new Map();function getCarModel(kind){if(!CAR_TYPES.includes(kind))kind='city';if(!carModels.has(kind)){const model=carModel(kind);model.visible=false;carModels.set(kind,model);scene.add(model)}return carModels.get(kind)}
let car=getCarModel(carKind),carCabin=null;
$('car-type').value=carKind;canvas.dataset.carType=carKind;
$('car-type').onchange=()=>{const kind=$('car-type').value;if(!CAR_TYPES.includes(kind)||kind===carKind)return;car.visible=false;carKind=kind;car=getCarModel(kind);canvas.dataset.carType=kind;try{localStorage.setItem('ludd-city-car',kind)}catch{}};
const passengerPlane=aircraftModel(),jetPlane=aircraftModel(true),boat=boatModel(),ferry=ferryModel(),train=trainCarModel(true),coach=trainCarModel(),trainCars=[coach,coach.clone(true)];const cabin=cabinModel();scene.add(passengerPlane,jetPlane,boat,ferry,train,...trainCars,cabin);
let cabinState=makeCabinState(),cabinUISignature='',flightCockpit=null,cockpitExtras=[false,false,true];
let aircraft=null,boatState=null,trainState=null,vehicleCamera=0,rescueFlight=null,rescueModel=null,lastCoachCount=-1,landingAirportSignature='';const damagedPlanes=new Map();const vehicleEuler=new THREE.Euler(0,0,0,'YXZ');
let savedAt=0,scale=initialScale(),quality='auto',mode='build',selected=null,pending=null,roadStart=null,angle=0,aim=new THREE.Vector3(-650,1,0),distance=180,yaw=.45,pitch=.92,actor={x:-650,z:5,heading:0,speed:0},orbit=0,lookPitch=.16,weather=0;
const particleCount=140,particlePos=new Float32Array(particleCount*3),particleGeo=new THREE.BufferGeometry();
for(let i=0;i<particleCount;i++){particlePos[i*3]=(i*37%101)-50;particlePos[i*3+1]=(i*17%81)-20;particlePos[i*3+2]=(i*73%101)-50}
particleGeo.setAttribute('position',new THREE.BufferAttribute(particlePos,3));
const particleMat=new THREE.PointsMaterial({color:'#e5f3fa',size:1.3,transparent:true,opacity:.7,depthWrite:false});
const precipitation=new THREE.Points(particleGeo,particleMat);precipitation.frustumCulled=false;precipitation.visible=false;scene.add(precipitation);
function updateWeather(dt){precipitation.visible=weather>=3;if(!precipitation.visible)return;precipitation.position.copy(camera.position);const rain=weather===3;for(let i=0;i<particleCount;i++){particlePos[i*3+1]-=dt*(rain?45:5);if(particlePos[i*3+1]<-20)particlePos[i*3+1]+=81}particleGeo.attributes.position.needsUpdate=true;}
const target=new THREE.Vector3(),offset=new THREE.Vector3(),ray=new THREE.Raycaster(),ground=new THREE.Plane(new THREE.Vector3(0,1,0),-1),point=new THREE.Vector3();
const keys={up:false,down:false,left:false,right:false};
function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio||1,scale));renderer.setSize(w,h,false)}
window.addEventListener('resize',()=>{if(activeBench)stopBench('Test avbrutt: skjermstørrelsen ble endret.');resize()});resize();
function clampAim(){aim.x=THREE.MathUtils.clamp(aim.x,-1900,650);aim.z=THREE.MathUtils.clamp(aim.z,-1900,1900)}
const airMode=()=>mode==='plane'||mode==='jet';
const waterMode=()=>mode==='boat'||mode==='ferry';
const canBoatNavigate=(x,z)=>canNavigateWater(boatState,x,z,lakes,harbors);
const movingVehicle=()=>airMode()||waterMode()||mode==='train';
function damagedPlane(kind){if(!damagedPlanes.has(kind)){const m=aircraftModel(kind==='jet','damaged');scene.add(m);damagedPlanes.set(kind,m)}return damagedPlanes.get(kind)}
function view(){
 const driving=mode==='drive',base=1+((driving||mode==='walk')?roadHeight(cityIndex,actor.x,actor.z):0);
 const tilt=driving?roadPitch(cityIndex,actor):0;
 const crashed=!!(airMode()&&aircraft?.crashed);if(flightCockpit)flightCockpit.root.visible=false;
 for(const m of damagedPlanes.values())m.visible=false;if(rescueModel)rescueModel.visible=false;
 if(airMode()&&aircraft){const m=crashed?damagedPlane(mode):mode==='jet'?jetPlane:passengerPlane;if(crashed)m.visible=true;m.position.set(aircraft.x,aircraft.y,aircraft.z);vehicleEuler.set(aircraft.pitch,aircraft.yaw,aircraft.roll);m.rotation.copy(vehicleEuler);
  if(vehicleCamera===3&&mode==='plane'){cabin.position.copy(m.position);cabin.rotation.copy(vehicleEuler);setCabinVisuals(cabin,{doorOpen:cabinState.place==='aisle'&&cabinState.z>=7.5,light:cockpitExtras[0],belt:cockpitExtras[1]});offset.set(cabinState.x,cabinEyeHeight(cabinState),cabinState.z).applyEuler(vehicleEuler);camera.position.copy(m.position).add(offset);target.set(-Math.sin(orbit),lookPitch-.16,-Math.cos(orbit)).applyEuler(vehicleEuler).add(camera.position);camera.lookAt(target)}else if(vehicleCamera===1){offset.set(0,1.5,mode==='jet'?-8:-12).applyEuler(vehicleEuler);camera.position.copy(m.position).add(offset);if(!flightCockpit){flightCockpit=aircraftCockpit();scene.add(flightCockpit.root)}flightCockpit.root.visible=true;flightCockpit.root.position.copy(camera.position);flightCockpit.root.rotation.copy(vehicleEuler);setCockpitIndicators(flightCockpit,aircraft.started,cockpitExtras);camera.rotation.copy(vehicleEuler);camera.rotateY(orbit);camera.rotateX(lookPitch-.16)}else{offset.set(vehicleCamera===2?55:0,18+lookPitch*25,vehicleCamera===2?6:55).applyAxisAngle(new THREE.Vector3(0,1,0),orbit).applyEuler(vehicleEuler);camera.position.copy(m.position).add(offset);camera.lookAt(m.position)}
  if(rescueFlight&&rescueModel){rescueModel.visible=true;rescueModel.position.set(rescueFlight.x,rescueFlight.y,rescueFlight.z);rescueModel.rotation.set(0,rescueFlight.yaw,0);const span=Math.hypot(rescueFlight.x-aircraft.x,rescueFlight.z-aircraft.z);target.set((aircraft.x+rescueFlight.x)/2,(aircraft.y+rescueFlight.y)/2,(aircraft.z+rescueFlight.z)/2);offset.set(65+span*.65,65+span*.35,95+span*.65);camera.position.copy(target).add(offset);camera.lookAt(target)}
 }else if(waterMode()&&boatState){const b=mode==='ferry'?ferry:boat;const waterY=boatState.y??-.6;b.position.set(boatState.x,waterY,boatState.z);b.rotation.y=boatState.yaw;target.set(boatState.x,waterY+2.6,boatState.z);offset.set(vehicleCamera===2?20:0,vehicleCamera===1?2:9,vehicleCamera===1?-3:mode==='ferry'?40:22).applyAxisAngle(new THREE.Vector3(0,1,0),boatState.yaw+orbit);camera.position.copy(target).add(offset);camera.lookAt(vehicleCamera===1?new THREE.Vector3(boatState.x-Math.sin(boatState.yaw)*100,waterY+1.6,boatState.z-Math.cos(boatState.yaw)*100):target)}
 else if(mode==='train'&&trainState){train.position.set(trainState.x,1,trainState.z);train.rotation.y=trainState.yaw;target.set(trainState.x,3,trainState.z);offset.set(vehicleCamera===2?24:0,vehicleCamera===1?1:12,vehicleCamera===1?-4:35).applyAxisAngle(new THREE.Vector3(0,1,0),trainState.yaw+orbit);camera.position.copy(target).add(offset);camera.lookAt(vehicleCamera===1?new THREE.Vector3(trainState.x-Math.sin(trainState.yaw)*100,3,trainState.z-Math.cos(trainState.yaw)*100):target)}
 else if(mode==='build'){offset.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(distance);camera.position.copy(aim).add(offset);camera.lookAt(aim)}
 else{let d=mode==='walk'?12:15;target.set(actor.x,base+(mode==='walk'?1.5:1),actor.z);if(mode==='drive'&&vehicleCamera===1){offset.set(-.36,1.42,.05).applyAxisAngle(new THREE.Vector3(0,1,0),actor.heading);camera.position.set(actor.x,base,actor.z).add(offset);camera.lookAt(camera.position.x-Math.sin(actor.heading+orbit)*60,camera.position.y+Math.tan(tilt)*60*Math.cos(orbit)+(lookPitch-.16)*12,camera.position.z-Math.cos(actor.heading+orbit)*60)}else{const a=actor.heading+orbit+(mode==='drive'&&vehicleCamera===2?Math.PI/2:0);offset.set(Math.sin(a)*d,5+lookPitch*15,Math.cos(a)*d);camera.position.copy(target).add(offset);camera.lookAt(target)}}
 let coachCount=0;for(let i=0;i<trainCars.length;i++){const car=trainCars[i],distance=12*(i+1),pose=mode==='train'&&vehicleCamera!==1&&trainState?sampleTrainBehind(trainState,railGraph,distance):null;
  car.visible=!!pose&&!!sampleTrainBehind(trainState,railGraph,distance+5.5);if(car.visible){car.position.set(pose.x,1,pose.z);car.rotation.set(0,pose.yaw,0);coachCount++}}
 if(coachCount!==lastCoachCount){lastCoachCount=coachCount;canvas.dataset.trainCoaches=String(coachCount)}
 const insideCar=mode==='drive'&&vehicleCamera===1;if(insideCar&&!carCabin){carCabin=carCabinModel();scene.add(carCabin)}if(carCabin){carCabin.visible=insideCar;if(insideCar){carCabin.position.set(actor.x,base,actor.z);carCabin.rotation.set(tilt,actor.heading,0,'YXZ')}}const interior=String(insideCar);if(canvas.dataset.carInterior!==interior)canvas.dataset.carInterior=interior;
 avatar.visible=mode==='walk';car.visible=mode==='drive'&&vehicleCamera!==1;cabin.visible=mode==='plane'&&vehicleCamera===3;passengerPlane.visible=!crashed&&mode==='plane'&&vehicleCamera!==1&&vehicleCamera!==3;jetPlane.visible=!crashed&&mode==='jet'&&vehicleCamera!==1;boat.visible=mode==='boat'&&vehicleCamera!==1;ferry.visible=mode==='ferry'&&vehicleCamera!==1;train.visible=mode==='train'&&vehicleCamera!==1;avatar.position.set(actor.x,base,actor.z);avatar.rotation.y=actor.heading;car.position.set(actor.x,base,actor.z);car.rotation.set(tilt,actor.heading,0,'YXZ');
}
function floorAt(e){const rect=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);return ray.ray.intersectPlane(ground,point)?{x:point.x,z:point.z}:null}
function clearPending(){pending=null;roadStart=null;preview.visible=roadDot.visible=airportGhost.visible=false;$('actionbar').hidden=true;$('line-reset').hidden=true}
function beginLine(p){roadStart={x:p.x,z:p.z,h0:p.height||0};roadDot.position.set(p.x,1.35+roadStart.h0,p.z);roadDot.visible=true;$('line-reset').hidden=selected!=='road';status(p.snapped?'Koblet til! Trykk neste punkt.':'Trykk der linjen skal slutte.')}
function airportZoom(){distance=Math.max(distance,canvas.clientWidth<canvas.clientHeight?850:640)}
function select(kind){
 clearPending();selected=kind;angle=kind==='harbor'?Math.PI/2:0;
 document.querySelectorAll('[data-kind]').forEach(el=>el.classList.toggle('selected',el.dataset.kind===kind));
 if(kind==='airport'){airportZoom();pending={kind,x:aim.x,z:aim.z,angle};updatePreview();return}
 status(isLine(kind)?'Trykk der linjen skal begynne.':kind==='bulldoze'?'Trykk på noe du vil rive.':'Trykk på bakken for å plassere '+CATALOG[kind].label.toLowerCase()+'.')
}
function updatePreview(){
 if(!pending)return;const err=checkPlacement(city,pending),c=CATALOG[pending.kind],isRoad=isLine(pending.kind),airport=pending.kind==='airport';
 $('grade').hidden=pending.kind!=='road';
 $('grade').textContent=pending.h1?'↓ Ned':'↑ Opp';
 preview.visible=true;preview.position.set(isRoad?(pending.x+pending.x2)/2:pending.x,1.25,isRoad?(pending.z+pending.z2)/2:pending.z);
 preview.scale.set(c.width,.45,isRoad?Math.max(1,roadLength(pending)):c.depth);preview.rotation.y=isRoad?Math.atan2(pending.x2-pending.x,pending.z2-pending.z):pending.angle;
 preview.rotation.order='YXZ';
 preview.rotation.x=0;
 if(raised(pending)){
  preview.position.y+=(pending.h0+pending.h1)/2;
  preview.rotation.x=-Math.atan2(pending.h1-pending.h0,roadLength(pending));
  preview.scale.z=Math.hypot(roadLength(pending),pending.h1-pending.h0);
 }
 airportGhost.visible=airport;if(airport){airportGhost.position.set(pending.x,1.25,pending.z);airportGhost.rotation.y=pending.angle}
 previewMat.color.set(err?'#e76d53':airport?'#67c59b':'#f5d376');
 $('confirm').disabled=!!err||!!(localCity&&(!shared?.token||sharedBusy||shared.pending));$('confirm').textContent=FREE_BUILDING?'Bygg · Gratis':'Bygg · '+fmt(cost(pending))+' kr';$('rotate').hidden=isRoad;$('find-airport').hidden=!airport;$('line-reset').hidden=true;$('actionbar').hidden=false;
 const hint=err?explainPlacement(city,pending):raised(pending)?(pending.h0===pending.h1?'Høy vei':pending.h1?'Bakke opp':'Bakke ned'):airport?'Flyplassen passer! Innkjørselen er ved terminalen.':'Klar til å bygge.';
 $('placement-hint').textContent=hint;$('placement-hint').dataset.error=String(!!err);status(err?hint:airport?'Flyplass · 430 × 100 m':'Ser det riktig ut? Trykk Bygg.');
}
$('find-airport').onclick=()=>{
 if(selected!=='airport'||activeBench||sharedBusy||shared?.pending)return;
 if(!FREE_BUILDING&&city.balance<CATALOG.airport.price){if(pending)updatePreview();status('Mangler '+fmt(CATALOG.airport.price-city.balance)+' kr.');return}
 const site=findAirportSite(city,pending||aim,angle);
 if(!site){status('Fant ingen stor nok ledig plass.');$('placement-hint').textContent='Fant ingen stor nok ledig plass. Prøv et annet område.';return}
 pending=site;angle=site.angle;aim.set(site.x,1,site.z);airportZoom();updatePreview();
};
$('line-reset').onclick=()=>{clearPending();status('Trykk der den nye veien skal begynne.')};
function finishPlacement(o){
 clearPending();
 if(selected==='road'&&o?.kind==='road'){beginLine({x:o.x2,z:o.z2,height:o.h1,snapped:true});status('Veien er bygget! Trykk neste punkt, eller Ny vei.')}
 else status(isLine(selected)?'Bygget! Velg nytt startpunkt.':'Bygget! Trykk et nytt sted.');
}
function tap(e){
 if(airMode()&&vehicleCamera===1&&flightCockpit?.root.visible&&!activeBench){const rect=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),camera);const index=cockpitButtonAt(ray,flightCockpit);if(index!==null){if(index<6)activateFlightSwitch(index);else toggleCockpitExtra(index-6)}return}
 if(mode!=='build'||!selected||activeBench)return;if(localCity&&(!shared?.token||sharedBusy||shared.pending)){status('Åpne Innstillinger for å koble til eller prøve forrige handling igjen.');return}const p=floorAt(e);if(!p)return;
 if(selected==='bulldoze'){const o=hitObject(city,p.x,p.z);if(localCity&&o&&!mayDemolish(shared.snapshot,shared.playerId,o)){status('Du kan bare rive det du har bygget selv.');return}if(o&&confirm('Rive '+CATALOG[o.kind].label.toLowerCase()+'?')){if(localCity){void sharedCommand('demolish',{id:o.id});return}bulldoze(city,o.id);rebuild();save();showStats();status('Revet.')}else if(!o)status('Det er ingenting her å rive.');return}
 if(isLine(selected)){const q=snapLinePoint(city,p,selected,Math.max(8,distance*.035));if(!roadStart){clearPending();beginLine(q);return}pending={kind:selected,x:roadStart.x,z:roadStart.z,x2:q.x,z2:q.z,angle:0};
 if(selected==='road'){
  pending.h0=roadStart.h0;
  pending.h1=q.snapped?(q.height||0):pending.h0;
  $('grade').disabled=q.snapped;
 }}
 else pending={kind:selected,...p,angle};
 updatePreview();
}
let pointer=null;
canvas.addEventListener('pointerdown',e=>{if(pointer||activeBench)return;canvas.setPointerCapture(e.pointerId);pointer={id:e.pointerId,x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,moved:false,orbit:e.button===2||e.shiftKey};});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;if(Math.hypot(e.clientX-pointer.sx,e.clientY-pointer.sy)>7)pointer.moved=true;if(pointer.moved){if(mode==='build'){if(pointer.orbit){yaw-=dx*.006;pitch=THREE.MathUtils.clamp(pitch+dy*.006,.35,1.4)}else{const k=distance/Math.max(200,canvas.clientHeight);aim.x-=dx*k*Math.cos(yaw)+dy*k*Math.sin(yaw);aim.z+=dx*k*Math.sin(yaw)-dy*k*Math.cos(yaw);clampAim()}}else{orbit-=dx*.006;lookPitch=THREE.MathUtils.clamp(lookPitch+dy*.004,airMode()&&vehicleCamera===1?-.65:-.13,airMode()&&vehicleCamera===1?1.22:.6)}}pointer.x=e.clientX;pointer.y=e.clientY});
canvas.addEventListener('pointerup',e=>{if(pointer?.id===e.pointerId){if(!pointer.moved)tap(e);pointer=null}});
for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(pointer?.id===e.pointerId)pointer=null});
canvas.addEventListener('wheel',e=>{e.preventDefault();distance=THREE.MathUtils.clamp(distance*Math.exp(e.deltaY*.001),42,1250)},{passive:false});
for(const el of document.querySelectorAll('[data-kind]'))el.onclick=()=>select(el.dataset.kind);
$('confirm').onclick=()=>{if(!pending)return;if(localCity){void sharedCommand('build',{object:{...pending}});return}const result=place(city,pending);if(!result.ok){updatePreview();return}rebuild();save();showStats();sound.ping();finishPlacement(result.object)};
$('cancel').onclick=()=>{clearPending();selected=null;document.querySelectorAll('[data-kind]').forEach(e=>e.classList.remove('selected'));status('Velg noe å bygge.')};
$('grade').onclick=()=>{if(pending?.kind==='road'){pending.h1=pending.h1?0:LEVEL;updatePreview()}};
$('rotate').onclick=()=>{angle+=Math.PI/4;pending.angle=angle;updatePreview()};
$('orbit-camera').onclick=()=>{yaw+=Math.PI/4};
$('zoom-in').onclick=()=>{distance=Math.max(42,distance*.75)};
$('zoom-out').onclick=()=>{distance=Math.min(1250,distance*1.35)};
$('center').onclick=()=>{if(mode==='build'){aim.set(-650,1,0);distance=180;yaw=.45}else if(movingVehicle()){startVehicle(mode)}else{const safe=safeGroundSpawn(cityIndex,-650,5,mode);if(safe){actor.x=safe.x;actor.z=safe.z;actor.speed=0}}};
function clearKeys(){for(const k in keys)keys[k]=false;document.querySelectorAll('[data-dir]').forEach(e=>e.classList.remove('selected'))}
function startVehicle(m){
 rescueFlight=null;if(rescueModel)rescueModel.visible=false;vehicleCamera=0;cabinState=makeCabinState();cabinUISignature='';$('vehicle-camera').textContent='Kamera: ute';orbit=0;lookPitch=.16;
 if(m==='plane'||m==='jet'){
  cockpitExtras=[false,false,true];const airport=[...runways].sort((a,b)=>Math.hypot(a.x-aim.x,a.z-aim.z)-Math.hypot(b.x-aim.x,b.z-aim.z))[0];
  aircraft=makeAircraft(airport?{...runwaySpawn(airport),jet:m==='jet'}:{x:aim.x,z:aim.z,y:120,jet:m==='jet'});
  $('vehicle-power').value='55';$('autopilot').textContent='Autopilot: av';
  status(airport?'Start flyet med de seks knappene.':'Prøvefly i lufta. Trykk de seks knappene.');
 }else if(m==='boat'||m==='ferry'){boatState=makeWatercraft(aim,lakes,harbors,m==='ferry');$('vehicle-panel').dataset.water=boatState.waterKind;$('vehicle-power').value='0';status((boatState.waterKind==='lake'?'Småbåt i innsjøen. ':boatState.waterKind==='harbor'?'Båt ved havnen. ':'Båt på sjøen. ')+'Gass for fart, piler for styring.')}
 else if(m==='train'){const track=city.objects.find(o=>o.kind==='rail');if(!track)return false;trainState=makeCityTrain(track);status('Hold ↑ eller ↓ for å kjøre på skinnene.')}
 return true;
}
function updateLandingUI(){
 const flying=airMode()&&aircraft&&!aircraft.crashed,landing=flying&&aircraft.landing;
 const available=flying&&aircraft.started===6&&(!aircraft.ground||landing)&&runways.length>0;
 $('land').hidden=!available;$('land').disabled=!!activeBench||!!landing&&landing.phase==='rollout';$('landing-airport').disabled=!!activeBench;
 $('land').textContent=landing?(landing.phase==='rollout'?'Bremser på rullebanen …':'Avbryt landing'):'Land flyet';
 $('landing-target').hidden=!available||runways.length<2||!!landing;
 $('autopilot').disabled=!!activeBench||!!landing;
 if(landing)$('autopilot').textContent='Autopilot: lander';
 const signature=runways.map(o=>o.id).join(',');
 if(landingAirportSignature!==signature){landingAirportSignature=signature;const el=$('landing-airport'),old=el.value;el.replaceChildren(new Option('Nærmeste','nearest'));runways.forEach((o,i)=>el.append(new Option('Flyplass '+(i+1),String(o.id))));if([...el.options].some(o=>o.value===old))el.value=old}
}
$('land').onclick=()=>{
 if(activeBench||!airMode()||!aircraft||aircraft.crashed)return;
 if(aircraft.landing){if(cancelAutoLanding(aircraft)){$('autopilot').textContent='Autopilot: av';updateLandingUI();status('Landingen er avbrutt. Du styrer selv.')}return}
 const wanted=$('landing-airport').value,airport=runways.find(o=>String(o.id)===wanted)||[...runways].sort((a,b)=>Math.hypot(a.x-aircraft.x,a.z-aircraft.z)-Math.hypot(b.x-aircraft.x,b.z-aircraft.z))[0];
 if(beginAutoLanding(aircraft,airport)){vehicleCamera=0;orbit=0;clearKeys();$('vehicle-camera').textContent='Kamera: ute';updateSwitches();status('Flyet lander automatisk på flyplassen.')}
};
function updateSwitches(){
 const visible=airMode()&&aircraft.started<6&&!aircraft.crashed;$('switches').hidden=!visible;$('cockpit-extras').hidden=!(airMode()&&vehicleCamera===1&&!aircraft.crashed);for(const [i,b] of [...$('cockpit-extras').children].entries()){b.disabled=!!activeBench;b.setAttribute('aria-pressed',String(cockpitExtras[i]));b.classList.toggle('selected',cockpitExtras[i])}
 if(airMode())for(const [i,b] of [...$('switches').children].entries()){b.disabled=!!activeBench||i!==aircraft.started;b.classList.toggle('selected',i<aircraft.started)}
 $('rescue').hidden=!(airMode()&&aircraft.crashed);$('rescue').disabled=!!activeBench||!!rescueFlight;$('rescue').textContent=rescueFlight?'Bergingsfly på vei …':'Ring gratis bergingsfly';$('vehicle-camera').disabled=!!activeBench||!!rescueFlight||(airMode()&&aircraft.crashed);syncCabinUI();updateLandingUI();
}
function activateFlightSwitch(i){if(activeBench||!airMode()||!aircraft||!aircraftSwitch(aircraft,i))return;updateSwitches();if(aircraft.started===6)status('Fly! Piler styrer. Gass gir fart.')}
function toggleCockpitExtra(i){if(activeBench||!airMode()||vehicleCamera!==1||aircraft?.crashed||i<0||i>=COCKPIT_EXTRAS.length)return;cockpitExtras[i]=!cockpitExtras[i];updateSwitches();status(COCKPIT_EXTRAS[i]+': '+(cockpitExtras[i]?'på':'av'))}
for(const [i,label] of FLIGHT_BUTTONS.entries()){const b=document.createElement('button');b.textContent=(i+1)+' '+label;b.onclick=()=>activateFlightSwitch(i);$('switches').append(b)}
for(const [i,label] of COCKPIT_EXTRAS.entries()){const b=document.createElement('button');b.textContent=label;b.onclick=()=>toggleCockpitExtra(i);$('cockpit-extras').append(b)}
$('autopilot').onclick=()=>{if(vehicleCamera===3)return;if(!aircraft||aircraft.started!==6||aircraft.crashed||aircraft.landing)return;aircraft.autopilot=!aircraft.autopilot;$('autopilot').textContent='Autopilot: '+(aircraft.autopilot?'på':'av')};
$('rescue').onclick=()=>{if(!airMode()||!aircraft?.crashed||rescueFlight)return;const airport=[...runways].sort((a,b)=>Math.hypot(a.x-aircraft.x,a.z-aircraft.z)-Math.hypot(b.x-aircraft.x,b.z-aircraft.z))[0];rescueFlight=makeRescueFlight(aircraft,airport);if(!rescueModel){rescueModel=aircraftModel(false,'rescue');scene.add(rescueModel)}updateSwitches();status('Bergingsflyet er på vei!')};
$('vehicle-camera').onclick=()=>{vehicleCamera=(vehicleCamera+1)%(mode==='plane'&&aircraft.started===6&&!aircraft.crashed?4:3);orbit=0;lookPitch=.16;$('vehicle-camera').textContent=['Kamera: ute','Kamera: inne','Kamera: side','Kabin'][vehicleCamera];if(vehicleCamera===3){aircraft.autopilot=true;$('autopilot').textContent='Autopilot: på';status('Gå i midtgangen. Toalettet er bakerst.')}updateSwitches()};
function syncCabinUI(){
 const visible=mode==='plane'&&vehicleCamera===3&&!aircraft?.crashed&&!activeBench,actions=visible?cabinActions(cabinState):{toilet:false,seat:false};
 const signature=[visible,actions.toilet,actions.seat,cabinState.place,cockpitExtras[0],cockpitExtras[1]].join(',');
 if(signature===cabinUISignature)return;cabinUISignature=signature;
 $('toilet').hidden=!actions.toilet;$('cabin-seat').hidden=!actions.seat;
 $('toilet').textContent=cabinState.place==='toilet'?'Tilbake til midtgangen':'Bruk toalettet';
 $('cabin-seat').textContent=cabinState.place==='seat'?'Reis deg':'Sett deg';
 canvas.dataset.cabinPlace=visible?cabinState.place:'';canvas.dataset.cabinLight=visible?String(cockpitExtras[0]):'';
 canvas.dataset.cabinBelt=visible?String(cockpitExtras[1]):'';
}
$('toilet').onclick=()=>{if(mode!=='plane'||vehicleCamera!==3||aircraft?.crashed||activeBench||!useCabinToilet(cabinState))return;clearKeys();orbit=cabinState.place==='toilet'?Math.PI:0;lookPitch=.16;syncCabinUI();status(cabinState.place==='toilet'?'Du er på toalettet. Flyet flyr selv.':'Tilbake i midtgangen.')};
$('cabin-seat').onclick=()=>{if(mode!=='plane'||vehicleCamera!==3||aircraft?.crashed||activeBench||!useCabinSeat(cabinState))return;clearKeys();orbit=0;lookPitch=.16;syncCabinUI();status(cabinState.place==='seat'?'Du sitter ved vinduet. Flyet flyr selv.':'Du kan gå videre i kabinen.')};
function setMode(m){
 if(m===mode)return;
 if(m==='train'&&!city.objects.some(o=>o.kind==='rail')){status('Bygg skinner før du kjører tog.');$('vehicles').value='';return}
 if(m==='walk'||m==='drive'){
  const origin=mode==='build'?aim:mode==='train'&&trainState?trainState:airMode()&&aircraft?.ground?aircraft:waterMode()&&boatState&&boatState.x<=LAND.maxX+100?boatState:actor;
  const safe=safeGroundSpawn(cityIndex,origin.x,origin.z,m);
  if(!safe){status('Ikke plass her. Velg et åpent område.');return}
  actor.x=safe.x;actor.z=safe.z;actor.speed=0;
 }else if(mode==='build'&&m!=='build'){actor.x=aim.x;actor.z=aim.z;actor.speed=0}
 else if(m==='build'&&!movingVehicle())aim.set(actor.x,1,actor.z);
 rescueFlight=null;if(rescueModel)rescueModel.visible=false;$('vehicle-camera').disabled=false;clearPending();clearKeys();
 if(m==='boat'||m==='ferry'||m==='plane'||m==='jet'||m==='train')startVehicle(m);
 mode=m;orbit=0;if(m==='drive'){vehicleCamera=0;$('vehicle-camera').textContent='Kamera: ute'}for(const n of ['build','walk','drive'])$(n+'-mode').classList.toggle('selected',n===mode);$('vehicles').value=movingVehicle()?m:'';
 $('toolbox').hidden=mode!=='build';$('movement').hidden=mode==='build';
 $('orbit-camera').hidden=$('zoom-in').hidden=$('zoom-out').hidden=mode!=='build';
 $('navigation').hidden=movingVehicle();$('vehicle-panel').hidden=!movingVehicle()&&mode!=='drive';$('vehicle-throttle').hidden=mode==='train'||mode==='drive';$('car-type-control').hidden=mode!=='drive';$('switches').hidden=true;$('cockpit-extras').hidden=true;$('rescue').hidden=true;$('toilet').hidden=true;$('cabin-seat').hidden=true;syncCabinUI();$('autopilot').hidden=!airMode();$('land').hidden=true;$('landing-target').hidden=true;
 if(movingVehicle())updateSwitches();
 else status(m==='build'?'Velg noe å bygge.':m==='walk'?'Bruk pilene for å gå. Dra for å se rundt.':'Hold ↑ for å kjøre. Bruk ← og → for å svinge.');
}
for(const m of ['build','walk','drive'])$(m+'-mode').onclick=()=>setMode(m);
$('vehicles').onchange=()=>{if($('vehicles').value)setMode($('vehicles').value)};
for(const el of document.querySelectorAll('[data-dir]')){const k=el.dataset.dir;el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);keys[k]=true;el.classList.add('selected')});for(const n of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,()=>{keys[k]=false;el.classList.remove('selected')})}
const map={ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',w:'up',s:'down',a:'left',d:'right'};
window.addEventListener('keydown',e=>{if(map[e.key]&&$('menu').hidden&&!['INPUT','SELECT'].includes(document.activeElement.tagName)){e.preventDefault();keys[map[e.key]]=true}});
window.addEventListener('keyup',e=>{if(map[e.key])keys[map[e.key]]=false});window.addEventListener('blur',clearKeys);
function move(dt){
 if(airMode()){if(rescueFlight){stepRescueFlight(rescueFlight,dt);if(rescueFlight.done){startVehicle(mode);updateSwitches();status('Bergingsflyet kom frem. Nytt fly er klart!')}return}const wasCrashed=aircraft.crashed,wasGround=aircraft.ground,wasLanding=!!aircraft.landing;
  if(vehicleCamera===3){aircraft.autopilot=true;stepCabin(cabinState,keys,dt);syncCabinUI();stepAircraft(aircraft,{up:false,down:false,left:false,right:false},+$('vehicle-power').value,dt,runways)}else stepAircraft(aircraft,keys,+$('vehicle-power').value,dt,runways);
  if(!wasCrashed&&aircraft.crashed){vehicleCamera=0;orbit=0;$('vehicle-camera').textContent='Kamera: ute';$('autopilot').textContent='Autopilot: av';updateSwitches();status('Flyets front er skadet. Ring et gratis bergingsfly.')}else if((!wasGround||wasLanding)&&aircraft.ground&&!aircraft.crashed&&!aircraft.landing){vehicleCamera=0;$('vehicle-camera').textContent='Kamera: ute';$('autopilot').textContent='Autopilot: av';updateSwitches();status('Trygg landing! Start flyet på nytt når du vil.')}else if(wasLanding&&!aircraft.landing){$('autopilot').textContent='Autopilot: av';updateLandingUI();status('Landingen er avbrutt. Du styrer selv.')}return}
 if(waterMode()){if(!canBoatNavigate(boatState.x,boatState.z)){startVehicle(mode);status('Båten er flyttet til trygt vann.');return}stepBoat(boatState,keys,+$('vehicle-power').value*(mode==='ferry'?.7:1),dt,canBoatNavigate);return}
 if(mode==='train'){if(!railGraph.byId.has(trainState.trackId)){if(tracks.length){startVehicle('train');status('Toget er flyttet til et gyldig spor.')}else{actor.x=trainState.x;actor.z=trainState.z;actor.heading=trainState.yaw;setMode('walk');status('Togsporet er fjernet. Bygg nye skinner.')}return}stepTrainNetwork(trainState,railGraph,keys,dt);return}
 if(mode==='build'){const f=(+keys.up)-(+keys.down),r=(+keys.right)-(+keys.left);aim.x+=(r*Math.cos(yaw)-f*Math.sin(yaw))*dt*distance;aim.z+=(-r*Math.sin(yaw)-f*Math.cos(yaw))*dt*distance;clampAim();return}
 stepGround(actor,keys,mode,dt,cityIndex);
 poseAvatar(avatarModel,performance.now()/110,mode==='walk'?Math.min(.6,Math.abs(actor.speed)*.14):0);
}
$('settings').onclick=()=>{clearKeys();$('menu').hidden=false};$('close-menu').onclick=()=>{$('menu').hidden=true};
$('quality').onchange=()=>{quality=$('quality').value;scale={low:.65,medium:.9,high:1.25,auto:initialScale()}[quality];resize()};
$('weather').onclick=()=>{weather=(weather+1)%5;const colors=['#b0d6e3','#152b45','#879ca7','#758f9f','#b7cbd2'];scene.background.set(colors[weather]);scene.fog.color.set(colors[weather]);ambient.intensity=[1.95,.65,1.4,1.3,1.8][weather];sun.intensity=[2.35,.2,.65,.4,.8][weather];particleMat.size=weather===3?.75:1.5;$('weather').textContent='Vær: '+['sol','natt','overskyet','regn','snø'][weather]};
$('explore-grant').onclick=()=>{if(FREE_BUILDING||localCity||originalCity||activeBench||!storageOK||!grantExploration(city))return;save();showStats();$('menu').hidden=true;status('100 millioner ekstra! Bygg og utforsk.');sound.ping()};
$('export-city').onclick=()=>{if(localCity){alert('Fellesbyen kan ikke eksporteres her.');return}if(originalCity){alert('Testbyen lagres ikke. Gå tilbake til din egen by først.');return}const url=URL.createObjectURL(new Blob([JSON.stringify(city,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='ludd-city.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)};
$('import-city').onchange=async e=>{if(localCity){e.target.value='';return}if(originalCity){alert('Gå tilbake til din egen by først.');e.target.value='';return}const f=e.target.files[0];if(!f)return;if(f.size>2000000){alert('Filen er for stor.');return}const imported=parseCity(await f.text());if(!imported){alert('Dette er ikke en gyldig byfil.');return}if(!localCity&&confirm('Erstatte byen med den lagrede byen?')){setMode('build');city=imported;storageOK=true;rebuild();showStats();save();clearPending();$('menu').hidden=true}e.target.value=''};
$('clear-city').onclick=()=>{if(localCity)return;if(originalCity){alert('Gå tilbake til din egen by først.');return}if(confirm('Slette den lokale byen og starte på nytt?')){setMode('build');city=newCity();storageOK=true;rebuild();showStats();save();clearPending();$('menu').hidden=true}};
$('demo-city').onclick=()=>{
 if(localCity)return;
 if(originalCity){setMode('build');city=originalCity;originalCity=null;aim.set(-650,1,0);distance=180;$('demo-city').textContent='Prøv stor testby';$('save-label').textContent=storageOK?'Lagret på enheten':'Kun i denne økten'}
 else{save();originalCity=city;city=makeDemoCity();setMode('build');aim.set(-900,1,-30);distance=550;$('demo-city').textContent='Tilbake til min by';$('save-label').textContent='Testby – ikke lagret'}
 clearPending();selected=null;document.querySelectorAll('[data-kind]').forEach(e=>e.classList.remove('selected'));rebuild();showStats();$('menu').hidden=true;status(originalCity?'Testby med 200 boliger. Prøv fly og bil.':'Tilbake i din egen by.');
};
function lockBench(lock){
 for(const element of document.querySelectorAll('.modebar button,.modebar select,#settings,#vehicle-panel button,#vehicle-panel input,#vehicle-panel select,#movement button'))element.disabled=lock;
 $('bench-cancel').hidden=!lock;
}
function stopBench(message){activeBench=null;lockBench(false);status(message)}
$('bench-cancel').onclick=()=>stopBench('Test avbrutt.');
$('start-bench').onclick=()=>{
 if(localCity)return;
 if(!originalCity){save();originalCity=city}
 city=makeDemoCity();rebuild();showStats();clearPending();selected=null;aim.set(-900,1,0);setMode('build');setMode('plane');aircraft.started=6;
 vehicleCamera=0;orbit=0;$('demo-city').textContent='Tilbake til min by';$('save-label').textContent='Testby – ikke lagret';$('menu').hidden=true;$('export-bench').hidden=true;benchReport=null;
 const t=performance.now();last=t;frameWindowReset();activeBench={start:t,frames:[],maxCalls:0,maxTriangles:0,quality,scales:new Set()};lockBench(true);updateSwitches();status('Varmer opp i 5 sekunder …');
};
// Shared mode is enabled only by an explicitly configured build. Never read an API URL
// from a query string or local storage; player credentials must not be sent to arbitrary hosts.
function updateSharedUI(message){
 if(!shared)return;
 const online=!!shared.token&&!!shared.snapshot, joined=!!localCity;
 $('shared-state').textContent=message||(joined?(online?'Tilkoblet fellesbyen':'Frakoblet – logg inn på nytt'):'Spill på flere enheter');
 $('shared-login').hidden=online;$('shared-leave').hidden=!joined;$('shared-leave').disabled=sharedBusy;
 $('shared-retry').hidden=!shared.pending;$('shared-retry').disabled=sharedBusy;
 $('shared-members').hidden=!online;$('peer-controls').hidden=!(peerSession&&online);
 for(const el of $('shared-login').elements)el.disabled=sharedBusy;
 for(const id of ['demo-city','start-bench','clear-city','export-city','import-city'])$(id).disabled=joined||sharedBusy;
 const me=shared.snapshot?.members.find(m=>m.id===shared.playerId);
 if(me){
  $('shared-role').textContent=me.role==='mayor'?'Du er ordfører':'Du er bybygger';
  $('shared-wallet').textContent=FREE_BUILDING?'Fri bygging · Din lønn: '+fmt(me.wallet)+' kr':'Dine penger: '+fmt(me.wallet)+' kr';
  const players=$('shared-player-list'),recipient=$('shared-recipient'),old=recipient.value;players.replaceChildren();recipient.replaceChildren();
  for(const [i,m] of shared.snapshot.members.entries()){
   const name=typeof m.nickname==='string'?m.nickname:'Spiller '+(i+1),li=document.createElement('li');li.textContent=name+(m.id===me.id?' (deg)':'')+(m.role==='mayor'?' · Ordfører':'');players.append(li);
   if(m.id!==me.id){const option=document.createElement('option');option.value=m.id;option.textContent=name;recipient.append(option)}
  }
  if([...recipient.options].some(o=>o.value===old))recipient.value=old;
  $('shared-pay').hidden=me.role!=='mayor'||!recipient.options.length;
  for(const el of $('shared-pay').elements)el.disabled=sharedBusy||!!shared.pending;
 }
 if(joined)$('save-label').textContent=online?'Fellesby · serverlagring':'Fellesby · frakoblet';
 if(localCity&&pending)$('confirm').disabled=!!checkPlacement(city,pending)||!online||sharedBusy||!!shared.pending;
}
function applySharedSnapshot(snapshot){
 const first=!localCity;if(first){save();localCity=city;setMode('build');clearPending()}
 const changed=first||JSON.stringify(city.objects)!==JSON.stringify(snapshot.city.objects);
 city=snapshot.city;
 if(changed)rebuild();showStats();updateSharedUI();
}
async function sharedCommand(type,fields){
 if(!localCity||!shared?.token||sharedBusy||shared.pending){status('Vent på tilkobling eller prøv forrige handling igjen i Innstillinger.');return}
 sharedBusy=true;updateSharedUI('Sender handling …');
 try{await shared.command(type,fields);sound.ping();if(type==='build')finishPlacement(fields.object);else{clearPending();status(type==='demolish'?'Revet.':'Lønn sendt.')}updateSharedUI('Lagret i fellesbyen.')}
 catch(e){status(shared.pending?'Handlingen kan ha kommet frem. Prøv samme handling igjen i Innstillinger.':sharedError(e));updateSharedUI(shared.pending?'Kontroller handlingen med Prøv igjen.':sharedError(e))}
 finally{sharedBusy=false;updateSharedUI($('shared-state').textContent)}
}
// Remote movement is display-only. Reuse the existing vehicle buffers instead
// of downloading extra assets or colliding with delayed remote avatars.
function localPeerPose(){
 if(airMode()&&aircraft)return {mode,x:aircraft.x,y:aircraft.y,z:aircraft.z,yaw:aircraft.yaw};
 if(waterMode()&&boatState)return {mode,x:boatState.x,y:boatState.y??-.6,z:boatState.z,yaw:boatState.yaw};
 if(mode==='train'&&trainState)return {mode,x:trainState.x,y:1,z:trainState.z,yaw:trainState.yaw};
 return {mode:mode==='drive'?'drive':'walk',x:actor.x,y:1+roadHeight(cityIndex,actor.x,actor.z),z:actor.z,yaw:actor.heading,look:mode==='drive'?CAR_TYPES.indexOf(carKind):avatarLook};
}
function removePeerVisual(p){scene.remove(p.model);if(p.avatar)disposeAvatar(p.avatar)}
function clearPeerVisuals(){
 for(const p of peerVisuals.values())removePeerVisual(p);
 peerVisuals.clear();if(canvas.dataset.remoteVisible!=='0')canvas.dataset.remoteVisible='0';canvas.dataset.remoteModes='';canvas.dataset.remoteLooks='';
}
function drawPeerVisuals(now){
 if(!peerSession?.mesh||!localCity||!shared?.token){if(peerVisuals.size)clearPeerVisuals();return}
 peerSession.publish(localPeerPose());
 const poses=peerSession.samples(now),live=new Set(),models={boat,ferry,train,plane:passengerPlane,jet:jetPlane};
 let visible=0;const visibleModes=[];
 for(const pose of poses){
  live.add(pose.id);let remote=peerVisuals.get(pose.id);
  const look=pose.look??0;
  if(!remote||remote.mode!==pose.mode||pose.mode==='drive'&&remote.look!==look){
   if(remote)removePeerVisual(remote);
   let model,playerAvatar=null;
   if(pose.mode==='walk'){playerAvatar=createAvatar(look);model=playerAvatar.root}
   else{const template=pose.mode==='drive'?getCarModel(CAR_TYPES[look]||'city'):models[pose.mode];if(!template)continue;model=template.clone(true)}
   scene.add(model);remote={mode:pose.mode,look,model,avatar:playerAvatar,lastX:pose.x,lastZ:pose.z};peerVisuals.set(pose.id,remote);
  }
  if(remote.avatar){applyAvatarStyle(remote.avatar,look);const moved=Math.hypot(pose.x-remote.lastX,pose.z-remote.lastZ)>.002;poseAvatar(remote.avatar,now/110,moved?.48:0);remote.lastX=pose.x;remote.lastZ=pose.z;remote.look=look}
  remote.model.position.set(pose.x,pose.y,pose.z);remote.model.rotation.set(pose.mode==='drive'?roadPitch(cityIndex,{x:pose.x,z:pose.z,heading:pose.yaw}):0,pose.yaw,0,'YXZ');
  remote.model.visible=camera.position.distanceToSquared(remote.model.position)<850*850;
  if(remote.model.visible){visible++;visibleModes.push(pose.mode)}
 }
 for(const [id,p] of peerVisuals)if(!live.has(id)){removePeerVisual(p);peerVisuals.delete(id)}
 const looks=[...peerVisuals.values()].filter(p=>p.model.visible&&(p.mode==='walk'||p.mode==='drive')).map(p=>p.mode+':'+p.look).sort().join(',');if(canvas.dataset.remoteLooks!==looks)canvas.dataset.remoteLooks=looks;
 const count=String(visible),modes=visibleModes.sort().join(',');if(canvas.dataset.remoteVisible!==count)canvas.dataset.remoteVisible=count;if(canvas.dataset.remoteModes!==modes)canvas.dataset.remoteModes=modes;
}
function peerUI(state,count){
 const message={idle:'Spillere: ikke tilkoblet',connecting:'Kobler til spillere …',connected:'Andre spillere tilkoblet: '+count,offline:'Kunne ikke koble til spillere.',network:'Nettverket er ustabilt. Prøver igjen.',rejoin:'Koble til på nytt for å møte spillere.'}[state]||'Spillere: ikke tilkoblet';
 $('peer-state').textContent=message;
 $('peer-connect').textContent=peerSession?.mesh?'Koble fra spillere':'Koble til spillere';
 $('peer-connect').disabled=state==='connecting';
}
function initShared(){
 const base=import.meta.env.VITE_LUDD_API_BASE;if(!base)return;
 try{shared=new SharedCityClient(base,{validate:validSharedSnapshot,onSnapshot:applySharedSnapshot,onState:s=>{if(s==='offline'){if(peerSession)void peerSession.disconnect(false);if(localCity)updateSharedUI('Frakoblet – logg inn på nytt.')}}})}catch{return}
 if(import.meta.env.VITE_LUDD_ENABLE_PEERS==='1'){
  peerSession=new PeerSession({client:shared,onState:peerUI});
  $('peer-connect').onclick=()=>{if(peerSession.mesh){void peerSession.disconnect();clearPeerVisuals()}else void peerSession.connect()};
  setInterval(()=>{if(!document.hidden&&localCity&&shared.token&&peerSession.mesh)void peerSession.pollOnce()},2000);
 }
 $('shared-panel').hidden=false;
 $('shared-login').onsubmit=async e=>{
  e.preventDefault();if(sharedBusy)return;if(originalCity||activeBench){updateSharedUI('Gå tilbake til din lokale by først.');return;}
  sharedBusy=true;const code=$('shared-code').value;$('shared-code').value='';updateSharedUI('Logger inn …');
  try{await shared.login($('shared-city-id').value.trim(),$('shared-nick').value.trim(),code);setMode('build');clearPending();$('menu').hidden=true;status('Velkommen til fellesbyen!');updateSharedUI('Tilkoblet fellesbyen.');if(peerSession)void peerSession.connect()}
  catch(e){updateSharedUI(sharedError(e))}
  finally{sharedBusy=false;updateSharedUI($('shared-state').textContent)}
 };
 $('shared-pay').onsubmit=e=>{e.preventDefault();void sharedCommand('pay',{memberId:$('shared-recipient').value,amount:Number($('shared-amount').value)})};
 $('shared-retry').onclick=async()=>{if(sharedBusy||!shared.pending)return;sharedBusy=true;updateSharedUI('Kontrollerer handling …');
  try{await shared.retry();clearPending();updateSharedUI('Handlingen er lagret.');status('Handlingen er lagret.')}catch(e){updateSharedUI(sharedError(e))}
  finally{sharedBusy=false;updateSharedUI($('shared-state').textContent)}};
 $('shared-leave').onclick=()=>{if(sharedBusy||!localCity)return;if(shared.pending&&!confirm('En handling kan fortsatt bli lagret på serveren. Gå tilbake til lokal by?'))return;
  if(peerSession){void peerSession.disconnect();clearPeerVisuals()}void shared.signOut();setMode('build');city=localCity;localCity=null;clearPending();rebuild();showStats();save();updateSharedUI();status('Tilbake i din lokale by.')};
 setInterval(async()=>{if(document.hidden||!localCity||!shared.token||sharedBusy||shared.pending||sharedPolling)return;
  sharedPolling=true;try{await shared.heartbeat();updateSharedUI()}catch(e){if(localCity)updateSharedUI(sharedError(e))}
  finally{sharedPolling=false}},6000);
 updateSharedUI();
}
function frameWindowReset(){frames=[];statsAt=adjustAt=performance.now();accum=0}
function finishBench(){
 const b=activeBench,summary=summarize(b.frames);if(!summary){stopBench('Ingen gyldige bilder målt. Prøv igjen.');return}
 const pass=summary&&summary.averageFps>=30&&summary.p95FrameMs<=40&&summary.over50ms<=b.frames.length*.05&&b.maxCalls<=100&&b.maxTriangles<=150000;
 benchReport={...benchmarkMetadata(screen,canvas,devicePixelRatio),version:'0.3.4',route:'city-demo-ellipse-v1',durationSeconds:60,date:new Date().toISOString(),objects:city.objects.length,residences:200,quality:b.quality,scales:[...b.scales],...summary,maxDrawCalls:b.maxCalls,maxTriangles:b.maxTriangles,performanceTargetMet:!!pass};
 $('export-bench').hidden=false;$('metrics').textContent=(pass?'Målet nådd':'Målet ikke nådd')+' · '+summary.averageFps+' FPS · p95 '+summary.p95FrameMs+' ms';
 stopBench((pass?'Målet nådd! ':'Målet ikke nådd. ')+summary.averageFps+' FPS, p95 '+summary.p95FrameMs+' ms. Rapport i innstillinger.');
}
$('export-bench').onclick=()=>{if(!benchReport)return;const url=URL.createObjectURL(new Blob([JSON.stringify(benchReport,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='ludd-city-ytelsestest.json';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000)};
let last=performance.now(),statsAt=last,adjustAt=last,saveAt=last,frames=[],accum=0,contextLost=false;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&activeBench)stopBench('Test avbrutt: siden gikk i bakgrunnen.');last=performance.now();accum=0;clearKeys();if(document.hidden){save();sound.update(0,false)}});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();contextLost=true;if(activeBench)stopBench('Test avbrutt: grafikken stoppet.');save();status('Grafikken stoppet. Last siden på nytt.')});
if(!storageOK)$('save-label').textContent='Lagring utilgjengelig';
rebuild();showStats();view();initShared();
function frame(now){requestAnimationFrame(frame);const raw=now-last;last=now;if(document.hidden||contextLost)return;
 if(raw>0)frames.push(raw);if(activeBench){const t=(now-activeBench.start)/1000-5;const pose=benchmarkPose(t);Object.assign(aircraft,pose,{y:90+55*Math.sin(t*Math.PI/30),started:6});accum=0}else if($('menu').hidden){accum+=Math.min(raw/1000,.15);let steps=0;while(accum>=1/60&&steps++<9){move(1/60);accum-=1/60}if(!localCity&&tickCity(city,Math.min(raw/1000,.25))){showStats();save()}}
 view();if(peerSession)drawPeerVisuals(now);
 const detail=detailRange(scale);
 for(const batch of buildGroup.children)if(batch.userData.detail){
  batch.visible=camera.position.y<detail.height&&batch.boundingSphere.center.distanceToSquared(camera.position)<(detail.distance+batch.boundingSphere.radius)**2;
 }
 updateWeather(Math.min(raw/1000,.1));sceneryView.update(weather);renderer.render(scene,camera);
 if(activeBench){const b=activeBench,elapsed=(now-b.start)/1000;
  if(elapsed>=5){const interval=Math.min(now,b.start+65000)-Math.max(now-raw,b.start+5000);if(interval>0)b.frames.push(interval);b.maxCalls=Math.max(b.maxCalls,renderer.info.render.calls);b.maxTriangles=Math.max(b.maxTriangles,renderer.info.render.triangles);b.scales.add(scale);const sec=Math.min(60,Math.floor(elapsed-5));if(sec!==b.lastSec){b.lastSec=sec;status('Måler testbyen · '+sec+'/60 sek.')}if(elapsed>=65)finishBench()}
 }
 if(now-statsAt>=1000){const sndSpeed=airMode()?aircraft.speed:waterMode()?boatState.speed:mode==='train'?trainState.speed:mode==='drive'?actor.speed:0;sound.update(sndSpeed,!activeBench&&Math.abs(sndSpeed)>.2&&$('menu').hidden);if(movingVehicle()||mode==='drive'){const speed=sndSpeed;$('vehicle-speed').textContent=fmt(Math.abs(speed)*3.6)+' km/t'+(airMode()?' · '+fmt(aircraft.y)+' m':'');if(movingVehicle())updateSwitches();if(airMode()&&aircraft.crashed&&!rescueFlight)status('Flyet trenger berging.')}const summary=summarize(frames);$('fps').textContent=(summary?Math.round(summary.averageFps):'–')+' FPS';$('metrics').textContent=city.objects.length+' bygg · '+renderer.info.render.calls+' tegnekall · '+fmt(renderer.info.render.triangles)+' trekanter · '+canvas.width+' × '+canvas.height;
 if(quality==='auto'&&now-adjustAt>2500){const next=adaptScale(scale,summary);if(next!==scale){scale=next;resize()}if(!activeBench&&summary&&now-savedAt>15000){rememberScale(scale);savedAt=now}
 adjustAt=now}frames=[];statsAt=now}
 if(now-saveAt>15000){save();saveAt=now}
}
requestAnimationFrame(frame);
