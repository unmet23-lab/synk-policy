// 헤드셋이 아닌 화면에서는 손가락이나 마우스가 내 손이다. 마우스를 움직이면 손이 그 위에 떠서 따라온다. 누르면 치켜들고, 떼면 짚은 곳을 내려친다.
// 쥘 만한 것을 꾹 누르면 집어 들고, 떼면 짚은 쪽으로 던진다. 갑판에서는 짚은 곳을 등불이 비추고, 배를 받친 손도 따라 움직인다. 한동안 놓아두면 혼자 도는 몸(pilot.mjs)이 다시 잇는다
import {GROW} from './logic/numbers.mjs'
import {spin} from './logic/body.mjs'
import {pick} from './logic/grasp.mjs'
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = f => { const u = clamp(f, 0, 1); return u*u*(3-2*u) }, mix = (a, b, f) => a.map((v, i) => v+(b[i]-v)*f), gap = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]), unit = d => { const l = Math.hypot(...d) || 1; return d.map(v => v/l) }
// 천천히 떠나 빨라졌다가 부드럽게 멎는다. s: [값, 빠르기]. most: 가장 빠를 때
export const spring = (s, to, w, dt, most = 1e9) => { const x = s[0]-to, e = Math.exp(-w*dt), g = (s[1]+w*x)*dt, next = to+(x+g)*e, go = clamp(next-s[0], -most*dt, most*dt); s[1] = go === next-s[0] ? (s[1]-w*g)*e : go/dt; s[0] += go }
export const IDLE = 5 // 이만큼 손을 놓으면 혼자 도는 몸이 잇는다
const LEAN = {over: .55, strike: 1, sunk: 1, reach: 1, shut: 1, carry: .15, hurl: .5}, ARM = .6 // 그 동작에서 몸을 숙이고 다가가는 만큼. 어깨에서 손까지

