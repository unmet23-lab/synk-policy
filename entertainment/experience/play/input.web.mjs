import {clamp,approach} from './logic/base.web.mjs'
import {pose} from './logic/ensemble.web.mjs'

const controlled=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyA','KeyD','KeyW','KeyS','KeyQ','KeyE']
export class Input {
  held=new Set()
  taps=new Set()
  touches=new Map()
  hands=new Map()
  pads=new Map()
  x=.5
  y=.5
  wake=0
  mode=''
  palms=[.21,.21]
  camera=null
  frameTime=0
  jump=false
  spread=false
  pointer=false
  constructor(canvas,pads,allowed,onGesture){
    this.reset()
    this.canvas=canvas
    const set=(e,active)=>{
      const code=e.code
      if(!controlled.includes(code)||!allowed()||e.altKey||e.metaKey||e.ctrlKey)return
      if(e.target.closest?.('button,a')&&code==='Space'&&e.target.matches(':focus-visible'))return
      e.preventDefault()
      if(active){
        if(e.repeat)return
        onGesture()
        this.held.add(code);this.taps.add(code)
        if(code==='ArrowRight'||code==='ArrowLeft')this.pointer=false
      }else this.held.delete(code)
    }
    window.addEventListener('keydown',e=>set(e,true))
    window.addEventListener('keyup',e=>{set(e,false);this.held.delete(e.code)})
    window.addEventListener('blur',()=>this.reset(this.mode))
    const move=e=>{
      const x=clamp(e.clientX/innerWidth),y=clamp(e.clientY/innerHeight)
      this.wake=Math.min(1,this.wake+Math.hypot(x-this.x,y-this.y)*7)
      this.x=x;this.y=y
      if(this.touches.has(e.pointerId))this.touches.set(e.pointerId,[x,y])
      if(this.mode==='stage'){
        // A finger owns its hand until release, even when the fingers cross
        // or the other hand comes off the screen.
        let side=this.hands.get(e.pointerId)??(x<.5?0:1)
        if(this.touches.has(e.pointerId)&&!this.hands.has(e.pointerId)){
          if([...this.hands.values()].includes(side))side=1-side
          this.hands.set(e.pointerId,side)
        }
        this.palms[side]=clamp((.88-y)*1.38)
        if(this.touches.size>1){
          const [a,b]=this.touches.values()
          this.x=(a[0]+b[0])*.5
        }
      }
      if(this.mode==='river'||this.mode==='harbor')this.pointer=true
    }
    canvas.addEventListener('pointermove',e=>{if(allowed()||!this.mode)move(e)})
    canvas.addEventListener('pointerdown',e=>{
      if(!allowed())return
      e.preventDefault();canvas.setPointerCapture(e.pointerId);onGesture()
      this.touches.set(e.pointerId,[0,0]);move(e)
      if(this.mode==='harbor')this.taps.add(e.button===2?'KeyW':'Space')
      if(this.mode==='river'){
        if(e.pointerType==='mouse')this.taps.add('Space')
        else this.swipe={x:e.clientX,y:e.clientY,id:e.pointerId}
      }
    })
    const release=e=>{
      if(this.swipe?.id===e.pointerId){
        if(e.type==='pointerup'&&Math.hypot(e.clientX-this.swipe.x,e.clientY-this.swipe.y)<16)this.taps.add('Space')
        this.swipe=null
      }
      this.touches.delete(e.pointerId)
      this.hands.delete(e.pointerId)
    }
    canvas.addEventListener('lostpointercapture',release)
    canvas.addEventListener('pointerup',release)
    canvas.addEventListener('pointercancel',release)
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    pads.addEventListener('pointerdown',e=>{
      const b=e.target.closest('[data-key]')
      if(!b||!allowed())return
      e.preventDefault();onGesture();b.setPointerCapture(e.pointerId)
      this.pads.set(e.pointerId,b.dataset.key)
      this.taps.add(b.dataset.key);b.classList.add('pressed')
      if(['ArrowLeft','ArrowRight'].includes(b.dataset.key))this.pointer=false
    })
    for(const name of ['lostpointercapture','pointerup','pointercancel']){
      pads.addEventListener(name,e=>{
        this.pads.delete(e.pointerId)
        const b=e.target.closest('[data-key]')
        if(b&&![...this.pads.values()].includes(b.dataset.key))b.classList.remove('pressed')
      })
    }
    pads.addEventListener('click',e=>{
      if(e.detail===0&&allowed()&&e.target.dataset.key)this.taps.add(e.target.dataset.key)
    })
  }
  reset(id=''){
    this.held.clear();this.taps.clear();this.pads.clear();this.touches.clear()
    this.wake=0;this.swipe=null;this.pointer=false;this.mode=id;this.hands.clear()
    this.jump=false;this.spread=false;this.waveInBend=false;this.recentOpen=0;this.prevX=.5
    this.palms=[.21,.21];this.armMemory=[0,0];this.lowElbows=0;this.nearElbows=0;this.lean=0;this.rise=0
    document.querySelectorAll('#pads .pressed').forEach(b=>b.classList.remove('pressed'))
  }
  disconnect(){
    this.camera=null;this.jump=false;this.spread=false;this.waveInBend=false;this.recentOpen=0
    this.armMemory=[0,0];this.lowElbows=0;this.nearElbows=0
  }
  receive(frame){
    if(frame.state!=='ready')return
    this.frameTime=performance.now()
    this.resumed=!this.camera
    if(this.mode==='ocean')this.onOceanPose?.({frameTime:this.frameTime,resumed:this.resumed,
      open:frame.open,lowered:frame.lowered,confirmedSeconds:frame.confirmedSeconds})
    if(frame.jump)this.jump=true
    if(this.camera){
      const delta=frame.figure.reduce((a,v,i)=>a+Math.abs(v-this.camera.figure[i]),0)
      this.wake=clamp(this.wake+Math.max(0,delta-.135)*.48)
    }
    this.camera=frame
  }
  sample(dt,game,world){
    const h=this.held,t=this.taps,p=[...this.pads.values()]
    const key=k=>h.has(k)||t.has(k)||p.includes(k)
    const dir=Number(key('ArrowRight'))-Number(key('ArrowLeft'))
    const cam=this.camera,body=cam?.figure,lean=body?body[0]:dir
    const jump=key('Space')||key('ArrowUp')
    const c={lean,jump:jump||this.jump}
    const touched=this.touches.size>0
    if(this.mode==='ocean'){
      c.arms=!!cam
      if(cam){
        c.frameTime=this.frameTime;c.resumed=this.resumed
        c.lowered=cam.lowered;c.confirmedSeconds=cam.confirmedSeconds
      }
      c.open=cam?cam.open:jump||touched?1:0
      c.motion=clamp(this.wake+Math.abs(lean)*.62)
      if(cam)this.x=clamp(.5+lean*.4)
      else if(dir)this.x=clamp(this.x+dt*dir*.42)
      if(cam)this.y=clamp(.65-.25*(body[2]+body[3]))
    }else if(this.mode==='stage'){
      if(body)c.figure=body
      else{
        this.lean=approach(this.lean,dir||((this.x-.5)*.71),12,dt)
        this.rise=approach(this.rise,jump?.223:0,23,dt)
        for(let i=0;i<2;i++){
          const k=i?'KeyD':'KeyA'
          if(key(k))this.palms[i]=approach(this.palms[i],.944,19,dt)
          else if(this.armMemory[i])this.palms[i]=approach(this.palms[i],.149,12,dt)
          if(key(k))this.armMemory[i]=1
          else if(this.palms[i]<.18||touched)this.armMemory[i]=0
        }
        const q=key('ArrowDown')||key('KeyS')?.86:.047
        const f=pose(this.lean,...this.palms,q)
        f[4]=clamp(f[2]+.17+.21*this.lean);f[5]=clamp(f[3]+.17-.21*this.lean)
        f[6]+=Math.max(0,this.lean*.31);f[7]+=Math.max(0,-this.lean*.31)
        f[11]=this.rise
        c.figure=f
      }
    }else if(this.mode==='climb'){
      c.walk=dir
      if(!body&&key('Giant'))c.giant=true
      // A nod or a partial squat should open the path without a deep bend.
      c.bow=body?clamp(Math.max((cam.bow||0)*1.4,body[1]*1.75)):Number(key('KeyS'))
      c.tilt=body?body[0]:0
      c.jump=jump
      if(body)c.lift=[false,false]
      for(const [i,k] of ['KeyA','KeyD'].entries()){
        const name=i===0?'left':'right'
        if(body){
          const upper=body[2+i],forearm=body[4+i]
          c[name]=clamp((upper*.55+forearm*.45-.195)*1.96)
          // With the wrist already beside the face the platform can be at
          // its limit. Detect the elbow itself crossing shoulder height.
          const arm=1<<i
          if(forearm<.62){
            this.lowElbows&=~arm;this.nearElbows&=~arm
          }else if(upper<.42)this.lowElbows|=arm
          else if(upper<.48)this.nearElbows|=arm
          else if(upper>.55&&(this.lowElbows&arm)||upper>.62&&(this.nearElbows&arm)){
            // A bent arm can start just below the shoulder. In that case
            // insist on a higher finish and a lead over the other elbow.
            if((this.lowElbows&arm)||upper>body[3-i]+.10)c.elbow=(c.elbow||0)|arm
            this.lowElbows&=~arm;this.nearElbows&=~arm
          }
          // Track an arm held high without repeatedly launching the rider.
          // A lowered hand primes one short lift window on the next rise.
          // Match the shoulder-height prompt even with a bent elbow.
          // A near-vertical forearm uses the elbow crossing above instead.
          if(c[name]<=.69&&forearm<.78)this.armMemory[i]=1
          if(c[name]>.55)this.armMemory[i]=Math.min(.22,this.armMemory[i])
          c.lift[i]=this.armMemory[i]>0
          if(this.armMemory[i]<1)this.armMemory[i]=Math.max(0,this.armMemory[i]-dt)
        }else{
          this.armMemory[i]=key(k)?.167:Math.max(0,this.armMemory[i]-dt)
          c[name]=Number(this.armMemory[i]>0)
        }
      }
    }else if(this.mode==='harbor'){
      const wave=key('KeyW')||key('ArrowDown')
      const wide=cam&&cam.open>.72
      // Arms can lead the knees. Suppress only the release of that bend,
      // never a new arm opening or the independent jump on the boat.
      const opening=!!wide&&!this.spread
      c.charged=wave||!!wide||this.jump
      c.body=!!cam
      c.lowered=body&&body[1]>.12
      this.recentOpen=opening ? .45 : Math.max(0,(this.recentOpen||0)-dt)
      if(c.lowered&&this.recentOpen>0)this.waveInBend=true
      c.strike=jump||wave||opening||(this.jump&&!this.waveInBend)
      if(!body||this.jump||body[1]<.1)this.waveInBend=false
      if(wide)this.spread=true
      if(cam&&cam.open<.34)this.spread=false
      // The idle sway after standing up should not dwell on a building.
      // Keep the first building reachable and the boat responsive.
      if(cam)c.aim=game?.stage==='raid'?Math.sign(lean)*clamp((Math.abs(lean)-.16)/.84):lean
      else if(this.pointer&&!dir){
        const center=world.project(0,game.stage==='raid'?2.19:0,game.stage==='raid'?.58:3.53)
        const bound=world.project(7.6,game.stage==='raid'?2.19:0,game.stage==='raid'?.58:3.53)
        c.aim=clamp((this.x*2-1-center.x)/Math.max(.01,bound.x-center.x),-1,1)
        c.instant=game.stage==='raid'&&c.strike
      }
    }else if(this.mode==='river'){
      if(body){
        c.bend=body[1]
        c.kneeJump=this.jump&&!jump
      }
      if(this.pointer&&!cam&&!dir)c.aim=clamp((this.x-.5)*2.3,-1,1)
    }
    this.jump=false;t.clear();this.wake*=Math.exp(-dt*3.65)
    return c
  }
}
