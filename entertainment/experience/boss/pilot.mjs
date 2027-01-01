// 헤드셋 없이 끝까지 도는 몸. PC와 휴대폰, 시험과 미리 보기 영상에 쓴다. 손의 길은 사람이 휘두르는 박자로 적었다. 손님이 화면을 누르면 finger.mjs가 손을 이어받는다
import {bones, pose} from './logic/fingers.mjs'
import {mul} from './logic/body.mjs'
import {blend} from './logic/track.mjs'
import {spring} from './finger.mjs'
const ease = f => f*f*(3-2*f), lerp = (a, b, f) => a.map((v, i) => v+(b[i]-v)*f)
const him = play => play.boat.p.clone().set(play.big[1]*59, play.big[2]*59, play.big[3]*59).applyMatrix4(play.world.matrix).toArray() // 거인의 눈이 있는 자리
const euler = (y, x, z = 0) => mul(mul([0, Math.sin(y/2), 0, Math.cos(y/2)], [Math.sin(x/2), 0, 0, Math.cos(x/2)]), [0, 0, Math.sin(z/2), Math.cos(z/2)])
// [치는 때, 손, 시작, 닿는 곳, 주먹]
export const HITS = [
  [5.6, 0, [-.56, 1.68, -.10], [-.2, .68, -.34], 0], [8.6, 1, [.44, 1.84, -.10], [.16, .03, -.44], 0], [11.4, 1, [.35, .95, -.5], [.86, .5, -.86], 1],
  [18.3, 0, [-.34, 1.82, -.16], [-.62, .42, -.76], 1], [21.3, 1, [.56, 1.84, .02], [.82, .12, -.18], 0], [24.2, 1, [.72, 1.70, -.04], [1.1, .16, .42], 1],
  [31, 1, [.95, 1.2, -.4], [1.15, .62, -.6], 0], [34.5, 0, [-.44, 1.80, -.08], [-.95, .2, -.42], 1], [38.5, 1, [.34, 1.84, -.12], [.1, .03, -.6], 0]
]
// [쥐는 때, 손, 쥐는 곳, 들어 올린 곳, 던지는 때, 놓는 곳]
export const THROWS = [[13.3, 0, [-.40, .31, -.50], [-.44, 1.70, .10], 15.2, [-.42, 1.26, -.56]], [26.6, 0, [-.45, .2, -.45], [-.46, 1.72, .10], 28.5, [-.03, 1.18, -.62]]]
const GAZE = {rise: 1, held: 1, rewind: 3, lifted: 2, face: 1, after: 1, shade: 1, rest: 1} // 그 장면에서 손가락을 따라 고개가 도는 만큼
export class Pilot {
  constructor(pack, hits = HITS, throws = THROWS) { this.hits = hits; this.throws = throws; this.rest = ['left', 'right'].map(s => bones(pack[s+'.bind'])); this.hands = [new Float32Array(175), new Float32Array(175)]; this.head = new Float32Array(7); this.finger = null; this.free = -9 }
  // 그 둘레에서 손에 쥐기 좋은 컨테이너 하나. 주먹 한가운데가 거기에 오는 손바닥 자리를 준다
  box(ruin, near) {
    let best = null, top = 9; const {pack, pose} = ruin; for (let i = 0; i < ruin.n; i++) { const b = ruin.owner[i] < 0 ? null : ruin.bodies.get(ruin.owner[i]); if (pack.mass[i] < 30 || pack.mass[i] > 36 || (b && (!b.still || b.pieces.length > 3)) || pose[i*8+1] < 3) continue; const d = Math.hypot(pose[i*8]/59-near[0], pose[i*8+1]/59-near[1], pose[i*8+2]/59-near[2]); if (d < top) { top = d; best = i } }
    if (best === null) return near; const p = [0, 1, 2].map(k => pose[best*8+k]/59); return [p[0], p[1]+.045, p[2]]
  }
  away(f, eye, look, hands) { eye[2] += this.back*f; look[0] += (this.turn || 0)*f; look[1] += (this.lift ?? .42)*f; hands.forEach(h => { h.p = [h.p[0]*(1+.3*f), h.p[1]-.1*f, h.p[2]+this.back*f] }) } // 촬영: 한 걸음 뒤에서 방을 보다가 다가선다
  body(play, t, dt) {
    const s = play.state, H = this.head, f0 = this.finger; f0?.beat(dt); let look, mine = null, cap = 99, eye = [Math.sin(t*.7)*.012, 1.62+Math.sin(t*1.1)*.006, Math.sin(t*.5)*.012], hands = [{p: [-.27, .98, -.24], c: .25}, {p: [.27, .98, -.24], c: .25}], roll = 0
    const at = play.t || 0, G = 59
    if (s === 'wait' || s === 'rise') { look = [0, -.72]; if (this.back && s === 'rise') this.away(ease(Math.min(1, play.st/3)), eye, look, hands) }
    else if (s === 'rage') {
      look = [Math.sin(at*.4)*.2, -.72]; let lean = [0, 0, 0]; const free = [1, 1]; const calm = !this.hits.some(([T]) => at > T-.5 && at < T+.25) && !this.throws.some(([T, , , , T1]) => at > T-.4 && at < T1+.3); // 마우스를 움직이면 치는 순간만 마저 하고 바로 손을 내준다
      mine = f0?.rage(play, H, hands, this.put, dt, calm); const own = (k, u) => { free[k] = Math.min(free[k], 1-ease(Math.max(0, Math.min(1, u)))) } // free: 그 손이 쉬는 만큼
      if (mine) { look = lerp(look, mine.look, mine.heed); lean = mine.lean; this.free = at+.3 } // 손님이 치는 동안에 지나간 차례는 건너뛴다
      for (const [T, k, a, b, c] of this.hits) {
        const f = at-T; if (f < -1.5 || f > 1.2 || T-1.5 < this.free) continue
        const home = hands[k].p; let p; own(k, Math.min((f+1.5)/.5, (1.2-f)/.5))
        if (f < -.42) p = lerp(home, a, ease((f+1.5)/1.08)); else if (f < 0) p = lerp(a, b, ((f+.42)/.42)**2); else if (f < .22) p = lerp(b, lerp(b, a, -.08), f/.22); else p = lerp(lerp(b, a, -.08), home, ease((f-.22)/.98))
        hands[k] = {p, c}; const w = ease(Math.max(0, Math.min(1, f < 0 ? (f+1.5)/1.2 : 1-f/1.2))), y = Math.atan2(-b[0], -b[2]); look = [look[0]*(1-w)+y*.8*w, look[1]*(1-w)-(b[1] < .3 ? .95 : .72)*w]
        hands[1-k].p = hands[1-k].p.map((v, i) => v+[b[0]*.6*w, -Math.max(0, 1.62-b[1]-.84)*w*.8, b[2]*.45*w][i]); lean = lerp(lean, [b[0]*.6, -Math.max(.06, 1.62-b[1]-.84), b[2]*.45], w) // 낮은 것을 칠 때는 무릎을 굽힌다
      }
      for (const [T, k, near, high, T1, go] of this.throws) { // 손을 뻗어 쥐고, 머리 위로 들어 올렸다가, 앞으로 던진다
        if (at < T-1.4 || at > T1+1.1 || T-1.4 < this.free) { this.spot = null; continue } if (at < T-.3 || !this.spot) this.spot = this.box(play.ruin, near); own(k, Math.min((at-T+1.4)/.5, (T1+1.1-at)/.5)); const at0 = this.spot, home = hands[k].p, on = (a, b) => ease(Math.max(0, Math.min(1, (at-a)/(b-a)))), up = on(T+.12, T+1.15), f = Math.max(0, Math.min(1, (at-T1+.36)/.36)), past = lerp(go, [go[0]+.05, go[1]-.55, go[2]-.22], on(T1, T1+.4))
        let p = lerp(home, at0, on(T-1.4, T-.12)); p = lerp(p, high, up); if (f > 0) p = lerp(high, go, f*f*(1.6-.6*f)); if (at > T1) p = lerp(past, home, on(T1+.3, T1+1.1))
        const w = on(T-1.4, T-.3)*(1-on(T+.2, T+1)), w2 = on(T+.5, T+1.2)*(1-on(T1+.4, T1+1.1)); hands[k] = {p, c: at < T-.06 ? .12 : at < T1-.02 ? 1 : .15, palm: 1-up}
        look = [look[0]*(1-Math.max(w, w2))+.55*w-.02*w2, look[1]*(1-Math.max(w, w2))-.95*w-.42*w2]; lean = lean.map((v, i) => v*(1-Math.max(w, w2))+[at0[0]*.62, -.56, at0[2]*.42][i]*w); hands[1-k].p = hands[1-k].p.map((v, i) => v+[at0[0]*.4*w, -.42*w, at0[2]*.3*w][i])
      }
      if (!mine) play.move.forEach((m, k) => { m.calm = free[k] > .999 && free[1-k] < .999 }) // 다른 손이 칠 때 숙이는 몸을 따라 내려올 뿐인 손은 물이나 헬리콥터를 치지 않는다
      eye = eye.map((v, i) => v+lean[i])
      // 팔은 늘어나지 않는다. 손이 멀면 어깨와 머리가 함께 따라간다
      const stood = eye; for (let n = 0; n < 3 && !mine; n++) hands.forEach((h, k) => { const d = [h.p[0]-eye[0]-(k ? .16 : -.16), h.p[1]-eye[1]+.2, h.p[2]-eye[2]-.06], l = Math.hypot(...d), over = l-.52; if (over > 0) eye = eye.map((v, i) => v+d[i]/l*over) })
      hands.forEach((h, k) => { h.p = h.p.map((v, i) => v+(eye[i]-stood[i])*(i === 1 ? .5 : 1)*free[k]) }) // 쉬는 손은 몸을 따라간다
      this.put = hands.map(h => h.p); if (this.back) this.away(1-ease(Math.max(0, Math.min(1, (at-1.5)/1.2))), eye, look, hands)
    } else if (s === 'hush' || s === 'held' || s === 'dive') {
      const b = play.boat.p, f = Math.min(1, play.st/2.6), down = [b.x/G, b.y/G+.06, b.z/G]
      if (s === 'hush') { look = [Math.atan2(-b.x, -b.z), -.72-.25*ease(f)]; const go = ease(Math.max(0, Math.min(1, (play.st-2.5)/2.4))); eye = [eye[0]+go*.02, eye[1]-.62*go, eye[2]-.62*go]; hands[1] = {p: lerp(hands[1].p, down, go), c: .1, up: go} }
      else { const g = s === 'dive' ? 1 : ease(Math.min(1, play.st/2.2)), peer = s === 'dive' ? 1 : ease(Math.max(0, Math.min(1, (play.st-1.6)/1.5))); eye = [.02*(1-g), 1+.62*g-.02*peer, -.62+.62*g-.13*peer]; // 배를 얼굴 앞에 들고 들여다본다
        hands[1] = {p: lerp([.085, .08, -1.25], [.02, 1.5, -.36], g), c: .12, up: 1}; look = [0, -1.0+.78*g]; const k = s === 'dive' ? 0 : Math.max(0, (play.look || 0)-.6); roll = .3*Math.sin(Math.min(k*1.7, Math.PI*2))*(k > 0 ? 1 : 0) }
      for (let n = 0; n < 9; n++) { const h = hands[1], d = [h.p[0]-eye[0]-.16, h.p[1]-eye[1]+.21, h.p[2]-eye[2]-.03], l = Math.hypot(...d), over = l-.5; if (over > 0) eye = eye.map((v, i) => v+d[i]/l*over*.6) } // 팔이 닿을 만큼 숙이고 다가간다
      hands[0].p = [hands[0].p[0]+eye[0], hands[0].p[1]+(eye[1]-1.62)*.86, hands[0].p[2]+eye[2]]
    } else if (s === 'after') { // 배를 물에 내려놓고, 엎드려 갑판의 작은 나를 코앞에서 들여다본다. 내가 손을 흔들면 작은 나도 흔든다
      const u = play.st, f = (a, b) => ease(Math.max(0, Math.min(1, (u-a)/(b-a)))), g = f(1, 4.4), k = f(4.4, 7.2)*(1-f(11.2, 12.8)), hi = f(7.4, 8.3)*(1-f(10.4, 11.2)), wave = Math.sin((u-7.8)*6), b = play.boat.p, low = [.078, .074, -1.176], to = [b.x/G-low[0]-.008, b.y/G+.02+.022*k-low[1], b.z/G-low[2]]
      look = lerp([0, -.55-.35*g], [Math.atan2(-to[0], -to[2]), Math.atan2(to[1], Math.hypot(to[0], to[2]))], k); hands[1] = {p: lerp([.08, .52, -.42], [.27, .98, -.24], f(0, 3)), c: .15, up: 1-g}; eye = lerp([0, 1.62-.42*(1-g), -.1*(1-g)], low, k); hands.forEach((h, i) => { h.p = lerp(h.p, [i ? .36 : -.28, .05, -.98], k) }); if (hi) { const aside = Math.min(.25, .235*(f0?.tan ?? .73)*(f0?.wide ?? 1.78)); hands[0].p = lerp(hands[0].p, [low[0]-aside+.02*wave, low[1]-.01, low[2]-.37], hi); hands[0].hello = hi; hands[0].tilt = .24*wave } }
    else if (s === 'drain' || s === 'rest') look = [0, -.8]
    else if (s === 'shade') look = [0, -.62]
    else if (s === 'rewind') { // 고개를 들어 나를 올려다보다가, 되살아나는 항구를 둘러본다
      const t2 = play.back === null ? 0 : ease(Math.min(1, (play.st-play.back)/2)); look = [.62*Math.sin((play.st-(play.back || 0))*.62)*t2, .30-.34*t2]; hands[1] = {p: [.22, 1.18, -.36], c: .75, aim: [.1, .2, -1]}; hands[0] = {p: [-.42, .95, -.3], c: .8}
    } else if (s === 'lifted') { const u = play.st, w = ease(Math.min(1, Math.max(0, (u-4.4)/4))); look = [.1*Math.sin(u*.5), u < 1.6 ? .42 : -.02-.1*ease(Math.min(1, (u-1.6)/1))]; const on = ease(Math.max(0, Math.min(1, (u-3.6)/2))), [x, y, z] = him(play).map((v, i) => v-H[i]), his = Math.atan2(-x, -z), room = f0?.wide ? Math.min(.3, Math.atan(f0.tan*f0.wide)*.5-.1) : .3; look[0] += (his-Math.max(-room, Math.min(room, his)))*on; look[1] += (Math.min(.62, Math.atan2(y, Math.hypot(x, z))-.42+.3*w)-look[1])*on; // 떠오르는 동안 나를 내려다보는 얼굴을 올려다본다. 화면이 좁으면 고개도 그쪽으로 돌린다
       hands[1] = {p: [.22, 1.18, -.36], c: .75, aim: [0, .1+.11*w, -1]}; hands[0] = {p: [-.42, .95, -.3], c: .8} }
    else if (s === 'link') { // 배를 들어 올려 마주 보고, 좌우로 흔들어 보고, 다른 손으로 건드려 보고, 천천히 내려놓는다
      const u = play.st, on = (a, b) => ease(Math.max(0, Math.min(1, (u-a)/(b-a)))), down = on(8.2, 12), up2 = on(.8, 2.2)*(1-on(5.2, 6)), a = .11*Math.sin(Math.max(0, Math.min(Math.PI*2, (u-2)*1.95))), poke = on(6, 6.7)*(1-on(7.1, 7.9)), path = [.02+a, 1.42+.10*up2-.62*down, -.40], p = f0 ? f0.hold(path, dt) : path
      hands[1] = {p, c: .16, up: 1}; hands[0] = {p: lerp([-.30, .98, -.26], [p[0]-.115, p[1]+.035, p[2]+.05], poke), c: poke > .05 ? .4 : .5, point: poke}; eye = [0, 1.62-.06*down, 0]; look = [0, -.10-.05*on(6, 7)-.5*on(8.4, 10)+1.02*on(10.4, 11.8)]
    }
    else if (s === 'face') { look = [0, .02]; roll = play.st > 3.2 && play.st < 6.5 ? .3*Math.sin((play.st-3.2)/3.3*Math.PI) : 0; hands[1] = {p: [.24, 1.2, -.34], c: .7, aim: [0, .21, -1]} }
    else { // 갑판: 고개를 들고, 떠올린 자리를 비춘다
      const T = play.T || 0, book = play.book, n = book?.strokes.find(o => o.T > T-.4), site = n && play.crowd.sites[n.site]
      let aim = [.25*Math.sin(t*.5), -.03, -1]
      if (site && T > 6 && T < n.T) { const o = play.world.matrix.clone(), v = play.boat.p.clone().set(site.x, 7, site.z).applyMatrix4(o); aim = [v.x-H[0]-.2, v.y-1.15, v.z-H[2]+.3] }
      const lit = f0?.beam(H, [.22, 1.18, -.36]); if (lit) aim = lit; const l = Math.hypot(...aim); aim = aim.map(v => v/l)
      const a = Math.atan2(-aim[0], -aim[2]), rising = n && T > n.rise ? 1 : 0, face = him(play)
      // 거인은 늘 화면에 있다. 비출 자리로는 화면의 폭이 허락하는 만큼만 돌아보고, 번개 뒤에는 다리에서 얼굴로 천천히 올려다본다
      const wide = f0?.wide ? Math.min(.46, Math.atan(f0.tan*f0.wide)*.5) : .42, his = Math.atan2(-(face[0]-H[0]), -(face[2]-H[2])), off = Math.atan2(Math.sin(a-his), Math.cos(a-his)), up = Math.atan2(face[1]-H[1], Math.hypot(face[0]-H[0], face[2]-H[2]))
      look = [T < 4 ? a*.55 : his+Math.max(-wide, Math.min(wide, off*.6))*(1-rising*.5), T < 4 ? .02 : .28+(Math.max(-.12, Math.min(.72, up-(rising ? .30 : .38)))-.28)*ease(Math.max(0, Math.min(1, (T-6)/2.4)))]; if (T > (book?.reach ?? 99)) look = [0, .75]
      const cue = [...play.flying.values()][0], thing = cue && [...play.ruin.bodies.values()].find(b => b.own === cue.blow.own); if (thing) { const v = play.boat.p.clone().set(...thing.p).applyMatrix4(play.world.matrix), way = Math.hypot(v.x-H[0], v.z-H[2]), turn = Math.atan2(-(v.x-H[0]), -(v.z-H[2]))-(this.sm?.[0] || 0); this.saw = {T, look: [(this.sm?.[0] || 0)+Math.atan2(Math.sin(turn), Math.cos(turn)), Math.min(.92, Math.atan2(v.y-H[1], way))]} }
      if (lit) { look = [Math.max(-1.9, Math.min(1.9, a*.7)), Math.max(-.5, Math.min(.95, Math.asin(aim[1])*.75))]; cap = 2.6 } // 비추는 쪽으로 고개가 따라간다
      else if (this.saw && T-this.saw.T < 1.7) { look = this.saw.look; cap = 2.3 } else if (this.saw && T-this.saw.T < 4) cap = Math.min(1.8, .1+(T-this.saw.T-1.7)*2.4) // 머리 위로 날아가는 것을 눈으로 좇아 돌아서고, 무너지는 것을 보고 나서 거인에게 돌아온다
      hands[1] = {p: [.22, 1.18, -.36], c: .75, aim}; hands[0] = {p: [-.42, .95, -.3], c: .8}
    }
    const tip = GAZE[s] && f0?.tip(); if (tip) { look = [look[0]+tip[0]*GAZE[s], look[1]+tip[1]*GAZE[s]]; if (s === 'held' || s === 'face') roll = tip[2] }
    // 장이 바뀌어도 고개와 눈, 손은 하던 움직임에서 부드럽게 이어진다. 화면이 하얗게 번진 채 새로 여는 장에서만 처음부터 선다
    if (s !== this.was) { const cut = !this.go || s === 'rewind' || s === 'after'; if (cut) this.go = [look[0], look[1], roll, ...eye].map(v => [v, 0]); this.from = cut ? null : this.hands.map(h => h.slice()); this.since = 0; this.was = s; if (s === 'rise') { this.free = -9; this.saw = null; f0?.clear() } } else this.since += dt
    const {go} = this, soft = ease(Math.min(1, this.since/1.2)), calm = this.from && this.since < .8 ? ease(this.since/.8) : 1
    look.forEach((v, i) => spring(go[i], v, s === 'rage' ? 6.4 : 4.4, dt, Math.min(cap, 2.1))); spring(go[2], roll, 7, dt); eye.forEach((v, i) => spring(go[3+i], v, mine ? 9.5 : this.from ? 4+12*soft : 16, dt, mine ? 2.6 : 1e9)); this.sm = [go[0][0], go[1][0]]
    H.set(go.slice(3).map(v => v[0])); H.set(euler(this.sm[0], this.sm[1], go[2][0]), 3)
    const ray = [null, null]
    hands.forEach((h, k) => {
      const side = k ? 1 : -1, u = h.up || 0, tilt = Math.max(-.7, Math.min(.5, (h.p[1]-1)*.9)), q = h.aim ? euler(Math.atan2(-h.aim[0], -h.aim[2]), Math.asin(h.aim[1]), -side*1.2) : h.hello ? mul([0, 0, Math.sin(h.tilt*h.hello/2), Math.cos(h.tilt*h.hello/2)], euler(-side*.25*(1-h.hello), -.68+2.0*h.hello, -side*.35*(1-h.hello))) : euler(side*(-.25+.8*u), tilt+(-.1-tilt)*u, -side*(.35+(Math.PI*.96-.35)*u))
      pose(this.rest[k], h.p, q, h.c, this.hands[k]); if (calm < 1) for (let j = 0; j < 25; j++) blend(this.from[k], this.hands[k], calm, this.hands[k], j*7); if (h.aim) ray[k] = h.aim
    })
    return {head: H, hands: this.hands, ray}
  }
}
