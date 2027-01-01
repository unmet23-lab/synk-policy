// 머리와 두 손만으로 온몸을 세운다. 거인도, 손바닥 위 갑판에 선 작은 사람도 이 몸이다. 단위는 방 미터, 앞은 -z.
import {HAND} from './track.mjs'
// 몸의 큰 뼈 열하나. 서울 하루(exp-seoul)의 남산 사람도 이 이름과 차례로 몸을 세우므로 늘리거나 바꾸지 않는다
export const BONES = ['head', 'chest', 'hips', 'armL', 'foreL', 'armR', 'foreR', 'thighL', 'shinL', 'thighR', 'shinR']
// 옷까지 입히는 뼈. 뒤에 더한 열여섯 개는 손목과, 두 뼈 사이에서 반만 도는 뼈다. 팔꿈치와 어깨, 무릎의 옷이 눌리지 않고 접힌다. 맨 끝 둘(twi)은 팔뚝을 따라 눕되 손이 비틀린 만큼 함께 돈다. 소매 속 팔 살갗이 쓴다
export const RIG = [...BONES, 'handL', 'handR', 'neck', 'spine', 'shoL', 'shoR', 'elbL', 'elbR', 'hipL', 'hipR', 'kneeL', 'kneeR', 'wriL', 'wriR', 'twiL', 'twiR']
const HALF = [[13, 1, 0], [14, 2, 1], [15, 1, 3], [17, 3, 4], [19, 2, 7], [21, 7, 8], [23, 4, 11], [16, 1, 5], [18, 5, 6], [20, 2, 9], [22, 9, 10], [24, 6, 12]], WRIST = 23, TWIST = 25
const EYE = [0, .115, -.085], UP = .285, FORE = .265, LEG = .42, NEAR = .27
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v/l) }
export const spin = (q, v) => { const t = cross(q, v).map(k => 2*k), u = cross(q, t); return [v[0]+q[3]*t[0]+u[0], v[1]+q[3]*t[1]+u[1], v[2]+q[3]*t[2]+u[2]] }
export const mul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]]
const ease = (x, a, b) => { const t = Math.max(0, Math.min(1, (x-a)/(b-a))); return t*t*(3-2*t) }
// 고개가 향한 쪽. 많이 숙일수록 눈길 대신 정수리가 향한 쪽을 본다. 어느 각도에서 딱 바꾸면 고개를 기울인 채 숙일 때 온몸이 한 번에 돌아간다
const yawOf = q => { const f = spin(q, [0, 0, -1]), u = spin(q, [0, 1, 0]), w = ease(Math.abs(f[1]), .6, .95), s = -Math.sign(f[1])/(Math.hypot(u[0], u[2]) || 1)*w, k = (1-w)/(Math.hypot(f[0], f[2]) || 1); return Math.atan2(-(f[0]*k+u[0]*s), -(f[2]*k+u[2]*s)) }
const turnY = a => [0, Math.sin(a/2), 0, Math.cos(a/2)]
// 아래로 늘어뜨린 뼈를 원하는 방향으로 돌리되 팔꿈치가 꼬이지 않게 앞쪽을 함께 맞춘다
const aim = (dir, front) => { const y = norm(dir.map(v => -v)), x = norm(cross(y, front)); return axes(x, y, cross(x, y)) }
function axes(x, y, z) { // 세 축에서 회전으로
  const t = x[0]+y[1]+z[2]
  if (t > 0) { const s = Math.sqrt(t+1)*2; return [(y[2]-z[1])/s, (z[0]-x[2])/s, (x[1]-y[0])/s, s/4] }
  if (x[0] > y[1] && x[0] > z[2]) { const s = Math.sqrt(1+x[0]-y[1]-z[2])*2; return [s/4, (y[0]+x[1])/s, (z[0]+x[2])/s, (y[2]-z[1])/s] }
  if (y[1] > z[2]) { const s = Math.sqrt(1+y[1]-x[0]-z[2])*2; return [(y[0]+x[1])/s, s/4, (z[1]+y[2])/s, (z[0]-x[2])/s] }
  const s = Math.sqrt(1+z[2]-x[0]-y[1])*2; return [(z[0]+x[2])/s, (z[1]+y[2])/s, s/4, (x[1]-y[0])/s]
}
const un = q => [-q[0], -q[1], -q[2], q[3]]
// 옷을 입힐 때 서 있던 자세: 팔은 옆으로 40도, 팔뚝은 앞으로 24도, 다리는 5.5도. 모형의 뼈(bake/giant.py의 zero)와 같다
export const ZERO = (() => {
  const r = Math.PI/180, way = (out, fwd) => [Math.sin(out)*Math.cos(fwd), -Math.cos(out)*Math.cos(fwd), -Math.sin(fwd)], front = [0, 0, -1], all = RIG.map(() => ({p: [0, 0, 0], q: [0, 0, 0, 1]})), go = (p, d, l) => p.map((v, i) => v+d[i]*l)
  all[0].p = [0, 1.52, 0]; all[1].p = [0, 1.12, 0]; all[2].p = [0, .95, 0]
  for (let k = 0; k < 2; k++) {
    const s = k ? 1 : -1, side = d => [d[0]*s, d[1], d[2]], a = side(way(40*r, .02)), b = side(way(31*r, 24*r)), l = side(way(5.5*r, 0)), sh = [.185*s, 1.42, 0], el = go(sh, a, UP), hip = [.095*s, .92, 0]
    all[3+k*2] = {p: sh, q: aim(a, front)}; all[4+k*2] = {p: el, q: aim(b, front)}; all[7+k*2] = {p: hip, q: aim(l, front)}; all[8+k*2] = {p: go(hip, l, LEG), q: aim(l, front)}
    all[11+k] = {p: go(el, b, FORE), q: mul(mul(aim(b, front), un(aim([0, -1, 0], front))), axes([0, 0, s], [s, 0, 0], [0, 1, 0]))}
  }
  for (const [h, , b] of [...HALF, [TWIST, , 11], [TWIST+1, , 12]]) all[h].p = all[b].p
  return all
})()
const BACK = ZERO.map(z => un(z.q))
// 한 방향에서 다른 방향으로 가장 짧게 돌린다. 팔과 다리는 이렇게만 이어 돌려 소매와 바지가 뼈 둘레로 비틀리지 않는다.
// 앞쪽을 기준으로 맞추면 팔이 바로 앞을 가리키며 수평을 넘는 순간 소매가 한 장에 반 바퀴 돌아간다
const turn = (a, b) => { const w = 1+a[0]*b[0]+a[1]*b[1]+a[2]*b[2], c = w > 1e-5 ? cross(a, b) : Math.abs(a[0]) < .7 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]), l = Math.hypot(...c, w > 1e-5 ? w : 0); return [c[0]/l, c[1]/l, c[2]/l, w > 1e-5 ? w/l : 0] }
const LIE = [0, 1].map(k => { // 옷을 입힐 때 뼈가 누워 있던 방향과, 팔이 가장 자주 가는 앞쪽 아래를 거쳐 돌리는 첫 걸음. 반대쪽 끝(등 뒤 위)으로는 팔이 가지 않아 뒤집히지 않는다
  const down = i => spin(ZERO[i].q, [0, -1, 0]), arm = down(3+k*2), fore = down(4+k*2), front = norm([k ? .5 : -.5, -.45, -.75]), out = [k ? .39 : -.39, -.868, .304], d = out[0]*front[0]+out[1]*front[1]+out[2]*front[2]
  return {arm, leg: down(7+k*2), hand: down(4+k*2), front, elbow: norm(out.map((v, i) => v-front[i]*d)), first: turn(arm, front), flat: turn(fore, arm)}
})
// 축 둘레로 비틀린 만큼(-π~π)과, 그 가운데 나눠 질 몫. 반 바퀴에 가까워지면 몫을 서서히 내려놓아, 반 바퀴를 넘는 순간 부호가 바뀌어도 소매가 뒤집히지 않는다
const rolled = (q, a) => { const t = 2*Math.atan2(q[0]*a[0]+q[1]*a[1]+q[2]*a[2], q[3]); return Math.atan2(Math.sin(t), Math.cos(t)) }, share = (roll, k) => k*roll*Math.min(1, (Math.PI-Math.abs(roll))/1.2), about = (a, r) => { const s = Math.sin(r/2); return [a[0]*s, a[1]*s, a[2]*s, Math.cos(r/2)] }
// 눈높이는 그대로인 채 고개만 깊이 숙이면 목이 그만큼 솟아 다리가 바닥에 닿지 않는다. 닿는 데까지 온몸을 내린다
export const settle = (row, size) => { const over = row[2]-(spin([row[4], row[5], row[6], row[7]], EYE)[1]+1.515)*size; if (over > 0) { row[2] -= over; for (const k of [0, 1]) for (let j = 0; j < 25; j++) row[10+k*HAND+j*7] -= over } return row }
// row: 기록 한 줄. size: 손님 키의 비율. 뼈마다 [자리 셋, 회전 넷]을 돌려준다
// wade: 물속에 선 거인의 발이 물밑으로 내려가는 만큼
export function rig(row, size = 1, out = RIG.map(() => new Float32Array(7)), wade = 0) {
  const head = [row[1], row[2], row[3]], hq = [row[4], row[5], row[6], row[7]], yaw = yawOf(hq)
  const back = spin(hq, EYE.map(v => -v*size)), neck = head.map((v, i) => v+back[i]), hands = [0, 1].map(k => row[8+k*HAND] ? [row[9+k*HAND], row[10+k*HAND], row[11+k*HAND]] : null)
  // 가슴은 머리를 천천히, 손을 조금 따라 돈다
  let twist = 0; for (const h of hands) if (h) { const a = Math.atan2(-(h[0]-neck[0]), -(h[2]-neck[2])); let d = a-yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); twist += d*.18*ease(Math.hypot(h[0]-neck[0], h[2]-neck[2]), .16, .44)*Math.min(1, (Math.PI-Math.abs(d))/.9) } // 손이 목 가까이 오거나 등 뒤로 돌아가면 서서히 놓는다
  const cq = turnY(yaw+Math.max(-.6, Math.min(.6, twist))), f = spin(cq, [0, 0, -1])
  const bend = Math.max(0, Math.min(1, (1.52*size-neck[1])/.5)), lean = bend*.75, lq = mul(cq, [Math.sin(-lean/2), 0, 0, Math.cos(-lean/2)])
  const chest = neck.map((v, i) => v+spin(lq, [0, -.40*size, .02])[i]), hips = [chest[0]-f[0]*.06*lean, chest[1]-.17*size, chest[2]-f[2]*.06*lean]
  // 팔이 모자라면 허리가 먼저 따라 나간다
  const from = [...chest]
  for (let n = 0; n < 2; n++) for (let k = 0; k < 2; k++) if (hands[k]) {
    const sh = spin(lq, [.185*(k ? 1 : -1)*size, .30*size, 0]), d = hands[k].map((v, i) => v-chest[i]-sh[i]), l = Math.hypot(...d), over = Math.min(.16, l-(UP+FORE)*size+.01); if (over <= 0) continue
    for (let i = 0; i < 3; i++) { chest[i] += d[i]/l*over*.8; hips[i] += d[i]/l*over*(i === 1 ? .2 : .45) }
  }
  // 그래도 목이 늘어나 보이지 않을 만큼만
  const gone = Math.hypot(...chest.map((v, i) => v-from[i])), most = .1*size; if (gone > most) for (let i = 0; i < 3; i++) { const back = (chest[i]-from[i])*(1-most/gone); chest[i] -= back; hips[i] -= back*.55 }
  const set = (i, p, q) => { out[i].set(p, 0); out[i].set(q, 3) }, knees = []
  set(0, neck, hq); set(1, chest, lq); set(2, hips, cq)
  for (let k = 0; k < 2; k++) {
    const s = k ? 1 : -1, sh = chest.map((v, i) => v+spin(lq, [.185*s*size, .30*size, 0])[i]), a = UP*size, b = FORE*size
    const w = hands[k] || sh.map((v, i) => v+spin(cq, [.04*s, -.53*size, -.08])[i])
    let d = w.map((v, i) => v-sh[i]), l = Math.hypot(...d); const dir = d.map(v => v/(l || 1))
    if (l > a+b-.004) { const over = l-(a+b-.004); for (let i = 0; i < 3; i++) sh[i] += dir[i]*over; l = a+b-.004 } // 닿지 않으면 어깨가 따라 나간다
    else if (l < NEAR*size) { const go = Math.min(NEAR*size-l, .1*size); for (let i = 0; i < 3; i++) sh[i] -= dir[i]*go; l += go } // 바짝 붙으면 물러난다. 팔꿈치가 끝까지 접히면 소매가 뾰족하게 늘어난다
    l = Math.max(.12*size, l)
    // 팔꿈치가 나가는 쪽도 앞쪽 아래에서부터 함께 돌려 온다. 한 방향으로 못 박으면 팔이 그쪽을 가리키는 순간 팔꿈치가 반대로 튄다
    const rest = LIE[k], c = Math.max(-1, Math.min(1, (a*a+l*l-b*b)/(2*a*l))), side = spin(turn(spin(lq, rest.front), dir), spin(lq, rest.elbow)), h = a*Math.sqrt(1-c*c)
    const elbow = sh.map((v, i) => v+dir[i]*a*c+side[i]*h)
    const up = norm(elbow.map((v, i) => v-sh[i])), low = norm(w.map((v, i) => v-elbow[i])), arm = mul(turn(spin(lq, rest.front), up), mul(lq, rest.first)); let fore = mul(turn(up, low), mul(arm, rest.flat))
    // 손목이 뒤집힌 만큼은 팔뚝이 나눠 진다. 소맷부리 한 곳에서만 비틀리면 천이 사탕 껍질처럼 조인다
    const i = 9+k*HAND, on = hands[k] && (row[i+3] || row[i+4] || row[i+5] || row[i+6]); if (on) {
      fore = mul(fore, about(rest.hand, share(rolled(mul(un(fore), mul([row[i+3], row[i+4], row[i+5], row[i+6]], BACK[11+k])), rest.hand), .4)))
    }
    set(3+k*2, sh, mul(arm, ZERO[3+k*2].q)); set(4+k*2, elbow, mul(fore, ZERO[4+k*2].q))
    // 다리는 엉덩이에서 바닥까지. 앉으면 무릎이 앞으로 나온다
    const hip = hips.map((v, i) => v+spin(cq, [.095*s*size, -.03*size, 0])[i]), foot = hip.map((v, i) => v+spin(cq, [.085*s*size, 0, 0])[i]), L = (LEG+wade*.42)*size; foot[1] = (.084-wade)*size // 발은 엉덩이보다 넓게 딛는다
    const drop = Math.max(.1, Math.min(hip[1]-foot[1], Math.sqrt(4*L*L-(.085*size)**2)-.002)), out2 = Math.sqrt(Math.max(0, L*L-(drop*drop+(.085*size)**2)/4)); foot[1] = hip[1]-drop
    const knee = hip.map((v, i) => (v+foot[i])/2+f[i]*out2)
    const thigh = norm(knee.map((v, i) => v-hip[i])), shin = norm(foot.map((v, i) => v-knee[i])), upper = mul(turn(spin(cq, rest.leg), thigh), cq), lower = mul(turn(thigh, shin), upper)
    knees[k] = knee
    set(7+k*2, hip, mul(upper, ZERO[7+k*2].q)); set(8+k*2, knee.map((v, i) => v+shin[i]*wade*.42*size), mul(lower, ZERO[8+k*2].q)) // 길어진 다리에서 정강이는 발에 붙여 둔다. 모자란 만큼은 무릎의 천이 늘어난다
    // 손목은 기록된 손을 그대로, 안 보이면 팔뚝을 따라간다
    set(11+k, w, on ? [row[i+3], row[i+4], row[i+5], row[i+6]] : mul(mul([...out[4+k*2].subarray(3)], BACK[4+k*2]), ZERO[11+k].q))
  }
  const half = (u, v) => { const s = u[0]*v[0]+u[1]*v[1]+u[2]*v[2]+u[3]*v[3] < 0 ? -1 : 1, m = u.map((q, i) => q+v[i]*s), l = Math.hypot(...m) || 1; return m.map(q => q/l) }
  for (const [h, a, b] of HALF) {
    const u = mul([...out[a].subarray(3)], BACK[a]), v = mul([...out[b].subarray(3)], BACK[b]); let m
    if (h < WRIST) m = half(u, v); else { const axis = LIE[h-WRIST].hand, own = mul(un(u), v), roll = rolled(own, axis), turned = about(axis, roll); m = mul(mul(u, half([0, 0, 0, 1], mul(own, about(axis, -roll)))), turned); set(h-WRIST+TWIST, out[b].subarray(0, 3), mul(u, turned)) } // 손목은 꺾인 것만 반으로 나누고, 비틀림은 팔 살갗이 손과 함께 돈다. 짧은 손목에서 비틀면 사탕 껍질처럼 조인다
    set(h, h === 21 || h === 22 ? knees[h-21] : out[b].subarray(0, 3), m)
  }
  return out
}
