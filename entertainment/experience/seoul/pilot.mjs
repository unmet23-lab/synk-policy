// 헤드셋 없이 끝까지 도는 몸. PC에서 여는 첫 화면이자 시험과 촬영에 쓴다. 손은 사람이 움직이는 박자로 간다.
import {bones} from './logic/fingers.mjs'
import {mul} from './logic/body.mjs'
import {shape, turn, SHAPES} from './logic/poses.mjs'
import {beadAt, angleOf} from './logic/day.mjs'
import {toRoom} from './play.mjs'
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = f => { f = clamp(f); return f*f*(3-2*f) }, lerp = (a, b, f) => a.map((v, i) => v+(b[i]-v)*f)
// [무엇을, 언제까지, 손, 어디]
export const DAY = [['sun', 1.6, 1], ['drag', 3.9, 1, 15.6*60], ['drag', 6.0, 1, 10*60], ['rest', 6.7], ['pick', 9.4, 1, 'jongno'], ['rest', 11.0], ['pick', 13.6, 0, 'hongdae'], ['rest', 16.0], ['pick', 18.6, 1, 'hannam'], ['rest', 21.0], ['sun', 22.4, 1], ['drag', 24.6, 1, 16.35*60], ['rest', 25.4], ['pick', 28.0, 0, 'yeouido'], ['rest', 31.8], ['tower', 99, 1]]
export class Pilot {
  constructor(pack, day = DAY) { this.day = day; this.rest = ['left', 'right'].map(s => bones(pack[s+'.bind'])); this.out = {head: new Float32Array(7), hands: [new Float32Array(175), new Float32Array(175)], ray: [null, null], press: [null, null]}; this.reset() }
  reset() { this.now = [this.#home(0), this.#home(1)]; this.look = null }
  #home(k) { const s = k ? 1 : -1; return {at: [s*.24, 1.06, -.36], q: turn(s*.12, -.32, -s*.30), shape: [...SHAPES.rest]} }
  // 손끝(또는 집은 자리)이 at에 오는 손
  #set(k, h) { const j = shape(this.rest[k], h.shape, k ? 1 : -1, [0, 0, 0], h.q), pinch = clamp(-h.shape[6]/.494), g = [0, 1, 2].map(i => j[63+i]*(1-pinch*.5)+j[28+i]*pinch*.5); for (let n = 0; n < 25; n++) for (let i = 0; i < 3; i++) j[n*7+i] += h.at[i]-g[i]; this.out.hands[k].set(j) }
  body(play, t, dt) {
    const s = play.state, st = play.st; let eye = [Math.sin(t*.7)*.010, 1.62+Math.sin(t*1.1)*.005, .02+Math.sin(t*.5)*.010], look = [0, -.80], want = [this.#home(0), this.#home(1)], roll = 0, quick = 5
    const over = (p, k, near = .56) => { const d = p.map((v, i) => v-eye[i]), l = Math.hypot(...d); return eye.map((v, i) => v+d[i]/l*Math.min(near, l-.02)) }, side = k => k ? 1 : -1
    if (s === 'wait' || s === 'rise') { const f = ease((st-2.4)/2.2); look = s === 'wait' ? [0, -.92] : [0, -.92+.14*f]; if (s === 'rise' && st > 1.6) { for (const k of [0, 1]) want[k] = {at: [side(k)*.30, 1.16, -.46], q: turn(side(k)*.1, .15, -side(k)*.5), shape: SHAPES.open} } }
    else if (s === 'day') {
      const i = this.day.findIndex(d => st < d[1]), step = this.day[i] || this.day[this.day.length-1], from = i > 0 ? this.day[i-1][1] : 0, f = (st-from)/(step[1]-from), [what, , k = 1, where] = step
      if (what === 'sun' || what === 'drag') {
        const goal = what === 'drag' ? angleOf(where, play.suns) : play.angle; if (what === 'drag' && this.step !== i) this.from = play.angle; const a = what === 'drag' ? this.from+(goal-this.from)*ease(f/.94) : play.angle, b = beadAt(a), grab = what === 'drag' ? 1 : ease((f-.80)/.14); const reach = what === 'sun' ? ease(f/.78) : 1, home = this.#home(k); quick = what === 'drag' ? 40 : 14
        want[k] = {at: lerp(home.at, b, reach), q: turn(side(k)*(.05-b[0]*.5), .30+(b[1]-1.1)*.5, -side(k)*.25), shape: SHAPES.open.map((v, n) => v+(SHAPES.pinch[n]-v)*grab)}; look = [-b[0]*.30, -.76+(b[1]-1)*.12]
      } else if (what === 'pick') {
        const c = play.city.head.areas[where], jit = this.jit?.[where] || [0, 0], p = toRoom([c[0]+jit[0], play.city.tall(c[0], c[1]), c[1]+jit[1]]), pin = f > .66 && f < .84 ? 1 : 0, r = ease(f/.36); quick = 11; const o = over(p, k); want[k] = {at: lerp(this.#home(k).at, o, r), q: turn(side(k)*.10-Math.atan2(o[0], .6)*.6, -.34, -side(k)*.35), shape: pin ? SHAPES.pinch : SHAPES.point}; look = [-Math.atan2(p[0], -p[2])*.62, -Math.atan2(eye[1]-p[1], Math.hypot(p[0], p[2]))*.86]
      } else if (what === 'tower') { eye = lerp(eye, [0, 1.46, -.22], ease((st-from)/2.6)); const p = play.tower, o = over(p, 1, .60); want[1] = {at: lerp(this.#home(1).at, o, ease((st-from)/1.1)), q: turn(.12, -.30, -.3), shape: SHAPES.point}; look = [0, -.70]; quick = 9 }
      else { const l = play.last || play.plan.last; if (l && play.go) { const p = toRoom(l.at); look = [-Math.atan2(p[0], -p[2])*.35, -.80] } }
      this.step = i
    } else if (s === 'dive') { eye = [0, 1.44, -.24]; want[1] = {at: over(play.tower, 1, .60), q: turn(.12, -.30, -.3), shape: SHAPES.point}; look = [0, -.74] }
    else if (s === 'stand') {
      const T = play.top.T, n = play.top.n, d = play.sunDir, az = -Math.atan2(d[0], -d[2]), el = Math.asin(d[1]); look = T < 3 ? [.16-.06*T, -.13] : [az*.62*ease((T-2.6)/2), -.10+(el*.5+.10)*ease((T-3)/2.4)]
      if (n < 0) { const go = ease((T-5)/1.2); if (go > 0) { const y = 1.50-.50*ease((T-6.6)/8.2)-.03*Math.max(0, T-14.8); quick = 9; want[1] = {at: lerp(this.#home(1).at, [.20, y, -.44], go), q: turn(-.25, .35, -.25), shape: T > 6 ? SHAPES.pinch : SHAPES.open} } }
      else { const f = play.top.tip?.f ?? 0, y = ease((n-.4)/3); look = [az*.62*(1-y)+.10*Math.sin(n*.35)*(1-f), -.075+.30*ease(f*1.5)-.10*ease((f-.8)/.2)]; if (f > .30) { const r = ease((f-.30)/.55), a = play.tipAt; quick = 7; want[1] = {at: lerp(this.#home(1).at, [a[0]+.004, a[1]-.022+(1-r)*-.05, a[2]+.014], r), q: turn(.08, .95, .1), shape: SHAPES.point} } if (play.touched) look = [0, .13-.24*ease((play.top.heart-1)/1.6)] }
    } else if (s === 'home') { const f = ease((st-1.8)/1.6); want[1] = {at: lerp(over(play.tower, 1, .60), this.#home(1).at, f), q: turn(.12, -.30, -.3), shape: f < .3 ? SHAPES.point : SHAPES.rest}; eye = lerp([0, 1.44, -.24], eye, f); look = [0, -.72+.40*ease((st-3.6)/2)] }
    else if (s === 'keep') { look = [0, -.46]; const f = ease((st-.8)/1.2); for (const k of [0, 1]) want[k] = {at: lerp(this.#home(k).at, [side(k)*.152, 1.13, -.565], f), q: turn(side(k)*.35, .25, side(k)*1.15), shape: [.30, .50, .46, .44, .44, .05, -.35, 0]} }
    const go = Math.min(1, dt*3.4); this.look = this.look ? lerp(this.look, look, s === 'stand' && play.top.T < .1 ? 1 : go) : look; this.eye = this.eye ? lerp(this.eye, eye, Math.min(1, dt*6)) : eye
    this.out.head.set(this.eye); this.out.head.set(turn(this.look[0], this.look[1], roll), 3)
    for (const k of [0, 1]) { const h = this.now[k], w = want[k], a = Math.min(1, dt*quick), b = Math.min(1, dt*13); h.at = lerp(h.at, w.at, a); h.shape = h.shape.map((v, i) => v+(w.shape[i]-v)*b); const d = h.q.reduce((x, v, i) => x+v*w.q[i], 0) < 0 ? -1 : 1, q = h.q.map((v, i) => v+(w.q[i]*d-v)*Math.min(1, dt*6)), l = Math.hypot(...q); h.q = q.map(v => v/l); this.#set(k, h); this.out.press[k] = null }
    return this.out
  }
}
