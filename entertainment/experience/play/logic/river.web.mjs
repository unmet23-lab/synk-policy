import {Act,STEP,clamp,approach,mix} from './base.web.mjs'
export const FINISH=1380,GRAVITY=26
export const marks=[130,290,440,595,780,970,1120,1310]
export const bridges=marks.map((z,i)=>({z,x:[-5.6,2,5.8,-2.4,-6.1,4,0,-4][i],i,span:i<2?6.2:5}))
// Seven boats cross his way. half: how wide of its middle it still hits, high: what he has to clear.
const FLEET={swan:[2.3,1.5],taxi:[2.6,1.6],tug:[2.3,1.9],ship:[2.9,4.6]}
export const vessels=[215,362,515,712,853,1055,1220].map((z,i)=>{
  const kind=['swan','taxi','ship','swan','tug','ship','taxi'][i],[half,high]=FLEET[kind]
  return {z,i,kind,half,high}
})
export const ferry=(i,t)=>6.8*Math.sin(t*.34+i*1.95)
export const heading=(i,t)=>Math.cos(t*.34+i*1.95)
export const section=z=>z<440?0:z<970?1:2
export const metronome=.21,late=.113
// The path he took, every tenth of a second. One line of it is x and y in centimetres and z in tenths.
export const BEAT=.1
export function along(track,t){
  const i=Math.floor(t/BEAT),a=track?.[i],b=track?.[i+1]
  if(!a||!b||t<0)return null
  const k=t/BEAT-i
  return {x:mix(a[0],b[0],k)/100,y:mix(a[1],b[1],k)/100,z:mix(a[2],b[2],k)/10}
}
// The shared knee pulse fires before the player is quite upright. A finished
// camera stroke can earn a normal bounce. Perfect timing is always unassisted.
const extension=.17,finishBy=.205
export class River extends Act {
  // The first touch throws him: he leaves the water he was floating on.
  stage='run'
  y=0
  vy=13.2
  x=0
  z=0
  velocity=0
  speed=26
  score=0
  chain=0
  perfect=0
  hit=0
  early=false
  gates=0
  jumps=0
  bestChain=0
  energy=5
  stamp=-5
  knee=false
  extended=false
  deepest=0
  rising=-1
  deadline=late
  lastJump=false
  boost=0
  air=13.2*2/GRAVITY
  splash=0
  shake=0
  contact=null
  finishHeight=0
  spin=false
  track=[]
  // What was steered and pressed, step by step.
  log=[]
  past=null
  // Where he was at this very moment of his best run.
  get rival(){return this.stage==='run'?along(this.past,this.t):null}
  // The bridge he comes to next.
  get next(){return bridges.find(b=>b.z>this.z)??bridges[bridges.length-1]}
  get ready(){return this.vy<=0&&(this.contact!==null||this.toWater<metronome)}
  get tooEarly(){
    // The knee signal arrives before the legs finish straightening.
    // Keep the beat visible while this same landing can still succeed.
    if(this.stamp<0)return false
    const finishing=this.knee&&(this.extended||this.t-this.stamp<=extension)
    const lead=(this.contact??this.t)+this.toWater-this.stamp
    return lead>metronome+(finishing?extension:0)
  }
  get toWater(){return (this.vy+Math.sqrt(this.vy**2+2*GRAVITY*this.y))/GRAVITY}
  bounce(){
    const diff=(this.contact??this.t)-this.stamp
    const perfect=diff>=-.075&&diff<.115
    const valid=diff>=-(this.knee?this.deadline:late)&&diff<metronome+(this.extended?extension:0)
    const rank=perfect?2:valid?1:0
    this.early=!rank&&this.stamp>=0
    this.contact=null
    this.deepest=0;this.rising=-1;this.knee=this.extended=false;this.deadline=late
    this.jumps++;this.stamp=-5;this.hit=rank;this.splash=1
    if(rank){
      this.chain++;this.bestChain=Math.max(this.bestChain,this.chain)
      this.score+=(rank===2?125:65)+this.chain*10
      if(rank===2)this.perfect++
      if(this.chain%3===0){
        this.boost=2.25;this.energy=Math.min(5,this.energy+1);this.cue('burst')
      }
    }else{
      this.chain=0;this.energy--;this.boost=0
    }
    this.spin=this.chain>0&&this.chain%3===0
    this.vy=this.spin?20.2:rank===2?13.75:rank===1?12.3:11.8
    this.air=this.vy*2/GRAVITY
    this.y=0;this.cue('skip',rank)
    if(this.energy<=0)this.enter('lost')
  }
  step(dt,c={}){
    if(this.stage==='flight'){
      this.advance(dt)
      if(this.age>=4.18)this.enter('win')
      return
    }
    if(this.stage!=='run')return
    if(this.track.length<=this.t/BEAT)this.track.push([Math.round(this.x*100),Math.round(this.y*100),Math.round(this.z*10)])
    this.advance(dt)
    // One attempt per descent. A late grace window helps a real reaction,
    // while a flurry of taps cannot overwrite an earlier miss.
    if(c.jump&&!this.lastJump&&this.vy<=0&&this.stamp<0){
      this.stamp=this.t
      this.knee=!!c.kneeJump
    }
    this.lastJump=!!c.jump
    if(this.vy<=0&&Number.isFinite(c.bend)){
      // A slow camera can deliver the first frame of the rise just after
      // contact. Only a crouch already seen on the descent can qualify.
      if(this.contact===null)this.deepest=Math.max(this.deepest,c.bend)
      if(this.deepest>.49&&this.deepest-c.bend>.12){
        this.rising=this.t
        if(this.contact!==null&&this.t-this.contact<=late&&this.stamp<0)this.deadline=finishBy
        this.deepest=c.bend
      }
      if(this.knee&&this.t-this.stamp<=extension&&c.bend<.08)this.extended=true
    }else{
      this.deepest=0;this.rising=-1
    }
    this.boost=Math.max(0,this.boost-dt)
    this.splash=Math.max(0,this.splash-dt*2.55)
    this.shake=Math.max(0,this.shake-dt*2.25)
    const steer=Number.isFinite(c.aim)?clamp((c.aim*10-this.x)*.9,-1,1):(c.lean||0)
    this.log.push([dt,steer,!!c.jump,!!c.kneeJump,c.bend])
    this.velocity=approach(this.velocity,steer*15.4,9,dt)
    this.x=clamp(this.x+this.velocity*dt,-10.5,10.5)
    const z0=this.z
    this.speed=approach(this.speed,26+section(this.z)*2.5+Math.min(10,this.chain*1.25)+(this.boost?11:0),3,dt)
    this.z+=dt*this.speed
    if(this.contact===null){
      this.y+=dt*(this.vy-GRAVITY*dt*.5)
      this.vy-=GRAVITY*dt
    }
    const arch=bridges.find(b=>z0<b.z&&this.z>=b.z)
    const boat=vessels.find(b=>z0<b.z&&this.z>=b.z)
    if(arch&&Math.abs(this.x-arch.x)<arch.span){
      this.gates++;this.score+=240;this.cue('gate',arch.i)
    }else if((arch&&Math.abs(Math.abs(this.x-arch.x)-arch.span)<1.12)
      ||(boat&&Math.abs(this.x-ferry(boat.i,this.t))<boat.half&&this.y<boat.high)){
      this.shake=1;this.cue('crash');this.chain=0;this.energy--;this.speed*=.76
    }
    if(this.energy<=0)this.enter('lost')
    else if(this.z>=FINISH){
      this.z=FINISH;this.finishHeight=Math.max(0,this.y)
      this.enter(this.bestChain>=3?'flight':'win')
    }else if(this.y<=0){
      this.y=this.vy=0
      if(this.contact===null){
        this.contact=this.t
        // Wait for a knee that was already straightening on approach.
        if(this.t-this.rising<.18&&this.stamp<0)this.deadline=finishBy
      }
      // Briefly skim the water so a press seen just after contact can still land.
      if(this.stamp>=this.contact-metronome-(this.extended?extension:0)||this.t-this.contact>=this.deadline)this.bounce()
    }
  }
}
// The same run once more. It can be wound on to any moment.
export function again(run){
  const g=new River()
  let i=0
  g.past=run.past
  return {g,step(){const [dt,lean,jump,kneeJump,bend]=run.log[i++]??[STEP,0,false];g.step(dt,{lean,jump,kneeJump,bend})}}
}
