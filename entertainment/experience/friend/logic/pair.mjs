// 거울 앞에 나란히 선 두 사람. 누가 누구인지 이어 주고, 어느 손끝이 맞닿는지 푼다. 화면 도구 없이 계산만 한다.
import {J,sub,len,mix} from './body.mjs'
const mid=(lm,aspect)=>[(lm[J.shL].x+lm[J.shR].x)/2*aspect,(lm[J.shL].y+lm[J.shR].y)/2]
const wide=(lm,aspect)=>Math.max(Math.hypot((lm[J.shL].x-lm[J.shR].x)*aspect,lm[J.shL].y-lm[J.shR].y),Math.abs((lm[J.shL].y+lm[J.shR].y-lm[J.hipL].y-lm[J.hipR].y)/2)*.6)
// 한 장에서 찾은 몸들을 두 자리에 나눈다. 순서가 뒤바뀌어 와도 같은 사람은 같은 자리에 남는다
export class Seats{
  constructor(n=2){this.at=Array(n).fill(null);this.when=Array(n).fill(-1e9);this.go=Array(n).fill(null);this.wide=Array(n).fill(0)}
  reset(){this.at.fill(null);this.when.fill(-1e9);this.go.fill(null)}
  // found: [{lm,wl,mask}] → 자리마다 하나 또는 null
  sort(found,aspect,t){
    const list=[]
    for(const f of found){
      if(!f?.lm)continue
      const c=mid(f.lm,aspect),w=wide(f.lm,aspect)
      // 한 사람을 둘로 읽은 것은 버린다
      if(!list.some(o=>Math.hypot(o.c[0]-c[0],o.c[1]-c[1])<Math.max(o.w,w)*.5))list.push({f,c,w})
    }
    const n=this.at.length,out=Array(n).fill(null),pairs=[]
    // 1초 넘게 비면 빈자리다
    for(let i=0;i<n;i++)if(this.at[i]&&t-this.when[i]>1000)this.at[i]=this.go[i]=null
    // 걸어가던 쪽으로 이어서 보고, 어깨 너비도 견준다. 서로 지나치며 한 사람이 잠깐 가려져도 뒤바뀌지 않는다
    const cost=(o,i)=>{const s=Math.min(500,t-this.when[i]),g=this.go[i]??[0,0],a=this.at[i];/* 걷다가 멈췄을 수도 있으니 마지막 자리도 함께 본다 */return Math.min(Math.hypot(o.c[0]-a[0]-g[0]*s,o.c[1]-a[1]-g[1]*s),Math.hypot(o.c[0]-a[0],o.c[1]-a[1])+o.w*.15)+Math.abs(o.w-this.wide[i])*2.5}
    for(const [k,o] of list.entries())for(let i=0;i<n;i++)if(this.at[i])pairs.push({i,k,d:cost(o,i)})
    // 둘 다 있으면 두 짝의 합이 작은 쪽으로 함께 정한다
    if(n===2&&list.length>1&&this.at[0]&&this.at[1]){const c=(i,k)=>pairs.find(p=>p.i===i&&p.k===k).d,flip=c(0,1)+c(1,0)<c(0,0)+c(1,1);for(const p of pairs)p.o=p.k>1?2:(p.i===p.k)===flip?1:0}
    pairs.sort((a,b)=>(a.o??0)-(b.o??0)||a.d-b.d);const used=new Set()
    // 너무 멀리 옮겨 갔으면 다른 사람이다
    for(const {i,k,d} of pairs)if(!out[i]&&!used.has(k)&&d<list[k].w*2.2){out[i]=list[k];used.add(k)}
    // 새로 온 사람은 왼쪽부터 앉힌다
    for(const [k,o] of [...list.entries()].sort((a,b)=>a[1].c[0]-b[1].c[0])){if(used.has(k))continue;const i=out.findIndex((v,i)=>!v&&!this.at[i]);if(i>=0){out[i]=o;used.add(k)}}
    for(let i=0;i<n;i++)if(out[i]){
      const c=out[i].c,s=t-this.when[i],g=this.go[i];if(this.at[i]&&s>0){const v=[(c[0]-this.at[i][0])/s,(c[1]-this.at[i][1])/s],k=g?Math.min(1,s/160):1;this.go[i]=[0,1].map(j=>(g?.[j]??0)*(1-k)+v[j]*k)}
      this.wide[i]=this.at[i]?this.wide[i]*.8+out[i].w*.2:out[i].w;this.at[i]=c;this.when[i]=t}
    return out.map(o=>o?.f??null)
  }
}
// 나란히 선 두 몸에서 서로 마주 보는 손. 친구의 왼팔(L)은 화면의 오른쪽에 있다
export function facingHands(a,b){
  if(!a||!b)return null
  const left=a.neck[0]<=b.neck[0],s=left?['L','R']:['R','L']
  return {from:s[0],to:s[1],gap:len(sub(a.arms[s[0]].tip,b.arms[s[1]].tip))}
}
// 두 사람의 가운데. 봉우리와 구름은 여기에 하나만 깐다
export const between=(a,b)=>a&&b?mix(a,b,.5):a??b
// 두 사람의 모양을 한 장으로 겹친다
export function union(masks){
  const m=masks.filter(Boolean);if(m.length<2)return m[0]??null
  const [a,b]=m;if(a.w!==b.w||a.h!==b.h)return a
  const data=new Float32Array(a.data.length);for(let i=0;i<data.length;i++)data[i]=Math.max(a.data[i],b.data[i]);return {data,w:a.w,h:a.h}
}
