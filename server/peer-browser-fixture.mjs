// CI-only HTTP fixture. Never run against real databases or expose this port.
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createHandler} from './http.js';
import {provisionHousehold} from './provision.js';
const url=new URL(process.env.LUDD_TEST_DATABASE_URL||'postgres://127.0.0.1/ludd_test');
if(url.hostname!=='127.0.0.1'||url.pathname!=='/ludd_test')throw Error('Only local disposable ludd_test database allowed');
const origin=process.env.LUDD_TEST_ORIGIN;
if(!/^http:\/\/127\.0\.0\.1:\d+$/.test(origin||''))throw Error('Only loopback UI origin permitted');
const require=createRequire(new URL('./vercel/package.json',import.meta.url));
const {Pool}=require('pg'),pool=new Pool({connectionString:url.href,max:8});
await pool.query(await readFile(new URL('./schema.sql',import.meta.url),'utf8'));
await pool.query(await readFile(new URL('./peer-schema.sql',import.meta.url),'utf8'));
const family=await provisionHousehold(pool,['Fixture A','Fixture B','Fixture C','Fixture D']);
const handler=createHandler({pool,origin,pepper:'test-only-peer-browser-pepper-12345',networkFromRequest:()=> '127.0.0.1',peerSignaling:true});
const server=createServer(async(req,res)=>{
 try{
  const chunks=[];let n=0;
  for await(const c of req){n+=c.length;if(n>16384){res.writeHead(413).end();return}chunks.push(c)}
  const base='http://127.0.0.1:'+server.address().port;
  const r=await handler(new Request(base+req.url,{method:req.method,headers:req.headers,...(['GET','OPTIONS','HEAD'].includes(req.method)?{}:{body:Buffer.concat(chunks)})}));
  res.writeHead(r.status,Object.fromEntries(r.headers));
  res.end(Buffer.from(await r.arrayBuffer()));
 }catch{res.writeHead(500).end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
// Synthetic one-use test codes are consumed directly by the parent test and
// must not be logged. Nothing here is connected to the owner's database.
process.stdout.write(JSON.stringify({base:'http://127.0.0.1:'+server.address().port+'/api',...family})+'\n');
process.on('SIGTERM',()=>{server.close();void pool.end().finally(()=>process.exit(0))});
