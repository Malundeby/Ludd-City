import test from 'node:test';
import assert from 'node:assert/strict';
import {makeAircraft,aircraftSwitch,stepAircraft,makeBoat,stepBoat,makeTrain,stepTrain} from '../src/transport.js';
import {newCity,place,cost} from '../src/city-state.js';
const keys={up:false,down:false,left:false,right:false};
test('six start switches, fixed step flight, self levelling',()=>{let s=makeAircraft();assert.equal(aircraftSwitch(s,2),false);stepAircraft(s,keys,55);assert.equal(s.speed,0);for(let i=0;i<6;i++)assert.ok(aircraftSwitch(s,i));for(let i=0;i<120;i++)stepAircraft(s,{...keys,up:true,left:true},55);assert.ok(s.speed>30);assert.ok(s.pitch>.2);for(let i=0;i<300;i++)stepAircraft(s,keys,55);assert.ok(Math.abs(s.pitch)<.01);assert.ok(Math.abs(s.roll)<.01)});
test('ground takeoff, crash and rescue state',()=>{let s=makeAircraft({y:4});for(let i=0;i<6;i++)aircraftSwitch(s,i);for(let i=0;i<600;i++)stepAircraft(s,keys,80);assert.ok(s.y>4);s.y=4.1;s.pitch=-.35;s.speed=90;stepAircraft(s,{...keys,down:true},80);assert.equal(s.crashed,true);assert.equal(s.speed,0);assert.equal(makeAircraft().crashed,false)});
test('boat stays in water and train stays on built track',()=>{const boat=makeBoat();boat.x=691;boat.yaw=Math.PI/2;for(let i=0;i<600;i++)stepBoat(boat,keys,100);assert.ok(boat.x>=690);const c=newCity(),rail={kind:'rail',x:0,z:0,x2:100,z2:0};assert.equal(cost(rail),35000);const {object}=place(c,rail);const train=makeTrain(object);for(let i=0;i<1000;i++)stepTrain(train,object,{...keys,up:true});assert.equal(train.x,100);assert.equal(train.z,0);assert.equal(train.speed,0)});
import {aircraftModel,boatModel,trainModel,cabinModel} from '../src/vehicle-meshes.js';
test('vehicle geometry is merged into a small number of material batches',()=>{
 for(const m of [aircraftModel(),aircraftModel(true),boatModel(),trainModel(),cabinModel()]){
  assert.ok(m.children.length>0&&m.children.length<12);
  for(const child of m.children){assert.ok(child.geometry.attributes.position.count>0);assert.ok(child.geometry.boundingSphere.radius>0)}
 }
});
import {stepTrainNetwork} from '../src/transport.js';
import {ferryModel} from '../src/vehicle-meshes.js';
test('train continues over connected rails and stops at end',()=>{
 const tracks=[{id:1,x:0,z:0,x2:40,z2:0},{id:2,x:40,z:0,x2:80,z2:0}];
 const s=makeTrain(tracks[0]);for(let i=0;i<1000;i++)stepTrainNetwork(s,tracks,{...keys,up:true});
 assert.equal(s.trackId,2);assert.equal(s.x,80);assert.equal(s.speed,0);
 for(let i=0;i<1000;i++)stepTrainNetwork(s,tracks,{...keys,down:true});assert.equal(s.trackId,1);assert.equal(s.x,0);
 assert.ok(ferryModel().children.length<12);
});

