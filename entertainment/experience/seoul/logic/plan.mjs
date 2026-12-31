// 짚은 차례대로 하루가 짜인다. 곳, 여는 때, 이동 시간은 모두 「서울 하루」 앱의 자료를 그대로 쓴다.
import {PLACES, AREAS} from '../day/core/places.mjs'
import {openings, timed, queued, visit} from '../day/core/hours.mjs'
import {now} from '../day/core/calendar.mjs'
import {firstDay} from '../day/core/when.mjs'
import * as ways from '../day/core/ways.mjs'
import {pack} from '../day/core/link.mjs'
export const HOME = 'https://synk.im/try/travel/', KEYS = Object.keys(AREAS), MOST = 6
export const KM = (a, b) => Math.hypot((a.lon-b.lon)*88.2, (a.lat-b.lat)*110.98)
const five = m => Math.ceil(m/5)*5, meal = t => t >= 675 && t <= 815 ? 'lunch' : t >= 1035 && t <= 1200 ? 'dinner' : null
export class Plan {
  constructor(date) { this.set = date; this.renew(); this.stops = []; this.ready = false }
  async open(base) { await ways.load(base); this.ready = true; this.#again(); return this }
  // 켜 둔 채 날이 바뀌면 새 판은 새 날로 짠다
  renew() { this.date = this.set || firstDay(now()) }
  // 여행 앱이 다시 셈해도 그대로인 시각: 5분 단위로 들고, 줄 서는 집은 그만큼 먼저 닿고, 배와 공연은 시작해서 끝날 때까지 머문다
  #sit(p, at, stay, wait = 40) {
    const list = openings(p, this.date), show = timed(list), line = show ? 0 : queued(p, this.date)
    for (const [from, until, last] of list) { const go = five(Math.max(at, from)), long = show ? until-from : stay; if (go-at <= wait+4 && go <= (line ? Math.max(from+5, last-line) : last) && go+long <= until) return {at: go, leave: go+long} } return null
  }
  // 길 자료가 고른 뒤에 도착하면 어림했던 시각을 실제 이동 시간으로 다시 센다
  #again() { this.stops.forEach((s, i) => { if (!i) return; const was = this.stops[i-1], go = this.travel(was.place, s.place); if (go === null) return; const at = Math.max(s.arrive, was.leave+go), long = s.leave-s.arrive, f = this.#sit(s.place, at, long, 120) || {at: five(at), leave: five(at)+long}; Object.assign(s, {go, arrive: f.at, leave: f.leave}) }) }
  get last() { return this.stops[this.stops.length-1] }
  // 이 언저리에서 그때 문을 연 곳 하나. spot: 짚은 자리, time: 해가 가리키는 시각(분)
  look(spot, time) {
    if (this.stops.length >= MOST) return null; time = five(time)
    const been = this.stops.map(s => s.id), had = new Set(this.stops.map(s => s.role)), kinds = this.stops.slice(-2).map(s => s.place.kind); let best = null
    for (const p of PLACES) {
      if (been.includes(p.id) || p.booking === 'must' || (this.ready && !ways.has(p.id))) continue
      const far = KM(p, spot); if (far > 1.6) continue
      const go = this.last ? this.travel(this.last.place, p) : 0; if (go === null) continue
      const at = Math.max(time, this.last ? this.last.leave+go : 0), f = this.#sit(p, at, Math.min(visit(p, this.date), 100)); if (!f || f.leave > 1410) continue
      const hungry = meal(f.at), eat = p.kind === 'eat'; if (eat && (!hungry || had.has(hungry))) continue
      if (p.kind === 'cafe' && (had.has('cafe') || hungry)) continue
      const dusk = f.at > 1000, score = -far*2.1-(f.at-at)*.03+(eat && hungry ? 1.5 : 0)+({walk: 1, market: .9, view: dusk ? 1.7 : .3, art: .6, shop: .2, play: .1, river: dusk ? .8 : .5, cafe: .3}[p.kind] || 0)-(kinds.includes(p.kind) ? 1.1 : 0)-(p.sure === 'high' ? 0 : .4)
      if (!best || score > best.score) best = {score, place: p, id: p.id, go, arrive: f.at, leave: f.leave, role: eat ? hungry : p.kind === 'cafe' ? 'cafe' : 'see', area: p.area}
    }
    return best
  }
  travel(a, b) { const m = this.ready ? ways.minutes(a.id, b.id) : KM(a, b)*4+8; return Number.isFinite(m) ? Math.round(m) : null }
  how(a, b) { try { return ways.how(a.id, b.id) } catch { return null } }
  // 실제로 지나는 길: [[경도, 위도], …]
  path(a, b) { let line = []; try { for (const leg of ways.path(a.id, b.id)?.legs || []) line.push(...(leg.path || (Array.isArray(leg.line) ? leg.line : []))) } catch { line = [] } return [[a.lon, a.lat], ...line, [b.lon, b.lat]] }
  add(s) { this.stops.push(s); return s }
  undo() { return this.stops.pop() }
  get link() { if (!this.stops.length) return HOME; const from = Math.max(360, Math.floor(this.stops[0].arrive/30)*30), area = {}; for (const s of this.stops) area[s.area] = 1; return HOME+pack({t: {date: this.date, from, to: Math.min(1560, Math.max(from+180, Math.ceil(this.last.leave/30)*30)), area, do: {}, food: {}, sub: {}, who: null, mood: null}, stops: this.stops}) }
}
