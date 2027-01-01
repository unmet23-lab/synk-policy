// 사람의 몸을 카메라 앞의 진짜 자리(미터)로 옮긴다. 화면 도구 없이 계산만 한다.
// 좌표: 카메라가 원점, x 오른쪽, y 위, z 뒤(카메라 앞은 -z). three.js와 같다.
export const J={nose:0,eyeL:2,eyeR:5,earL:7,earR:8,mouthL:9,mouthR:10,shL:11,shR:12,elL:13,elR:14,wrL:15,wrR:16,ixL:19,ixR:20,hipL:23,hipR:24,knL:25,knR:26,anL:27,anR:28,toeL:31,toeR:32}
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
export const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
export const mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k]
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const len=a=>Math.hypot(a[0],a[1],a[2])
export const unit=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l,a[2]/l]}
export const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k]
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const clamp=(v,a=0,b=1)=>v<a?a:v>b?b:v

// 가만히 있으면 떨림을 누르고, 빨리 움직이면 뒤처지지 않는 거름(One Euro)
export class Euro{
  constructor(min=1.2,beta=.5){this.min=min;this.beta=beta;this.x=null;this.d=0}
  reset(){this.x=null;this.d=0}
  step(v,dt){
    if(this.x===null){this.x=v;return v}
    const a=c=>1/(1+1/(2*Math.PI*c*dt)),dx=(v-this.x)/dt
    this.d+=(dx-this.d)*a(1.5)
    this.x+=(v-this.x)*a(this.min+this.beta*Math.abs(this.d))
    return this.x
  }
}
// 화면의 점과 몸의 입체 점을 한꺼번에 맞춰, 몸이 카메라에서 얼마나 떨어져 있는지 푼다(최소제곱).
export function place(pts,world,vis,aspect,focal){
  // Tx - u*D = -u*Z - X,  Ty - v*D = -v*Z - Y
  let n=0,su=0,sv=0,s2=0,a=0,b=0,c=0
  for(let i=0;i<pts.length;i++){
    const w=vis[i]<.5?0:vis[i];if(!w)continue
    const [u,v]=ray(pts[i],aspect,focal),[X,Y,Z]=world[i],p=-u*Z-X,q=-v*Z-Y
    n+=w;su+=w*u;sv+=w*v;s2+=w*(u*u+v*v);a+=w*p;b+=w*q;c+=w*(u*p+v*q)
  }
  if(n<4)return null
  const det=su*su/n+sv*sv/n-s2
  if(Math.abs(det)<1e-6)return null
  const D=(c-su*a/n-sv*b/n)/det
  return D>.35&&D<14?D:null
}
// 0~1 화면 자리 → 깊이 1에서의 자리. focal은 화면 높이를 1로 본 초점 거리
export const ray=(p,aspect,focal)=>[(p[0]-.5)*aspect/focal,(.5-p[1])/focal]
export const project=(p,aspect,focal)=>[.5+p[0]/-p[2]*focal/aspect,.5-p[1]/-p[2]*focal]

