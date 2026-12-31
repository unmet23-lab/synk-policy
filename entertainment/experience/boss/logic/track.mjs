// 1막에서 머리와 두 손이 지나간 길. 기기 안에서만 쓰고 어디에도 저장하거나 보내지 않는다.
// 한 줄 = 시각, 머리 7, 손마다 켜짐 1 + 관절 25개 × 7
export const JOINTS = 25, HAND = 1+JOINTS*7, ROW = 1+7+HAND*2
export class Track {
  constructor(rate = 36) { this.rate = rate; this.clear() }
  clear() { this.rows = []; this.seen = [-1, -1] }
  get end() { return this.rows.length ? this.rows[this.rows.length-1][0] : 0 }
  add(t, head, hands) {
    if (this.rows.length && t-this.end < 1/this.rate-.001) return false
    const row = new Float32Array(ROW); row[0] = t; row.set(head, 1)
    hands.forEach((h, k) => { if (h) { row[8+k*HAND] = 1; row.set(h, 9+k*HAND) } })
    // 손이 잠깐 안 잡히면 마지막 자리를 켜짐까지 물려받고, 되찾으면 비었던 줄을 두 자리 사이로 잇는다. 거인의 팔은 사라지지도 튀지도 않는다
    const {rows, seen} = this, n = rows.length, last = rows[n-1]
    for (let k = 0; k < 2; k++) {
      const p = 8+k*HAND
      if (!hands[k]) { if (last) row.set(last.subarray(p, p+HAND), p); continue }
      const from = seen[k] < 0 ? n : Math.max(seen[k], n-Math.round(this.rate*1.2)), was = rows[from]
      if (was) for (let i = from+1; i < n; i++) { const f = (i-from)/(n-from), e = f*f*(3-2*f); for (let j = 0; j < JOINTS; j++) blend(was, row, e, rows[i], p+1+j*7) }
      seen[k] = n
    }
    rows.push(row); return true
  }
  sample(t, out = new Float32Array(ROW)) {
    const a = this.rows; if (!a.length) return out
    let lo = 0, hi = a.length-1
    if (t <= a[0][0]) return out.set(a[0]), out
    if (t >= a[hi][0]) return out.set(a[hi]), out
    while (hi-lo > 1) { const m = (lo+hi) >> 1; if (a[m][0] <= t) lo = m; else hi = m }
    return mix(a[lo], a[hi], (t-a[lo][0])/(a[hi][0]-a[lo][0]), out)
  }
}
const spin = (a, b, f, out, p) => {
  let dot = 0; for (let k = 0; k < 4; k++) dot += a[p+k]*b[p+k]
  const s = dot < 0 ? -1 : 1; let l = 0
  for (let k = 0; k < 4; k++) { out[p+k] = a[p+k]*(1-f)+b[p+k]*s*f; l += out[p+k]**2 }
  l = Math.sqrt(l) || 1; for (let k = 0; k < 4; k++) out[p+k] /= l
}
export const blend = (a, b, f, out, p) => { for (let k = 0; k < 3; k++) out[p+k] = a[p+k]+(b[p+k]-a[p+k])*f; spin(a, b, f, out, p+3) }
export function mix(a, b, f, out = new Float32Array(ROW)) {
  out[0] = a[0]+(b[0]-a[0])*f
  const one = p => blend(a, b, f, out, p)
  one(1)
  for (let h = 0; h < 2; h++) {
    const p = 8+h*HAND, has = a[p] || b[p]; out[p] = has ? 1 : 0
    const only = !a[p] ? b : !b[p] ? a : null // 한쪽에서만 잡힌 손은 섞지 않는다
    if (only) out.set(only.subarray(p+1, p+HAND), p+1); else for (let j = 0; j < JOINTS; j++) one(p+1+j*7)
  }
  return out
}
