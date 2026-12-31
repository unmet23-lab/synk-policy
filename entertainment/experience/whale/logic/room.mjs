// 방의 모양. 헤드셋이 준 평면이든 사진이든 휴대폰이든, 바닥 둘레와 천장 높이와 가구로 바꾼다.
import {clamp,ease,mix,smooth} from './base.mjs'

export const MAXWALL=12
export const plain={floor:[[-2.1,-2.7],[2.1,-2.7],[2.1,2.7],[-2.1,2.7]],height:2.4,things:[]}
const area=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0)/2
/** 바닥 둘레를 늘 같은 방향으로 돌리고, 겹친 점과 거의 곧은 모서리를 뺀다. */
export function tidy(points){
  let p=points.filter((a,i)=>{const b=points[(i+1)%points.length];return Math.hypot(a[0]-b[0],a[1]-b[1])>.04})
  if(area(p)<0)p=[...p].reverse()
  let again=p.length>3
  while(again&&p.length>3){
    again=false
    for(let i=0;i<p.length;i++){
      const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length]
      const x=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]),l=Math.hypot(b[0]-a[0],b[1]-a[1])*Math.hypot(c[0]-b[0],c[1]-b[1])
      if(Math.abs(x)<l*.03||p.length>12&&Math.abs(x)<l*.2){p=p.filter((_,j)=>j!==i);again=true;break}
    }
  }
  while(p.length>MAXWALL){ // 자잘한 모서리부터 하나로 모은다
    let k=0,s=Infinity;p.forEach((a,i)=>{const b=p[(i+1)%p.length],l=Math.hypot(a[0]-b[0],a[1]-b[1]);if(l<s){s=l;k=i}})
    const j=(k+1)%p.length,m=[(p[k][0]+p[j][0])/2,(p[k][1]+p[j][1])/2];p=p.map((a,i)=>i===k?m:a).filter((_,i)=>i!==j)
  }
  return p
}
/** 꺾여 들어간 모서리가 있는 방인가 */
export function bent(p){return p.some((b,i)=>{const a=p[(i+p.length-1)%p.length],c=p[(i+1)%p.length];return (b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])<-1e-6})}
/** 가장 가까운 벽까지의 거리. 방 밖이면 음수다. */
export function insetOf(floor,x,z){
  let m=Infinity
  for(const w of wallsOf(floor)){const u=clamp(((x-w.a[0])*(w.b[0]-w.a[0])+(z-w.a[1])*(w.b[1]-w.a[1]))/w.length**2);m=Math.min(m,Math.hypot(x-w.a[0]-(w.b[0]-w.a[0])*u,z-w.a[1]-(w.b[1]-w.a[1])*u))}
  return insideOf(floor,x,z)?m:-m
}
/** 벽마다 안쪽을 보는 방향과 길이. n·p + d 가 벽에서 안으로 들어온 거리다. */
export function wallsOf(floor){
  return floor.map((a,i)=>{
    const b=floor[(i+1)%floor.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[-(b[1]-a[1])/l,(b[0]-a[0])/l]
    return {a,b,length:l,n,d:-(n[0]*a[0]+n[1]*a[1])}
  })
}
export function insideOf(floor,x,z){
  let r=false
  for(let i=0,j=floor.length-1;i<floor.length;j=i++){const [a,b]=floor[i],[c,d]=floor[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)r=!r}
  return r
}
/** 고래가 들어올 벽: 지금 보는 쪽에 있고, 넓고, 너무 멀거나 붙지 않은 벽 */
export function gateOf(floor,[x,z],[fx,fz]){
  let best=null
  const seen=w=>{for(let u=.1;u<.95;u+=.1)if(!insideOf(floor,mix(x,(w.a[0]+w.b[0])/2,u),mix(z,(w.a[1]+w.b[1])/2,u)))return false;return true}
  for(const w of wallsOf(floor)){
    const face=-(w.n[0]*fx+w.n[1]*fz),far=w.n[0]*x+w.n[1]*z+w.d
    if(far<=0)continue
    const score=face*1.6+Math.min(w.length,4)*.35-Math.abs(clamp(far,1.8,3.2)-far)*.5-(seen(w)?0:4)      // 모퉁이 너머의 벽은 마지막에 고른다
    if(!best||score>best.score)best={...w,score,far}
  }
  return best
}
/** 평면 목록에서 방을 읽는다. 바닥 평면이 없으면 기본 방을 지금 보는 쪽에 맞춰 세운다. */
export function roomFrom({planes=[],head=[0,0],gaze=[0,-1]}={}){
  const floors=planes.filter(p=>p.label==='floor'&&p.points.length>2)
  const box=turnRoom(plain,head,gaze)
  if(!floors.length)return {...box,seen:false}
  const mine=floors.find(p=>insideOf(p.points,...head))||floors.sort((a,b)=>Math.abs(area(b.points))-Math.abs(area(a.points)))[0]
  const floor=tidy(mine.points)
  if(floor.length<3||Math.abs(area(floor))<2)return {...box,seen:false}
  const tops=planes.filter(p=>p.label==='ceiling').map(p=>p.y-mine.y).filter(y=>y>1.9)
  const walls=planes.filter(p=>p.label==='wall'&&p.top!=null).map(p=>p.top-mine.y).filter(y=>y>1.9)
  return {floor,height:clamp(tops.length?Math.min(...tops):walls.length?Math.max(...walls):2.4,2,5),base:mine.y,things:[],seen:true}
}
export function turnRoom(room,[x,z],[fx,fz]){
  const l=Math.hypot(fx,fz)||1,c=-fz/l,s=fx/l
  // 사람은 방 가운데보다 조금 뒤에 선다.
  return {...room,floor:room.floor.map(([a,b])=>{const q=b-.4;return [x+a*c-q*s,z+a*s+q*c]})}
}
const REACH=1.18               // 고래의 눈과 내 얼굴 사이
/** 고래의 자리. 눈이 있을 곳과 몸의 방향을 준다. side가 1이면 왼쪽으로 헤엄친다. */
export function swim(state,{at:[x,z],eye,gate,side=1}){
  const out=[-gate.n[0],-gate.n[1]],left=[out[1]*side,-out[0]*side]
  const c=state.come,g=state.gone
  const far=mix(5.2,0,c)+8*smooth(0,1,g)+3*smooth(0,.4,g)
  const back=mix(5.4,0,c)
  const fwd=-back+state.drift+15.5*ease(g)
  const turn=mix(.02,.20,ease(c))-.30*smooth(0,.6,g)       // 머리를 방 안쪽으로 조금 튼다
  const e=[x+out[0]*(REACH+far)+left[0]*fwd,z+out[1]*(REACH+far)+left[1]*fwd]
  const dir=[left[0]*Math.cos(turn)-out[0]*Math.sin(turn),left[1]*Math.cos(turn)-out[1]*Math.sin(turn)]
  return {eye:[e[0],eye-.03+.5*(1-c)*.6-.9*g-3.2*(state.sink||0),e[1]],dir,turn}
}
// 몸의 굵기: [머리에서 잰 거리, 반너비]. 사람을 치지 않는지 재는 데 쓴다.
export const girth=[[0,.1],[.45,.78],[1.7,1.24],[3.3,1.46],[5.6,1.6],[8.5,1.1],[10,.7],[12.4,.4],[13.4,2.9]]
export function gapTo(pose,[x,z],side=1){
  let best=Infinity
  const [dx,dz]=pose.dir,nx=dz*side,nz=-dx*side // 사람 쪽을 보는 옆구리
  for(let u=0;u<=14;u+=.2){
    let w=0;for(let i=0;i<girth.length-1;i++)if(u>=girth[i][0]&&u<=girth[i+1][0])w=mix(girth[i][1],girth[i+1][1],(u-girth[i][0])/(girth[i+1][0]-girth[i][0]))
    const cx=pose.eye[0]+dx*(3.283-u)-nx*1.453,cz=pose.eye[2]+dz*(3.283-u)-nz*1.453
    best=Math.min(best,Math.hypot(cx-x,cz-z)-w)
  }
  return best
}
