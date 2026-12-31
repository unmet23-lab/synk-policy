// 그림의 크기를 기기에 맞춘다. 줄여서 빨라질 때에만 줄이고, 줄여도 그대로면 또렷한 쪽으로 되돌린다.
// 다른 프로그램이 그래픽을 함께 쓰느라 더딘 때에는 그림을 줄여 봐야 흐려지기만 한다.
const SLOW=.024,FAST=.0185,STEP=.8,SPAN=1.4,FLOOR=960
export class Fit{
  constructor(full=1){this.reset(full)}
  reset(full){this.full=this.scale=full;this.t=this.n=0;this.skip=1.2;this.rest=0;this.tried=null}
  /** dt는 한 장에 걸린 초, width는 창의 너비. 크기가 바뀌면 true를 준다. */
  tick(dt,width){
    if(this.skip>0){this.skip-=dt;return false}
    this.rest-=dt;this.t+=dt;this.n++;if(this.t<SPAN)return false
    const each=this.t/this.n,was=this.tried;this.t=this.n=0
    if(was){this.tried=null
      if(this.scale<was.scale&&each>was.each*.88)return this.to(was.scale,30)   // 줄여도 빨라지지 않는다
      if(this.scale>was.scale&&each>SLOW)return this.to(was.scale,40)           // 키우니 버겁다
      if(this.scale>was.scale)this.rest=6
    }
    if(this.rest>0)return false
    const next=each>SLOW&&this.scale*STEP*width>=FLOOR?this.scale*STEP:each<FAST&&this.scale<this.full?Math.min(this.full,this.scale/STEP):0
    if(!next)return false
    this.tried={scale:this.scale,each};return this.to(next,0)
  }
  to(scale,rest){this.scale=scale;this.rest=rest;this.skip=.3;return true}
}
