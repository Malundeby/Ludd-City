import test from 'node:test';
import assert from 'node:assert/strict';
import {newCity,place,createSpatialIndex,parseCity,checkPlacement,snapLinePoint,profile} from '../src/city-state.js';
import {stepGround,roadPitch,roadHeight} from '../src/ground-motion.js';
import {newSharedCity,applyCommand} from '../server/commands.js';
import {rampArt} from '../src/city-art.js';
const up={kind:'road',x:0,z:60,x2:0,z2:0,h0:0,h1:4};
const top={...up,z:0,z2:-50,h0:4};
const down={...top,z:-50,z2:-110,h1:0};
function town(){
 const city=newCity();
 for(const o of [up,top,down])assert.ok(place(city,o).ok);
 return city;
}
test('profile survives storage, flat legacy roads retain their shape',()=>{
 const c=town();
 assert.deepEqual(parseCity(JSON.stringify(c)),c);
 const old=newCity();place(old,{kind:'road',x:0,z:0,x2:100,z2:0});
 assert.deepEqual(parseCity(JSON.stringify(old)),old);
 assert.equal(profile(up,30),2);
 assert.equal(snapLinePoint(c,{x:1,z:-20},'road').height,4);
 assert.equal(snapLinePoint(c,{x:1,z:1},'road').height,4);
 assert.equal(checkPlacement(c,{...down,x:0,z:-25,x2:80,z2:-25}),'');
 assert.ok(checkPlacement(c,{...down,x:0,z:-25,x2:80,z2:-25,h0:0}));
});
test('reject steep grades, malformed profiles, crossings and railway conflicts in both orders',()=>{
 for(const o of [{...up,z:43},{...up,h1:100},{...up,h1:'4'},{...up,kind:'rail'}])assert.ok(checkPlacement(newCity(),o));
 for(const kind of ['rail','road']){
  const crossing={kind,x:-20,z:20,x2:20,z2:20};
  for(const [a,b] of [[up,crossing],[crossing,up]]){
   const c=newCity();place(c,a);assert.ok(checkPlacement(c,b));
   c.objects.push({...b,id:c.nextId++});assert.equal(parseCity(JSON.stringify(c)),null);
  }
 }
});
test('cars and pedestrians traverse both grades at 60Hz without a height jump',()=>{
 const i=createSpatialIndex(town());
 for(const mode of ['drive','walk']){
  const a={x:0,z:65,speed:0,heading:0};
  let prev=0,peak=0,climb=false,descent=false;
  for(let n=0;n<2600&&a.z>-116;n++){
   stepGround(a,{up:true},mode,1/60,i);
   const h=roadHeight(i,a.x,a.z),pitch=roadPitch(i,a);
   assert.ok(Math.abs(h-prev)<.055);prev=h;peak=Math.max(peak,h);
   if(pitch>0)climb=true;if(pitch<0)descent=true;
  }
  assert.ok(a.z<=-116&&climb&&descent);assert.equal(peak,4);assert.equal(prev,0);
 }
});
test('retaining wall prevents driving through the side',()=>{
 const i=createSpatialIndex(town()),a={x:10,z:-5,speed:0,heading:Math.PI/2};
 for(let n=0;n<100;n++)stepGround(a,{up:true},'drive',1/60,i);
 assert.ok(a.x>=7.85);
});
test('server stores owned heights and rejects unsupported crossing',()=>{
 const s=newSharedCity('mayor');
 const r=applyCommand(s,'mayor',{type:'build',revision:s.revision,object:up});
 assert.ok(r.ok);assert.equal(r.state.city.objects[0].h1,4);
 assert.equal(applyCommand(r.state,'mayor',{type:'build',revision:r.state.revision,object:{...top,h0:0,h1:0}}).ok,false);
});
test('deck and centre line use profile altitude and consistent pitch',()=>{
 for(const road of town().objects.filter(o=>o.h0!==o.h1)){
  const boxes=[],marks=[],wedges=[];
  rampArt(road,boxes,marks,wedges,createSpatialIndex(town()));
  assert.equal(wedges.length,1);const deck=boxes.find(b=>b.pitch);assert.ok(Math.abs(deck.y-3.085)<1e-6);
  assert.equal(Math.sign(deck.pitch),Math.sign(road.h0-road.h1));
  assert.ok(marks.length);
  for(const m of marks)assert.ok(Math.abs(m.y-profile(road,road.z-m.z)-1.16)<1e-6);
 }
});
import {coastGeometry,ridges} from '../src/landscape.js';
test('sand remains below the city and clear of sea lanes, ridges outside playable area',()=>{
 const g=coastGeometry(),p=g.attributes.position;
 for(let i=0;i<p.count;i++){
  assert.ok(p.getY(i)<1&&p.getX(i)<=658);
  assert.ok(g.attributes.normal.getY(i)>0);
 }
 const mountains=ridges().geometry.attributes.position;
 for(let i=0;i<mountains.count;i++)assert.ok(Math.max(Math.abs(mountains.getX(i)),Math.abs(mountains.getZ(i)))>2000);
});
test('import rejects mismatched end faces spanning adjacent spatial cells',()=>{
 const c=newCity();
 assert.ok(place(c,{...up,z:60.05,z2:.05}).ok);
 const flat={kind:'road',x:0,z:-.05,x2:0,z2:-60};
 assert.ok(checkPlacement(c,flat));
 c.objects.push({...flat,id:c.nextId++});
 assert.equal(parseCity(JSON.stringify(c)),null);
});
