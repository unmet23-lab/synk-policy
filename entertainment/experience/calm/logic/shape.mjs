// 고양이의 겉면까지 얼마나 남았나. 손과 머리가 닿는지, 어디까지 다가가도 되는지 잰다. 굽는 대본이 적어 준 덩어리를 쓴다(모형 좌표).
export class Shape{
  constructor(meta,tail){this.lumps=[...meta.lumps,{at:meta.head.at,r:meta.skull}];this.tail=tail;this.turn=null}
  /** 돌아본 머리 위의 점을 누워 있을 때의 자리로 되돌린다 */
  back(p){const t=this.turn;if(!t)return p;const v=p.map((x,i)=>x-t.neck[i]-t.hold[i]),m=t.m;return [0,1,2].map(i=>v[0]*m[i*3]+v[1]*m[i*3+1]+v[2]*m[i*3+2]+t.neck[i])}
  /** 만진 자리가 머리면 누워 있을 때의 살갗 자리로. 빗질 그림은 누운 꼴로 펴 두었다 */
  rest(p){if(!this.turn)return p;const l=this.lumps.at(-1),q=this.back(p),k=Math.hypot(...q.map((v,i)=>(v-l.at[i])/l.r[i]));return k<1.12?q:p}
  /** 겉면까지의 거리. 안이면 음수. withTail이 false면 몸만 */
  gap([x,y,z],withTail=true){
    let m=9
    const head=this.lumps.length-1,q=this.turn?this.back([x,y,z]):null
    for(let i=0;i<=head;i++){
      const {at,r}=this.lumps[i],[X,Y,Z]=i===head&&q?q:[x,y,z],a=X-at[0],b=Y-at[1],c=Z-at[2],k0=Math.hypot(a/r[0],b/r[1],c/r[2]),k1=Math.hypot(a/r[0]**2,b/r[1]**2,c/r[2]**2),d=k1>1e-6?k0*(k0-1)/k1:-Math.min(...r),h=Math.max(.05-Math.abs(m-d),0)/.05
      m=Math.min(m,d)-h*h*h*.05/6
    }
    if(withTail)for(let i=4;i<this.tail.now.length;i++){const p=this.tail.now[i],d=Math.hypot(x-p[0],y-p[1],z-p[2])-this.tail.radius[i];if(d<m)m=d}
    return m
  }
  normal(p){const e=.004,g=[0,1,2].map(i=>{const a=[...p],b=[...p];a[i]+=e;b[i]-=e;return this.gap(a)-this.gap(b)}),l=Math.hypot(...g)||1;return g.map(v=>v/l)}
}
