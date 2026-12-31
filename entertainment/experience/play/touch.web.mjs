// Take hold of the giant himself. Pull an arm and it follows the hand, press
// his head and he bows. Every finger holds its own part, so one phone is
// enough for two. The view says what is under a finger (Climb.touch).
import {clamp} from './logic/base.web.mjs'
import {giant} from './cues.web.mjs'
import {approach} from './logic/base.web.mjs'
import {pose} from './logic/ensemble.web.mjs'

const HOLD=.16
export class Grab {
  held=new Map()
  memory={left:0,right:0,bow:0}
  constructor(canvas,allowed,view){
    this.view=view
    const at=e=>view()?.touch?.(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2)
    canvas.addEventListener('pointerdown',e=>{
      if(!allowed())return
      const spot=at(e)
      if(spot?.part)this.held.set(e.pointerId,{part:spot.part,from:spot.hand,hand:spot.hand,moved:false})
    })
    canvas.addEventListener('pointermove',e=>{
      const h=this.held.get(e.pointerId)
      if(!h){
        if(e.pointerType==='mouse')canvas.style.cursor=allowed()&&at(e)?.part?'grab':''
        return
      }
      const spot=at(e)
      if(!spot)return
      h.hand=spot.hand
      if(Math.abs(h.hand-h.from)>.09)h.moved=true
    })
    for(const name of ['pointerup','pointercancel','lostpointercapture'])
      canvas.addEventListener(name,e=>this.held.delete(e.pointerId))
  }
  reset(){this.held.clear();this.memory={left:0,right:0,bow:0}}
  get busy(){return this.held.size>0}
  // How far up this arm is being held. A press without a pull lifts it all the way.
  arm(part){
    let up=0
    for(const h of this.held.values())if(h.part===part)up=Math.max(up,h.moved?clamp(h.hand):1)
    return up
  }
  // Add the fingers on the giant, and his one button on a phone, to the keys.
  apply(c,g,buttons,dt){
    const press=buttons?giant(g):'',m=this.memory
    const want={left:this.arm('left'),right:this.arm('right'),bow:[...this.held.values()].some(h=>h.part==='head')?1:0}
    if(press==='both')want.left=want.right=1
    else if(press)want[press]=1
    for(const key of ['left','right','bow']){
      m[key]=want[key]?HOLD:Math.max(0,m[key]-dt)
      // A tap shorter than a blink still moves him.
      if(want[key])c[key]=Math.max(c[key]||0,want[key])
      else if(m[key]>0)c[key]=Math.max(c[key]||0,1)
    }
    return c
  }
}

// The dancer's own hands. On a keyboard A and D lift them. On a phone two
// thumbs hold them: up and down, to the side, and pressed down for the knees.
const RISE=148,SWAY=40,DIP=46,LOW=.15
export class Hands {
  held=new Map()
  constructor(canvas,allowed){
    canvas.addEventListener('pointerdown',e=>{
      if(!allowed()||e.pointerType==='mouse')return
      const taken=[...this.held.values()].map(h=>h.side);let side=e.clientX<innerWidth/2?0:1
      if(taken.includes(side))side=1-side
      this.held.set(e.pointerId,{side,x:e.clientX,y:e.clientY})
    })
    canvas.addEventListener('pointermove',e=>{const h=this.held.get(e.pointerId);if(h){h.x=e.clientX;h.y=e.clientY}})
    for(const name of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>this.held.delete(e.pointerId))
    this.reset()
  }
  reset(){this.held.clear();this.palms=[LOW,LOW];this.lean=0;this.dip=0;this.rise=0;this.speed=0}
  // Where a resting thumb goes, in pixels.
  static rest(side){return [innerWidth*(side?.77:.23),innerHeight-Math.max(74,innerHeight*.108)]}
  // And where it goes to hold a hand as this pose holds it.
  static at(side,f){
    const [x,y]=Hands.rest(side),k=Math.min(1,innerHeight/760)
    return [x+f[0]*SWAY,y+((LOW-f[2+side])*RISE+Math.max(0,f[1]-.12)*DIP-(f[11]||0)*120)*k]
  }
  figure(on,dt){
    const k=Math.min(1,innerHeight/760);let lean=on('ArrowRight')-on('ArrowLeft'),dip=on('ArrowDown')||on('KeyS')?.86:0,sway=0,n=0,low=1,up=0
    for(let side=0;side<2;side++){
      const h=[...this.held.values()].find(h=>h.side===side);let want=on(side?'KeyD':'KeyA')?.944:LOW
      if(h){const [x,y]=Hands.rest(side),q=(y-h.y)/(RISE*k);want=clamp(LOW+q,.08,1.05);sway+=clamp((h.x-x)/SWAY,-1.1,1.1);low=Math.min(low,clamp(-q*RISE/DIP));n++}
      const old=this.palms[side];this.palms[side]=approach(old,want,h?26:19,dt);up+=(this.palms[side]-old)/Math.max(dt,.001)
    }
    if(n){lean=sway/n;dip=n===2||low>.6?low*.95:0}
    // Both hands thrown up quickly take him off the ground.
    this.leap=n===2&&up>9&&Math.min(...this.palms)>.55?.24:Math.max(0,(this.leap||0)-dt)
    this.lean=approach(this.lean,lean,n?20:12,dt);this.dip=approach(this.dip,dip,16,dt)
    this.rise=approach(this.rise,on('Space')||on('ArrowUp')||this.leap?.223:0,23,dt)
    const f=pose(this.lean,...this.palms,Math.max(.047,this.dip))
    f[4]=clamp(f[2]+.17+.21*this.lean);f[5]=clamp(f[3]+.17-.21*this.lean)
    f[6]+=Math.max(0,this.lean*.31);f[7]+=Math.max(0,-this.lean*.31);f[11]=this.rise
    return f
  }
}