export class Finger {
  constructor() { this.x = this.y = 0; this.tan = .73; this.wide = 1.6; this.down = this.own = this.moved = this.mouse = this.used = false; this.lost = false; this.off = [0, 0]; this.downs = this.seen = 0; this.idle = 99; this.side = 1; this.px = this.py = 0; this.thud = this.ring = 0; this.calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; this.clear() }
  // 컨트롤러가 떨릴 자리에서 화면이 짧게 울리고, 방금 손을 댄 휴대폰은 함께 떤다. 헤드셋에서는 화면을 흔들지 않는다
  feel = (k, force, ms) => { this.thud = Math.max(this.thud, force); if (this.downs && this.idle < 4) globalThis.navigator?.vibrate?.(Math.round(Math.min(160, ms)*force)) }
  shake(dt) { this.ring += dt; this.thud *= Math.exp(-dt*7.5); const a = this.calm ? 0 : this.thud**1.6, t = this.ring; return a < .003 ? null : [Math.sin(t*89)*a, Math.sin(t*107+1)*a, Math.sin(t*67+2)*a] }
  // 새 판에서는 하던 동작을 놓는다
  clear() { this.jobs = [null, null]; this.arms = [null, null]; this.now = this.next = this.over = this.site = this.pull = null; this.bend = [0, 0]; this.heed = [0, 0]; this.mine = 0 }
  listen(el) {
    const put = e => { const r = el.getBoundingClientRect(); this.x = (e.clientX-r.left)/r.width*2-1; this.y = 1-(e.clientY-r.top)/r.height*2; this.mouse = e.pointerType === 'mouse'; this.moved = true; this.idle = 0 }
    el.addEventListener('pointerdown', e => { if (!e.isPrimary || e.button) return; put(e); this.down = true; this.left ||= this.lost; this.lost = false; this.downs++; try { el.setPointerCapture(e.pointerId) } catch { /* 이미 떠난 손가락 */ } })
    el.addEventListener('pointermove', e => { if (e.isPrimary && (this.down || e.pointerType === 'mouse')) put(e) })
    // 놓은 자리(off)는 따로 적어 둔다. 휙 쓸어 놓으면 마지막 움직임과 놓는 것이 한 장 안에 함께 온다. 휴대폰이 손길을 거둬 가면(lost) 치지 않고 손을 내린다. 같은 장에 새 손길이 와도 거둬 간 것(left)은 먼저 마친다
    for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, e => { if (!e.isPrimary || !this.down) return; if (n === 'pointerup') put(e); else this.lost = true; this.down = false; this.off = [this.x, this.y] })
  }
  beat(dt) { this.idle = this.down ? 0 : this.idle+dt }
  // 화면의 한 점으로 뻗는 곧은 줄과, 그 줄에서 눈앞 far만큼 떨어진 자리
  ray(head, x = this.x, y = this.y) { return spin([head[3], head[4], head[5], head[6]], unit([x*this.tan*this.wide, y*this.tan, -1])) }
  #ahead(head, far, x, y) { const d = this.ray(head, x, y); return [head[0]+d[0]*far, head[1]+d[1]*far, head[2]+d[2]*far] }
  // 화면 위쪽 귀퉁이. 짚은 곳을 가리지 않으면서 치켜든 손이 걸쳐 보인다
  #high(head, out, y, far) { return this.#ahead(head, far, out*Math.min(.62, .42/(this.tan*this.wide)), y) }
  // 짚은 줄이 처음 닿는 것: 건물이나 물건, 없으면 땅이나 물
  cast(ruin, head, x = this.x, y = this.y) {
    const d = this.ray(head, x, y); let p, hit = false
    for (let s = .3; s < 3.6 && !hit; s += .03) { p = [head[0]+d[0]*s, head[1]+d[1]*s, head[2]+d[2]*s]; if (p[1] < .03) break; if (p[1] < 1.4) ruin.near(p[0]*GROW, p[1]*GROW, p[2]*GROW, 1.8, () => { hit = true }) }
    return [clamp(p[0], -1.95, 1.95), clamp(p[1], .03, 1.3), clamp(p[2], -2.45, .8)]
  }
  // 그 둘레에서 손에 쥘 만한 것과, 그것에서 손이 갈 자리. 작은 것은 한가운데를, 긴 것은 짚은 데를 쥔다. 무너지거나 떠내려가는 것은 좇지 않는다
  thing(ruin, p) { const got = pick(ruin, p.map(v => v*GROW), 6.5), b = got && ruin.bodies.get(ruin.owner[got[0]]); if (!got || (b && !b.still)) return null; const i = got[0], c = this.#lies(ruin, i); return {i, off: got.length < 2 && gap(c, p) < .2 ? [0, 0, 0] : p.map((v, a) => v-c[a])} }
  #lies(ruin, i) { return [0, 1, 2].map(a => ruin.pose[i*8+a]/GROW) }
  #spot(ruin, {i, off}) { const c = this.#lies(ruin, i); return [c[0]+off[0], Math.max(.04, c[1]+off[1])+.045, c[2]+off[2]] }
  #press(ruin, P) {
    this.side = P[0] < -.2 ? 0 : P[0] > .2 ? 1 : this.side; const k = this.jobs[this.side] ? 1-this.side : this.side; if (this.jobs[k]) return null
    this.side = k; return this.jobs[k] = {phase: 'over', t: 0, off: 0, P, spot: this.thing(ruin, P)}
  }
  // 1막. hands는 이 장에서 쉬는 손의 자리, put은 앞 장에 있던 자리, idle은 혼자 도는 몸이 손을 쉬는 때다. 손님이 손을 놓고 있으면 null
  // 혼자 치던 것을 마칠 때까지 기다리는 마우스는 방금 움직인 것으로 둔다
  rage(play, head, hands, put, dt, idle) {
    const {ruin} = play, fresh = this.idle < .6, {lost} = this, ended = lost || this.left, tap = this.downs !== this.seen && fresh && !lost; this.seen = this.downs; this.lost = this.left = false; if (!this.own && !idle && fresh && this.moved && this.mouse) this.idle = 0; if (tap || (fresh && this.moved && this.mouse && idle)) this.own = true
    if (!this.own || (this.idle > IDLE && !this.jobs.some(j => j))) { this.own = false; this.arms = [null, null]; this.site = this.over = this.next = null; this.bend = [0, 0]; this.heed = [0, 0]; play.move.forEach(m => { m.calm = false }); return null }
    this.site ??= this.cast(ruin, head, 0, 0).map(v => [v, 0]) // 지금 보고 있는 데서 옮겨 간다
    if (ended) { this.next = null; const {now} = this; if (now && play.grip[this.jobs.indexOf(now)]) Object.assign(now, {phase: 'carry', drop: 0}); else if (['over', 'reach', 'shut'].includes(now?.phase)) { this.jobs = this.jobs.map(j => j === now ? null : j); this.now = null; this.bend[1] = 0 } } // 숙이던 몸도 거기서 멈추고, 든 것은 가만히 놓는다
    if (tap) { const P = this.cast(ruin, head); this.used = true; this.next = null; this.now = this.#press(ruin, P); if (!this.now) this.next = P } // 두 손이 다 바쁘면 먼저 비는 손이 한다
    else if (this.next && !this.jobs.every(j => j)) { this.now = this.#press(ruin, this.next); this.next = null }
    if (tap) { this.px = this.x; this.py = this.y } else if (this.now && (this.down || this.moved)) { const [x, y] = this.down ? [this.x, this.y] : this.off; if (this.now.drag ||= Math.hypot((x-this.px)*this.wide, y-this.py) > .05) this.now.P = this.cast(ruin, head, x, y) } // 짚은 채로 떨리는 것은 끌기로 치지 않는다
    else if (!this.down && this.mouse && this.idle < 2.4) { this.over = this.cast(ruin, head); this.side = this.over[0] < -.25 ? 0 : this.over[0] > .25 ? 1 : this.side }
    this.moved = false; if (!this.down) this.now = null; const busy = this.jobs.filter(j => j), lead = this.now || busy[0], float = !lead && this.over && this.idle < 2.4
    // 몸은 짚은 곳으로 숙이고, 팔이 닿지 않는 만큼 다가간다. 손을 떼는 순간부터 마저 들어간다
    const P = lead?.P || (float ? this.over : this.site.map(s => s[0])); this.site.forEach((s, i) => spring(s, P[i], lead ? 8 : 5, dt)); const site = this.site.map(s => s[0]), want = Math.max(0, ...busy.map(j => j.phase === 'over' && j !== this.now ? 1 : LEAN[j.phase]))
    spring(this.bend, want, want > this.bend[0] ? 14 : 3.6, dt); spring(this.heed, this.idle < 2.4 || busy.length ? 1 : 0, 4.5, dt); const w = this.bend[0], lean = [site[0]*.6*w, -Math.max(.06, 1.62-site[1]-.84)*w, site[2]*.45*w], arm0 = this.side ? .16 : -.16
    for (let n = 0; n < 3 && w > .02; n++) { const d = [site[0]-lean[0]-arm0, site[1]-lean[1]-1.42, site[2]-lean[2]-.06], l = Math.hypot(...d), more = Math.max(0, l-.52)/l*w; d.forEach((v, i) => { lean[i] += v*more*(i === 1 ? .6 : 1) }) }
    const wing = spin([head[3], head[4], head[5], head[6]], [.16, 0, 0])
    hands.forEach((h, k) => {
      const arm = this.arms[k] ??= (put?.[k] || h.p).map(v => [v, 0]), j = this.jobs[k], here = arm.map(s => s[0]), out = k ? 1 : -1, sh = [head[0]+out*wing[0], head[1]-.2, head[2]+out*wing[2]+.06], reach = (p, most) => { const l = gap(p, sh); return l < most ? p : mix(sh, p, most/l) } // 팔은 늘어나지 않는다
      let to = h.p.map((v, i) => v+lean[i]*(i === 1 ? .8 : 1)), stiff = 6.5, c = .25, sink = .95; play.move[k].want = -1 // 손이 빠르게 내려오다 멎으면 물을 친 것이 되므로, 치지 않을 때는 천천히 내린다
      if (!['strike', 'sunk', 'carry', 'hurl'].includes(j?.phase)) play.move[k].rest = .1 // 떠서 따라오거나 집으러 가거나 쉬는 손은 스쳐도 부수지 않는다
      play.move[k].calm = j ? j.drop >= 0 : !(float && this.side === k) // 몸을 따라갈 뿐이거나 든 것을 가만히 내려놓는 손은 아무것도 치지 않는다
      if (!j && float && this.side === k) { let s = .3; const far = gap(head, this.over)-.3; while (s < far && gap(this.#ahead(head, s), sh) < ARM) s += .03; to = this.#ahead(head, s); stiff = 12; c = .18 } // 눈과 짚은 곳을 잇는 줄 위에 있어, 손이 마우스에 겹쳐 보인다
      if (j) {
        j.t += dt; const mine = j === this.now, grab = (mine && j.spot && j.phase === 'over') || j.phase === 'reach' || j.phase === 'shut'; if (grab) play.move[k].want = j.spot.i // 곁의 것이 아니라 겨눈 그것을 쥔다
        const wall = j.P[1] > .12, go = (phase, more) => { Object.assign(j, {phase, t: 0}, more) }; to = null; stiff = 15; c = wall ? .45 : .05; if (!mine) j.off += dt
        const dash = (long, most) => { const u = Math.min(1, j.t/long), p = reach(mix(j.from, j.end, u*u), most); arm.forEach((s, i) => { s[0] = p[i]; s[1] = 0 }); return u >= 1 && (gap(p, j.end) < .05 || j.t > long+.3) }
        if (j.phase === 'over') { // 오래 누를수록 높이 치켜든다. 쥘 만한 것을 짚었으면 그 위에서 기다린다
          const up = j.spot ? 0 : ease((j.t-.1)/.45); to = mix([j.P[0]+out*.13, j.P[1]+.36, j.P[2]+.12], this.#high(head, out, .8, .44), up); sink = 1.05; if (wall && j.t > .5) c = 1
          if (mine && j.spot && j.t > .26) go('reach'); else if (!mine && j.t > .15 && (gap(here, to) < .15 || j.off > .28) && (gap(sh, j.P) < ARM+.45 || j.off > .8)) { play.move[k].rest = 0; go('strike', {from: here, end: [j.P[0], wall ? Math.max(.1, j.P[1]-.2) : .02, j.P[2]+.03], c}) }
        } else if (j.phase === 'strike') { c = j.c; if (dash(clamp(gap(j.from, j.end)/2.8, .14, .42), ARM+.14)) go('sunk') }
        else if (j.phase === 'sunk') { to = [j.end[0], j.end[1]+.03, j.end[2]]; stiff = 12; c = .3; if (j.t > .1) this.jobs[k] = null }
        else if (j.phase === 'reach') { to = this.#spot(ruin, j.spot); sink = 1.05; c = .12; if (!mine || j.t > 1.2) go('over', {spot: null}); else if (gap(here, to) < .035) go('shut') } // 쥐러 가는 길에 떼면 내려친다
        else if (j.phase === 'shut') { to = this.#spot(ruin, j.spot); c = 1; if (play.grip[k]) go('carry'); else if (j.t > .22) go('over', {spot: null}) }
        else if (j.phase === 'carry') { // 던질 곳이 보이게 귀퉁이로 들어 올렸다가, 떼면 짚은 쪽으로 던진다
          to = this.#high(head, out, .6, .5); to[1] = Math.max(.9, to[1]); stiff = 7; c = 1
          if (!play.grip[k]) { this.jobs[k] = null; c = .1 } else if (j.drop >= 0) { to = j.still ??= here; if ((j.drop += dt) > .35) { c = .1; play.move[k].top.set(0, 0, 0) } } else if (!mine && j.t > .3) { const way = unit([j.P[0]-here[0], j.P[1]-here[1]+.42, j.P[2]-here[2]]); go('hurl', {from: here, end: here.map((v, i) => v+way[i]*.55)}) }
        } else { c = j.t < .17 ? 1 : .1; if (!j.done) j.done = dash(.19, 1); else to = j.end.map((v, i) => v-(i === 1 ? .12 : 0)); if (j.t > .42) this.jobs[k] = null }
      }
      if (to) { to = reach(to, ARM+.1); arm.forEach((s, i) => spring(s, to[i], stiff, dt, i === 1 && to[1] < s[0] ? sink : 5)) }
      const p = reach(arm.map(s => s[0]), ARM+.24); arm.forEach((s, i) => { s[0] = p[i] }); hands[k] = {p, c} // 몸이 물러나면 손도 딸려 온다
    })
    // heed: 짚은 곳을 보는 만큼. 화면의 위 끝은 눈높이쯤에서 멎는다. 길쭉한 휴대폰에서 더 올려다보면 절반이 빈 벽이다
    return {look: [clamp(Math.atan2(-site[0], -site[2]+.25), -1.3, 1.3)*.62, Math.min(-.36+Math.atan2(site[1]-1.45, Math.hypot(site[0], site[2])+.25)*.5, .05-Math.atan(this.tan))], heed: this.heed[0], lean}
  }
  // 들여다보고 올려다보는 장면. 짚은 쪽으로 고개가 돌고 기운다: [좌우, 위아래, 기울기]. 손을 놓고 있으면 null
  tip() { this.seen = this.downs; return this.idle > 2.4 || !(this.down || this.mouse) ? null : [-this.x*.16, this.y*.09, -this.x*.34] }
  // 2막. 짚은 곳을 비추는 등불의 방향. 손을 놓고 있으면 null
  beam(head, hand) { this.seen = this.downs; if (this.idle > 2.4 || !(this.down || this.mouse)) return null; const d = this.ray(head); return unit([0, 1, 2].map(i => head[i]+d[i]*40-hand[i])) }
  // 배를 받친 손. 누르고 끌면 그 높이로 들고 내린다
  hold(p, dt) {
    this.seen = this.downs; this.mine += ((this.down ? 1 : 0)-this.mine)*(1-Math.exp(-dt*4)); if (this.mine < .002) { this.pull = null; return p }
    this.pull ??= p.map(v => [v, 0]); if (this.down) [this.x*.2, 1.2+this.y*.34, p[2]].forEach((v, i) => spring(this.pull[i], v, 7, dt)); return mix(p, this.pull.map(s => s[0]), this.mine)
  }
}
