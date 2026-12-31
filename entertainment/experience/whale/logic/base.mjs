export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
export const near=(v,to,rate,dt)=>to+(v-to)*Math.exp(-rate*dt)
export function random(seed=1){let a=seed>>>0;return()=>{a=(a+0x6d2b79f5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
