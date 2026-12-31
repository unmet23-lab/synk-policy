// 항구의 땅과 사람이 모인 자리. 원점은 손님이 서는 곳, 앞은 -z, 단위는 실물 미터.
import {SEA} from './numbers.mjs'
export const LAND = [
  {x0: -124, x1: -34, z0: -78, z1: 52, y: 2.2},   // 왼쪽 크레인 부두
  {x0: 34, x1: 124, z0: -66, z1: 52, y: 2.2},     // 오른쪽 창고 부두
  {x0: -124, x1: 124, z0: -159, z1: -104, y: 2.8} // 건너편 시내
]
export function ground(x, z) {
  for (const a of LAND) if (x >= a.x0 && x <= a.x1 && z >= a.z0 && z <= a.z1) return a.y
  return SEA.bed
}
export const SITES = [
  {id: 'crane-near', x: -48, z: -6, r: 13, people: 9}, {id: 'crane-far', x: -45, z: -47, r: 13, people: 9},
  {id: 'yard', x: -80, z: -22, r: 15, people: 8}, {id: 'sheds', x: 38, z: -14, r: 14, people: 11},
  {id: 'clock', x: 38, z: -54, r: 11, people: 10}, {id: 'mast', x: 72, z: -44, r: 13, people: 7},
  {id: 'tanks', x: 78, z: 25, r: 15, people: 6}, {id: 'town-left', x: -52, z: -110, r: 15, people: 14},
  {id: 'town-right', x: 34, z: -110, r: 15, people: 14}
]
export function siteAt(x, z, reach = 34) {
  let best = -1, least = reach
  SITES.forEach((s, i) => { const d = Math.max(0, Math.hypot(s.x-x, s.z-z)-s.r); if (d < least) { least = d; best = i } })
  return best
}
