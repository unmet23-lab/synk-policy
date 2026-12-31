export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
export const near=(v,to,rate,dt)=>to+(v-to)*Math.exp(-rate*dt)
export function random(seed=1){let a=seed>>>0;return()=>{a=(a+0x6d2b79f5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
/** 여러 점을 끊김 없이 지나는 선(Catmull-Rom). u는 0에서 1 */
export function along(P,u,out=[]){
  const m=P.length-1,x=clamp(u)*m,k=Math.min(Math.floor(x),m-1),t=x-k,b=P[k],c=P[k+1],a=P[k-1]||b.map((v,i)=>2*v-c[i]),d=P[k+2]||c.map((v,i)=>2*v-b[i])
  for(let i=0;i<b.length;i++)out[i]=.5*(2*b[i]+(c[i]-a[i])*t+(2*a[i]-5*b[i]+4*c[i]-d[i])*t*t+(3*b[i]-a[i]-3*c[i]+d[i])*t*t*t)
  return out
}
