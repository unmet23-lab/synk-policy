// 미리 지어 둔 손 모양. 손목이 원점이고 손끝이 -z다. 다섯 손가락의 굽힘과 엄지가 마주 오는 각도로 적는다.
import {mul, spin} from './body.mjs'
export const turn = (y, x, z) => mul(mul([0, Math.sin(y/2), 0, Math.cos(y/2)], [Math.sin(x/2), 0, 0, Math.cos(x/2)]), [0, 0, Math.sin(z/2), Math.cos(z/2)])
const parent = j => j === 0 ? -1 : j < 5 ? j-1 : (j-5)%5 === 0 ? 0 : j-1
// curls: 엄지부터 새끼까지 0 편 손 1 주먹. thumb: 엄지 뿌리를 [좌우, 위아래, 비틀기]로 더 돌린 각도(오른손 기준). side: 1 오른손
export function fingers(rest, p, q, curls, thumb = [0, 0, 0], side = 1, out = new Float32Array(175)) {
  const at = []; rest.forEach((b, j) => {
    const k = parent(j); if (k < 0) { at.push({p, q}); return } const o = at[k], place = spin(o.q, b.p); let r = mul(o.q, b.q); const f = j < 5 ? 0 : 1+Math.floor((j-5)/5), s = j < 5 ? j-1 : (j-5)%5, bend = (f ? [0, 1.15, 1.45, .95, 0] : [0, .45, .75, 0])[s]*curls[f]
    if (j === 1) r = mul(r, turn(thumb[0]*side, thumb[1], thumb[2]*side)); if (bend) r = mul(r, [Math.sin(-bend/2), 0, 0, Math.cos(bend/2)]); at.push({p: place.map((v, n) => v+o.p[n]), q: r})
  }); at.forEach((b, j) => { out.set(b.p, j*7); out.set(b.q, j*7+3) }); return out
}
export const SHAPES = {rest: [.25, .24, .30, .34, .38, 0, 0, 0], open: [.05, .06, .05, .07, .11, 0, 0, 0], point: [.55, .05, .82, .92, .95, .2, -.1, 0], pinch: [.41, .658, .38, .30, .26, .146, -.494, -.062]}
export const shape = (rest, s, side = 1, p = [0, 0, 0], q = turn(0, 0, 0)) => fingers(rest, p, q, s, s.slice(5), side)
