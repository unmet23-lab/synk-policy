// 1막에서 항구가 지나온 모습. 촘촘히 떠 두었다가 2막의 들머리에서 거꾸로 돌린다. 기기 안에서만 쓰고 어디에도 남기지 않는다.
const RATE = {pieces: 10, sea: 6}, CM = 128, ONE = 32767, WAVE = 28.4 // 물 높이는 잔잔한 자리일수록 촘촘히 적는다
const find = (list, t) => { // 앞뒤 두 장과 그 사이의 어디쯤인지
  let lo = 0, hi = list.length-1; if (t <= list[0].t) return [list[0], list[0], 0]; if (t >= list[hi].t) return [list[hi], list[hi], 0]
  while (hi-lo > 1) { const m = (lo+hi) >> 1; if (list[m].t <= t) lo = m; else hi = m }
  return [list[lo], list[hi], (t-list[lo].t)/(list[hi].t-list[lo].t)]
}
export class Memory {
  constructor() { this.clear() }
  clear() { this.pieces = []; this.seas = []; this.path = [] }
  get end() { return this.path.length ? this.path[this.path.length-1].t : 0 }
  // view: 조각마다 자리 셋, 불, 회전 넷. tall: 물낯의 높이. foam: 물거품. moment: 그 순간의 숫자들
  add(t, view, tall, foam, moment) {
    const last = this.path[this.path.length-1]; if (last && t <= last.t) return
    this.path.push({t, v: Float32Array.from(moment)})
    const due = (list, rate) => !list.length || t-list[list.length-1].t >= 1/rate-.002
    if (due(this.pieces, RATE.pieces)) { const a = new Int16Array(view.length); for (let i = 0; i < a.length; i++) a[i] = Math.round((i & 7) < 3 ? Math.max(-ONE, Math.min(ONE, view[i]*CM)) : view[i]*ONE); this.pieces.push({t, a}) }
    if (due(this.seas, RATE.sea)) { const n = tall.length, h = new Int8Array(n), f = new Uint8Array(n); for (let i = 0; i < n; i++) { const y = tall[i]; h[i] = Math.max(-127, Math.min(127, Math.round(Math.sign(y)*Math.sqrt(Math.abs(y))*WAVE))); f[i] = Math.min(255, foam[i]*255) } this.seas.push({t, h, f}) }
  }
  recall(t, view) {
    const [{a}, {a: b}, f] = find(this.pieces, t), g = 1-f, k = 1/CM
    for (let i = 0; i < view.length; i += 8) {
      for (let j = 0; j < 3; j++) view[i+j] = (a[i+j]*g+b[i+j]*f)*k
      view[i+3] = (a[i+3]*g+b[i+3]*f)/ONE
      const s = a[i+4]*b[i+4]+a[i+5]*b[i+5]+a[i+6]*b[i+6]+a[i+7]*b[i+7] < 0 ? -f : f, x = a[i+4]*g+b[i+4]*s, y = a[i+5]*g+b[i+5]*s, z = a[i+6]*g+b[i+6]*s, w = a[i+7]*g+b[i+7]*s, l = Math.sqrt(x*x+y*y+z*z+w*w) || 1
      view[i+4] = x/l; view[i+5] = y/l; view[i+6] = z/l; view[i+7] = w/l
    }
  }
  tide(t, tall, foam) {
    const [a, b, f] = find(this.seas, t), g = 1-f, up = v => v*Math.abs(v)/(WAVE*WAVE)
    for (let i = 0; i < tall.length; i++) { tall[i] = up(a.h[i])*g+up(b.h[i])*f; foam[i] = (a.f[i]*g+b.f[i]*f)/255 }
  }
  // 그 순간의 숫자들. turns: 회전 넷이 시작하는 자리들. lamps: 불빛 하나(자리 셋, 닿는 거리, 색 셋)가 시작하는 자리들. 밝은 차례로 적혀 있어 그 사이에 다른 불로 바뀌었으면 섞지 않고 가까운 때의 것을 쓴다. 섞으면 두 불 사이의 허공이 빛난다. own: 배를 따라 움직이는 불빛인지. 그런 불빛은 멀리 갔어도 같은 불이라 잇는다
  moment(t, out, turns = [], lamps = [], own = () => false) {
    const [{v: a}, {v: b}, f] = find(this.path, t); for (let i = 0; i < a.length; i++) out[i] = a[i]+(b[i]-a[i])*f
    for (const i of turns) { const s = a[i]*b[i]+a[i+1]*b[i+1]+a[i+2]*b[i+2]+a[i+3]*b[i+3] < 0 ? -1 : 1; let l = 0; for (let j = 0; j < 4; j++) { out[i+j] = a[i+j]*(1-f)+b[i+j]*f*s; l += out[i+j]**2 } l = Math.sqrt(l) || 1; for (let j = 0; j < 4; j++) out[i+j] /= l }
    for (const i of lamps) if (Math.hypot(a[i]-b[i], a[i+1]-b[i+1], a[i+2]-b[i+2], a[i+3]-b[i+3]) > 8 && !(own(a, i) && own(b, i))) for (let j = 0; j < 7; j++) out[i+j] = (f < .5 ? a : b)[i+j]
    return out
  }
}
