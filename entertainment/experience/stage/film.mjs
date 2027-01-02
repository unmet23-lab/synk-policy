// Fifteen seconds to keep. Nothing was filmed: the same memories are played once
// more, one new person on every beat, and the last twenty beats as they happened.
import {TEN,POSE,DROP,UNISON,BPM,seconds,swing,forming,between} from './plan.mjs'
import {PARTS,LEAD,STRIKE} from './band.mjs'
import {follow,FRONT} from './show.mjs'
const BUILD=10,FROM=POSE-20,HOLD=1.6
export const long=seconds(BUILD+20)+HOLD
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),ease=t=>t*t*(3-2*t)

// The person, as the last part saw them. For as long as they were out of sight they dance
// what their first copy remembers, there where they stood last.
function lead(show,beat){
  const f=show.reel?.at(Math.min(POSE,beat),1.5);if(f)return {frame:f,x:f.x,y:f.y,tall:f.tall,lamp:f.base||f}
  const c=show.copies[0],to=show.slow;if(!c||!to)return null
  const own=show.own(c,beat);return {frame:own,...follow(own,to,show.wide),lamp:to}
}
// Who is in the picture at this moment of the film.
export function cast(show,t){
  const beat=t*BPM/60,later=FROM+(beat-BUILD),list=[],n=show.copies.length
  const pulse=Math.exp(-(beat%1)*3.2)*.16
  show.copies.forEach((c,i)=>{
    if(beat<BUILD){
      const born=bornAt(i,n);if(beat<born)return
      const f=c.take.at(c.zero+swing(beat));list.push({frame:f,...follow(f,c.to,show.wide),key:1+pulse,flash:.7*Math.exp(-(beat-born)*2.6),lamp:c.to,part:c.part,deep:c.to.y+i*1e-4})
    }else{
      const wait=(i+1)*.5*(1-ease(clamp((later-UNISON)/2,0,1))),f=show.led(c,later-wait),to=between(c.to,c.form,forming(later))
      list.push({frame:f,...follow(f,to,show.wide),key:1+pulse+burst(beat)*.7,flash:.5*Math.exp(-(beat-BUILD)*1.6),lamp:to,part:c.part,deep:to.y+i*1e-4})
    }
  })
  const me=beat>=BUILD-1&&lead(show,Math.max(DROP,later));if(me)list.push({...me,key:1.1+pulse+burst(beat)*.7,flash:.7*Math.exp(-(beat-BUILD+1)*2.6),deep:me.frame.near?FRONT:me.lamp.y})
  for(const p of list)p.haze=p.frame.fog??0
  return list.sort((a,b)=>a.deep-b.deep)
}
const bornAt=(i,n)=>i*(BUILD-1)/Math.max(1,n),burst=beat=>beat<BUILD+20?0:Math.exp(-(beat-BUILD-20)*2.1)
// Everybody who is in sight now or in a moment: the picture opens up ahead of them.
export function sight(show,t){
  const beat=t*BPM/60,n=show.copies.length,need=[1,1,0,0],put=s=>{const half=.3*s.tall/show.wide;need[0]=Math.min(need[0],1-s.x-half);need[2]=Math.max(need[2],1-s.x+half);need[1]=Math.min(need[1],s.y-s.tall*1.1);need[3]=Math.max(need[3],s.y+s.tall*.05)}
  show.copies.forEach((c,i)=>{if(!i||beat>=bornAt(i,n)-3)put(c.to);if(c.form&&beat>BUILD+2)put(c.form)});if(beat>BUILD-2.2){const me=lead(show,DROP);if(me)put(me.lamp)}
  return need.map(v=>clamp(v,0,1))
}
async function sound(band){
  const c=new OfflineAudioContext(2,Math.round(48000*long),48000),out=c.createGain(),guard=c.createDynamicsCompressor()
  guard.threshold.value=-5;guard.ratio.value=12;guard.attack.value=.002;guard.release.value=.12;out.gain.value=.9;out.connect(guard);guard.connect(c.destination)
  const play=(name,at,from,to,level=1)=>{const b=band.buffers.get(name);if(!b)return;const n=c.createBufferSource(),g=c.createGain();n.buffer=b;g.gain.setValueAtTime(level,0);g.gain.setValueAtTime(level,Math.max(0,to-.02));g.gain.linearRampToValueAtTime(0,to+.05);n.connect(g);g.connect(out);n.start(at,from);n.stop(to+.1)}
  PARTS.forEach((name,i)=>{const at=seconds(i?i-1:0);play(name,at,LEAD+at,seconds(BUILD))})
  play('finale',seconds(BUILD),LEAD+seconds(FROM-DROP),seconds(BUILD+20))
  const hit=(name,beat,level)=>play(name,Math.max(0,seconds(beat)-STRIKE),seconds(beat)<STRIKE?STRIKE-seconds(beat):0,long,level),n=TEN-1
  for(let i=0;i<n;i++)hit('lamp',bornAt(i,n),.7);hit('lamp',BUILD,1);hit('shot',BUILD+20,.8)
  return c.startRendering()
}
// One picture of the film, `dt` seconds after the one before.
function draw(show,t,dt){
  const sign=show.stage.sign,beat=t*BPM/60,people=cast(show,t),want=show.stage.view(sight(show,t),show.gpu.canvas)
  dt?show.stage.move(want,dt):show.stage.win=want;show.stage.base=.16+burst(beat)*.95
  if(beat<BUILD){sign.write([String(Math.min(TEN,people.length))]);sign.light=.92}else sign.light=beat<BUILD+4?.92*(1-ease(clamp(beat-BUILD-3,0,1))):0
  if(beat>=BUILD)sign.write(['열 명의 나'])
  if(beat>BUILD+19)sign.light=.92*ease(clamp((beat-BUILD-19)*2,0,1))
  if(beat>BUILD+20.4)sign.mark(show.mark,.86*ease(clamp((beat-BUILD-20.4)*1.6,0,1)))
  show.stage.draw({dark:1,time:t,people})
}
export async function film({show,band,mark}){
  if(!show.copies.length)throw Error('nobody')
  show.mark=mark;return {long,music:await sound(band),draw:(t,dt)=>draw(show,t,dt)}
}
