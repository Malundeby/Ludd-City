import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {aircraftCockpit,cockpitButtonAt,COCKPIT_LOCATIONS,setCockpitIndicators} from '../src/cockpit.js';
test('all nine cockpit switches use one instanced mesh and are ray-pickable',()=>{
 const model=aircraftCockpit();model.root.updateMatrixWorld(true);assert.equal(model.buttons.count,9);assert.ok(model.root.children.length<=8);
 for(const [index,location] of COCKPIT_LOCATIONS.entries()){
  const ray=new THREE.Raycaster(new THREE.Vector3(),new THREE.Vector3(...location).normalize());
  assert.equal(cockpitButtonAt(ray,model),index);
 }
 setCockpitIndicators(model,3,[true,true,false]);assert.equal(model.cabinLamp.material.color.getHexString(),'fff0bc');
 const color=new THREE.Color();model.buttons.getColorAt(0,color);assert.equal(color.getHexString(),'68d59a');model.buttons.getColorAt(3,color);assert.equal(color.getHexString(),'e9b459');
});
