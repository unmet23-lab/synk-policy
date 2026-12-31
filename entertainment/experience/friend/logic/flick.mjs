// 거울 앞에서는 화면을 누를 손이 없다. 팔을 위로 톡 튕기거나 몸을 들썩이면 그 위의 몽글이 튀어 오른다.
import {J,dot} from './body.mjs'
export const SPEED={wrist:.48,elbow:.26,neck:.28}   // 위로 이만큼 빠르면 튕긴 것이다(m/s). 떨림을 거른 뒤의 값이라 실제 손보다 느리다
const other={L:'R',R:'L'}
export class Flick{
  constructor(){this.reset()}
  reset(){this.past=[];this.rest=0;this.who=0}
  // side: 몽글이 올라탄 팔. who: 몽글을 태운 사람. 사람이 바뀌면 앞사람의 팔 높이와 쉬는 시간을 잊는다.
  // side: 정자에서는 반대쪽 팔을 튕겨도 된다. 튕긴 순간에만 true
  update(b,t,side,state,who=0){
    if(!b){this.reset();return false}
    if(who!==this.who){this.who=who;this.past=[];this.rest=0}
    const h=i=>b.vis[i]>.4?dot(b.at[i],b.up):null,now={t};for(const k of ['wrL','wrR','elL','elR'])now[k]=h(J[k]);now.neck=dot(b.neck,b.up)
    this.past.push(now);while(this.past.length>2&&t-this.past[1].t>=60)this.past.shift()
    const old=this.past[0],dt=(t-old.t)/1000
    if(t<this.rest||dt<.06||dt>.4)return false
    const v=k=>now[k]===null||old[k]===null?0:(now[k]-old[k])/dt,arms=state==='head'?[other[side]]:[side]
    const hit=v('neck')>SPEED.neck||arms.some(s=>v('el'+s)>SPEED.elbow||v('wr'+s)>SPEED.wrist)
    // 한 번 튕긴 뒤 팔이 되돌아올 때까지는 세지 않는다
    if(hit){this.rest=t+550;this.past=[now]}
    return hit
  }
}
