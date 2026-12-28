import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
function sourceBuildId(){
 const ci=process.env.GITHUB_SHA;
 try{
  const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
  const dirty=execFileSync('git',['status','--porcelain'],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
  if(/^[a-f0-9]{40}$/.test(sha))return !dirty&&ci===sha?sha:'local-'+sha+(dirty?'-dirty':'');
 }catch{}
 return 'local-untracked';
}
export default defineConfig({base:'./',define:{__LUDD_BUILD_ID__:JSON.stringify(sourceBuildId())},build:{target:['safari15','ios15'],cssTarget:'safari15',assetsInlineLimit:0,rolldownOptions:{input:{city:resolve(process.cwd(),'index.html'),flight:resolve(process.cwd(),'flytest.html')}}}});
