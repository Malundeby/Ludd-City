import test from 'node:test';
import assert from 'node:assert/strict';
import {newCity,createSpatialIndex,CATALOG} from '../src/city-state.js';
import {roadJoins,residentialArt,airportArt} from '../src/city-art.js';

const road=(id,x,z,x2,z2)=>({kind:'road',id,x,z,x2,z2,angle:0});
test('connected road endpoints have a single rounded pad; isolated endpoints do not',()=>{
 const city=newCity();
 city.objects=[road(1,-500,0,-400,0),road(2,-400,0,-330,60),road(3,-450,-90,-450,0)];
 const joins=roadJoins(city,createSpatialIndex(city));
 assert.deepEqual(joins.map(({x,z})=>[x,z]),[[-400,0],[-450,0]]);
 city.objects.push({kind:'house',id:4,x:-400,z:12,angle:0});
 assert.deepEqual(roadJoins(city,createSpatialIndex(city)).map(({x,z})=>[x,z]),[[-450,0]]);
});
test('residential art is deterministic, bounded, and uses inexpensive geometry',()=>{
 for(const kind of ['house','row','apartment','tower']){
  const c=CATALOG[kind],o={kind,id:12,x:-400,z:200,angle:Math.PI/3};
  const arrays=()=>Array.from({length:5},()=>[]);
  const one=arrays(),two=arrays();
  residentialArt(o,...one);residentialArt(o,...two);
  assert.deepEqual(one,two);
  assert.ok(one[4].length>12);
  assert.ok(one[0].length<12);
  assert.ok(one[4].length<450);
  const a=Math.cos(o.angle),b=Math.sin(o.angle);
  for(const p of one.flat()){
   assert.ok([p.x,p.y,p.z,p.w,p.h,p.d,p.angle].every(Number.isFinite));
   const lx=(p.x-o.x)*a-(p.z-o.z)*b,lz=(p.x-o.x)*b+(p.z-o.z)*a;
   assert.ok(Math.abs(lx)<=c.width/2+.01);
   assert.ok(Math.abs(lz)<=c.depth/2+.01);
  }
 }
});
test('airport keeps runway and terminal access fixed while adding markings',()=>{
 const boxes=[],marks=[],facades=[];
 airportArt({kind:'airport',id:1,x:0,z:0,angle:0},boxes,marks,facades);
 assert.ok(boxes.some(p=>p.w===38&&p.d===400&&p.x===0&&p.z===0));
 assert.ok(boxes.some(p=>p.x===-34&&p.z===202.5));
 assert.ok(marks.length>35&&marks.length<90);
 assert.ok(facades.length>=7);
 assert.ok(boxes.length<14);
});
