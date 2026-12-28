import test from 'node:test';
import assert from 'node:assert/strict';
import {newCity,place,checkPlacement,explainPlacement,findAirportSite,airportAccess,snapLinePoint,grantExploration,parseCity,LAND} from '../src/city-state.js';
test('airport costs exactly five million; explains occupied footprint and finds a valid site without purchase',()=>{
 const c=newCity();c.balance=5000000;const h={id:1,kind:'house',x:-650,z:0,angle:0};c.objects.push(h);c.nextId=2;
 const original={kind:'airport',x:-650,z:0,angle:0};assert.match(explainPlacement(c,original),/hus/i);
 const site=findAirportSite(c,original,0);assert.ok(site);assert.equal(checkPlacement(c,site),'');assert.equal(c.balance,5000000);assert.equal(c.objects.length,1);
 assert.ok(place(c,site).ok);assert.equal(c.balance,0);assert.equal(c.objects.length,2);
});
test('airport outside land and insufficient balance have explicit diagnoses; search fits coast and access',()=>{
 const c=newCity();c.balance=4999999;const o={kind:'airport',x:0,z:0,angle:0};
 assert.match(explainPlacement(c,o),/Mangler 1 kr/);assert.equal(findAirportSite(c,o),null);
 c.balance=5000000;assert.match(explainPlacement(c,{...o,x:650,z:0}),/land/);
 const site=findAirportSite(c,{x:650,z:1900},Math.PI/4);assert.ok(site);assert.equal(checkPlacement(c,site),'');
 const a=airportAccess(site);assert.ok(a.x<LAND.maxX&&a.z<LAND.maxZ);
});
test('free-form road snaps to a segment, existing endpoint, and rotated terminal access',()=>{
 const c=newCity();c.balance=10000000;
 const r=place(c,{kind:'road',x:-150,z:10,x2:-80,z2:55}).object;
 const q=snapLinePoint(c,{x:r.x2+2,z:r.z2-1},'road',12);assert.deepEqual(q,{x:r.x2,z:r.z2,snapped:true});
 const junction=snapLinePoint(c,{x:-115,z:34},'road');assert.ok(junction.snapped);assert.ok(Math.abs((junction.x+150)*45-(junction.z-10)*70)<.001);
 const airport=place(c,{kind:'airport',x:100,z:600,angle:Math.PI/2}).object,access=airportAccess(airport);
 assert.deepEqual(snapLinePoint(c,{x:access.x+1,z:access.z+1},'road'),{...access,snapped:true});
 // A diagonal approach is allowed without crossing the reserved runway.
 assert.ok(place(c,{kind:'road',x:access.x+45,z:access.z+18,x2:access.x,z2:access.z}).ok);
});
test('optional local exploration grant is exactly 100 million, persists once per city, and starts normally',()=>{
 const c=newCity();assert.equal(c.balance,1000000);assert.ok(grantExploration(c));assert.equal(c.balance,101000000);assert.equal(grantExploration(c),false);
 const saved=parseCity(JSON.stringify(c));assert.ok(saved.explorationGranted);assert.equal(grantExploration(saved),false);
 assert.equal(newCity().balance,1000000);
});
