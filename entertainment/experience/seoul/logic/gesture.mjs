// 손 관절이나 컨트롤러에서 두 가지만 읽는다: 집었는가, 무엇을 가리키는가. 단위는 방 미터.
import {spin} from './body.mjs'
const at = (h, j) => [h[j*7], h[j*7+1], h[j*7+2]], len = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2])
export class Reach {
  constructor() { this.side = [this.#new(), this.#new()] }
  #new() { return {on: false, pinch: false, down: false, up: false, tip: [0, 0, 0], grip: [0, 0, 0], from: [0, 0, 0], dir: [0, 0, -1], point: false, ray: false} }
  read(body) {
    const eye = [body.head[0], body.head[1], body.head[2]]
    this.side.forEach((s, k) => {
      const h = body.hands[k], was = s.pinch; s.on = !!h; if (!h) { s.pinch = false; s.down = false; s.up = was; s.point = false; return }
      const thumb = at(h, 4), index = at(h, 9), gap = len(thumb, index), press = body.press?.[k]; s.tip = index; s.grip = thumb.map((v, i) => (v+index[i])/2)
      s.pinch = press != null ? press > (was ? .3 : .6) : gap < (was ? .038 : .021); s.down = s.pinch && !was; s.up = !s.pinch && was
      const ray = body.ray?.[k]; s.ray = !!ray
      if (ray) { s.from = body.from?.[k] || at(h, 0); s.dir = ray; s.point = true } // 컨트롤러는 곧게 뻗은 빛
      else { // 맨손은 눈에서 손끝을 지나는 선. 손끝으로 가린 곳이 곧 짚은 곳이다
        const aim = s.pinch || gap < .05 ? s.grip : index, d = len(aim, eye) || 1; s.from = eye; s.dir = aim.map((v, i) => (v-eye[i])/d)
        const w = at(h, 0), curl = len(at(h, 14), w)+len(at(h, 19), w), straight = len(index, w); s.point = d < .85 && s.dir[1] < -.12 && (straight*2 > curl*1.18 || s.pinch || gap < .06)
      }
    })
    return this.side
  }
}
export const palmDown = h => spin([h[3], h[4], h[5], h[6]], [0, 1, 0])
// 선이 모형의 땅에 닿는 곳. height(x, z)는 모형의 km, 앞의 셋은 방 → 모형
export function strike(from, dir, toKm, height, most = 16) {
  const a = toKm(from), b = toKm([from[0]+dir[0], from[1]+dir[1], from[2]+dir[2]]), d = b.map((v, i) => v-a[i]), l = Math.hypot(...d); if (d[1] >= -1e-4) return null
  const start = Math.max(0, (2-a[1])/d[1]), end = (0-a[1])/d[1]; let was = start
  for (let i = 1; i <= 64; i++) { const t = start+(end-start)*i/64, x = a[0]+d[0]*t, y = a[1]+d[1]*t, z = a[2]+d[2]*t; if (y <= height(x, z)) { let lo = was, hi = t; for (let k = 0; k < 6; k++) { const m = (lo+hi)/2; if (a[1]+d[1]*m <= height(a[0]+d[0]*m, a[2]+d[2]*m)) hi = m; else lo = m } return hi*l > most*4 ? null : [a[0]+d[0]*hi, a[1]+d[1]*hi, a[2]+d[2]*hi] } was = t }
  return null
}
