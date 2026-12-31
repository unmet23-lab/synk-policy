// 헤드셋 없이 끝까지 도는 몸. 시험과 미리 보기 영상에 쓴다. 손의 길은 사람이 휘두르는 박자로 적었다.
import {bones, pose} from './logic/fingers.mjs'
import {mul} from './logic/body.mjs'
const ease = f => f*f*(3-2*f), lerp = (a, b, f) => a.map((v, i) => v+(b[i]-v)*f)
const euler = (y, x, z = 0) => mul(mul([0, Math.sin(y/2), 0, Math.cos(y/2)], [Math.sin(x/2), 0, 0, Math.cos(x/2)]), [0, 0, Math.sin(z/2), Math.cos(z/2)])
// [치는 때, 손, 시작, 닿는 곳, 주먹]
export const HITS = [
  [5.6, 0, [-.62, 1.15, -.12], [-.2, .68, -.34], 0], [8.6, 1, [.55, 1.3, -.2], [.16, .03, -.44], 0], [11.6, 1, [.35, .95, -.5], [.86, .5, -.86], 1],
  [15.2, 0, [-.15, 1.3, -.5], [-.62, .42, -.76], 1], [19, 1, [.75, 1.35, .1], [.82, .12, -.18], 0], [22.6, 1, [1.0, 1.1, -.3], [1.1, .16, .42], 1],
  [26.4, 0, [-.2, 1.2, -.3], [-.38, .2, -.55], 0], [30.5, 1, [.95, 1.2, -.4], [1.15, .62, -.6], 0], [34.5, 0, [-.5, 1.4, -.2], [-.95, .2, -.42], 1], [38.5, 1, [.2, 1.5, -.2], [.1, .03, -.6], 0]
]
export class Pilot {
  constructor(pack, hits = HITS) { this.hits = hits; this.rest = ['left', 'right'].map(s => bones(pack[s+'.bind'])); this.hands = [new Float32Array(175), new Float32Array(175)]; this.head = new Float32Array(7); this.last = 0 }
  away(f, eye, look, hands) { eye[2] += this.back*f; look[0] += (this.turn || 0)*f; look[1] += (this.lift ?? .42)*f; hands.forEach(h => { h.p = [h.p[0]*(1+.3*f), h.p[1]-.1*f, h.p[2]+this.back*f] }) } // 촬영: 한 걸음 뒤에서 방을 보다가 다가선다
  body(play, t, dt) {
    const s = play.state, H = this.head; let look, eye = [Math.sin(t*.7)*.012, 1.62+Math.sin(t*1.1)*.006, Math.sin(t*.5)*.012], hands = [{p: [-.27, .98, -.24], c: .25}, {p: [.27, .98, -.24], c: .25}], roll = 0
    const at = play.t || 0, G = 59
    if (s === 'wait' || s === 'rise') { look = [0, -.72]; if (this.back && s === 'rise') this.away(ease(Math.min(1, play.st/3)), eye, look, hands) }
    else if (s === 'rage') {
      look = [Math.sin(at*.4)*.2, -.72]; let lean = [0, 0, 0]
      for (const [T, k, a, b, c] of this.hits) {
        const f = at-T; if (f < -1.5 || f > 1.2) continue
        const home = hands[k].p; let p
        if (f < -.42) p = lerp(home, a, ease((f+1.5)/1.08)); else if (f < 0) p = lerp(a, b, ((f+.42)/.42)**2); else if (f < .22) p = lerp(b, lerp(b, a, -.12), f/.22); else p = lerp(lerp(b, a, -.12), home, ease((f-.22)/.98))
        hands[k] = {p, c}; const w = ease(Math.max(0, Math.min(1, f < 0 ? (f+1.5)/1.2 : 1-f/1.2))), y = Math.atan2(-b[0], -b[2]); look = [look[0]*(1-w)+y*.8*w, look[1]*(1-w)-(b[1] < .3 ? .95 : .72)*w]
        hands[1-k].p = hands[1-k].p.map((v, i) => v+[b[0]*.6*w, -Math.max(0, 1.62-b[1]-.84)*w*.8, b[2]*.45*w][i]); lean = [b[0]*.6*w, -Math.max(.06, 1.62-b[1]-.84)*w, b[2]*.45*w] // 낮은 것을 칠 때는 무릎을 굽힌다
      }
      eye = eye.map((v, i) => v+lean[i])
      // 팔은 늘어나지 않는다. 손이 멀면 어깨와 머리가 함께 따라간다
      for (let n = 0; n < 3; n++) hands.forEach((h, k) => { const d = [h.p[0]-eye[0]-(k ? .16 : -.16), h.p[1]-eye[1]+.2, h.p[2]-eye[2]-.06], l = Math.hypot(...d), over = l-.52; if (over > 0) eye = eye.map((v, i) => v+d[i]/l*over) })
      if (this.back) this.away(1-ease(Math.max(0, Math.min(1, (at-1.5)/1.2))), eye, look, hands)
    } else if (s === 'hush' || s === 'held' || s === 'after' || s === 'back') {
      const b = play.boat.p, f = Math.min(1, play.st/2.6), down = [b.x/G, b.y/G+.06, b.z/G]
      if (s === 'hush') { look = [Math.atan2(-b.x, -b.z), -.72-.25*ease(f)]; const go = ease(Math.max(0, Math.min(1, (play.st-2.5)/2.4))); eye = [eye[0]+go*.02, eye[1]-.62*go, eye[2]-.62*go]; hands[1] = {p: lerp(hands[1].p, down, go), c: .1, up: go} }
      else if (s === 'held') { const g = ease(Math.min(1, play.st/2.2)); eye = [.02*(1-g), 1-.0+.62*g, -.62+.62*g]; hands[1] = {p: lerp([.085, .08, -1.25], [.02, 1.5, -.36], g), c: .12, up: 1}; look = [0, -1.0+.78*g]; const k = Math.max(0, (play.look || 0)-.9); roll = .3*Math.sin(Math.min(k*1.7, Math.PI*2))*(k > 0 ? 1 : 0) }
      else { const g = ease(Math.min(1, play.st/5)); eye = [0, 1.62-.55*g, -.45*g]; hands[1] = {p: lerp([.02, 1.42, -.36], [.085, .1, -1.2], g), c: .12, up: 1}; look = [0, -.35-.7*g] }
    } else if (s === 'drain' || s === 'rest') look = [0, -.8]
    else if (s === 'face') { look = [0, .02]; roll = play.st > 3.2 && play.st < 6.5 ? .3*Math.sin((play.st-3.2)/3.3*Math.PI) : 0; hands[1] = {p: [.24, 1.2, -.34], c: .7, aim: [0, .05, -1]} }
    else { // 갑판: 고개를 들고, 떠올린 자리를 비춘다
      const T = play.T || 0, book = play.book, n = book?.strokes.find(o => o.T > T-.4), site = n && play.crowd.sites[n.site], g = play.local.head
      let aim = [.25*Math.sin(t*.5), -.03, -1]
      if (site && T > 6 && T < n.T) { const o = play.world.matrix.clone(), v = play.boat.p.clone().set(site.x, 7, site.z).applyMatrix4(o); aim = [v.x-H[0]-.2, v.y-1.15, v.z-H[2]+.3] }
      const l = Math.hypot(...aim); aim = aim.map(v => v/l)
      const a = Math.atan2(-aim[0], -aim[2]), rising = n && T > n.rise ? 1 : 0; look = [a*.55*(1-rising*.5), T < 4 ? .02 : .5+.14*Math.sin(t*.3)-(rising ? 0 : .22)]; if (T > (book?.reach ?? 99)) look = [0, .75]
      hands[1] = {p: [.22, 1.18, -.36], c: .75, aim}; hands[0] = {p: [-.42, .95, -.3], c: .8}
    }
    this.sm = this.sm && s === this.was ? [this.sm[0]+(look[0]-this.sm[0])*Math.min(1, dt*3.2), this.sm[1]+(look[1]-this.sm[1])*Math.min(1, dt*3.2)] : s === 'storm' || s === 'face' || !this.sm ? look : this.sm; this.was = s
    H.set(eye); H.set(euler(this.sm[0], this.sm[1], roll), 3)
    const ray = [null, null]
    hands.forEach((h, k) => {
      const side = k ? 1 : -1, v = h.aim ? h.aim : [h.p[0]-side*.12, h.p[1]-1.2, h.p[2]-.1], q = h.aim ? euler(Math.atan2(-h.aim[0], -h.aim[2]), Math.asin(h.aim[1]), -side*1.2) : h.up ? euler(-side*.5, -.1, side*Math.PI*h.up*.96) : euler(-side*.25, Math.max(-.7, Math.min(.5, (h.p[1]-1)*.9)), -side*.35)
      this.w = this.w || [q, q]; pose(this.rest[k], h.p, q, h.c, this.hands[k]); if (h.aim) ray[k] = h.aim
    })
    return {head: H, hands: this.hands, ray}
  }
}
