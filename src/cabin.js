export const CABIN_ROWS=Object.freeze(Array.from({length:7},(_,i)=>-8+i*2.1));
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function makeCabinState(){return {x:0,z:0,place:'aisle',returnZ:0}}
export function nearestCabinRow(z){return CABIN_ROWS.reduce((best,row)=>Math.abs(row-z)<Math.abs(best-z)?row:best,CABIN_ROWS[0])}
export function cabinActions(s){
 const aisle=s.place==='aisle';
 return {toilet:s.place==='toilet'||aisle&&s.z>=7.5,seat:s.place==='seat'||aisle&&Math.abs(nearestCabinRow(s.z)-s.z)<=.85};
}
export function stepCabin(s,keys,dt){
 if(s.place!=='aisle'||!Number.isFinite(dt)||dt<=0)return s;
 dt=Math.min(.1,dt);
 s.x=clamp(s.x+(Number(!!keys.right)-Number(!!keys.left))*dt*1.4,-.55,.55);
 s.z=clamp(s.z+(Number(!!keys.down)-Number(!!keys.up))*dt*2,-10,8.7);return s;
}
export function useCabinToilet(s){
 if(s.place==='toilet'){s.place='aisle';s.x=0;s.z=8.3;return true}
 if(!cabinActions(s).toilet||s.place!=='aisle')return false;
 s.place='toilet';s.x=1.36;s.z=9.4;return true;
}
export function useCabinSeat(s){
 if(s.place==='seat'){s.place='aisle';s.x=0;s.z=s.returnZ;return true}
 if(!cabinActions(s).seat||s.place!=='aisle')return false;
 s.returnZ=s.z;s.z=nearestCabinRow(s.z)-.12;s.x=s.x<0?-1.38:1.38;s.place='seat';return true;
}
export function cabinEyeHeight(s){return s.place==='seat'?-.38:s.place==='toilet'?0:.08}
