// Pure city rules: kept independent of Three.js for tests and a future server.
export const LAND={minX:-1900,maxX:650,minZ:-1900,maxZ:1900};
export const CATALOG=Object.freeze({
 house:{label:'Hus',price:100000,width:20,depth:16,people:4},
 apartment:{label:'Leiligheter',price:300000,width:30,depth:22,people:24},
 row:{label:'Rekkehus',price:300000,width:38,depth:16,people:12},
 tower:{label:'Skyskraper',price:9000000,width:36,depth:36,people:120},
 road:{label:'Vei',price:500,width:10,depth:0,people:0},
 airport:{label:'Flyplass',price:5000000,width:100,depth:430,people:0},
 park:{label:'Park',price:25000,width:24,depth:24,people:0}
});
export const DAY_SECONDS=90, MAX_OBJECTS=1500;
export function newCity(){return {schema:1,balance:1000000,day:1,elapsed:0,objects:[],nextId:1}}
const finite=Number.isFinite;
export function roadLength(o){return Math.hypot(o.x2-o.x,o.z2-o.z)}
export function cost(o){const c=CATALOG[o.kind];return !c?Infinity:o.kind==='road'?Math.ceil(roadLength(o)*c.price):c.price}
function shape(o){
 const c=CATALOG[o.kind];
 if(o.kind==='road'){const dx=o.x2-o.x,dz=o.z2-o.z;return {x:(o.x+o.x2)/2,z:(o.z+o.z2)/2,w:c.width/2,d:roadLength(o)/2,a:Math.atan2(dx,dz)}}
 return {x:o.x,z:o.z,w:c.width/2,d:c.depth/2,a:o.angle||0}
}
function axes(s){return [[Math.cos(s.a),-Math.sin(s.a)],[Math.sin(s.a),Math.cos(s.a)]]}
function extent(s,axis){const [u,v]=axes(s);return Math.abs(u[0]*axis[0]+u[1]*axis[1])*s.w+Math.abs(v[0]*axis[0]+v[1]*axis[1])*s.d}
function overlap(a,b){for(const v of [...axes(a),...axes(b)]){if(Math.abs((a.x-b.x)*v[0]+(a.z-b.z)*v[1])>=extent(a,v)+extent(b,v)-.1)return false}return true}
function land(s){let x=extent(s,[1,0]),z=extent(s,[0,1]);return s.x-x>=LAND.minX&&s.x+x<=LAND.maxX&&s.z-z>=LAND.minZ&&s.z+z<=LAND.maxZ}
function validObject(o){return !!o&&Object.hasOwnProperty.call(CATALOG,o.kind)&&finite(o.x)&&finite(o.z)&&(o.kind==='road'?finite(o.x2)&&finite(o.z2)&&roadLength(o)>=8&&roadLength(o)<=2000:finite(o.angle))}
export function checkPlacement(city,o){
 if(!validObject(o))return 'Ugyldig plassering';
 if(city.objects.length>=MAX_OBJECTS)return 'Byen er full i denne testversjonen';
 const s=shape(o);
 if(!land(s))return 'Bygg på land';
 if(city.objects.some(b=>!(o.kind==='road'&&b.kind==='road')&&overlap(s,shape(b))))return 'Her er det allerede noe';
 if(cost(o)>city.balance)return 'Ikke nok penger';
 return '';
}
export function place(city,o){
 const error=checkPlacement(city,o);if(error)return {ok:false,error};
 const object={kind:o.kind,x:o.x,z:o.z,angle:o.angle||0,id:city.nextId++};
 if(o.kind==='road'){object.x2=o.x2;object.z2=o.z2}
 city.balance-=cost(object);city.objects.push(object);return {ok:true,object};
}
export function bulldoze(city,id){const i=city.objects.findIndex(o=>o.id===id);if(i<0)return false;city.objects.splice(i,1);return true}
export function hitObject(city,x,z){
 return [...city.objects].reverse().find(o=>{const s=shape(o),[u,v]=axes(s),dx=x-s.x,dz=z-s.z;return Math.abs(dx*u[0]+dz*u[1])<=s.w&&Math.abs(dx*v[0]+dz*v[1])<=s.d});
}
export function cityStats(city){
 const population=city.objects.reduce((n,o)=>n+CATALOG[o.kind].people,0);
 const parks=city.objects.filter(o=>o.kind==='park').length;
 const airports=city.objects.filter(o=>o.kind==='airport').length;
 const happiness=Math.min(100,65+parks*5+airports*15+Math.floor(population/30));
 // Provisional gameplay tuning; no background earnings.
 return {population,happiness,income:25000+Math.floor(population*happiness/100)*1000};
}
export function tickCity(city,seconds){
 if(!finite(seconds)||seconds<=0)return false;
 city.elapsed+=Math.min(seconds,DAY_SECONDS);let changed=false;
 while(city.elapsed>=DAY_SECONDS){city.elapsed-=DAY_SECONDS;city.day++;city.balance+=cityStats(city).income;changed=true}return changed;
}
export function parseCity(raw){
 try{const c=JSON.parse(raw);if(c.schema!==1||!Number.isSafeInteger(c.balance)||c.balance<0||!Number.isSafeInteger(c.day)||c.day<1||!finite(c.elapsed)||c.elapsed<0||c.elapsed>=DAY_SECONDS||!Array.isArray(c.objects)||c.objects.length>MAX_OBJECTS||!Number.isSafeInteger(c.nextId)||c.nextId<1)return null;
 const ids=new Set();for(const o of c.objects){if(!validObject(o)||!land(shape(o))||!Number.isSafeInteger(o.id)||o.id<1||o.id>=c.nextId||ids.has(o.id))return null;ids.add(o.id)}return c;
 }catch{return null}
}
