// 꼬리. 가운데 선을 마디 40개로 적고, 쉬는 모양에서 손님을 감싸는 모양으로 옮긴다. 감쌀 때만 숨을 풀듯 조금(두 할까지) 길어진다.
// 좌표는 모형의 것이다(오른쪽 x, 위 y, 앞 z). 위에서 보면 꼬리는 엉덩이에서 뒤와 왼쪽을 돌아 턱 앞으로 온다.
import {along,clamp,mix,smooth} from './base.mjs'
export const KNOTS=40
const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
/** 선을 고른 간격의 점 n개로 다시 찍는다. want가 있으면 그 길이에서 끊거나 끝을 잇는다 */
export function even(P,n,want){
  const fine=[];for(let i=0;i<=240;i++)fine.push(along(P,i/240,[]))
  const at=[0];for(let i=1;i<fine.length;i++)at.push(at[i-1]+len(fine[i],fine[i-1]))
  const all=at[at.length-1],L=want||all,out=[];let k=0
  for(let i=0;i<n;i++){const s=i/(n-1)*L;while(k<at.length-2&&at[k+1]<s)k++;const t=(s-at[k])/(at[k+1]-at[k]||1);out.push([0,1,2].map(j=>mix(fine[k][j],fine[k+1][j],t)))}
  return {points:out,length:L}
}
export class Tail{
  constructor(rows){
    this.rows=rows;const r=even(rows.map(p=>p.slice(0,3)),KNOTS);this.rest=r.points;this.length=r.length
    this.radius=Array.from({length:KNOTS},(_,i)=>along(rows.map(p=>[p[3]]),i/(KNOTS-1))[0])
    this.bends=[this.bend(this.rest)];this.bends[1]=this.bends[0];this.front=Infinity;this.seat=null;this.turns=[];this.now=this.rest.map(p=>[...p]);this.quat=new Float32Array(KNOTS*4);this.wrap=0;this.frames()
  }
  /** 손님이 앉은 자리(모형 좌표의 x, z). 꼬리는 몸의 왼쪽을 돌아 나와 손님의 등 뒤를 지나 무릎 앞에서 끝난다 */
  ring([x,z],radius,lap,span,most=1){
    // 몸을 따라오는 마디에서 얼마쯤 벗어나는지 고른다: 손님을 도는 원에 가장 매끄럽게 닿는 자리
    let leave=8,best=9;for(let i=10;i<KNOTS*.62;i++){const p=this.rest[i],q=this.rest[i-1],tx=p[0]-q[0],tz=p[2]-q[2],l=Math.hypot(tx,tz),dx=p[0]-x,dz=p[2]-z,far=Math.hypot(dx,dz),out=(dx*tx+dz*tz)/(far*l),s=Math.abs(far-radius*1.45)*1.6+Math.abs(out+.35);if(s<best){best=s;leave=i}}
    const from=this.rest[leave],P=[];for(let i=0;i<leave;i+=3)P.push([...this.rest[i]]);P.push([...from])
    // 위에서 보아 꼬리가 몸을 도는 쪽으로 이어 돈다(앞으로 나와 오른쪽으로)
    const a0=Math.atan2(from[2]-z,from[0]-x),far=Math.hypot(from[0]-x,from[2]-z)
    for(let i=1;i<=11;i++){const u=i/11,a=a0-span*u,R=mix(far,radius*(1-.12*smooth(.6,1,u)),smooth(0,.42,u));P.push([x+Math.cos(a)*R,mix(from[1],lap,smooth(.1,.7,u))+.03*smooth(.75,1,u),z+Math.sin(a)*R])}
    const edge=Math.max(this.front-.13,this.seat[1]+.19);for(let i=leave/3|0;i<P.length;i++)P[i][2]=Math.min(P[i][2],edge);      // 열 때 비켜 간 가구를 감쌀 때도 비켜 간다
    return even(P,KNOTS,Math.min(this.length*most,even(P,KNOTS).length)).points
  }
  /** 모양을 마디마다의 방향과 높이로 적는다. 점끼리 섞으면 꼬리가 접히지만 방향끼리 섞으면 휘며 돌아간다 */
  bend(P){
    const turn=[],high=[],n=KNOTS-1;let step=0
    for(let i=0;i<n;i++){const dx=P[i+1][0]-P[i][0],dz=P[i+1][2]-P[i][2];let a=Math.atan2(dz,dx);if(i){const w=turn[i-1];a=w+Math.atan2(Math.sin(a-w),Math.cos(a-w))}turn.push(a);high.push(P[i+1][1]);step+=len(P[i+1],P[i])/n}
    return {turn,high,step}
  }
  /** 손님을 도는 원이 g만큼 조여진 모양. 두 끝만 섞으면 꼬리가 손님의 몸을 지나가므로 원을 조금씩 조이며 돈다 */
  hug(g){const [x,z]=this.seat,wide=clamp(this.front-z-.20,.27,.42);return this.bend(this.ring([x+.02*(1-g),z+.12*(1-g)],mix(wide,.232,g),mix(.075,.15,g),mix(3.0,5.2,g),mix(1,1.2,g)))}
  around(seat){this.seat=[...seat];this.turns=[this.hug(0)];this.bends[1]=this.turns[0]}
  /** lift: 꼬리를 들어 품을 여는 만큼, wrap: 손님을 감싼 만큼, sway: 끝이 까딱이는 값 */
  set(lift,wrap,sway=0,time=0){
    const [A,O]=this.bends,g=smooth(0,1,wrap),at=g*8,n=Math.min(7,Math.floor(at)),k8=at-n,turn=i=>this.turns[i]??=this.seat?this.hug(i/8):O,B=g?turn(n):O,C=g?turn(n+1):O,L=mix(mix(A.step,B.step,smooth(0,1,lift)),C.step,k8);this.wrap=wrap
    const p=[...this.rest[0]];this.now[0].splice(0,3,...p)
    for(let i=0;i<KNOTS-1;i++){
      const s=(i+1)/(KNOTS-1),late=v=>smooth(0,1,clamp(v*1.4-(1-s)*.4)),w=late(lift),k=smooth(.5,1,s)
      const a=mix(mix(A.turn[i],B.turn[i],w),C.turn[i],k8)+sway*.55*k+.012*Math.sin(time*.8+s*5)*k
      const up=(Math.sin(Math.PI*w)*.20+Math.sin(Math.PI*g)*.07)*smooth(.15,.75,s)+Math.abs(sway)*.05*k,y=Math.max(this.radius[i+1]*.92,mix(mix(A.high[i],B.high[i],w),C.high[i],k8)+up),dy=clamp(y-p[1],-L*.8,L*.8),flat=Math.sqrt(L*L-dy*dy)
      p[0]+=Math.cos(a)*flat;p[1]+=dy;p[2]+=Math.sin(a)*flat;this.now[i+1].splice(0,3,...p)
    }
    this.frames()
  }
  /** 마디마다 앞(선의 방향)과 위를 정해 사원수로 적는다. 비틀리지 않게 앞 마디의 위를 이어받는다 */
  frames(){
    let u=[0,1,0];const P=this.now
    for(let i=0;i<KNOTS;i++){
      const a=P[Math.max(0,i-1)],b=P[Math.min(KNOTS-1,i+1)],l=len(a,b)||1,t=[(b[0]-a[0])/l,(b[1]-a[1])/l,(b[2]-a[2])/l]
      let d=u[0]*t[0]+u[1]*t[1]+u[2]*t[2];u=u.map((v,j)=>v-d*t[j]);d=Math.hypot(...u)||1;u=u.map(v=>v/d)
      const x=[u[1]*t[2]-u[2]*t[1],u[2]*t[0]-u[0]*t[2],u[0]*t[1]-u[1]*t[0]]      // 오른쪽 = 위 × 앞
      quat(x,u,t,this.quat,i*4);if(i&&this.quat[i*4]*this.quat[i*4-4]+this.quat[i*4+1]*this.quat[i*4-3]+this.quat[i*4+2]*this.quat[i*4-2]+this.quat[i*4+3]*this.quat[i*4-1]<0)for(let j=0;j<4;j++)this.quat[i*4+j]*=-1
    }
  }
  get tip(){return this.now[KNOTS-1]}
}
/** 세 축에서 사원수 */
export function quat(x,y,z,o,k){
  const t=x[0]+y[1]+z[2];let s
  if(t>0){s=.5/Math.sqrt(t+1);o[k+3]=.25/s;o[k]=(y[2]-z[1])*s;o[k+1]=(z[0]-x[2])*s;o[k+2]=(x[1]-y[0])*s}
  else if(x[0]>y[1]&&x[0]>z[2]){s=2*Math.sqrt(1+x[0]-y[1]-z[2]);o[k+3]=(y[2]-z[1])/s;o[k]=.25*s;o[k+1]=(y[0]+x[1])/s;o[k+2]=(z[0]+x[2])/s}
  else if(y[1]>z[2]){s=2*Math.sqrt(1+y[1]-x[0]-z[2]);o[k+3]=(z[0]-x[2])/s;o[k]=(y[0]+x[1])/s;o[k+1]=.25*s;o[k+2]=(z[1]+y[2])/s}
  else{s=2*Math.sqrt(1+z[2]-x[0]-y[1]);o[k+3]=(x[1]-y[0])/s;o[k]=(z[0]+x[2])/s;o[k+1]=(z[1]+y[2])/s;o[k+2]=.25*s}
}
