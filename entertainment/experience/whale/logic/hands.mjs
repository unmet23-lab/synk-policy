// 손. 두 손바닥이 부딪히는 손뼉을 눈으로 먼저 알아보고, 귀로 들은 손뼉이 내 것인지 곁에 있는 사람의 것인지 가린다.
import {clamp} from './base.mjs'

const far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
export class Hands{
  constructor(){this.gap=9;this.rush=0;this.armed=false;this.seen=this.heard=-9;this.sight=this.sound=false;this.apart=false;this.was={};this.rate={}}
  /** 한 장마다 부른다. left와 right는 손바닥의 자리 [x,y,z]이고, 안 보이는 손은 null이다. 손뼉이면 {at, power}를 돌려준다. */
  step(t,dt,left,right){
    this.rush=Math.max(0,this.rush-dt*9)
    if(!left||!right){ // 부딪히는 순간에는 두 손이 서로를 가려 하나가 안 보이기 쉽다. 빠르게 다가오다 사라졌으면 손뼉이다
      const hit=this.armed&&this.gap<.26&&this.rush>1.0;this.gap=9;this.apart=false;return hit?this.hit(t):null}
    const d=far(left,right),v=this.gap<9&&dt>0?(this.gap-d)/dt:0;this.gap=d;this.apart=d>.35
    if(v<14)this.rush=Math.max(this.rush,v)   // 자리가 튄 것은 빠르기로 치지 않는다
    this.at=[(left[0]+right[0])/2,(left[1]+right[1])/2,(left[2]+right[2])/2]
    if(d>.18)this.armed=true
    return this.armed&&d<.13&&this.rush>.75?this.hit(t):null
  }
  // 한 번 친 손뼉은 눈과 귀에 따로 온다. 어느 쪽이 먼저 오든 하나씩 짝을 지어 한 번만 센다
  hit(t){this.armed=false;if(t-this.seen<.2)return null;this.seen=t;if(this.sound&&t-this.heard<.2){this.sound=false;return null}this.sight=true;return {at:this.at,power:.45+.55*clamp((this.rush-.7)/2.3)}}
  /** 귀로 들은 손뼉은 누구의 것인가: 방금 눈으로 본 손뼉이면 null, 내 두 손이 떨어져 있었으면 곁에 있는 사람이다. */
  whose(t){if(this.sight&&t-this.seen<.38){this.sight=false;return null}this.heard=t;this.sound=true;return this.apart?'other':'mine'}
  /** 손이 움직이는 빠르기(m/s) */
  speed(id,p,dt){const w=this.was[id],v=w&&dt>0?far(w,p)/dt:0;this.was[id]=p;return this.rate[id]=(this.rate[id]||0)+(Math.min(v,6)-(this.rate[id]||0))*Math.min(1,dt*18)}
}
