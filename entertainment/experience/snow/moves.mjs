// What the body says: how deep the knees are, when they push off, how wide the arms
// are and which way we lean. Numbers from 0 to 1, whoever stands there and wherever.
import {clamp,ramp,last} from './view.mjs'
const mid=(p,a,b,k)=>(p[a][k]+p[b][k])/2
export class Moves {
  // walking: on the way to or from the camera. steady: for how many seconds the picture of me has
  // stood where it is; a camera that is still in a hand never gives that. away: when I last went further away.
  constructor(){this.now={bend:0,wings:0,lean:0,up:0};this.past=[];this.pops=[];this.walking=false;this.steady=0;this.away=-Infinity}
  // b: what `read` found. t: seconds. wide: width of the picture over its height.
  see(b,t,wide){
    // Somebody else may come back: whoever was away for a moment is measured anew.
    if(!b){this.gone??=t;this.steady=0;if(t-this.gone>1.2)this.mode=this.size=this.foot=undefined;return this.now}this.gone=undefined
    const dt=clamp(t-(this.t??t),0,.25),p=b.joints,s=mid(p,11,12,'y'),h=mid(p,23,24,'y'),span=Math.hypot((p[11].x-p[12].x)*wide,p[11].y-p[12].y)
    // From the shoulders to the lower foot. Behind a desk only the shoulders themselves tell.
    // Feet at the very edge of the picture come and go with every tremble. One way of measuring stays until the other is sure.
    const whole=b.torn<(this.mode==='desk'?.3:this.mode?.7:.5),foot=Math.max(p[27].y,p[28].y),tall=whole?foot-s:0
    if(this.mode!==(whole?'whole':'desk'))this.anew(whole,t)
    this.stir(whole?b.tall:Math.max(.04,span),[mid(p,11,12,'x')*wide,s],t,dt);let bend
    // Feet that wander over the picture are walking to or from the camera. Then our size is
    // measured anew at once. Knees that bend leave the feet where they are, and a trunk that
    // leans forward only looks shorter.
    this.foot??=b.y;this.foot+=(b.y-this.foot)*(1-Math.exp(-dt*3.8));const wander=whole?ramp(Math.abs(b.y-this.foot)/b.tall,.006,.022):0;this.size??=b.tall;this.size=whole?this.size+(b.tall-this.size)*(1-Math.exp(-dt*(27*wander+(b.tall>this.size?.9:this.now.bend>.3?0:.25)))):b.tall
    if(whole){
      // How tall we stand. A guess at first; then whatever has held still for a moment, because
      // a child has shorter legs. Soft knees are soon taken as standing, a held crouch never is:
      // whoever stood taller a moment ago is only down for now.
      const r=tall/Math.max(.05,this.size);this.best??=Math.max(r,.80)
      if(!this.still||Math.abs(r-this.still[0])>.02||wander>.3)this.still=[r,t]
      const held=t-this.still[1];if(held>.2)this.high=Math.max(this.high,r)
      if(!this.stood&&r>.64&&held>.5&&(r>this.high-.08||held>9)){this.stood=true;this.best=r;this.fresh()}
      if(r>this.best)this.best=r;else if(r>this.best*.9)this.best=Math.max(r,this.best-dt*.05)
      bend=clamp((1-r/this.best)/.30)
    }else{
      // Whoever steps back is measured anew all the way, so that the first crouch over there
      // counts. A smaller change may be the crouch itself: slouching takes us a little further
      // away, bending forward closer. Only who stays closer is believed after a while.
      const size=Math.exp(this.quick[0]),unit=Math.max(.04,span);this.rest??=s;this.unit??=unit;this.from??=size
      if(size<this.from*1.12)this.near=t
      if(size<this.from*.78)this.leaving=true
      if(this.leaving||t-this.near>5){if(this.leaving)this.away=t;this.from=this.unit=size;this.rest=s;this.near=t;this.fresh();if(!this.walking)this.leaving=false}
      this.unit+=(unit-this.unit)*(1-Math.exp(-dt*.6));this.rest=Math.min(s,this.rest+dt*.004);bend=clamp((s-this.rest)/(this.unit*.75))
      // A little lower for a while is just how somebody sits. That is believed only slowly: it may be
      // the first half of a crouch.
      if(bend<.34&&this.steady>.6)this.rest+=(s-this.rest)*(1-Math.exp(-dt*.35))
      const l=this.lift;l.push([t,s]);while(l.length>2&&t-l[1][0]>=.07)l.shift();this.rising=(l[0][1]-s)/Math.max(.03,t-l[0][0])/this.unit
    }
    const arm=(sh,wr)=>Math.abs(p[wr].x-p[sh].x)*wide/Math.max(.05,b.tall),level=(sh,wr)=>clamp(1-(p[wr].y-p[sh].y)/b.tall/.24)
    const wings=clamp((Math.min(arm(11,15)*level(11,15),arm(12,16)*level(12,16))-.12)/.13)
    // Mirrored: leaning to the right side of the picture is more than nothing.
    const lean=clamp(-(mid(p,11,12,'x')-mid(p,23,24,'x'))*wide/Math.max(.05,h-s)/.42,-1,1)
    const w=this.now,k=.55;this.now={bend:w.bend+(bend-w.bend)*.75,wings:w.wings+(wings-w.wings)*.4,lean:w.lean+(lean-w.lean)*k,up:b.raised>.02?1:0};this.t=t
    // A push: deep a moment ago, nearly straight now. After it the knees have to go down
    // anew, so that one push is one jump.
    const now=this.now.bend;if(this.low!==undefined){this.low=Math.min(this.low,now);if(now<this.low+.22)return this.now;this.low=undefined}
    this.past.push([t,now]);while(this.past.length&&t-this.past[0][0]>.62)this.past.shift()
    const deep=Math.max(...this.past.map(v=>v[1]))
    if(deep>.42&&now<deep*.52){this.pops.push(whole?{t,deep}:{t,deep,rest:this.rest,unit:this.unit});if(this.pops.length>8)this.pops.shift();this.past=[];this.low=now}
    return this.now
  }
  // Another way of measuring begins, and what the old one said a moment ago counts no longer.
  fresh(){this.past=[];this.low=undefined}
  anew(whole,t){this.fresh();this.mode=whole?'whole':'desk';this.stood=false;this.high=0;this.best=this.still=this.rest=this.unit=this.from=this.quick=undefined;this.trail=[];this.lift=[];this.rising=0;this.walking=this.leaving=false;this.steady=0;this.calm=t}
  // How fast the picture of me changes in a second: its size, and where the shoulders are.
  stir(size,at,t,dt){
    const now=[Math.log(size),...at],k=1-Math.exp(-dt*8);this.quick=this.quick?this.quick.map((v,i)=>v+(now[i]-v)*k):now
    const l=this.trail;l.push([t,this.quick]);while(l.length>2&&t-l[1][0]>=.45)l.shift()
    const [from,was]=l[0],[grow,x,y]=this.quick.map((v,i)=>Math.abs(v-was[i])/Math.max(.3,t-from))
    if(grow>.065||Math.hypot(x,y)>.035)this.calm=t;this.steady=t-this.calm
    if(grow>.1){this.walking=true;this.stop=t}else if(grow>.05)this.stop=t;else if(t-(this.stop??-9)>.15)this.walking=false
  }
  // The push since `t`, if there was one.
  pop(t){return last(this.pops,p=>p.t>=t)||null}
  // Getting up from a chair begins like a push. But a push ends about where it began, and whoever
  // gets up goes on and on. 1: a push. -1: somebody got up. 0: not over yet.
  meant(p){
    if(!p.unit)return 1
    return this.mode!=='desk'||(p.rest-this.rest)/p.unit>.5?-1:this.rising>.45?0:1
  }
}
