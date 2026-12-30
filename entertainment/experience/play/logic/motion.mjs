import {clamp,approach} from './base.mjs'
import {pose} from './ensemble.mjs'

// Normalized joint angles. Source images and skeletal landmarks stay on the camera device.
export const neutral=state=>({state})
export function packet(input){
  if(['lost','idle','center','blocked'].includes(input?.state))return neutral(input.state)
  if(input?.state!=='ready'||!Array.isArray(input.figure)||input.figure.length!==12)return null
  if(input.figure.some(x=>!Number.isFinite(x)||Math.abs(x)>1.25)||typeof input.jump!=='boolean')return null
  if(!Number.isFinite(input.open)||input.open<0||input.open>1)return null
  if(input.bow!==undefined&&(!Number.isFinite(input.bow)||input.bow<0||input.bow>1))return null
  const body={state:'ready',figure:input.figure.slice(),jump:input.jump,open:input.open}
  if(input.bow!==undefined)body.bow=input.bow
  return body
}
export class Motion {
  constructor(){this.reset()}
  reset(){
    this.prev=-1;this.since=-1;this.base=null;this.good=0;this.armed=false;this.low=null
    this.figure=pose();this.count=0;this.open=0;this.bow=0;this.lastDown=-2000
  }
  read(p,t,aspect=1){
    const ok=i=>p?.[i]?.visibility>=.42 && p[i].x>.006 && p[i].x<.994 && p[i].y>.005 && p[i].y<.995
    const tracked=i=>ok(i)||(p?.[i]?.visibility>.75&&Number.isFinite(p[i].x)&&Number.isFinite(p[i].y)&&p[i].x>-.32&&p[i].x<1.32&&p[i].y>-.24&&p[i].y<1.08)
    const mid=(i,axis)=>(p[i][axis]+p[i+1][axis])*.5
    const visible=[11,12,23,24,25,26,27,28].every(ok)
    if(t-this.good>650)this.reset()
    if(!visible){
      this.armed=false;this.low=null;this.since=-1;this.count=0
      return neutral('lost')
    }
    const torso=mid(23,'y')-mid(11,'y'),legs=mid(27,'y')-mid(23,'y')
    if(torso<.08||legs<(this.base?.045:.085)||(!this.base&&legs+torso<.28)){this.reset();return neutral('lost')}
    const dt=clamp((t-this.prev)/1000,.003,.09);this.prev=this.good=t
    const neck=tracked(0)?(mid(11,'y')-p[0].y)/torso:null
    const bend=(mid(23,'x')-mid(11,'x'))*aspect/torso,ratio=legs/torso
    if(!this.base){
      if(this.since===-1||Math.abs(bend-this.b)>.17||Math.abs(legs-this.l)>.064){
        this.b=bend;this.l=legs;this.r=ratio;this.count=0;this.since=t
      }
      this.count++
      this.b+=(bend-this.b)/this.count;this.r+=(ratio-this.r)/this.count
      if(t-this.since<1120||this.count<8)return neutral('center')
      this.base={bend:this.b,ratio:this.r,neck}
    }
    const lean=bend-this.base.bend
    const target=pose(Math.sign(lean)*clamp((Math.abs(lean)-.035)/.35),.12,.12,clamp((.96-ratio/this.base.ratio)*3.58))
    const order=p[11].x>p[12].x?[0,1]:[1,0]
    const tips=[]
    for(let i=0;i<2;i++){
      const arm=order[i],dir=i?1:-1
      // Zero is hanging, 0.5 horizontal, 1 overhead.
      const angle=(a,b)=>Math.atan2((p[a].x-p[b].x)*aspect*dir,p[b].y-p[a].y)/Math.PI
      const elbow=13+arm,hand=15+arm
      const shoulder=11+arm
      let upper=tracked(elbow)?angle(shoulder,elbow):ok(hand)?angle(shoulder,hand):.12
      // atan2 crosses its branch cut when the elbow goes just past vertical.
      if(upper<-.6)upper+=2
      target[2+i]=clamp(upper,-.38,1.18)
      target[4+i]=target[2+i]
      // A portrait frame can crop the hands. Extend the visible upper arm
      // by one forearm only in the direction the elbow points.
      tips.push(ok(hand)?p[hand].x:tracked(elbow)?2*p[elbow].x-p[shoulder].x:p[shoulder].x)
      if(ok(hand)&&tracked(elbow)){
        let fore=angle(elbow,hand)
        if(fore<-.75||fore<-.6&&target[2+i]>.36)fore+=2
        target[4+i]=clamp(fore,-.6,1.22)
      }
      target[6+i]=clamp(angle(23+arm,25+arm),-.6,.78)
      target[8+i]=clamp(angle(25+arm,27+arm),-.6,.68)
    }
    if(ok(0))target[10]=clamp((mid(11,'x')-p[0].x)*aspect/torso,-.7,.7)
    this.figure=this.figure.map((v,i)=>approach(v,target[i],i===0?15:21,dt))
    // A relaxed elbow can leave the wrists far apart, especially when
    // crouching. A real embrace also rotates the upper arm outward.
    const raised=clamp((Math.max(target[2],target[3])-.165)/.09)
    const spread=raised*clamp((Math.abs(tips[0]-tips[1])*aspect/torso-1)/1.48)
    this.base.neck??=neck
    this.bow=approach(this.bow,neck===null?0:clamp((this.base.neck-neck-.048)/.19),16,dt)
    this.open=approach(this.open,spread,13,dt)
    const down=this.figure[1]
    if(down>.49){
      this.low??=t
      if(t-this.low>=68){this.armed=true;this.lastDown=t}
    }else if(down<.35)this.low=null
    const jump=this.armed&&down<.25&&t-this.lastDown<530
    if(down<.25||t-this.lastDown>530)this.armed=false
    return {state:'ready',figure:this.figure.map(v=>Math.round(1000*v)/1000),open:Math.round(1000*this.open)/1000,bow:Math.round(1000*this.bow)/1000,jump}
  }
}
