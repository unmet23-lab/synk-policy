// 자리. 이야기는 거실 사진 한 장에서 짰고, 진짜 방에서는 같은 자리를 그 방의 크기로 옮긴다.
// 무대의 원점은 불을 끈 순간 사람이 선 마루이고, 고래가 열 벽은 앞(-z)에 있다. 단위는 미터.
import {clamp,mix,smooth} from './base.mjs'
import {SIZE,tracer} from './body.mjs'
import {bent,insetOf,tidy,wallsOf} from './room.mjs'

export const LEVEL=.88                 // 거실 사진에 차오른 물의 높이. 소파가 잠기고 앉은 사람의 어깨에 닿는다
export const FAR=5.774                 // 거실 사진에서 안쪽 벽까지
const BASE=.72                         // 자세의 y는 물높이가 .72일 때의 값이다. 물이 높아진 만큼 함께 오른다
export const poses={
  sleep:{x:.25,y:.41,z:-3.45,yaw:.22,pitch:-.02,roll:0,hu:.02,hs:.05,tu:-.10,ts:.0,blink:1,rate:.9},
  awake:{x:.15,y:.57,z:-3.05,yaw:.36,pitch:.22,roll:0,hu:.50,hs:.12,tu:-.10,ts:0,blink:0,rate:1.5},
  dive:{x:.75,y:.24,z:-2.35,yaw:.42,pitch:-.05,roll:0,hu:-.05,hs:.10,tu:.05,ts:-.2,blink:0,rate:1.2},
  close:{x:.32,y:.82,z:-1.56,yaw:.30,pitch:.34,roll:0,hu:.30,hs:.20,tu:-.10,ts:-.2,blink:-.12,rate:1.7},
  friend:{x:.24,y:.64,z:-2.30,yaw:.42,pitch:.24,roll:0,hu:.42,hs:.15,tu:-.10,ts:0,blink:0,rate:1.1},
  listen:{x:.18,y:.68,z:-2.10,yaw:.40,pitch:.27,roll:.16,hu:.46,hs:.26,tu:-.08,ts:.1,blink:-.16,rate:1.6},
  nuzzle:{x:.20,y:.76,z:-2.02,yaw:.42,pitch:.26,roll:.20,hu:.44,hs:.24,tu:-.06,ts:.12,blink:.50,rate:1.6},     // 손길에 머리를 기댄다
  sing:{x:.30,y:.62,z:-2.45,yaw:.40,pitch:.36,roll:-.05,hu:.62,hs:.05,tu:-.16,ts:0,blink:.35,rate:1.3},
  roll:{x:.35,y:.55,z:-2.55,yaw:.36,pitch:.10,roll:-1.05,hu:.10,hs:.0,tu:.0,ts:.25,blink:0,rate:1.0},
  lob:{x:-.34,y:.28,z:-4.32,yaw:-.85,pitch:-.35,roll:0,hu:.0,hs:.0,tu:.17,ts:0,blink:0,rate:1.7},             // 머리를 물에 박고 꼬리를 거실 위로 번쩍 든다
  away:{x:.62,y:.56,z:-3.35,yaw:-.42,pitch:.16,roll:0,hu:.34,hs:-.12,tu:-.10,ts:.1,blink:0,rate:.85},      // 벽 너머를 향해 돌아선다
  still:{x:.80,y:.52,z:-3.95,yaw:-.45,pitch:.10,roll:0,hu:.20,hs:-.10,tu:-.08,ts:0,blink:-.1,rate:.7},
  join:{x:1.02,y:.62,z:-4.05,yaw:-.20,pitch:.24,roll:0,hu:.50,hs:.02,tu:-.12,ts:0,blink:0,rate:.8},
  turn:{x:.55,y:.58,z:-4.55,yaw:-1.02,pitch:.02,roll:-.10,hu:.10,hs:-.10,tu:-.12,ts:.10,blink:0,rate:1.0},      // 엄마 쪽으로 돌아선다
  hump:{x:.30,y:.72,z:-4.95,yaw:-1.16,pitch:-.10,roll:0,hu:-.42,hs:0,tu:-.36,ts:0,blink:0,rate:1.15},            // 잠기기 전에 등을 둥글게 말아 올린다
  fluke:{x:.12,y:.10,z:-5.20,yaw:-1.20,pitch:-.56,roll:0,hu:-.22,hs:0,tu:.42,ts:0,blink:0,rate:1.05},            // 머리부터 들어가며 넓은 꼬리를 천장 가까이 든다
  under:{x:-1.1,y:-1.85,z:-8.8,yaw:-1.05,pitch:-.30,roll:0,hu:-.10,hs:0,tu:.10,ts:0,blink:0,rate:.52},           // 엄마의 배 밑으로 잠겨 든다
  beside:{x:1.35,y:.74,z:-7.5,yaw:.10,pitch:.30,roll:0,hu:.52,hs:.05,tu:-.08,ts:0,blink:0,rate:.80},              // 엄마 앞에서 고개를 들고 나를 본다
  off:{x:1.75,y:.46,z:-12.6,yaw:-1.02,pitch:.02,roll:0,hu:.10,hs:.0,tu:-.04,ts:0,blink:0,rate:.40},              // 엄마와 나란히 먼바다로 헤엄쳐 간다
  bye:{x:1.55,y:.26,z:-13.2,yaw:-1.12,pitch:-.36,roll:0,hu:-.05,hs:.0,tu:.20,ts:0,blink:0,rate:1.25},              // 멀리서 꼬리를 든다
  gone:{x:.9,y:-2.6,z:-16.5,yaw:-1.12,pitch:-.30,roll:0,hu:-.1,hs:.0,tu:.10,ts:0,blink:0,rate:.75},
}
/** 벽 너머에 있을 때와 거실로 머리를 들였을 때의 어미 */
const mom={from:1.0,x:-.30,z:-9.8,in:{x:1.0,z:-5.7,yaw:.60,hs:.14}}
/** 어미의 자세. rise 물 밑에서 떠오른 만큼, come 거실로 머리를 들인 만큼, go 먼바다로 헤엄쳐 간 만큼, dive 등을 말고 꼬리를 세운 만큼, sink 미끄러져 잠긴 만큼, palm 내민 손에 마저 다가온 만큼(모두 0~1).
 *  들어올 때는 벽의 한쪽 끝을 피해 먼저 옆으로 비키고, 눈이 물 위로 오르게 몸을 기울인다. */
