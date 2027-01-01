// 미리 쪼개 둔 항구가 부러지고 무너지는 규칙. three.js 없이 돌고, 같은 타격을 같은 순서로 넣으면 같은 폐허가 된다.
// 조각은 이음(bond)으로 묶여 있다. 이음이 끊겨 땅에 닿은 조각과 떨어진 덩어리는 통째로 넘어지다가 부딪힌 자리에서 다시 갈라진다.
const G = 9.8
const qmul = (a, b) => [
  a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
  a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]
export function turn(q, x, y, z, out = [0, 0, 0]) {
  const tx = 2*(q[1]*z-q[2]*y), ty = 2*(q[2]*x-q[0]*z), tz = 2*(q[0]*y-q[1]*x)
  out[0] = x+q[3]*tx+q[1]*tz-q[2]*ty; out[1] = y+q[3]*ty+q[2]*tx-q[0]*tz; out[2] = z+q[3]*tz+q[0]*ty-q[1]*tx
  return out
}

export const EARTH = 999 // 부두와 시내 바닥은 부서지지 않는다
export const HURL = 6 // 이보다 빠르게(초속, 항구 미터) 놓은 것은 던진 것이라, 처음 부딪힌 자리를 따로 센다
const town = home => home > 59 && home < 80, TAME = .62 // 시내의 집은 서로 덮쳐도 줄줄이 다 넘어지지는 않는다. 나머지는 손님이 던져 무너뜨린다
const tall = home => home > 59 && home < 84, SAG = 5 // 층층이 쌓은 집에서, 멀쩡할 때보다 옆으로 이만큼(항구 미터) 더 매달리게 된 조각은 떨어진다. 아래층이 날아간 위층이 공중에 걸려 있지 않는다. 크레인과 철탑은 철골이라 팔을 뻗고도 버틴다
export class Ruin {
  // pack: {center, half, mass, home, anchor, bonds, strength}
  constructor(pack, ground) {
    this.pack = pack; this.ground = ground; this.n = pack.mass.length
    this.links = Array.from({length: this.n}, () => [])
    for (let i = 0; i < pack.strength.length; i++) {
      const a = pack.bonds[i*2], b = pack.bonds[i*2+1]
      this.links[a].push(i); this.links[b].push(i)
    }
    this.homes = new Map()
    for (let i = 0; i < this.n; i++) {
      const h = pack.home[i]
      if (!this.homes.has(h)) this.homes.set(h, [])
      this.homes.get(h).push(i)
    }
    this.cell = 12; this.reset(); this.reach = new Map([...this.homes].flatMap(([h, list]) => tall(h) ? [...this.#reach(list)] : []))
  }
  reset() {
    const {pack, n} = this
    this.broken = new Uint8Array(pack.strength.length)
    this.held = Uint8Array.from(pack.anchor)
    this.owner = new Int32Array(n).fill(-1)
    this.pose = new Float32Array(n*8)     // 자리 셋, 불 켜짐, 회전 넷
    for (let i = 0; i < n; i++) {
      this.pose.set(pack.center.subarray(i*3, i*3+3), i*8); this.pose[i*8+3] = 1; this.pose[i*8+7] = 1
    }
    this.view = this.pose.slice(); this.bodies = new Map(); this.serial = 0; this.fallen = 0; this.events = []; this.keep = new Map() // 던진 것마다 맞힐 조각들. 맞기 전에는 이웃에 깔리거나 물에 쓸려 넘어지지 않는다
    this.grid = new Map()
    for (let i = 0; i < n; i++) this.#grid(pack.center[i*3], pack.center[i*3+2], true).push(i)
    this.dirty = true
  }
  #grid(x, z, make) {
    const key = Math.floor(x/this.cell)*4096+Math.floor(z/this.cell)
    let list = this.grid.get(key)
    if (!list && make) this.grid.set(key, list = [])
    return list
  }
  // 서 있는 조각 가운데 공 모양 자리에 닿는 것
  near(x, y, z, r, visit) {
    const reach = r+9, c = this.cell, {half} = this.pack
    for (let gx = Math.floor((x-reach)/c); gx <= Math.floor((x+reach)/c); gx++)
      for (let gz = Math.floor((z-reach)/c); gz <= Math.floor((z+reach)/c); gz++) {
        const list = this.grid.get(gx*4096+gz)
        if (list) for (const i of list) {
          if (this.owner[i] >= 0) continue
          const p = i*8, dx = Math.max(0, Math.abs(this.pose[p]-x)-half[i*3]), dy = Math.max(0, Math.abs(this.pose[p+1]-y)-half[i*3+1]),
            dz = Math.max(0, Math.abs(this.pose[p+2]-z)-half[i*3+2]), d = Math.hypot(dx, dy, dz)
          if (d < r) visit(i, d)
        }
      }
  }
  // 타격 하나. 이음을 끊고, 떨어져 나온 덩어리에 속도를 준다. 끊긴 이음의 수를 돌려준다.
  blow({kind, x, y, z, vx = 0, vy = 0, vz = 0, r = 8, power = 1}, chain = 0) {
    const hit = new Map(), homes = new Set(), {pack} = this
    this.near(x, y, z, r, (i, d) => { if (pack.home[i] === EARTH || (!kind && this.keep.size && [...this.keep.values()].some(up => up.has(i)))) return; hit.set(i, 1-d/r); homes.add(pack.home[i]) })
    for (const body of this.bodies.values()) if (!body.grip) for (const i of body.pieces) {
      const p = i*8, d = Math.hypot(this.pose[p]-x, this.pose[p+1]-y, this.pose[p+2]-z)-Math.max(pack.half[i*3], pack.half[i*3+1], pack.half[i*3+2])*.7
      if (d < r) { hit.set(i, 1-Math.max(0, d)/r); homes.add(pack.home[i]) }
    }
    if (!hit.size) return 0
    let cut = 0
    for (const [i, near] of hit) {
      for (const b of this.links[i]) if (!this.broken[b] && power*(.35+.65*near) > pack.strength[b]) { this.broken[b] = 1; cut++ }
      if (this.held[i] && power*near > 1.15) { this.held[i] = 0; cut++ }
    }
    if (cut) for (const h of homes) this.#settle(h)
    const seen = new Map()
    for (const [i, near] of hit) {
      const id = this.owner[i]
      if (id >= 0) seen.set(id, (seen.get(id) || 0)+near*pack.mass[i])
    }
    for (const [id, mass] of seen) {
      const b = this.bodies.get(id); if (!b) continue
      const f = Math.min(1, mass/b.mass*1.6+.12)
      b.v[0] += vx*f; b.v[1] += vy*f; b.v[2] += vz*f
      const rx = x-b.p[0], ry = y-b.p[1], rz = z-b.p[2], k = f/Math.max(30, b.size*b.size)
      b.w[0] += (ry*vz-rz*vy)*k; b.w[1] += (rz*vx-rx*vz)*k; b.w[2] += (rx*vy-ry*vx)*k
      b.sleep = 0; b.still = false
    }
    if (cut) this.events.push({kind: 'crack', x, y, z, force: Math.min(1, cut/14), chain})
    return cut
  }
  // 조각 몇을 이웃에서 떼어 한 덩어리로 돌려준다
  pluck(pieces) {
    const own = new Set(pieces), {bonds, home} = this.pack; for (const i of pieces) { this.held[i] = 0; for (const l of this.links[i]) if (!(own.has(bonds[l*2]) && own.has(bonds[l*2+1]))) this.broken[l] = 1 }
    this.#settle(home[pieces[0]]); return this.bodies.get(this.owner[pieces[0]])
  }
  // 물에 쓸려 가는 것 하나
  sweep(i, vx, vz) { if (this.owner[i] >= 0) return; this.held[i] = 0; this.#settle(this.pack.home[i]); const b = this.bodies.get(this.owner[i]); if (b) { b.v[0] += vx; b.v[1] += 2.5; b.v[2] += vz; b.w[1] += vx*.05 } }
  // 손에 쥐고 있는 동안에는 손이 자리를 정한다
  hold(b, p, q) { for (let k = 0; k < 3; k++) { b.p[k] = p[k]; b.v[k] = b.w[k] = 0 } for (let k = 0; k < 4; k++) b.q[k] = q[k]; b.grip = true; b.was = null; b.still = false; this.#place(b) }
  // 놓으면 그 빠르기로 날아가고, 세 번까지는 부딪히는 것을 세게 부순다
  hurl(b, {p, q, v, w}) { Object.assign(b, {p: [...p], q: [...q], v: [...v], w: [...w], grip: false, was: null, still: false, sleep: 0, age: 0, struck: 0, wet: p[1] < -1, hurl: Math.hypot(...v) > HURL ? 3 : 0}); this.#place(b) }
  // 서 있는 조각마다, 땅에서 올라온 받침을 벗어나 옆으로 얼마나 매달려 있나. 바로 밑의 조각이 받치면 그 조각만큼이고, 옆이나 위에만 이어졌으면 그 거리를 더한다
  #reach(list) {
    const {center: c, half: h, bonds} = this.pack, far = new Map(); for (const i of list) if (this.owner[i] < 0) far.set(i, this.held[i] ? 0 : Infinity)
    for (let go = true; go;) {
      go = false
      for (const i of far.keys()) for (const b of this.links[i]) if (!this.broken[b]) {
        const j = bonds[b*2] === i ? bonds[b*2+1] : bonds[b*2], [x, y, z] = [0, 1, 2].map(k => c[i*3+k]-c[j*3+k]), under = y > .6*(h[i*3+1]+h[j*3+1]) && Math.abs(x) < .6*(h[i*3]+h[j*3]) && Math.abs(z) < .6*(h[i*3+2]+h[j*3+2])
        const to = (far.get(j) ?? Infinity)+(under ? 0 : Math.hypot(x, y, z)); if (to < far.get(i)-1e-6) { far.set(i, to); go = true }
      }
    }
    return far
  }
  #settle(home) {
    const list = this.homes.get(home), {pack} = this, mark = new Map(), groups = [], far = tall(home) ? this.#reach(list) : new Map(), sag = new Set()
    for (const [i, d] of far) if (d < Infinity && d > this.reach.get(i)+SAG && ![...this.keep.values()].some(up => up.has(i))) sag.add(i)
    for (const i of sag) for (const b of this.links[i]) if (!sag.has(pack.bonds[b*2]) || !sag.has(pack.bonds[b*2+1])) this.broken[b] = 1
    for (const s of list) if (!mark.has(s)) {
      const g = [s]; mark.set(s, groups.length)
      for (let k = 0; k < g.length; k++) for (const b of this.links[g[k]]) if (!this.broken[b]) {
        const o = pack.bonds[b*2] === g[k] ? pack.bonds[b*2+1] : pack.bonds[b*2]
        if (!mark.has(o) && this.owner[o] === this.owner[g[k]]) { mark.set(o, groups.length); g.push(o) }
      }
      groups.push(g)
    }
    let feet = 0, whole = 0
    for (const i of list) if (pack.anchor[i]) { whole++; if (this.held[i] && this.owner[i] < 0) feet++ }
    const weak = whole && feet/whole < .45
    const old = new Map()
    for (const g of groups) {
      const from = this.owner[g[0]]
      if (from < 0) {
        const footed = g.some(i => this.held[i])
        if (footed && (!weak || g.length === 1)) continue
        for (const i of g) this.held[i] = 0
        this.#free(g, null); if (sag.has(g[0])) { // 붙어 있던 쪽을 축으로 바깥으로 기울며 떨어진다
          const b = this.bodies.get(this.owner[g[0]]), rest = [...far.keys()].filter(i => !sag.has(i)), x = b.p[0]-rest.reduce((a, i) => a+pack.center[i*3], 0)/rest.length, z = b.p[2]-rest.reduce((a, i) => a+pack.center[i*3+2], 0)/rest.length, l = Math.hypot(x, z) || 1
          b.w = [z/l*.3, 0, -x/l*.3]
        }
      } else {
        if (!old.has(from)) old.set(from, [])
        old.get(from).push(g)
      }
    }
    for (const [id, parts] of old) {
      if (parts.length === 1) continue
      const parent = this.bodies.get(id); this.bodies.delete(id)
      for (const g of parts) this.#free(g, parent)
    }
    this.dirty = true
  }
  #free(pieces, parent) {
    const {pack} = this, rest = [0, 0, 0], id = this.serial++
    let mass = 0
    for (const i of pieces) { const m = pack.mass[i]; mass += m; for (let k = 0; k < 3; k++) rest[k] += pack.center[i*3+k]*m }
    for (let k = 0; k < 3; k++) rest[k] /= mass
    let size = 1
    for (const i of pieces) size = Math.max(size, Math.hypot(pack.center[i*3]-rest[0], pack.center[i*3+1]-rest[1], pack.center[i*3+2]-rest[2])+Math.max(pack.half[i*3], pack.half[i*3+1], pack.half[i*3+2])*.6)
    const body = {id, pieces, rest, mass, size, p: [...rest], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], sleep: 0, still: false, wet: false, age: 0}
    if (parent) {
      const o = turn(parent.q, rest[0]-parent.rest[0], rest[1]-parent.rest[1], rest[2]-parent.rest[2])
      body.p = [parent.p[0]+o[0], parent.p[1]+o[1], parent.p[2]+o[2]]; body.q = [...parent.q]; body.w = [...parent.w]
      const w = parent.w
      body.v = [parent.v[0]+w[1]*o[2]-w[2]*o[1], parent.v[1]+w[2]*o[0]-w[0]*o[2], parent.v[2]+w[0]*o[1]-w[1]*o[0]]
      body.wet = parent.wet
    } else this.fallen += pieces.length
    for (const i of pieces) { this.owner[i] = id; this.pose[i*8+3] = 0 }
    // 손이 닿는 쪽 끝만 땅에 걸리도록 가장 먼 조각들을 접점으로 고른다
    body.feel = pieces.length <= 14 ? pieces : [...pieces].sort((a, b) => far(b)-far(a)).slice(0, 14)
    function far(i) { return Math.hypot(pack.center[i*3]-rest[0], pack.center[i*3+1]-rest[1], pack.center[i*3+2]-rest[2]) }
    this.bodies.set(id, body); this.#place(body)
  }
  #place(b, pose = this.pose, at = b.p, q = b.q) {
    const {pack} = this, o = [0, 0, 0]
    for (const i of b.pieces) {
      turn(q, pack.center[i*3]-b.rest[0], pack.center[i*3+1]-b.rest[1], pack.center[i*3+2]-b.rest[2], o)
      const p = i*8
      pose[p] = at[0]+o[0]; pose[p+1] = at[1]+o[1]; pose[p+2] = at[2]+o[2]
      pose[p+4] = q[0]; pose[p+5] = q[1]; pose[p+6] = q[2]; pose[p+7] = q[3]
    }
    this.dirty = true
  }
  // 그릴 자리. 셈은 띄엄띄엄 하고 화면은 그 사이를 이어 떨리지 않게 한다. f는 다음 칸까지 온 몫
  draw(f) {
    const moving = [...this.bodies.values()].filter(b => !b.still && b.was); if (!this.dirty && !moving.length) return false
    this.view.set(this.pose)
    for (const b of moving) { const [p, q] = b.was, s = q[0]*b.q[0]+q[1]*b.q[1]+q[2]*b.q[2]+q[3]*b.q[3] < 0 ? -1 : 1, r = q.map((v, k) => v*(1-f)+b.q[k]*s*f), l = Math.hypot(...r); this.#place(b, this.view, p.map((v, k) => v+(b.p[k]-v)*f), r.map(v => v/l)) }
    this.dirty = false; return true
  }
  step(dt) {
    if (dt <= 0) return
    const n = Math.max(1, Math.ceil(dt/.034)), h = dt/n
    for (let k = 0; k < n; k++) for (const b of [...this.bodies.values()]) if (!b.still && !b.grip && this.bodies.has(b.id)) this.#move(b, h)
  }
  #move(b, dt) {
    const {pack, pose} = this
    b.age += dt; b.was = [[...b.p], [...b.q]]
    const under = b.p[1] < -1
    if (under && !b.wet) { b.wet = true; this.events.push({kind: 'splash', x: b.p[0], y: 0, z: b.p[2], force: Math.min(1, b.mass/260+(b.hurl ? .4 : 0)), size: b.size, speed: b.hurl ? Math.hypot(...b.v) : -b.v[1]}); if (b.hurl) this.#smash(b, b.p[0], 0, b.p[2], 0) }
    b.v[1] -= G*(under ? .3 : 1)*dt; const fast = Math.hypot(...b.v)/64; if (fast > 1) for (let k = 0; k < 3; k++) b.v[k] /= fast // 여러 번 맞아도 방 밖으로는 날아가지 않는다
    const drag = Math.exp(-dt*(under ? 1.8 : .04)), spin = Math.exp(-dt*(under ? 1.8 : .12))
    for (let k = 0; k < 3; k++) { b.v[k] *= drag; b.w[k] *= spin; b.p[k] += b.v[k]*dt }
    const w = Math.hypot(...b.w)
    if (w > 3) for (let k = 0; k < 3; k++) b.w[k] *= 3/w
    const dq = qmul([b.w[0]*dt/2, b.w[1]*dt/2, b.w[2]*dt/2, 0], b.q)
    let l = 0
    for (let k = 0; k < 4; k++) { b.q[k] += dq[k]; l += b.q[k]*b.q[k] }
    l = Math.sqrt(l); for (let k = 0; k < 4; k++) b.q[k] /= l
    this.#place(b)
    // 땅과 닿는 자리마다 되튐과 끌림. 관성은 둥근 덩어리로 어림한다
    const I = Math.max(3, b.size*b.size*.3), q = b.q
    let worst = 0, where = -1, touch = 0, deep = 0
    const r10 = 2*(q[0]*q[1]+q[2]*q[3]), r11 = 1-2*(q[0]*q[0]+q[2]*q[2]), r12 = 2*(q[1]*q[2]-q[0]*q[3])
    for (const i of b.feel) {
      const p = i*8, reach = Math.abs(r10)*pack.half[i*3]+Math.abs(r11)*pack.half[i*3+1]+Math.abs(r12)*pack.half[i*3+2]
      const floor = this.ground(pose[p], pose[p+2]), low = pose[p+1]-reach*.85
      if (low >= floor) continue
      touch++; deep = Math.max(deep, Math.min(floor-low, 6))
      const rx = pose[p]-b.p[0], ry = low-b.p[1], rz = pose[p+2]-b.p[2]
      const vx = b.v[0]+b.w[1]*rz-b.w[2]*ry, vy = b.v[1]+b.w[2]*rx-b.w[0]*rz, vz = b.v[2]+b.w[0]*ry-b.w[1]*rx
      if (vy < 0) {
        if (-vy > worst) { worst = -vy; where = i }
        const j = -vy*1.12/(1+(rx*rx+rz*rz)/I)
        b.v[1] += j; b.w[0] -= rz*j/I; b.w[2] += rx*j/I
        const slip = Math.hypot(vx, vz), f = slip > .01 ? Math.min(.55*j/slip, .8/(1+ry*ry/I)) : 0
        b.v[0] -= vx*f; b.v[2] -= vz*f
        b.w[0] += ry*vz*f/I*-1; b.w[2] += ry*vx*f/I
      }
    }
    if (touch) { b.p[1] += deep*.5; const rub = Math.exp(-dt*1.6); b.v[0] *= rub; b.v[2] *= rub; for (let k = 0; k < 3; k++) b.w[k] *= Math.exp(-dt*1.1) }
    if (b.hurl && touch && !under && b.age-b.struck > .1) { const p = (where < 0 ? b.pieces[0] : where)*8; this.#smash(b, pose[p], pose[p+1], pose[p+2], Math.hypot(...b.v)+worst) }
    if (worst > 5.5 && b.pieces.length > 1 && !under && this.bodies.has(b.id)) {
      const p = where*8
      this.events.push({kind: 'crash', x: pose[p], y: pose[p+1], z: pose[p+2], force: Math.min(1, b.mass*worst/2600), chain: 1})
      let cut = 0
      for (const i of b.pieces) {
        const d = Math.hypot(pose[i*8]-pose[p], pose[i*8+1]-pose[p+1], pose[i*8+2]-pose[p+2])
        if (d < 14) for (const k of this.links[i]) if (!this.broken[k] && worst*.13*(1-d/20) > pack.strength[k]) { this.broken[k] = 1; cut++ }
      }
      if (cut) { this.#settle(pack.home[where]); return }
    }
    // 넘어지는 덩어리가 이웃을 덮친다
    const speed = Math.hypot(...b.v)+Math.hypot(...b.w)*b.size
    if (speed > 7 && (b.mass > 25 || b.hurl) && b.age-(b.struck || 0) > (b.hurl ? .1 : .22)) {
      let best = null
      for (const i of b.feel) {
        const p = i*8
        this.near(pose[p], pose[p+1], pose[p+2], 2.5, j => { if (!best && pack.home[j] !== pack.home[i]) best = [pose[p], pose[p+1], pose[p+2]] })
        if (best) break
      }
      if (best) {
        b.struck = b.age; if (b.hurl) { this.#smash(b, ...best, speed); for (let k = 0; k < 3; k++) { b.v[k] *= .5; b.w[k] *= .7 } } else {
        this.blow({x: best[0], y: best[1], z: best[2], vx: b.v[0]*.5, vy: b.v[1]*.4, vz: b.v[2]*.5, r: 7+Math.min(6, b.size*.25), power: Math.min(1.5, .35+b.mass*speed/7000)*(town(pack.home[b.pieces[0]]) ? TAME : 1)}, 1)
        for (let k = 0; k < 3; k++) { b.v[k] *= .72; b.w[k] *= .8 } }
      }
    }
    if (speed < .55 && (touch || under)) { b.sleep += dt; if (b.sleep > .5) b.still = true } else b.sleep = 0
    if (b.p[1] < -26 || b.age > 26) b.still = true
  }
  // 던진 것이 무엇에 부딪히는 순간. 무겁고 빠를수록 넓게 부순다
  #smash(b, x, y, z, speed) {
    const first = b.hurl === 3, power = Math.min(2.4, 1+b.mass*speed/3600+speed*.008); b.hurl--; b.struck = b.age; this.keep.delete(b.own)
    const cut = speed > 0 ? this.blow({kind: 'throw', x, y, z, vx: b.v[0]*.55, vy: b.v[1]*.3, vz: b.v[2]*.55, r: 8.5+Math.min(7, b.size*.45), power}, 1) : 0
    this.events.push({kind: 'smash', x, y, z, force: Math.min(1, .45+cut/18), size: b.size, own: b.own, first, cut, wet: speed === 0})
  }
  take() { const e = this.events; this.events = []; return e }
  share() { return this.fallen/this.n }
}
