// 고양이의 겉면까지 얼마나 남았나. 손과 머리가 닿는지, 어디까지 다가가도 되는지 잰다. 굽는 대본이 적어 준 덩어리를 쓴다(모형 좌표).
export class Shape{
  constructor(meta,tail){this.lumps=[...meta.lumps,{at:meta.head.at,r:meta.skull}];this.tail=tail}
  /** 겉면까지의 거리. 안이면 음수. withTail이 false면 몸만 */
  gap([x,y,z],withTail=true){
    let m=9
    for(const {at,r} of this.lumps){
      const a=x-at[0],b=y-at[1],c=z-at[2],k0=Math.hypot(a/r[0],b/r[1],c/r[2]),k1=Math.hypot(a/r[0]**2,b/r[1]**2,c/r[2]**2),d=k1>1e-6?k0*(k0-1)/k1:-Math.min(...r),h=Math.max(.05-Math.abs(m-d),0)/.05
      m=Math.min(m,d)-h*h*h*.05/6
    }
    if(withTail)for(let i=4;i<this.tail.now.length;i++){const p=this.tail.now[i],d=Math.hypot(x-p[0],y-p[1],z-p[2])-this.tail.radius[i];if(d<m)m=d}
    return m
  }
  normal(p){const e=.004,g=[0,1,2].map(i=>{const a=[...p],b=[...p];a[i]+=e;b[i]-=e;return this.gap(a)-this.gap(b)}),l=Math.hypot(...g)||1;return g.map(v=>v/l)}
}
