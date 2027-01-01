// 세 토막을 끊지 않고 잇는 연출. 1막에서 받아 적은 내 몸짓이 2막의 상대가 된다.
import * as THREE from './three.module.js'
import {GROW, BOAT, RAGE, TICK} from './logic/numbers.mjs'
import {Ruin, EARTH, HURL, turn} from './logic/ruin.mjs'
import {Water} from './logic/water.mjs'
import {Track, blend, mix, HAND, ROW} from './logic/track.mjs'
import {Memory} from './logic/memory.mjs'
import {palm, tray, heading, inward, lean, over, glide, slide, withHand, handOf, soft} from './logic/scoop.mjs'
import {curl, fist, pick, seat, carry, aimed, SHUT, OPEN} from './logic/grasp.mjs'
import {plan, beat, Giant} from './logic/loop.mjs'
import {Crowd} from './logic/crowd.mjs'
import {ground, siteAt, SITES} from './logic/port.mjs'
import {rig, spin, mul, settle} from './logic/body.mjs'
import {bones, pose} from './logic/fingers.mjs'
import {shared, tidy, LIGHTS, LIMBS} from './view/glsl.mjs'
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), up = V(0, 1, 0), clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep
const DEEP = 76 // 가장 높은 송신탑 끝까지 마루 밑으로 숨는 깊이
const DECK = 1.55
// 이음새의 박자(초). look: 작은 나를 들여다보는 동안, dive: 날아 들어가기, still: 거인의 손바닥에서 시간이 멎은 동안, lift: 물에서 얼굴 앞까지
const PASS = {look: 2.8, dive: 5.4, still: 2.7, lift: 11, face: 5.6}
// 물결에 버티는 만큼의 나머지. 쌓인 컨테이너는 잘 쓸리고 창고는 버티다 무너지며 큰 건물과 크레인은 거의 끄떡없다
const FLOOD = home => (home > 9 && home < 30) || home > 90 ? .8 : home > 39 && home < 43 ? .55 : home > 44 && home < 50 ? .5 : .28
// 손 한쪽: 자리와 빠르기, 최근에 가장 빨랐던 휘두름, 안 보인 지 얼마나 됐는지, 물을 치려고 내려오던 빠르기, 다시 닿기까지 쉴 틈, 배 곁에 머문 때, 쥐어 볼 틈, 주먹을 가장 꼭 쥐었던 만큼
const hand = () => ({p: null, v: V(), top: V(), gone: 9, fall: 0, rest: 0, wait: 0, try: 0, low: 1, shut: false, stale: false})
const LAMPS = Array.from({length: LIGHTS}, (_, i) => 18+i*7) // 기억 한 줄에서 불빛마다 시작하는 자리
const CABIN = [1, .71, .42], cabin = (v, i) => v[i+4] > 0 && Math.abs(v[i+5]/v[i+4]-CABIN[1]) < .001 // 선실에서 새는 불빛의 색. 기억 속의 불빛이 선실의 것인지도 이 색으로 알므로, 다른 불빛에는 이 색을 쓰지 않는다(부딪힌 불빛은 .72다)
const bow = q => { const f = V(0, 0, -1).applyQuaternion(q); return [f.x, f.z] } // 뱃머리가 보는 쪽. 거인이 있는 쪽이다
// 다른 손이 배를 함께 받친 만큼. 받친 손은 배와의 사이를 지키고, 멀리 있는 손은 몸을 따라간다
const cradle = (row, k) => { const a = palm(handOf(row, k)), b = palm(handOf(row, 1-k)); return row[8+(1-k)*HAND] ? 1-smooth(Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]), .25, .55) : 0 }
const facing = (from, to) => new THREE.Quaternion().setFromAxisAngle(up, Math.atan2(-(to.x-from.x), -(to.z-from.z)))

