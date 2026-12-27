// Vercel-only edge adapter. Never package env values into a client build.
import {isIP} from 'node:net';
import pg from 'pg';
import {attachDatabasePool} from '@vercel/functions';
import {createHandler} from '../http.js';
let handler;
export function trustedNetworkKey(request){
 // Vercel overwrites this header at ingress. Fail closed outside that host.
 if(process.env.VERCEL!=='1')return null;
 const ip=request.headers.get('x-vercel-forwarded-for')?.trim();
 return ip&&isIP(ip)?ip:null;
}
function getHandler(){
 if(handler)return handler;
 const {DATABASE_URL,LUDD_LOGIN_PEPPER,LUDD_ALLOWED_ORIGIN}=process.env;
 if(!DATABASE_URL||!LUDD_LOGIN_PEPPER||LUDD_LOGIN_PEPPER.length<32||!LUDD_ALLOWED_ORIGIN)throw Error('SERVER_NOT_CONFIGURED');
 const pool=new pg.Pool({connectionString:DATABASE_URL,max:3,connectionTimeoutMillis:5000,idleTimeoutMillis:15000});
 attachDatabasePool(pool);
 pool.on('error',()=>{}); // Return generic API errors; never expose connection information.
 handler=createHandler({pool,origin:LUDD_ALLOWED_ORIGIN,pepper:LUDD_LOGIN_PEPPER,networkFromRequest:trustedNetworkKey,peerSignaling:process.env.LUDD_PEER_SIGNALING==='1'});
 return handler;
}
export default {async fetch(request){
 // Refuse requests entirely until the deployment's env is set.
 try{return await getHandler()(request)}catch{return new Response(JSON.stringify({ok:false,code:'SERVER_NOT_CONFIGURED'}),{status:503,headers:{'content-type':'application/json','cache-control':'no-store','access-control-allow-origin':process.env.LUDD_ALLOWED_ORIGIN||'https://malundeby.github.io'}})}
}};
