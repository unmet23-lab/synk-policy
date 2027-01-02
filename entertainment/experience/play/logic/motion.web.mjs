import {clamp,approach} from './base.web.mjs'
import {pose} from './ensemble.web.mjs'
import {resetEstimate,updateStance} from './stance.web.mjs'

const joints=[11,12,23,24,25,26,27,28]

// A diagonal reach can look short from the side. Check the whole arm,
// not just the distance between wrists. Missing wrists keep the existing
// cropped-frame estimate and never qualify for this correction.
function reachShape(p,order,ok,aspect,torso,spread){
  if(!ok(13)||!ok(14)||!ok(15)||!ok(16))return spread
  let low=true,high=true,curved=true,wide=true,width=0
  for(let i=0;i<2;i++){
    const arm=order[i],dir=i?-1:1
    const s=p[11+arm],e=p[13+arm],w=p[15+arm]
    const x=(e.x-s.x)*aspect*dir/torso,y=(s.y-e.y)/torso
    const u=(w.x-e.x)*aspect*dir/torso,v=(e.y-w.y)/torso
    const out=x+u,up=y+v
    const straight=(x*u+y*v)/Math.max(.001,Math.hypot(x,y)*Math.hypot(u,v))
    width+=out
    // Both hands reaching well below shoulder level, away from the hips.
    low&&=x>.16&&u>.13&&out>.4&&out>-.59*up&&up<.18&&straight>.78
    // An oblique view can shorten one arm. Both elbows and wrists must
    // still extend outwards, unlike a vertical hand beside the head.
    high&&=x>.1&&u>-.03&&out>.18&&up>.23&&straight>.55&&(up<.78||out>.32*up)
    curved&&=up>.42&&v>.23&&straight<.71
    // Two bent arms still form an invitation if both hands continue
    // clearly outwards beyond their elbows, away from the head.
    wide&&=u>.28&&out>.72
  }
  if(curved&&!wide)return 0
  // This correction can invite the whale. The harbor still needs the
  // full original span to trigger a wave when the arms are low.
  if(low&&width>.94)return Math.max(spread,.69)
  if(high&&width>.94)return Math.max(spread,clamp(width*.75))
  return spread
}

// The whale reads two arms. Knees and ankles may be below the picture or
// behind a table, and the detector still guesses at them. Measure the guest
// as if standing straight under the hips, wherever the legs really are.
function upright(p,torso,aspect){
  const q=p.slice()
  for(const i of [23,24])for(const [j,k] of [[2,.84],[4,1.68]])q[i+j]={...p[i],y:p[i].y+k*torso}
  // With a level elbow this close to the side, the forearm has left the
  // picture. The detector squeezes the wrist back in against the edge. A
  // hand folded back to the shoulder is really there and stays as it is.
  const sign=Math.sign(p[11].x-p[12].x)||1
  for(const i of [0,1]){
    const s=p[11+i],e=p[13+i],w=p[15+i],dir=i?-sign:sign
    const out=(e.x-s.x)*aspect*dir/torso,room=(dir>0?1-e.x:e.x)*aspect/torso
    const on=(w.x-e.x)*aspect*dir/torso
    if(out>.34&&room<.3&&Math.abs(e.y-s.y)<.25*torso&&Math.abs(w.y-e.y)<.3*torso&&on>-.15&&on<.3)q[15+i]={...w,visibility:0}
  }
  return q
}

