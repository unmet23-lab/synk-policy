// 하루: 해의 자리와 시각, 그 시각의 빛. 손님이 쥔 해 구슬은 앞에 선 활 하나를 따라 움직인다.
export const ARC = {x: 0, y: .12, z: -.42, rx: .82, ry: 1.28}                  // 방 미터. 손님이 선 자리가 (0,0)
export const FIRST = 7.5*60, LAST = 23*60
const RAD = Math.PI/180, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, f) => a.map((v, i) => v+(b[i]-v)*f)
// 서울의 해 뜨고 지는 때(분). 날짜는 [해, 달, 날]
export function sunTimes(y, m, d) {
  const n = Math.round((Date.UTC(y, m-1, d)-Date.UTC(y, 0, 1))/864e5)+1, b = 2*Math.PI*(n-81)/364, eq = 9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b), dec = 23.45*RAD*Math.sin(2*Math.PI*(284+n)/365), lat = 37.55*RAD
  const half = Math.acos((Math.sin(-.833*RAD)-Math.sin(lat)*Math.sin(dec))/(Math.cos(lat)*Math.cos(dec)))/RAD*4, noon = 720-(126.98-135)*4-eq; return {up: noon-half, noon, down: noon+half}
}
// 활에서의 각도(0 동쪽 바닥, π 서쪽 바닥) ↔ 시각. 해가 지는 때를 활의 150도에 두어 밤도 손끝에서 이어진다
const marks = s => [[FIRST, 24], [s.noon, 90], [s.down, 148], [LAST, 171]]
const along = (v, t, a, b) => { let i = 0; while (i < t.length-2 && v > t[i+1][a]) i++; return t[i][b]+(v-t[i][a])/(t[i+1][a]-t[i][a])*(t[i+1][b]-t[i][b]) }
export const angleOf = (time, s) => along(clamp(time, FIRST, LAST), marks(s), 0, 1)*RAD
export const timeOf = (angle, s) => clamp(along(angle/RAD, marks(s), 1, 0), FIRST, LAST)
export const beadAt = a => [ARC.x+Math.cos(a)*ARC.rx, ARC.y+Math.sin(a)*ARC.ry, ARC.z]
export const angleFrom = (x, y) => clamp(Math.atan2(Math.max(0, y-ARC.y)/ARC.ry, (x-ARC.x)/ARC.rx), 24*RAD, 171*RAD)
// 시각의 빛. low: 해가 지평선에서 얼마나 떴나(-1 밤, 0 노을, 1 한낮)
export function light(time, s) {
  const rise = (time-s.up)/60, fall = (s.down-time)/60, hours = Math.min(rise, fall), high = clamp(hours/3.6), dusk = Math.exp(-(((hours-.15)/.85)**2)), gone = clamp(-hours/1.1), a = angleOf(time, s), elev = Math.max(2.2, 6+46*high**.8)*RAD
  const x = Math.cos(a), south = .42+.25*high, l = Math.hypot(x, south), dir = [x/l*Math.cos(elev), Math.sin(elev), south/l*Math.cos(elev)]
  const day = clamp((hours+.25)/1.3), sun = mix(mix([2.5, .92, .26], [2.55, 1.75, 1.02], clamp((hours-.1)/1.4)), [2.15, 2.0, 1.78], clamp((hours-1)/2.2)).map(v => v*day)
  const sky = mix(mix([.030, .040, .070], [.30, .26, .36], clamp(1-gone)), [.62, .69, .78], clamp((hours+.1)/1.8)), ground = mix([.02, .015, .012], [.30, .25, .2], day), night = clamp((.75-hours)/1.35)
  return {dir, sun, sky, ground, expose: .36+.42*night, night: night*night*(3-2*night), dusk, high, hours, evening: fall < rise}
}
