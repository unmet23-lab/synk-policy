// 헤드셋에서 머리와 두 손, 방의 벽과 가구를 읽는다. 손 추적과 컨트롤러 어느 쪽이든 같은 몸이 나온다.
import * as THREE from './three.module.js'
import {bones, pose} from './logic/fingers.mjs'
import {mul, spin} from './logic/body.mjs'
const GRIP = {left: [-.5, .5, .5, .5], right: [-.5, -.5, -.5, .5]} // 쥔 자리의 축을 손목의 축으로
// 휴대폰의 증강현실에는 손이 없어 아무것도 부술 수 없다. 휴대폰에서는 화면으로 보인다
const handheld = () => /Android.+Mobile/.test(navigator.userAgent) && !/Quest|Oculus|Pico|VR|XR/i.test(navigator.userAgent)
export const modeFor = async xr => { if (!xr || handheld()) return null; for (const m of ['immersive-ar', 'immersive-vr']) if (await xr.isSessionSupported(m).catch(() => false)) return m; return null }
export const ask = (xr, mode) => xr.requestSession(mode, {requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'plane-detection', 'mesh-detection']})

export class Wearer {
  constructor(pack) {
    this.scale = 1; this.rest = {left: bones(pack['left.bind']), right: bones(pack['right.bind'])}; this.sides = {left: this.#side(), right: this.#side()}
    this.out = {head: new Float32Array(7), hands: [null, null], ray: [null, null], stale: [false, false], swap: [false, false], gap: [0, 0], pulse: (k, v, ms) => { for (const s of k === 2 ? ['left', 'right'] : [k ? 'right' : 'left']) this.sides[s].pad?.pulse?.(Math.min(1, v), ms)?.catch?.(() => {}) }}
  }
  #side() { return {joints: new Float32Array(175), lost: 9, curl: .3, pad: null, from: null, was: null} }
  // 읽지 못하고 지나간 때. 되찾은 첫 칸의 빠르기를 재려면 손마다 얼마나 비었는지 알아야 한다
  skip(dt) { this.sides.left.lost += dt; this.sides.right.lost += dt }
  read(frame, ref, session, dt) {
    const v = frame.getViewerPose(ref); if (!v) { this.skip(dt); return null } if (this.scale < 1) for (const w of v.views) w.requestViewportScale?.(this.scale)
    const {position: p, orientation: q} = v.transform; this.out.head.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w])
    const seen = {left: false, right: false}, ray = {left: null, right: null}
    for (const s of session.inputSources) {
      const h = this.sides[s.handedness]; if (!h) continue
      if (s.hand && frame.getJointPose) { let k = 0, ok = true; for (const j of s.hand.values()) { const t = ok && frame.getJointPose(j, ref)?.transform; if (!t) { ok = false; break } const o = k++*7; h.joints[o] = t.position.x; h.joints[o+1] = t.position.y; h.joints[o+2] = t.position.z; h.joints[o+3] = t.orientation.x; h.joints[o+4] = t.orientation.y; h.joints[o+5] = t.orientation.z; h.joints[o+6] = t.orientation.w } h.pad = null; if (seen[s.handedness] = ok && k === 25) h.from = 'hand' }
      else if (s.gripSpace) {
        const t = frame.getPose(s.gripSpace, ref)?.transform; if (!t) continue
        const b = s.gamepad?.buttons || [], want = Math.max(b[0]?.value || 0, b[1]?.value || 0)*.7+.28; h.curl = h.from === 'grip' ? h.curl+(want-h.curl)*Math.min(1, dt*18) : want // 맨손에서 바꿔 잡은 첫 장부터 누른 만큼 쥐고 있다. 펴진 손에서 오므리면 들고 있던 것을 놓친다
        const o = t.orientation, wq = mul([o.x, o.y, o.z, o.w], GRIP[s.handedness]), back = spin(wq, [0, .02, .085]); pose(this.rest[s.handedness], [t.position.x+back[0], t.position.y+back[1], t.position.z+back[2]], wq, h.curl, h.joints)
        const a = s.gamepad?.hapticActuators?.[0]; h.pad = a || (s.gamepad?.vibrationActuator && {pulse: (x, ms) => s.gamepad.vibrationActuator.playEffect('dual-rumble', {duration: ms, strongMagnitude: x, weakMagnitude: x})}) || null
        const r = frame.getPose(s.targetRaySpace, ref)?.transform.orientation; if (r) ray[s.handedness] = spin([r.x, r.y, r.z, r.w], [0, 0, -1]); seen[s.handedness] = true; h.from = 'grip'
      }
    }
    ;['left', 'right'].forEach((n, k) => { const h = this.sides[n]; this.out.gap[k] = seen[n] && h.lost > 0 ? h.lost+dt : 0; h.lost = seen[n] ? 0 : h.lost+dt; this.out.stale[k] = h.lost > 0; this.out.swap[k] = seen[n] && !!h.was && h.was !== h.from; if (seen[n]) h.was = h.from; this.out.hands[k] = h.lost < .25 ? h.joints : null; this.out.ray[k] = ray[n] })
    return this.out
  }
}

