// Which key matters right now. The screen lights only that one, so nobody has
// to read a list of controls. And which way the giant's own button works.
import {PALM} from './logic/climb.web.mjs'
import {FINISH} from './logic/river.web.mjs'
import {damage} from './logic/harbor.web.mjs'
import {codes} from './logic/steps.web.mjs'

// What his one button does at this moment: an arm, both arms or a bow.
export function giant(g){
  if(g.endangered||g.floor==='crown')return 'both'
  if(g.waiting||g.headStart)return 'bow'
  const side=g.handSide||Math.sign(g.x)||-1
  return (Math.abs(g.x)>1.6?g.x:side)<0?'left':'right'
}
export const giantKeys={both:['KeyA','KeyD'],bow:['KeyS'],left:['KeyA'],right:['KeyD']}

const none=[]
export function needs(id,g){
  if(id==='climb'){
    if(g.stage==='celebrate'||g.stage==='win')return none
    if(g.endangered||g.floor==='crown')return giantKeys.both
    if(g.window)return ['Space']
    if(g.headStart)return ['KeyS','ArrowRight']
    if(g.waiting)return g.bow<.83?['KeyS']:['KeyS','ArrowRight']
    if(g.slipping)return [g.x>0?'ArrowLeft':'ArrowRight']
    if(g.ready)return g.spent?none:[...giantKeys[g.handSide<0?'left':'right'],'Space']
    if(!g.floor)return g.boost&&g.round?[g.round===1?'ArrowLeft':g.x<0?'ArrowRight':'ArrowLeft']:none
    const goal=g.handSide*PALM
    return [goal>g.x?'ArrowRight':'ArrowLeft']
  }
  if(id==='harbor'){
    // Two blows in, the other key has its turn: the sea.
    if(g.stage==='raid')return g.cooldown>0?none:[g.tape.length===2?'KeyW':'Space']
    const next=g.incoming
    if(!next||!g.hull)return none
    if(next.kind==='wave'&&g.countdown<.62)return ['Space']
    // Toward whoever calls, and with everybody aboard only out of the light.
    if(g.adrift?Math.abs(g.buoy-g.x)<.8:next.kind==='wave'||damage(next,g.x)>.4)return none
    return [g.buoy>g.x?'ArrowRight':'ArrowLeft']
  }
  if(id==='stage')return g.stage==='record'?codes(g.shown,g.step8-(g.shown>g.slot?10:0)+.32):none
  if(id==='river')return g.ready&&g.z<FINISH?['Space']:none
  return none
}
