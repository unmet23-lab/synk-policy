export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)}
export const near=(v,to,rate,dt)=>to+(v-to)*Math.exp(-rate*dt)
/** 심장빛은 한 장 만에 번쩍 켜지지 않고 살 속에서 차올랐다가 심장과 함께 스러진다 */
export const well=(v,to,dt)=>to>v?near(v,to,20,dt):to
export function random(seed=1){let a=seed>>>0;return()=>{a=(a+0x6d2b79f5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
