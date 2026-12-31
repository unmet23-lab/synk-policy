import {Act,approach,ease,clamp} from './base.web.mjs'

// Stillness invites the shoal. The two embraces are separate gestures.
export class Dive extends Act {
  stage='shoal'
  still=0
  near=0
  rise=0
  open=0
  held=0
  released=false
  wake=0
  lastCall=-18
  step(dt,c={}){
    this.advance(dt)
    this.wake=approach(this.wake,clamp(c.motion||0),9,dt)
    this.open=approach(this.open,clamp(c.open||0),6,dt)
    this.still=clamp(this.still+dt*(this.wake<.28?1:-.42),0,4.5)
    if(this.open<.28)this.released=true
    this.held=this.open>.59?this.held+dt:0
    if(this.stage==='shoal'){
      if(this.still>=3.4){this.held=0;this.enter('call');this.call()}
    }else if(this.stage==='call'){
      if(this.held>.92){this.enter('meet');this.released=false;this.held=0}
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
