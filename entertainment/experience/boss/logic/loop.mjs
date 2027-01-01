// 1막에서 내가 한 타격을 2막에서 거인이 되풀이할 차례로 바꾼다.
// 진짜 100m라면 몸이 훨씬 느리므로 휘두르는 순간만 골라 천천히 되감고, 그 사이는 기억할 틈으로 비운다.
import {LOOP, RAGE} from './numbers.mjs'
import {Track, mix, ROW} from './track.mjs'
import {siteAt} from './port.mjs'
const ease = f => f*f*(3-2*f)

const last = (list, ok) => { for (let i = list.length-1; i >= 0; i--) if (ok(list[i])) return list[i] }
export function strokes(blows) {
  const out = []
  for (const b of [...blows].sort((a, c) => a.t-c.t)) {
    const s = b.own ? last(out, o => o.own === b.own) : last(out, o => !o.own && o.hand === b.hand && b.t-o.last < .6 && Math.hypot(o.x-b.x, o.z-b.z) < 26 && !(b.kind === 'slam' && o.blows.some(p => p.kind === 'slam'))) // 손을 들었다가 다시 내려친 물은 새 타격이다
    if (s) {
      s.score += b.weight; s.last = b.t; s.blows.push(b)
      if (b.weight > s.top) Object.assign(s, {top: b.weight, key: b, t: b.t, x: b.x, y: b.y, z: b.z})
    } else out.push({hand: b.hand, t: b.t, last: b.t, x: b.x, y: b.y, z: b.z, top: b.weight, score: b.weight, key: b, own: b.own, blows: [b]})
  }
  for (const s of out) s.site = siteAt(s.x, s.z)
  return out
}
// 크게 때린 것부터 고르되 같은 자리만 몇 번이고 나오지 않게 새 자리를 먼저 친다. 바로 붙은 타격은 뒤로 미룰 뿐 버리지 않는다
export function choose(list, count = LOOP.strokes, gap = 1.2) {
  const picked = [], seen = new Map(), left = [...list], take = i => { const [s] = left.splice(i, 1); picked.push(s); seen.set(s.site, (seen.get(s.site) || 0)+1) }
  const thrown = left.reduce((p, s, i) => s.key.fast && (p < 0 || (s.site >= 0) >= (left[p].site >= 0)) ? i : p, -1); if (thrown >= 0 && count) take(thrown) // 힘껏 던진 것이 있으면 하나는 꼭 되돌려 받는다. 집을 맞힌 것, 그중 나중 것
  while (picked.length < count && left.length) {
    let best = 0, top = -1
    left.forEach((s, i) => {
      const v = s.score/(1+2.2*(seen.get(s.site) || 0))*(s.site < 0 ? .45 : 1)*(picked.some(p => Math.abs(p.t-s.t) < gap) ? .3 : 1)
      if (v > top) { top = v; best = i }
    })
    take(best)
  }
  return picked.sort((a, b) => a.t-b.t)
}
/** marks: {grab, face} 1막에서 배를 집은 때와 눈앞에 든 때. stirs: 부러뜨리지는 않았지만 물을 휘젓거나 넘어지던 것을 민 손길 */
export function plan(track, blows, marks, stirs = []) {
  const L = LOOP, list = choose(strokes(blows).filter(s => s.t < marks.grab-(s.key.fast ? 0 : .3))), parts = [], cues = [], feed = []
  let T = 0
  const play = (a, b, slow, free) => { const len = (b-a)*slow; parts.push({T, len, a, b, free}); T += len }
  const glide = (a, b, len, free) => { parts.push({T, len, a, b, glide: true, free}); T += len }
  // 잇달아 친 것은 한 토막으로 이어 되풀이한다. 토막이 겹치지 않으므로 타격 하나는 한 번만 나온다
  const runs = [], spans = []
  list.forEach((s, n) => {
    const from = Math.min(s.t-L.before, Math.max(s.t-2.5, s.blows[0].t-.3)), to = Math.max(s.t+L.after, Math.min(s.t+2.5, s.last+.1)) // 한 휘두름에 든 타격은 다 품는다
    spans.push({from, to, has: [[s, n]]}); if (s.own && s.blows[0].t < from+.3) spans.push({from: s.blows[0].t-.7, to: s.blows[0].t+.5, has: [], lift: true}) // 오래 들고 있다 던진 것은 쥐는 순간을, 오래 들여다보다 내려놓은 것은 놓는 순간을 따로 보인다
    if (s.own && s.last > to-.1) spans.push({from: s.last-.7, to: s.last+.5, has: [], drop: true})
  })
  for (const p of spans.sort((a, b) => a.from-b.from)) { const run = runs[runs.length-1]; if (run && p.from <= run.to+L.join) { run.to = Math.max(run.to, p.to); run.has.push(...p.has); run.lift &&= p.lift; run.drop &&= p.drop } else runs.push(p) }
  // 쥔 것과 던진 것은 늘 짝으로만 되풀이한다. 거인의 손에 무엇이 남아 있는 일은 없다
  const held = new Map(); for (const b of blows) if (b.own && runs.some(r => b.t >= r.from && b.t <= r.to)) held.set(b.own, (held.get(b.own) || 0)+1)
  const first = runs.length ? runs[0].from : Math.max(0, marks.grab-1.6)
  const idle = Math.max(0, first-L.wake/L.slow)
  play(idle, Math.max(idle, first), first > idle ? L.wake/(first-idle) : 1, !runs.length)
  if (first <= idle) { parts.pop(); T = 0; glide(first, first, L.wake, !runs.length) }
  let last = first, turns = 0
  runs.forEach((run, k) => {
    if (k) glide(last, run.from, runs[k-1].lift || run.drop ? 2.2 : L.wait-turns++*L.tighten) // 갈수록 떠올릴 틈이 짧아진다
    const begin = T, when = t => begin+(t-run.from)*L.slow, inside = o => o.t >= run.from && o.t <= run.to
    for (const [s] of run.has) { s.rise = when(s.t-L.before); s.T = when(s.t) }
    for (const b of blows) if (inside(b) && !(b.own && held.get(b.own) < 2)) {
      let n = list.findIndex(s => s.blows.includes(b)); if (n < 0) n = list.reduce((p, s, i) => Math.abs(s.t-b.t) < Math.abs(list[p].t-b.t) ? i : p, 0)
      cues.push({T: when(b.t), blow: b, stroke: n, main: b === list[n].key, run: k})
    }
    play(run.from, run.to, L.slow); last = run.to
  })
  const pick = marks.grab-1.3
  glide(last, pick, L.wait+.6, true)
  const reach = T; play(pick, marks.grab+.25, 3, true); const closed = T
  // 앞선 타격이 모두 제때 되풀이되면 무너짐도 1막과 조각 하나까지 같다. 빠뜨리거나 건너뛴 것이 있을 때만, 던져 맞힐 조각(던지던 순간에 서 있던 것)을 맞을 때까지 지킨다
  const told = new Set(cues.map(c => c.blow)), skip = parts.find(p => p.glide && !p.free && p.b-p.a > L.keep)
  for (const c of cues) if (c.blow.up) c.guard = blows.some(b => b.t < c.blow.t && !told.has(b)) || !!skip && skip.b <= c.blow.t
  cues.sort((a, b) => a.T-b.T); if (runs.length) for (const o of stirs) if (o.t >= parts[0].a) feed.push({stir: o})
  feed.push(...cues); feed.sort((a, b) => of(a).t-of(b).t || (of(a).n || 0)-(of(b).n || 0)) // 1막에서 있었던 차례 그대로
  return {parts, strokes: list, cues, feed, reach, closed, marks, length: T}
}
const of = e => e.blow || e.stir
// 되풀이의 때 T에 1막은 몇 초였나. 거인의 몸짓과 무너짐이 이 시계 하나를 함께 쓴다.
// 휘두름 사이의 틈에도 1막에서 흐른 만큼 흘려보낸다. 틈이 아주 길면 잔잔해진 뒤의 남은 때만 건너뛴다. 마지막 휘두름 뒤(free)에는 묶이지 않는다
export function beat(book, T) {
  let i = book.parts.length-1; while (i > 0 && book.parts[i].T > T) i--
  const p = book.parts[i], s = Math.min(p.len, Math.max(0, T-p.T)), all = p.b-p.a; if (p.free) return {i, t: null, end: null}
  const calm = p.len/RAGE.clock, some = Math.min(all, LOOP.keep), fast = p.glide && all > calm*1.5
  return {i, end: fast && some < all ? p.a+some : p.b, t: !p.len ? p.b : fast ? p.a+s/RAGE.clock+(some-calm)*(s/p.len)**2 : p.a+all*s/p.len}
}
export class Giant {
  constructor(track, book) { this.track = track; this.book = book; this.a = new Float32Array(ROW); this.b = new Float32Array(ROW); this.out = new Float32Array(ROW) }
  at(T) {
    const {parts} = this.book, p = last(parts, o => o.T <= T) || parts[0]
    const f = p.len ? Math.min(1, Math.max(0, (T-p.T)/p.len)) : 1
    if (!p.glide) return this.track.sample(p.a+(p.b-p.a)*f, this.out)
    return mix(this.track.sample(p.a, this.a), this.track.sample(p.b, this.b), ease(f), this.out)
  }
  // 배를 눈앞에 든 뒤: 지금의 내가 아니라 그때의 내가 고개를 기울인다. 몸을 다 일으킨 때부터다
  face(s) { return this.track.sample(Math.min(this.track.end, this.book.marks.face+.6+Math.max(0, s)*.55), this.out) }
}
export {Track}
