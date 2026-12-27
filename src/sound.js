// Original non-musical procedural game SFX, enabled only after a user gesture.
export class GameSound {
 constructor(){this.ctx=null;this.enabled=false;this.osc=null;this.gain=null}
 async toggle(){
  if(this.enabled){this.enabled=false;if(this.gain)this.gain.gain.setTargetAtTime(0,this.ctx.currentTime,.08);return false}
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return false;
  try{
   if(!this.ctx){this.ctx=new Audio();this.osc=this.ctx.createOscillator();this.gain=this.ctx.createGain();const filter=this.ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=180;this.osc.type='triangle';this.osc.frequency.value=45;this.gain.gain.value=0;this.osc.connect(filter);filter.connect(this.gain);this.gain.connect(this.ctx.destination);this.osc.start()}
   await this.ctx.resume();this.enabled=true;return true;
  }catch{return false}
 }
 update(speed,active){if(!this.enabled||!this.ctx)return;const n=this.ctx.currentTime;this.osc.frequency.setTargetAtTime(32+Math.min(130,Math.abs(speed)*1.2),n,.12);this.gain.gain.setTargetAtTime(active?.035:0,n,.15)}
 ping(){if(!this.enabled||!this.ctx)return;const n=this.ctx.currentTime;const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type='sine';o.frequency.setValueAtTime(520,n);o.frequency.exponentialRampToValueAtTime(220,n+.09);g.gain.setValueAtTime(.035,n);g.gain.exponentialRampToValueAtTime(.001,n+.12);o.connect(g);g.connect(this.ctx.destination);o.start(n);o.stop(n+.14)}
}
