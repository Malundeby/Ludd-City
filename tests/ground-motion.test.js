import test from 'node:test';
import assert from 'node:assert/strict';
import {createSpatialIndex,LAND} from '../src/city-state.js';
import {groundBlocked,groundRadius,safeGroundSpawn,stepGround,onRoad,roadMarkClear} from '../src/ground-motion.js';
const index=(objects=[])=>createSpatialIndex({objects});
test('full ground hull avoids rotated buildings, lakes and coast; safe spawn recovers from a building',()=>{
 const building={id:1,kind:'house',x:-100,z:0,angle:Math.PI/4},lake={id:2,kind:'lake',x:-300,z:100,angle:0},i=index([building,lake]);
 assert.ok(groundBlocked(i,-100,0,groundRadius('drive')));
 assert.ok(groundBlocked(i,-300,100,.55));
 assert.ok(groundBlocked(i,LAND.maxX-1,0,groundRadius('drive')));
 const spawn=safeGroundSpawn(i,-100,0,'drive');assert.ok(spawn&&!groundBlocked(i,spawn.x,spawn.z,groundRadius('drive')));
 const actor={x:-100,z:40,heading:0,speed:0};
 for(let n=0;n<600;n++)stepGround(actor,{up:true},'drive',1/60,i);
 assert.ok(actor.z>10);assert.equal(actor.speed,0);assert.ok(!groundBlocked(i,actor.x,actor.z,groundRadius('drive')));
});
test('roads allow higher arcade speed, reversing is gentle and intersections have clear markings',()=>{
 const road={id:1,kind:'road',x:-150,z:100,x2:-150,z2:-170},cross={id:2,kind:'road',x:-200,z:-50,x2:-100,z2:-50},i=index([road,cross]);
 assert.ok(onRoad(i,-150,0));assert.equal(onRoad(i,-160,0),false);
 assert.equal(roadMarkClear(i,road,-150,-50),false);assert.ok(roadMarkClear(i,road,-150,20));
 const a={x:-150,z:30,heading:0,speed:0},b={x:-165,z:30,heading:0,speed:0};
 for(let n=0;n<120;n++){stepGround(a,{up:true},'drive',1/60,i);stepGround(b,{up:true},'drive',1/60,i)}
 assert.ok(a.speed>b.speed&&a.speed<24&&b.speed<16);
 for(let n=0;n<300;n++)stepGround(b,{down:true},'drive',1/60,i);
 assert.ok(b.speed>=-8&&b.speed<-7);
});
