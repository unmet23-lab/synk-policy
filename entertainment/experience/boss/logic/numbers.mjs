// 이 작품의 치수와 박자. 항구는 늘 실물 미터로 적고, 1막에서만 전체를 1/59로 줄여 바닥에 놓는다.
export const GROW = 59                      // 키 1.7m가 100m가 되는 배수
export const ROOM = {w: 4.2, d: 5.4, h: 2.4} // 방을 읽지 못한 기기에서 쓰는 빈 방
export const SEA = {x0: -124, x1: 124, z0: -159, z1: 159, nx: 96, nz: 122, bed: -12}
export const BOAT = {x: 5, z: -74}           // 처음 떠 있는 자리
export const RAGE = {quiet: 5, most: 62, least: 34, lull: 5, clock: 2.4} // 1막: 조용한 첫머리, 가장 긴 길이, 가장 짧은 길이, 이만큼 손을 멈추면 끝, 항구 시계 배속
export const LOOP = {strokes: 5, wait: 4.8, tighten: .5, before: 1.15, after: .55, slow: 3.6, wake: 9, join: 1.2, keep: 8} // join: 이보다 짧은 틈은 끊지 않고 이어 되풀이한다. keep: 긴 틈에서 흘려보낼 1막의 초
export const TICK = .03                      // 부서짐과 물을 세는 한 칸(항구 초). 두 막이 같은 칸으로 세야 같은 폐허가 된다
export const LAMP = {half: .085, dwell: 1.5, run: 2.6, back: 5} // 불빛 반각, 알아채는 시간, 비우는 시간, 돌아오는 시간
