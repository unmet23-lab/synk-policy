// 부두의 사람들. 내 불빛이 머물면 등을 들고 달아나고, 한참 지나면 돌아온다. 그래서 맞을 곳을 미리 알아야 한다.
import {LAMP} from './numbers.mjs'
import {SITES} from './port.mjs'
export class Crowd {
  constructor(sites = SITES) { this.sites = sites.map(s => ({...s, heed: 0, away: 0, rest: 0, lit: false, lost: 0, hit: 0, warned: false})) }
  // 사람 모형이 자리를 물고 있으므로 새 것으로 바꾸지 않고 제자리에서 처음으로 돌린다
  reset() { for (const s of this.sites) Object.assign(s, {heed: 0, away: 0, rest: 0, lit: false, lost: 0, hit: 0, warned: false}) }
  // 빛의 자리와 방향(단위 벡터). 새로 달아나기 시작한 자리를 돌려준다
  light(dt, from, dir) {
    const started = []
    for (const s of this.sites) {
      const dx = s.x-from.x, dy = 4-from.y, dz = s.z-from.z, d = Math.hypot(dx, dy, dz)
      const angle = Math.acos(Math.max(-1, Math.min(1, (dx*dir.x+dy*dir.y+dz*dir.z)/d)))
      s.lit = !!dt && angle < LAMP.half+Math.atan2(s.r*.55, d)
      s.heed = Math.max(0, Math.min(LAMP.dwell, s.heed+(s.lit ? dt : -dt*.6)))
      if (s.heed >= LAMP.dwell) { if (!s.warned) { s.warned = true; started.push(s) } s.rest = LAMP.back }
      else if (s.warned) { s.rest -= dt; if (s.rest <= 0 && !s.hit) s.warned = false }
      const goal = s.warned ? 1 : 0
      s.away += Math.max(-dt/LAMP.run/1.6, Math.min(dt/LAMP.run, goal-s.away))
    }
    return started
  }
  strike(i) {
    const s = this.sites[i]; if (!s) return {lost: 0, saved: 0}
    const left = s.people-s.lost, lost = Math.round(left*(1-s.away)*.85)
    s.lost += lost; s.hit++; return {lost, saved: left-lost}
  }
  get all() { return this.sites.reduce((n, s) => n+s.people, 0) }
  get alive() { return this.sites.reduce((n, s) => n+s.people-s.lost, 0) }
}
