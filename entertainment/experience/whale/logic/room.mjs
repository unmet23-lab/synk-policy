// 방의 모양. 헤드셋이 준 평면이든 사진이든 휴대폰이든, 바닥 둘레와 천장 높이와 가구로 바꾼다.
import {clamp,mix} from './base.mjs'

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
/** 녹아 열릴 벽: 지금 보는 쪽에 있고, 넓고, 너무 멀거나 붙지 않은 벽. 보는 벽에 바짝 서 있으면 고래가 들어설 틈이 없으니, 앞이나 옆에 트인 벽이 있으면 그쪽을 연다 */
export function gateOf(floor,[x,z],[fx,fz]){
  let best=null,free=false
  const seen=w=>{for(let u=.1;u<.95;u+=.1)if(!insideOf(floor,mix(x,(w.a[0]+w.b[0])/2,u),mix(z,(w.a[1]+w.b[1])/2,u)))return false;return true}
  for(const w of wallsOf(floor)){
    const face=-(w.n[0]*fx+w.n[1]*fz),far=w.n[0]*x+w.n[1]*z+w.d
    if(far<=0)continue
    const open=seen(w),roomy=far>=1.7&&open&&face>-.35,score=face*1.6+Math.min(w.length,4)*.35-Math.abs(clamp(far,1.8,3.2)-far)*.5-Math.max(0,1.7-far)*4.5-(open?0:4)      // 모퉁이 너머의 벽은 마지막에 고른다
    if(!best||roomy&&!free||roomy===free&&score>best.score){best={...w,score,far};free=roomy}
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
/** 지금 선 자리와 보는 쪽으로 무대를 세운다. 원점은 선 자리의 마루, 앞(-z)은 열릴 벽이다. */
export function stand(floor,[x,z],gaze){
  const gate=gateOf(tidy(floor),[x,z],gaze),yaw=Math.atan2(gate.n[0],gate.n[1]),c=Math.cos(yaw),s=Math.sin(yaw),to=([a,b])=>[(a-x)*c-(b-z)*s,(a-x)*s+(b-z)*c]
  return {gate,yaw,at:[x,z],far:gate.far,floor:floor.map(to),to}
}
