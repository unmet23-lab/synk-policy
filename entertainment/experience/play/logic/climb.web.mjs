import {Act,clamp,mix,approach} from './base.web.mjs'

export const REACH=6.52, PALM=5.55, SHOULDER=1.45, PIER=7.54, HEIGHT=7.35
const LOW_DOCK=1.42,LOW_HAND=1.12,RUN_SPEED=5.6,WIND=1.08
export function heightAt(g,x){
  const s=x<0?-1:1,a=Math.abs(x)
  const hand=s<0?g.left:g.right
  return mix(3.35,LOW_HAND+4.03*hand,clamp((a-SHOULDER)/(PALM-SHOULDER)))
}
export function dock(g,side){
  return side===1?HEIGHT:g.round===0?LOW_DOCK:HEIGHT
}
const sign=x=>x<0?-1:1
const FLOOR=-1.55
export class Climb extends Act {
  stage='cross'
  round=0
  x=-8.55
  y=LOW_DOCK
  vx=0
  vy=0
  hop=0
  floor='pier'
  right=0
  left=0
  boost=0
  grace=0
  buffer=0
  stepOff=0
  wing=0
  gust=0
  bow=0
  headStart=false
  giggle=0
  tossTime=-10
  latch=0
  steadiness=0
  wobble=0
  chat=''
  talk=0
  combo=0
  rescues=0
  sparks=0
  falls=0
  saved=0
  savedAt=-10
  catchX=0
  catchY=0
  grip=0
  streak=0
  key=false
  saveX=-8.55
  flare=0
  lastLeap=-10
  lastLift=[-10,-10]
  visibleUntil=[-10,-10]
  lastJump=false
  from=0
  best=0
  freeze=0
  // Give the giant one real second to notice the fall and open the net.
  // Only below the lowest palm. No slow motion while landing normally.
  get slipping(){return this.floor==='body'&&Math.abs(this.x)>4.48&&this.steadiness>.48}
  get endangered(){
    if(this.floor||this.saved||this.vy>=0)return false
    if(this.y<1.1)return true
    // A head start for the catcher when the rider cannot reach even
    // the lowest hand at full speed. Don't slow down a viable landing.
    const x=Math.abs(this.x)
    if(x<=REACH||x>=PIER||this.y>=LOW_DOCK)return false
    const speed=Math.max(RUN_SPEED+WIND,Math.abs(this.vx))
    return (x-REACH)*-this.vy>(this.y-LOW_HAND)*speed
  }
  get pace(){return this.y<1.1&&this.endangered?clamp(2.46/Math.abs(this.vy),.14,.32):1}
  get waiting(){
    if(this.round||this.key||this.floor!=='body')return false
    return this.x>=-2.66&&this.x<1.5
  }
  get handSide(){
    if(this.round===0)return this.key?1:0
    if(this.round===1)return this.key?-1:1
    return this.floor==='crown'?0:-1
  }
  get ready(){
    return this.floor==='body'&&this.x*this.handSide>4.47&&Math.abs(this.x)<REACH+.08
  }
  lifted(i){
    return this.t-this.lastLift[i]<.32||!!this.cameraArms&&this.t<this.visibleUntil[i]
  }
  get window(){
    return this.ready&&this.lifted(this.handSide<0?0:1)
  }
  // A slow draw can run many physics steps before the rider sees “now”.
  // Give that new lift its full response time, once, on the occupied hand.
  showLift(before){
    if(!this.cameraArms||!this.window)return
    const i=this.handSide<0?0:1
    if(this.lastLift[i]<=before)return
    this.lastLift[i]=this.t
    // On a slow phone, part of the next frame elapses before a newly drawn
    // cue reaches the player. Repay at most 100 ms once, never for a held arm.
    this.visibleUntil[i]=this.t+.32+clamp(this.t-before-1/30,0,.1)
  }
  // The arm is still up from last time. It has to come down before it can throw him.
  get spent(){return this.ready&&!this.window&&(this.handSide<0?this.left:this.right)>.69}
  // Standing where he needs the giant, he hops on the spot.
  get eager(){return this.floor==='body'&&Math.abs(this.vx)<.5&&(this.waiting||this.ready)&&!this.slipping}
  // The first screen leaves him standing on the left palm. Whoever pulls that
  // arm up throws him at once, and with a camera he simply waits there.
  board(hand=0,thrown=true){
    this.left=clamp(hand);this.x=-PALM;this.y=heightAt(this,this.x)
    this.floor=thrown?null:'body';this.vy=thrown?9.4:0
    if(thrown)this.cue('jump')
  }
  say(line,time=.9){this.chat=line;this.talk=time}
  // The one thing Mongle has to say right now, by name. The bubble and his
  // voice both follow it. What he needs from the giant always comes first.
  get line(){
    if(this.stage==='celebrate')return 'top'
    if(this.stage==='win')return ''
    if(this.endangered)return 'help'
    if(this.slipping)return 'slip'
    // The arm just went up. Whatever else he was saying, this is the moment.
    if(this.window)return 'now'
    if(this.talk>0)return this.chat
    if(this.ready)return this.spent?'lower':this.handSide<0?'left':'right'
    if(this.waiting&&this.bow<.8)return 'bow'
    if(this.floor==='crown')return 'both'
    return this.floor!=='crown'&&!this.round&&this.x<-3.4&&this.t<2.9?'start':''
  }
  // Each hand is a stable, compliant platform. Lifting it briefly opens a shared jump window.
  arms(dt,c){
    this.bow=approach(this.bow,!this.round&&!this.key?clamp(Number(c.bow)||0):0,10,dt)
    for(const [i,id] of ['left','right'].entries()){
      const intent=clamp(c[id]??0),before=this[id]
      if(c.lift&&!this.cameraArms){this[id]=intent;continue}
      this[id]=approach(before,intent,5.7,dt)
      const swing=(this[id]-before)/dt>1.15&&intent>.55&&c.lift?.[i]!==false
      if(swing||(c.elbow&(1<<i)))this.lastLift[i]=this.t
    }
    this.cameraArms=!!c.lift
  }
  // Where he is in his little hops, kept with the run so a replay puts him down on the same beat.
  patter(dt){
    const run=this.floor?Math.min(1,Math.abs(this.vx)/3.4)*13:0,pace=this.eager?Math.max(run,8.4):run
    this.hop=pace?(this.hop+pace*dt)%(Math.PI*2):approach(this.hop,this.hop>Math.PI?Math.PI*2:0,12,dt)
  }
  launch(s){
    const toward=Math.abs(this.vx)>.62?sign(this.vx):this.round===1?-1:1
    this.tossTime=this.t;this.latch=0;this.say('fly'+Math.min(this.streak,2),.83)
    this.vy=Math.sqrt(41*Math.max(4.96,9.72-this.y));this.vx=toward*5.7
    this.floor=null;this.boost=1;this.from=s;this.grace=0
    this.buffer=0
    const toPier=(this.round===0&&s===1)||(this.round===1&&s===-1&&this.key)
    this.wing=toPier&&toward===s?clamp((8.42-Math.abs(this.x))/5.7,.31,.72):.22
    this.grip=0;this.streak++;this.best=Math.max(this.best,this.streak)
    this.cue('launch',this.streak)
  }
  land(floor,y){
    if(!this.floor&&this.vy<-2.5)this.cue('land',this.vy)
    this.floor=floor;this.y=y;this.vy=0;this.from=0;this.boost=0;this.stepOff=0
  }
  next(){
    this.sparks++;this.cue('star',this.round)
    if(this.round===2){this.finishedAt=this.t;this.talk=0;this.cue('summit');this.enter('celebrate');return}
    this.steadiness=0;this.wobble=0;this.savedAt=-10
    this.round++;this.key=false;this.stepOff=0;this.latch=0;this.saved=0;this.saveX=this.round===1?8.55:-8.55
    this.x=this.saveX;this.vx=0;this.freeze=.67
    this.enter(['cross','relay','summit'][this.round])
  }
  step(dt,c={}){
    if(this.stage==='win')return
    this.advance(dt)
    if(this.stage==='celebrate'){
      this.left=this.right=1
      if(this.age>=2.7)this.enter('win')
      return
    }
    this.talk=Math.max(0,this.talk-dt)
    this.giggle=Math.max(0,this.giggle-dt)
    const lastHeight=heightAt(this,this.x),oldX=this.x
    const jump=c.jump&&!this.lastJump
    this.lastJump=!!c.jump
    // Slow the fall, never the player's hands. Filter them in real time.
    this.arms(dt/this.pace,c)
    this.patter(dt)
    if(this.freeze>0){this.freeze-=dt;return}
    this.grip=Math.max(0,this.grip-dt)
    const s=sign(this.x),a=Math.abs(this.x)
    const wrist=a>4.48&&a<=REACH+.32
    const lift=this.lifted(s===-1?0:1)
    if(this.floor)this.grace=.125
    else this.grace-=dt
    this.flare=Math.max(0,this.flare-dt)
    this.buffer=jump?.17:this.buffer-dt
    if(this.floor==='body'){
      this.y=heightAt(this,this.x)
      this.stepOff=wrist?s:0
      if(this.round===0&&!this.key&&Math.abs(this.x)<1.47&&this.bow>=.83)this.headStart=true
      // Keep the rider within reach while the pair calls the jump.
      // A held direction still walks off after the short grace period.
      if(this.ready&&a>5.25&&!this.latch){
        this.latch=1;this.grip=Math.max(this.grip,1.16);this.talk=0
      }
      if(this.latch){
        // Aiming after a stop must not outrun a camera-tracked lift.
        // Countersteering and recovering from a wobble stay immediate.
        if(this.slipping||c.walk*(this.round===1?-1:1)<0)this.grip=0
        else if(!c.walk)this.grip=.52
      }
      if(!wrist)this.latch=0
    }
    if(this.buffer>0&&this.grace>0){
      this.buffer=this.grace=0;this.vy=7.3
      this.lastLeap=this.t;this.from=this.floor?(this.floor==='body'&&wrist?s:0):this.stepOff
      this.floor=null;this.grip=0;this.cue('jump')
    }
    this.gust=this.round===2?WIND*Math.sin(this.t*2.05):0
    this.wing=Math.max(0,this.wing-dt)
    if(this.grip>0&&this.floor==='body')this.vx=0
    else if(this.wing<=0){
      this.vx=approach(this.vx,clamp(c.walk||0,-1,1)*RUN_SPEED+(this.floor?0:this.gust),this.floor?34:14,dt)
    }
    // The camera samples discrete frames. Keep a jump from this wrist
    // alive if the moving palm catches the rider before the next frame.
    const pairing=this.from===s&&!this.boost&&this.t-this.lastLeap<(c.lift ? .32 : .225)
    if(!this.floor&&lift&&pairing){
      this.launch(s)
    }
    const oldY=this.y
    // Sharp side-to-side motion can shake a rider off a wrist.
    const lean=clamp(c.tilt||0,-1,1)
    this.wobble=approach(this.wobble,lean,12,dt)
    this.steadiness=clamp(this.steadiness+Math.abs(lean-this.wobble)*dt*4-dt*.45,0,1)
    // Repeated rocking breaks friction in both directions. Walking inward
    // can still counter the drift. A steady pose does not move the rider.
    const drift=clamp((this.steadiness-.36)/.64)*3.08
    const slide=this.floor==='body'&&wrist?this.steadiness*this.wobble*5.21+s*drift:0
    this.x=clamp(this.x+(this.vx+slide)*dt,-9.65,9.65)
    // Retracting the head makes a level bridge between the shoulders.
    // Standing up too soon pops the rider softly back toward the first hand.
    if(this.headStart&&this.x>=1.46){this.headStart=false;this.collect()}
    if(!this.round&&!this.key&&this.y<7.2&&this.giggle<=0){
      if(!this.headStart&&this.x> -1.47&&oldX<=-1.47){
        if(this.bow<.83||this.floor!=='body'){this.x=-1.47;this.vx=0}
        else{this.headStart=true;this.cue('bow');this.say('keep',.47)}
      }
      if(this.headStart&&this.x< -1.48)this.headStart=false
      if(this.headStart&&this.bow<.42){
        this.giggle=1;this.headStart=false;this.grace=0;this.floor=null
        this.vy=10.6;this.vx=-6.55;this.wing=.66;this.cue('pop');this.say('early',.9)
      }
    }
    // A falling rider has a short landing window on the friend's palm.
    const inbound=this.round===1?1:-1
    if(!this.floor&&this.round>0&&!this.key&&!this.boost&&this.vy<0&&this.x*inbound>4.25&&this.x*inbound<PALM+.25&&this.y>1.02){
      this.x=inbound*PALM;this.vx=0
    }
    const nextA=Math.abs(this.x)
    if(this.floor==='body'&&nextA>REACH)this.floor=null
    if(this.floor==='pier'&&nextA<PIER)this.floor=null
    if(this.floor==='crown'&&nextA>1.32)this.floor=null
    if(this.floor==='body')this.y=heightAt(this,this.x)
    if(!this.floor){
      this.vy-=20.5*dt;this.y+=this.vy*dt
      const by=heightAt(this,this.x),dy=dock(this,sign(this.x))
      if(nextA<=REACH&&!this.boost&&this.vy>0&&by>lastHeight&&oldY>=lastHeight-.2&&this.y<=by){
        if(c.lift&&pairing)this.y=by
        else this.land('body',by)
      }else if(this.vy<=0){
        if(this.round===2&&nextA<=2.05&&oldY>=7.04&&this.y<=7.18&&this.key){
          this.x=clamp(this.x,-.91,.91);this.vx=0
          this.land('crown',7.18)
        }
        else if(nextA>=PIER&&oldY>=dy-.12&&this.y<=dy)this.land('pier',dy)
        else if(nextA<=REACH&&oldY>=Math.min(lastHeight,by)-.2&&this.y<=by){
          if(nextA>=4.5&&this.vy< -4)this.grip=.57
          this.land('body',by)
        }
      }
      if(this.round===1&&!this.key&&this.boost&&this.from===1&&nextA<=1.15&&this.y>6.4)this.collect()
      if(this.round===2&&!this.key&&this.boost&&this.from===-1&&nextA<=1.55&&this.y>7.2)this.collect()
      if(this.round===2&&this.floor==='body'&&this.key){this.key=false;this.say('fly1')}
      // Two hands lift a safety sail. One rescue per crossing.
      if(this.y<.85&&this.y>FLOOR&&!this.saved&&this.left>.61&&this.right>.61){
        this.savedAt=this.t;this.catchX=this.x;this.catchY=this.y
        this.vy=15;this.vx=-s*5;this.wing=.48;this.saved=1;this.rescues++
        this.cue('save');this.say('saved')
      }
      if(this.y<FLOOR){
        if(this.round===2)this.key=false
        this.saved=0;this.savedAt=-10;this.steadiness=0;this.wobble=0
        this.falls++;this.streak=0;this.headStart=false;this.latch=0;this.say('again',1.1);this.x=this.saveX;this.vx=0;this.wing=0
        this.land('pier',dock(this,sign(this.x)));this.freeze=.42;this.cue('fall')
      }
    }
    if(this.key&&this.floor==='pier'&&(this.round===0?this.x>8.12:this.round===1&&this.x< -8.12))this.next()
    if(this.floor==='crown'){
      this.combo=clamp(this.combo+dt*(this.left>.67&&this.right>.67?1:-.9),0,.7)
      if(this.combo>=.7)this.next()
    }else this.combo=0
  }
  collect(){this.key=true;this.flare=.75;this.cue('key')}
}