// Normalized joint angles. Source images and skeletal landmarks stay on the camera device.
export const neutral=state=>({state})
export function packet(input){
  if(['lost','idle','center','blocked','choose'].includes(input?.state)){
    const why=input.state==='lost'&&['none','near','far','side','apart'].includes(input.why)||
      input.state==='blocked'&&['interrupted','missing','denied'].includes(input.why)
    return why?{state:input.state,why:input.why}:neutral(input.state)
  }
  if(input?.state!=='ready'||!Array.isArray(input.figure)||input.figure.length!==12)return null
  if(input.figure.some(x=>!Number.isFinite(x)||Math.abs(x)>1.25)||typeof input.jump!=='boolean')return null
  if(!Number.isFinite(input.open)||input.open<0||input.open>1)return null
  if(input.bow!==undefined&&(!Number.isFinite(input.bow)||input.bow<0||input.bow>1))return null
  const body={state:'ready',figure:input.figure.slice(),jump:input.jump,open:input.open}
  if(input.bow!==undefined)body.bow=input.bow
  if(typeof input.lowered==='boolean')body.lowered=input.lowered
  if(Number.isFinite(input.confirmedSeconds)&&input.confirmedSeconds>0&&input.confirmedSeconds<=.25&&input.open>=.8)body.confirmedSeconds=input.confirmedSeconds
  return body
}
export class Motion {
  /** How much of the standing pose has been measured, 0 to 1. */
  get held(){
    if(this.base)return 1
    if(this.since<0)return 0
    return this.ocean ? .5 : clamp((this.good-this.since)/1120)
  }
  constructor({ocean=false}={}){this.ocean=ocean;this.cropped='';this.reset()}
  reset(){
    this.prev=-1;this.since=-1;this.base=null;this.good=0;this.armed=false;this.low=null
    this.figure=pose();this.count=0;this.absent=false;this.hiddenKnee=0;this.open=0;this.bow=0;this.lastDown=-2000
    this.lastReach=-Infinity
  }
  lost(cropped=''){
    this.cropped=cropped
    // The whale never eases in from a missing arm, or uses the previous
    // stance to interpret the person on the other side of the frame.
    if(this.ocean&&this.base)this.reset()
    resetEstimate(this.base)
    this.lastReach=-Infinity
    this.armed=false;this.low=null;this.since=-1;this.count=0;this.absent=true;this.hiddenKnee=0
    return neutral('lost')
  }
  // Which way to move when an arm has left through the side of the picture.
  // One arm is out and the other shoulder is too close to the edge for its
  // elbow to fit. Both shoulders that close means the guest is too near, as
  // do two elbows past the edges, wherever the wrists are pictured.
  cutArm(p,aspect,torso){
    if([13,14].every(i=>p[i].x<=.006||p[i].x>=.994))return 'near'
    const sign=Math.sign(p[11].x-p[12].x)||1
    const arms=[0,1].map(i=>{
      const s=p[11+i],e=p[13+i],w=p[15+i],dir=i?-sign:sign
      const out=(e.x-s.x)*aspect*dir/torso,far=(w.x-s.x)*aspect*dir/torso
      const room=(dir>0?1-s.x:s.x)*aspect/torso
      return {room,wide:e.visibility>.42&&out>.36&&(far>.5||e.x<.006||e.x>.994),down:out<.3&&e.y>s.y}
    })
    const i=arms.findIndex((a,k)=>a.down&&a.room<.62&&arms[1-k].wide)
    return i<0?'':arms[1-i].room<.75?'near':'side'
  }
  read(p,t,aspect=1,front,crop=1,resuming=false){
    const ok=(i,min=.42)=>p?.[i]?.visibility>=min && p[i].x>.006 && p[i].x<.994 && p[i].y>.005 && p[i].y<.995
    const tracked=i=>ok(i)||(p?.[i]?.visibility>.75&&Number.isFinite(p[i].x)&&Number.isFinite(p[i].y)&&p[i].x>-.32&&p[i].x<1.32&&p[i].y>-.24&&p[i].y<1.08)
    const mid=(i,axis)=>(p[i][axis]+p[i+1][axis])*.5
    if(t-this.good>650){
      // A rendering stall is not a new stance. Forget a pending jump, but
      // do not teach a crouch as upright unless tracking was actually lost.
      if(this.ocean||!this.base||this.absent&&!resuming||t-this.good>=1700)this.reset()
      else{this.armed=false;this.low=null;this.lastDown=-2000;resetEstimate(this.base)}
    }
    // A bent knee can partly hide one ankle. Require a planted, visible
    // opposite foot at the same height. Both ankles must still be in frame.
    const bent=this.base&&this.figure[1]>.3&&Math.abs(p?.[27]?.y-p?.[28]?.y)<this.base.legs*.25
    // In a side view the near leg can hide the far knee. Accept that side
    // only with a reliable opposite leg and a matching two-foot stance.
    const covered=i=>{
      if(i<25)return false
      const knee=i>26?i-2:i,other=knee===25?26:25
      const lowered=this.base&&p?.[27]&&p[28]&&mid(27,'y')-mid(23,'y')<this.base.legs*.94
      if(!ok(knee,bent||lowered||knee===this.hiddenKnee ? .2 : .32)||!ok(knee+2,bent ? .35 : .48)||
         !ok(other,.85)||!ok(other+2,.85)||!ok(23,.7)||!ok(24,.7))return false
      const length=this.base?.legs??mid(27,'y')-mid(23,'y')
      // With one foot farther from the camera, the knees and ankles
      // should line up on a similar slope, not necessarily horizontally.
      const dy=p[25].y-p[26].y,feet=p[27].y-p[28].y
      const matched=Math.abs(dy)<length*.12||Math.abs(dy-feet)<length*.1
      return matched&&Math.abs(dy)<length*.2&&Math.abs(feet)<length*.25&&
        Math.abs(p[25].x-p[26].x)*aspect<length*.65
    }
    const visible=this.ocean?[11,12,23,24].every(i=>ok(i)):joints.every(i=>ok(i)||covered(i)||bent&&i>=27&&ok(i===27?28:27,.7)&&ok(i,.35))
    this.hiddenKnee=visible&&!ok(25)?25:visible&&!ok(26)?26:0
    if(!visible)return this.lost()
    // A wrist and elbow beyond the same edge can still have very high
    // model confidence. An inferred arm is neither a reach nor a release.
    if(this.ocean&&(!ok(13)&&!ok(15)||!ok(14)&&!ok(16)))return this.lost()
    const torso=mid(23,'y')-mid(11,'y')
    if(this.ocean&&torso>.07){
      // An arm reaching past the side of the picture is reported as hanging
      // down. Count nothing from the first such frame. The screens wait a
      // moment of their own before they ask the guest to move.
      const cut=this.cutArm(p,aspect,torso)
      if(cut)return this.lost(cut)
      this.cropped=''
      p=upright(p,torso,aspect)
    }
    const ankle=mid(27,'y'),legs=ankle-mid(23,'y')
    const short=this.base
      ? torso<Math.max(.035,.37*this.base.torso)||legs<(this.figure[1]>.5 ? .02 : .045)
      : torso<.07*crop||legs<.085*crop||legs+torso<crop*(joints.every(i=>ok(i,.8)) ? .20 : .28)
    if(short)return this.lost()
    const interval=t-this.prev
    const dt=clamp(interval/1000,.003,.09);this.prev=this.good=t;this.absent=false
    const neck=tracked(0)?(mid(11,'y')-p[0].y)/torso:null
    const bend=(mid(23,'x')-mid(11,'x'))*aspect/torso
    const span=i=>Math.hypot((p[i].x-p[i+1].x)*aspect,p[i].y-p[i+1].y)
    const shin=mid(27,'y')-mid(25,'y')
    const offset=(mid(25,'x')-mid(11,'x'))*aspect/torso
    const axis=(p[11].x-p[12].x)*aspect
    const roll=Math.atan2((p[12].y-p[11].y)*Math.sign(axis),Math.max(Math.abs(axis),torso*.8))
    const calibrating=!this.base
    if(!this.base){
      if(this.since===-1||Math.abs(bend-this.b)>.17||Math.abs(legs-this.l)>.064){
        this.b=bend;this.l=legs;this.shin=shin;this.torso=torso;this.ankle=ankle
        this.roll=roll;this.offset=offset;this.count=0;this.since=t
      }
      this.count++
      this.b+=(bend-this.b)/this.count;this.l+=(legs-this.l)/this.count
      this.shin+=(shin-this.shin)/this.count
      this.torso+=(torso-this.torso)/this.count
      this.offset+=(offset-this.offset)/this.count
      this.roll+=(roll-this.roll)/this.count
      this.ankle+=(ankle-this.ankle)/this.count
      if(!this.ocean&&(t-this.since<1120||this.count<8))return neutral('center')
      this.base={bend:this.b,neck,legs:this.l,torso:this.torso,shin:this.shin,
        roll:this.roll,offset:this.offset,standing:this.l,ground:this.ankle,stance:span(27),retreat:0}
    }
    // Walking into view at an angle is not a permanent turn. The shoal
    // responds to movement, even if a guest rests at a slight tilt.
    if(this.ocean)this.base.rest=approach(this.base.rest??this.base.bend,bend,2.5,dt)
    const lean=bend-this.base.bend
    updateStance(this.base,legs,torso,shin,ankle,span(27))
    const {standing}=this.base
    // The hips must descend as well. An ankle jumping up to a shadow is
    // not a squat. Allow floor tracking to wobble by 8% of leg height.
    const anchored=Math.max(legs,this.base.ground-mid(23,'y')-.08*standing)
    const squat=clamp((.965-anchored/standing)*3.58)
    // An oblique view of a squat projects the hips sideways. When bent,
    // steer only if the shoulder slope and motion over the knees agree.
    const tilt=roll-this.base.roll
    const shift=(offset-this.base.offset)*Math.sign(tilt)
    const lateral=Math.sign(tilt)*clamp((Math.abs(tilt)-.084)/.30)*clamp((shift-.035)/.13)
    // A step inside the distance tolerance still leaves the rider upright.
    const bentBy=Math.max(clamp((1-legs/standing-.06)/.06),clamp((this.figure[1]-.1)*5))
    const sway=this.ocean?bend-this.base.rest:lean
    const side=Math.sign(sway)*clamp((Math.abs(sway)-.035)/.35)
    // The sea follows changes in sway. A step back can look like a
    // squat, but the initial angle of the shoulders is not ongoing motion.
    const target=pose(this.ocean?side:side+(lateral-side)*bentBy,.12,.12,squat)
    const order=(front??(axis>0))?[0,1]:[1,0]
    const tips=[]
    const rotation=clamp(Math.atan(lean)/Math.PI,-.14,.14)
    let raised=1
    for(let i=0;i<2;i++){
      const arm=order[i],dir=i?1:-1
      // Zero is hanging, 0.5 horizontal, 1 overhead.
      const angle=(a,b)=>Math.atan2((p[a].x-p[b].x)*aspect*dir,p[b].y-p[a].y)/Math.PI
      const elbow=13+arm,hand=15+arm
      const shoulder=11+arm
      let upper=tracked(elbow)?angle(shoulder,elbow):ok(hand)?angle(shoulder,hand):.12
      // atan2 crosses its branch cut when the elbow goes just past vertical.
      if(upper<-.6)upper+=2
      // An arm pointing into the lens can project almost to a single
      // point. In that case use height rather than the unstable angle.
      if(tracked(elbow)&&ok(hand)){
        const dy=p[shoulder].y-p[elbow].y
        const length=Math.hypot((p[shoulder].x-p[elbow].x)*aspect,dy)/torso
        const elevation=Math.acos(clamp(-dy/(torso*.58),-1,1))/Math.PI
        upper=elevation+(upper-elevation)*clamp((length-.24)/.14)
        // Both hands may sway across the head together. A genuine reach
        // continues beyond the elbow, unlike a wrist copied across the body.
        const opposite=j=>(p[j].x-mid(11,'x'))*aspect*dir
        const otherHand=16-arm
        if(ok(otherHand)&&opposite(elbow)>-.12*torso&&opposite(hand)-opposite(elbow)<.27*torso&&
           opposite(hand)>.07*torso&&opposite(otherHand)>.1*torso&&
           p[hand].y<mid(11,'y')&&p[otherHand].y<mid(11,'y'))upper=Math.min(.5,upper)
      }
      target[2+i]=clamp(upper,-.38,1.18)
      target[4+i]=target[2+i]
      // Leaning can leave one elbow below its shoulder even though that
      // hand is reaching out. Each side needs its own evidence of a reach.
      const reach=ok(hand)?Math.max(upper,angle(shoulder,hand)):upper
      raised=Math.min(raised,clamp((reach+dir*rotation-.165)/.09))
      // A portrait frame can crop the hands. Extend the visible upper arm
      // by one forearm only in the direction the elbow points.
      tips.push(ok(hand)?p[hand].x:tracked(elbow)?2*p[elbow].x-p[shoulder].x:p[shoulder].x)
      if(ok(hand)&&tracked(elbow)){
        let fore=angle(elbow,hand)
        if(fore<-.75||fore<-.6&&target[2+i]>.36)fore+=2
        // With overlapping shoulders a folded forearm can point upwards
        // while the wrist is still below the shoulder. Do not lift both hands.
        if(front!=null&&Math.abs(axis)<.24*torso&&p[elbow].y>p[shoulder].y&&
           p[hand].y>p[shoulder].y-.04*torso)fore=Math.min(fore,upper)
        // A raised fist can fold back toward the face. In Climb the
        // platform still rises when both elbow and hand clear the shoulder.
        if(front!=null&&fore<0&&upper>.58&&p[elbow].y<p[shoulder].y-.12*torso&&
           p[hand].y<p[shoulder].y-.12*torso)fore=upper
        target[4+i]=clamp(fore,-.6,1.22)
      }
      target[6+i]=clamp(angle(23+arm,25+arm),-.6,.78)
      target[8+i]=clamp(angle(25+arm,27+arm),-.6,.68)
    }
    if(ok(0))target[10]=clamp((mid(11,'x')-p[0].x)*aspect/torso,-.7,.7)
    this.figure=this.figure.map((v,i)=>{
      // Do not animate the first observed arms up from the default pose.
      // A player can already have a hand up during calibration.
      if(calibrating&&i>=2&&i<=5)return target[i]
      const next=approach(v,target[i],i===0?15:21,dt)
      // A single swapped elbow must not fling the rider off the other wrist.
      return i>=2&&i<=5?clamp(next,v-.32,v+.32):next
    })
    // Judge each reach from its own shoulder. Wide shoulders and one
    // raised hand alone cannot substitute for two outstretched arms.
    const left=(tips[0]-p[11+order[0]].x)*aspect/torso
    const right=(p[11+order[1]].x-tips[1])*aspect/torso
    // At the frame edge a missing wrist can snap inside its shoulder at
    // high confidence. Pause this sample if the opposite arm is still out.
    // A stable change is read afresh, with no credit for the missing time.
    if(this.ocean&&!calibrating&&this.open>.59&&(
      left<-.08&&right>.6&&(1-p[11+order[0]].x)*aspect<.33*torso||
      right<-.08&&left>.6&&p[11+order[1]].x*aspect<.33*torso))return this.lost()
    const spread=reachShape(p,order,ok,aspect,torso,raised*clamp(Math.min((left+right-.32)/1.32,Math.min(left,right)/.64)))
    let confirmedSeconds=0
    if(this.ocean&&calibrating){
      // The first observation alone does nothing. If the next confirms
      // both arms, include the interval between those two real frames.
      if(this.count===1){
        this.open=spread;this.base=null
        return neutral('center')
      }
      if(this.open>=.8&&spread>=.8)confirmedSeconds=clamp(interval/1000,0,.25)
    }
    this.base.neck??=neck
    this.bow=approach(this.bow,neck===null?0:clamp((this.base.neck-neck-.048)/.19),16,dt)
    // A foreshortened wrist can jitter for a few frames in dim light.
    // Allow two observations on slower cameras, only while both arms
    // still point outwards. A lost body clears the hold immediately.
    const bridge=clamp(2.1*interval,200,510)
    if(spread>.67)this.lastReach=t
    if(this.ocean&&calibrating)this.open=spread
    else if(!(t-this.lastReach<bridge&&raised>.8&&spread>.16&&spread<this.open)){
      this.open=approach(this.open,spread,13,dt)
    }
    const down=this.figure[1]
    if(down>.49&&(!this.base.retreat||this.armed)){
      this.low??=t
      if(t-this.low>=68){this.armed=true;this.lastDown=t}
    }else if(down<.35)this.low=null
    const jump=this.armed&&down<.25&&t-this.lastDown<530
    if(down<.25||t-this.lastDown>530)this.armed=false
    const result={state:'ready',figure:this.figure.map(v=>Math.round(1000*v)/1000),open:Math.round(1000*this.open)/1000,bow:Math.round(1000*this.bow)/1000,jump}
    // A partially hidden arm can look folded at the edge, even with a
    // high confidence score. Check both sides before accepting a release.
    if(this.ocean)result.lowered=[11,12].every(i=>{
      const shoulder=p[i],elbow=i+2,hand=i+4
      if(shoulder.x<.045||shoulder.x>.955)return false
      if(ok(hand))return p[hand].y>shoulder.y+.32*torso
      return ok(elbow)&&p[elbow].y>shoulder.y+.34*torso
    })
    if(confirmedSeconds)result.confirmedSeconds=confirmedSeconds
    return result
  }
}
