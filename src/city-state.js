// Pure city rules: kept independent of Three.js for tests and a future server.
export const LAND={minX:-1900,maxX:650,minZ:-1900,maxZ:1900};
export const CATALOG=Object.freeze({
 house:{label:'Hus',price:100000,width:20,depth:16,people:4},
 apartment:{label:'Leiligheter',price:300000,width:30,depth:22,people:24},
 row:{label:'Rekkehus',price:300000,width:38,depth:16,people:12},
 tower:{label:'Skyskraper',price:9000000,width:36,depth:36,people:120},
 road:{label:'Vei',price:500,width:10,depth:0,people:0},
 rail:{label:'Skinner',price:350,width:6,depth:0,people:0},
 airport:{label:'Flyplass',price:5000000,width:100,depth:430,people:0},
 park:{label:'Park',price:25000,width:24,depth:24,people:0},
 lake:{label:'Innsjø',price:50000,width:85,depth:65,people:0},
 beach:{label:'Strand',price:25000,width:45,depth:65,people:0},
 harbor:{label:'Båthavn',price:250000,width:36,depth:90,people:0}
});
// Owner-requested sandbox/testing mode. Preserve finite saved balances and
// nominal prices so normal economy can be restored without a migration.
export const FREE_BUILDING=true;
export const DAY_SECONDS=90, MAX_OBJECTS=1500;
export function newCity(){return {schema:1,balance:1000000,day:1,elapsed:0,objects:[],nextId:1}}
const finite=Number.isFinite;
export const isLine=kind=>kind==='road'||kind==='rail';
export function roadLength(o){return Math.hypot(o.x2-o.x,o.z2-o.z)}
export function cost(o){const c=CATALOG[o.kind];return !c?Infinity:isLine(o.kind)?Math.ceil(roadLength(o)*c.price):c.price}
function shape(o){
 const c=CATALOG[o.kind];
 if(isLine(o.kind)){const dx=o.x2-o.x,dz=o.z2-o.z;return {x:(o.x+o.x2)/2,z:(o.z+o.z2)/2,w:c.width/2,d:roadLength(o)/2,a:Math.atan2(dx,dz)}}
 return {x:o.x,z:o.z,w:c.width/2,d:c.depth/2,a:o.angle||0}
}
function axes(s){return [[Math.cos(s.a),-Math.sin(s.a)],[Math.sin(s.a),Math.cos(s.a)]]}
function extent(s,axis){const [u,v]=axes(s);return Math.abs(u[0]*axis[0]+u[1]*axis[1])*s.w+Math.abs(v[0]*axis[0]+v[1]*axis[1])*s.d}
function overlap(a,b){for(const v of [...axes(a),...axes(b)]){if(Math.abs((a.x-b.x)*v[0]+(a.z-b.z)*v[1])>=extent(a,v)+extent(b,v)-.1)return false}return true}
function land(s){let x=extent(s,[1,0]),z=extent(s,[0,1]);return s.x-x>=LAND.minX&&s.x+x<=LAND.maxX&&s.z-z>=LAND.minZ&&s.z+z<=LAND.maxZ}
function allowedLand(o,s){if(o.kind!=='harbor')return land(s);const x=extent(s,[1,0]),z=extent(s,[0,1]);return s.x-x<LAND.maxX-3&&s.x+x>LAND.maxX+35&&s.x-x>LAND.maxX-85&&s.x+x<LAND.maxX+100&&s.z-z>=LAND.minZ&&s.z+z<=LAND.maxZ}
// Metres above the original flat city. Six level metres at each end
// keep a perpendicular connection clear of the slope.
export const LEVEL=4, LANDING=6;
export function raised(o){return o.kind==='road'&&!!(o.h0||o.h1)}
export function profile(o,along){
 const length=roadLength(o),a=o.h0||0,b=o.h1||0;
 if(a===b)return a;
 return a+(b-a)*Math.min(1,Math.max(0,(along-LANDING)/(length-2*LANDING)));
}
export function roadSample(o,x,z){
 const l=roadLength(o),dx=(o.x2-o.x)/l,dz=(o.z2-o.z)/l;
 const along=(x-o.x)*dx+(z-o.z)*dz,side=(x-o.x)*dz-(z-o.z)*dx;
 return {along,side,height:profile(o,along),length:l};
}
function validHeights(o){
 if(o.h0===undefined&&o.h1===undefined)return true;
 return o.kind==='road'&&[o.h0,o.h1].every(h=>h===0||h===LEVEL)&&
  (o.h0===o.h1||roadLength(o)>=2*LANDING+Math.abs(o.h1-o.h0)*8);
}
function connects(a,b){
 if(a.kind!=='road'||b.kind!=='road')return false;
 // Reject overlapping parallel decks, steep side entries and mid-slope crossings.
 for(const [x,z,h,sign] of [[a.x,a.z,a.h0||0,1],[a.x2,a.z2,a.h1||0,-1]]){
  const s=roadSample(b,x,z);
  if(Math.abs(s.side)>.001||s.along<-.001||s.along>s.length+.001||s.height!==h)continue;
  const dot=sign*((a.x2-a.x)*(b.x2-b.x)+(a.z2-a.z)*(b.z2-b.z))/(roadLength(a)*s.length);
  if(s.along<.001?dot<=.15:s.along>s.length-.001?dot>=-.15:
    (b.h0||0)===(b.h1||0)&&Math.abs(dot)<=.15)return true;
 }
 return false;
}
function rampConflict(a,b){
 if(!raised(a)&&!raised(b))return false;
 const sa=shape(a),sb=shape(b);
 // Include vertical end faces. Adjacent roads may share a level landing.
 if(raised(a))sa.d+=.3;
 if(raised(b))sb.d+=.3;
 return overlap(sa,sb)&&!connects(a,b)&&!connects(b,a);
}
function validObject(o){return !!o&&Object.hasOwnProperty.call(CATALOG,o.kind)&&validHeights(o)&&finite(o.x)&&finite(o.z)&&(isLine(o.kind)?finite(o.x2)&&finite(o.z2)&&roadLength(o)>=8&&roadLength(o)<=2000:finite(o.angle))}
// Allow for the combined 0.6 m end-face margin across cell boundaries.
function candidatesForShape(index,s){
 const ex=extent(s,[1,0])+.6,ez=extent(s,[0,1])+.6,out=new Set(),size=index.cellSize;
 for(let x=Math.floor((s.x-ex)/size);x<=Math.floor((s.x+ex)/size);x++)for(let z=Math.floor((s.z-ez)/size);z<=Math.floor((s.z+ez)/size);z++)
  for(const o of index.cells.get(x+','+z)||[])out.add(o);
 return out;
}
export function placementIssue(city,o,index=null){
 if(!validObject(o))return {code:'invalid'};
 if(city.objects.length>=MAX_OBJECTS)return {code:'full'};
 const s=shape(o);
 if(!allowedLand(o,s))return {code:'land'};
 if(o.kind==='airport'){const a=airportAccess(o);if(a.x<LAND.minX+5||a.x>LAND.maxX-5||a.z<LAND.minZ+5||a.z>LAND.maxZ-5)return {code:'land'}}
 for(const b of index?candidatesForShape(index,s):city.objects){
  if(rampConflict(o,b))return {code:'height'};
  if(!(isLine(o.kind)&&isLine(b.kind))&&overlap(s,shape(b)))return {code:'occupied',blocker:b.kind};
 }
 if(!FREE_BUILDING&&cost(o)>city.balance)return {code:'money',missing:cost(o)-city.balance};
 return null;
}
export function checkPlacement(city,o){
 const issue=placementIssue(city,o);
 if(!issue)return '';
 return {height:'Koble til en vei i samme høyde ved enden av bakken.',invalid:'Ugyldig plassering',full:'Byen er full i denne testversjonen',land:o?.kind==='harbor'?'Plasser havnen på tvers av kystlinjen.':'Bygg på land',occupied:'Her er det allerede noe',money:'Ikke nok penger'}[issue.code];
}
export function explainPlacement(city,o){
 const issue=placementIssue(city,o);if(!issue)return '';
 if(issue.code==='money')return 'Mangler '+Math.ceil(issue.missing).toLocaleString('nb-NO')+' kr.';
 if(issue.code==='occupied')return (o.kind==='airport'?'Flyplassen trenger hele området. ':'')+'Det ligger '+CATALOG[issue.blocker].label.toLowerCase()+' her.';
 if(issue.code==='land'&&o.kind==='airport')return 'Flyplassen (430 × 100 m) og innkjørselen må ligge på land.';
 if(issue.code==='invalid'&&raised(o)&&roadLength(o)<44)return 'Bakken trenger minst 44 meter. Trykk lenger unna.';
 if(issue.code==='invalid'&&isLine(o?.kind))return 'Linjen må være mellom 8 og 2 000 meter.';
 return checkPlacement(city,o);
}
// Search bounded, deterministic nearby candidates first. This only suggests
// a site; the same server-side placement rule still decides the purchase.
export function findAirportSite(city,origin,angle=0){
 if((!FREE_BUILDING&&city.balance<CATALOG.airport.price)||city.objects.length>=MAX_OBJECTS||!finite(origin?.x)||!finite(origin?.z))return null;
 const index=createSpatialIndex(city),angles=[angle,angle+Math.PI/2,angle+Math.PI/4,angle-Math.PI/4];
 const tryPoint=(x,z)=>{
  for(const angle of angles){
   const o={kind:'airport',x,z,angle},s=shape(o),ex=extent(s,[1,0]),ez=extent(s,[0,1]);
   o.x=Math.max(LAND.minX+ex+12,Math.min(LAND.maxX-ex-12,x));o.z=Math.max(LAND.minZ+ez+12,Math.min(LAND.maxZ-ez-12,z));
   if(!placementIssue(city,o,index))return o;
  }
  return null;
 };
 let result=tryPoint(origin.x,origin.z);if(result)return result;
 for(const d of [60,120,200,300,440,600,850])for(let i=0;i<12;i++){
  const a=i*Math.PI/6;result=tryPoint(origin.x+Math.cos(a)*d,origin.z+Math.sin(a)*d);if(result)return result;
 }
 for(let x=LAND.minX+240;x<LAND.maxX;x+=360)for(let z=LAND.minZ+240;z<LAND.maxZ;z+=360){result=tryPoint(x,z);if(result)return result}
 return null;
}
export function airportAccess(o){
 // Terminal access is connected just outside the reserved airport footprint.
 const a=o.angle||0,c=Math.cos(a),s=Math.sin(a),lx=-34,lz=221;
 return {x:o.x+lx*c+lz*s,z:o.z-lx*s+lz*c};
}
export function snapLinePoint(city,p,kind,tolerance=12){
 if(!isLine(kind))return {...p,snapped:false};const limit=Math.max(4,Math.min(25,tolerance));
 let best={...p,snapped:false},dist=limit;
 const consider=(x,z,h=0)=>{const d=Math.hypot(p.x-x,p.z-z);if(d<=dist){dist=d;best={x,z,snapped:true,...(h?{height:h}:{})}}};
 for(const o of city.objects){
  if(kind==='road'&&o.kind==='airport'){const a=airportAccess(o);consider(a.x,a.z);continue}
  if(o.kind!==kind)continue;
  const dx=o.x2-o.x,dz=o.z2-o.z,l2=dx*dx+dz*dz;if(!l2)continue;
  // Prefer a true endpoint when sufficiently close; otherwise connect to
  // the centerline at any angle (including T junctions).
  const e1=Math.hypot(p.x-o.x,p.z-o.z),e2=Math.hypot(p.x-o.x2,p.z-o.z2);
  if(Math.min(e1,e2)<=limit*.65){if(e1<=e2)consider(o.x,o.z,o.h0);else consider(o.x2,o.z2,o.h1)}
  else if((o.h0||0)===(o.h1||0)){const t=Math.max(0,Math.min(1,((p.x-o.x)*dx+(p.z-o.z)*dz)/l2));consider(o.x+dx*t,o.z+dz*t,profile(o,t*Math.sqrt(l2)))}
 }
 return best;
}
export function grantExploration(city){
 // Local-only convenience, never handled by the authoritative server.
 if(city.explorationGranted||!Number.isSafeInteger(city.balance+100000000))return false;
 city.balance+=100000000;city.explorationGranted=true;return true;
}
export function place(city,o){
 const error=checkPlacement(city,o);if(error)return {ok:false,error};
 const object={kind:o.kind,x:o.x,z:o.z,angle:o.angle||0,id:city.nextId++};
 if(isLine(o.kind)){object.x2=o.x2;object.z2=o.z2}
 if(raised(o)){object.h0=o.h0;object.h1=o.h1}
 if(!FREE_BUILDING)city.balance-=cost(object);city.objects.push(object);return {ok:true,object};
}
export function bulldoze(city,id){const i=city.objects.findIndex(o=>o.id===id);if(i<0)return false;city.objects.splice(i,1);return true}
export function hitObject(city,x,z){
 for(let i=city.objects.length-1;i>=0;i--){const o=city.objects[i],s=shape(o),[u,v]=axes(s),dx=x-s.x,dz=z-s.z;if(Math.abs(dx*u[0]+dz*u[1])<=s.w&&Math.abs(dx*v[0]+dz*v[1])<=s.d)return o}
}
export function cityStats(city){
 const population=city.objects.reduce((n,o)=>n+CATALOG[o.kind].people,0);
 const parks=city.objects.filter(o=>['park','lake','beach','harbor'].includes(o.kind)).length;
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
 const ids=new Set();for(const o of c.objects){if(!validObject(o)||!allowedLand(o,shape(o))||!Number.isSafeInteger(o.id)||o.id<1||o.id>=c.nextId||ids.has(o.id))return null;ids.add(o.id)}
 if(c.objects.some(raised)){
  const index=createSpatialIndex(c);
  for(const road of c.objects)if(raised(road)){
   for(const b of candidatesForShape(index,shape(road))){
    if(b===road||(raised(b)&&b.id<road.id))continue;
    if(rampConflict(road,b))return null;
   }
  }
 }
 return c;
 }catch{return null}
}
export function makeDemoCity(){
 // Isolated stress scene; never persisted or merged into a player's own city.
 const c=newCity();c.balance=1000000000;
 for(let row=0;row<10;row++)for(let col=0;col<20;col++){
  const kind=(row+col)%11===0?'apartment':(row+col)%7===0?'row':'house';
  place(c,{kind,x:-1420+col*54,z:-340+row*66,angle:0});
 }
 for(let row=0;row<=10;row++)place(c,{kind:'road',x:-1440,z:-373+row*66,x2:-365,z2:-373+row*66});
 for(let col=0;col<=20;col+=2)place(c,{kind:'road',x:-1447+col*54,z:-373,x2:-1447+col*54,z2:287});
 place(c,{kind:'airport',x:300,z:650,angle:0});
 c.balance=1000000000;return c;
}

export function createSpatialIndex(city,cellSize=250){
 const cells=new Map();for(const o of city.objects){const s=shape(o),ex=extent(s,[1,0]),ez=extent(s,[0,1]);for(let x=Math.floor((s.x-ex)/cellSize);x<=Math.floor((s.x+ex)/cellSize);x++)for(let z=Math.floor((s.z-ez)/cellSize);z<=Math.floor((s.z+ez)/cellSize);z++){const k=x+','+z;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(o)}}
 return {cellSize,cells,hasRamps:city.objects.some(raised)};
}
export function hitIndexed(index,x,z){return hitObject({objects:index.cells.get(Math.floor(x/index.cellSize)+','+Math.floor(z/index.cellSize))||[]},x,z)}