export class Play {
  constructor({world, art, sound, hooks = {}}) {
    Object.assign(this, {world, art, sound, hooks})
    this.ruin = art.ruin; this.water = new Water(ground); this.sea = art.sea(this.water); art.puffs.over(this.sea.uniforms); this.harbor = art.harbor(this.ruin)
    this.track = new Track(36, row => this.#arm(row)); this.memory = new Memory(); this.now = new Float32Array(18+LIGHTS*7); this.then = this.now.slice(); this.froth = new Float32Array(this.sea.tall.length); this.big = new Float32Array(ROW); this.tmp = [0, 1, 2].map(() => new Float32Array(ROW)); this.flight = new THREE.Matrix4(); this.seat = {x: 0, z: 0, yaw: 0}; this.flash = this.fall = 0; this.pace = 1; this.gloom = 0
    this.blows = []; this.spots = []; this.fires = []; this.state = 'wait'; this.st = 0; this.clock = 0; this.veil = 1; this.dim = 0
    this.crowd = new Crowd(); this.folk = art.crowd(this.crowd)
    this.local = {head: new Float32Array(7), hands: [new Float32Array(HAND-1), new Float32Array(HAND-1)], on: [false, false]}; this.move = [hand(), hand()]; this.grip = [null, null]; this.near = [null, null]; this.flying = new Map()
    this.frameNo = 0; this.row = new Float32Array(ROW); this.room = new THREE.Matrix4(); this.deck = new THREE.Matrix4(); this.toHarbor = new THREE.Matrix4()
    this.boat = {p: V(BOAT.x, DECK, BOAT.z), q: new THREE.Quaternion(), v: V(), hand: -1}; this.aim = V(0, 0, 1)
    const add = (...m) => world.add(...m)
    add(this.harbor.top, this.sea.mesh, art.puffs.mesh, art.rain.mesh, art.veil.mesh, art.beam.mesh, art.glare.mesh, art.rotor.mesh, this.folk.figure, this.folk.glow, art.boat.mesh, art.toy.mesh, art.heli.mesh, art.sky.mesh, art.room.mesh, art.halo.mesh, art.giant.mesh, art.tiny.mesh, art.me.mesh, art.cuffs.mesh, art.sleeves.mesh); art.me.mesh.visible = art.cuffs.mesh.visible = false; art.me.uniforms.uFill.value.setRGB(.26, .225, .18)
    add(...art.giantHands.map(h => h.mesh), ...art.tinyHands.map(h => h.mesh), ...art.myHands.map(h => h.mesh), ...art.deckHands.map(h => h.mesh))
    this.heli = {a: 0, down: 0, p: V(30, 40, -30), v: V(), gone: false}
    this.open = (x, z) => { let free = ground(x, z) < 0; if (free) this.ruin.near(x, 5, z, 4, i => { if (this.ruin.pack.home[i] !== EARTH) free = false }); return free } // 물기둥은 배나 부두 속에서 솟지 않는다
    this.bones = ['left', 'right'].map(s => bones(art.hand[s+'.bind'])); this.wreck = []
    this.#show('floor')
  }
  #go(state) { this.state = state; this.st = 0; this.hooks.state?.(state) }
  #sink(v) { this.harbor.sink(v); this.sea.uniforms.uSunk.value = v }
  // 1막의 방(0)에서 2막의 하늘(1)로 넘어가는 만큼. 빛도 바다도 뚝 바뀌지 않는다
  #mood(k) {
    const w = this.sea.uniforms, a = this.art; shared.uMoon.value = k; shared.uTown.value = .3+.25*k; shared.uWet.value = k; shared.uFog.value = .0042*k
    w.uStorm.value = k; w.uTall.value = 20+14*k; w.uFar.value = 1+2.4*k; w.uShore.value.set(118+782*k*k, 153+747*k*k, 42*(1-k), 15-14*k); a.beam.uniforms.uHaze.value = 2.2-1.2*k
    a.sky.mesh.visible = k > 0; this.#sky(k)
    this.night = k; this.#fill()
  }
  // 손님의 방이 항구와 내 손에 보내는 빛. 방이 어두워진 만큼 함께 어두워져, 정전된 뒤에는 배의 불빛이 손을 비춘다
  #fill() {
    const room = 1-this.night, out = room*clamp((this.dim-.62)/.18, 0, 1), day = room*(1-.62*out); shared.uRoom.value.setRGB(.17*day, .165*day, .155*day); shared.uSky.value.setRGB(.05, .06, .075).multiplyScalar(1-.45*out)
    for (const o of [...this.art.myHands, this.art.sleeves]) o.uniforms.uFill.value.setRGB(.03+.31*day, .026+.289*day, .02+.26*day)
  }
  // 하늘이 된 방의 밝기와 그 속에 잠긴 거인. 번개가 치는 동안에는 드러나고, 창 가까이 오르면 눈이 밝은 빛에 익어 하늘이 어두워진다
  #sky(k) {
    const a = this.art, g = this.gloom*(1-Math.min(1, shared.uFlash.value*1.6)), near = this.act === 'floor' ? 0 : smooth(this.boat.p.y, 6, 60), on = k*(1-g*.86)*(1-.72*near); shared.uMoon.value = k*(1-.66*g); a.sky.uniforms.uShow.value = a.moon.uniforms.uShow.value = on; a.halo.uniforms.uGain.value = k*(1-g)*(1-.42*near); shared.uFogColor.value.setRGB(.012, .015, .019).multiplyScalar(1-.65*near)
    for (const o of [a.giant, ...a.giantHands]) o.uniforms.uGloom.value = g
  }
  // 어느 막에서 무엇이 보이는가
  #show(act) {
    const a = this.art, on = act === 'deck', up2 = act === 'face', far = on || up2; this.act = act
    a.giant.mesh.visible = a.giantHands[0].mesh.visible = a.giantHands[1].mesh.visible = a.halo.mesh.visible = far
    a.tiny.mesh.visible = a.boat.mesh.visible = true; a.toy.mesh.visible = false; if (far) a.tiny.mesh.visible = a.tinyHands[0].mesh.visible = a.tinyHands[1].mesh.visible = false
    a.veil.mesh.visible = far; a.heli.mesh.visible = false // 헬리콥터는 1막에서 날 때만 켠다
    this.#mood(far ? 1 : 0); if (up2) shared.uFog.value = .0052
    this.sea.uniforms.uCalm.value.set(BOAT.x, BOAT.z, 9, on ? 34 : 0)
    const r = a.rain.uniforms
    if (far) { r.uBox.value.set(18, 12, 18); r.uDrop.value.set(.007, .5, 10) } else { r.uBox.value.set(200, 40, 220); r.uDrop.value.set(.16, 3.2, 30); r.uMid.value.set(0, 20, -30) }
    a.room.mesh.visible = !far; a.boat.uniforms.uStand.value = far ? 0 : 1
    for (const o of [a.tiny, ...a.tinyHands]) o.uniforms.uFill.value.setRGB(.30, .265, .22); a.deckHands.forEach(o => o.uniforms.uFill.value.setRGB(.045, .037, .028)); for (const o of [a.giant, ...a.giantHands]) o.uniforms.uFill.value.setRGB(0, 0, 0)
  }
  begin(head) { // 손님이 선 자리와 보는 쪽을 항구의 가운데로 삼는다
    const f = V(0, 0, -1).applyQuaternion(new THREE.Quaternion(head[3], head[4], head[5], head[6])), gaze = Math.atan2(-f.x, -f.z), {x, z, yaw} = this.hooks.place?.(head[0], head[2], gaze) || {x: head[0], z: head[2], yaw: gaze}
    this.origin = V(x, 0, z); this.yaw = yaw; this.tall = clamp(head[1]/1.62, .6, 1.2)
    this.room.compose(this.origin, new THREE.Quaternion().setFromAxisAngle(up, yaw), V(1/GROW, 1/GROW, 1/GROW))
    this.fresh(); this.#show('floor'); this.hooks.dark?.(this.room); this.#go('rise') // 하늘이 될 내 방은 처음에 지어 둔다. 날아 들어가는 동안 짓느라 멈칫하지 않는다
  }
  fresh() {
    this.#port(); this.track.clear(); this.memory.clear(); this.flash = this.gloom = 0; this.pace = 1; this.lift = this.back = this.landed = null; this.blows = []; this.stirs = []; this.t = 0; this.down = this.look = this.heave = this.veil = 0; this.woke = 0; this.waves = []; this.turnMe = undefined
    Object.assign(this.heli, {a: 0, down: 0, gone: false}); this.dread = false; this.poke = 0; this.heli.p.set(30, 40, -30); this.heli.v.set(0, 0, 0)
    this.boat.p.set(BOAT.x, DECK, BOAT.z); this.boat.q.copy(facing(this.boat.p, V())); this.boat.v.set(0, 0, 0); this.boat.hand = -1; this.boat.sink = this.boat.lost = this.boat.hold = this.boat.ground = 0; this.taken = false; this.sea.uniforms.uPool.value.set(0, -20); this.sea.uniforms.uFilm.value = 0; this.wreck = []; this.marks = {}
    shared.uPower.value = 1; this.art.rain.uniforms.uAmount.value = 0; this.folk.list.forEach(p => { p.step = 0 })
    this.move = [hand(), hand()]; this.local.on = [false, false]; this.local.hands.forEach(h => h.fill(0)); this.art.face.uniforms.uMe.value.w = 0; this.arms = [{}, {}]; for (const r of [this.big, this.row, ...this.tmp]) r.fill(0); this.heldRow = this.cup = this.lastPalm = this.boat.real = null // 앞 판의 손도, 유리에 비친 그림도 물려받지 않는다
  }
  // 아무도 손대지 않은 항구
  #port() { this.art.puffs.uniforms.uRush.value = 0; this.ruin.reset(); this.water.calm(); this.sea.calm(); this.crowd.reset(); this.art.puffs.clear(); this.spots = []; this.fires = []; this.blown = new Set(); this.later = []; this.grip = [null, null]; this.near = [null, null]; this.flying.clear(); this.alarm = 0; this.tick = 0; this.left = 0; this.purse = 60; this.purseAt = this.clock }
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
      if (!src) { m.p = null; m.stale = false; m.gone += dt; m.fall = 0; m.v.multiplyScalar(.8); continue }
      const blind = m.stale || !m.p, swap = !!body.swap?.[k]; m.stale = !!body.stale?.[k]; if (m.stale) continue // 잠깐 안 보이는 손은 멈춘 것이 아니라 모르는 것이다. 빠르기도 그대로 둔다
      if (swap) Object.assign(m, {p: null, v: V(), top: V(), fall: 0}); const g = this.grip[k]; if (g && (blind || swap)) Object.assign(g, {f: 0, p: [...g.body.p], q: [...g.body.q]}) // 맨손과 컨트롤러가 바뀌며 옮겨 간 자리는 휘두른 것이 아니다. 다시 보인 손에는 쥔 것이 그 자리에서부터 따라붙는다
      for (let j = 0; j < 25; j++) put(src, j*7, L.hands[k], j*7)
      m.gone = 0; const p = V(...palm(L.hands[k])), gap = body.gap?.[k] || dt; if (m.p && dt > 0) m.v.lerp(p.clone().sub(m.p).divideScalar(gap), Math.min(1, gap*26)); if (gap > dt) m.top.multiplyScalar(Math.exp((dt-gap)*7)); m.p = p // 못 본 동안에도 휘두른 힘은 빠진다
    }
  }
  // 안 보이는 손을 늘어뜨린 팔 끝에 단다
  #dangle(row) {
    if (row[8] && row[8+HAND]) return row; const b = rig(row, this.tall)
    for (const k of [0, 1]) if (!row[8+k*HAND]) { row[8+k*HAND] = 1; row.set(pose(this.bones[k], [...b[11+k].subarray(0, 3)], [...b[11+k].subarray(3)], .3), 9+k*HAND) }
    return row
  }
  // 늘 이어지는 두 손. 보이던 손이 안 보이게 되거나 다시 보이면, 마지막으로 있던 자리(now)에서 새 자리로 0.6초에 옮겨 간다. 작은 나, 유리 속의 나, 거인이 될 기록이 모두 이 손을 쓴다. 팔이 한 장에 꺾이거나, 손 없는 소매가 남거나, 숙인 몸에서 손만 공중에 떨어져 있지 않는다
  #sway(dt) {
    const {on} = this.local, r = this.#dangle(this.#row()); this.arms.forEach((a, k) => {
      const to = handOf(r, k); if (!a.now) Object.assign(a, {on: on[k], f: 1}); else if (a.on !== on[k]) Object.assign(a, {on: on[k], f: 0, from: a.now})
      a.f = Math.min(1, a.f+dt/.6); a.now = a.f < 1 ? slide(a.from, to, smooth(a.f, 0, 1)) : to.slice()
    })
  }
  #arm(row, all) { for (const k of [0, 1]) if (all || !row[8+k*HAND]) { row[8+k*HAND] = 1; row.set(this.arms[k].now, 9+k*HAND) } return row }
  // 지금의 나를 빈 데 없이 세운다. 보이는 손은 그대로 쓴다. gentle: 다시 보인 손도 천천히 제 손으로 돌아간다
  #whole(gentle) { return this.#arm(this.#row(), gentle) }
  spot(x, y, z, reach, color, power, life, fire = false) { this.spots.push({x, y, z, reach, color, power, life, age: 0, fire}); if (this.spots.length > 12) this.spots.shift() }
  xr(x, y, z) { return V(x, y, z).applyMatrix4(this.world.matrix) }
  say(name, x, y, z, gain = 1, rate = 1) { this.sound.at(name, this.xr(x, y, z), gain, rate, this.act) }
  // 타격 하나를 항구에 준다. 1막의 손도, 2막의 거인도 이 길 하나로 때린다
  hit(b, live) {
    let got = 0
    if (b.kind === 'grab') return this.#take(b)
    if (b.kind === 'throw') return this.#hurl(b)
    if (b.kind === 'slam') {
      const wet = ground(b.x, b.z) < 0
      if (wet) { this.water.slam(b.x, b.z, b.r, b.power); this.art.puffs.crown(b.x, b.z, b.r*.82, clamp(b.power*2.9, 7, 36), {count: Math.round(clamp(b.r*.9, 8, 18)), free: this.open}); this.say('wave', b.x, 2, b.z, .6+b.power*.05) }
      got = this.ruin.blow({kind: b.kind, x: b.x, y: 6, z: b.z, vy: -6, r: b.r*.9, power: wet ? .3 : .5+b.power*.04})
      if (!wet) this.art.puffs.dust(b.x, 3, b.z, clamp(b.power*.08, .3, 1), {count: 9, low: true, bits: 14})
      this.say('fist', b.x, 2, b.z, .5+b.power*.05)
    } else got = this.ruin.blow(b)
    return got
  }
  // 쥐기. 이웃에서 뜯어 손에 붙인다. 1막에서 정해진 자리가 2막 거인의 손에서도 같은 자리다
  #take(b) {
    const own = this.ruin.pluck(b.pieces); if (!own || own.grip || this.grip[b.hand]) return 0
    if (!b.rq) Object.assign(b, seat(this.ruin, own, this.local.hands[b.hand])); own.own = b.own; this.grip[b.hand] = {body: own, own: b.own, at: b.at, rq: b.rq, ends: b.ends, f: 0, p: [...own.p], q: [...own.q], lost: 0}; this.ruin.hold(own, own.p, own.q)
    this.art.puffs.sparks(b.x, b.y, b.z, 8, 9); this.art.puffs.dust(b.x, b.y, b.z, .4, {count: 4, bits: 8}); this.say('rip', b.x, b.y, b.z, 1, .9+Math.random()*.2); return 1
  }
  #hurl(b) {
    const g = this.grip[b.hand]; if (!g || g.own !== b.own) return 0
    this.grip[b.hand] = null; this.ruin.hurl(g.body, b); if (b.fast && this.act === 'floor') this.say('whoosh', ...b.p, 1, .95+Math.random()*.15); return 1
  }
  // 주먹을 쥐면 손에 닿은 것이 뜯겨 나오고, 손을 펴면 휘두르던 그대로 날아간다
  #grasp(k, body) {
    const m = this.move[k], g = this.grip[k], H = this.local.hands[k], dt = this.dt, ease = Math.exp(-dt*7); if (!m.p || m.stale) m.top.multiplyScalar(ease); if (!m.p) { this.near[k] = null; m.shut = false; if (g && (g.lost += dt) > .5) this.#let(k, V(), body); return }
    if (m.stale) return; const c = curl(H), v = m.v.length(); if (v > m.top.length()*ease) m.top.copy(m.v); else m.top.multiplyScalar(ease)
    if (g) { g.lost = 0; this.near[k] = null; m.low = Math.min(m.low, c); if (c > Math.max(.8, m.low+.17)) this.#let(k, m.top, body); return }
    const shut = c < (m.shut ? OPEN : SHUT); if (shut && !m.shut) m.try = .3; m.shut = shut; m.try -= dt
    const want = shut ? m.try > 0 : v < 1.6; if (!want) { this.near[k] = null; return } if (!shut && this.frameNo%3 !== k) return
    const at = fist(H), pieces = this.near[k] = pick(this.ruin, at, undefined, m.want); if (!shut || !pieces) return
    const b = {kind: 'grab', own: this.owned = (this.owned || 0)+1, hand: k, t: this.t, pieces, x: at[0], y: at[1], z: at[2], weight: 2}; if (!this.hit(b, true)) return
    this.#note(this.blows, b); this.near[k] = null; m.low = c; m.rest = .35; m.try = m.fall = 0; body.pulse?.(k, .7, 90)
  }
  #let(k, v, body) {
    const g = this.grip[k], b = g.body, to = aimed(this.ruin, b.p, [v.x, v.y, v.z].map(n => n*GROW/RAGE.clock*1.1)), o = {kind: 'throw', own: g.own, hand: k, t: this.t, p: [...b.p], q: [...b.q], v: to.v, w: to.w, fast: to.fast, mark: to.mark, up: to.mark === undefined ? undefined : new Set(this.ruin.homes.get(to.mark).filter(i => this.ruin.owner[i] < 0)), x: to.at[0], y: to.at[1], z: to.at[2], weight: to.fast ? 24 : 1}
    this.hit(o, true); this.#note(this.blows, o); this.move[k].shut = false; this.move[k].rest = .4; // 놓은 것을 제 손으로 다시 치지 않는다
    if (to.fast) body.pulse?.(k, .45, 120)
  }
  // 쥔 것은 손을 따라간다. 거인의 손에서는 느린 시간에 맞춰 천천히 붙는다
  #grips(dt) {
    const deck = this.act !== 'floor'
    this.grip.forEach((g, k) => {
      if (!g || !(deck ? this.big[8+k*HAND] : this.local.on[k])) return
      g.f = Math.min(1, g.f+dt/(deck ? .6 : .16)); const {p, q} = carry(g.body, g, deck ? handOf(this.big, k) : this.local.hands[k]), e = smooth(g.f, 0, 1), r = new THREE.Quaternion(...g.q).slerp(new THREE.Quaternion(...q), e); this.ruin.hold(g.body, p.map((v, i) => g.p[i]+(v-g.p[i])*e), r.toArray())
    })
  }
  #touch(k, body) {
    this.#grasp(k, body); const m = this.move[k]; if (!m.p || m.stale) return
    const v = m.v, speed = v.length(), H = this.local.hands[k], dt = this.dt, t = this.t
    m.rest -= dt; if (m.calm) { m.rest = Math.max(m.rest, .05); m.fall = 0 } // 몸을 따라갈 뿐이거나 가만히 내려놓는 손은 아무것도 치지 않는다
    // 물건에 닿기: 손바닥과 손가락 끝
    if (m.rest <= 0 && speed > .06) {
      let done = 0
      for (const [j, r] of [[-1, 5.2], [13, 3.4], [8, 3], [3, 3]]) {
        const p = j < 0 ? m.p : V(H[j*7], H[j*7+1], H[j*7+2]); if (p.y > 1.35) continue
        let near = false; this.ruin.near(p.x*GROW, p.y*GROW, p.z*GROW, r, () => { near = true })
        if (!near) for (const b of this.ruin.bodies.values()) if (!b.still && !b.grip && Math.hypot(b.p[0]-p.x*GROW, b.p[1]-p.y*GROW, b.p[2]-p.z*GROW) < b.size*.6+r) { near = true; break }
        if (!near) continue
        const s = Math.min(3, speed), b = {kind: 'hit', x: p.x*GROW, y: p.y*GROW, z: p.z*GROW, vx: clamp(v.x*24, -46, 46), vy: clamp(v.y*18, -36, 30), vz: clamp(v.z*24, -46, 46), r: r+1.5+s*2.6, power: .42+s*.62}
        const cut = this.hit(b, true)
        if (!cut) this.#note(this.stirs, {...b, t}); else { this.#note(this.blows, {...b, t, hand: k, weight: cut*.6+s*2}); done += cut; body.pulse?.(k, Math.min(1, .25+cut*.05+s*.2), 40+s*30); this.say('crunch', b.x, b.y, b.z, Math.min(1, .25+cut*.05), .8+Math.random()*.4) }
      }
      const g = this.grip[k]; if (g && speed > .3) for (const e of g.ends) { // 쥔 것을 휘두르면 그 끝이 이웃을 부순다
        const b = g.body, o = turn(b.q, e[0]-b.rest[0], e[1]-b.rest[1], e[2]-b.rest[2]), at = b.p.map((n, i) => n+o[i]); let near = false; this.ruin.near(...at, 3, () => { near = true }); if (!near) continue
        const s = Math.min(3, speed), h = {kind: 'hit', x: at[0], y: at[1], z: at[2], vx: clamp(v.x*24, -46, 46), vy: clamp(v.y*18, -36, 30), vz: clamp(v.z*24, -46, 46), r: 5+s*2.6, power: .55+s*.7}, cut = this.hit(h, true)
        if (cut) { this.#note(this.blows, {...h, t, hand: k, weight: cut*.6+s*2}); done += cut; body.pulse?.(k, Math.min(1, .4+cut*.05), 70); this.say('crash', ...at, Math.min(1, .3+cut*.05)) } else this.#note(this.stirs, {...h, t})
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
    this.left = Math.min(.2, this.left+dt*(this.act === 'floor' ? RAGE.clock*this.pace : this.state === 'lifted' ? 2 : 1))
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
  #flood() { // 부두를 넘은 물은 차와 가로등을 쓸어 가고 약한 이음을 끊는다. 큰 건물과 크레인은 내 손을 기다린다
    const {pack, homes} = this.ruin, {water} = this
    for (let i = (this.tick >> 1)%9; i < this.ruin.n; i += 9) if (this.ruin.held[i] && this.ruin.owner[i] < 0) {
      const x = pack.center[i*3], z = pack.center[i*3+2], f = water.push(x, z), home = pack.home[i]; if (f < 3.2 || home === EARTH) continue
      const k = water.cell(x, z), vx = clamp(water.vx[k]*1.6, -14, 14), vz = clamp(water.vz[k]*1.6, -14, 14)
      if (homes.get(home).length === 1) { if (f > 5) this.ruin.sweep(i, vx, vz) } else this.hit({x, y: pack.center[i*3+1], z, vx, vy: 1.5, vz, r: 7, power: Math.min(.95, .16+f*.055)*FLOOD(home)})
    }
  }
  #events(big) {
    for (const e of this.ruin.take()) {
      if (e.kind === 'smash') { this.#smash(e, big); continue }
      if (e.kind === 'splash') { const s = clamp(e.size*.6, 3, 11); this.water.slam(e.x, e.z, s, clamp(e.speed*.12*e.force*3, .4, 5)); if (this.#room(6)) this.art.puffs.splash(e.x, e.z, e.size, e.speed, this.open); this.say('splash', e.x, 0, e.z, .3+e.force*.7) }
      else {
        const low = e.kind === 'crash' && e.y < 9; if (this.#room(4)) this.art.puffs.dust(e.x, e.y, e.z, e.force, {count: Math.round((big ? 3 : 2)+e.force*3), low, bits: Math.round(2+e.force*7)}); if (e.force > .3 && this.#room(8)) this.art.puffs.sparks(e.x, e.y, e.z, Math.round(4+8*e.force), 11)
        if (e.kind === 'crack' && e.force > .35 && this.fires.length < 7 && e.y < 26 && Math.random() < .09) this.#burn(e.x, Math.max(2, e.y-2), e.z, 3.5+Math.random()*3, 26+Math.random()*14)
        this.say(e.kind === 'crash' ? 'crash' : 'crunch', e.x, e.y, e.z, .25+e.force*.75, .75+Math.random()*.4); if (e.kind === 'crack' && e.z < -104 && Math.random() < .4) this.say('glass', e.x, e.y, e.z, .3+e.force*.7, .85+Math.random()*.3)
      }
      if (e.kind === 'crack') this.#tank(e)
    }
  }
  // 던진 것이 부딪히는 순간. 첫 번째가 가장 크다
  #smash(e, big) {
    const k = e.first ? 1 : .5, {puffs} = this.art, inside = Math.abs(e.x) < 122 && Math.abs(e.z) < 157
    if (!inside) ; else if (e.wet) { this.water.slam(e.x, e.z, 8+e.size*.7, 3+4*k); puffs.crown(e.x, e.z, 6+e.size*.5, 13+12*k, {count: Math.round(8+8*k), mist: 5, drops: 22, free: this.open}); this.say('wave', e.x, 2, e.z, .5+.5*k) }
    else { puffs.dust(e.x, e.y, e.z, .5+.5*k, {count: Math.round((big ? 7 : 5)+7*k), low: e.y < 9, bits: Math.round(12+22*k)}); puffs.sparks(e.x, e.y, e.z, Math.round(10+16*k), 15); this.spot(e.x, e.y+3, e.z, 34, [1, .72, .42], 2.2*k, .5); this.say('crash', e.x, e.y, e.z, .7+.5*k, .72); if (e.first) { this.say('fist', e.x, e.y, e.z, .9, .7); if (e.z < -104) this.say('glass', e.x, e.y, e.z, 1.2, .9) } }
    if (!big && e.first) this.body?.pulse?.(2, .55, 130); this.#tank(e); const c = e.first && this.flying.get(e.own); if (c) { this.flying.delete(e.own); this.#land(c, e, siteAt(e.x, e.z)) }
  }
  #tank(e) { // 기름 탱크는 한 번만 터지고 오래 탄다
    for (const [i, t] of this.art.tanks.entries()) if (!this.blown.has(i) && Math.hypot(e.x-t.x, e.z-t.z) < 11 && e.y < 22) {
      this.blown.add(i); this.spot(t.x, 14, t.z, 150, [1, .55, .22], 9, 1.4); this.spot(t.x, 7, t.z, 75, [1, .45, .14], 2.6, 60, true)
      this.art.puffs.boom(t.x, 7, t.z, 17); this.#burn(t.x, 3, t.z, 13, 58); this.say('boom', t.x, 8, t.z, 1); this.shake?.(.8)
      const again = {x: t.x, y: 8, z: t.z, vy: 16, r: 17, power: 1.3}; this.later.push({wait: 4, b: again})
    }
  }
  // 먼지와 물보라가 한꺼번에 몰리면 나중 것을 거른다. 0.1초마다 그릴 몫이 찬다
  #room(cost) { this.purse = Math.min(60, (this.purse ?? 60)+(this.clock-(this.purseAt ?? 0))*170); this.purseAt = this.clock; if (this.purse < cost) return false; this.purse -= cost; return true }
  #burn(x, y, z, size, life) { this.fires.push({x, y, z, size, until: this.clock+life, next: 0}); this.art.puffs.flame(x, y, z, size, life) }
  #glow(dt) {
    this.fires = this.fires.filter(f => { if (this.clock > f.next) { f.next = this.clock+.42+Math.random()*.2; this.art.puffs.smoke(f.x, f.y+f.size*.7, f.z, f.size) } return this.clock < f.until-2 })
    const keep = []
    for (const s of this.spots) { s.age += dt; if (s.age < s.life) keep.push(s) }
    this.spots = keep
    const now = keep.map(s => ({s, p: s.power*(s.fire ? (.75+.35*Math.sin(s.age*13+s.x)*Math.sin(s.age*7.3))*Math.min(1, (s.life-s.age)/8) : Math.exp(-s.age*3.4))}))
    if (this.act !== 'face') SITES.forEach((s, i) => { if (this.crowd.sites[i].lost < s.people && this.alarm) now.push({s: {x: s.x, y: 9, z: s.z, reach: 46, color: [1, .12, .06]}, p: .55*this.alarm*Math.max(0, Math.sin(this.clock*2.2+i*1.7))**3*shared.uPower.value}) })
    now.sort((a, b) => b.p-a.p); const warm = this.#cabin(); if (warm) now.unshift(warm) // 선실 불빛은 늘 첫 자리에 둔다. 다른 불과 자리를 바꿔 앉으면 되감을 때 배를 따라 이어지지 않는다
    for (let i = 0; i < LIGHTS; i++) { const n = now[i]; if (n) { shared.uSpot.value[i].set(n.s.x, n.s.y, n.s.z, n.s.reach); shared.uGlow.value[i].setRGB(...n.s.color).multiplyScalar(n.p) } else shared.uGlow.value[i].setScalar(0) }
  }
  // 정전이 되면 배의 선실 불빛이 둘레를 물들인다. 손 위에서는 손바닥과 소매에, 물 위에서는 물낯에 번져 배가 그 자리에 있다는 것이 보인다
  #cabin() {
    const t = this.st, toy = this.state === 'link', on = {hush: smooth(t, .3, 2.4), held: this.ember+(1-this.ember)*smooth(t, 0, 1.2), dive: 1-smooth(t, .5, 2), link: smooth(t, .6, 1.8), after: 1, drain: 1, shade: 1-smooth(t, .5, 3)}[this.state]; if (!on) return null
    const at = V(0, 2.2, 2.2); if (toy) at.applyMatrix4(this.art.toy.at); else at.applyQuaternion(this.boat.q).add(this.boat.p); return {s: {x: at.x, y: at.y, z: at.z, reach: toy ? 34/GROW : clamp((this.boat.p.y-DECK)*1.1, 14, 34), color: CABIN}, p: 1.9*on} // 들린 높이만큼만 닿는다. 공중의 불빛이 물낯에 닿으면 점점이 흩어져 비친다
  }
  frame(dt, body) {
    dt = Math.min(dt, .05); this.dt = dt; this.st += dt; this.frameNo++; this.body = body
    if (this.state === 'wait') { if (body.head[1] > .3 && (this.hooks.ready?.(this.st) ?? true)) this.begin(body.head); else return }
    this.#sense(body, dt); this.#stand(dt); this[this.state](dt, body); this.#sway(dt)
    const deck = this.act !== 'floor', s = this.state; this.world.matrix.copy(deck ? this.deck : s === 'dive' ? this.flight : this.room); this.world.matrixWorldNeedsUpdate = true
    this.toHarbor.copy(this.world.matrix).invert()
    const eye = V(body.head[0], body.head[1], body.head[2]).applyMatrix4(this.toHarbor); shared.uEye.value.copy(eye)
    const run = s === 'rewind' ? 0 : dt*(deck ? 1 : RAGE.clock*this.pace); this.clock += run; shared.uTime.value = this.clock; this.art.puffs.tick(this.clock)
    if (s === 'after' || s === 'drain' || s === 'shade' || s === 'rest') this.water.step(run); else if (s !== 'rewind') { this.#turn(dt); this.#grips(dt) }
    this.harbor.warm(s === 'rage' ? this.near : s === 'storm' ? this.#seen() : [], dt); if (s === 'storm') this.#passing(body)
    if (s !== 'rewind') { this.#glow(run); this.sea.sync(run); this.harbor.sync(this.left/TICK) } this.art.puffs.show(this.clock, eye, V(0, 0, -1).applyQuaternion(new THREE.Quaternion(...body.head.subarray(3, 7))).transformDirection(this.toHarbor), deck ? 1 : .4); this.#candle()
    shared.uFlash.value *= Math.exp(-dt*7); const quiet = s === 'drain' || s === 'shade' || s === 'rest'; this.dim += ((s === 'dive' ? 1 : quiet ? 0 : s === 'hush' || s === 'held' ? .8 : .62*(this.mood ?? 1))-this.dim)*Math.min(1, dt*(s === 'dive' ? 3.2 : s === 'rise' && this.st < 1.2 ? 0 : 1.3)); if (!deck) this.#fill()
    if (deck) this.#sky(1)
    // 비는 멎기도 하고 하늘로 거슬러 오르기도 한다
    const rate = s === 'rewind' ? this.rain || 0 : s === 'storm' ? smooth(this.st, 0, 1.8) : deck ? 1 : RAGE.clock*this.pace, r = this.art.rain.uniforms; this.fall += dt*rate; r.uFall.value = this.fall; r.uLong.value = deck ? clamp(Math.abs(rate), .5, 1.3) : 1
    this.#people(run); this.#boat(dt, body, eye); this.#hands(body, deck)
    if (deck) r.uMid.value.copy(eye).add(V(0, 1.5, 0)); tidy()
  }
  // 키는 지금까지 가장 높았던 눈높이로 잰다. 앉아서 시작하고 일어서도 거인의 발이 물 위에 뜨지 않는다
  #stand(dt) { const to = clamp(this.local.head[1]/1.62, .6, 1.2); if (to > this.tall && ['rise', 'rage', 'hush', 'held', 'link'].includes(this.state)) this.tall += (to-this.tall)*(1-Math.exp(-dt*3)) }
  #people(run) { this.folk.step(this.clock, run, this.state === 'rewind' ? ground : (x, z) => Math.max(ground(x, z), this.water.level(x, z)*.6)) }
  // ── 1막
  rise() {
    const f = clamp(this.st/3.4, 0, 1); if (!this.marks.rise) { this.marks.rise = true; this.sound.at('rise', null, 1, 1, 'floor') } if (this.st > 1.62 && !this.marks.power) { this.marks.power = true; this.say('power', 0, 24, -118) }
    this.veil = 0; this.sea.uniforms.uOpen.value = smooth(this.st, 0, 2.6)*1.15; this.sea.uniforms.uWall.value = 1-smooth(this.st, 1.9, 3); this.#sink(DEEP*(1-smooth(f, .12, 1))); this.folk.uniforms.uGrow.value = f > .97 ? 2.2 : 0
    if (this.frameNo%5 === 0 && f < .95) { const s = SITES[this.frameNo%SITES.length], a = this.frameNo*2.4, x = s.x*.8+Math.cos(a)*9, z = s.z+Math.sin(a)*9; if (this.sea.uniforms.uOpen.value*245-Math.hypot(x, z+20) > 30) this.art.puffs.crown(x, z, 3, 6+Math.random()*5, {count: 3, mist: 2, drops: 4}) } // 물이 이미 번진 자리에서만 튄다(sea.mjs의 lead). 마른 마루에서 물보라가 솟지 않는다
    shared.uPower.value = smooth(this.st, 1.7, 3.6)*(Math.sin(this.st*40) > -.6 || this.st > 3 ? 1 : .3)
    if (this.st > 3.6) { shared.uPower.value = 1; this.#go('rage') }
  }
  rage(dt, body) {
    this.marks.tick0 ??= this.tick+this.left/TICK-this.t*RAGE.clock/TICK; this.t += dt; this.alarm = this.blows.length ? Math.min(1, (this.alarm || 0)+dt) : 0
    if (this.track.add(this.t, this.local.head, [0, 1].map(k => this.local.on[k] && !this.move[k].stale ? this.local.hands[k] : null))) this.#remember()
    if (this.state === 'rage') {
      for (const k of [0, 1]) this.#touch(k, body)
      const share = this.ruin.share(); shared.uPower.value = 1-.75*smooth(share, .2, .6)
      this.art.rain.uniforms.uAmount.value = smooth(this.t, 22, 34)*.8; this.#fly(dt, body)
      const last = this.grip.some(g => g) || !this.blows.length ? this.t : this.blows[this.blows.length-1].t, calm = this.t-last; if (this.t > RAGE.most || (this.t > RAGE.least && calm > (share > .55 ? 1.5 : RAGE.lull))) { // 쥐고 겨누는 동안은 멈춘 것이 아니다
        this.grip.forEach((g, k) => { if (g) this.#let(k, V(), body) }); this.near = [null, null]; this.sound.at('off', null, 1, 1, 'floor'); this.#go('hush') }
    } else if (!this.heli.gone) this.#fly(dt, body)
  }
  // 그 순간의 숫자들: 항구 시각, 전기, 비, 배의 자리 셋과 회전 넷, 헬리콥터가 보이는지와 자리와 회전, 불빛 다섯
  #remember() {
    const n = this.now, h = this.art.heli, q = new THREE.Quaternion(), p = V(), s = V(); n[0] = this.clock; n[1] = shared.uPower.value; n[2] = this.art.rain.uniforms.uAmount.value; this.boat.p.toArray(n, 3); this.boat.q.toArray(n, 6)
    h.at.decompose(p, q, s); n[10] = h.mesh.visible ? 1 : 0; p.toArray(n, 11); q.toArray(n, 14); for (let i = 0; i < LIGHTS; i++) { shared.uSpot.value[i].toArray(n, 18+i*7); shared.uGlow.value[i].toArray(n, 22+i*7) }
    this.memory.add(this.t, this.ruin.view, this.sea.tall, this.sea.film, n)
  }
  hush(dt, body) { // 모두 꺼지고 작은 불빛 하나만 나를 비춘다
    const grab = k => { this.ember = smooth(this.st, .3, 2.4); this.boat.hand = k; this.marks.grab = this.t; body.pulse?.(k, .4, 60); this.say('lift', this.boat.p.x, this.boat.p.y, this.boat.p.z); this.#go('held') }
    this.rage(dt, body); shared.uPower.value *= Math.exp(-dt*1.4); this.alarm = Math.max(0, this.alarm-dt)
    this.move.forEach((m, k) => {
      if (!m.p || this.boat.hand >= 0 || this.st < 1.2) return // 손이 이미 배 곁에 있어도, 꺼진 도시에서 작은 불빛 하나가 나를 비추는 것을 먼저 본다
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
    if (!lost || !b.hold) b.real = this.move[k].gone > 1 ? new Float32Array(HAND-1) : H.slice() // 안 보인 지 오래된 자리에서는 끌고 오지 않는다
    b.hold = clamp((b.hold || 0)+(lost ? dt : -dt)/.6, 0, 1); if (!b.hold) return
    const f = V(0, 0, -1).applyQuaternion(new THREE.Quaternion(...L.head.subarray(3, 7))), a = Math.atan2(-f.x, -f.z), g = pose(this.bones[k], [0, 0, 0], mul([0, Math.sin(a/2), 0, Math.cos(a/2)], [0, 0, 1, 0]), .28), c = palm(g), to = [b.p.x/GROW-c[0], b.p.y/GROW-.065-c[1], b.p.z/GROW-c[2]], seen = b.real[76] || b.real[73] || b.real[74] || b.real[75]
    for (let j = 0; j < 25; j++) { for (let i = 0; i < 3; i++) g[j*7+i] += to[i]; blend(b.real, g, seen ? smooth(b.hold, 0, 1) : 1, H, j*7) }
    L.on[k] = true
  }
  held(dt, body) {
    this.#carry(dt); this.rage(dt, body); shared.uPower.value *= Math.exp(-dt*1.4)
    const eye = V(...this.local.head.subarray(0, 3)), d = eye.distanceTo(this.boat.p.clone().divideScalar(GROW))
    if (!this.marks.face && ((d < .5 && this.st > 1.1) || this.st > 9)) { this.marks.face = this.t; this.look = 0 }
    if (this.marks.face) { this.look += dt; if (this.look > PASS.look) this.#leave(body) }
  }
  // 여기서부터 내 손은 거인의 손이 된다. 지금 이 순간의 손과 배를 그대로 물려준다
  #leave(body) {
    const b = this.boat, L = this.local; this.marks.leave = this.t; this.scar = this.ruin.pose.slice(); this.heldRow = this.#whole().slice(); this.heldRow[0] = this.t; this.holdBoat = {p: b.p.clone(), q: b.q.clone(), hand: b.hand}; this.lampHand = b.hand; const h = handOf(this.heldRow, b.hand), H = L.head; const way = Math.atan2(-(b.p.x/GROW-H[0]), -(b.p.z/GROW-H[2])); this.cup = {hand: h.slice(), yaw: inward(heading(h, way), way, b.hand)}
    this.book = plan(this.track, this.blows, this.marks, this.stirs); this.giant = new Giant(this.track, this.book); this.big.set(this.heldRow)
    const at = V(...body.head.subarray(0, 3)); this.fly = {at, from: at.clone().applyMatrix4(this.room.clone().invert()), me: V(b.p.x, b.p.y+Math.max(L.head[1], 1.2*this.tall), b.p.z)}; this.flight.copy(this.room); this.sound.at('plunge', null, 1, 1, 'floor'); this.#go('dive')
  }
  // 세상이 눈을 가운데 두고 실물 크기로 자라는 동안 배로 날아간다. 자라는 것은 보이지 않고 깊이로만 느껴진다
  dive(dt, body) {
    const s = this.st, f = this.fly, g = GROW**smooth(s, 0, 3.6), off = f.from.clone().sub(f.me), far = off.length(), h = f.me.clone().addScaledVector(off, (1.5/far)**smooth(s, .8, PASS.dive))
    this.flight.compose(f.at, new THREE.Quaternion().setFromAxisAngle(up, this.yaw), V(g/GROW, g/GROW, g/GROW)).multiply(new THREE.Matrix4().makeTranslation(-h.x, -h.y, -h.z)); this.grown = g
    this.pace = 1-smooth(s, 0, 2.8); this.#mood(smooth(s, .5, 4.2)); this.flash = smooth(s, PASS.dive-1.1, PASS.dive-.08); shared.uPower.value *= Math.exp(-dt)
    if (s < PASS.dive) return
    this.boat.p.copy(this.holdBoat.p); this.boat.q.copy(this.holdBoat.q); this.aim.set(0, 0, -1).applyQuaternion(this.boat.q); this.pace = 1; this.#board(body); this.sea.uniforms.uOpen.value = 1.4; this.folk.uniforms.uGrow.value = 1; this.art.rain.uniforms.uAmount.value = 1
    this.tau = this.marks.leave; this.back = this.heard = null; this.rain = 0; this.heldRow = lean(withHand(this.heldRow, this.holdBoat.hand, this.#under(this.holdBoat.p)), this.holdBoat.hand, this.tall, .48, cradle(this.heldRow, this.holdBoat.hand), 1, bow(this.holdBoat.q)); this.blur = 0; this.big.set(this.heldRow); this.#show('deck'); this.#go('rewind')
  }
  // 누구나 거인과 마주 본다. 배를 눈높이까지 들었거나 들여다보려고 고개를 숙였으면 뱃머리가 얼굴을 가리고, 가슴께로 당겼으면 얼굴이 머리 바로 위로 간다. 배와 손은 그때 그대로 두고, 얼굴만 모자라거나 넘치는 만큼 옮긴다
  // me: 갑판에 선 내 눈(방 미터), calm: 가까이서 목을 젖히지 않게 하는 몫, close: 얼굴이 내 앞까지 다가온 몫
  #meet(row, me, calm = 1, close = 0) {
    const k = this.holdBoat.hand, O = 9+(1-k)*HAND, free = 1-cradle(row, k), [u, v] = bow(this.holdBoat.q), d = [1, 2, 3].map((j, i) => row[j]-me[i]), was = [...d]
    const back = over(.24*Math.max(1, this.tall)-d[0]*u-d[2]*v)*calm; d[0] += u*back; d[2] += v*back // 얼굴은 늘 뱃머리 쪽에 있다
    const flat = Math.hypot(d[0], d[2]); d[1] -= over(d[1]-.58*flat)*calm; d[1] += over(.24*flat-d[1])
    for (let j = 0; j < 25; j++) for (let i = 0; i < 3; i++) row[O+j*7+i] += (d[i]-was[i])*free
    const near = 1+(Math.min(1, Math.max(.25, .28*this.tall)/Math.hypot(...d))-1)*close; d.forEach((v, i) => { row[1+i] = me[i]+v*near })
  }
  // 배 밑을 받친 거인의 손. 내가 쥐었던 손 모양이 남아 있다
  #under(p, dy = 0, back = 0, more) { const {hand: k} = this.holdBoat, {hand, yaw} = this.cup; return tray(this.bones[k], k, [p.x/GROW+Math.sin(yaw)*back, p.y/GROW-.065+dy, p.z/GROW+Math.cos(yaw)*back], yaw, {hand, ...more}) }
  // 갑판이 손님 발밑에 오고 뱃머리(거인 쪽)가 손님이 보던 쪽에 오게 세상을 놓는다
  #board(body) { const f = V(0, 0, -1).applyQuaternion(new THREE.Quaternion(...body.head.subarray(3, 7))); Object.assign(this.seat, {x: body.head[0], z: body.head[2], yaw: Math.atan2(-f.x, -f.z)}); this.#ride() }
  #ride() { const q = new THREE.Quaternion().setFromAxisAngle(up, this.seat.yaw).multiply(this.boat.q.clone().invert()), p = this.boat.p.clone().applyQuaternion(q); this.deck.compose(V(this.seat.x-p.x, -p.y, this.seat.z-p.z), q, V(1, 1, 1)) }
  // 거인이 된 나의 손바닥 위에서 시간이 멎었다가 거꾸로 흐른다. 비가 하늘로 오르고 무너진 항구가 되살아난다
  rewind(dt, body) {
    const s = this.st, m = this.memory, b = this.boat, n = this.now, from = Math.max(0, this.marks.grab-.35), was = this.tau, where = t => V().fromArray(m.moment(t, this.then), 3); let done = false
    this.flash = 1-smooth(s, .15, 2); this.lampLight(body, dt, false)
    if (this.back === null) { // 손바닥에서 물까지는 배가 움직이는 빠르기를 묶고, 가만히 들고 있던 때는 빨리 지난다
      if (s > PASS.still) { let step = dt*3*smooth(s, PASS.still, PASS.still+1.6); const here = where(this.tau); for (let i = 0; i < 10 && here.distanceTo(where(this.tau-step)) > 16*dt; i++) step *= .6; this.tau = Math.max(from, this.tau-step); if (this.tau <= from) this.back = s }
    } else { const u = clamp((s-this.back-.3)/clamp(4.4+from*.045, 5.4, 7.6), 0, 1); this.tau = from*(1-u*u*u*(u*(6*u-15)+10)); done = u >= 1; this.gloom = smooth(u, .45, .92) }
    const speed = (was-this.tau)/Math.max(dt, .001); this.rate = speed; this.art.puffs.uniforms.uRush.value = Math.min(6, speed*RAGE.clock*.22); this.rain = -Math.min(2.4, speed*.22+(s > PASS.still ? .25 : 0))
    m.moment(this.tau, n, [6, 14], LAMPS, cabin); this.clock = n[0]; shared.uPower.value = n[1]; m.recall(this.tau, this.ruin.view); this.harbor.paint(); m.tide(this.tau, this.sea.tall, this.froth); this.sea.recall(this.froth, dt)
    for (let i = 0; i < LIGHTS; i++) { shared.uSpot.value[i].fromArray(n, 18+i*7); shared.uGlow.value[i].fromArray(n, 22+i*7) }
    const h = this.art.heli; h.mesh.visible = n[10] > .5; if (h.mesh.visible) h.at.compose(V().fromArray(n, 11), new THREE.Quaternion().fromArray(n, 14), V(1.25, 1.25, 1.25))
    // 되돌아가는 손길마다 흩어진 것이 제자리에 물리는 소리가 난다. 한꺼번에 지나가면 가장 컸던 것 하나만 들린다
    if (this.back !== null && s > (this.heard?.s ?? 0)) { const now = this.tau, since = this.heard?.tau ?? was; let top = null; for (const o of this.blows) if (o.t <= since && o.t > now && !(top && top.weight >= o.weight)) top = o; this.heard = {s: s+.16, tau: now}; if (top) this.say('undo', top.x, top.y, top.z, Math.min(1, .4+top.weight*.05), .85+Math.random()*.3) }
    // 거인의 몸짓은 앞뒤를 섞어 천천히 흔들리고, 끝에 가서는 첫 휘두름을 앞둔 자세로 돌아간다. 섞는 폭이 갑자기 줄면 고개가 움찔하므로 천천히 바꾼다
    this.blur += (Math.min(3.2, speed*.3)-this.blur)*(1-Math.exp(-dt/.4)); const a0 = this.book.parts[0].a, r = soft(this.track, this.tau, this.blur, this.big); mix(r, this.track.sample(a0, this.tmp[1]), this.back === null ? 0 : 1-smooth(this.tau, 0, Math.min(6, from)), r)
    const to = V().fromArray(n, 3), q = new THREE.Quaternion().fromArray(n, 6)
    if (this.back !== null) { to.y = DECK+(to.y-DECK)*.12; const p = this.track.sample(a0, this.tmp[1]); q.slerp(facing(V(BOAT.x, 0, BOAT.z), V(p[1]*GROW, 0, p[3]*GROW)), smooth(s, this.back, this.back+4)) }
    b.p.lerp(to, 1-Math.exp(-dt/(this.back === null ? .14 : .4))); b.q.slerp(q, 1-Math.exp(-dt/.55)); this.#ride()
    // 배를 든 손은 언제나 배 밑에 있다. 배를 물에 띄우면 물밑으로 빠져나가 그때의 몸짓으로 돌아간다
    const k = this.holdBoat.hand, w = this.back === null ? 0 : s-this.back, me = [b.p.x/GROW, b.p.y/GROW+.026, b.p.z/GROW], calm = 1-smooth(s, PASS.still, PASS.still+2)
    if (w < 3.6) { const held = lean(withHand(r, k, this.#under(b.p, -.24*smooth(w, 0, 1.3), .34*smooth(w, .4, 1.9))), k, this.tall, .46, cradle(r, k), 1, bow(b.q)); glide(held, r, smooth(w, 1.3, 3.6), r) }
    this.#meet(r, me, calm); this.#watch(r, me, .7, .12, calm) // 시간이 멎은 동안에는 손바닥 위의 나를 본다
    if (done) this.#dawn()
  }
  // 아무 일도 없던 항구. 이제 내가 한 일이 내게 온다
  #dawn() {
    this.#port(); for (const {blow: b, guard} of this.book.cues) if (guard) this.ruin.keep.set(b.own, b.up)
    this.cue = this.fed = 0; this.part = -1; this.T = 0; const r = this.track.sample(this.book.parts[0].a), b = this.boat; b.hand = -1; b.v.set(0, 0, 0); b.p.set(BOAT.x, DECK, BOAT.z); b.q.copy(facing(b.p, V(r[1]*GROW, 0, r[3]*GROW)))
    this.#ride(); this.art.heli.mesh.visible = false; shared.uPower.value = 1; this.gloom = 1; this.lift = null; this.#go('storm')
  }
  storm(dt, body) {
    this.T += dt; const {book} = this, T = this.T; this.lampLight(body, dt)
    this.art.giant.uniforms.uEyes.value = 0 // 유리 너머의 눈은 얼굴을 마주하는 때까지 아껴 둔다
    // 거인은 어둠에 잠겨 있다가 번개가 칠 때 드러난다
    for (const [i, t] of [4.6, 4.95, 5.7].entries()) if (T > t && this.woke === i) { this.woke = i+1; shared.uFlash.value = i ? .8 : 1; if (!i) { this.say('thunder', 0, 90, 60, 1); body.pulse?.(2, .8, 500) } }
    this.gloom = 1-smooth(T, 5.2, 7); this.#surf(body)
    // 내가 쳐서 떨어뜨린 헬리콥터는 갑판에서도 머리 위로 떨어진다
    const when = beat(book, T).t, fall = when === null || !this.wreck.length || when > this.wreck[this.wreck.length-1].t ? null : this.wreck.filter(w => w.t <= when).pop(); this.art.heli.mesh.visible = !!fall; if (fall) this.art.heli.at.copy(fall.at)
    this.big.set(this.giant.at(T)); if (T >= book.reach) { this.art.heli.mesh.visible = false; this.#go('lifted') }
  }
  #surf(body) { // 거인이 친 물결이 뱃머리에 닿는다
    this.waves = this.waves.filter(w => {
      if (w.at > this.clock) return true
      const n = V(0, 0, -1).applyQuaternion(this.boat.q), s = V(-n.z, 0, n.x) // 뱃머리에서 부서지는 파도
      for (let i = -3; i <= 3; i++) { const x = this.boat.p.x+n.x*(6.4-Math.abs(i)*.3)+s.x*i*1.1, z = this.boat.p.z+n.z*(6.4-Math.abs(i)*.3)+s.z*i*1.1, a = Math.atan2(n.z+s.z*i*.3, n.x+s.x*i*.3); this.art.puffs.emit(0, x, -.4, z, 0, 0, 0, 1.5+Math.random()*.4, (3+5*w.force)*(.7+Math.random()*.5), {spin: a, turn: .25, alpha: .9, wait: Math.abs(i)*.03+Math.random()*.05}) }
      this.art.puffs.crown(this.boat.p.x+n.x*6, this.boat.p.z+n.z*6, 2.2, 3+3*w.force, {count: 0, mist: 3, drops: 18})
      this.heave = w.force; body.pulse?.(2, w.force, 380); this.say('hull', this.boat.p.x, 0, this.boat.p.z, w.force); return false
    })
  }
  #strike(c) { // 거인의 타격 하나. 휘두름마다 가장 센 것 하나만 사람과 파도를 부른다
    const b = c.blow; this.hit(b, false); if (b.kind === 'throw') { if (Math.hypot(...b.v) > HURL) this.flying.set(b.own, c); if (b.fast) this.body.pulse?.(2, .35, 120) } // 던진 것은 부딪힌 때에 친 것이 되고, 쥐거나 살며시 내려놓은 것은 아무도 다치게 하지 않는다
    else if (c.main && b.kind !== 'grab') this.#land(c, b)
  }
  #land(c, at, site = this.book.strokes[c.stroke].site) { // site: 정말로 닿은 자리. 던진 것이 도중에 막히면 겨눈 곳이 아니라 막힌 곳이다
    const s = this.book.strokes[c.stroke], gone = this.crowd.strike(site), far = Math.hypot(at.x-BOAT.x, at.z-BOAT.z)
    this.alarm = 1; this.say('fist', at.x, at.y, at.z, 1.2, .6); this.waves.push({at: this.clock+far/11, force: clamp(1.4-far/110, .25, 1)}); this.hooks.stroke?.({...s, site, ...gone})
    this.body.pulse?.(2, .7, 160); if (at.y > 25) shared.uFlash.value = .22
  }
  // 거인이 던진 것이 내 머리 위를 지난다. 소리도 그것을 따라 지나간다
  #seen() { const list = this.grip.map(g => g?.body.pieces); if (this.flying.size) for (const b of this.ruin.bodies.values()) if (this.flying.get(b.own)?.blow.fast) list.push(b.pieces); return list } // 거인이 쥔 것과 날아오는 것
  #passing(body) {
    for (const c of this.flying.values()) {
      let b = null; for (const o of this.ruin.bodies.values()) if (o.own === c.blow.own) { b = o; break }
      if (!b || b.still) { if ((c.gone = (c.gone || 0)+this.dt) > .5) this.flying.delete(c.blow.own); continue } if (!c.blow.fast) continue; const d = V(...b.p).distanceTo(shared.uEye.value); if (!c.voice && d < 95) c.voice = this.sound.at('whoosh', this.xr(...b.p), 1.5, 1, this.act) || {}
      if (c.voice?.positionX) this.sound.put(c.voice, ...this.xr(...b.p)); if (d < 52 && !c.over) { c.over = true; body.pulse?.(2, .6, 420); this.heave = Math.max(this.heave || 0, .4) }
    }
  }
  lampLight(body, dt, heard = true) {
    const k = this.local.on[this.lampHand] ? this.lampHand : this.local.on[1] ? 1 : 0, h = body.hands[k], b = this.boat.p; let at = V(b.x, b.y+1.1, b.z) // 손이 안 보이면 등불은 갑판에서 비추던 쪽을 그대로 비춘다
    if (h) { at = V(h[70], h[71], h[72]).applyMatrix4(this.toHarbor); if (!body.stale?.[k]) this.aim.lerp((body.ray?.[k] ? V(...body.ray[k]) : V(h[77]-h[0], h[78]-h[1], h[79]-h[2])).normalize().transformDirection(this.toHarbor), Math.min(1, dt*14)).normalize() }
    shared.uLampAt.value.copy(at).addScaledVector(this.aim, .12); shared.uLampTo.value.copy(this.aim); shared.uLamp.value = 1
    if (heard) for (const s of this.crowd.light(dt, at, this.aim)) { body.pulse?.(k, .3, 70); this.say('bell', s.x, 5, s.z, .8) }
  }
  // 물밑으로 든 손이 배를 떠서 얼굴 앞까지 올린다. 처음에 내가 그랬던 그대로다
  #scoop() {
    const k = this.holdBoat.hand, size = this.tall, start = this.track.sample(this.marks.grab, this.tmp[0]).slice(), p = V(BOAT.x, DECK, BOAT.z), way = Math.atan2(-(p.x/GROW-start[1]), -(p.z/GROW-start[3])); this.cup.yaw = inward(this.cup.yaw, way, k)
    const row = (reach, kneel, ...a) => lean(withHand(start, k, this.#under(p, ...a)), k, size, reach, 0, kneel), over = row(.5, 0, .36, .15, {roll: 1.75, keep: .2, curl: .2}), low = row(.46, .6, -.13, .15, {keep: .2, curl: .16}), under = row(.44, 1), top = this.#faceRow(0, new Float32Array(ROW))
    const c = palm(handOf(top, k)), h = this.holdBoat.p; return {k, over, low, under, top, off: [h.x/GROW-c[0], h.y/GROW-c[1], h.z/GROW-c[2]], q0: this.boat.q.clone(), q1: facing(h, V(top[1]*GROW, 0, top[3]*GROW)), done: 0}
  }
  lifted(dt, body) {
    this.grip.forEach((g, k) => { if (g) { this.grip[k] = null; this.ruin.hurl(g.body, {p: g.body.p, q: g.body.q, v: [0, 0, 0], w: [0, 0, 0]}) } })
    this.lampLight(body, dt); this.#surf(body); const s = this.st, b = this.boat, L = this.lift ??= this.#scoop(), {puffs} = this.art, [x, y] = this.tmp.slice(1), at = [1.6, 2.15, 2.9]
    this.T = Math.min(this.T+dt, this.book.closed); glide(this.giant.at(this.T), L.over, smooth(s, 0, 1.7), x); glide(x, L.low, smooth(s, 1.4, 2.4), y); glide(y, L.under, smooth(s, 2.3, 3.5), x); const e = smooth(s, 3.4, PASS.lift); glide(x, L.top, e, this.big)
    const c = palm(handOf(this.big, L.k)).map(v => v*GROW)
    if (L.done < 1 && s > at[0]+.35) { L.done = 1; this.water.slam(c[0], c[2], 11, 2.4); puffs.crown(c[0], c[2], 8, 17, {count: 14, mist: 7, drops: 30}); this.say('wave', c[0], 0, c[2], 1); this.waves.push({at: this.clock+.5, force: .9}); body.pulse?.(2, 1, 420) }
    if (L.done < 2 && s > at[2]) { L.done = 2; puffs.crown(b.p.x, b.p.z, 8.5, 9, {count: 12, mist: 6, drops: 26}); this.say('close', b.p.x, 3, b.p.z, 1); body.pulse?.(2, 1, 500); this.heave = .8 }
    this.sea.uniforms.uCalm.value.z = 9*(1-smooth(s, 2.7, 3.6)); this.sea.uniforms.uCalm.value.w = 34*(1-smooth(s, 2.7, 3.7))
    if (s > 3.4) { // 손과 배에서 물이 쏟아져 내린다
      b.p.set(c[0]+L.off[0]*GROW*e, c[1]+(.065*(1-e)+L.off[1]*e)*GROW, c[2]+L.off[2]*GROW*e); b.q.copy(L.q0).slerp(L.q1, smooth(s, 4, PASS.lift))
      if (s < 7.4 && this.frameNo%3 === 0) { const a = this.frameNo*2.4, w = 1-smooth(s, 5, 7.4), r = 6+Math.random()*2.5; puffs.emit(1, b.p.x+Math.cos(a)*r, b.p.y-4-Math.random()*3, b.p.z+Math.sin(a)*r, 0, -6-9*Math.random(), 0, 1.5, 2.2+2.6*w, {grow: 1.6, alpha: .5*w}); if (Math.random() < w) puffs.emit(7, b.p.x+Math.cos(a)*r, b.p.y-3, b.p.z+Math.sin(a)*r, 0, -4, 0, 1.6, .5, {alpha: .8}) }
      this.#ride()
    }
    if (s >= PASS.lift) { this.#show('face'); this.#ride(); this.#go('face') }
  }
  face(dt, body) {
    this.lampLight(body, dt); this.art.giant.uniforms.uEyes.value = smooth(this.st, .7, 3.2); this.#faceRow(this.st)
    if (this.st > PASS.face) { const h = this.local.on[this.holdBoat.hand] ? palm(this.local.hands[this.holdBoat.hand]) : null; this.high = Math.max(.8, h ? h[1] : 1.2); this.landed = null; this.lastPalm = h; this.lampHand = 1-this.holdBoat.hand; this.#go('link') } // 배를 든 손을 비우고 등불은 다른 손으로 옮긴다
  }
  // 배를 든 손은 멎어 있고 고개만 그때처럼 기울인다. 그러면서 유리에 비친 내가 보일 만큼 천천히 다가온다
  #faceRow(s, out = this.big) {
    const e = smooth(s, .3, 4.4), p = this.holdBoat.p, me = [p.x/GROW, p.y/GROW+.026, p.z/GROW]; out.set(this.giant.face(s)); out.set(this.heldRow.subarray(8), 8)
    this.#meet(out, me, 1, e); this.#watch(out, me, .5+.25*e, .12); return out
  }
  // 고개를 그 자리로 k만큼 돌린다. 갸웃한 만큼은 그대로 둔다
  // slack: 덜 돌아간 몫이 넘지 못하는 각(라디안). 배를 높이 들고 올려다봤거나 든 채로 돌아섰어도 눈이 마주치고, 작은 고갯짓만 그때처럼 남는다. part: 이 셈을 얹는 몫
  #watch(row, at, k, slack = Infinity, part = 1) {
    const [x, y, z] = [0, 1, 2].map(i => at[i]-row[1+i]), q = new THREE.Quaternion().fromArray(row, 4), was = new THREE.Euler().setFromQuaternion(q, 'YXZ')
    const to = new THREE.Quaternion().setFromEuler(new THREE.Euler(clamp(Math.atan2(y, Math.hypot(x, z)), -1, .4), Math.atan2(-x, -z), clamp(was.z, -.5, .5)*Math.cos(was.x), 'YXZ')); q.slerp(to, part*(1-(1-k)/(1+(1-k)*q.angleTo(to)/slack))).toArray(row, 4)
  }
  // 이제 거인은 지금의 나다. 내가 손을 들면 내가 올라가고, 내려놓으면 내가 내려진다
  link(dt, body) {
    this.lampLight(body, dt); const s = this.st, k = this.holdBoat.hand, L = this.local, b = this.boat, seen = L.on[k] && this.move[k].p; if (seen) this.lastPalm = palm(L.hands[k])
    const live = this.tmp[1]; live.set(this.#row())
    // 손을 허리께까지만 내려도 물에 닿는다. 가만히 있거나 손이 안 보이면 천천히 저절로 내려간다
    const sea = DECK/GROW-.065, p = this.lastPalm || [L.head[1] ? L.head[0] : 0, 1.2, L.head[2]-.4], foot = Math.max(.3, this.high-.55), y = p[1] >= this.high ? p[1] : Math.max(sea, sea+(p[1]-foot)*(this.high-sea)/(this.high-foot)), own = smooth(s, seen ? 8 : 3.5, seen ? 15 : 9), goal = [p[0], y+(sea-y)*own, p[2]]
    const way = Math.atan2(-(goal[0]-L.head[0]), -(goal[2]-L.head[2])), H = L.hands[k], near = this.#row()[8+(1-k)*HAND] ? 1-smooth(Math.hypot(...palm(L.hands[1-k]).map((v, i) => v-p[i])), .25, .55) : 0, O = 9+(1-k)*HAND
    for (let j = 0; j < 25; j++) for (let i = 0; i < 3; i++) live[O+j*7+i] += (goal[i]-p[i])*near // 배를 건드리는 다른 손은 배와의 사이를 지킨다
    live[8+k*HAND] = 1; live.set(tray(this.bones[k], k, goal, inward(seen ? heading(H, way) : this.cup.yaw, way, k), {hand: seen ? H : this.cup.hand, keep: .6}), 9+k*HAND); this.#dangle(lean(live, k, this.tall, .48, near, 1, bow(b.q))) // 안 보이는 다른 손은 숙인 몸에 늘어뜨린다
    this.#watch(live, [b.p.x/GROW, b.p.y/GROW+.02, b.p.z/GROW], .55) // 고개는 나를 따라 하면서도 반쯤은 나를 본다
    const want = glide(this.#faceRow(PASS.face+s, this.tmp[2]), live, smooth(s, 0, 2.6), live), a = palm(handOf(this.big, k)), c = palm(handOf(want, k)), far = Math.hypot(c[0]-a[0], c[1]-a[1], c[2]-a[2])*GROW
    glide(this.big, want, Math.min(1-Math.exp(-dt/.3), far > .01 ? 21*dt/far : 1), this.big); const q = palm(handOf(this.big, k)), o = this.lift.off, w = smooth(s, 0, 2.6)
    b.p.set((q[0]+o[0]*(1-w))*GROW, (q[1]+o[1]*(1-w)+.065*w)*GROW, (q[2]+o[2]*(1-w))*GROW); b.q.slerp(facing(b.p, V(this.big[1]*GROW, 0, this.big[3]*GROW)), 1-Math.exp(-dt*.3)); this.#ride()
    this.#toy(s, body)
    if (this.landed === null && s > 3 && b.p.y < DECK+1.1) { this.landed = s; this.art.puffs.crown(b.p.x, b.p.z, 7, 4.5, {count: 9, mist: 5, drops: 10}); this.say('splash', b.p.x, 0, b.p.z, .7); body.pulse?.(2, .5, 300); this.heave = .5 }
    if (this.landed !== null) { this.flash = smooth(s-this.landed, 1.1, 2.5); if (s-this.landed > 2.7) this.#home() }
  }
  // 내 손바닥 위에도 같은 배와 같은 내가 있다. 다른 손으로 건드리면 하늘에서 내 손가락이 내려온다
  #toy(s, body) {
    const k = this.holdBoat.hand, L = this.local, h = L.on[k] ? L.hands[k] : null, c = this.lastPalm || [0, 1.2, -.4], n = h ? spin([h[73], h[74], h[75], h[76]], [0, -1, 0]) : [0, 1, 0], up2 = n[1] > .1 ? n : [0, 1, 0], a = this.art, big = smooth(s, .5, 1.6)
    const p = V((c[0]+up2[0]*.065)*GROW, (c[1]+up2[1]*.065)*GROW, (c[2]+up2[2]*.065)*GROW), q = facing(p, V(L.head[0]*GROW, 0, L.head[2]*GROW)); this.toy = {p, q}
    a.toy.mesh.visible = big > .01; a.toy.at.copy(this.deck).invert().multiply(this.room).multiply(new THREE.Matrix4().compose(p, q, V(big, big, big))); this.#little(a.toy.at, this.dt)
    a.tiny.mesh.visible = a.toy.mesh.visible; this.#above([a.toy, a.tiny, ...a.tinyHands], this.flash > 0)
    const o = L.on[1-k] ? L.hands[1-k] : null; if (o && s > 1.5) { const d = Math.min(...[4, 9, 14].map(j => Math.hypot(o[j*7]*GROW-p.x, (o[j*7+1]-.03)*GROW-p.y, o[j*7+2]*GROW-p.z)))/GROW; if (d < .085 && !(this.poke > s)) { this.poke = s+.9; this.heave = 1; body.pulse?.(2, 1, 260); this.say('hull', this.boat.p.x, 2, this.boat.p.z, 1) } }
  }
  #above(list, on) { for (const o of list) { o.mesh.material.transparent = on; o.mesh.renderOrder = on ? 1001 : 0 } } // 세상이 하얗게 번지는 동안에도 손 위의 배는 남는다
  // ── 다시 내 방
  #home() {
    this.kept = this.crowd.alive; this.ruin.pose.set(this.scar); this.ruin.bodies.clear(); this.ruin.dirty = true; this.water.calm(); this.sea.calm(); this.spots = []; this.fires = []; this.alarm = this.gloom = 0; this.art.puffs.clear(); this.poke = this.art.face.uniforms.uMe.value.w = 0
    this.folk.uniforms.uGrow.value = 2.2; shared.uPower.value = .12; this.art.rain.uniforms.uAmount.value = 0; const a = this.art, b = this.boat; b.hand = -1; b.p.copy(this.toy.p); b.q.copy(this.toy.q); this.from = b.p.clone(); this.#show('floor'); this.#above([a.toy], false); this.#above([a.boat, a.tiny, ...a.tinyHands], true); this.dim = 1; this.#go('after')
  }
  after() { // 이제 이 작은 불빛이 누구인지 안다. 배는 내 손에서 물로 천천히 내려앉는다
    const s = this.st, b = this.boat, a = this.art, e = smooth(s, 1.5, 4.8), y = DECK+clamp(this.water.level(BOAT.x, BOAT.z), -4, 6); this.flash = 1-smooth(s, .1, 1.9); if (s > 2 && a.boat.mesh.renderOrder) this.#above([a.boat, a.tiny, ...a.tinyHands], false)
    b.p.set(this.from.x+(BOAT.x-this.from.x)*e, this.from.y+(y-this.from.y)*e, this.from.z+(BOAT.z-this.from.z)*e)
    if (s > 12.8) this.#go('drain')
  }
  // 물이 배 쪽으로 물러가며 얇아지고, 마른 바닥에 작은 배 하나만 기우뚱하게 남는다
  drain() {
    const s = this.st, w = this.sea.uniforms; if (!this.marks.drain) { this.marks.drain = true; this.say('drain', BOAT.x, 2, BOAT.z) }
    w.uPool.value.set(BOAT.x, BOAT.z); w.uOpen.value = .95*(1-smooth(s, 0, 5.2)); w.uFilm.value = smooth(s, .2, 3.4); w.uWall.value = smooth(s, 0, 1.5); this.#sink(DEEP*smooth(s, 0, 5)); this.folk.uniforms.uGrow.value = 2.2*(1-smooth(s, .5, 3)); this.boat.ground = smooth(s, 3.4, 5)
    if (s > 6) { w.uOpen.value = 0; this.hooks.end?.({alive: this.kept, all: this.crowd.all}); this.#go('shade') }
  }
  // 아주 큰 손의 그림자가 내 방으로 들어와 그 배를 집어 천장 너머로 데려간다. 손은 끝내 보이지 않는다
  shade(dt, body) {
    const u = this.art.dim.material.uniforms, s = this.st, b = this.boat, e = smooth(s, .2, 3.6), g = smooth(s, 5, 8.2), wide = 1.5*(1+.7*g), turn = this.yaw-1.35+.3*e, to = V(BOAT.x, 0, BOAT.z).applyMatrix4(this.room), out = 3.9*(1-e)+.5*g, reach = .36*wide+out, x = Math.sin(turn), z = Math.cos(turn)
    u.uShade.value = .78*smooth(s, .2, 1.4)*(1-smooth(s, 6, 8.2)); u.uFrom.value.set(...body.head.subarray(0, 3)); u.uHand.value.set(to.x-x*reach, to.z-z*reach, turn, wide); u.uCurl.value = smooth(s, 3.7, 4.8)
    if (s > .5 && !this.dread) { this.dread = true; this.say('close', b.p.x, 120, b.p.z, .9, .5); body.pulse?.(2, .3, 900) }
    if (s > 4.7 && !this.taken) { this.taken = true; this.say('lift', b.p.x, 4, b.p.z, 1, .7); body.pulse?.(2, .7, 180) }
    const up1 = smooth(s, 4.7, 8.6); b.p.y = this.lying+190*up1*up1+Math.sin(s*7)*.5*smooth(s, 4.7, 5.2)*(1-up1); b.ground = 1-smooth(s, 4.7, 5.4)
    if (s > 8.6) { u.uShade.value = 0; this.dread = this.taken = false; this.#go('rest') }
  }
  rest(dt, body) { this.art.boat.mesh.visible = this.art.tiny.mesh.visible = false; shared.uLamp.value = 0; if (this.st > 6 && this.move.some(m => m.p && m.v.y < -1.4)) { this.begin(body.head); this.#sense({...body, hands: [null, null]}, dt) } } // 판을 연 손짓은 앞 판의 것이다. 새 판은 다음 장에 보이는 손부터 읽는다
  #fly(dt, body) { // 무릎께를 맴돌며 손을 귀찮게 하는 헬리콥터
    const h = this.heli, a = this.art.heli, leave = this.state !== 'rage'; if (h.gone || (leave && !h.down && h.p.y > 170)) { a.mesh.visible = false; return } a.mesh.visible = this.t > 5
    if (this.t < 5) return
    h.a += dt*1.15; const near = this.move.filter(m => m.p && !m.calm).sort((x, y) => x.p.distanceTo(h.p.clone().divideScalar(GROW))-y.p.distanceTo(h.p.clone().divideScalar(GROW)))[0]
    if (!h.down) {
      const goal = leave ? V(h.p.x*1.6, 240, h.p.z-140) : V(Math.cos(h.a)*34+this.local.head[0]*GROW, 38+Math.sin(h.a*1.7)*7, Math.sin(h.a)*30-14+this.local.head[2]*GROW); h.v.lerp(goal.sub(h.p).multiplyScalar(1.5), dt*2.4); h.p.addScaledVector(h.v, dt)
      if (!leave && near && near.p.distanceTo(h.p.clone().divideScalar(GROW)) < .12 && near.v.length() > .5) { h.down = this.t; h.by = this.move.indexOf(near); h.v.copy(near.v).multiplyScalar(55); this.say('crunch', h.p.x, h.p.y, h.p.z, .9, 1.4); this.spot(h.p.x, h.p.y, h.p.z, 60, [1, .6, .3], 4, .8); body.pulse?.(this.move.indexOf(near), .6, 60) }
    } else { h.v.y -= 60*dt; h.p.addScaledVector(h.v, dt); if (h.p.y < 0 || this.t-h.down > 3) { 
      h.gone = true; const {x, z} = h.p, wet = ground(x, z) < 0, b = wet ? {kind: 'slam', x, y: 0, z, r: 6, power: 2} : {kind: 'hit', x, y: 4, z, vy: -10, r: 9, power: .9}, cut = this.hit(b, true) // 떨어진 헬리콥터도 내가 부순 것이다
      if (cut || wet) this.#note(this.blows, {...b, t: this.t, hand: h.by, weight: 2+cut*.6}); else this.#note(this.stirs, {...b, t: this.t}) } }
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(clamp(h.v.length()*.004, 0, .4)+(h.down ? (this.t-h.down)*8 : 0), Math.atan2(-h.v.x, -h.v.z), (h.down ? this.t*9 : clamp(h.v.x*.004, -.3, .3)), 'YXZ')); a.at.compose(h.p, q, V(1.25, 1.25, 1.25)); if (h.down) this.wreck.push({t: this.t, at: a.at.clone()})
  }
  #boat(dt, body, eye) {
    const b = this.boat, floor = this.act === 'floor', state = this.state
    b.lost = b.hand >= 0 && !this.move[b.hand].p ? (b.lost || 0)+dt : 0
    if (floor && b.hand >= 0 && state !== 'dive') { // 손바닥 위로 살짝 떠서 얼굴을 본다. 손을 놓치면 그 자리에 떠 있다가 눈앞으로 온다
      const H = this.local.hands[b.hand], h = this.local.head; let goal = b.p
      if (!b.lost) { const n = spin([H[73], H[74], H[75], H[76]], [0, -1, 0]), lift = n[1] > .1 ? n : [0, 1, 0]; goal = V(...palm(H)).add(V(...lift).multiplyScalar(.065)).multiplyScalar(GROW) }
      else if (state === 'held' && !this.marks.face && (b.lost > 1 || this.idle > 1)) { const f = spin(h.subarray(3, 7), [0, 0, -1]), l = Math.hypot(f[0], f[2]) || 1; goal = b.p.clone().lerp(V(h[0]+f[0]/l*.4, h[1]-.2, h[2]+f[2]/l*.4).multiplyScalar(GROW), .12) }
      b.p.lerp(goal, 1-Math.exp(-dt*12)); const e = V(this.local.head[0]*GROW, 0, this.local.head[2]*GROW); b.q.slerp(facing(b.p, e), 1-Math.exp(-dt*7))
    } else if (floor && state !== 'dive' && state !== 'after' && state !== 'shade') {
      const y = clamp(this.water.level(b.p.x, b.p.z), -4, 6); b.p.y += (DECK+y*(1-(b.ground || 0))+.5*(b.ground || 0)-b.p.y)*Math.min(1, dt*6); this.lying = b.p.y; b.p.x += (BOAT.x-b.p.x)*dt*.8; b.p.z += (BOAT.z-b.p.z)*dt*.8
    }
    // 갑판은 수평을 지킨다. 선체만 발밑에서 조금 기운다
    this.heave = (this.heave || 0)*Math.exp(-dt*.9); const t = this.clock, sway = this.act === 'deck' && state !== 'rewind' ? 1 : 0, lie = b.ground || 0, roll = floor ? new THREE.Euler(Math.sin(t*.9)*.05*(1-lie), 0, Math.sin(t*.7)*.06*(1-lie)+.17*lie) : new THREE.Euler(Math.sin(t*.8)*.006*sway+Math.sin(t*3)*.012*this.heave, 0, Math.sin(t*.63)*.008*sway+Math.sin(t*2.6)*.014*this.heave)
    const q = b.q.clone().multiply(new THREE.Quaternion().setFromEuler(roll)); this.art.boat.at.compose(V(b.p.x, b.p.y-(b.sink || 0), b.p.z), q, V(1, 1, 1)); const {uBoat} = this.art.giant.uniforms; if (this.act !== 'floor') uBoat.value.copy(this.art.boat.at).invert(); else uBoat.value.makeTranslation(0, 1e6, 0) // 1막에서는 거인의 몸이 갑판의 작은 나로 쓰인다. 뱃머리 앞으로 밀려나면 안 된다
    if (!floor) return
    const to = this.#little(this.art.boat.at, dt), L = this.local
    // 1막 내내 내 손이 갈 곳을 먼저 비추던 작은 불빛
    const near = this.move.filter(m => m.p).sort((x, y) => y.v.length()-x.v.length())[0], from = V(b.p.x, b.p.y+1.3, b.p.z); let goal = V(L.head[0], L.head[1], L.head[2]).multiplyScalar(GROW)
    if (state === 'rage' && near) { const s = SITES[siteAt(near.p.x*GROW, near.p.z*GROW, 400)]; goal = V(s.x, 6, s.z) }
    const close = state === 'dive' ? smooth(this.st, .5, 2) : this.nose || 0; if (close) { goal.copy(shared.uEye.value); from.lerp(V(...palm(handOf(this.row, this.lampHand))).applyMatrix4(to), close) } // 가까이서 보면 등불은 그 사람의 손에 들려 있다
    const dir = goal.sub(from).normalize(); this.aim.lerp(dir, Math.min(1, dt*(state === 'dive' ? 6 : 2.6))).normalize(); shared.uLampAt.value.copy(from).addScaledVector(this.aim, .4-.28*(state === 'dive' ? 1 : close)); shared.uLampTo.value.copy(this.aim)
    const call = state === 'hush' ? (Math.sin(this.st*5) > -.2 ? 2.6 : .4) : state === 'held' || state === 'drain' ? .8 : state === 'after' ? .8-.62*this.nose : state === 'shade' ? .8*(1-smooth(this.st, 7, 8.4)) : state === 'dive' ? .8-.62*smooth(this.st, .6, 2.2)+1.5*smooth(this.st, PASS.dive-1.2, PASS.dive-.2) : state === 'rage' ? 1.5 : state === 'rise' ? smooth(this.st, 2.5, 3.5) : shared.uLamp.value
    shared.uLamp.value = call
  }
  // 가까이서 보면 그 사람의 등불이 제 얼굴을 비춘다. 항구의 불빛 한 자리를 빌린다
  #candle() {
    const dive = this.state === 'dive'; if (!dive && (this.state !== 'after' || !this.nose)) return; const i = LIGHTS-1, on = dive ? smooth(this.st, 1.6, 3) : this.nose, q = V(0, 0, -1).applyQuaternion(this.boat.q), at = (dive ? this.fly.me : this.small).clone().addScaledVector(q, .8); shared.uSpot.value[i].set(at.x, at.y-.42, at.z, 9); shared.uGlow.value[i].setRGB(1, .80, .56).multiplyScalar(1.15*on)
  }
  // 갑판의 작은 사람은 지금의 나다. 내가 가만히 들여다보면 그도 고개를 들어 나를 본다
  #little(at, dt) {
    const L = this.local, r = this.#whole(true), up = Math.max(0, (1.6-.4*smooth(r[2]/this.tall, .25, .75))*this.tall-r[2]), a = this.art, me = new THREE.Matrix4().makeTranslation(-L.head[0], 0, -L.head[2]), f = V(0, 0, -1).applyQuaternion(new THREE.Quaternion(...L.head.subarray(3, 7)))
    if (up) { r[2] += up; for (const k of [0, 1]) { const o = 10+k*HAND, d = L.head[1]-r[o], hang = clamp(Math.min(up*d/Math.max(.1, L.head[1]), .62-d), 0, up); for (let j = 0; j < 25; j++) r[o+j*7] += up-hang } } // 내가 바닥까지 몸을 낮춰 들여다봐도 작은 나는 갑판에 서 있다. 바닥을 짚은 손은 그 사람의 허리께로 내려온다
    this.turnMe = this.turnMe ?? 0; const yaw = Math.atan2(-f.x, -f.z); this.turnMe += Math.atan2(Math.sin(yaw-this.turnMe), Math.cos(yaw-this.turnMe))*Math.min(1, dt*.8) // 몸은 천천히, 고개는 바로 따라 돈다
    const to = at.clone().multiply(new THREE.Matrix4().makeRotationY(-this.turnMe)).multiply(me), w = ['dive', 'after', 'drain', 'shade'].includes(this.state) ? 1 : this.state === 'held' ? smooth(this.look, .4, 1.8) : 0
    if (w) { const p = shared.uEye.value.clone().applyMatrix4(to.clone().invert()), dx = p.x-r[1], dy = p.y-r[2], dz = p.z-r[3]; new THREE.Quaternion().fromArray(r, 4).slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(clamp(Math.atan2(dy, Math.hypot(dx, dz)), -.6, .8), Math.atan2(-dx, -dz), 0, 'YXZ')), w).toArray(r, 4) } settle(r, this.tall)
    // 날아가 마주 설 때와 코앞에서 들여다볼 때는 거인과 같은 촘촘한 몸으로 바꾼다. nose: 코앞까지 다가간 만큼
    const home = this.state === 'after' ? this.st > 2 : this.state === 'drain', span = shared.uEye.value.distanceTo(this.small = V(r[1], r[2], r[3]).applyMatrix4(to)), close = (home || this.state === 'dive') && span < 16, bones2 = rig(r, this.tall); this.nose = home ? 1-smooth(span, 12, 26) : 0; if (this.state === 'dive' || home || (this.act === 'floor' && a.giant.mesh.visible)) { a.giant.mesh.visible = close; a.tiny.mesh.visible = !close; if (close) { a.giant.uniforms.uFill.value.copy(a.tiny.uniforms.uFill.value); a.giant.uniforms.uEyes.value = a.giant.uniforms.uGloom.value = 0; a.giant.set(bones2, to) } }
    a.tiny.set(bones2, to); a.tinyHands.forEach((h, k) => { h.mesh.visible = a.tiny.mesh.visible || close; if (h.mesh.visible) h.set(handOf(r, k), to) }); return to
  }
  #row() { const L = this.local, r = this.row; r[0] = 0; r.set(L.head, 1); for (let k = 0; k < 2; k++) { r[8+k*HAND] = L.on[k] ? 1 : 0; if (L.on[k]) r.set(L.hands[k], 9+k*HAND) } return r }
  // 빛을 가리는 몸. 1막에서는 천장 아래의 내 두 손이 작은 도시에, 2막에서는 창을 등진 거인이 항구와 나에게 그늘을 드리운다
  #veil(deck) {
    const A = shared.uLimbA.value, B = shared.uLimbB.value, G = GROW, L = this.local, put = (i, a, b, r) => { A[i].set(a[0]*G, a[1]*G, a[2]*G, r*G); B[i].set(b[0]*G, b[1]*G, b[2]*G, r*G) }, add = (a, b, k = 1) => [0, 1, 2].map(i => a[i]+b[i]*k)
    for (let i = 0; i < LIMBS; i++) A[i].w = 0
    if (!deck) {
      shared.uSunAt.value.set(0, 6000, 1500); shared.uUnder.value = .8; if (this.state === 'dive') return
      L.on.forEach((on, k) => { if (!on) return; const H = L.hands[k], j = n => H.subarray(n*7, n*7+3), w = j(0), back = [w[0]-H[77], w[1]-H[78], w[2]-H[79]], l = Math.hypot(...back) || 1, o = k*4; put(o, w, add(w, back, .32/l), .047); put(o+1, w, j(11), .044); put(o+2, j(11), j(14), .030); put(o+3, j(5), j(9), .013) }); return
    }
    const b = this.shape = rig(this.big, this.tall, this.shape, this.#wade()), at = i => b[i].subarray(0, 3), turn = (i, v) => spin(b[i].subarray(3, 7), v), s = this.tall; shared.uSunAt.value.copy(shared.uMoonAt.value); shared.uUnder.value = .30
    put(0, add(at(0), turn(0, [0, .06*s, 0])), add(at(0), turn(0, [0, .20*s, -.02])), .125*s); put(1, add(at(1), turn(1, [0, .22*s, 0])), at(2), .20*s)
    for (const k of [0, 1]) { put(2+k, at(3+k*2), at(4+k*2), .080*s); const h = at(11+k), on = this.big[8+k*HAND]; put(4+k, at(4+k*2), on ? add(h, turn(11+k, [0, 0, -.13*s])) : h, .062*s); put(6+k, at(7+k*2), add(at(8+k*2), turn(8+k*2, [0, -.6*s, 0])), .092*s) }
  }
  #wade() { return .15+1.2*Math.max(0, this.big[2]/this.tall-1.62) } // 높이 든 배를 내려다보느라 선키보다 높아진 만큼 다리도 길어진다. 발이 물 위로 뜨지 않는다
  #hands(body, deck) {
    const a = this.art, dive = this.state === 'dive', whole = new THREE.Matrix4().makeScale(GROW, GROW, GROW), dark = a.real && dive ? 1-smooth(this.st, 1, 2) : 0, mine = dive && (!a.real || this.st > 1) // 날아가는 동안 내 손과 소매는 거인의 것으로 남아 멀어진다
    a.sleeves.mesh.visible = dive ? mine && !!this.heldRow[8] && !!this.heldRow[8+HAND] : (deck || !a.real) && body.hands.some(h => h); a.sleeves.uniforms.uGloom.value = dark
    if (a.sleeves.mesh.visible) {
      const bones = rig(dive ? this.heldRow : this.#whole(), this.tall), to = dive ? whole : this.toHarbor.clone().multiply(this.room).multiply(whole), at = i => V(...bones[i].subarray(0, 3)).applyMatrix4(to), size = to.getMaxScaleOnAxis(); a.sleeves.set(bones, to)
      const near = k => { const e = at(4+k*2), l = at(11+k).sub(e), d = shared.uEye.value.clone().sub(e), c = -d.dot(l)/(d.length()*l.length()); return (1-smooth(c, .90, .96))*smooth(d.addScaledVector(l, -clamp(d.dot(l)/l.lengthSq(), 0, 1)).length()/size, .15, .22) } // 팔 바로 뒤에서 들여다볼 때와 눈앞에 바짝 붙을 때는 손만 남긴다
      a.sleeves.uniforms.uShow.value.set(...[0, 1].map(k => dive ? 1 : body.hands[k] ? near(k) : 0)) // 소매는 그려지는 손에만 있다. 한 손을 놓쳐도 보이는 손의 소매는 남는다
    }
    const look = V(0, 0, -1).applyQuaternion(new THREE.Quaternion(...body.head.subarray(3, 7))).transformDirection(this.toHarbor); this.harbor.cull(shared.uEye.value, look, deck && look.z > .84 && shared.uEye.value.z > -90) // 배를 시내 쪽으로 옮겨 갔으면 등진 시내도 눈앞에 있다
    for (const [set, on] of [[a.myHands, !deck && !mine], [a.deckHands, deck]]) set.forEach((h, k) => { h.mesh.visible = on && !!body.hands[k]; h.uniforms.uCut.value = a.sleeves.mesh.visible && a.sleeves.uniforms.uShow.value.getComponent(k) > .985 ? .34 : 0; if (h.mesh.visible) h.set(body.hands[k], this.toHarbor) })
    a.rotor.mesh.visible = a.heli.mesh.visible && !this.heli.down; a.rotor.at.copy(a.heli.at); a.glare.mesh.visible = !deck && shared.uLamp.value > .01; const far = shared.uEye.value.distanceTo(dive ? this.fly.me : shared.uLampAt.value); a.glare.uniforms.uWide.value = Math.min(9, .5+far*.09+6*smooth(far, 24, 90)); a.glare.uniforms.uGain.value = .22+.2*smooth(far, 2, 14)+.58*smooth(far, 24, 90); // 다가갈수록 번지는 빛을 줄여 등불 뒤의 내가 보이게 한다
    a.sky.at.copy(whole)
    if (dive) a.giantHands.forEach((h, k) => { h.mesh.visible = mine && !!this.heldRow[8+k*HAND]; h.uniforms.uFill.value.copy(a.sleeves.uniforms.uFill.value); h.uniforms.uGloom.value = dark; h.set(handOf(this.heldRow, k), whole) })
    this.#veil(deck)
    if (!deck) { this.glassy = false; return }
    const r = this.big; a.giant.uniforms.uGaze.value.copy(shared.uEye.value); a.giant.set(rig(r, this.tall, undefined, this.#wade()), whole); a.giantHands.forEach((h, k) => { h.mesh.visible = !!r[8+k*HAND]; h.set(handOf(r, k), whole) })
    a.halo.place(V(r[1]*GROW, 0, r[3]*GROW), this.boat.p, this.act)
    // 배가 얼굴 앞까지 오르면 거인의 유리에 갑판에 선 내가 비친다
    if (this.glassy = this.act === 'face' || (this.state === 'lifted' && this.st > 6.5)) { const to = this.toHarbor.clone().multiply(this.room).multiply(whole), me = this.#whole(true), g = spin(r.subarray(4, 8), [0, .01, -.07]).map((v, i) => (v+r[1+i])*GROW); a.me.set(rig(me, this.tall), to); a.cuffs.set(this.shape, whole); a.face.uniforms.uMe.value.w = this.act === 'face' ? 1 : smooth(this.st, 6.5, 8); this.glassAt = V(...g); this.meAt = V(me[1], me[2]-.45, me[3]).applyMatrix4(to) }
    this.breathFrom = this.xr(...spin(r.subarray(4, 8), [0, -.09, -.05]).map((v, i) => (v+r[1+i])*GROW))
  }
}
