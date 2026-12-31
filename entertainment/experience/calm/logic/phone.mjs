// 휴대폰의 카메라와 기울기를 방의 좌표로 바꾸는 셈.
const RAD=Math.PI/180,LONG=66                        // 휴대폰 뒤 카메라 영상의 긴 쪽 화각. 기기마다 조금씩 다르다
/** 카메라 영상이 화면을 꽉 채우게 자르고, 보이는 만큼의 세로 화각을 낸다 */
export function frameOf(vw,vh,w,h){const s=Math.max(w/vw,h/vh),x=w/(vw*s),y=h/(vh*s),long=Math.max(vw,vh);return {crop:[x,y,(1-x)/2,(1-y)/2],fovY:2*Math.atan(Math.tan(LONG*RAD/2)*vh/long*y)/RAD}}
/** 기기의 기울기(도)를 카메라 방향으로. y가 위, 카메라는 -z를 본다 */
export function turnOf(alpha,beta,gamma,screen=0){
  const mul=([ax,ay,az,aw],[bx,by,bz,bw])=>[ax*bw+aw*bx+ay*bz-az*by,ay*bw+aw*by+az*bx-ax*bz,az*bw+aw*bz+ax*by-ay*bx,aw*bw-ax*bx-ay*by-az*bz],h=k=>[Math.sin(k*RAD/2),Math.cos(k*RAD/2)],[bs,bc]=h(beta),[as,ac]=h(alpha),[gs,gc]=h(-gamma)
  const e=mul(mul([0,as,0,ac],[bs,0,0,bc]),[0,0,gs,gc]),r=Math.SQRT1_2,[ss,sc]=h(-screen);return mul(mul(e,[-r,0,0,r]),[0,0,ss,sc])
}
/** 짚은 바닥의 자리. 든 높이와 내려다본 각도로 거리를 낸다. 하늘 쪽을 짚으면 null */
export function floorAt([x,y,z],eye){if(y>-.12)return null;const far=Math.min(4.2,Math.max(2.2,Math.hypot(x,z)*eye/-y)),l=Math.hypot(x,z)||1e-6;return {at:[x/l*far,z/l*far],far}}
/** 카메라에서 본 자리 p가 화면 안에 들어오는지 */
export function shown(p,f,u,fovY,aspect){const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],r=[f[1]*u[2]-f[2]*u[1],f[2]*u[0]-f[0]*u[2],f[0]*u[1]-f[1]*u[0]],z=dot(p,f),t=Math.tan(fovY*RAD/2);return z>.05&&Math.abs(dot(p,u)/z/t)<.92&&Math.abs(dot(p,r)/z/t/aspect)<1}
/** 휴대폰을 가슴에 얹었는지. 화면이 위를 보고 거의 눕고, 뒤 카메라가 가려져 어둡고, 한동안 그대로일 때 */
export class Chest{
  constructor(){this.k=0;this.slow=null;this.fast=null;this.rise=0;this.was=0;this.wide=.4;this.usual=.3}
  /** flat: 화면이 위를 보는 정도(-1~1), light: 카메라 밝기(0~1), tilt: 기울기(도) */
  step(dt,{flat=0,light=1,tilt=0}){
    const on=flat>.62&&light<Math.max(.08,this.usual*.3);if(flat<.6)this.usual+=(light-this.usual)*Math.min(1,dt*.3)   // 평소 방의 밝기와 견준다
    this.k=Math.max(0,Math.min(1,this.k+(on?dt/1.4:-dt/.8)))
    if(this.slow==null)this.slow=this.fast=tilt;this.slow+=(tilt-this.slow)*Math.min(1,dt*.12);this.fast+=(tilt-this.fast)*Math.min(1,dt*2.4)
    const v=this.fast-this.slow;this.wide=Math.max(.12,this.wide*(1-dt*.06),Math.abs(v));const d=(v-this.was)/Math.max(dt,.001)/this.wide;this.was=v;this.rise+=(d-this.rise)*Math.min(1,dt*2);return this
  }
  get on(){return this.k>=1}
  /** 가슴이 내려가는 중이면 날숨 */
  get out(){return this.on?Math.max(0,Math.min(1,-this.rise*.8)):0}
}