function mother(rise,come,go=0,time=0,dive=0,sink=0,palm=0){
  const m=this.mom,a=m.in,b=m.near||a,to={x:mix(a.x,b.x,palm),z:mix(a.z,b.z,palm)},up0=this.level-LEVEL,side=smooth(0,.72,come),lean=smooth(.30,1,come),hump=smooth(0,.4,dive)*(1-smooth(.4,.85,dive)),up=smooth(.3,1,dive)
  return {x:mix(mix(m.from,m.x,rise),to.x,side)-go*2.6,y:up0+mix(mix(-2.6,1.20,rise),.90,smooth(0,.6,come))+Math.sin(time*.55)*mix(.05,.025,come)-go*.15+hump*.22-up*4.75-sink*4.0,z:mix(m.z,to.z,come)+Math.sin(time*.3)*.06-go*10.6-sink*1.6,
    yaw:mix(.25,a.yaw,smooth(.1,1,come))-go*1.12-up*.42,pitch:mix(.26,.055,rise)+Math.sin(time*.42)*.012-go*.03-up*.58-sink*.12,roll:Math.sin(time*.37)*.02-.26*lean,
    head:[mix(mix(.10,.21,rise),.16,come)+Math.sin(time*.5)*.015-hump*.20-up*.30,mix(.10,a.hs,come)*(1-go)],tail:[-.08-hump*.20+up*.52,.06*Math.sin(time*.4)]}
}
/** 발밑을 지나가는 어미. 등 뒤에서 와서 마루 아래로 벽 너머까지, 긴 가슴지느러미를 날개처럼 펴고 미끄러진다. */
function beneath(p,time=0){
  const x=this.lane+.22*Math.sin(p*3.2);return {x,y:-2.18-.22*Math.sin(p*Math.PI)+.03*Math.sin(time*.9),z:mix(8.6,-this.far-9.2,p),yaw:-Math.PI/2+.09*Math.sin(p*3.4+.3),pitch:.03*Math.cos(p*3.1),roll:.09*Math.sin(p*3.0),head:[.02,.05*Math.sin(p*4)],tail:[.05*Math.sin(time*1.1),.05]}
}
const lift=(all,level)=>Object.fromEntries(Object.entries(all).map(([k,p])=>[k,{...p,y:p.y+level-BASE}]))
/** 거실 사진의 자리. 휴대폰과 PC, 시험의 처음 값이다. */
export const living={glass:true,level:LEVEL,size:SIZE,side:1,far:FAR,eye:1.164,poses:lift(poses,LEVEL),mom,mother,beneath,lane:.10,mine:{x:0,y:1.0,z:-.35},drops:[[-1.25,-2.0],[.95,-1.55],[-.15,-1.25]],box:[-3.963,3.81,-FAR,1.4]}