import {runwaySpawn,runwayUnder,canTouchDown,makeRescueFlight,stepRescueFlight} from '../src/transport.js';
test('rotated runways accept aligned arcade landings, reject water and sideways approach',()=>{
 const runway={x:100,z:200,angle:Math.PI/2};
 const spawn=runwaySpawn(runway);assert.ok(Math.abs(spawn.x-250)<.001);assert.ok(Math.abs(spawn.z-200)<.001);
 assert.equal(runwayUnder(spawn,[runway]),runway);
 assert.equal(runwayUnder({...spawn,yaw:Math.PI*1.5},[runway]),runway);
 assert.equal(runwayUnder({...spawn,yaw:0},[runway]),null);
 assert.equal(runwayUnder({...spawn,z:260},[runway]),null);
 assert.equal(canTouchDown({...spawn,speed:48,pitch:-.27},[runway]),true);
 assert.equal(canTouchDown({...spawn,speed:80,pitch:0},[runway]),false);
 assert.equal(canTouchDown({x:900,z:0,speed:20,pitch:0},[]),false);
 const s=makeAircraft({x:runway.x,z:runway.z,y:4.1,yaw:runway.angle});
 // This fixture starts airborne just above the runway.
 s.ground=false;s.started=6;s.speed=35;s.pitch=-.2;
 stepAircraft(s,{...keys,down:true},0,1/60,[runway]);
 assert.ok(s.ground&&!s.crashed);assert.equal(s.started,0);
});
test('rescue flyover completes in fixed time and does not mutate crashed player state',()=>{
 const crashed=makeAircraft({x:-300,z:200,y:4});crashed.crashed=true;
 const a=makeRescueFlight(crashed,{x:-800,z:700}),b=makeRescueFlight(crashed,{x:-800,z:700});
 assert.equal(makeRescueFlight(makeAircraft()),null);
 assert.ok(a.duration>=4&&a.duration<=9);
 for(let i=0;i<20;i++)stepRescueFlight(a,1/60);assert.equal(a.done,false);
 for(let i=0;i<600;i++)stepRescueFlight(a,1/60);
 for(let i=0;i<10;i++)stepRescueFlight(b,.01);assert.equal(b.done,false);
 assert.ok(a.done);assert.equal(a.x,a.toX);assert.equal(a.z,a.toZ);assert.ok(crashed.crashed);assert.equal(crashed.x,-300);
 for(const model of [aircraftModel(false,'damaged'),aircraftModel(true,'damaged'),aircraftModel(false,'rescue')]){
  assert.ok(model.children.length>0&&model.children.length<12);
  assert.ok(model.children.every(x=>x.geometry.attributes.position.count>0));
 }
});

import {makeWatercraft,canNavigateWater} from '../src/transport.js';
test('smallboat spawns in a rotated lake, stays inside the shoreline and cannot cross land',()=>{
 const lake={id:7,kind:'lake',x:-650,z:100,angle:Math.PI/2},lake2={id:8,kind:'lake',x:-1500,z:-500,angle:0};
 const s=makeWatercraft({x:-651,z:101},[lake,lake2],[],false);
 assert.equal(s.waterId,7);assert.equal(s.waterKind,'lake');assert.equal(s.y,1.55);
 const nav=(x,z)=>canNavigateWater(s,x,z,[lake,lake2],[]);
 assert.ok(nav(s.x,s.z));assert.equal(nav(lake.x+30,lake.z),false);assert.equal(nav(lake.x,lake.z+30),true);
 let moved=false;for(let i=0;i<600;i++){stepBoat(s,keys,100,1/60,nav);assert.ok(nav(s.x,s.z));if(Math.abs(s.x-lake.x)>1)moved=true}
 assert.ok(moved);assert.equal(s.speed,0);
 assert.equal(canNavigateWater(s,s.x,s.z,[],[]),false); // demolished lake
 const ferry=makeWatercraft({x:lake.x,z:lake.z},[lake],[],true);
 assert.equal(ferry.waterId,null);assert.equal(ferry.waterKind,'sea');assert.ok(canNavigateWater(ferry,ferry.x,ferry.z,[lake],[]));
});
test('ferry spawns offshore of a rotated pier; hull cannot pass through harbor',()=>{
 const harbor={id:9,kind:'harbor',x:650,z:0,angle:Math.PI/2};
 const ferry=makeWatercraft({x:-650,z:0},[],[harbor],true);
 assert.equal(ferry.waterKind,'harbor');assert.ok(ferry.x>711);assert.ok(canNavigateWater(ferry,ferry.x,ferry.z,[],[harbor]));
 assert.equal(canNavigateWater(ferry,685,0,[],[harbor]),false);
 assert.equal(canNavigateWater(ferry,720,0,[],[harbor]),true);
 const small=makeWatercraft({x:640,z:10},[],[harbor],false);
 assert.equal(small.waterKind,'harbor');assert.ok(canNavigateWater(small,small.x,small.z,[],[harbor]));
});

