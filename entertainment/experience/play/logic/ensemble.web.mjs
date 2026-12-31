import {Act,clamp,mix,approach} from './base.web.mjs'
import {meant,idle,doing,fan} from './steps.web.mjs'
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
export function interpolate(a,b,u){return a.map((v,i)=>mix(v,b[i]??0,u))}
export function sample(take,t,mirror=false){
  const pos=((t%LOOP+LOOP)%LOOP)*STEPS/LOOP,i=Math.floor(pos)%STEPS
  const f=interpolate(take[i],take[(i+1)%STEPS],pos%1)
  if(mirror){
    f[0]*=-1;f[10]*=-1
    for(let k=2;k<10;k+=2)[f[k],f[k+1]]=[f[k+1],f[k]]
  }
  return f
}
// The performance, one line for each five seconds: which move, how the ten
// stand (0 a wedge, 1 two rows, 2 a circle, 3 one behind the other), how many
// beats each row waits for the one before it, and whether everyone dances his own.
const act=(move,form,late=0,more)=>({move,form,late,...more})
export const programme=[act(0,0),act(1,1),act(2,3,.5),act(3,1),act(4,0,.5),act(5,0,.5),act(6,2),act(7,1),act(8,3,.5),act(9,0,0,{end:true})]
// Fifteen seconds of it for a film.
export const highlights=[act(0,0),act(8,3,.5),act(9,0,0,{end:true})]
// Which row somebody belongs to, counted in the order a wave runs through them.
export const rank=(form,i)=>form===0?Math.ceil(i/2):form===1?i%5+(i<5?0:.5):i
const FOLLOW=.21,TRAIL=1/60
export class Ensemble extends Act {
  stage='count'
  takes=Array(PARTS).fill(null)
  slot=0
  next=BAR
  pending=[]
  acts=programme
  swap=null
  choosing=false
  aim=-1
  ended=-1
  opens=0
  origin=BAR
  retake=false
  bows=0
  fit=0
  eager=0
  live=[...pose(),0,0]
  trail=[]
  speed=Array(14).fill(0)
  get count(){return this.takes.filter(Boolean).length}
  get beat(){return Math.floor(this.t*2)}
  get timeLeft(){return Math.max(0,this.next-this.t)}
  // The move on show. The next one starts a beat early, so there is time to catch it.
  get shown(){return Math.min(PARTS-1,this.slot+Number(this.stage==='record'&&!this.retake&&this.timeLeft<.5))}
  // Beats since the move being danced began. Counting in, it is not yet zero.
  get step8(){return (this.t-(this.stage==='record'?this.next-LOOP:this.next))*2}
  // What Bito has to say right now, by name.
  get line(){
    if(this.stage==='count')return this.retake?'retake':'count'
    if(this.stage==='record')return 'move'+this.shown
    return this.bows===1&&this.age<2.4?'done':''
  }
  redo(slot){
    if(this.stage!=='show'||!this.takes[slot])return
    this.slot=slot;this.retake=true;this.pending=[];this.choosing=false;this.swap=null
    // On a whole second, so its first beat falls where every move has its first.
    this.next=Math.ceil(this.t-.00001)+BAR
    this.enter('count')
  }
  show(){
    if(!this.count)return
    // The performance starts from here. After one move is danced again, with that one.
    this.origin=this.next;this.ended=-1;this.opens=this.retake?Math.max(0,this.acts.findIndex(a=>a.move===this.slot)):0
    this.pending=[];this.retake=false;this.bows++;this.enter('show')
  }
  // A touch on the stage and the ten take other places, until the next move is over.
  reform(){
    if(this.stage!=='show'||this.choosing)return
    const {form,n}=this.scene();this.swap={form:(form+1)%4,until:n+1};this.cue('reform')
  }
  // Two rows, each in the move he was made of, so one of them can be danced again.
  choose(on=true){this.choosing=on&&this.stage==='show';this.aim=-1}
  // A body is followed as it is. Keys and thumbs say what is meant: the
  // suit then moves like a dancer, with a little spring in every joint.
  dance(raw,dt,thumbs){
    const b=this.stage==='record'?this.step8:0,active=doing(raw)
    this.eager=approach(this.eager,active?1:0,active?12:1.5,dt)
    const {figure,fit}=this.stage==='record'?meant(raw,this.slot,b,thumbs):{figure:[...raw,0,0].slice(0,14),fit:0}
    this.fit=approach(this.fit,active?fit:0,9,dt)
    const goal=interpolate(idle(this.t*2),figure,this.eager)
    for(let i=0;i<14;i++){
      if(i===13){this.live[i]=goal[i];continue}
      const k=i===11?900:330,d=i===11?60:26
      this.speed[i]+=((goal[i]-this.live[i])*k-this.speed[i]*d)*dt;this.live[i]+=this.speed[i]*dt
    }
    this.live[11]=Math.max(0,this.live[11]);this.live[1]=clamp(this.live[1],-.05,1)
  }
  step(dt,c={}){
    const beat=this.beat
    this.advance(dt)
    if(c.figure&&c.keys&&this.stage!=='show')for(let left=dt;left>1e-6;left-=1/120)this.dance(c.figure,Math.min(left,1/120),c.thumbs)
    else if(c.figure){
      this.live=interpolate(this.live,c.figure,1-Math.exp(-28*dt))
      if(this.stage==='record')this.fit=approach(this.fit,meant(this.live,this.slot,this.step8,true).fit,9,dt)
    }
    if(!this.trail.length||this.t-this.trail[this.trail.length-1].t>=TRAIL-1e-6){this.trail.push({t:this.t,f:[...this.live]});if(this.trail.length>140)this.trail.splice(0,40)}
    if(this.beat!==beat){
      this.cue('beat',this.beat)
      // Hands on every other beat, louder with each dancer, as long as you are with it.
      if(this.stage==='count'||this.stage==='record'&&this.beat%2&&this.fit>.5)this.cue('clap',this.stage==='count'?0:this.count+1)
    }
    if(this.stage==='show'){
      const s=this.scene()
      if(s.end&&s.at>=3.32&&s.n!==this.ended&&!this.choosing){this.ended=s.n;this.cue('finale')}
      return
    }
    if(this.stage==='count'&&this.t+1e-6>=this.next){
      this.next+=LOOP;this.enter('record')
    }
    if(this.stage!=='record')return
    const u=clamp(1-(this.next-this.t)/LOOP)
    while(this.pending.length<STEPS && this.pending.length/STEPS<=u+1e-6){
      this.pending.push([...this.live])
    }
    if(this.t+1e-6>=this.next){
      this.takes[this.slot]=this.pending
      this.pending=[]
      this.cue('take',this.slot)
      if(this.retake||this.count===PARTS)this.show()
      else{this.next+=LOOP;this.slot++;this.age=0;this.pending.push([...this.live])}
    }
  }
  // Which part of the performance this is, and how far into it, in seconds.
  scene(t=this.t){
    const u=(t-this.origin)/LOOP+1e-6,n=Math.floor(u),list=this.acts,a=list[(((n+this.opens)%list.length)+list.length)%list.length]
    const at=(u-n)*LOOP,s=this.swap
    if(this.choosing)return {form:1,late:0,n,at}
    return {...a,...s&&n<=s.until&&{form:s.form,late:s.form===3?.5:0},n,at}
  }
  // The live dance as it was a moment ago. Those behind follow like a wave.
  echo(delay){
    const a=this.trail,t=this.t-delay;if(!a.length)return this.live
    let i=a.length-1;while(i>0&&a[i].t>t)i--
    const p=a[i],q=a[i+1];return q&&t>p.t?interpolate(p.f,q.f,(t-p.t)/(q.t-p.t)):p.f
  }
  // row: how far behind the front he stands.
  read(i,row=1){
    const f=this.part(i,row),now=this.stage==='show'&&f&&this.scene()
    return now&&now.form===3&&now.at<1.7?interpolate(fan(i,now.at*2),f,clamp((now.at-1.15)/.5)):f
  }
  part(i,row){
    if(this.choosing&&this.stage==='show')return sample(this.takes[i],this.t-this.origin)
    if(this.stage!=='show')return i===this.slot?this.live:this.takes[i]?this.echo(row*FOLLOW):null
    const {form,late}=this.scene(),t=this.t-late*.5*rank(form,i),{move,end,at}=this.scene(t),take=this.takes[move]
    // Alone at the end: his own move first, then the last pose together.
    if(!take)return this.takes[i]?sample(this.takes[i],t-this.origin):null
    const f=sample(take,t-this.origin)
    if(end&&at<1.6&&this.takes[i]&&i!==move)return interpolate(sample(this.takes[i],t-this.origin),f,clamp((at-1)/.6))
    if(at>.34)return f
    const last=this.takes[this.scene(t-LOOP).move];return last?interpolate(sample(last,t-this.origin),f,clamp(at/.34)):f
  }
}
