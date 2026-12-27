// Compact cosmetic wire format: bounded preset index, never arbitrary colors,
// assets, URLs, coordinates, or authority over the city.
export const STYLE_FIELDS=Object.freeze({
 shirt:Object.freeze(['#2e748c','#c65045','#528b54','#d4a341','#765697']),
 skin:Object.freeze(['#f0bf93','#d49a6d','#aa7756','#754c36']),
 hair:Object.freeze(['#4e392b','#242a2d','#d5b36b','#ac643c','#c3c1b6']),
 pants:Object.freeze(['#34495c','#536e87','#384a37','#8d6951']),
 hat:Object.freeze(['none','cap','beanie'])
});
export const STYLE_COUNT=Object.values(STYLE_FIELDS).reduce((n,values)=>n*values.length,1);
export const validStyleCode=code=>Number.isInteger(code)&&code>=0&&code<STYLE_COUNT;
export function encodeStyle(style){
 let code=0,multiplier=1;
 for(const [key,values] of Object.entries(STYLE_FIELDS)){
  const index=values.indexOf(style?.[key]);code+=Math.max(0,index)*multiplier;multiplier*=values.length;
 }
 return code;
}
export function decodeStyle(code=0){
 if(!validStyleCode(code))code=0;
 const style={};for(const [key,values] of Object.entries(STYLE_FIELDS)){style[key]=values[code%values.length];code=Math.floor(code/values.length)}
 return style;
}
export function validPoseLook(mode,look){return look===undefined||(mode==='walk'?validStyleCode(look):mode==='drive'?Number.isInteger(look)&&look>=0&&look<3:false)}
