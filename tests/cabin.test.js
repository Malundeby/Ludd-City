import test from 'node:test';
import assert from 'node:assert/strict';
import {makeCabinState,stepCabin,cabinActions,useCabinSeat,useCabinToilet,cabinEyeHeight} from '../src/cabin.js';
import {cabinModel,setCabinVisuals} from '../src/vehicle-meshes.js';
test('cabin movement is bounded; toilet requires reaching rear and exit is always possible',()=>{
 const s=makeCabinState();assert.equal(useCabinToilet(s),false);
 for(let i=0;i<200;i++)stepCabin(s,{down:true,right:true},.1);
 assert.equal(s.z,8.7);assert.equal(s.x,.55);assert.ok(cabinActions(s).toilet);assert.ok(useCabinToilet(s));assert.equal(s.place,'toilet');
 const z=s.z;stepCabin(s,{up:true},.1);assert.equal(s.z,z);assert.ok(useCabinToilet(s));assert.equal(s.place,'aisle');assert.equal(s.z,8.3);
});
test('seat is reachable only by a row; sitting lowers camera and standing returns to aisle',()=>{
 const s=makeCabinState();assert.ok(cabinActions(s).seat);assert.ok(useCabinSeat(s));assert.equal(s.place,'seat');assert.ok(cabinEyeHeight(s)<0);assert.equal(useCabinToilet(s),false);
 assert.ok(useCabinSeat(s));assert.equal(s.place,'aisle');assert.equal(s.z,0);assert.ok(cabinEyeHeight(s)>0);
});
test('cabin is a compact model with sliding door and visible lighting indicator',()=>{
 const cabin=cabinModel();assert.ok(cabin.children.length<20);const door=cabin.getObjectByName('lavatory-door'),belt=cabin.getObjectByName('cabin-belt-indicator');
 setCabinVisuals(cabin,{doorOpen:true,light:true,belt:true});assert.ok(door.position.x>2);assert.equal(belt.material.color.getHexString(),'f4bd59');assert.equal(door.material.emissiveIntensity,.23);
 setCabinVisuals(cabin,{doorOpen:false,light:false,belt:false});assert.equal(door.position.x,1.34);assert.equal(door.material.emissiveIntensity,.06);
});
