// 손에 쥐는 규칙. 손가락을 오므린 만큼을 재고, 손에 닿은 물건 하나를 고르고, 주먹 안에 놓일 자리를 셈한다. 자리는 항구 미터다.
import {GROW} from './numbers.mjs'
import {palm} from './scoop.mjs'
import {mul, spin} from './body.mjs'
import {EARTH} from './ruin.mjs'
const un = q => [-q[0], -q[1], -q[2], q[3]], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), MAST = 44, CRANES = 2
export const SHUT = .76, OPEN = .9, REACH = 5.4 // 이만큼 모이면 쥔 것이고 이만큼 벌어지면 편 것이다. 손에서 9cm 안의 것이 잡힌다
// 손끝 넷이 손바닥 가운데로 모인 만큼. 편 손 1.19, 주먹 0.44
export function curl(h) { const c = palm(h), l = Math.hypot(h[77]-h[0], h[78]-h[1], h[79]-h[2]) || 1; let d = 0; for (const j of [9, 14, 19, 24]) d += Math.hypot(h[j*7]-c[0], h[j*7+1]-c[1], h[j*7+2]-c[2]); return d/4/l }
export const wrist = h => [h[73], h[74], h[75], h[76]]
// 주먹 한가운데
export const fist = h => { const n = spin(wrist(h), [0, -1, 0]); return palm(h).map((v, i) => (v+n[i]*.027)*GROW) }
// 손에 잡힐 조각들. 떨어져 있는 것과 컨테이너, 차, 배, 가로등은 하나씩, 크레인은 한 도막, 송신탑은 통째로 뽑힌다
export function pick(ruin, at, reach = REACH, want = -1) { // want: 화면에서 짚어 둔 조각. 바로 곁의 것보다 먼저 잡힌다
  const {pack, pose, owner} = ruin, h = pack.half; let best = -1, near = reach
  const fits = i => { const a = h[i*3], b = h[i*3+1], c = h[i*3+2], long = Math.max(a, b, c); return pack.home[i] === MAST || (long < 9 && a+b+c-long-Math.min(a, b, c) < 4.4) } // 주먹으로 감쌀 만한 굵기
  const see = (i, d) => { if (i === want) d -= 3; if (d < near && pack.home[i] !== EARTH && fits(i)) { near = d; best = i } }
  ruin.near(...at, reach, see)
  for (const b of ruin.bodies.values()) if (!b.grip && Math.hypot(b.p[0]-at[0], b.p[1]-at[1], b.p[2]-at[2]) < b.size+reach) for (const i of b.pieces) {
    const p = i*8, d = spin([-pose[p+4], -pose[p+5], -pose[p+6], pose[p+7]], [at[0]-pose[p], at[1]-pose[p+1], at[2]-pose[p+2]]); see(i, Math.hypot(...d.map((v, k) => Math.max(0, Math.abs(v)-h[i*3+k])))-.6) // 이미 떨어진 것이 조금 더 잘 잡힌다
  }
  if (best < 0) return null
  const own = owner[best], home = pack.home[best], b = own < 0 ? null : ruin.bodies.get(own); if (b && b.pieces.length <= 5 && b.size < 26) return [...b.pieces]
  const all = home === MAST, most = all ? 99 : home < CRANES ? 5 : 1, got = [best]
  for (let k = 0; k < got.length && got.length < most; k++) for (const l of ruin.links[got[k]]) {
    if (ruin.broken[l] || got.length >= most) continue; const o = pack.bonds[l*2] === got[k] ? pack.bonds[l*2+1] : pack.bonds[l*2]
    if (!got.includes(o) && owner[o] === own && (all || Math.hypot(pose[o*8]-at[0], pose[o*8+1]-at[1], pose[o*8+2]-at[2]) < 12)) got.push(o)
  }
  return got
}
// 쥔 자리: 물건에서 손에 잡힌 점(at)과 손에 대한 기울기(rq). 긴 것은 주먹이 감싸는 쪽으로 눕고 얇은 쪽은 주먹 한가운데로 온다. ends: 휘두를 때 부딪히는 두 끝
export function seat(ruin, b, h) {
  const {center, half} = ruin.pack, lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; for (const i of b.pieces) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], center[i*3+k]-half[i*3+k]); hi[k] = Math.max(hi[k], center[i*3+k]+half[i*3+k]) }
  const mid = lo.map((v, k) => (v+hi[k])/2), ext = lo.map((v, k) => (hi[k]-v)/2), long = ext.indexOf(Math.max(...ext)), next = Math.max(...ext.filter((_, k) => k !== long)), f = fist(h), q = wrist(h)
  const here = spin(un(b.q), f.map((v, k) => v-b.p[k])).map((v, k) => v+b.rest[k]), at = mid.map((v, k) => k === long || ext[k] > 2.6 ? clamp(here[k], lo[k]+Math.min(1.2, ext[k]), hi[k]-Math.min(1.2, ext[k])) : v)
  let turn = b.q; if (ext[long] > next*1.7) { // 가장 짧은 길로 돌려 눕힌다
    const e = [0, 0, 0]; e[long] = 1; const a = spin(b.q, e); let x = spin(q, [1, 0, 0]), d = a[0]*x[0]+a[1]*x[1]+a[2]*x[2]; if (d < 0) { x = x.map(v => -v); d = -d }
    const c = [a[1]*x[2]-a[2]*x[1], a[2]*x[0]-a[0]*x[2], a[0]*x[1]-a[1]*x[0], 1+d], l = Math.hypot(...c); turn = mul(c.map(v => v/l), b.q)
  }
  const ends = ext[long] > 5 ? [lo, hi].map(o => { const p = [...mid]; p[long] = o[long]; return p }) : []
  return {at, rq: mul(un(q), turn), ends}
}
// 쥔 물건이 그 손에서 놓일 자리와 기울기
export function carry(b, g, h) { const q = mul(wrist(h), g.rq), f = fist(h), o = spin(q, g.at.map((v, k) => v-b.rest[k])); return {p: f.map((v, k) => v-o[k]), q} }
// 놓는 빠르기를 조금 거든다. 던진 쪽에 선 것 하나를 골라 그 허리에 닿게 하고, 항구 밖으로는 나가지 않게 한다. 살며시 놓은 것은 그대로 떨어진다
export function aimed(ruin, p, v) {
  const {pose, owner} = ruin, side = Math.hypot(v[0], v[2]), fall = (v[1]+Math.sqrt(v[1]*v[1]+19.6*Math.max(0, p[1]-4)))/9.8; let at = [clamp(p[0]+v[0]*fall, -112, 112), 4, clamp(p[2]+v[2]*fall, -148, 148)], best = 1, to = null, mark
  if (side > 15) for (const [home, list] of ruin.homes) {
    if (home === EARTH || list.length < 4) continue; let n = 0; const c = [0, 0, 0]; for (const i of list) if (owner[i] < 0) { n++; for (let k = 0; k < 3; k++) c[k] += pose[i*8+k] }
    if (n < list.length*.4) continue; for (let k = 0; k < 3; k++) c[k] /= n
    const x = c[0]-p[0], z = c[2]-p[2], d = Math.hypot(x, z), off = Math.acos(clamp((x*v[0]+z*v[2])/(d*side), -1, 1))/.40, score = off*off+Math.abs(d-side*fall)/290; if (d > 18 && off < 1 && score < best) { best = score; to = c; mark = home }
  }
  if (to) at = to; const far = Math.hypot(at[0]-p[0], at[2]-p[2]), T = to ? far/clamp(side, 30, 50) : Math.max(.3, fall, far/50)
  const out = side > 15 ? [(at[0]-p[0])/T, (at[1]-p[1])/T+4.9*T, (at[2]-p[2])/T] : [...v], s = Math.hypot(out[0], out[2]), roll = Math.min(1.6, s*.05)/(s || 1)
  return {v: out, w: [out[2]*roll, 0, -out[0]*roll], at, mark, fast: (side > 15 || Math.hypot(...v) > 22) && Math.hypot(...out) > 8}
}