/** 방에서 바라는 것: 몸과 사람 사이, 얼굴까지의 거리. open이면 그때는 벽이 열려 있어 벽 너머로 나가도 된다.
 *  nuzzle은 내민 손에 다가올 수 있는 끝이다. friend에서 여기까지 오다가 손에 닿으면 멎는다. */
const wish={
  sleep:[1.25,1.75],awake:[1.10,1.55],dive:[.95,1.35],close:[.60,.82],friend:[.80,1.12],listen:[.70,1.00],nuzzle:[.47,.74],sing:[.90,1.22],roll:[.95,1.30],lob:[1.20,2.40],away:[1.10,1.80],still:[1.20,2.10],
  join:[1.30,2.20,1],turn:[1.10,2.60,1],hump:[1.15,2.80,1],fluke:[1.20,3.00,1]}
const turn=a=>Math.atan2(Math.sin(a),Math.cos(a))
/** 어느 자세에서 헤엄쳐 오는가. 적지 않은 것은 마주 보던 자리(friend)에서 온다. */
const since={sleep:null,awake:'sleep',dive:'awake',close:'dive',friend:'close',still:'away',join:'still',turn:'join',hump:'turn',fluke:'hump'}
/** 한 자세를 방에 맞춘다. 자리와 방향과 등뼈의 굽힘만 바꾸고, 하던 몸짓은 그대로 둔다. prev에서 옮겨 오는 길에도 사람을 비킨다. */
function settle(from,start,t,home,{gap,face,open=0,aim=.8,hold=1.3,body=320,walls=60,pull=1.6},room,keep,prev){
  const {n,X,Z,W,U}=t,{N,tall,far}=room,p={...from};let wall=0,man=0,thing=0
  const head=()=>{const hx=X[0]-X[2],hz=Z[0]-Z[2],[fx,fz]=t.face;return Math.atan2(hx*-fz+hz*fx,-hx*fx-hz*fz)}   // 머리의 방향에서 본 사람의 방향
  home.fill(from);const h=home.face,look=Math.atan2(h[0],-h[1])*aim,hx=home.X[0]-home.X[2],hz=home.Z[0]-home.Z[2],face0=Math.atan2(hx*-h[1]+hz*h[0],-hx*h[0]-hz*h[1])
  const past=(x,z)=>{if(room.crooked)return -insetOf(room.f,x,z);let d=99;for(const k of N){if(open&&k.gate)continue;const q=k.x*x+k.z*z+k.d;if(q<d)d=q}return -d}      // 벽을 넘은 길이
  // 0이면 방에도 사람에게도 거슬리지 않는다
  const cost=v=>{
    p.x=v[0];p.z=v[1];p.yaw=v[2];p.hs=v[3];p.ts=v[4];t.fill(p);wall=man=thing=0
    for(let i=0;i<n;i++){
      const x=X[i],z=Z[i],fin=U[i]>12.2,w=W[i]*(fin?.45:1)
      if(!open||z>=.15-far){const d=w+.04+past(x,z);if(d>0)wall+=d*d*(U[i]<4?1.6:1)}
      const m=gap-(fin?.1:0)-t.off(i);if(m>0)man+=m*m
      for(const k of tall){const d=k[2]+w*.8-Math.hypot(x-k[0],z-k[1]);if(d>0)thing+=d*d}
    }
    const [fx,fz]=t.face,a=Math.abs(v[3])-.62,b=Math.abs(v[4])-.95;let c=wall*walls+man*body+thing*45+(Math.hypot(fx,fz)-face)**2*pull+turn(Math.atan2(fx,-fz)-look)**2*hold+turn(head()-face0)**2*1.1+(v[3]-from.hs)**2*1.3+(v[4]-from.ts)**2*.7
    if(a>0)c+=a*a*60;if(b>0)c+=b*b*60;if(keep)c+=((v[0]-keep.x)**2+(v[1]-keep.z)**2)*.12+turn(v[2]-keep.yaw)**2*.3
    return c
  }
  let path=0,turned=0;const way=v=>{path=turned=0;if(prev)for(const u of [.2,.4,.6,.8]){p.x=mix(prev.x,v[0],u);p.z=mix(prev.z,v[1],u);p.yaw=mix(prev.yaw,v[2],u);p.hs=mix(prev.hs,v[3],u);p.ts=mix(prev.ts,v[4],u);t.fill(p);for(let i=0;i<n;i++){path=Math.max(path,.45-t.off(i));if(!open)turned=Math.max(turned,past(X[i],Z[i]))}}return path*path*body+turned*turned*walls*.25}
  let best=null,bc=Infinity
  for(const s of start){
    const v=[...s],step=[.4,.4,.35,.22,.32];let c=cost(v)
    for(let k=0;k<44&&step[0]>.012;k++){
      let better=false
      for(let i=0;i<5;i++){const was=v[i];v[i]=was+step[i];let e=cost(v);if(e<c-1e-6){c=e;better=true;continue}v[i]=was-step[i];e=cost(v);if(e<c-1e-6){c=e;better=true;continue}v[i]=was}
      if(!better)for(let i=0;i<5;i++)step[i]*=.5
    }
    c+=way(v);if(c<bc){bc=c;best=v}
  }
  way(best);cost(best);return {p:{...from,x:best[0],z:best[1],yaw:best[2],hs:best[3],ts:best[4]},cost:bc,wall,man,path}
}
const key=['sleep','friend','lob','away']       // 이 넷이 앉으면 나머지도 앉는다
/** 방의 크기에 맞는 자리 한 벌.
 *  floor는 무대 좌표의 바닥 둘레, eye는 눈높이, tall은 물 위로 솟은 가구 [x, z, 반지름]이다.
 *  narrow는 세로로 든 휴대폰처럼 좁게 보이는 화면이다. 얼굴을 한가운데 두고 한 걸음 물러선다. glass는 손이 아니라 화면으로 만지는 기기다. */
