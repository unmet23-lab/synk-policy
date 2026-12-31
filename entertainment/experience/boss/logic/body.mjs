// 머리와 두 손만으로 온몸을 세운다. 거인도, 손바닥 위 갑판에 선 작은 사람도 이 몸이다. 단위는 방 미터, 앞은 -z.
import {HAND} from './track.mjs'
export const BONES = ['head', 'chest', 'hips', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR']
export const REST = {head: [0, 1.52, 0], chest: [0, 1.12, 0], hips: [0, .95, 0], armL: [-.185, 1.42, 0], foreL: [-.185, 1.135, 0], armR: [.185, 1.42, 0], foreR: [.185, 1.135, 0],
  thighL: [-.095, .92, 0], shinL: [-.095, .5, 0], thighR: [.095, .92, 0], shinR: [.095, .5, 0]}
const EYE = [0, .115, -.085], UP = .285, FORE = .265
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v/l) }
export const spin = (q, v) => { const t = cross(q, v).map(k => 2*k), u = cross(q, t); return [v[0]+q[3]*t[0]+u[0], v[1]+q[3]*t[1]+u[1], v[2]+q[3]*t[2]+u[2]] }
export const mul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]
const yawOf = q => { const f = spin(q, [0, 0, -1]), u = spin(q, [0, 1, 0]), d = Math.abs(f[1]) > .8 ? u.map(v => v*-Math.sign(f[1])) : f; return Math.atan2(-d[0], -d[2]) }
const turnY = a => [0, Math.sin(a/2), 0, Math.cos(a/2)]
// 아래로 늘어뜨린 뼈를 원하는 방향으로 돌리되 팔꿈치가 꼬이지 않게 앞쪽을 함께 맞춘다
function aim(dir, front) {
  const y = norm(dir.map(v => -v)), x = norm(cross(y, front)), z = cross(x, y), t = x[0]+y[1]+z[2]
  if (t > 0) { const s = Math.sqrt(t+1)*2; return [(y[2]-z[1])/s, (z[0]-x[2])/s, (x[1]-y[0])/s, s/4] }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1+x[0]-y[1]-z[2])*2; return [s/4, (y[0]+x[1])/s, (z[0]+x[2])/s, (y[2]-z[1])/s] }
  if (y[1] > z[2]) { const s = Math.sqrt(1+y[1]-x[0]-z[2])*2; return [(y[0]+x[1])/s, s/4, (z[1]+y[2])/s, (z[0]-x[2])/s] }
  const s = Math.sqrt(1+z[2]-x[0]-y[1])*2; return [(z[0]+x[2])/s, (z[1]+y[2])/s, s/4, (x[1]-y[0])/s]
}
// row: 기록 한 줄. size: 손님 키의 비율. 뼈마다 [자리 셋, 회전 넷]을 돌려준다
export function rig(row, size = 1, out = BONES.map(() => new Float32Array(7))) {
  const head = [row[1], row[2], row[3]], hq = [row[4], row[5], row[6], row[7]], yaw = yawOf(hq)
  const back = spin(hq, EYE.map(v => -v*size)), neck = head.map((v, i) => v+back[i]), hands = [0, 1].map(k => row[8+k*HAND] ? [row[9+k*HAND], row[10+k*HAND], row[11+k*HAND]] : null)
  // 가슴은 머리를 천천히, 손을 조금 따라 돈다
  let twist = 0; for (const h of hands) if (h) { const a = Math.atan2(-(h[0]-neck[0]), -(h[2]-neck[2])); let d = a-yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.hypot(h[0]-neck[0], h[2]-neck[2]) > .3) twist += d*.18 }
  const cq = turnY(yaw+Math.max(-.6, Math.min(.6, twist))), f = spin(cq, [0, 0, -1])
  const bend = Math.max(0, Math.min(1, (1.52*size-neck[1])/.5)), lean = bend*.75, lq = mul(cq, [Math.sin(-lean/2), 0, 0, Math.cos(-lean/2)])
  const chest = neck.map((v, i) => v+spin(lq, [0, -.40*size, .02])[i]), hips = [chest[0]-f[0]*.06*lean, chest[1]-.17*size, chest[2]-f[2]*.06*lean]
  // 팔이 모자라면 허리가 먼저 따라 나간다
  const from = [...chest]
  for (let n = 0; n < 2; n++) for (let k = 0; k < 2; k++) if (hands[k]) {
    const sh = spin(lq, [.185*(k ? 1 : -1)*size, .30*size, 0]), d = hands[k].map((v, i) => v-chest[i]-sh[i]), l = Math.hypot(...d), over = Math.min(.16, l-(UP+FORE)*size+.01); if (over <= 0) continue
    for (let i = 0; i < 3; i++) { chest[i] += d[i]/l*over*.8; hips[i] += d[i]/l*over*(i === 1 ? .2 : .45) }
  }
  // 그래도 목이 늘어나 보이지 않을 만큼만
  const gone = Math.hypot(...chest.map((v, i) => v-from[i])), most = .1*size; if (gone > most) for (let i = 0; i < 3; i++) { const back = (chest[i]-from[i])*(1-most/gone); chest[i] -= back; hips[i] -= back*.55 }
  const set = (i, p, q) => { out[i].set(p, 0); out[i].set(q, 3) }
  set(0, neck, hq); set(1, chest, lq); set(2, hips, cq)
  for (let k = 0; k < 2; k++) {
    const s = k ? 1 : -1, sh = chest.map((v, i) => v+spin(lq, [.185*s*size, .30*size, 0])[i]), a = UP*size, b = FORE*size
    const w = hands[k] || sh.map((v, i) => v+spin(cq, [.04*s, -.53*size, -.08])[i])
    let d = w.map((v, i) => v-sh[i]), l = Math.hypot(...d); const dir = d.map(v => v/(l || 1))
    if (l > a+b-.004) { const over = l-(a+b-.004); for (let i = 0; i < 3; i++) sh[i] += dir[i]*over; l = a+b-.004 } // 닿지 않으면 어깨가 따라 나간다
    l = Math.max(.08, l)
    const c = Math.max(-1, Math.min(1, (a*a+l*l-b*b)/(2*a*l))), hint = norm([f[0]*-.35+spin(cq, [s, 0, 0])[0]*.45, -1, f[2]*-.35+spin(cq, [s, 0, 0])[2]*.45])
    const along = hint[0]*dir[0]+hint[1]*dir[1]+hint[2]*dir[2], side = norm(hint.map((v, i) => v-dir[i]*along)), h = a*Math.sqrt(1-c*c)
    const elbow = sh.map((v, i) => v+dir[i]*a*c+side[i]*h)
    set(3+k*2, sh, aim(elbow.map((v, i) => v-sh[i]), f)); set(4+k*2, elbow, aim(w.map((v, i) => v-elbow[i]), f))
    // 다리는 엉덩이에서 바닥까지. 앉으면 무릎이 앞으로 나온다
    const hip = hips.map((v, i) => v+spin(cq, [.095*s*size, -.03*size, 0])[i]), foot = [hip[0], .08*size, hip[2]], L = .42*size, fall = Math.min(2*L-.002, Math.max(.1, hip[1]-foot[1])), out2 = Math.sqrt(Math.max(0, L*L-fall*fall/4))
    const knee = [hip[0]+f[0]*out2, hip[1]-fall/2, hip[2]+f[2]*out2]
    set(7+k*2, hip, aim(knee.map((v, i) => v-hip[i]), f)); set(8+k*2, knee, aim(foot.map((v, i) => v-knee[i]), f))
  }
  return out
}
