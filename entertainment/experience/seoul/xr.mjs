// 헤드셋에서 머리와 두 손, 방의 바닥과 가구를 읽는다. 손 추적과 컨트롤러 어느 쪽이든 같은 몸이 나온다.
import * as THREE from './three.module.js'
import {bones, pose} from './logic/fingers.mjs'
import {mul, spin} from './logic/body.mjs'
const GRIP = {left: [-.5, .5, .5, .5], right: [-.5, -.5, -.5, .5]}, SIDES = ['left', 'right']
export const modeFor = async xr => { if (!xr) return null; for (const m of ['immersive-ar', 'immersive-vr']) if (await xr.isSessionSupported(m).catch(() => false)) return m; return null }
export const ask = (xr, mode, hand) => xr.requestSession(mode, hand ? {requiredFeatures: ['local-floor', 'hit-test'], optionalFeatures: ['dom-overlay', 'light-estimation'], domOverlay: {root: document.body}} : {requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'plane-detection', 'mesh-detection']})
export class Wearer {
  constructor(pack) { this.rest = {left: bones(pack['left.bind']), right: bones(pack['right.bind'])}; this.sides = {left: this.#side(), right: this.#side()}; this.out = {head: new Float32Array(7), hands: [null, null], ray: [null, null], from: [null, null], press: [null, null], pulse: (k, v, ms) => this.sides[SIDES[k]]?.pad?.pulse?.(Math.min(1, v), ms)?.catch?.(() => {})} }
  #side() { return {joints: new Float32Array(175), lost: 9, curl: .3, pad: null} }
  read(frame, ref, session, dt) {
    const v = frame.getViewerPose(ref); if (!v) return null
    const {position: p, orientation: q} = v.transform; this.out.head.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w]); const seen = {}
    for (const s of session.inputSources) {
      const h = this.sides[s.handedness]; if (!h) continue; const k = SIDES.indexOf(s.handedness)
      if (s.hand && frame.getJointPose) { let j = 0, ok = true; for (const o of s.hand.values()) { const t = frame.getJointPose(o, ref)?.transform; if (!t) { ok = false; break } h.joints.set([t.position.x, t.position.y, t.position.z, t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w], j++*7) } h.pad = null; seen[s.handedness] = ok && j === 25; this.out.ray[k] = this.out.from[k] = this.out.press[k] = null }
      else if (s.gripSpace) {
        const t = frame.getPose(s.gripSpace, ref)?.transform; if (!t) continue
        const b = s.gamepad?.buttons || [], hard = Math.max(b[0]?.value || 0, b[1]?.value || 0); h.curl += (hard*.7+.28-h.curl)*Math.min(1, dt*18); const o = t.orientation, wq = mul([o.x, o.y, o.z, o.w], GRIP[s.handedness]), back = spin(wq, [0, .02, .085]); pose(this.rest[s.handedness], [t.position.x+back[0], t.position.y+back[1], t.position.z+back[2]], wq, h.curl, h.joints)
        const a = s.gamepad?.hapticActuators?.[0]; h.pad = a || (s.gamepad?.vibrationActuator && {pulse: (x, ms) => s.gamepad.vibrationActuator.playEffect('dual-rumble', {duration: ms, strongMagnitude: x, weakMagnitude: x})}) || null
        const r = frame.getPose(s.targetRaySpace, ref)?.transform; if (r) { this.out.ray[k] = spin([r.orientation.x, r.orientation.y, r.orientation.z, r.orientation.w], [0, 0, -1]); this.out.from[k] = [r.position.x, r.position.y, r.position.z] } this.out.press[k] = hard; seen[s.handedness] = true
      }
    }
    SIDES.forEach((n, k) => { const h = this.sides[n]; h.lost = seen[n] ? 0 : h.lost+dt; this.out.hands[k] = h.lost < .25 ? h.joints : null }); return this.out
  }
}
// 벽, 가구, 바닥을 읽어 가림에 쓰고 도시를 놓을 자리를 고른다. 읽은 것은 기기 안에서만 쓰고 어디에도 남기지 않는다
export class Room {
  constructor() { this.parts = new Map(); this.stamp = 0 }
  read(frame, ref) {
    const seen = new Set(), take = (o, space, make) => {
      seen.add(o); const was = this.parts.get(o); if (was && was.at === o.lastChangedTime) return; const t = frame.getPose(space, ref)?.transform; if (!t) return
      const m = new THREE.Matrix4().fromArray(t.matrix), {points, index} = make(); points.forEach(p => p.applyMatrix4(m)); this.parts.set(o, {at: o.lastChangedTime, points, index, label: (o.semanticLabel || '').toLowerCase(), flat: !!o.polygon, up: Math.abs(new THREE.Vector3(0, 1, 0).transformDirection(m).y)}); this.stamp++
    }
    for (const o of frame.detectedPlanes || []) take(o, o.planeSpace, () => { const p = [...o.polygon].map(q => new THREE.Vector3(q.x, q.y, q.z)); return {points: p, index: THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(q.x, q.z)), []).flat()} })
    for (const o of frame.detectedMeshes || []) take(o, o.meshSpace, () => ({points: Array.from({length: o.vertices.length/3}, (_, i) => new THREE.Vector3().fromArray(o.vertices, i*3)), index: [...o.indices]}))
    if (frame.detectedPlanes || frame.detectedMeshes) for (const o of this.parts.keys()) if (!seen.has(o)) { this.parts.delete(o); this.stamp++ }
  }
  get list() { const all = [...this.parts.values()], fine = all.filter(p => !p.label.includes('global')); return fine.length > 2 ? fine : all }
  get floor() { const f = this.list.filter(p => p.label === 'floor' || (p.flat && !p.label && p.up > .9 && Math.abs(p.points[0].y) < .15)); return f.length ? f[0].points.reduce((a, p) => a+p.y, 0)/f[0].points.length : 0 }
  // 보는 쪽을 살짝 틀어서라도 앞이 가장 트인 곳에 도시를 놓는다
  place(x, z, yaw) {
    const solid = this.list.filter(p => !['floor', 'ceiling'].includes(p.label) && !(p.flat && p.up > .9 && p.points[0].y < .1)); if (!solid.length) return {x, z, yaw, y: this.floor}
    const box = solid.map(p => new THREE.Box3().setFromPoints(p.points)); let best = null
    for (let k = -6; k <= 6; k++) { const a = yaw+k*Math.PI/12, dx = -Math.sin(a), dz = -Math.cos(a); let free = 2.9; for (const b of box) for (const s of [-.8, 0, .8]) for (let d = .3; d < free; d += .1) { const px = x+dx*d-dz*s*Math.min(1, d), pz = z+dz*d+dx*s*Math.min(1, d); if (px > b.min.x-.05 && px < b.max.x+.05 && pz > b.min.z-.05 && pz < b.max.z+.05 && b.max.y > .12) { free = d; break } } const score = free-Math.abs(k)*.10; if (!best || score > best.score) best = {score, a} }
    return {x, z, yaw: best.a, y: this.floor}
  }
  // 진짜 벽과 가구 뒤로 도시가 가려지게 깊이만 그린다
  cover() { const P = [], I = []; for (const p of this.list) { if (p.label === 'floor' || p.label === 'ceiling' || (p.flat && !p.label && p.up > .9 && p.points[0].y < .1)) continue; const b = P.length/3; for (const q of p.points) P.push(q.x, q.y, q.z); for (const i of p.index) I.push(i+b) } if (!I.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g }
}
