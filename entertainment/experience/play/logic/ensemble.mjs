import {Act,clamp,mix} from './base.mjs'
export const BAR=2, LOOP=5, STEPS=LOOP*30, PARTS=10
// Motion is normalized to a shoulder-width rig, never a photograph.
// [lean, crouch, left / right upper arm, forearm, thigh, shin, nod, hop]
export const pose=(lean=0,l=.22,r=.22,squat=.05)=>[
  lean,squat,l,r,l+.14,r+.14,.12+squat*.42,.12+squat*.42,
  .1+squat*.28,.1+squat*.28,lean*.3,0]
export function dance(t,i=0){
  const f=t*Math.PI*2+i*.62,a=Math.sin(f),b=Math.cos(f*.5),q=Math.sin(f*2+.54)
  return [.46*a,.13+.13*q,.5+.46*b,.5-.46*b,.65+.31*Math.sin(f*.5-1),
    .65-.31*Math.sin(f*.5-1),.17+.17*a,.17-.17*a,.12+.14*b,.12-.14*b,.18*a,.08*(1-q)]
}
export function interpolate(a,b,u){return a.map((v,i)=>mix(v,b[i],u))}
export function sample(take,t,mirror=false){
  const pos=((t%LOOP+LOOP)%LOOP)*STEPS/LOOP,i=Math.floor(pos)%STEPS
  const f=interpolate(take[i],take[(i+1)%STEPS],pos%1)
  if(mirror){
    f[0]*=-1;f[10]*=-1
    for(let k=2;k<10;k+=2)[f[k],f[k+1]]=[f[k+1],f[k]]
  }
  return f
}
export class Ensemble extends Act {
  stage='count'
  takes=Array(PARTS).fill(null)
  slot=0
  next=BAR
  pending=[]
  formation=0
  canon=false
  retake=false
  bows=0
  live=pose()
  get count(){return this.takes.filter(Boolean).length}
  get beat(){return Math.floor(this.t*2)}
  get timeLeft(){return Math.max(0,this.next-this.t)}
  // The move on show. The next one starts a beat early, so there is time to catch it.
  get shown(){return Math.min(PARTS-1,this.slot+Number(this.stage==='record'&&!this.retake&&this.timeLeft<.5))}
  // What Bito has to say right now, by name.
  get line(){
    if(this.stage==='count')return this.retake?'retake':'count'
    if(this.stage==='record')return 'move'+this.shown
    return this.bows===1&&this.age<2.4?'done':''
  }
  redo(slot){
    if(this.stage!=='show'||!this.takes[slot])return
    this.slot=slot;this.retake=true;this.pending=[]
    this.next=Math.ceil((this.t-.00001)*2)/2+BAR
    this.enter('count')
  }
  show(){
    if(!this.count)return
    this.pending=[];this.retake=false;this.bows++;this.enter('show')
  }
  step(dt,c={}){
    const beat=this.beat
    this.advance(dt)
    if(c.figure)this.live=interpolate(this.live,c.figure,1-Math.exp(-28*dt))
    if(this.beat!==beat)this.cue('beat',this.beat)
    if(this.stage==='show')return
    if(this.stage==='count'&&this.t+1e-6>=this.next){
      this.next+=LOOP;this.enter('record')
    }
    if(this.stage!=='record')return
    const u=clamp(1-(this.next-this.t)/LOOP)
    while(this.pending.length<STEPS && this.pending.length/STEPS<=u+1e-6){
      this.pending.push([...this.live])
    }
    if(this.t+1e-6>=this.next){
      // A retake starts on the next beat. Put each frame back on the same
      // beat the other nine were performing during that recording.
      const origin=this.next-LOOP-BAR
      const delay=this.canon?this.slot*.25:0
      const mirror=this.formation===2&&this.slot%2===1
      this.takes[this.slot]=this.retake?this.pending.map((_,i)=>
        sample(this.pending,i*LOOP/STEPS+delay-origin,mirror)
      ):this.pending
      this.pending=[]
      this.cue('take',this.slot)
      if(this.retake||this.count===PARTS)this.show()
      else{this.next+=LOOP;this.slot++;this.age=0}
    }
  }
  read(i){
    if(this.stage!=='show'&&i===this.slot)return this.live
    if(!this.takes[i])return null
    return sample(this.takes[i],this.t-BAR-(this.canon?i*.25:0),this.formation===2&&i%2===1)
  }
}
