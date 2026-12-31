// 「서울 하루」 본편. 바닥에서 솟고, 해를 옮기고, 동네를 잇고, 그 도시 안에 서서 해를 쥔 내 손을 올려다보고, 하루를 가지고 돌아온다.
// 여기서 쓰는 자리는 모두 손님이 선 곳이 원점이고 앞이 -z인 방 미터다. 모형의 km와는 K로 오간다.
import {off} from './logic/phone.mjs'
import * as THREE from './three.module.js'
import {shared} from './view/glsl.mjs'
import {drape} from './view/route.mjs'
import {clock} from './view/label.mjs'
import {light, sunTimes, angleOf, timeOf, angleFrom, beadAt, ARC} from './logic/day.mjs'
import {KEYS} from './logic/plan.mjs'
import {Reach, strike} from './logic/gesture.mjs'
import {topSun} from './logic/sky.mjs'
export const K = .25, MODEL = [0, .002, -.825], FACE = 205*Math.PI/180
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = f => { f = clamp(f); return f*f*(3-2*f) }, lerp = (a, b, f) => a+(b-a)*f, len = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2])
export const toKm = p => [(p[0]-MODEL[0])/K, (p[1]-MODEL[1])/K, (p[2]-MODEL[2])/K], toRoom = p => [p[0]*K+MODEL[0], p[1]*K+MODEL[1], p[2]*K+MODEL[2]]
export class Play {
  constructor(o) { // {city, plan, art, sound, hooks}
    Object.assign(this, o); this.reach = new Reach(); this.near = this.city.head.marks.namsan; this.tower = toRoom([this.near[0], this.city.tall(this.near[0], this.near[2])*.97, this.near[2]]); this.begin()
  }
  toRoom(p) { return toRoom(p) }
  begin() {
    this.plan.renew?.(); const [y, m, d] = this.plan.date.split('-').map(Number); this.suns = sunTimes(y, m, d); this.plan.stops = []; this.art.route.clear(); this.lit = new Float32Array(9); this.litTo = new Float32Array(9); this.time = 9.6*60; this.angle = angleOf(this.time, this.suns); this.go = null; this.held = -1; this.hover = null; this.later = null; this.tapped = null; this.lock = null; this.spotAt = null; this.hold = 0; this.call = 0; this.veil = 0; this.idle = 0; this.cool = 0; this.last = null; this.grab = null; this.wave = 0; this.flow = 0; this.said = 0; this.place = 'room'; this.card = 0; this.touched = false; this.top = null; this.area = null; this.to('wait')
    for (const l of this.art.labels) { l.want = 0; l.left = 0; l.on = 0 }
  }
  to(state) { this.state = state; this.st = 0 }
  frame(dt, body) {
    this.st += dt; this.body = body; this.dt = dt; const sides = this.sides = this.reach.read(body); this.cool = Math.max(0, this.cool-dt); this[this.state](dt, sides)
    for (let i = 0; i < 9; i++) this.lit[i] += (this.litTo[i]-this.lit[i])*Math.min(1, dt*3)
    this.#light(dt)
  }
  // ---------- 바닥에서 솟는다 ----------
  wait() { this.sunAt = null; this.sunUp = 0; if (this.hooks.ready?.(this.st) ?? this.st > .25) { this.hooks.place?.(this.body); this.to('rise'); this.sound.at('seed', this.tower, 1) } }
  rise(dt) {
    const t = this.st, from = [this.tower[0], .03, this.tower[2]], to = beadAt(this.angle), f = ease((t-1.0)/3.3); this.sunUp = ease(t/.7); this.wave = Math.max(0, t-.75); this.flow = clamp((t-2.1)/2.6)
    this.sunAt = from.map((v, i) => lerp(v, to[i], f)); this.sunAt[1] += Math.sin(f*Math.PI)*.22
    if (this.said < 1 && t > .75) { this.said = 1; this.sound.at('rise', this.tower, 1); this.pulse(2, .5, 90) } if (this.said < 2 && t > 2.2) { this.said = 2; this.sound.at('water', toRoom([4, 0, -.3]), 1) }
    for (const at of [1.1, 1.35, 1.65, 2, 2.4]) if (t > at && t-dt <= at) this.pulse(2, .24, 26)
    if (t > 4.7) { this.sunAt = null; this.wave = 99; this.flow = 1; this.to('day') }
  }
  // ---------- 해를 쥐고, 동네를 짚는다 ----------
  day(dt, sides) {
    this.wave = 99; const bead = beadAt(this.angle); let busy = false, hover = null, tower = false
    sides.forEach((s, k) => {
      if (!s.on) { if (this.held === k) { this.held = -1; this.sound.at('drop', bead, .7) } return } // 쥔 손이 안 보이면 놓은 것이다
      const close = s.ray ? this.#aims(s, bead, this.body.touch ? .07 : .10) && !(this.plan.stops.length && off(s.from, s.dir, this.tower) < off(s.from, s.dir, bead)) : len(s.grip, bead) < .15 || (len(s.tip, bead) < .11 && s.pinch); if (close) this.nearSun = 1
      if (s.down && close && this.held < 0) { this.held = k; if (this.go) this.go.free = true; this.ref = this.angle-this.#handAngle(s); this.pulse(k, .7, 35); this.sound.at('grab', bead, 1) }
      if (this.held === k) { busy = true; if (!s.pinch) { this.held = -1; this.sound.at('drop', bead, .7); this.pulse(k, .3, 25) } else this.#drag(k, s, dt); return }
      if (!s.point || this.held >= 0) return
      const hit = strike(s.from, s.dir, toKm, this.city.tall); if (!hit || Math.hypot(hit[0]/this.city.head.radius[0], hit[2]/this.city.head.radius[1]) > .99) return; busy = true
      if (this.plan.stops.length && this.#onTower(s, hit)) { tower = true; this.towerSide = k; return }
      hover = {k, hit, s, down: s.down}
    })
    // 길이 이어지는 동안 톡 친 곳은 기억했다가 이어서 고른다. 방금 고른 자리를 무심코 한 번 더 친 것은 넘긴다
    if (this.body.touch) { if (hover?.down && (this.go || this.cool > 0)) { if (!this.tapped || Math.hypot(hover.hit[0]-this.tapped[0], hover.hit[2]-this.tapped[2]) > .7) this.later = hover } else if (this.later && !this.go && this.cool <= 0) { hover ??= {...this.later, down: true}; this.later = null } }
    this.nearSun = Math.max(0, (this.nearSun || 0)-dt*.8); this.idle = busy ? 0 : this.idle+dt; this.#hovering(hover, dt)
    // 남산을 오래 짚으면 그 안으로 들어간다
    const was = this.hold; this.hold = tower ? this.hold+dt/1.45 : Math.max(0, this.hold-dt*1.6); if (tower && Math.floor(was*7) !== Math.floor(this.hold*7)) { this.pulse(this.towerSide, .2+.6*this.hold, 22); this.sound.at('step', this.tower, .3+.7*this.hold, .8+.7*this.hold) }
    this.call = this.plan.stops.length > 2 ? Math.min(1, this.call+dt*.8) : 0
    if (this.hold >= 1) { this.pulse(2, 1, 160); this.sound.at('dive', this.tower, 1); this.go = null; this.held = -1; this.hover = null; this.area = null; this.to('dive'); return }
    this.#travel(dt)
    // 손이 쉬면 해가 스스로 조금씩 흐르고 동네가 하나씩 반짝여 부른다
    if (!this.go && this.held < 0) { if (this.idle > 5 && !this.plan.stops.length) this.#time(this.time+Math.sin(this.idle*.55)*dt*11) }
    for (let i = 0; i < 9; i++) this.litTo[i] = this.plan.stops.some((s, n) => s.area === KEYS[i] && !(this.go && n === this.plan.stops.length-1 && this.go.f < .8)) ? 1 : this.idle > 3.5 && this.plan.stops.length < 3 ? .5*Math.max(0, Math.sin(this.idle*1.5-i*.7))**8 : this.hover?.area === KEYS[i] ? .35 : 0
  }
  #aims(s, p, wide = .10) { const d = p.map((v, i) => v-s.from[i]), l = Math.hypot(...d); return (d[0]*s.dir[0]+d[1]*s.dir[1]+d[2]*s.dir[2])/l > Math.cos(wide+.02/l) }
  // 남산은 뾰족해서 조금 비켜도 받아 주되, 그 뒤의 동네를 짚은 것이면 동네다
  #onTower(s, hit) { const far = Math.hypot(hit[0]-this.near[0], hit[2]-this.near[2]); return far < .6 || this.#aims(s, this.tower, far < 1.5 ? .075 : .02) }
  #handAngle(s) { let p = s.grip; if (s.ray) { const t = (ARC.z-s.from[2])/(s.dir[2] || -1e-6); p = t > 0 ? s.from.map((v, i) => v+s.dir[i]*t) : s.from } return angleFrom(p[0], p[1]) }
  #time(t) { this.time = clamp(t, 450, 1380); this.angle = angleOf(this.time, this.suns) }
  #drag(k, s, dt) {
    this.ref *= Math.exp(-dt*3); const want = clamp(this.#handAngle(s)+this.ref, angleOf(450, this.suns), angleOf(1380, this.suns)), was = this.time; this.angle += (want-this.angle)*Math.min(1, dt*16); this.time = timeOf(this.angle, this.suns)
    if (Math.floor(was/30) !== Math.floor(this.time/30)) { this.pulse(k, .28, 14); this.sound.at('tick', beadAt(this.angle), .5, .8+this.time/1800) }
    const h = this.body.hands[k]; if (h) this.grab = {joints: Float32Array.from(h), side: k}
  }
  #hovering(h, dt) {
    if (!h) { this.hover = null; this.area = null; this.still = 0; return }
    const spot = {lon: (h.hit[0]+this.city.head.center[0])/88.2+this.city.head.origin[0], lat: (this.city.head.center[1]-h.hit[2])/110.98+this.city.head.origin[1]}, was = this.hover, moved = !this.spotAt || Math.hypot(h.hit[0]-this.spotAt[0], h.hit[2]-this.spotAt[2]) > .14
    if (moved || !was || Math.abs(this.time-was.asked) > 14) { this.spotAt = h.hit; const c = this.plan.look(spot, Math.max(this.time, this.go ? this.go.to : 0)); if (c?.id !== was?.id) this.still = 0; this.hover = c && {...c, asked: this.time, at: this.#stand(c.place)}; if (c && c.id !== was?.id) { this.pulse(h.k, .16, 12); this.sound.at('touch', toRoom(this.hover.at), .5) } }
    const near = Object.entries(this.city.head.areas).map(([k, a]) => [k, Math.hypot(a[0]-h.hit[0], a[1]-h.hit[2])/a[2]]).sort((a, b) => a[1]-b[1])[0]; this.area = near[1] < 1.35 ? {key: near[0], p: toRoom(h.hit), near: clamp(1.4-near[1])} : null
    this.point = h.hit; if (!this.hover) return
    this.still = (this.still || 0)+dt; if (this.lock && Math.hypot(h.hit[0]-this.lock[0], h.hit[2]-this.lock[2]) > 1.1) this.lock = null
    if (this.cool <= 0 && !this.go && ((h.down && (this.body.touch || this.still > .05)) || (this.still > 1.15 && !h.s.ray && !this.lock))) this.choose(this.hover, h.k)
  }
  #stand(p) { const [x, z] = this.city.km(p.lon, p.lat); return [x, this.city.tall(x, z), z] }
  choose(c, k = 1) {
    const from = this.plan.last, stop = this.plan.add({id: c.id, place: c.place, role: c.role, area: c.area, arrive: c.arrive, leave: c.leave, go: c.go, at: c.at || this.#stand(c.place)}); this.cool = 1; this.tapped = this.point; this.lock = stop.at; this.hover = null; this.still = 0
    const line = from ? this.plan.path(from.place, stop.place).map(([lon, lat]) => this.city.km(lon, lat)) : null, leg = line && this.art.route.leg(drape(line, this.city.tall)); stop.leg = leg; stop.pin = this.art.route.pin(stop.at[0], stop.at[1]+.05, stop.at[2]); this.go = {f: 0, from: this.time, to: c.arrive, stop, long: leg ? 1.5+Math.min(1.2, leg.long*.09) : .9}
    this.pulse(k, .6, 40); this.sound.at('pick', toRoom(stop.at), 1, 1+this.plan.stops.length*.12); return stop
  }
  // 길이 흐르는 동안 해도 그 시각으로 함께 간다
  #travel(dt) {
    for (const s of this.plan.stops) { const on = s === this.go?.stop && this.go.f < .8 ? 0 : 1; s.pin.on += (on-s.pin.on)*Math.min(1, dt*6); s.pin.mat.uniforms.uOn.value = s.pin.on*(.7+.3*Math.sin(this.st*2+s.arrive)) }
    if (!this.go) return
    const g = this.go; g.f = Math.min(1, g.f+dt/g.long); const e = ease(g.f); if (g.stop.leg) g.stop.leg.head = e; if (this.held < 0 && !g.free && g.to > g.from) this.#time(lerp(g.from, g.to, e))
    if (g.f >= 1) { this.go = null; this.pulse(2, .4, 50); this.sound.at('arrive', toRoom(g.stop.at), 1, 1+this.plan.stops.length*.12); const l = this.art.labels[(this.plan.stops.length-1)%this.art.labels.length]; l.write(this.name(g.stop.place), clock(g.stop.arrive)); l.at = toRoom([g.stop.at[0], g.stop.at[1]+.42, g.stop.at[2]]); l.want = 1; l.left = 4.5 }
  }
  name(p) { return this.english ? p.en || p.name : p.name }
  // ---------- 도시 안으로 ----------
  dive() { this.veil = ease(this.st/.8); if (this.st > 1.35) { this.place = 'top'; this.call = 0; this.hold = 0; this.#enter(); this.to('stand') } }
  #enter() {
    this.top = {u: .30, night: 0, city: 0, reveal: 0, T: 0, n: -1, lit: new Float32Array(9), hand: 0, beat: [-1, 0], tip: null, drag: null, auto: .30, shade: 0}
    this.hooks.move?.('top', this.body); this.art.top.setRoute(this.plan.stops.slice(1).map(s => s.leg?.points).filter(Boolean)); this.sound.at('wind', [0, 2, -3], 1)
  }
  stand(dt, sides) {
    const t = this.top, T = t.T += dt; this.veil = 1-ease((T-.2)/1.9); const legs = Math.max(1, this.plan.stops.length-1); t.reveal = clamp((T-2.4)/(1.25*legs))*legs
    t.hand = ease((T-3.4)/3.2)*(t.n < 0 ? 1 : 1-ease((t.n-.3)/2.6)); const k = sides[1].on && (sides[1].pinch || !sides[0].pinch) ? 1 : sides[0].on ? 0 : 1, s = sides[k]; t.side = s.on ? k : this.grab?.side ?? 1
    if (t.n < 0) {
      // 하늘의 손은 내 손이다. 집어서 내리면 해가 내려간다. 가만히 있으면 조금 전에 옮기던 대로 저녁이 온다
      if (T > 6 && s.on && s.pinch) { const y = s.ray ? s.dir[1]*.8 : s.grip[1]; if (!t.drag) { t.drag = {y, u: t.u, k}; this.pulse(k, .5, 40) } t.drag.u += dt*.06*ease((T-11)/4); const want = t.drag.u+(t.drag.y-y)*1.9; t.auto = t.u; t.u = lerp(t.u, clamp(Math.max(want, .1), .1, 1.06), Math.min(1, dt*5)) } else { t.drag = null; if (T > 7.6) t.u = Math.min(1.06, t.u+dt*.082*(.45+.55*ease((T-7.6)/2.4))) }
      if (Math.floor(t.u*22) !== Math.floor((t.was ?? t.u)*22)) { this.pulse(k, .14, 12); this.sound.at('tick', [.4, 2.2, -1.4], .22, 1.2-t.u*.6) } t.was = t.u; t.shade = t.hand*.75*ease((1-t.u)*4)
      if (t.u >= 1.035) { t.n = 0; this.sound.at('dusk', [0, 2, -4], 1) }
    } else {
      t.n += dt; const n = t.n; t.u = Math.min(2, t.u+dt*.15); t.shade = 0; this.plan.stops.forEach((s, i) => { const at = 1.6+i*1.05, a = KEYS.indexOf(s.area); if (n > at && n-dt <= at) { this.sound.at('arrive', [Math.sin(i*1.7)*2, 1.2, -3], .8, 1+i*.12); this.pulse(2, .3, 30) } if (n > at) t.lit[a] = Math.max(t.lit[a], ease((n-at)/1.4)) }); const all = 1.6+this.plan.stops.length*1.05; t.city = ease((n-all)/5.5); if (n > all && n-dt <= all) this.sound.at('bloom', [0, 1, -4], 1)
      // 마지막: 그 손끝이 내려온다
      const down = all+4.2; if (n > down) { const f = clamp((n-down)/6.2), e = f*f*(3-2*f); t.tip = {f: e, wait: Math.max(0, n-down-6.2)}; const at = this.tipAt = [0, lerp(2.4, 1.52, e)-(this.touched ? 0 : 0), lerp(-1.6, -.56, e)]; if (f > .86 && !this.touched) { const hit = sides.find(s => s.on && (s.ray ? this.#aims(s, at, .16) : len(s.tip, at) < .085)) || (t.tip.wait > 4.5 && sides[1]); if (hit) { this.touched = true; t.heart = 0; this.sound.at('heart', at, 1); this.pulse(2, 1, 120) } } }
      if (this.touched) { const h = t.heart += dt, beat = 1.25; for (const b of [beat, beat*2]) if (h > b && h-dt <= b) { this.sound.at('heart', this.tipAt, 1); this.pulse(2, .9, 110) } const p = Math.min(2, Math.floor(h/beat)), q = h-p*beat; t.beat = [q*5200*(1+q*.5), Math.exp(-q*.9)*1.1]; if (h > 4.6) { this.veil = ease((h-4.6)/.9); if (h > 5.9) this.#home() } }
    }
  }
  #home() { this.place = 'room'; this.hooks.move?.('room', this.body); this.top = null; this.#time(20.5*60); this.go = null; for (const s of this.plan.stops) { this.litTo[KEYS.indexOf(s.area)] = 1; if (s.leg) s.leg.head = 1; s.pin.on = 1 } this.lit.set(this.litTo); this.said = 9; this.to('home'); this.sound.at('home', this.tower, 1) }
  // ---------- 짠 하루를 가지고 ----------
  home(dt) {
    this.veil = 1-ease(this.st/1.6); this.call = 1-ease((this.st-3)/2); this.#travel(dt); if (this.st > 3.6 && this.said === 9) { this.said = 10; this.hooks.card?.(this.plan); this.sound.at('paper', [0, 1.1, -.6], 1) } this.card = ease((this.st-3.6)/2.2); if (this.st > 6) this.to('keep')
  }
  keep(dt, sides) {
    this.card = 1; this.call = 0; this.#travel(dt); if (this.art.paper === false) return; const at = [0, 1.18, -.60]; sides.forEach((s, k) => { if (s.on && s.down && (s.ray ? this.#aims(s, at, .25) : len(s.grip, at) < .32)) { this.pulse(k, .8, 60); this.hooks.take?.(this.plan) } })
  }
  pulse(k, v, ms) { for (const i of k === 2 ? [0, 1] : [k]) this.body?.pulse?.(i, v, ms) }
  // ---------- 빛과 물건을 지금에 맞춘다 ----------
  #light(dt) {
    const a = this.art, L = this.L = light(this.time, this.suns); a.room.visible = this.place === 'room'; a.top.group.visible = this.place === 'top'
    if (this.place === 'room') {
      shared.uSunDir.value.set(...L.dir); const dawn = this.state === 'rise' || this.state === 'wait' ? ease((this.st-1.2)/2.6) : 1; shared.uSun.value.set(...L.sun).multiplyScalar(this.state === 'wait' ? 0 : dawn); shared.uSky.value.set(...L.sky); shared.uGround.value.set(...L.ground); shared.uNight.value = L.night; shared.uExpose.value = L.expose; shared.uLit.value.set(this.lit); shared.uWave.value = this.wave; shared.uFlow.value = this.flow
      const heat = clamp(1.25-L.night*1.25), p = this.sunAt || beadAt(this.angle); a.sun.set(this.angle, heat, this.sunUp ?? 1, this.held >= 0 ? 1 : 0, dt, this.st); a.sun.u.uCall.value = clamp((this.idle-4)/2); a.sun.place(new THREE.Vector3(...p)); this.bead = p; a.sun.line.material.uniforms.uSee.value += ((this.sunAt ? 0 : clamp(.20+(this.nearSun || 0)*.6+(this.held >= 0 ? .5 : 0)+(this.go ? .35 : 0)))-a.sun.line.material.uniforms.uSee.value)*Math.min(1, dt*4)
      a.route.frame(dt, this.clock = (this.clock || 0)+dt, L.night); const lift = this.state === 'home' ? ease((this.st-3)/2.4) : this.state === 'keep' ? 1 : 0; a.route.group.position.y = 0
      const hv = this.hover; a.ring.visible = !!hv; if (hv) { a.ring.position.set(hv.at[0], hv.at[1]+.02, hv.at[2]); a.ring.material.uniforms.uF.value = clamp(this.still/1.15); a.ring.material.uniforms.uTime.value = this.clock }
      const q = a.ask; q.want = hv && !this.go ? 1 : 0; if (hv) { q.write(this.name(hv.place), clock(hv.arrive)); q.at = toRoom([hv.at[0], hv.at[1]+.42, hv.at[2]]) }
      a.beacon.material.uniforms.uOn.value = clamp(this.call*(.55+.45*Math.sin(this.clock*3.1))+this.hold*1.4); a.doll?.(this.body, this.call > 0 || this.hold > 0 || this.state === 'home' || this.state === 'keep' ? 1 : 0, dt)
      for (const l of a.labels) { l.left -= dt; if (l.left < 0 && this.state !== 'keep') l.want = 0 }
    } else { const t = this.top; if (t) { this.sky = a.top.frame(t.T, t.u, t.city, t.reveal, t.lit, a.px || 1); a.top.u.uBeat.value.set(...t.beat); a.top.u.uHandShade.value = t.shade } for (const l of a.labels) l.want = 0; a.ask.want = 0 }
  }
  get sunDir() { const d = topSun(this.top?.u ?? .3), c = Math.cos(FACE), s = Math.sin(FACE); return [d[0]*c+d[2]*s, d[1], -d[0]*s+d[2]*c] }
}
