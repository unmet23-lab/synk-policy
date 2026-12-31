// 휴대폰. 위치까지 아는 기기는 WebXR로 바닥에 붙이고, 아니면 뒤 카메라와 기울기로 같은 자리에 세운다.
// 카메라에 비친 것은 이 화면에만 쓴다. 보내지도 남기지도 않는다.
import * as THREE from './three.module.js'
import {bones} from './logic/fingers.mjs'
import {mul, spin} from './logic/body.mjs'
import {shape, SHAPES} from './logic/poses.mjs'
import {HELD, fovOf, turnOf, Finger} from './logic/phone.mjs'
export const held = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) && !/Quest|OculusBrowser|Pico/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const pulse = (k, v, ms) => { try { navigator.vibrate?.(v > .2 ? Math.round(ms*(.4+.6*Math.min(1, v))) : 0) } catch { /* 떨림이 없는 기기 */ } }
export class Phone {
  constructor(pack) { this.pinch = shape(bones(pack['right.bind']), SHAPES.pinch, 1); this.finger = new Finger(); this.out = {touch: true, head: new Float32Array(7), hands: [null, null], ray: [null, null], from: [null, null], press: [null, null], pulse}; this.joints = new Float32Array(175); this.off = new AbortController(); this.want = [0, 0, 0, 1]; this.drag = [0, -.75]; this.goal = null; this.dry = 0; this.q = null }
  // 손가락이 가리키는 쪽으로 팔 하나만큼 앞에 손을 둔다
  #hand(ray, from) {
    const o = this.out; if (!ray) { o.hands[1] = null; o.ray[1] = o.from[1] = null; return } o.ray[1] = ray; o.from[1] = from; const q = [...o.head.subarray(3, 7)], j = this.pinch, g = spin(q, [(j[28]+j[63])/2, (j[29]+j[64])/2, (j[30]+j[65])/2]), J = this.joints
    for (let n = 0; n < 25; n++) { const p = spin(q, [j[n*7], j[n*7+1], j[n*7+2]]), r = mul(q, [...j.subarray(n*7+3, n*7+7)]); for (let i = 0; i < 3; i++) J[n*7+i] = p[i]-g[i]+from[i]+ray[i]*.45; J.set(r, n*7+3) } o.hands[1] = J
  }
  // ---------- 카메라와 기울기 ----------
  async open(video) {
    const on = (t, n, f) => t.addEventListener(n, f, {signal: this.off.signal}), tilt = globalThis.DeviceOrientationEvent?.requestPermission?.().catch(() => 'denied') // 권한은 누른 그 순간에 함께 물어야 열린다
    this.video = video; try { await this.see(); await tilt } catch (e) { this.video = null; throw e }
    on(globalThis, 'deviceorientation', e => { if (e.beta == null || e.gamma == null) return; this.sensed = true; this.want = turnOf(e.alpha || 0, e.beta, e.gamma, screen.orientation?.angle ?? globalThis.orientation ?? 0) })
    const f = this.finger; on(globalThis, 'pointerdown', e => f.down(e.pointerId, e.clientX, e.clientY)); on(globalThis, 'pointermove', e => { if (!this.sensed && e.pointerId === f.id && f.on && !f.new && !f.grab) { f.pan ||= Math.hypot(e.clientX-f.ox, e.clientY-f.oy) > 12; if (f.pan) { this.goal = null; this.drag[0] += (e.clientX-f.x)*.004; this.drag[1] = Math.min(1, Math.max(-1.4, this.drag[1]+(e.clientY-f.y)*.004)) } } f.move(e.pointerId, e.clientX, e.clientY) }); on(globalThis, 'pointerup', e => f.up(e.pointerId, !f.pan)); on(globalThis, 'pointercancel', e => f.up(e.pointerId, false))
    on(document, 'visibilitychange', () => { if (document.hidden) return; if (this.stream.active === false) this.see().then(() => this.back?.(), () => this.gone?.()); else video.play().catch(() => {}) }); navigator.wakeLock?.request('screen').then(w => { this.wake = w }).catch(() => {}); return this
  }
  // 뒤 카메라를 연다. 다른 앱이 카메라를 가져가 끊겼을 때도 이리로 다시 온다
  async see() { this.stream = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: {ideal: 'environment'}, width: {ideal: 1920}, height: {ideal: 1080}}}); if (this.off.signal.aborted || !this.video) { this.stream.getTracks().forEach(t => t.stop()); throw new Error('closed') } this.video.srcObject = this.stream; await this.video.play() }
  get lost() { return !!this.stream && this.stream.active === false }
  fov(w, h) { return fovOf(this.video?.videoWidth || 1080, this.video?.videoHeight || 1920, w, h) }
  tilt(dt, camera) {
    if (!this.sensed) { if (this.goal && !this.finger.pan) this.goal.forEach((v, i) => { this.drag[i] += (v-this.drag[i])*Math.min(1, dt*1.6) }); const [y, x] = this.drag; this.want = mul([0, Math.sin(y/2), 0, Math.cos(y/2)], [Math.sin(x/2), 0, 0, Math.cos(x/2)]) }
    const a = this.q ??= [...this.want], b = this.want, d = a.reduce((s, v, i) => s+v*b[i], 0) < 0 ? -1 : 1, k = 1-Math.exp(-dt*22), q = a.map((v, i) => v+(b[i]*d-v)*k), l = Math.hypot(...q); this.q = q.map(v => v/l); const o = this.out; o.head.set([0, HELD, 0]); o.head.set(this.q, 3)
    const f = this.finger; if (!f.live) { this.#hand(null); return o } const t = Math.tan(camera.fov*Math.PI/360), r = spin(this.q, [(f.x/innerWidth*2-1)*t*camera.aspect, (1-f.y/innerHeight*2)*t, -1]), m = Math.hypot(...r); this.#hand(r.map(v => v/m), [0, HELD, 0]); return o
  }
  // ---------- WebXR ----------
  // 톡 치는 누름은 한 칸 사이에 끝나기도 해서, 그리는 칸이 아니라 기기가 보내는 신호로도 받는다
  #ray(t) { this.last = [spin([t.orientation.x, t.orientation.y, t.orientation.z, t.orientation.w], [0, 0, -1]), [t.position.x, t.position.y, t.position.z]] }
  async attach(session, ref) { const f = this.finger, on = (n, go) => session.addEventListener(n, e => { if (e.inputSource?.targetRayMode === 'screen') go(e) }); on('selectstart', e => { const t = e.frame.getPose(e.inputSource.targetRaySpace, ref())?.transform; if (t) { this.#ray(t); if (!f.on) f.down('xr', 0, 0) } }); on('select', () => { f.sure = true }); on('selectend', () => { if (f.on) f.up('xr', f.sure) }); const viewer = await session.requestReferenceSpace('viewer'); this.source = await session.requestHitTestSource({space: viewer}).catch(() => null) }
  read(frame, ref, session) {
    const v = frame.getViewerPose(ref); if (!v) return null; const {position: p, orientation: q} = v.transform, o = this.out, f = this.finger; o.head.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w]); let ray = false
    for (const s of session.inputSources) { if (s.targetRayMode !== 'screen') continue; const t = frame.getPose(s.targetRaySpace, ref)?.transform; if (!t) continue; ray = true; this.#ray(t); break }
    if (ray) { if (!f.on) f.down('xr', 0, 0) } else if (f.on) f.up('xr', f.sure); if (f.live && this.last) this.#hand(...this.last); else this.#hand(null)
    const hit = this.source && frame.getHitTestResults(this.source)[0]?.getPose(ref)?.transform; this.hit = hit && Math.abs(new THREE.Vector3(0, 1, 0).applyQuaternion(new THREE.Quaternion(hit.orientation.x, hit.orientation.y, hit.orientation.z, hit.orientation.w)).y) > .9 && hit.position.y < p.y-.5 ? [hit.position.x, hit.position.y, hit.position.z] : null; return o
  }
  close() { this.off.abort(); this.stream?.getTracks().forEach(t => t.stop()); if (this.video) this.video.srcObject = null; this.source?.cancel?.(); this.wake?.release?.().catch(() => {}); pulse(1, 0, 0) }
}
