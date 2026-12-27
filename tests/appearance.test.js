import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeStyle,decodeStyle,STYLE_COUNT,validStyleCode} from '../src/appearance.js';
import {createAvatar,applyAvatarStyle,poseAvatar,disposeAvatar} from '../src/avatar.js';
import {validPose,RemotePoses} from '../src/shared-client.js';
test('all wardrobe codes are reversible and old palettes fall back safely',()=>{
 for(let i=0;i<STYLE_COUNT;i++)assert.equal(encodeStyle(decodeStyle(i)),i);
 assert.equal(STYLE_COUNT,1200);assert.equal(encodeStyle({shirt:'https://example.invalid',hat:'unknown'}),0);
 assert.equal(decodeStyle(-1).hair,'#4e392b');assert.equal(validStyleCode(1200),false);
});
test('avatars share geometry but not cosmetic materials, and legs pivot independently',()=>{
 const a=createAvatar(),b=createAvatar();assert.equal(a.root.children[0].geometry,b.root.children[0].geometry);
 assert.notEqual(a.materials.shirt,b.materials.shirt);
 const code=encodeStyle({shirt:'#c65045',hat:'cap'});applyAvatarStyle(a,code);
 assert.equal(a.materials.shirt.color.getHexString(),'c65045');assert.equal(b.materials.shirt.color.getHexString(),'2e748c');
 assert.equal(a.capMesh.visible,true);assert.equal(a.beanieMesh.visible,false);assert.equal(b.capMesh.visible,false);
 poseAvatar(a,Math.PI/2,.5);assert.equal(a.legs[0].rotation.x,.5);assert.equal(a.legs[1].rotation.x,-.5);disposeAvatar(a);disposeAvatar(b);
});
test('optional appearance field is bounded, backward compatible and visual only',()=>{
 const pose={seq:0,mode:'walk',x:0,y:1,z:0,yaw:0};assert.ok(validPose(pose));assert.ok(validPose({...pose,look:1199}));assert.equal(validPose({...pose,look:1200}),false);assert.equal(validPose({...pose,look:'2'}),false);
 assert.ok(validPose({...pose,mode:'drive',look:2}));assert.equal(validPose({...pose,mode:'drive',look:3}),false);assert.equal(validPose({...pose,mode:'plane',look:0}),false);
 const poses=new RemotePoses();assert.ok(poses.push('a',{...pose,look:5},100));assert.ok(poses.push('a',{...pose,seq:1,look:9,x:10},200));assert.equal(poses.sample('a',250).look,9);
});
