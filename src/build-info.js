// Build metadata remains local; measurements are exported only on request.
export const BUILD_ID=typeof __LUDD_BUILD_ID__==='string'?__LUDD_BUILD_ID__:'local-untracked';
export const SHORT_BUILD=BUILD_ID==='local-untracked'?BUILD_ID:BUILD_ID.startsWith('local-')?'local-'+BUILD_ID.slice(6,18)+(BUILD_ID.endsWith('-dirty')?'-dirty':''):BUILD_ID.slice(0,12);
export function benchmarkMetadata(screen,canvas,dpr){
 return {schema:2,buildId:BUILD_ID,screen:{width:screen.width,height:screen.height,dpr},canvas:{width:canvas.width,height:canvas.height},webgl:'2'};
}