const RADIUS={arm:.052,fore:.042,hand:.028}
const STEPS=14
export class Body{
  constructor(){this.f=[];this.depth=new Euro(.5,.25);this.edge={L:null,R:null};this.top={L:[],R:[]};this.crown=null;this.last=0;this.good=0;this.seen=0}
  reset(){this.f=[];this.depth.reset();this.edge={L:null,R:null};this.top={L:[],R:[]};this.crown=null;this.seen=0}
  // lm, wl: MediaPipe의 화면 점과 입체 점. mask: {data,w,h} 사람일 정도. up: 중력의 반대쪽(카메라 좌표)
  update(lm,wl,mask,aspect,focal,t,up=[0,1,0]){
    // 점이 와도 흐릿해서 자리를 못 풀면 놓친 것이다. 오래 놓치면 옛 자리를 잊는다
    const miss=()=>{if(t-this.good>700)this.reset();return null}
    if(!lm||!wl)return miss()
    const dt=clamp((t-this.last)/1000,.008,.2);this.last=t
    const vis=lm.map(p=>p.visibility??1),world=wl.map(p=>[p.x,-p.y,-p.z])
    const pts=lm.map((p,i)=>{
      const f=this.f[i]??=[new Euro(1.6,9),new Euro(1.6,9),new Euro(.7,.8)]
      return [f[0].step(p.x*aspect,dt)/aspect,f[1].step(p.y,dt),f[2].step(world[i][2],dt)]
    })
    const raw=place(pts,world,vis,aspect,focal)
    if(raw===null)return miss()
    this.good=t
    const D=this.depth.step(raw,dt)
    const at=pts.map(p=>{const d=Math.max(.2,D-p[2]),[u,v]=ray(p,aspect,focal);return [u*d,v*d,-d]})
    const mid=(a,b)=>mix(at[a],at[b],.5)
    const neck=mid(J.shL,J.shR),hips=mid(J.hipL,J.hipR),ears=mid(J.earL,J.earR)
    const spine=vis[J.hipL]>.4?unit(sub(neck,hips)):up
    const headUp=unit(add(unit(sub(mid(J.eyeL,J.eyeR),mid(J.mouthL,J.mouthR))),up,.55))
    const right=unit(sub(at[J.shL],at[J.shR]))  // 화면에서 오른쪽(친구의 왼쪽)
    const face=unit(cross(right,spine))
    const m=mask&&((p)=>sample(mask,p[0],p[1]))
    // 정수리: 귀 사이에서 위로 올라가며 마스크가 끝나는 곳
    let top=.155
    if(m){const e=edge(m,ears,headUp,.07,.30,aspect,focal);if(e)top=e}
    this.crown=this.crown===null?top:this.crown+(top-this.crown)*Math.min(1,dt*6)
    const out={at,vis,D,up,spine,right,face,headUp,neck,hips,ears,crown:add(ears,headUp,this.crown),aspect,focal,mask:m}
    out.arms={L:this.arm('L',at,vis,m,out,dt),R:this.arm('R',at,vis,m,out,dt)}
    // 바닥: 발목이 보이면 발목, 안 보이면 골반에서 다리 길이만큼
    const low=['L','R'].map(s=>vis[J['an'+s]]>.5?dot(at[J['an'+s]],up)-.075:null).filter(v=>v!==null)
    out.floor=low.length?Math.min(...low):dot(hips,up)-.92
    out.feet=low.length>0
    this.floor=this.floor===undefined||!this.seen?out.floor:this.floor+(out.floor-this.floor)*Math.min(1,dt*3)
    out.floor=this.floor;this.seen++
    return out
  }
  // 손끝(0)에서 어깨(1)까지 소매 윗선을 따라가는 길
  arm(s,at,vis,m,b,dt){
    const sh=at[J['sh'+s]],el=at[J['el'+s]],wr=at[J['wr'+s]],ix=at[J['ix'+s]],tip=add(ix,sub(ix,wr),.55)
    const bone=[tip,wr,el,add(sh,b.neck.map((v,i)=>v-sh[i]),.12)],R=[RADIUS.hand,RADIUS.fore,RADIUS.arm,RADIUS.arm*1.25]
    const L=[0];for(let i=1;i<4;i++)L.push(L[i-1]+len(sub(bone[i],bone[i-1])))
    const line=[],rad=[],side=s==='L'?1:-1,ahead=unit(cross(b.right,b.up))
    // 소매의 윗선: 앞에서 보아 팔에 직각인 쪽을 바탕으로, 팔이 앞으로 뻗으면 위를 본다.
    // 옆에서 머리 위까지, 허리 아래까지는 뒤집히지 않고, 가슴 앞으로 접어 위아래가 바뀔 때는 소매를 따라 돌아간다
    const tops=[0,1,2,3].map(i=>{
      if(!i)return null
      const dir=unit(sub(bone[i],bone[i-1])),to=unit(add(sub(b.up,mul(dir,dot(b.up,dir))),cross(dir,ahead),side*(.85-.10*clamp(dot(dir,b.up)*3,-1,1)))),was=this.top[s][i]
      if(!was)return this.top[s][i]=to
      const flat=sub(was,mul(dir,dot(was,dir)));if(len(flat)<.05)return this.top[s][i]=to
      const from=unit(flat),turn=Math.atan2(dot(cross(from,to),dir),dot(from,to)),go=clamp(turn,-7*dt,7*dt)
      return this.top[s][i]=unit(add(mul(from,Math.cos(go)),cross(dir,from),Math.sin(go)))
    })
    for(let k=0;k<STEPS;k++){
      const d=L[3]*k/(STEPS-1);let i=1;while(i<3&&L[i]<d)i++
      const f=clamp((d-L[i-1])/((L[i]-L[i-1])||1)),c=mix(bone[i-1],bone[i],f),n=tops[i]
      let r=R[i-1]+(R[i]-R[i-1])*f
      if(m&&k>0){const e=edge(m,c,n,r*.4,r*2.6,b.aspect,b.focal);if(e)r=e}
      line.push({c,n,r});rad.push(r)
    }
    // 이웃과 고르고 시간으로도 고른다: 소매 주름은 남기고 마스크의 떨림은 지운다
    const g=rad.map((r,i)=>{const a=rad[Math.max(0,i-1)],c=rad[Math.min(STEPS-1,i+1)];return (a+2*r+c)/4})
    const old=this.edge[s];this.edge[s]=old?old.map((o,i)=>o+(g[i]-o)*Math.min(1,dt*9)):g
    line.forEach((q,i)=>{q.r=this.edge[s][i];q.p=add(q.c,q.n,q.r)})
    return {line,sh,wr,length:L[3],vis:Math.min(vis[J['wr'+s]],vis[J['el'+s]]),elbow:vis[J['el'+s]],palm:mix(wr,ix,.75),tip}
  }
}
// 떨림을 거르기 전의 자리. 사람 모양은 거르지 않은 것이라, 모양을 옮길 때는 이 자리끼리 견준다
export function bare(b,lm){
  const at=b.at.map((p,i)=>{const d=-p[2],[u,v]=ray([lm[i].x,lm[i].y],b.aspect,b.focal);return [u*d,v*d,-d]}),mid=(a,c)=>mix(at[a],at[c],.5),arm=s=>({...b.arms[s],palm:mix(at[J['wr'+s]],at[J['ix'+s]],.75)})
  return {...b,at,neck:mid(J.shL,J.shR),hips:mid(J.hipL,J.hipR),ears:mid(J.earL,J.earR),arms:{L:arm('L'),R:arm('R')}}
}
function sample(k,x,y){
  if(x<0||y<0||x>=1||y>=1)return 0
  const fx=clamp(x*k.w-.5,0,k.w-1.001),fy=clamp(y*k.h-.5,0,k.h-1.001),i=fx|0,j=fy|0,a=fx-i,b=fy-j,d=k.data,q=j*k.w+i
  return (d[q]*(1-a)+d[q+1]*a)*(1-b)+(d[q+k.w]*(1-a)+d[q+k.w+1]*a)*b
}
// 가운데 c에서 n쪽으로 나가며 사람이 끝나는 거리(미터). 못 찾으면 null
export function edge(m,c,n,from,to,aspect,focal){
  if(m(project(c,aspect,focal))<.5)return null
  const S=20;let prev=m(project(add(c,n,from),aspect,focal))
  if(prev<.5)return null
  for(let i=1;i<=S;i++){
    const r=from+(to-from)*i/S,v=m(project(add(c,n,r),aspect,focal))
    if(v<.5)return r-(to-from)/S*(.5-v)/((prev-v)||1)
    prev=v
  }
  return null
}
// 팔 위의 한 자리. u: 0 손끝, 1 어깨
export function onArm(arm,u){
  const x=clamp(u)*(STEPS-1),i=Math.min(STEPS-2,x|0),f=x-i,a=arm.line[i],b=arm.line[i+1],q=arm.line[Math.max(0,i-1)],w=arm.line[Math.min(STEPS-1,i+2)]
  return {p:mix(a.p,b.p,f),c:mix(a.c,b.c,f),n:unit(mix(a.n,b.n,f)),dir:unit(sub(w.p,q.p)),r:a.r+(b.r-a.r)*f}
}
// 어깨에서 손끝으로 가며 화면에 보이는 마지막 자리. 0이면 손끝까지 다 보이고 1이면 어깨도 안 보인다
export function shownFrom(arm,see){let u=1;for(let i=20;i>=0;i--){if(!see(onArm(arm,i/20).p))break;u=i/20}return u}
