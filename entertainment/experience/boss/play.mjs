// 세 토막을 끊지 않고 잇는 연출. 1막에서 받아 적은 내 몸짓이 2막의 상대가 된다.
import * as THREE from './three.module.js'
import {GROW, BOAT, RAGE, TICK} from './logic/numbers.mjs'
import {Ruin} from './logic/ruin.mjs'
import {Water} from './logic/water.mjs'
import {Track, blend, HAND, ROW} from './logic/track.mjs'
import {plan, beat, Giant} from './logic/loop.mjs'
import {Crowd} from './logic/crowd.mjs'
import {ground, siteAt, SITES} from './logic/port.mjs'
import {rig, spin, mul} from './logic/body.mjs'
import {bones, pose} from './logic/fingers.mjs'
import {shared, LIGHTS} from './view/glsl.mjs'
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), up = V(0, 1, 0), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep
const DECK = 1.55, palm = h => [(h[70]+h[77])/2, (h[71]+h[78])/2, (h[72]+h[79])/2]
const facing = (from, to) => new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(-(to.x-from.x), -(to.z-from.z)))

export class Play {
  constructor({world, art, sound, hooks = {}}) {
    Object.assign(this, {world, art, sound, hooks})
    this.ruin = art.ruin; this.water = new Water(ground); this.sea = art.sea(this.water); this.harbor = art.harbor(this.ruin)
    this.track = new Track(); this.blows = []; this.spots = []; this.state = 'wait'; this.st = 0; this.clock = 0; this.veil = 1; this.dim = 0
    this.crowd = new Crowd(); this.folk = art.crowd(this.crowd)
    this.local = {head: new Float32Array(7), hands: [new Float32Array(HAND-1), new Float32Array(HAND-1)], on: [false, false]}
    this.move = [0, 1].map(() => ({p: null, v: V(), fall: 0, rest: 0, wait: 0}))
    this.frameNo = 0; this.row = new Float32Array(ROW); this.room = new THREE.Matrix4(); this.deck = new THREE.Matrix4(); this.toHarbor = new THREE.Matrix4()
    this.boat = {p: V(BOAT.x, DECK, BOAT.z), q: new THREE.Quaternion(), v: V(), hand: -1}; this.aim = V(0, 0, 1)
    const add = (...m) => world.add(...m)
    add(this.harbor.under, this.harbor.top, this.sea.mesh, art.puffs.mesh, art.rain.mesh, art.beam.mesh, art.glare.mesh, art.rotor.mesh, this.folk.figure, this.folk.glow, art.boat.mesh, art.heli.mesh, art.sky.mesh, art.room.mesh, art.halo.mesh, art.giant.mesh, art.tiny.mesh, art.sleeves.mesh)
    add(...art.giantHands.map(h => h.mesh), ...art.tinyHands.map(h => h.mesh), ...art.myHands.map(h => h.mesh), ...art.deckHands.map(h => h.mesh))
    this.heli = {a: 0, down: 0, p: V(30, 40, -30), v: V(), gone: false}
    this.bones = ['left', 'right'].map(s => bones(art.hand[s+'.bind'])); this.wreck = []
    this.#show('floor')
  }
  #go(state) { this.state = state; this.st = 0; this.hooks.state?.(state) }
  // 어느 막에서 무엇이 보이는가
  #show(act) {
    const a = this.art, on = act === 'deck', up2 = act === 'face'
    a.giant.mesh.visible = a.giantHands[0].mesh.visible = a.giantHands[1].mesh.visible = a.sky.mesh.visible = a.halo.mesh.visible = on || up2
    a.tiny.mesh.visible = a.boat.mesh.visible = true; if (on || up2) a.tiny.mesh.visible = a.tinyHands[0].mesh.visible = a.tinyHands[1].mesh.visible = false; this.act = act
    a.heli.mesh.visible = false // 헬리콥터는 1막에서 날 때만 켠다
    shared.uFog.value = on ? .0042 : up2 ? .0052 : 0
    this.sea.uniforms.uCalm.value.set(BOAT.x, BOAT.z, 9, on ? 34 : 0); if (!on) this.sea.uniforms.uCalm.value.w = 0
    this.sea.uniforms.uDetail.value = on ? 1 : 0; this.sea.uniforms.uEdge.value = on || up2 ? 1 : 12
    this.sea.uniforms.uRipple.value = on ? 2.6 : .35
    const r = a.rain.uniforms
    if (on || up2) { r.uBox.value.set(18, 12, 18); r.uDrop.value.set(.007, .5, 10) } else { r.uBox.value.set(200, 40, 220); r.uDrop.value.set(.16, 3.2, 30); r.uMid.value.set(0, 20, -30) }
    a.beam.uniforms.uHaze.value = on || up2 ? 1 : 2.2
    a.room.mesh.visible = !(on || up2)
  }
  begin(head) { // 손님이 선 자리와 보는 쪽을 항구의 가운데로 삼는다
    const f = V(0, 0, -1).applyQuaternion(new THREE.Quaternion(head[3], head[4], head[5], head[6])), gaze = Math.atan2(-f.x, -f.z), {x, z, yaw} = this.hooks.place?.(head[0], head[2], gaze) || {x: head[0], z: head[2], yaw: gaze}
    this.origin = V(x, 0, z); this.yaw = yaw; this.tall = clamp(head[1]/1.62, .6, 1.2)
    this.room.compose(this.origin, new THREE.Quaternion().setFromAxisAngle(up, yaw), V(1/GROW, 1/GROW, 1/GROW))
    this.fresh(); this.#show('floor'); this.#go('rise')
  }
  fresh() {
    this.#port(); this.track.clear(); this.blows = []; this.stirs = []; this.t = 0; this.down = this.look = this.heave = this.veil = 0; this.woke = this.reached = false; this.waves = []; this.turnMe = undefined
    this.move.forEach(m => { m.fall = m.rest = m.wait = 0 }); Object.assign(this.heli, {a: 0, down: 0, gone: false}); this.heli.p.set(30, 40, -30); this.heli.v.set(0, 0, 0)
    this.boat.p.set(BOAT.x, DECK, BOAT.z); this.boat.q.copy(facing(this.boat.p, V())); this.boat.v.set(0, 0, 0); this.boat.hand = -1; this.boat.sink = this.boat.lost = this.boat.hold = 0; this.wreck = []; this.marks = {}
    shared.uPower.value = 1; this.art.rain.uniforms.uAmount.value = 0; this.folk.list.forEach(p => { p.step = 0 })
  }
  // 아무도 손대지 않은 항구
  #port() { this.ruin.reset(); this.water.calm(); this.crowd.reset(); this.art.puffs.clear(); this.spots = []; this.blown = new Set(); this.later = []; this.alarm = 0; this.tick = 0; this.left = 0 }
  // 방 좌표의 몸을 항구를 바로 본 방 미터로 옮긴다. 59를 곱하면 항구 미터다
  #sense(body, dt) {
    const L = this.local, c = Math.cos(-this.yaw), s = Math.sin(-this.yaw), h = this.origin, qy = [0, Math.sin(-this.yaw/2), 0, Math.cos(-this.yaw/2)]
    const put = (src, i, dst, j) => {
      const x = src[i]-h.x, z = src[i+2]-h.z; dst[j] = x*c+z*s; dst[j+1] = src[i+1]; dst[j+2] = -x*s+z*c
      const [ax, ay, az, aw] = [src[i+3], src[i+4], src[i+5], src[i+6]], [, by, , bw] = qy
      dst[j+3] = bw*ax+by*az; dst[j+4] = bw*ay+by*aw; dst[j+5] = bw*az-by*ax; dst[j+6] = bw*aw-by*ay
    }
    put(body.head, 0, L.head, 0)
    for (let k = 0; k < 2; k++) {
      const src = body.hands[k], m = this.move[k]; L.on[k] = !!src
      if (!src) { m.p = null; m.stale = false; m.fall = 0; m.v.multiplyScalar(.8); continue }
      m.stale = !!body.stale?.[k]; if (m.stale) continue // 잠깐 안 보이는 손은 멈춘 것이 아니라 모르는 것이다. 빠르기도 그대로 둔다
      for (let j = 0; j < 25; j++) put(src, j*7, L.hands[k], j*7)
      const p = V(...palm(L.hands[k])); const gap = body.gap?.[k] || dt; if (m.p && dt > 0) m.v.lerp(p.clone().sub(m.p).divideScalar(gap), Math.min(1, gap*26)); m.p = p
    }
  }
  spot(x, y, z, reach, color, power, life, fire = false) { this.spots.push({x, y, z, reach, color, power, life, age: 0, fire}); if (this.spots.length > 12) this.spots.shift() }
  xr(x, y, z) { return V(x, y, z).applyMatrix4(this.world.matrix) }
  say(name, x, y, z, gain = 1, rate = 1) { this.sound.at(name, this.xr(x, y, z), gain, rate, this.act) }
  // 타격 하나를 항구에 준다. 1막의 손도, 2막의 거인도 이 길 하나로 때린다
  hit(b, live) {
    let got = 0
    if (b.kind === 'slam') {
      const wet = ground(b.x, b.z) < 0
      if (wet) { this.water.slam(b.x, b.z, b.r, b.power); this.art.puffs.burst(0, b.x, 1, b.z, 8+b.power*1.5, live ? 34 : 90, 1.6); this.say('wave', b.x, 2, b.z, .6+b.power*.05) }
      got = this.ruin.blow({x: b.x, y: 6, z: b.z, vy: -6, r: b.r*.9, power: wet ? .3 : .5+b.power*.04})
      if (!wet) this.art.puffs.burst(1, b.x, 3, b.z, 6, 10, 2)
      this.say('fist', b.x, 2, b.z, .5+b.power*.05)
    } else got = this.ruin.blow(b)
    return got
  }
  #touch(k, body) {
    const m = this.move[k]; if (!m.p || m.stale) return
    const v = m.v, speed = v.length(), H = this.local.hands[k], dt = this.dt, t = this.t
    m.rest -= dt
    // 물건에 닿기: 손바닥과 손가락 끝
    if (m.rest <= 0 && speed > .06) {
      let done = 0
      for (const [j, r] of [[-1, 5.2], [13, 3.4], [8, 3], [3, 3]]) {
        const p = j < 0 ? m.p : V(H[j*7], H[j*7+1], H[j*7+2]); if (p.y > 1.35) continue
        let near = false; this.ruin.near(p.x*GROW, p.y*GROW, p.z*GROW, r, () => { near = true })
        if (!near) for (const b of this.ruin.bodies.values()) if (!b.still && Math.hypot(b.p[0]-p.x*GROW, b.p[1]-p.y*GROW, b.p[2]-p.z*GROW) < b.size*.6+r) { near = true; break }
        if (!near) continue
        const s = Math.min(3, speed), b = {kind: 'hit', x: p.x*GROW, y: p.y*GROW, z: p.z*GROW, vx: clamp(v.x*24, -46, 46), vy: clamp(v.y*18, -36, 30), vz: clamp(v.z*24, -46, 46), r: r+1.5+s*2.6, power: .42+s*.62}
        const cut = this.hit(b, true)
        if (!cut) this.#note(this.stirs, {...b, t}); else { this.#note(this.blows, {...b, t, hand: k, weight: cut*.6+s*2}); done += cut; body.pulse?.(k, Math.min(1, .25+cut*.05+s*.2), 40+s*30); this.say('crunch', b.x, b.y, b.z, Math.min(1, .25+cut*.05), .8+Math.random()*.4) }
      }
      if (done) m.rest = .085
    }
    // 물을 내려치기: 빠르게 내려오던 손이 멈추거나 물에 닿는 순간
    if (v.y < -1.15) m.fall = Math.max(m.fall, -v.y)
    else if (m.fall && (v.y > -m.fall*.45 || m.p.y < .12)) {
      const force = m.fall*clamp(1.35-m.p.y*.75, .25, 1), b = {kind: 'slam', x: m.p.x*GROW, y: 0, z: m.p.z*GROW, r: 11+force*3.2, power: 2.5+force*3.2}
      m.fall = 0
      if (Math.abs(b.x) < 120 && Math.abs(b.z) < 155) { const cut = this.hit(b, true); this.#note(this.blows, {...b, t, hand: k, weight: 7+force*5+cut*.5}); body.pulse?.(k, Math.min(1, .5+force*.2), 140) }
    }
    if (m.p.y < .1) { const s = {x: m.p.x*GROW, z: m.p.z*GROW, vx: v.x*24, vz: v.z*24}; this.water.drag(s.x, s.z, 8, s.vx, s.vz); this.#note(this.stirs, {...s, t}) }
  }
  #note(list, o) { list.push({...o, tick: this.tick, n: this.noted = (this.noted || 0)+1}) }
  // 부서짐과 물을 일정한 칸으로 센다. 1막에서 몇째 칸에 쳤는지 적어 두었다가 2막에서 같은 칸 간격으로 되돌리므로, 내가 부순 만큼 그대로 부서진다
  #turn(dt) {
    const {book, marks} = this, at = t => marks.tick0+t*RAGE.clock/TICK, now = this.state === 'storm' ? beat(book, this.T) : null
    if (now) while (this.part < now.i) { // 앞 토막을 마저 세고 다음 토막의 첫 칸으로 간다
      const was = this.part < 0 ? null : beat(book, book.parts[this.part].T).end, p = book.parts[++this.part]; if (was !== null) this.#until(Math.floor(at(was)))
      const n = Math.floor(at(p.a)); if (!p.free && n > this.tick) { this.tick = n; while (book.feed[this.fed]?.stir?.tick < n) this.fed++ }
    }
    if (now && now.t !== null) { const n = at(now.t); this.#until(Math.floor(n)); this.left = clamp(n-this.tick, 0, 1)*TICK; return }
    this.left = Math.min(.2, this.left+dt*(this.act === 'floor' ? RAGE.clock : this.state === 'lifted' ? 6 : 1))
    const n = Math.floor(this.left/TICK); this.left -= n*TICK; this.#until(this.tick+n)
  }
  #until(n) {
    const feed = this.state === 'storm' || this.state === 'lifted' ? this.book.feed : []
    for (;;) {
      for (let e; (e = feed[this.fed]) && ((e.blow || e.stir).tick ?? this.tick) <= this.tick;) { this.fed++; if (e.blow) { this.cue++; this.#strike(e) } else if (e.stir.kind) this.hit(e.stir); else this.water.drag(e.stir.x, e.stir.z, 8, e.stir.vx, e.stir.vz) }
      if (this.tick >= n) return
      this.tick++; this.ruin.step(TICK)
      this.later = this.later.filter(l => { if (--l.wait > 0) return true; this.hit(l.b); return false })
      if (this.tick%2 === 0) { this.water.step(TICK*2); this.#flood() }
      this.#events(this.act !== 'floor')
    }
  }
  #flood() { // 부두를 넘은 물이 약한 것부터 쓸어 간다
    const {pack} = this.ruin
    for (let i = (this.tick >> 1)%9; i < this.ruin.n; i += 9) if (this.ruin.held[i] && this.ruin.owner[i] < 0) {
      const x = pack.center[i*3], z = pack.center[i*3+2], f = this.water.push(x, z)
      if (f > 3.2) { const k = this.water.cell(x, z); this.hit({x, y: pack.center[i*3+1], z, vx: clamp(this.water.vx[k]*1.6, -14, 14), vy: 1.5, vz: clamp(this.water.vz[k]*1.6, -14, 14), r: 7, power: Math.min(.95, .16+f*.055)}) }
    }
  }
  #events(big) {
    for (const e of this.ruin.take()) {
      if (e.kind === 'splash') { const s = clamp(e.size*.6, 3, 11); this.water.slam(e.x, e.z, s, clamp(e.speed*.12*e.force*3, .4, 5)); this.art.puffs.burst(0, e.x, 0, e.z, 5+e.speed*.35, big ? 26 : 12, s*.25); this.say('splash', e.x, 0, e.z, .3+e.force*.7) }
      else {
        this.art.puffs.burst(1, e.x, e.y, e.z, 4+e.force*7, Math.round((big ? 10 : 5)*(.5+e.force)), 1.2+e.force); if (e.force > .2) this.art.puffs.burst(2, e.x, e.y, e.z, 9, Math.round(6*e.force)+2)
        this.say(e.kind === 'crash' ? 'crash' : 'crunch', e.x, e.y, e.z, .25+e.force*.75, .75+Math.random()*.4)
      }
      if (e.kind === 'crack') this.#tank(e)
    }
  }
  #tank(e) { // 기름 탱크는 한 번만 터지고 오래 탄다
    for (const [i, t] of this.art.tanks.entries()) if (!this.blown.has(i) && Math.hypot(e.x-t.x, e.z-t.z) < 11 && e.y < 22) {
      this.blown.add(i); this.spot(t.x, 14, t.z, 150, [1, .55, .22], 9, 1.4); this.spot(t.x, 7, t.z, 75, [1, .45, .14], 2.6, 60, true)
      this.art.puffs.burst(2, t.x, 8, t.z, 26, 60, 2); this.art.puffs.burst(1, t.x, 12, t.z, 14, 26, 2.4); this.say('boom', t.x, 8, t.z, 1); this.shake?.(.8)
      const again = {x: t.x, y: 8, z: t.z, vy: 16, r: 17, power: 1.3}; this.later.push({wait: 4, b: again})
    }
  }
  #glow(dt) {
    const keep = []
    for (const s of this.spots) { s.age += dt; if (s.age < s.life) keep.push(s) }
    this.spots = keep
    const now = keep.map(s => ({s, p: s.power*(s.fire ? (.75+.35*Math.sin(s.age*13+s.x)*Math.sin(s.age*7.3))*Math.min(1, (s.life-s.age)/8) : Math.exp(-s.age*3.4))}))
    if (this.act !== 'face') SITES.forEach((s, i) => { if (this.crowd.sites[i].lost < s.people && this.alarm) now.push({s: {x: s.x, y: 9, z: s.z, reach: 46, color: [1, .12, .06]}, p: .55*this.alarm*Math.max(0, Math.sin(this.clock*2.2+i*1.7))**3*shared.uPower.value}) })
    now.sort((a, b) => b.p-a.p)
    for (let i = 0; i < LIGHTS; i++) { const n = now[i]; if (n) { shared.uSpot.value[i].set(n.s.x, n.s.y, n.s.z, n.s.reach); shared.uGlow.value[i].setRGB(...n.s.color).multiplyScalar(n.p) } else shared.uGlow.value[i].setScalar(0) }
  }
  frame(dt, body) {
    dt = Math.min(dt, .05); this.dt = dt; this.st += dt; this.frameNo++
    if (this.state === 'wait') { if (body.head[1] > .3 && (this.hooks.ready?.(this.st) ?? true)) this.begin(body.head); else return }
    this.#sense(body, dt); this[this.state](dt, body)
    const deck = this.act !== 'floor'; if (this.act !== 'dark') { this.world.matrix.copy(deck ? this.deck : this.room); this.world.matrixWorldNeedsUpdate = true }
    this.toHarbor.copy(this.world.matrix).invert()
    const eye = V(body.head[0], body.head[1], body.head[2]).applyMatrix4(this.toHarbor); shared.uEye.value.copy(eye)
    const run = dt*(deck ? 1 : RAGE.clock); this.clock += run; shared.uTime.value = this.clock
    if (this.state === 'after' || this.state === 'drain' || this.state === 'rest') this.water.step(run); else this.#turn(dt)
    this.#glow(run); this.art.puffs.step(run); this.sea.sync(); this.harbor.sync(this.left/TICK)
    shared.uFlash.value *= Math.exp(-dt*7); this.dim += ((this.state === 'drain' || this.state === 'rest' ? 0 : this.state === 'hush' || this.state === 'held' ? .8 : .62*(this.mood ?? 1))-this.dim)*Math.min(1, dt*(this.state === 'rise' && this.st < 1.2 ? 0 : 1.3))
    this.#people(run); this.#boat(dt, body, eye); this.#hands(body, deck)
    if (deck) this.art.rain.uniforms.uMid.value.copy(eye).add(V(0, 1.5, 0))
  }
  #people(run) { this.folk.step(this.clock, run, (x, z) => Math.max(ground(x, z), this.water.level(x, z)*.6)) }
  // ── 1막
  rise() {
    const f = clamp(this.st/3.4, 0, 1); this.veil = 0; this.sea.uniforms.uOpen.value = smooth(this.st, 0, 2.6)*1.15; this.harbor.sink(70*(1-smooth(f, .12, 1))); this.folk.uniforms.uGrow.value = f > .97 ? 2.2 : 0
    if (this.frameNo%5 === 0 && f < .95) { const s = SITES[this.frameNo%SITES.length]; this.art.puffs.burst(0, s.x*.9, 0, s.z, 7, 3, 3) }
    shared.uPower.value = smooth(this.st, 1.7, 3.6)*(Math.sin(this.st*40) > -.6 || this.st > 3 ? 1 : .3)
    if (this.st > 3.6) { shared.uPower.value = 1; this.#go('rage') }
  }
  rage(dt, body) {
    this.marks.tick0 ??= this.tick+this.left/TICK-this.t*RAGE.clock/TICK; this.t += dt; this.alarm = this.blows.length ? Math.min(1, (this.alarm || 0)+dt) : 0
    this.track.add(this.t, this.local.head, [0, 1].map(k => this.local.on[k] && !this.move[k].stale ? this.local.hands[k] : null))
    if (this.state === 'rage') {
      for (const k of [0, 1]) this.#touch(k, body)
      const share = this.ruin.share(); shared.uPower.value = 1-.75*smooth(share, .2, .6)
      this.art.rain.uniforms.uAmount.value = smooth(this.t, 22, 34)*.8; this.#fly(dt, body)
      if (this.t > RAGE.most || (this.t > RAGE.least && share > .62)) this.#go('hush')
    } else if (!this.heli.gone) this.#fly(dt, body)
  }
  hush(dt, body) { // 모두 꺼지고 작은 불빛 하나만 나를 비춘다
    const grab = k => { this.boat.hand = k; this.marks.grab = this.t; body.pulse?.(k, .4, 60); this.say('lift', this.boat.p.x, this.boat.p.y, this.boat.p.z); this.#go('held') }
    this.rage(dt, body); shared.uPower.value *= Math.exp(-dt*1.4); this.alarm = Math.max(0, this.alarm-dt); this.sound.hush?.(true)
    this.move.forEach((m, k) => {
      if (!m.p || this.boat.hand >= 0) return
      const b = this.boat.p, d = Math.hypot(m.p.x-b.x/GROW, m.p.z-b.z/GROW), h = m.p.y-b.y/GROW
      m.wait = d < .32 && h < .9 ? (m.wait || 0)+dt : 0
      if (Math.hypot(d, h) < .15 || m.wait > 1.6) grab(k)
    })
    // 손이 안 보이거나 아무것도 하지 않아도 배는 스스로 올라온다
    this.idle = this.st < dt*2 || this.move.some(m => m.p) ? 0 : (this.idle || 0)+dt
    if (this.boat.hand < 0 && (this.idle > 9 || this.st > 26)) grab(this.move[0].p && !this.move[1].p ? 0 : 1)
  }
  // 배를 받친 손이 안 보이면 거인도 빈손이 되지 않게, 배 밑에 받친 손을 대신 이어 준다. 다시 보이면 천천히 제 손으로 돌아온다
  #carry(dt) {
    const b = this.boat, L = this.local, k = b.hand, H = L.hands[k], lost = !this.move[k].p
    if (!lost || !b.hold) b.real = H.slice()
    b.hold = clamp((b.hold || 0)+(lost ? dt : -dt)/.6, 0, 1); if (!b.hold) return
    const f = V(0, 0, -1).applyQuaternion(new THREE.Quaternion(...L.head.subarray(3, 7))), a = Math.atan2(-f.x, -f.z), g = pose(this.bones[k], [0, 0, 0], mul([0, Math.sin(a/2), 0, Math.cos(a/2)], [0, 0, 1, 0]), .28), c = palm(g), to = [b.p.x/GROW-c[0], b.p.y/GROW-.065-c[1], b.p.z/GROW-c[2]], seen = b.real[76] || b.real[73] || b.real[74] || b.real[75]
    for (let j = 0; j < 25; j++) { for (let i = 0; i < 3; i++) g[j*7+i] += to[i]; blend(b.real, g, seen ? smooth(b.hold, 0, 1) : 1, H, j*7) }
    L.on[k] = true
  }
  held(dt, body) {
    this.#carry(dt); this.rage(dt, body); shared.uPower.value *= Math.exp(-dt*1.4)
    const eye = V(...this.local.head.subarray(0, 3)), d = eye.distanceTo(this.boat.p.clone().divideScalar(GROW))
    if (!this.marks.face && ((d < .5 && this.st > 1.1) || this.st > 9)) { this.marks.face = this.t; this.look = 0; this.holdBoat = {p: this.boat.p.clone(), q: this.boat.q.clone(), hand: this.boat.hand} } // 거인이 되풀이할 손과 같은 순간의 배
    if (this.marks.face) { this.look += dt; this.veil = smooth(this.look, 3.6, 5); this.sound.veil?.(this.veil); if (this.look > 5.2) this.#dark(body) }
  }
  #dark(body) {
    this.scar = this.ruin.pose.slice(); this.heldRow = this.track.sample(this.marks.face).slice()
    this.book = plan(this.track, this.blows, this.marks, this.stirs); this.giant = new Giant(this.track, this.book); this.cue = this.fed = 0; this.part = -1; this.T = 0
    this.#port()
    const r = this.track.sample(this.book.parts[0].a); this.boat.p.set(BOAT.x, DECK, BOAT.z); this.boat.hand = -1; this.boat.v.set(0, 0, 0)
    this.boat.q.copy(facing(this.boat.p, V(r[1]*GROW, 0, r[3]*GROW)))
    this.lampHand = this.holdBoat.hand; this.hooks.dark?.(this.room); this.aim.set(0, 0, -1).applyQuaternion(this.boat.q); this.act = 'dark'; this.sound.hush?.(false); this.sound.deck?.(true); this.#go('wake')
  }
  // 갑판이 손님 발밑에 오고 뱃머리(거인 쪽)가 손님이 보던 쪽에 오게 세상을 놓는다
  #board(body) {
    const f = V(0, 0, -1).applyQuaternion(new THREE.Quaternion(...body.head.subarray(3, 7))), yaw = Math.atan2(-f.x, -f.z), q = new THREE.Quaternion().setFromAxisAngle(up, yaw).multiply(this.boat.q.clone().invert())
    const p = this.boat.p.clone().applyQuaternion(q); this.deck.compose(V(body.head[0]-p.x, -p.y, body.head[2]-p.z), q, V(1, 1, 1)); this.deckBody = this.boat.p.clone()
  }
  wake(dt, body) {
    if (this.st < 2.2) return
    this.#board(body); this.harbor.sink(0); this.folk.uniforms.uGrow.value = 1; this.sea.uniforms.uOpen.value = 1.4; shared.uPower.value = 1; this.art.rain.uniforms.uAmount.value = 1; this.#show('deck'); this.#go('storm')
  }
  storm(dt, body) {
    this.veil = 1-smooth(this.st, 0, 1.8); this.T += dt; this.body = body; const {book} = this, T = this.T
    this.art.giant.uniforms.uEyes.value = smooth(T, 5.2, 6.4)*(Math.sin(T*.9) > -.995 ? 1 : 0)
    if (T > 5 && !this.woke) { this.woke = true; shared.uFlash.value = 1; this.say('thunder', 0, 90, 60, 1) }
    this.waves = this.waves.filter(w => {
      if (w.at > this.clock) return true
      const n = V(0, 0, -1).applyQuaternion(this.boat.q), s = V(-n.z, 0, n.x) // 뱃머리에서 부서지는 파도
      for (let i = -3; i <= 3; i++) this.art.puffs.burst(0, this.boat.p.x+n.x*5.4+s.x*i, .8, this.boat.p.z+n.z*5.4+s.z*i, 6+7*w.force, Math.round(9*w.force)+3, .5)
      this.heave = w.force; body.pulse?.(2, w.force, 380); this.say('hull', this.boat.p.x, 0, this.boat.p.z, w.force); return false
    })
    // 내가 쳐서 떨어뜨린 헬리콥터는 갑판에서도 머리 위로 떨어진다
    const when = beat(book, T).t, fall = when === null || !this.wreck.length || when > this.wreck[this.wreck.length-1].t ? null : this.wreck.filter(w => w.t <= when).pop(); this.art.heli.mesh.visible = !!fall; if (fall) this.art.heli.at.copy(fall.at)
    this.lampLight(body, dt)
    if (T > book.reach && !this.reached) { this.reached = true; this.sound.reach?.() }
    this.veil = Math.max(this.veil, smooth(T, book.closed-1.1, book.closed))
    if (T >= book.closed) { this.act = 'dark'; body.pulse?.(2, 1, 500); this.say('close', this.boat.p.x, 3, this.boat.p.z, 1); this.reached = this.woke = false; this.waves = []; this.#go('lifted') }
  }
  #strike(c) { // 거인의 타격 하나. 휘두름마다 가장 센 것 하나만 사람과 파도를 부른다
    this.hit(c.blow, false); if (!c.main) return
    const s = this.book.strokes[c.stroke], gone = this.crowd.strike(s.site), far = Math.hypot(c.blow.x-BOAT.x, c.blow.z-BOAT.z)
    this.alarm = 1; this.say('fist', c.blow.x, c.blow.y, c.blow.z, 1.2, .6); this.waves.push({at: this.clock+far/11, force: clamp(1.4-far/110, .25, 1)}); this.hooks.stroke?.({...s, ...gone})
    this.body.pulse?.(2, .7, 160); if (c.blow.y > 25) shared.uFlash.value = .5
  }
  lampLight(body, dt) {
    const k = this.local.on[this.lampHand] ? this.lampHand : this.local.on[1] ? 1 : 0, h = body.hands[k], b = this.boat.p; let at = V(b.x, b.y+1.1, b.z) // 손이 안 보이면 등불은 갑판에서 비추던 쪽을 그대로 비춘다
    if (h) { at = V(h[70], h[71], h[72]).applyMatrix4(this.toHarbor); const dir = body.ray?.[k] ? V(...body.ray[k]) : V(h[77]-h[0], h[78]-h[1], h[79]-h[2]); this.aim.lerp(dir.normalize().transformDirection(this.toHarbor), Math.min(1, dt*14)).normalize() }
    shared.uLampAt.value.copy(at).addScaledVector(this.aim, .12); shared.uLampTo.value.copy(this.aim); shared.uLamp.value = 1
    for (const s of this.crowd.light(dt, at, this.aim)) { body.pulse?.(k, .3, 70); this.say('bell', s.x, 5, s.z, .8) }
  }
  lifted(dt, body) { // 손아귀 속은 깜깜하다. 몸이 들려 올라가는 구간은 보이지 않게 넘긴다
    this.lampLight(body, dt); if (this.st < 2.6) return
    const h = this.holdBoat; this.boat.p.copy(h.p); this.boat.q.copy(facing(h.p, V(this.heldRow[1]*GROW, 0, this.heldRow[3]*GROW))); this.#board(body); this.#show('face'); this.#go('face')
  }
  face(dt, body) {
    this.veil = 1-smooth(this.st, 0, 2.2)+smooth(this.st, 10.5, 12.2); this.lampLight(body, dt); this.art.giant.uniforms.uEyes.value = 1
    this.sound.breath?.(this.st)
    if (this.st > 12.4) { this.act = 'dark'; this.#go('back') }
  }
  // ── 다시 내 방
  back() {
    if (this.st < 1.4) return
    this.kept = this.crowd.alive; this.ruin.pose.set(this.scar); this.ruin.bodies.clear(); this.ruin.dirty = true; this.water.calm(); this.spots = []; this.alarm = 0; this.art.puffs.clear()
    this.folk.uniforms.uGrow.value = 2.2; shared.uPower.value = .12; this.art.rain.uniforms.uAmount.value = 0; this.boat.hand = this.holdBoat.hand; this.sound.deck?.(false); this.#show('floor'); this.#go('after')
  }
  after() { // 이제 이 작은 불빛이 누구인지 안다
    this.veil = 1-smooth(this.st, 0, 1.6); const b = this.boat
    if (b.hand >= 0 && this.st > 2 && (b.p.y < 7 || this.st > 14)) { b.hand = -1; b.v.set(0, 0, 0); this.down = this.st; this.say('lift', b.p.x, 0, b.p.z, .6) }
    if (b.hand < 0 && this.st > (this.down || 0)+7) { this.down = 0; this.#go('drain') }
  }
  drain() {
    const f = smooth(this.st, 0, 5); this.sea.uniforms.uOpen.value = .8*(1-f); this.harbor.sink(70*f); this.folk.uniforms.uGrow.value = 2.2*(1-smooth(this.st, .5, 3)); shared.uLamp.value *= .98; this.boat.sink = f*30
    if (this.st > 5.5) { this.boat.sink = 0; this.hooks.end?.({alive: this.kept, all: this.crowd.all}); this.#go('rest') }
  }
  rest(dt, body) { this.art.boat.mesh.visible = this.art.tiny.mesh.visible = false; if (this.st > 6 && this.move.some(m => m.p && m.v.y < -1.4)) this.begin(body.head) }
  #fly(dt, body) { // 무릎께를 맴돌며 손을 귀찮게 하는 헬리콥터
    const h = this.heli, a = this.art.heli, leave = this.state !== 'rage'; if (h.gone || (leave && !h.down && h.p.y > 170)) { a.mesh.visible = false; return } a.mesh.visible = this.t > 5
    if (this.t < 5) return
    h.a += dt*1.15; const near = this.move.filter(m => m.p).sort((x, y) => x.p.distanceTo(h.p.clone().divideScalar(GROW))-y.p.distanceTo(h.p.clone().divideScalar(GROW)))[0]
    if (!h.down) {
      const goal = leave ? V(h.p.x*1.6, 240, h.p.z-140) : V(Math.cos(h.a)*34+this.local.head[0]*GROW, 38+Math.sin(h.a*1.7)*7, Math.sin(h.a)*30-14+this.local.head[2]*GROW); h.v.lerp(goal.sub(h.p).multiplyScalar(1.5), dt*2.4); h.p.addScaledVector(h.v, dt)
      if (!leave && near && near.p.distanceTo(h.p.clone().divideScalar(GROW)) < .12 && near.v.length() > .5) { h.down = this.t; h.by = this.move.indexOf(near); h.v.copy(near.v).multiplyScalar(55); this.say('crunch', h.p.x, h.p.y, h.p.z, .9, 1.4); this.spot(h.p.x, h.p.y, h.p.z, 60, [1, .6, .3], 4, .8); body.pulse?.(this.move.indexOf(near), .6, 60) }
    } else { h.v.y -= 60*dt; h.p.addScaledVector(h.v, dt); if (h.p.y < 0 || this.t-h.down > 3) { 
      h.gone = true; const {x, z} = h.p, wet = ground(x, z) < 0, b = wet ? {kind: 'slam', x, y: 0, z, r: 6, power: 2} : {kind: 'hit', x, y: 4, z, vy: -10, r: 9, power: .9}, cut = this.hit(b, true) // 떨어진 헬리콥터도 내가 부순 것이다
      if (cut || wet) this.#note(this.blows, {...b, t: this.t, hand: h.by, weight: 2+cut*.6}); else this.#note(this.stirs, {...b, t: this.t}) } }
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(clamp(h.v.length()*.004, 0, .4)+(h.down ? (this.t-h.down)*8 : 0), Math.atan2(-h.v.x, -h.v.z), (h.down ? this.t*9 : clamp(h.v.x*.004, -.3, .3)), 'YXZ')); a.at.compose(h.p, q, V(1.25, 1.25, 1.25)); if (h.down) this.wreck.push({t: this.t, at: a.at.clone()})
    if (!h.down) this.sound.hover?.(this.xr(h.p.x, h.p.y, h.p.z)); else this.sound.hover?.(null)
  }
  #boat(dt, body, eye) {
    const b = this.boat, floor = this.act === 'floor'
    b.lost = b.hand >= 0 && !this.move[b.hand].p ? (b.lost || 0)+dt : 0
    if (floor && b.hand >= 0) { // 손바닥 위로 살짝 떠서 얼굴을 본다. 손을 놓치면 그 자리에 떠 있다가 눈앞으로 온다
      const H = this.local.hands[b.hand], h = this.local.head; let goal = b.p
      if (!b.lost) { const n = spin([H[73], H[74], H[75], H[76]], [0, -1, 0]), lift = n[1] > .1 ? n : [0, 1, 0]; goal = V(...palm(H)).add(V(...lift).multiplyScalar(.065)).multiplyScalar(GROW) }
      else if (this.state === 'held' && !this.marks.face && (b.lost > 1 || this.idle > 1)) { const f = spin(h.subarray(3, 7), [0, 0, -1]), l = Math.hypot(f[0], f[2]) || 1; goal = b.p.clone().lerp(V(h[0]+f[0]/l*.4, h[1]-.2, h[2]+f[2]/l*.4).multiplyScalar(GROW), .12) }
      b.p.lerp(goal, 1-Math.exp(-dt*12)); const e = V(this.local.head[0]*GROW, 0, this.local.head[2]*GROW); b.q.slerp(facing(b.p, e), 1-Math.exp(-dt*7))
    } else if (floor) {
      const y = clamp(this.water.level(b.p.x, b.p.z), -4, 6); b.p.y += (DECK+y-b.p.y)*Math.min(1, dt*6); b.p.x += (BOAT.x-b.p.x)*dt*.8; b.p.z += (BOAT.z-b.p.z)*dt*.8
    }
    // 갑판은 수평을 지킨다. 선체만 발밑에서 조금 기운다
    this.heave = (this.heave || 0)*Math.exp(-dt*.9); const t = this.clock, roll = floor ? new THREE.Euler(Math.sin(t*.9)*.05, 0, Math.sin(t*.7)*.06) : this.act === 'deck' ? new THREE.Euler(Math.sin(t*.8)*.006+Math.sin(t*3)*.012*this.heave, 0, Math.sin(t*.63)*.008+Math.sin(t*2.6)*.014*this.heave) : new THREE.Euler()
    const q = b.q.clone().multiply(new THREE.Quaternion().setFromEuler(roll)); this.art.boat.at.compose(V(b.p.x, b.p.y-(b.sink || 0), b.p.z), q, V(1, 1, 1))
    if (!floor) return
    // 갑판의 작은 사람은 지금의 나다
    const L = this.local, r = this.#row()
    const me = new THREE.Matrix4().makeTranslation(-L.head[0], 0, -L.head[2]), f = V(0, 0, -1).applyQuaternion(new THREE.Quaternion(...L.head.subarray(3, 7)));
    this.turnMe = this.turnMe ?? 0; const yaw = Math.atan2(-f.x, -f.z); this.turnMe += Math.atan2(Math.sin(yaw-this.turnMe), Math.cos(yaw-this.turnMe))*Math.min(1, dt*.8) // 몸은 천천히, 고개는 바로 따라 돈다
    const to = this.art.boat.at.clone().multiply(new THREE.Matrix4().makeRotationY(-this.turnMe)).multiply(me); this.art.tiny.set(rig(r, this.tall), to); this.art.tinyHands.forEach((h, k) => { h.mesh.visible = L.on[k] && this.art.tiny.mesh.visible; if (h.mesh.visible) h.set(L.hands[k], to) })
    // 1막 내내 내 손이 갈 곳을 먼저 비추던 작은 불빛
    const near = this.move.filter(m => m.p).sort((x, y) => y.v.length()-x.v.length())[0], from = V(b.p.x, b.p.y+1.3, b.p.z); let goal = V(this.local.head[0], this.local.head[1], this.local.head[2]).multiplyScalar(GROW)
    if (this.state === 'rage' && near) { const s = SITES[siteAt(near.p.x*GROW, near.p.z*GROW, 400)]; goal = V(s.x, 6, s.z) }
    const dir = goal.sub(from).normalize(); this.aim.lerp(dir, Math.min(1, dt*2.6)).normalize(); shared.uLampAt.value.copy(from).addScaledVector(this.aim, .4); shared.uLampTo.value.copy(this.aim)
    const call = this.state === 'hush' ? (Math.sin(this.st*5) > -.2 ? 2.6 : .4) : this.state === 'held' || this.state === 'after' ? .8 : this.state === 'rage' ? 1.5 : this.state === 'rise' ? smooth(this.st, 2.5, 3.5) : shared.uLamp.value
    if (this.state !== 'drain') shared.uLamp.value = call
  }
  #row() { const L = this.local, r = this.row; r[0] = 0; r.set(L.head, 1); for (let k = 0; k < 2; k++) { r[8+k*HAND] = L.on[k] ? 1 : 0; if (L.on[k]) r.set(L.hands[k], 9+k*HAND) } return r }
  #hands(body, deck) {
    const a = this.art; a.sleeves.mesh.visible = (deck || !a.real) && this.local.on[0] && this.local.on[1]
    a.sleeves.uniforms.uNear.value = deck ? .3 : .42*GROW
    if (a.sleeves.mesh.visible) a.sleeves.set(rig(this.#row(), this.tall), this.toHarbor.clone().multiply(this.room).multiply(new THREE.Matrix4().makeScale(GROW, GROW, GROW)))
    const look = V(0, 0, -1).applyQuaternion(new THREE.Quaternion(...body.head.subarray(3, 7))).transformDirection(this.toHarbor); this.harbor.city.visible = !(deck && look.z > .84)
    for (const [set, on] of [[a.myHands, !deck], [a.deckHands, deck]]) set.forEach((h, k) => { h.mesh.visible = on && !!body.hands[k]; if (h.mesh.visible) h.set(body.hands[k], this.toHarbor) })
    a.rotor.mesh.visible = a.heli.mesh.visible && !this.heli.down; a.rotor.at.copy(a.heli.at); a.glare.mesh.visible = !deck && shared.uLamp.value > .01
    if (!deck || this.act === 'dark') return
    const r = this.act === 'face' ? this.giant.face(this.st-3.4) : this.giant.at(this.T), to = new THREE.Matrix4().makeScale(GROW, GROW, GROW)
    if (this.act === 'face') { r.set(this.heldRow.subarray(8), 8) } // 배를 든 손은 멎어 있다
    a.giant.set(rig(r, this.tall), to); a.giantHands.forEach((h, k) => { h.mesh.visible = !!r[8+k*HAND]; h.set(r.subarray(9+k*HAND, 8+(k+1)*HAND), to) })
    a.sky.at.makeScale(GROW, GROW, GROW); a.halo.place(V(r[1]*GROW, 0, r[3]*GROW), this.boat.p, this.act)
    this.breathFrom = this.xr(...spin(r.subarray(4, 8), [0, -.09, -.05]).map((v, i) => (v+r[1+i])*GROW))
  }
}
