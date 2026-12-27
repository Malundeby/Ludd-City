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
