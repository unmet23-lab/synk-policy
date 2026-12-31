import {Act,clamp,approach,mix} from './base.web.mjs'

export const RAID=18, WARN=1.18, RANGE=7.6, THANKS=2.05, CALL=1.3
export const sites=[-6.4,-3.8,-1.25,1.25,3.8,6.4]
export const friends=['mongle','yuzu','bito','solio','moru']
export function blast(hit){
  if(hit.kind==='wave')return [[0,9]]
  if(hit.kind==='fork')return [[hit.x,1.48],[hit.x>0?hit.x-6:hit.x+6,1.48]]
  return [[hit.x,2.15]]
}
// What one blow brings down on the quay.
const razed=hit=>{
  const zones=hit.kind==='wave'?[[hit.x,2.22]]:blast(hit)
  return sites.flatMap((p,i)=>zones.some(([point,r])=>Math.abs(point-p)<r+.13)?[i]:[])
}
// An attack fits in a link. Two letters say when a blow falls and whether it is
// a wave, two say where, and the aim in between is kept three times a second.
const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',LOOK=3
const pair=n=>ABC[n>>6]+ABC[n&63],value=s=>ABC.indexOf(s[0])*64+ABC.indexOf(s[1])
const seal=s=>ABC[[...s].reduce((n,c)=>(n*31+c.charCodeAt(0))%4093,7)%64]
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
  early=null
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
  // Five friends adrift. Before each attack the next in line hails from a raft.
  // Whoever was missed goes to the back of the line, whoever was met rides
  // along to the end, and with everybody aboard all that is left is to get away.
  queue=[...friends]
  met=[]
  guest=null
  near=0
  chain=0
  shake=0
  lastStrike=false
  lastJump=false
  takes=0
  get saved(){return this.met.length}
  get score(){return this.buildings.size*100+this.saved*200+this.near*75+this.hull*150}
  // The monster mirrors the previously played aim, on the strike clock.
  get replayAim(){
    const pos=Math.max(0,(this.age-WARN)*24),i=Math.floor(pos)
    if(!this.path.length)return 0
    return mix(this.path[i]??this.path[this.path.length-1],this.path[i+1]??this.path[this.path.length-1],pos-i)
  }
  get incoming(){return this.tape[this.impacts.length]}
  get countdown(){return this.incoming?this.incoming.time-this.age:Infinity}
  get buoy(){
    const hit=this.incoming
    if(!hit)return null
    return clamp(hit.x+(hit.x>0?-1:1)*(hit.kind==='fork'?3:2.9),-7,7)
  }
  get adrift(){return this.incoming&&this.queue[0]||null}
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
    this.cooldown=kind==='wave'?1.68:1.07;this.early=null
    for(const i of razed(hit))this.buildings.add(i)
    this.shake=1;this.cue('strike',hit);return true
  }
  // This attack as letters for a link, or nothing when there is none to survive.
  share(){
    if(this.tape.length<3)return ''
    const blows=this.tape.map(h=>pair(Math.min(RAID*100-1,Math.round((h.time-WARN)*100))*2+(h.kind==='wave'))+pair(Math.round((h.x+RANGE)*100))).join('')
    const looks=this.receivedLooks??Array.from({length:RAID*LOOK+1},(_,i)=>ABC[Math.round(((this.path[Math.min(i*24/LOOK,this.path.length-1)]??0)+RANGE)/(RANGE*2)*63)]).join('')
    const code='1'+ABC[this.tape.length]+blows+looks
    return code+seal(code)
  }
  // Somebody else's attack, ready to be survived. null for anything else.
  static from(code){
    if(typeof code!=='string'||code.length>200||!/^1[\w-]+$/.test(code)||seal(code.slice(0,-1))!==code[code.length-1])return null
    const n=ABC.indexOf(code[1]),looks=code.slice(2+n*4,-1),g=new Harbor()
    if(n<3||looks.length!==RAID*LOOK+1)return null
    for(let i=0,free=0;i<n;i++){
      const at=code.slice(2+i*4,6+i*4),time=value(at),x=Math.round(value(at.slice(2))-RANGE*100)/100,wave=time%2===1,when=(time>>1)/100
      if(when<free-.02||when>=RAID||Math.abs(x)>RANGE)return null
      const hit=Object.freeze({time:when+WARN,x,kind:wave?'wave':g.nextKind})
      free=when+(wave?1.68:1.07);g.tape.push(hit)
      if(!wave)g.claws++
      for(const k of razed(hit))g.buildings.add(k)
    }
    // At a shared timestamp, the rendered path favours the strike.
    // Keep the original aim samples for re-sharing without a second rounding.
    g.receivedLooks=looks
    // His eyes pass through every blow exactly where it fell.
    const keys=[...Array.from(looks,(c,i)=>[i/LOOK,ABC.indexOf(c)/63*RANGE*2-RANGE]),...g.tape.map(h=>[h.time-WARN,h.x])].sort((a,b)=>a[0]-b[0])
    for(let i=0,k=0;i<=RAID*24;i++){
      const t=i/24
      while(k<keys.length-2&&keys[k+1][0]<=t)k++
      const [a,b]=[keys[k],keys[k+1]]
      g.path.push(mix(a[1],b[1],clamp((t-a[0])/Math.max(.001,b[0]-a[0]))))
    }
    g.enter('switch');return g
  }
  defend(){
    if(this.tape.length<3)return false
    this.sank=0;this.takes++;this.impacts=[];this.hull=4
    this.queue=[...friends];this.met=[];this.guest=null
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
      // A press that came while the last blow was still under way was not in vain:
      // it falls the moment a paw is free, on whatever is pointed at by then.
      if(this.early&&this.cooldown<=0&&!c.body){
        if(Number.isFinite(c.aim))this.aim=clamp(target,-RANGE,RANGE)
        this.hit(this.early)
      }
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
        else if(!c.body)this.early={charged:!!c.charged}
        else if(c.charged&&this.cooldown<1.08)this.wavePending=true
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
      const h=this.incoming,who=this.adrift
      const gap=damage(h,this.x),wave=h.kind==='wave',ok=wave?this.y>.71:gap>0
      const rescue=ok&&who&&Math.abs(this.buoy-this.x)<1.13
      this.impacts.push({...h})
      if(who){this.queue.shift();if(!rescue)this.queue.push(who)}
      if(ok){
        this.chain++
        if(!wave&&gap<1.1)this.near++
        if(rescue)this.welcome(who)
        else this.cue('dodge',this.chain)
      }else{this.shake=1;this.chain=0;this.hull--;this.cue('crash',h)}
      this.cue('break',h)
    }
    if(this.hull&&!this.incoming&&this.age>this.tape[this.tape.length-1].time+1.16&&!(this.t-this.guest?.at<2.1))this.complete()
  }
  welcome(who){
    this.met.push(who)
    // Thanks only if the next in line still has the time to call and be read.
    this.guest={who,at:this.t,room:!this.queue.length||this.countdown>THANKS+CALL}
    this.cue('rescue',who)
    if(this.met.length===friends.length)this.cue('crew')
  }
  complete(){
    this.best=Math.max(this.best,this.score)
    this.record.push({round:this.takes,score:this.score,saved:this.saved,won:this.hull>0})
    if(this.record.length>6)this.record.shift()
    this.enter(this.hull?'win':'lost')
  }
}
