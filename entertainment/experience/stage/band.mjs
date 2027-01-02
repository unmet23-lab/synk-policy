// The song belongs to the people in the room. Each of them carries one part of it
// and it sounds from where they stand. With all ten out, the whole song opens up.
import {HUSH,DROP,POSE,TEN,STARTS,birth,seconds,beats} from './plan.mjs'
import {Ear} from './ear.mjs'
export const PARTS=['pulse','snare','keys','hat','strings','guitar','voice','bells','brass','air']
export const BARS=8,LEAD=.25,STRIKE=.05
// A stage lamp comes on with every arrival, and a shutter closes on the last pose:
// [sound, beat, loudness, whose place it comes from].
export const hits=[['lamp',0,.95,0],...STARTS.map((_,k)=>['lamp',birth(k),.7,k+1]),['lamp',DROP,1,0],['shot',POSE,.8,0],...STARTS.map((_,k)=>['lamp',POSE+.85+(TEN-2-k)*.5,.34,k+1])]
export const sounds=[...PARTS,'finale','lamp','shot']

export class Band extends Ear {
  constructor(){super(sounds);this.parts=[]}
  // The beat that is being heard right now.
  get beat(){return beats(this.heard)}
  start(after=.06){
    const c=this.ctx,t=this.origin=c.currentTime+after,L=seconds(BARS*4)
    this.parts=PARTS.map((name,i)=>{
      const node=c.createBufferSource(),gain=c.createGain(),pan=c.createStereoPanner?.()
      node.buffer=this.buffers.get(name)||null;node.loop=true;node.loopStart=LEAD;node.loopEnd=LEAD+L
      gain.gain.value=i?0:1;node.connect(gain);pan?(gain.connect(pan),pan.connect(this.out)):gain.connect(this.out)
      if(node.buffer)node.start(t,LEAD)
      const cut=t+seconds(HUSH);gain.gain.setValueAtTime(i?0:1,t)
      if(i){const at=t+seconds(birth(i-1));gain.gain.setValueAtTime(0,at-.004);gain.gain.linearRampToValueAtTime(1,at+.012)}
      gain.gain.setValueAtTime(1,cut-.02);gain.gain.linearRampToValueAtTime(0,cut+.05)
      // After the last pose the parts leave one by one, the newest first.
      const back=t+seconds(POSE);gain.gain.setValueAtTime(0,back-.01);gain.gain.linearRampToValueAtTime(.8,back+.02)
      const gone=t+seconds(POSE+.8+(i?TEN-1-i:TEN)*.5);gain.gain.setValueAtTime(.8,gone);gain.gain.linearRampToValueAtTime(0,gone+(i?.12:.5))
      return {name,node,gain,pan}
    })
    const whole=this.whole={node:c.createBufferSource(),gain:c.createGain()}
    whole.node.buffer=this.buffers.get('finale')||null;whole.node.connect(whole.gain);whole.gain.connect(this.out)
    if(whole.node.buffer)whole.node.start(t+seconds(DROP),LEAD)
    this.struck=hits.map(([name,beat,level,who])=>{
      const node=c.createBufferSource(),gain=c.createGain(),part=this.parts[who];node.buffer=this.buffers.get(name)||null;gain.gain.value=level
      node.connect(gain);gain.connect(part.pan||this.out);if(node.buffer)node.start(Math.max(c.currentTime,t+seconds(beat)-STRIKE));return {node,gain}
    })
    const end=t+seconds(POSE);whole.gain.gain.setValueAtTime(1,t);whole.gain.gain.setValueAtTime(1,end-.02);whole.gain.gain.linearRampToValueAtTime(0,end+.06)
    return t
  }
  // Where the person who carries part i stands: 0 is the left edge of the mirror, 1 the right.
  place(i,x){const p=this.parts[i]?.pan;if(p)p.pan.setTargetAtTime(Math.max(-.85,Math.min(.85,(x-.5)*1.9)),this.ctx.currentTime,.08)}
  stop(fade=.25){
    const c=this.ctx;if(!c||this.origin===null)return
    for(const p of [...this.parts,this.whole,...this.struck])try{p.gain.gain.cancelScheduledValues(c.currentTime);p.gain.gain.setTargetAtTime(0,c.currentTime,fade/3);p.node.stop(c.currentTime+fade*1.6)}catch{}
    this.parts=[];this.origin=null
  }
}
