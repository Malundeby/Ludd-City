import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
const derive=promisify(scrypt);
// A configurable, provisional 8–16 digit secret. Never log/store the raw code.
export function validCode(code){return typeof code==='string'&&/^\d{8,16}$/.test(code)}
export async function hashCode(code){
 if(!validCode(code))throw new Error('INVALID_CODE');
 const salt=randomBytes(16).toString('hex');
 const hash=await derive(code,salt,64);
 return 'scrypt-v1:'+salt+':'+hash.toString('hex');
}
export async function verifyCode(code,stored){
 if(!validCode(code)||typeof stored!=='string')return false;
 const m=/^scrypt-v1:([0-9a-f]{32}):([0-9a-f]{128})$/.exec(stored);
 if(!m)return false;
 const hash=await derive(code,m[1],64);
 return timingSafeEqual(hash,Buffer.from(m[2],'hex'));
}
export const newSessionToken=()=>randomBytes(32).toString('base64url');
export function tokenDigest(token){
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))return null;
 return createHash('sha256').update(token).digest('hex');
}
