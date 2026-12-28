import test from 'node:test';
import assert from 'node:assert/strict';
import {initialScale,project} from '../src/scenery.js';
import {residentialArt} from '../src/city-art.js';
import {ShaderLib} from 'three';

test('auto quality accepts recent measurements only and survives private storage',()=>{
 const read=(scale,time=100)=>initialScale({getItem:()=>JSON.stringify({scale,time})},101);
 assert.equal(read(.42),.42);
 for(const value of [.41,1.25,null,'1'])assert.equal(read(value),.75);
 assert.equal(read(.5,102),.75);
 assert.equal(read(.5,-604800000),.75);
 assert.equal(initialScale({getItem(){throw Error()}}),.75);
 assert.equal(initialScale({getItem:()=>'{'}),.75);
});
test('different instanced surfaces use distinct programs with the r160 UV hook',()=>{
 const keys=new Set();
 for(const kind of ['tiles','asphalt','siding']){
  const material={},shader={vertexShader:ShaderLib.lambert.vertexShader};
  project(material,kind);
  material.onBeforeCompile(shader);
  assert.match(shader.vertexShader,/vMapUv=/);
  keys.add(material.customProgramCacheKey());
 }
 assert.equal(keys.size,3);
});
test('only low homes receive siding and foundation shadow',()=>{
 for(const kind of ['house','row','apartment','tower']){
  const boxes=[],marks=[],low=['house','row'].includes(kind);
  residentialArt({kind,x:0,z:0,id:1},boxes,[],[],marks,[]);
  assert.equal(boxes.filter(b=>b.surface==='siding').length,Number(low));
  assert.equal(marks.filter(b=>b.surface==='yard').length,Number(low));
 }
});
