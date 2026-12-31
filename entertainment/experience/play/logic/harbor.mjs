import {Act,clamp,approach,mix} from './base.mjs'

export const RAID=18, WARN=1.18, RANGE=7.6, THANKS=2.05, CALL=1.3
export const sites=[-6.4,-3.8,-1.25,1.25,3.8,6.4]
export const friends=['mongle','yuzu','bito','solio','moru','noya'],SEATS=3
export function blast(hit){
  if(hit.kind==='wave')return [[0,9]]
  if(hit.kind==='fork')return [[hit.x,1.48],[hit.x>0?hit.x-6:hit.x+6,1.48]]
  return [[hit.x,2.15]]
}
export const damage=(hit,x)=>Math.min(...blast(hit).map(([p,r])=>Math.abs(x-p)-r))
export class Harbor extends Act {
  stage='raid'
  tape=[]
  path=[]
  focused=0
  dwell=0
  sank=0
  best=0
  claws=0
  wavePending=false
  record=[]
  impacts=[]
  buildings=new Set()
  aim=0
  x=0
  y=0
  speed=0
  jumpAge=9
  cooldown=0
  hull=4
  saved=0
  // Six friends adrift. Before each attack the next in line hails from a raft.
  // Whoever was missed, or made room on the boat, goes to the back of the line.
  queue=[...friends]
  aboard=[]
  met=[]
  guest=null
  near=0
  chain=0
  shake=0
  lastStrike=false
  lastJump=false
  takes=0
  get score(){return this.buildings.size*100+this.saved*200+this.near*75+this.hull*150}
  // The monster mirrors the previously played aim, on the strike clock.
  get replayAim(){
    const pos=Math.max(0,(this.age-WARN)*24),i=Math.floor(pos)
    if(!this.path.length)return 0
    const last=this.path[this.path.length-1]
    return mix(this.path[i]??last,this.path[i+1]??last,pos-i)
  }
  get incoming(){return this.tape[this.impacts.length]}
  get countdown(){return this.incoming?this.incoming.time-this.age:Infinity}
  get buoy(){
    const hit=this.incoming
    if(!hit)return null
    return clamp(hit.x+(hit.x>0?-1:1)*(hit.kind==='fork'?3:2.9),-7,7)
  }
  get adrift(){return this.incoming?this.queue[0]:null}
  // The newest guest gets a word in when the next attack leaves room for it.
  // Whoever is still out there calling matters more.
  get answering(){return !!this.guest?.room&&this.t-this.guest.at<THANKS}
  // Who has the floor right now, by name. The bubble and the voice both follow
  // it, so nobody is heard over somebody else's words.
  get line(){
    if(this.stage!=='boat'||!this.hull)return ''
    if(this.answering)return 'thanks-'+this.guest.who
    return this.adrift&&this.countdown>.25?'call-'+this.adrift:''
  }
  get nextKind(){return (this.claws+1)%3===0?'fork':'claw'}
  hit(c){
    if(this.cooldown>0||this.age>=RAID)return false
    const kind=c.charged?'wave':this.nextKind
    const x=Math.round(this.aim*100)/100
    const hit=Object.freeze({time:this.age+WARN,x,kind})
    this.tape.push(hit)
    if(kind!=='wave')this.claws++
    this.cooldown=kind==='wave'?1.68:1.07
    const zones=kind==='wave'?[[x,2.22]]:blast(hit)
    sites.forEach((p,i)=>{
      if(zones.some(([point,r])=>Math.abs(point-p)<r+.13))this.buildings.add(i)
    })
    this.shake=1;this.cue('strike',hit);return true
  }
  defend(){
    if(this.tape.length<3)return false
    this.sank=0;this.takes++;this.impacts=[];this.saved=0;this.hull=4
    this.queue=[...friends];this.aboard=[];this.met=[];this.guest=null
    this.x=this.y=this.speed=this.chain=this.near=0
    this.jumpAge=9;this.shake=0;this.lastJump=true;this.cooldown=0
    this.enter('boat');return true
  }
  step(dt,c={}){
    if(['win','lost','empty','switch'].includes(this.stage))return
    this.advance(dt)
    this.shake=Math.max(0,this.shake-dt*2.8)
    this.cooldown=Math.max(0,this.cooldown-dt)
    if(this.stage==='raid'){
      const target=Number.isFinite(c.aim)?c.aim*RANGE:this.aim+dt*(c.lean||0)*12
      this.aim=clamp(Number.isFinite(c.aim)?approach(this.aim,target,20,dt):target,-RANGE,RANGE)
      if(c.instant&&Number.isFinite(c.aim))this.aim=clamp(target,-RANGE,RANGE)
      while(this.path.length<=Math.floor(this.age*24))this.path.push(this.aim)
      // Reaching a new building by leaning strikes it after a short dwell.
      // A knee bend always takes precedence so a wave is deliberate.
      if(c.body&&this.wavePending&&this.cooldown<=0){
        this.wavePending=false;this.hit({charged:true});this.dwell=-1
      }else if(!c.body)this.wavePending=false
      if(c.body){
        const side=Math.abs(this.aim)>.84?Math.sign(this.aim):0
        const place=side*Math.max(1,Math.ceil(Math.abs(this.aim)/2.56))
        if(place===0){this.focused=0;this.dwell=0}
        if(place!==this.focused||c.lowered){this.dwell=0;this.focused=place}
        if(place&&!c.lowered&&!c.strike&&this.dwell>=0){
          this.dwell+=dt
          if(this.dwell>.23&&this.cooldown<=0){this.hit({});this.dwell=-1}
        }
      }
      if(c.strike&&!this.lastStrike){
        if(this.hit(c))this.dwell=-1
        else if(c.body&&c.charged&&this.cooldown<1.08)this.wavePending=true
      }
      this.lastStrike=!!c.strike
      if(this.age>=RAID)this.enter(this.tape.length<3?'empty':'switch')
      return
    }
    if(!this.hull){
      this.sank+=dt
      this.y=-this.sank*1.37
      if(this.sank>.72)this.complete()
      return
    }
    const input=Number.isFinite(c.aim)?clamp((c.aim*RANGE-this.x)*2,-1,1):c.lean||0
    this.speed=approach(this.speed,input*12.7,16,dt)
    this.x=clamp(this.x+this.speed*dt,-RANGE,RANGE)
    this.jumpAge+=dt
    if(c.jump&&!this.lastJump&&this.jumpAge>.91){this.jumpAge=0;this.cue('jump')}
    this.lastJump=!!c.jump
    this.y=2.65*Math.max(0,1-((this.jumpAge-.37)/.37)**2)
    if(this.incoming&&this.countdown<=1e-7){
      const h=this.incoming
      const gap=damage(h,this.x),rescue=Math.abs(this.buoy-this.x)<1.13
      this.impacts.push({...h})
      const wave=h.kind==='wave',ok=wave?this.y>.71:gap>0,who=this.queue.shift()
      if(ok&&this.hull>0){
        this.chain++
        if(!wave&&gap<1.1)this.near++
        if(rescue)this.board(who)
        else{this.queue.push(who);this.cue('dodge',this.chain)}
      }else if(this.hull>0){
        this.queue.push(who)
        this.shake=1;this.chain=0;this.hull--;this.cue('crash',h)
      }
      this.cue('break',h)
    }
    if(this.hull&&!this.incoming&&this.age>this.tape[this.tape.length-1].time+(this.aboard.length?2.1:1.16))this.complete()
  }
  board(who){
    this.saved++;this.aboard.push(who)
    if(this.aboard.length>SEATS)this.queue.push(this.aboard.shift())
    // Thanks only if the next in line still has the time to call and be read.
    this.guest={who,at:this.t,room:this.countdown>THANKS+CALL}
    this.cue('rescue',who)
    if(this.met.includes(who))return
    this.met.push(who)
    if(this.met.length===friends.length)this.cue('crew')
  }
  complete(){
    this.best=Math.max(this.best,this.score)
    this.record.push({round:this.takes,score:this.score,saved:this.saved,won:this.hull>0})
    if(this.record.length>6)this.record.shift()
    this.enter(this.hull?'win':'lost')
  }
}
