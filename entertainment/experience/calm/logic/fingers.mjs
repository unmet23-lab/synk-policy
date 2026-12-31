// 손 하나의 뼈 스물다섯 개를 세운다(WebXR 손 모형). 자리와 방향, 손가락을 굽힌 만큼만 주면 된다.
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
export const spin=(q,v)=>{const t=cross(q,v).map(k=>2*k),u=cross(q,t);return [v[0]+q[3]*t[0]+u[0],v[1]+q[3]*t[1]+u[1],v[2]+q[3]*t[2]+u[2]]}
export const mul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]
/** 세 축(오른쪽, 위, 뒤)에서 사원수 */
export function turn(x,y,z){const m=[x[0],x[1],x[2],y[0],y[1],y[2],z[0],z[1],z[2]],t=m[0]+m[4]+m[8];let s
  if(t>0){s=Math.sqrt(t+1)*2;return [(m[5]-m[7])/s,(m[6]-m[2])/s,(m[1]-m[3])/s,s/4]}
  if(m[0]>m[4]&&m[0]>m[8]){s=Math.sqrt(1+m[0]-m[4]-m[8])*2;return [s/4,(m[1]+m[3])/s,(m[6]+m[2])/s,(m[5]-m[7])/s]}
  if(m[4]>m[8]){s=Math.sqrt(1+m[4]-m[0]-m[8])*2;return [(m[1]+m[3])/s,s/4,(m[5]+m[7])/s,(m[6]-m[2])/s]}
  s=Math.sqrt(1+m[8]-m[0]-m[4])*2;return [(m[6]+m[2])/s,(m[5]+m[7])/s,s/4,(m[1]-m[3])/s]}
const parent=j=>j===0?-1:j<5?(j===1?0:j-1):(j-5)%5===0?0:j-1
export function bones(bind){
  const world=[];for(let j=0;j<25;j++){const m=bind.subarray(j*16,j*16+16),p=[0,1,2].map(i=>-(m[i*4]*m[12]+m[i*4+1]*m[13]+m[i*4+2]*m[14]));world.push({p,q:turn([m[0],m[4],m[8]],[m[1],m[5],m[9]],[m[2],m[6],m[10]])})}
  return world.map((w,j)=>{const k=parent(j);if(k<0)return {p:[0,0,0],q:[0,0,0,1]};const o=world[k],i=[-o.q[0],-o.q[1],-o.q[2],o.q[3]];return {p:spin(i,w.p.map((v,n)=>v-o.p[n])),q:mul(i,w.q)}})
}
/** curl 0은 편 손, 1은 주먹. each로 손가락마다 조금씩 다르게 굽힌다 */
export function pose(rest,p,q,curl,each=[0,0,0,0,0],out=new Float32Array(175)){
  const at=[];rest.forEach((b,j)=>{
    const k=parent(j);if(k<0){at.push({p,q});return}
    const o=at[k],place=spin(o.q,b.p);let r=mul(o.q,b.q);const f=j<5?0:1+Math.floor((j-5)/5),seg=j<5?j-1:(j-5)%5,bend=j<5?[0,.35,.6,0][seg]:[0,1.35,1.6,1.1,0][seg]
    if(bend){const a=-bend*(curl+each[f])/2;r=mul(r,[Math.sin(a),0,0,Math.cos(a)])}
    at.push({p:place.map((v,n)=>v+o.p[n]),q:r})
  });at.forEach((b,j)=>{out.set(b.p,j*7);out.set(b.q,j*7+3)});return out
}
