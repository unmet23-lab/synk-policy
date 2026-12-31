// 고래의 몸. 등뼈가 굽는 식과 굵기를 화면의 셰이더와 자리를 잡는 셈이 함께 쓴다.
// 몸 위의 자리는 다 자란 고래의 치수로 적는다. 코끝이 0, 꼬리 끝이 13.4이고 사람을 보는 옆구리가 +z다.
import {mix} from './base.mjs'

export const PIVOT=4.6,FRONT=3,REAR=6.4,LONG=13.4
export const SIZE=.375                      // 새끼의 크기. 코끝에서 꼬리까지 4.2m
const sinc=a=>Math.abs(a)<.02?1-a*a/6:Math.sin(a)/a
/** 등뼈의 한 점을 앞뒤로 따로 굽힌다. 위아래와 양옆에 같은 식을 쓴다. */
export function curl(x,h,front,rear){
  let s=PIVOT-x,dir=1,L=FRONT,th=front;if(s<0){s=-s;dir=-1;L=REAR;th=rear}
  const a=Math.min(s,L),q=th*a/L,rest=Math.max(s-L,0),f=a*sinc(q)+rest*Math.cos(th),y=a*(q*.5)*sinc(q*.5)**2+rest*Math.sin(th)
  return {x:PIVOT-dir*(f-h*Math.sin(q)),h:y+h*Math.cos(q),q,dir}
}
/** 새끼는 코가 짧고 꼬리 쪽이 짧다. */
export const young=x=>x<3?3-(3-x)*.86:x<4?x:4+(x-4)*.8
// [코에서 잰 자리, 반너비]
const wide=[[0,.1],[.45,.78],[1.7,1.24],[3.3,1.46],[5.6,1.6],[8.5,1.1],[10,.7],[12.4,.4],[12.8,1.6],[13.4,2.9]]
function halfAt(u){for(let i=1;i<wide.length;i++)if(u<=wide[i][0]){const [a,p]=wide[i-1],[b,q]=wide[i];return mix(p,q,(u-a)/(b-a))}return wide[wide.length-1][1]}
const eyeAt=[3.30,1.396]
/** 위에서 본 한 점: 몸 위의 자리 u와 옆으로 v를 방의 [x, z]로 */
export function above(p,u,v=0,{size=SIZE,grown=false}={}){
  const q=curl(grown?u:young(u),v,p.hs||0,p.ts||0),dx=(q.x-PIVOT)*size*Math.cos(p.pitch||0),dz=q.h*size,c=Math.cos(p.yaw),s=Math.sin(p.yaw)
  return [p.x+c*dx+s*dz,p.z-s*dx+c*dz]
}
/** 위에서 본 몸통. 코에서 꼬리까지 [x, z, 반너비, 몸 위의 자리] */
export function plan(p,{from=0,to=LONG,n=13,...o}={}){
  const k=(o.size??SIZE)*(o.grown?1:1.08);return Array.from({length:n},(_,i)=>{const u=mix(from,to,i/(n-1));return [...above(p,u,0,o),halfAt(u)*k,u]})
}
/** 사람을 보는 눈이 있는 자리 [x, z] */
export const faceAt=(p,o)=>above(p,...eyeAt,o)
/** 자리를 잡는 셈에서 수만 번 부르는 꼴. 같은 식을 미리 풀어 두고 새 배열을 만들지 않는다. */
export function tracer({size=SIZE,grown=false,from=0,to=LONG,n=10}={}){
  const k=size*(grown?1:1.08),X=new Float64Array(n),Z=new Float64Array(n),W=new Float64Array(n),U=new Float64Array(n),A=[],face=[0,0]
  for(let i=0;i<n;i++){const u=mix(from,to,i/(n-1)),x=grown?u:young(u),s=PIVOT-x,head=s>=0,m=Math.abs(s),L=head?FRONT:REAR;U[i]=u;W[i]=halfAt(u)*k;A.push([head,Math.min(m,L),Math.max(m-L,0),L])}
  const [eu,ev]=eyeAt,es=PIVOT-(grown?eu:young(eu))
  return {n,X,Z,W,U,face,
  /** 원점에 선 사람과 i번째 토막의 살갗 사이. 꼬리지느러미는 등뼈와 직각으로 넓게 펴진 판으로 본다. */
  off(i){const x=X[i],z=Z[i];if(U[i]<=12.2||!i)return Math.hypot(x,z)-W[i];const a=x-X[i-1],b=z-Z[i-1],l=Math.hypot(a,b)||1;return Math.hypot((x*a+z*b)/l,Math.max(0,Math.abs(x*b-z*a)/l-W[i]))-.3*size},
  fill(p){
    const c=Math.cos(p.yaw)*size,s=Math.sin(p.yaw)*size,cp=Math.cos(p.pitch||0),hs=p.hs||0,ts=p.ts||0,hc=Math.cos(hs),hn=Math.sin(hs),tc=Math.cos(ts),tn=Math.sin(ts)
    for(let i=0;i<n;i++){
      const [head,a,rest,L]=A[i],th=head?hs:ts,q=th*a/L,small=Math.abs(q)<.02,sq=Math.sin(q),cq=Math.cos(q),f=a*(small?1-q*q/6:sq/q)+rest*(head?hc:tc),h=a*(small?q*.5:(1-cq)/q)+rest*(head?hn:tn),dx=(head?-f:f)*cp
      X[i]=p.x+c*dx+s*h;Z[i]=p.z-s*dx+c*h}
    const q=hs*es/FRONT,sq=Math.sin(q),cq=Math.cos(q),small=Math.abs(q)<.02,f=es*(small?1-q*q/6:sq/q)-ev*sq,h=es*(small?q*.5:(1-cq)/q)+ev*cq,dx=-f*cp;face[0]=p.x+c*dx+s*h;face[1]=p.z-s*dx+c*h;return this
  }}
}
