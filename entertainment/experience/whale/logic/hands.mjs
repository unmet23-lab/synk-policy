// 손. 두 손바닥이 부딪히는 손뼉을 눈으로 먼저 알아보고, 귀로 들은 손뼉이 내 것인지 곁에 있는 사람의 것인지 가린다.
import {clamp} from './base.mjs'

export const far=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
/** 새끼가 맞춰 설 손인가. 몸 곁에 늘어뜨리거나 무릎에 둔 손은 내민 손이 아니어서 부르지 않는다. 하지만 벌써 살갗에 닿은 손이면 어디에 있든 그만큼 물러나야 몸속에 묻히지 않는다.
 *  p는 손끝, head는 눈, eye는 눈높이, gap은 살갗까지의 사이, touch는 닿았다고 보는 사이다. */
export const offered=(p,head,eye,gap,touch)=>gap<touch||gap<.9&&p.y>head.y-.55&&Math.hypot(p.x-head.x,p.z-head.z)>.225*eye
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
/** 손마다 살갗이 넘지 말아야 할 면이 하나 있다: [살갗이 향한 쪽, 그쪽으로 나갈 수 있는 끝]. from에서 모든 면의 m 안쪽까지 비켜설 길을 찾는다. 두 손이 마주 누르면 그 한가운데다. */
export function clear(from,hands,m){
  const v=[0,0,0];for(let k=0;k<32;k++){let x=0,y=0,z=0;for(const [n,end] of hands){const e=dot(n,from)+dot(n,v)+m-end;if(e>0){x+=n[0]*e;y+=n[1]*e;z+=n[2]*e}}if(!x&&!y&&!z)break;v[0]-=x/hands.length;v[1]-=y/hands.length;v[2]-=z/hands.length}return v
}
/** 살갗이 한 장에 손끝에서 비켜설 수 있는 길이. ran은 손이 앞 장에서 움직인 길이다. 민 만큼은 그 장에 바로 비켜서고, 없던 손이 몸속에서 나타나거나 손의 자리가 튀면 천천히 비켜선다. */
export const quick=(ran,dt)=>.7*dt+(ran<6*dt?ran:0)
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
