export const STEP=1/120
export const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v))
export const mix=(a,b,k)=>a+(b-a)*k
export const ease=u=>clamp(u)**2*(3-2*clamp(u))
export const approach=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt))
export function clock(step){
  let owed=0
  return function tick(seconds,paused=false){
    if(paused){owed=0;return}
    owed+=clamp(seconds,0,.18)
    while(owed>=STEP-1e-9){step(STEP);owed-=STEP}
  }
}
export class Act {
  t=0
  age=0
  events=[]
  advance(dt){this.t+=dt;this.age+=dt}
  cue(type,value=0){this.events.push({type,value})}
  enter(stage){this.stage=stage;this.age=0;this.cue('stage',stage)}
}
export function random(seed=138){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
