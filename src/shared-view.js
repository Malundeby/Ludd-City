// No persisted tokens or client-authoritative balance. Validate full snapshots at the UI boundary.
import {parseCity} from './city-state.js';
export function validSharedSnapshot(state,playerId){
 if(!state||!Number.isSafeInteger(state.revision)||state.revision<0||!Array.isArray(state.members)||state.members.length<1||state.members.length>4||typeof state.admissionsOpen!=='boolean')return false;
 const ids=new Set();
 for(const m of state.members){if(!m||typeof m.id!=='string'||!m.id||ids.has(m.id)||!['mayor','member'].includes(m.role)||!Number.isSafeInteger(m.wallet)||m.wallet<0)return false;ids.add(m.id)}
 if(!ids.has(playerId)||state.members.filter(m=>m.role==='mayor').length!==1)return false;
 try{if(!parseCity(JSON.stringify(state.city)))return false}catch{return false}
 return state.city.objects.every(o=>typeof o.ownerId==='string'&&ids.has(o.ownerId));
}
export function mayDemolish(state,playerId,object){return !!state?.members.some(m=>m.id===playerId&&(m.role==='mayor'||object?.ownerId===playerId))}
export function sharedError(e){return ({
 INVALID_LOGIN:'Feil bykode, navn eller passord.',
 TRY_LATER:'For mange forsøk. Vent litt og prøv igjen.',
 UNAUTHENTICATED:'Logg inn på nytt.',
 STALE_REVISION:'Byen har endret seg. Prøv på nytt.',
 NOT_OWNER:'Du kan bare rive det du har bygget selv.',
 MAYOR_ONLY:'Dette kan bare ordføreren gjøre.',
 INVALID_PAYMENT:'Sjekk beløpet og bykassen.',
 COMMAND_PENDING:'Vent til forrige handling er ferdig.',
 NOT_CONNECTED:'Ingen forbindelse til byen.',
 INVALID_SNAPSHOT:'Byen kunne ikke lastes inn.',
})[e?.code||e?.message]||'Kunne ikke nå byen. Prøv igjen.'}
