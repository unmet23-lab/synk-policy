// 컨트롤러를 쥔 손이나 미리 짠 움직임에서 손가락 관절 스물다섯 개를 만든다. 뼈의 길이는 손 모형에서 온다.
import {mul, spin} from './body.mjs'
const inv = m => { // 회전과 자리만 있는 행렬(열 우선)의 역
  const o = [0, 0, 0]; for (let i = 0; i < 3; i++) o[i] = -(m[i*4]*m[12]+m[i*4+1]*m[13]+m[i*4+2]*m[14])
  return {r: [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]], p: o}
}
const quat = r => { // r = 원래 행렬의 열 우선 3×3 → 뒤집은 회전(전치)의 쿼터니언
  const m = (i, j) => r[i*3+j], t = m(0, 0)+m(1, 1)+m(2, 2); let q
  if (t > 0) { const s = Math.sqrt(t+1)*2; q = [(m(2, 1)-m(1, 2))/s, (m(0, 2)-m(2, 0))/s, (m(1, 0)-m(0, 1))/s, s/4] }
  else if (m(0, 0) > m(1, 1) && m(0, 0) > m(2, 2)) { const s = Math.sqrt(1+m(0, 0)-m(1, 1)-m(2, 2))*2; q = [s/4, (m(0, 1)+m(1, 0))/s, (m(0, 2)+m(2, 0))/s, (m(2, 1)-m(1, 2))/s] }
  else if (m(1, 1) > m(2, 2)) { const s = Math.sqrt(1+m(1, 1)-m(0, 0)-m(2, 2))*2; q = [(m(0, 1)+m(1, 0))/s, s/4, (m(1, 2)+m(2, 1))/s, (m(0, 2)-m(2, 0))/s] }
  else { const s = Math.sqrt(1+m(2, 2)-m(0, 0)-m(1, 1))*2; q = [(m(0, 2)+m(2, 0))/s, (m(1, 2)+m(2, 1))/s, s/4, (m(1, 0)-m(0, 1))/s] }
  return q
}
const un = q => [-q[0], -q[1], -q[2], q[3]]
const parent = j => j === 0 ? -1 : j < 5 ? (j === 1 ? 0 : j-1) : (j-5)%5 === 0 ? 0 : j-1
export function bones(bind) {
  const world = []
  for (let j = 0; j < 25; j++) { const a = inv(bind.subarray(j*16, j*16+16)); world.push({p: a.p, q: quat(a.r)}) }
  return world.map((w, j) => { const k = parent(j); if (k < 0) return {p: [0, 0, 0], q: [0, 0, 0, 1]}; const o = world[k], i = un(o.q); return {p: spin(i, w.p.map((v, n) => v-o.p[n])), q: mul(i, w.q)} })
}
// curl 0 편 손, 1 주먹
export function pose(rest, p, q, curl, out = new Float32Array(25*7)) {
  const at = []
  rest.forEach((b, j) => {
    const k = parent(j)
    if (k < 0) { at.push({p, q}); return }
    const o = at[k], place = spin(o.q, b.p); let r = mul(o.q, b.q)
    const seg = j < 5 ? j-1 : (j-5)%5, bend = j < 5 ? [0, .35, .6, 0][seg] : [0, 1.35, 1.6, 1.1, 0][seg]
    if (bend) { const a = -bend*curl/2; r = mul(r, [Math.sin(a), 0, 0, Math.cos(a)]) }
    at.push({p: place.map((v, n) => v+o.p[n]), q: r})
  })
  at.forEach((b, j) => { out.set(b.p, j*7); out.set(b.q, j*7+3) })
  return out
}
