// Framework-neutral Request/Response handler. Put behind a trusted hosting proxy.
// No unauthenticated database reads or client-supplied role/balance.
import {login,getSnapshot,revokeSession} from './login.js';
import {runCommand,heartbeat} from './service.js';
const MAX_BODY=16384;
function reply(body,status,origin){return new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':origin,'vary':'Origin','x-content-type-options':'nosniff'}})}
async function jsonLimited(r){
 const reader=r.body?.getReader();if(!reader)throw Error('INVALID_BODY');let n=0,parts=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>MAX_BODY){await reader.cancel();throw Error('BODY_TOO_LARGE')}parts.push(value)}}finally{reader.releaseLock()}
 return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
export function createHandler({pool,origin,pepper,networkFromRequest}){
 if(!origin||!pool||!pepper||typeof networkFromRequest!=='function')throw Error('SERVER_NOT_CONFIGURED');
 return async r=>{
  if(r.headers.get('origin')!==origin)return reply({ok:false,code:'ORIGIN_DENIED'},403,origin);
  if(r.method==='OPTIONS')return new Response(null,{status:204,headers:{'access-control-allow-origin':origin,'access-control-allow-methods':'POST, GET, OPTIONS','access-control-allow-headers':'Content-Type, Authorization','vary':'Origin'}});
  const path=new URL(r.url).pathname.replace(/\/$/,'');
  const token=(r.headers.get('authorization')||'').match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  try{
   let result;
   if(path.endsWith('/login')&&r.method==='POST')result=await login(pool,await jsonLimited(r),{networkKey:networkFromRequest(r),pepper});
   else if(path.endsWith('/logout')&&r.method==='POST')result=await revokeSession(pool,token);
   else if(path.endsWith('/heartbeat')&&r.method==='POST')result=await heartbeat(pool,token);
   else if(path.endsWith('/snapshot')&&r.method==='GET')result=await getSnapshot(pool,token);
   else if(path.endsWith('/command')&&r.method==='POST'){if(!token)return reply({ok:false,code:'UNAUTHENTICATED'},401,origin);const body=await jsonLimited(r);result=await runCommand(pool,token,body.requestId,body.command)}
   else return reply({ok:false,code:'NOT_FOUND'},404,origin);
   return reply(result,result.ok?200:result.code==='TRY_LATER'?429:result.code==='STALE_REVISION'?409:['UNAUTHENTICATED','INVALID_LOGIN'].includes(result.code)?401:400,origin);
  }catch(e){if(e instanceof SyntaxError||['BODY_TOO_LARGE','INVALID_BODY'].includes(e.message))return reply({ok:false,code:'INVALID_BODY'},400,origin);return reply({ok:false,code:'SERVER_ERROR'},500,origin)}
 }
}