// 벽, 문, 창, 가구. 평면과 덩어리를 세계 좌표의 삼각형으로 모은다
export class Room {
  constructor() { this.parts = new Map(); this.stamp = 0 }
  read(frame, ref) {
    const seen = new Set()
    const take = (o, space, make) => {
      seen.add(o); const was = this.parts.get(o); if (was && was.at === o.lastChangedTime) return
      const t = frame.getPose(space, ref)?.transform; if (!t) return
      const m = new THREE.Matrix4().fromArray(t.matrix), {points, index} = make(); points.forEach(p => p.applyMatrix4(m))
      this.parts.set(o, {at: o.lastChangedTime, points, index, label: (o.semanticLabel || '').toLowerCase(), flat: !!o.polygon, up: Math.abs(new THREE.Vector3(0, 1, 0).transformDirection(m).y)}); this.stamp++
    }
    for (const o of frame.detectedPlanes || []) take(o, o.planeSpace, () => { const p = [...o.polygon].map(q => new THREE.Vector3(q.x, q.y, q.z)); return {points: p, index: THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q.x, q.z)), []).flat()} })
    for (const o of frame.detectedMeshes || []) take(o, o.meshSpace, () => ({points: Array.from({length: o.vertices.length/3}, (_, i) => new THREE.Vector3().fromArray(o.vertices, i*3)), index: [...o.indices]}))
    if (frame.detectedPlanes || frame.detectedMeshes) for (const o of this.parts.keys()) if (!seen.has(o)) { this.parts.delete(o); this.stamp++ }
  }
  // 방 전체를 훑은 그물은 벽과 가구가 따로 없을 때만 쓴다
  get list() { const all = [...this.parts.values()], fine = all.filter(p => !p.label.includes('global')); return fine.length > 2 ? fine : all }
  get walls() { return this.list.filter(p => p.flat && (p.label === 'wall' || (!p.label && p.up < .3)) && p.points.length > 2).map(p => { const b = new THREE.Box3().setFromPoints(p.points), n = new THREE.Vector3().crossVectors(p.points[1].clone().sub(p.points[0]), p.points[2].clone().sub(p.points[0])).setY(0).normalize(); return {n, c: b.getCenter(new THREE.Vector3()), box: b, wide: b.getSize(new THREE.Vector3())} }).filter(w => w.wide.y > 1.2 && Math.hypot(w.wide.x, w.wide.z) > 1) }
  // 항구를 놓을 방향: 벽과 나란하면서 보던 쪽에 가깝고 앞이 트인 곳
  place(x, z, yaw) {
    const W = this.walls; if (!W.length) return {x, z, yaw}
    const long = W.reduce((a, b) => Math.hypot(b.wide.x, b.wide.z) > Math.hypot(a.wide.x, a.wide.z) ? b : a), base = Math.atan2(long.n.x, long.n.z); let best = null
    for (let k = 0; k < 4; k++) {
      const a = base+k*Math.PI/2, dx = -Math.sin(a), dz = -Math.cos(a), turn = Math.abs(Math.atan2(Math.sin(a-yaw), Math.cos(a-yaw))); let free = 4
      for (const w of W) { const f = dx*w.n.x+dz*w.n.z; if (Math.abs(f) < .3) continue; const d = ((w.c.x-x)*w.n.x+(w.c.z-z)*w.n.z)/f, hx = x+dx*d, hz = z+dz*d; if (d > 0 && Math.hypot(hx-w.c.x, hz-w.c.z) < Math.hypot(w.wide.x, w.wide.z)/2+.1) free = Math.min(free, d) }
      const score = Math.min(free, 1.7)-turn*.42; if (!best || score > best.score) best = {score, yaw: a, free, dx, dz}
    }
    const shy = Math.min(.45, Math.max(0, 1.55-best.free)); return {x: x-best.dx*shy, z: z-best.dz*shy, yaw: best.yaw}
  }
  #build(keep, to, tint) {
    const P = [], C = [], I = []; for (const p of this.list) { if (!keep(p)) continue; const b = P.length/3, c = tint?.(p) || [1, 1, 1, 0]; for (const q of p.points) { const r = to ? q.clone().applyMatrix4(to) : q; P.push(r.x, r.y, r.z); C.push(...c) } for (const i of p.index) I.push(i+b) }
    if (!I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I)
    if (tint) { g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat } return g
  }
  // 1막: 진짜 벽과 가구 뒤로 항구가 가려지게 깊이만 그린다
  cover() { return this.#build(p => p.label !== 'floor' && p.label !== 'ceiling' && !(p.flat && !p.label && p.up > .9 && p.points[0].y < .1)) }
  // 2막: 그 벽과 가구를 59배로 키워 하늘에 세운다. 창을 못 찾으면 항구 뒤쪽 벽에 네모난 달을 하나 낸다
  sky(to) {
    if (this.walls.length < 2) return null
    const g = this.#build(p => p.label !== 'floor' && !(p.flat && p.up > .9 && Math.max(...p.points.map(q => q.y)) < .1), to, p => p.label === 'window' ? [.30, .36, .43, .42] : p.label === 'wall' || p.label === 'ceiling' || !p.label ? [.42, .42, .41, 0] : [.12, .11, .10, 0]); if (!g) return null
    const back = this.walls.map(w => ({n: w.n.clone().transformDirection(to), c: w.c.clone().applyMatrix4(to)})).filter(w => w.c.z > .3 && Math.abs(w.n.z) > .5).sort((a, b) => a.c.z-b.c.z)[0]
    const open = this.list.filter(p => p.label === 'window').map(p => new THREE.Box3().setFromPoints(p.points.map(q => q.clone().applyMatrix4(to))).getCenter(new THREE.Vector3())).sort((a, b) => b.z-a.z)[0]
    const moon = open && open.z > 0 ? open : new THREE.Vector3(0, 1.45, back ? back.c.z-.04 : 2.5); return {geo: g, moon, pane: !(open && open.z > 0)}
  }
}
