// 휴대폰의 카메라와 기울기를 방의 좌표로 바꾸는 셈.
import {clamp} from './base.mjs'
const RAD=Math.PI/180
const LONG=66                        // 휴대폰 뒤 카메라 영상의 긴 쪽 화각. 기기마다 조금씩 다르다.
/** 카메라 영상이 화면을 꽉 채우게 자르고, 보이는 만큼의 세로 화각을 낸다. */
export function frameOf(vw,vh,w,h){
  const s=Math.max(w/vw,h/vh),x=w/(vw*s),y=h/(vh*s),long=Math.max(vw,vh)
  return {crop:[x,y,(1-x)/2,(1-y)/2],fovY:2*Math.atan(Math.tan(LONG*RAD/2)*vh/long*y)/RAD}
}
/** 기기의 기울기(도)를 카메라 방향으로. y가 위, 카메라는 -z를 본다. */
export function turnOf(alpha,beta,gamma,screen=0){
  const mul=([ax,ay,az,aw],[bx,by,bz,bw])=>[ax*bw+aw*bx+ay*bz-az*by,ay*bw+aw*by+az*bx-ax*bz,az*bw+aw*bz+ax*by-ay*bx,aw*bw-ax*bx-ay*by-az*bz]
  const h=k=>[Math.sin(k*RAD/2),Math.cos(k*RAD/2)],[bs,bc]=h(beta),[as,ac]=h(alpha),[gs,gc]=h(-gamma)
  const e=mul(mul([0,as,0,ac],[bs,0,0,bc]),[0,0,gs,gc]),r=Math.SQRT1_2,[ss,sc]=h(-screen)
  return mul(mul(e,[-r,0,0,r]),[0,0,ss,sc])
}
/** 짚은 곳이 벽과 마루가 만나는 자리다. 내려다본 각도와 든 높이로 벽까지의 거리를 낸다. */
export function roomAt([x,y,z],eye,plain){
  const flat=Math.hypot(x,z)||1e-6,gaze=[x/flat,z/flat],far=clamp(y<-.02?eye*flat/-y:4.2,1.7,5.2)
  const [gx,gz]=gaze,W=2.4,B=2,at=(a,b)=>[gx*b-gz*a,gz*b+gx*a]
  return {...plain,floor:[at(-W,far),at(W,far),at(W,-B),at(-W,-B)],things:[],gaze,far}
}
