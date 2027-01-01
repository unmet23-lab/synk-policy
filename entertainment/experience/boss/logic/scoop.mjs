// 거인의 손이 배를 받칠 때의 자세. 모두 방 미터의 기록 한 줄로 만든다.
import {pose} from './fingers.mjs'
import {mul, spin} from './body.mjs'
import {HAND, ROW, mix, blend} from './track.mjs'
const un = q => [-q[0], -q[1], -q[2], q[3]], flat = (h, q = h.subarray(73, 77)) => spin(q, [0, 0, -1])
export const palm = h => [(h[70]+h[77])/2, (h[71]+h[78])/2, (h[72]+h[79])/2]
// 손가락이 뻗은 쪽. 손이 곧추서 있으면 other를 쓴다
export const heading = (h, other = 0) => { const f = flat(h); return Math.hypot(f[0], f[2]) > .4 ? Math.atan2(-f[0], -f[2]) : other }
// 손의 모양은 그대로 두고 손바닥 가운데를 at에, 방향을 q로 옮긴다
export function moved(h, at, q) {
  const c = palm(h), r = mul([...q], un(h.subarray(73, 77))), out = new Float32Array(175)
  for (let j = 0; j < 25; j++) { const o = j*7, p = spin(r, [h[o]-c[0], h[o+1]-c[1], h[o+2]-c[2]]); for (let i = 0; i < 3; i++) out[o+i] = at[i]+p[i]; out.set(mul(r, h.subarray(o+3, o+7)), o+3) }
  return out
}
// 팔뚝이 뱃머리에 걸리지 않게, 손가락은 몸에서 손으로 가는 쪽보다 조금 안쪽을 본다. way: 몸에서 손으로 가는 쪽
export const inward = (yaw, way, k) => { const s = k ? 1 : -1, d = Math.atan2(Math.sin(yaw-way), Math.cos(yaw-way))*s; return way+s*Math.max(.62, Math.min(1.15, d)) }
// 배를 받친 손. side: 왼손 0 오른손 1, at: 손바닥 가운데, yaw: 손가락이 뻗는 쪽, roll: 엎은 손에서 엄지를 위로 돌려 눕힌 만큼(손바닥이 위를 보면 π)
// hand를 주면 그 사람이 쥐었던 손가락 모양을 keep만큼 남긴다
export function tray(bone, side, at, yaw, {hand = null, keep = .5, roll = Math.PI, curl = .3} = {}) {
  const a = (side ? -roll : roll)/2, g = pose(bone, [0, 0, 0], mul([0, Math.sin(yaw/2), 0, Math.cos(yaw/2)], [0, 0, Math.sin(a), Math.cos(a)]), curl), c = palm(g)
  for (let j = 0; j < 25; j++) for (let i = 0; i < 3; i++) g[j*7+i] += at[i]-c[i]
  if (hand) { const m = moved(hand, at, g.subarray(73, 77)); for (let j = 0; j < 25; j++) blend(g, m, keep, g, j*7) }
  return g
}
// 넘친 만큼. 한계에 닿는 자리에서 움직임이 꺾이지 않는다
export const over = (u, r = .05) => u > r ? u : u < -r ? 0 : (u+r)**2/(4*r)
// 손이 닿지 않으면 몸을 숙이고 다가간다. 팔은 늘어나지 않고, 배를 들지 않은 손은 몸을 따라 함께 간다
// way: 배에서 몸이 있는 쪽. 주면 고개가 배 바로 위를 지나가도 늘 그쪽으로 물러난다. 없으면 지금 고개가 있는 쪽으로 물러난다
export function lean(row, k, size = 1, reach = .5, stay = 0, kneel = 0, way = null) {
  const q = row.subarray(4, 8), f = flat(null, q), l = Math.hypot(f[0], f[2]) || 1, fx = f[0]/l, fz = f[2]/l, s = (k ? .17 : -.17)*size, p = 9+k*HAND, was = [row[1], row[2], row[3]]
  if (row[8+k*HAND]) for (let n = 0; n < 9; n++) {
    const d = [row[p]-row[1]+fz*s+fx*.03, row[p+1]-row[2]+.21*size, row[p+2]-row[3]-fx*s+fz*.03], far = Math.hypot(...d), more = far-reach*size
    if (more > 0) for (let i = 0; i < 3; i++) row[1+i] += d[i]/far*more*.6
  }
  // 낮은 손에 든 것을 내려다볼 때는 허리를 굽히는 대신 무릎을 꿇는다. 팔뚝이 물 가까이 눕고 얼굴이 가까워진다
  if (kneel && row[8+k*HAND]) {
    const [x, y, z] = [0, 1, 2].map(i => (row[p+70+i]+row[p+77+i])/2); row[2] -= over(row[2]-y-(.43+.2*(1-kneel))*size)
    const dx = row[1]-x, dz = row[3]-z, d = Math.hypot(dx, dz) || 1, need = .37*size*kneel*Math.max(0, Math.min(1, (.62*size-(row[2]-y))/.12)); const [u, v] = way || [dx/d, dz/d], go = over(Math.sqrt(Math.max(0, need*need-(dz*u-dx*v)**2))-dx*u-dz*v); row[1] += u*go; row[3] += v*go
  }
  row[2] = Math.max(.4*size, row[2]); const o = 8+(1-k)*HAND, by = [row[1]-was[0], (row[2]-was[1])*.62, row[3]-was[2]]
  if (row[o] && stay < 1) for (let j = 0; j < 25; j++) for (let i = 0; i < 3; i++) row[o+1+j*7+i] += by[i]*(1-stay)
  return row
}
export const withHand = (row, k, hand) => { const r = row.slice(); r[8+k*HAND] = 1; r.set(hand, 9+k*HAND); return r }
export const handOf = (row, k) => row.subarray(9+k*HAND, 8+(k+1)*HAND)
// 한 손에서 다른 손으로. 손이 뒤집히는 동안에도 손가락이 뭉개지지 않게 손바닥째 돌린다
export function slide(a, b, f) { const t = new Float32Array(7); blend([...palm(a), ...a.subarray(73, 77)], [...palm(b), ...b.subarray(73, 77)], f, t, 0); const q = t.subarray(3), m = moved(a, t, q), n = moved(b, t, q); for (let j = 0; j < 25; j++) blend(m, n, f, m, j*7); return m }
// 두 자세 사이
export function glide(a, b, f, out = new Float32Array(a.length)) {
  const hands = [0, 1].map(k => a[8+k*HAND] && b[8+k*HAND] ? slide(handOf(a, k), handOf(b, k), f) : null)
  mix(a, b, f, out); hands.forEach((h, k) => { if (h) out.set(h, 9+k*HAND) }); return out
}
// 기록 한 줄의 세 덩이(머리와 두 손)마다 [켜졌는지 적힌 자리, 마디마다 시작하는 자리]
const PARTS = [[0, [1]], ...[0, 1].map(k => [8+k*HAND, Array.from({length: 25}, (_, j) => 9+k*HAND+j*7)])], sum = new Float64Array(ROW), sign = new Int8Array(ROW)
// 앞뒤 w초의 기록을 모두 섞은 몸짓. 가까운 때일수록 무겁고 끝은 0으로 스러진다. 몇 점만 떠서 섞으면 빨리 되감을 때 지난 휘두름이 그 점에 들고 날 때마다 거인이 떤다. 이렇게 하면 물살에 흔들리듯 천천히 움직인다
export function soft(track, t, w, out) {
  track.sample(t, out); const a = track.rows, lo = track.find(t); if (!(w > 0) || !a.length) return out
  for (const [on, spots] of PARTS) {
    let all = !on || out[on] ? 1/(1+(w/.05)**2) : 0; for (const p of spots) for (let i = p; i < p+7; i++) sum[i] = out[i]*all
    for (const step of [-1, 1]) {
      let last = out; sign.fill(1)
      for (let n = step < 0 ? lo : lo+1; a[n]; n += step) {
        const row = a[n], x = (row[0]-t)/w; if (x*x >= 1) break; if (on && !row[on]) continue
        const k = (1-x*x)**2; all += k
        for (const p of spots) { // 회전은 이웃한 줄과 부호를 맞춰 간다
          if (last[p+3]*row[p+3]+last[p+4]*row[p+4]+last[p+5]*row[p+5]+last[p+6]*row[p+6] < 0) sign[p] = -sign[p]; const s = k*sign[p]
          sum[p] += row[p]*k; sum[p+1] += row[p+1]*k; sum[p+2] += row[p+2]*k; sum[p+3] += row[p+3]*s; sum[p+4] += row[p+4]*s; sum[p+5] += row[p+5]*s; sum[p+6] += row[p+6]*s
        }
        last = row
      }
    }
    if (!all) continue; if (on) out[on] = 1
    for (const p of spots) { const l = Math.hypot(sum[p+3], sum[p+4], sum[p+5], sum[p+6]) || 1; for (let i = 0; i < 7; i++) out[p+i] = sum[p+i]/(i < 3 ? all : l) }
  }
  return out
}
