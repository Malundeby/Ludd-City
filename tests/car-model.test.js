import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {CAR_TYPES,carModel,carCabinModel} from '../src/vehicle-meshes.js';
test('three original car types have compact finite meshes and distinct sizes',()=>{
 const sizes=CAR_TYPES.map(kind=>{const model=carModel(kind);assert.equal(model.userData.kind,kind);assert.ok(model.children.length<=8);for(const child of model.children){assert.ok(child.geometry.boundingSphere.radius>0);assert.ok(Number.isFinite(child.geometry.boundingSphere.radius));assert.ok(child.geometry.attributes.normal);assert.ok(child.geometry.attributes.uv)}return new Box3().setFromObject(model).getSize(new Vector3())});
 assert.ok(sizes[0].y<sizes[1].y&&sizes[1].y<sizes[2].y);
 assert.ok(sizes[0].z<sizes[1].z&&sizes[1].z<sizes[2].z);
});
test('driver dashboard uses few material batches',()=>{const m=carCabinModel();assert.ok(m.children.length<=6);for(const child of m.children)assert.ok(child.geometry.boundingSphere.radius>0);});
