import test from 'node:test';
import assert from 'node:assert/strict';
import {newCity,place,bulldoze,checkPlacement,cost,cityStats,tickCity,parseCity,hitObject} from '../src/city-state.js';
const house=(x=0,z=0,angle=0)=>({kind:'house',x,z,angle});
test('start, free placement and balance',()=>{let c=newCity();assert.equal(c.balance,1000000);assert.equal(place(c,house(1.2,3.4)).ok,true);assert.equal(c.balance,1000000);assert.equal(cityStats(c).population,4);assert.equal(hitObject(c,1.2,3.4).id,1)});
test('reject overlaps and water, allow expensive builds with zero balance',()=>{let c=newCity();place(c,house());assert.equal(place(c,house(3,3)).ok,false);assert.equal(place(c,house(950,0)).ok,false);c.balance=0;assert.equal(place(c,{kind:'tower',x:100,z:100,angle:0}).ok,true);assert.equal(c.balance,0);assert.equal(c.objects.length,2);assert.equal(parseCity(JSON.stringify(c)).balance,0)});
test('rotated plots and roads cannot intersect buildings; road intersections allowed',()=>{let c=newCity();assert.equal(place(c,house(0,0,Math.PI/4)).ok,true);assert.ok(checkPlacement(c,{kind:'road',x:-50,z:0,x2:50,z2:0}));let a={kind:'road',x:-50,z:40,x2:50,z2:40};assert.equal(cost(a),50000);assert.equal(place(c,a).ok,true);assert.equal(place(c,{kind:'road',x:30,z:20,x2:30,z2:80}).ok,true)});
test('demolition never gives accidental income',()=>{const c=newCity();place(c,house());assert.equal(bulldoze(c,1),true);assert.equal(bulldoze(c,1),false);assert.equal(c.balance,1000000);assert.equal(cityStats(c).population,0)});
test('day support avoids bankruptcy and no background income is applied',()=>{const c=newCity();c.balance=0;assert.equal(tickCity(c,89),false);assert.equal(tickCity(c,1),true);assert.equal(c.balance,25000);assert.equal(c.day,2);assert.equal(parseCity(JSON.stringify(c)).balance,25000)});
test('invalid saves rejected',()=>{const c=newCity();place(c,house());assert.deepEqual(parseCity(JSON.stringify(c)),c);c.objects.push(c.objects[0]);assert.equal(parseCity(JSON.stringify(c)),null);assert.equal(parseCity('not json'),null);assert.equal(parseCity('{"schema":1}'),null)});
import {makeDemoCity} from '../src/city-state.js';
test('stress scene has exactly 200 residences and its own budget',()=>{
 const demo=makeDemoCity();assert.equal(demo.objects.filter(o=>['house','row','apartment'].includes(o.kind)).length,200);assert.equal(demo.balance,1000000000);assert.equal(newCity().objects.length,0);assert.ok(parseCity(JSON.stringify(demo)));
});
test('coastal harbor must straddle shoreline, and lake occupies land',()=>{
 const c=newCity();assert.equal(place(c,{kind:'harbor',x:0,z:0,angle:0}).ok,false);
 assert.equal(place(c,{kind:'harbor',x:650,z:0,angle:Math.PI/2}).ok,true);
 assert.equal(place(c,{kind:'lake',x:-100,z:100,angle:0}).ok,true);
 assert.equal(place(c,house(-100,100)).ok,false);assert.ok(parseCity(JSON.stringify(c)));
});
import {createSpatialIndex,hitIndexed} from '../src/city-state.js';
test('spatial index includes long roads, rotated houses and cell edges',()=>{
 const c=newCity();place(c,{kind:'road',x:-400,z:1,x2:400,z2:1});place(c,house(-252,30,Math.PI/4));
 const idx=createSpatialIndex(c);for(const [x,z] of [[-399,0],[390,2],[-250,30],[-270,29],[0,200]])assert.equal(hitIndexed(idx,x,z)?.id,hitObject(c,x,z)?.id);
});
