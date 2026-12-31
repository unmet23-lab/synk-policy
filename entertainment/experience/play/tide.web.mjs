import {Breath} from './logic/water-breath.web.mjs'
import {approach,clamp} from './logic/base.web.mjs'

// The water bowl in SYNK Calm owns the breathing rhythm. Accept a slow
// press and release, or stay still and let the water lead. Nothing is saved.
export function startRest(g){
  if(g.stage!=='sky')return
  g.rest=new Breath({total:36,patience:3.1})
}
export function tide(g,dt,sound){
  if(g.stage==='meet'||g.stage==='rise'){
    const closeness=g.near*(1-g.rise)
    const previous=g.cycle||0
    const cycle=g.cycle=(previous+dt/(1.58+closeness*.83))%1
    if(cycle<previous&&closeness>.12)sound.heartbeat(closeness)
    g.pulse=closeness*(Math.exp(-cycle*19)+.59*Math.exp(-Math.abs(cycle-.127)*38))
  }
  if(g.stage!=='sky')return
  g.plume=Math.max(0,(g.plume||0)-dt/2.56)
  if(!g.rest){
    g.swell=approach(g.swell||0,0,1.7,dt)
    if(g.age>(g.nextSpout||.38)){g.nextSpout=g.age+12.7;g.plume=1;sound.effect('slosh',.22,.8)}
    return
  }
  const turn=g.rest.read(0,g.open,dt)
  g.swell=clamp(g.rest.amount||0)
  if(turn?.over){g.rest=null;sound.effect('bell',.29,.8);return 'rested'}
  if(turn&&!turn.rising){
    g.plume=1;sound.effect('slosh',.23,.65)
    g.nextSpout=g.age+10
  }
}