export function fit({floor,height=2.4,eye=1.6,far=null,tall=[],narrow=false,glass=narrow}){
  const shape=tidy(floor),level=clamp(Math.min(eye*.70,height-1.45),.70,1.05),reach=clamp(eye-1.16,0,.5)/.5,crooked=bent(shape),back=far??Math.min(...wallsOf(shape).map(w=>w.n[1]>.9?w.d:99)),wide=clamp(back/2.8,.9,1.35),k=back/FAR,home=tracer({size:SIZE,n:10})
  // 꼬리를 왼쪽에 두는 편이 넓으면 방을 거울처럼 뒤집어 맞춘 뒤, 고래만 다시 뒤집어 세운다
  const rooms=new Map([1,-1].map(side=>{
    const f=side>0?shape:shape.map(([x,z])=>[-x,z]).reverse(),w=wallsOf(f),off=a=>a.n[1]*3-Math.abs(a.d-back),gate=w.reduce((a,b)=>off(b)>off(a)?b:a)
    return [side,{f,crooked,far:back,tall:tall.filter(t=>back+t[1]>.45).map(t=>[t[0]*side,t[1],t[2]]),N:w.map(a=>({x:a.n[0],z:a.n[1],d:a.d,gate:a===gate})),middle:(gate.a[0]+gate.b[0])/2}]}))
  const seat=(names,side,size,quick)=>{
    const room=rooms.get(side),t=tracer({size,n:10}),done={};let bad=0,sum=0,last=null
    for(const name of names){
      const [gap,face,open]=glass&&name==='nuzzle'?[.62,.90]:wish[name],h=poses[name],near=/close|friend|listen|nuzzle|sing/.test(name),up=near?reach:0,from={...h,pitch:h.pitch+(near||name==='awake'?.15*reach:0),hu:h.hu+.12*up,y:h.y+(name==='close'?.10:.05)*up}
      const spec={gap:near?gap+(narrow?.40:0):gap*wide,face:near?face+(narrow?.55:0):face*wide,open,...(narrow?{aim:near?0:.35,hold:4}:{})},x=h.x*Math.min(1,k+.25),z=Math.min(-spec.gap-.3,h.z*Math.min(1,k+.12)),start=[[x,z,h.yaw+.2,h.hs+.1,h.ts-.3],[x,z,h.yaw-.3,h.hs,h.ts+.4]],prev=done[name in since?since[name]:'friend']||done.sleep;if(last&&!quick)start[1]=[last.x,last.z,last.yaw,last.hs,last.ts];if(prev)start.push([prev.x,prev.z,prev.yaw,prev.hs,prev.ts]);if(name==='nuzzle'&&!glass){const c=done.close;start.push([c.x,c.z,c.yaw,c.hs,c.ts]);Object.assign(spec,{pull:14,walls:24,hold:.8})}      // 어느 방에서도 뻗은 손에 닿는 것이 먼저다
      const r=settle(from,start,t,home,spec,room,near&&last?last:null,prev);done[name]=r.p;if(near)last=r.p
      const e=Math.sqrt(r.wall)+Math.sqrt(r.man)*1.5+r.path*1.5;bad=Math.max(bad,open?e*.5:e);sum+=r.cost
    }
    return {side,size,bad,sum,done}
  }
  let best=null
  for(const size of narrow?[.315,.29]:[SIZE,.345,.315,.29]){for(const side of [1,-1]){const r=seat(key,side,size,true);if(!best||r.bad<best.bad-.05||r.size===best.size&&Math.abs(r.bad-best.bad)<=.05&&r.sum<best.sum-.25)best=r}if(best.bad<.22)break}
  const {side,size}=best,all=seat(Object.keys(wish),side,size),{done}=all,room=rooms.get(side),aside=z=>room.middle*clamp(-z/back,1,4)
  for(const name of ['under','beside','off','bye','gone']){const h=poses[name],z=h.z+FAR-back;done[name]={...h,z,x:h.x+aside(z)*.8}}
  // 어미는 벽이 열린 자리에 머리를 들이민다. 벽을 조금 넘더라도 사람을 덮치지는 않는다
  const h=mother.call({mom,level:LEVEL},1,1),big=tracer({size:1,grown:true,to:9.5,n:12}),model=tracer({size:1,grown:true,to:9.5,n:12}),whole=tracer({size:1,grown:true,to:9.5,n:28}),from={x:h.x,z:h.z,yaw:h.yaw,pitch:h.pitch,hs:h.head[1],ts:0},bay={...room,tall:[]},out=mom.z+FAR-back
  const skin=p=>{whole.fill(p);let d=99;for(let i=0;i<whole.n;i++)d=Math.min(d,whole.off(i));return d},clear=(p,d)=>{for(let i=0;i<80&&skin(p)<d;i++)p.z-=.05;return p}
  const m=settle(from,[[.9,.4-back,.55,.14,0],[1.4,-.4-back,.3,.14,0]],big,model,{gap:glass?1.5:1.15,face:glass?2.75:2.05,open:1,body:300,walls:20,pull:12,...(glass?{aim:.15,hold:5}:{})},bay,null),into=clear(m.p,glass?1.45:1.1),trip={from:mom.from,x:mom.x+aside(out)*.7,z:out,in:{x:into.x,z:into.z,yaw:into.yaw,hs:into.hs}}
  // 손을 내밀면 마저 다가와 손바닥에 뺨을 댄다. 화면으로 만지는 기기에서는 얼굴이 다 보이는 데 머문다
  if(!glass){const p={...into};for(let i=0;i<60&&skin(p)>.60;i++)p.z+=.04;trip.near={x:p.x,z:p.z}}
  const xs=shape.map(p=>p[0]),zs=shape.map(p=>p[1]),box=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)],s=Math.min(1,back/3.2)
  return {glass,level,size,side,far:back,eye,poses:lift(done,level),mom:trip,mother,beneath,lane:.10,mine:{x:0,y:eye-.25,z:-.35},
    drops:living.drops.map(([x,z])=>[clamp(x*s,box[0]+.3,box[1]-.3),Math.max(z*s,.3-back)]),box,bad:all.bad,momBad:Math.sqrt(m.wall)+Math.sqrt(m.man)}
}
/** 거울처럼 뒤집힌 자리의 자세를 세계의 자세로. Play는 늘 꼬리를 오른쪽에 두고 셈한다. */
export const facing=(p,side)=>side>0?p:{...p,x:-p.x,yaw:Math.PI-p.yaw,roll:-p.roll,...(p.hs!=null&&{hs:-p.hs}),...(p.ts!=null&&{ts:-p.ts}),head:p.head&&[p.head[0],-p.head[1]],tail:p.tail&&[p.tail[0],-p.tail[1]]}
/** 몸짓의 셈을 다시 붙인다. 다른 데서 세어 온 자리에는 값만 있다. */
export const lively=p=>({...p,mother,beneath})
