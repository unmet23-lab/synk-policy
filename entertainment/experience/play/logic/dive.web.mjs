import {Act,approach,ease,clamp} from './base.web.mjs'

// Stillness invites the shoal. The two embraces are separate gestures.
export class Dive extends Act {
  stage='shoal'
  still=0
  near=0
  rise=0
  open=0
  held=0
  holdTime=.92
  released=false
  wake=0
  lastCall=-18
  lastPose=-Infinity
  lowering=null
  reaching=false
  // The camera may finish several observations between two draws.
  // Update the hold on arrival, never queue pictures or re-count a pose.
  observe({frameTime,open,confirmedSeconds,resumed,lowered}){
    if(!Number.isFinite(frameTime)||frameTime<=this.lastPose)return
    const gap=frameTime-this.lastPose
    this.lastPose=frameTime
    if(gap>3000){this.held=0;this.holdTime=.92}
    // Small fluctuations in low light should not break a continuous reach.
    const extended=open>(this.reaching ? .56 : .59)
    if(!extended){this.held=0;this.holdTime=.92}
    else if(confirmedSeconds&&open>=.8){
      // Two clear views on either side of a crossing can be brief.
      // Require a distinct second view. Never count time off screen.
      if(this.held>0&&this.stage!=='meet'){
        this.holdTime=gap>650&&this.held>=.15 ? clamp(this.held+.14,.38,.72) : .72
      }
      this.held+=confirmedSeconds
    }else if(this.reaching&&!resumed&&gap<=650)this.held+=gap/1000
    this.reaching=extended
    const down=open<.28&&lowered!==false
    if(gap>650||resumed||!down)this.lowering=null
    if(down)this.lowering??=frameTime
  }
  step(dt,c={}){
    this.advance(dt)
    this.wake=approach(this.wake,clamp(c.motion||0),9,dt)
    this.open=approach(this.open,clamp(c.open||0),6,dt)
    this.still=clamp(this.still+dt*(this.wake<.28?1:-.42),0,4.5)
    if(c.arms&&Number.isFinite(c.frameTime)){
      this.observe(c)
      if(this.lowering!==null&&this.open<.28&&c.frameTime-this.lowering>=120)this.released=true
    }else{
      if(this.open<.28)this.released=true
      this.held=(c.arms?c.open:this.open)>.59?this.held+dt:0
    }
    if(!c.arms||!this.held||this.stage==='meet')this.holdTime=.92
    if(this.stage==='shoal'){
      if(this.still>=3.4||c.arms&&this.held>.35){
        if(!c.arms)this.held=0
        this.enter('call');this.call()
      }
    }else if(this.stage==='call'){
      if(this.held>this.holdTime){this.enter('meet');this.released=false;this.held=0}
    }else if(this.stage==='meet'){
      this.near=ease(this.age/7.5)
      if(this.age>6&&this.t-this.lastCall>8.6)this.call()
      if(this.near===1&&this.released&&this.held>.92){
        this.enter('rise');this.cue('surface')
      }
    }else if(this.stage==='rise'){
      this.rise=ease(this.age/7.6)
      if(this.rise===1)this.enter('sky')
    }else if(this.t-this.lastCall>24)this.call()
  }
  call(){this.lastCall=this.t;this.cue('song')}
}
