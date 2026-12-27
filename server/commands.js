// Server-only authoritative operations. Never trust balance, ownership or role from a browser.
import {newCity,place,bulldoze,cityStats} from '../src/city-state.js';
const fail=(code)=>({ok:false,code});
export function newSharedCity(mayorId){
 return {revision:0,city:newCity(),members:[{id:mayorId,role:'mayor',wallet:0}],admissionsOpen:true};
}
const money=n=>Number.isSafeInteger(n)&&n>0&&n<=1000000000;
export function applyCommand(shared,actorId,command){
 const member=shared.members.find(m=>m.id===actorId);
 if(!member)return fail('NOT_MEMBER');
 if(!command||command.revision!==shared.revision)return fail('STALE_REVISION');
 const next=structuredClone(shared),actor=next.members.find(m=>m.id===actorId);
 if(command.type==='build'){
  const result=place(next.city,command.object);
  if(!result.ok)return fail(result.error);
  result.object.ownerId=actorId;
 }else if(command.type==='demolish'){
  const obj=next.city.objects.find(o=>o.id===command.id);
  if(!obj)return fail('NOT_FOUND');
  if(actor.role!=='mayor'&&obj.ownerId!==actorId)return fail('NOT_OWNER');
  bulldoze(next.city,obj.id);
 }else if(command.type==='pay'){
  if(actor.role!=='mayor')return fail('MAYOR_ONLY');
  const recipient=next.members.find(m=>m.id===command.memberId&&m.id!==actorId);
  if(!recipient||!money(command.amount)||command.amount>next.city.balance||!Number.isSafeInteger(recipient.wallet+command.amount))return fail('INVALID_PAYMENT');
  next.city.balance-=command.amount;recipient.wallet+=command.amount;
 }else if(command.type==='admissions'){
  if(actor.role!=='mayor'||typeof command.open!=='boolean')return fail('MAYOR_ONLY');
  next.admissionsOpen=command.open;
 }else return fail('UNKNOWN_COMMAND');
 next.revision++;return {ok:true,state:next};
}
// Invitation and day advancement are internal trusted operations only, not client commands.
export function admitMember(shared,id){
 if(!shared.admissionsOpen||shared.members.length>=4||shared.members.some(m=>m.id===id))return fail('ADMISSION_CLOSED');
 const next=structuredClone(shared);next.members.push({id,role:'member',wallet:0});next.revision++;return {ok:true,state:next};
}
export function advanceSharedDay(shared){
 const next=structuredClone(shared),income=cityStats(next.city).income;
 if(!Number.isSafeInteger(next.city.balance+income))return fail('BALANCE_LIMIT');
 next.city.day++;next.city.balance+=income;next.revision++;return {ok:true,state:next};
}
