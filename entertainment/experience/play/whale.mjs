import {clock,clamp,ease} from './logic/base.web.mjs'
import {Dive} from './logic/dive.web.mjs'
import {startRest,tide} from './tide.web.mjs'
import {Sound} from './sound.web.mjs'
import {coaching} from './words.web.mjs'
export {device,feedback} from './camera.web.mjs'
export {showPanel} from './panel.web.mjs'

// Calm owns audio, the screen lock, and the seven-day journal. The dive and
// the breathing clock run only while this room is in front of the guest.
export class Voyage {
  g=new Dive()
  live=false
  done=false
  elapsed=0
  x=.5
  y=.5
  wake=0
  held=false
  arms=null
  constructor({sound,rested,pulse}){
    this.sound=sound
    this.rested=rested
    this.pulse=pulse
    this.advance=clock(dt=>this.step(dt))
  }
  start(){
    if(this.live)return
    this.live=true
    this.sound.setScene('ocean')
    this.sound.effect('slosh',.26,.85)
  }
  repeat(dive){
    this.done=false;this.release()
    this.elapsed=0;this.wake=0
    if(dive)this.g=new Dive()
    else startRest(this.g)
  }
  release(){this.held=false}
  move(x,y,speed){
    this.x=clamp(x);this.y=clamp(y)
    this.wake=Math.max(this.wake,clamp(speed))
  }
  step(dt){
    const {g,sound}=this
    if(!this.live)return
    this.wake*=Math.exp(-dt*5)
    const arms=this.arms
    g.step(dt,{arms:!!arms,frameTime:arms?.frameTime,resumed:arms?.resumed,confirmedSeconds:arms?.confirmedSeconds,
      lowered:arms?.lowered,open:arms?.open??+this.held,motion:this.wake+Math.abs(arms?.lean||0)*.62})
    // When we call immediately, keep the same departure across the
    // stage change and shorten the glide before the return.
    g.away=Math.min(1,(g.away||0)+dt/(arms?.open>.59 ? .64 : 2.18))
    g.departure=1-ease(g.away)
    for(const {type,value} of g.events){
      sound.cue(type,value)
      if(type==='stage'){
        if(value==='sky')startRest(g)
        if(value==='meet'||value==='rise')this.pulse(22)
      }
    }
    g.events.length=0
    const cycle=g.cycle||0
    if(g.rest&&g.rest.step!=='wait')this.elapsed+=dt
    if(tide(g,dt,sound)==='rested'){
      this.done=true
      if(this.elapsed>=30)this.rested(this.elapsed)
    }
    if(g.stage==='meet'&&g.near>.3&&g.cycle<cycle)this.pulse(14)
  }
  frame(dt,paused){
    this.advance(dt,!this.live||paused)
    if(this.live&&!paused)this.sound.update(this.g)
  }
  get message(){
    const g=this.g
    if(this.done)return ['파도가 한결 잔잔해졌어요','']
    if(!this.live)return ['고래의 심장','바다를 톡 건드려요']
    if(g.stage==='meet'&&g.released&&g.near<1&&g.age>3)
      return ['','가까이에서 심장이 뛰어요']
    return coaching('ocean',g,!!this.arms,true)
  }
}

// Connect only to the mix bus supplied by Calm. Never open a second context.
export function voice(ac,out){
  const sound=new Sound()
  if(ac&&out){
    Object.assign(sound,{ctx:ac,master:out,enabled:true})
    for(const file of ['song','slosh','tide','bell'])sound.load(file)
  }
  return sound
}

// WebGL and the mesh load independently of the phone controls. The latter
// stay operable even if graphics are unavailable in an embedded browser.
export async function openSea(canvas){
  const [{T},{Ocean}]=await Promise.all([import('./view/common.web.mjs'),import('./view/ocean.web.mjs')])
  const ocean=new Ocean()
  let renderer=null,failed=false
  const destroy=()=>{
    ocean.destroy()
    renderer?.dispose()
    renderer?.forceContextLoss()
    renderer=null
  }
  try{
    await ocean.init()
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'})
    renderer.debug.onShaderError=()=>{failed=true}
  }catch(error){destroy();throw error}
  let width=0,height=0,quality=1,slow=0
  return {
    draw(journey,t,dt,still){
      const w=canvas.clientWidth,h=canvas.clientHeight
      if(!w||!h||!renderer)return
      if(!still&&journey.live&&!journey.done&&dt>.047)slow++
      else slow=Math.max(0,slow-1)
      if(slow>26&&quality>.61){quality*=.8;slow=0;width=0}
      if(w!==width||h!==height){
        width=w;height=h
        const ceiling=w<740?970000:2140000
        renderer.setPixelRatio(Math.min(devicePixelRatio,1.8,Math.sqrt(ceiling/(w*h)))*quality)
        renderer.setSize(w,h,false)
      }
      ocean.render(journey.g,{t,dt,aspect:w/h,home:!journey.live,x:journey.x,y:journey.y,reduced:still})
      renderer.render(ocean.scene,ocean.camera)
      if(failed)throw Error('WebGL')
    },
    snap(){
      const pic=document.createElement('canvas')
      pic.width=canvas.width;pic.height=canvas.height
      renderer.render(ocean.scene,ocean.camera)
      pic.getContext('2d').drawImage(canvas,0,0)
      return pic
    },
    destroy
  }
}
