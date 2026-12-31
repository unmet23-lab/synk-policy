// 진짜 방의 어디에 고양이가 누울까. 가구와 벽을 피해 가장 넓게 빈 자리를 찾고, 좁으면 몸을 조금 줄인다.
import {clamp} from './base.mjs'
export const FULL=2.4,SMALL=1.75,TINY=1.35,ROUND=.60      // 모형의 배율(가장 큰 몸, 가장 작은 몸)과 꼬리까지의 반지름(모형 단위)
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])
const OPEN=1.12                                  // 꼬리를 활짝 열었을 때 앞으로 닿는 거리(모형 단위)
export function inside(poly,[x,z]){let r=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [a,b]=poly[i],[c,d]=poly[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)r=!r}return r}
export function edge(poly,[x,z]){let m=Infinity;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1],t=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1));m=Math.min(m,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t))}return m}
/** 점들을 감싸는 볼록한 둘레 */
export function hull(points){const p=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);if(p.length<3)return p;const half=list=>{const h=[];for(const q of list){while(h.length>1&&cross(h[h.length-2],h[h.length-1],q)<=0)h.pop();h.push(q)}h.pop();return h};return [...half(p),...half([...p].reverse())]}
/** 이름 없는 방 그물에서 가구의 윗면을 찾는다. 이어진 윗면을 40센티미터 조각으로 돌려준다(ㄱ자 가구가 방 한가운데를 막지 않게) */
export function tops(points,index){
  const C=.1,cells=new Map(),out=[]
  for(let i=0;i<index.length;i+=3){
    const [a,b,c]=[points[index[i]],points[index[i+1]],points[index[i+2]]],low=Math.min(a[1],b[1],c[1]),high=Math.max(a[1],b[1],c[1]);if(low<.18||high>1.4)continue
    const u=b.map((v,k)=>v-a[k]),w=c.map((v,k)=>v-a[k]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],l=Math.hypot(...n);if(l<1e-6||Math.abs(n[1])<l*.9)continue
    const s=Math.min(60,Math.ceil(Math.max(Math.hypot(u[0],u[2]),Math.hypot(w[0],w[2]),Math.hypot(c[0]-b[0],c[2]-b[2]))/C)+1)
    for(let p=0;p<=s;p++)for(let q=0;p+q<=s;q++){const x=a[0]+(u[0]*p+w[0]*q)/s,z=a[2]+(u[2]*p+w[2]*q)/s,i=Math.floor(x/C),j=Math.floor(z/C);cells.set(i+','+j,{i,j,y:a[1]+(u[1]*p+w[1]*q)/s})}
  }
  const left=new Set(cells.keys());for(const first of cells.keys()){
    if(!left.delete(first))continue;const part=[first];for(const k of part){const c=cells.get(k);for(let x=-1;x<2;x++)for(let z=-1;z<2;z++){const o=(c.i+x)+','+(c.j+z);if(left.has(o)&&Math.abs(cells.get(o).y-c.y)<.12){left.delete(o);part.push(o)}}}
    if(part.length<10)continue;const tiles=new Map();for(const k of part){const {i,j}=cells.get(k),t=Math.floor(i/4)+','+Math.floor(j/4),r=tiles.get(t)||[i,j,i,j];tiles.set(t,[Math.min(r[0],i),Math.min(r[1],j),Math.max(r[2],i),Math.max(r[3],j)])}
    for(const [i,j,m,n] of tiles.values())out.push([[i*C,j*C],[(m+1)*C,j*C],[(m+1)*C,(n+1)*C],[i*C,(n+1)*C]])
  }
  return out
}
/** floor: 바닥 둘레(없으면 null), things: 가구마다의 둘레, head: 손님의 [x,z], gaze: 보는 쪽. {at,yaw,scale,room} */
export function choose({floor=null,things=[],head=[0,0],gaze=[0,-1]}){
  const l=Math.hypot(...gaze)||1,g=gaze.map(v=>v/l),ahead=d=>[head[0]+g[0]*d,head[1]+g[1]*d]
  const free=p=>{let m=floor?(inside(floor,p)?edge(floor,p):-1):9;for(const t of things)if(t.length>2)m=Math.min(m,inside(t,p)?-edge(t,p):edge(t,p));return m}
  let best=null,poor=null;const base=ahead(2.1),span=floor?4.2:things.length?3.2:.9
  for(let i=-24;i<=24;i++)for(let j=-24;j<=24;j++){
    const p=[base[0]+i/24*span,base[1]+j/24*span],r=free(p);if(r<.45){if(!poor||r>poor.r)poor={at:p,r,far:Math.hypot(p[0]-head[0],p[1]-head[1])};continue}
    const dx=p[0]-head[0],dz=p[1]-head[1],far=Math.hypot(dx,dz),front=(dx*g[0]+dz*g[1])/(far||1)
    // 넓은 것이 먼저고, 손님 앞쪽에서 한두 걸음 떨어진 자리가 다음이다
    const fits=r>=SMALL*ROUND,score=(fits?0:-20+r*8)+Math.min(r,ROUND*FULL+.25)*2.2-Math.max(0,1.75-far)*2.5-Math.max(0,far-2.5)*.55+front*.8;if(!best||score>best.score)best={at:p,r,score,far}
  }
  if(!best)best=poor||{at:base,r:SMALL*ROUND,far:2.1}
  let scale=clamp(best.r/ROUND,best.r<SMALL*ROUND?TINY:SMALL,FULL);const yaw=Math.atan2(head[0]-best.at[0],head[1]-best.at[1])
  // 품을 열 때 꼬리는 손님 쪽으로 크게 돈다. 그만큼 비어 있지 않으면 몸을 줄이고, 그래도 모자라면 꼬리가 도는 원을 줄인다(front)
  let open=.4;while(open<OPEN*FULL&&[-.42,0,.42].every(side=>free([best.at[0]+Math.sin(yaw)*open+Math.cos(yaw)*side*.8*scale,best.at[1]+Math.cos(yaw)*open-Math.sin(yaw)*side*.8*scale])>.02))open+=.05
  scale=clamp(open/OPEN,Math.min(scale,SMALL),scale)
  return {at:best.at,yaw,scale,free:best.r,front:open/scale}
}
