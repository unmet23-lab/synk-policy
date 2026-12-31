export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
export const ease=t=>{t=clamp(t);return t*t*t*(t*(t*6-15)+10)}
export const near=(v,to,rate,dt)=>to+(v-to)*Math.exp(-rate*dt)
export function random(seed=1){let a=seed>>>0;return()=>{a=(a+0x6d2b79f5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// 정한 자리를 차례로 지나되 되돌아가거나 넘치지 않는 곡선
export function track(keys){
  const n=keys.length,d=[],m=[]
  for(let i=0;i<n-1;i++)d.push((keys[i+1][1]-keys[i][1])/(keys[i+1][0]-keys[i][0]))
  for(let i=0;i<n;i++)m.push(i===0||i===n-1?0:d[i-1]*d[i]<=0?0:2*d[i-1]*d[i]/(d[i-1]+d[i]))
  return t=>{
    if(t<=keys[0][0])return keys[0][1]
    if(t>=keys[n-1][0])return keys[n-1][1]
    let i=0;while(keys[i+1][0]<t)i++
    const h=keys[i+1][0]-keys[i][0],u=(t-keys[i][0])/h,v=1-u
    return (1+2*u)*v*v*keys[i][1]+u*v*v*h*m[i]+u*u*(3-2*u)*keys[i+1][1]+u*u*(u-1)*h*m[i+1]
  }
}