import {makeRailNetwork,makeCityTrain,sampleTrainBehind} from '../src/transport.js';
import {trainCarModel} from '../src/vehicle-meshes.js';
test('coaches follow a remembered 90-degree connection instead of rotating as a rigid body',()=>{
 const t1={id:1,x:0,z:0,x2:40,z2:0},t2={id:2,x:40,z:0,x2:40,z2:50};
 const graph=makeRailNetwork([t1,t2]),s=makeCityTrain(t1);
 assert.equal(s.distance,30);assert.ok(sampleTrainBehind(s,graph,29.5));
 for(let i=0;i<400&&!(s.trackId===2&&s.distance>=7);i++)stepTrainNetwork(s,graph,{...keys,up:true});
 assert.equal(s.trackId,2);assert.ok(s.distance>=7&&s.distance<10);
 const front=sampleTrainBehind(s,graph,0),coach=sampleTrainBehind(s,graph,12),rear=sampleTrainBehind(s,graph,24);
 assert.equal(front.x,40);assert.ok(front.z>0);
 assert.equal(coach.z,0);assert.equal(rear.z,0);assert.ok(coach.x>rear.x&&coach.x<40);
 assert.notEqual(front.yaw,coach.yaw);
 for(let i=0;i<1000;i++)stepTrainNetwork(s,graph,{...keys,down:true});
 assert.equal(s.trackId,1);assert.equal(s.x,0);assert.equal(s.speed,0);
 assert.equal(sampleTrainBehind(s,graph,12),null);
});
test('short rail or demolished link never places a coach off-track',()=>{
 const short={id:3,x:0,z:0,x2:10,z2:0},s=makeCityTrain(short);
 const graph=makeRailNetwork([short]);assert.equal(sampleTrainBehind(s,graph,12),null);
 stepTrainNetwork(s,makeRailNetwork([]),{...keys,up:true});assert.equal(s.speed,0);
 for(const car of [trainCarModel(true),trainCarModel(false)]){assert.ok(car.children.length<=4);assert.ok(car.children.every(x=>x.geometry.attributes.position.count>0))}
});

import {beginAutoLanding,cancelAutoLanding} from '../src/transport.js';
test('automatic landing flies a bounded route to the selected airport and stops on its runway',()=>{
 const a={id:1,x:-800,z:-600,angle:.5},b={id:2,x:300,z:500,angle:Math.PI/2};
 const s=makeAircraft({x:-1100,z:-400,y:480,yaw:-2});s.started=6;s.speed=105;
 assert.ok(beginAutoLanding(s,b));assert.equal(s.landing.airportId,2);
 const phases=new Set();for(let i=0;i<3600&&s.landing;i++){phases.add(s.landing.phase);stepAircraft(s,keys,55,1/60,[a,b]);assert.ok(!s.crashed&&Math.abs(s.x)<=1920&&Math.abs(s.z)<=1920&&s.y>=4&&Number.isFinite(s.speed))}
 assert.equal(s.landing,null);assert.deepEqual([...phases],['approach','final','rollout']);
 assert.ok(s.ground&&!s.crashed);assert.equal(s.speed,0);assert.equal(s.started,0);assert.equal(runwayUnder(s,[a,b]),b);
});
test('landing can be cancelled and a deleted airport safely aborts without a crash',()=>{
 const a={id:1,x:-600,z:0,angle:0};const s=makeAircraft({x:-900,z:300,y:150});s.started=6;s.speed=65;
 assert.ok(beginAutoLanding(s,a));assert.ok(cancelAutoLanding(s));assert.equal(s.autopilot,false);
 assert.ok(beginAutoLanding(s,a));stepAircraft(s,{...keys,left:true},55,1/60,[a]);assert.equal(s.landing,null);assert.equal(s.crashed,false);
 assert.ok(beginAutoLanding(s,a));stepAircraft(s,keys,55,1/60,[]);assert.equal(s.landing,null);assert.equal(s.autopilot,false);assert.equal(s.crashed,false);
});
