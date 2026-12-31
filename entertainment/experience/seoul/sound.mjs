// 소리는 늘 난 자리에서 난다. 동네 소리는 짚은 손끝 아래에서 작게, 남산에서는 바람이 온몸을 감싼다.
const ONCE = {seed: .7, rise: 1, water: .5, grab: .6, drop: .4, tick: .5, touch: .32, pick: .62, arrive: .55, step: .5, dive: 1, dusk: .85, bloom: 1, heart: 1.6, home: .6, paper: .6}, AREAS = ['jongno', 'seochon', 'euljiro', 'seongsu', 'hongdae', 'hannam', 'gangnam', 'jamsil', 'yeouido']
export class Sound {
  // 하나를 못 받아도 나머지는 난다. 손님이 처음 누를 때 켜진다
  constructor() {
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; this.buf = {}; this.loops = {}; this.voices = 0; if (!C) return; const c = this.ctx = new C(); this.out = c.createGain(); this.out.gain.value = .9; const press = c.createDynamicsCompressor(); press.threshold.value = -16; press.ratio.value = 4; this.out.connect(press).connect(c.destination)
    this.raw = Promise.all([...Object.keys(ONCE), 'wind', 'city', ...AREAS.map(a => 'area-'+a)].map(async n => { try { const r = await fetch('assets/snd/'+n+'.mp3'); if (r.ok) this.buf[n] = await c.decodeAudioData(await r.arrayBuffer()) } catch { /* 이 소리만 빠진다 */ } }))
  }
  start() { this.ctx?.resume().catch(() => {}); this.on = !!this.ctx }
  #place(node, p, ref) { const a = this.ctx.createPanner(); a.panningModel = 'HRTF'; a.distanceModel = 'inverse'; a.refDistance = ref; this.#put(a, p); node.connect(a).connect(this.out); return a }
  #put(a, p) { if (a.positionX) [a.positionX.value, a.positionY.value, a.positionZ.value] = p; else a.setPosition(...p) }
  at(name, p, gain = 1, rate = 1) {
    const b = this.buf[name]; if (!this.on || !b || this.voices > 22 || name === 'wind') return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain*(ONCE[name] || .5); s.connect(g); const a = this.#place(g, p, 1); this.voices++; s.onended = () => { this.voices--; a.disconnect() }; s.start()
  }
  #loop(name, gain, p, slow = .3) {
    let l = this.loops[name]; if (!l) { if (gain < .002 || !this.buf[name]) return; const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[name]; s.loop = true; g.gain.value = 0; s.connect(g); l = this.loops[name] = {s, g, a: p ? this.#place(g, p, .8) : (g.connect(this.out), null)}; s.start(0, Math.random()*s.buffer.duration*.6) }
    if (l.want !== gain) { l.want = gain; l.g.gain.setTargetAtTime(gain, this.ctx.currentTime, slow) } if (p && l.a) this.#put(l.a, p)
  }
  frame(play, body) {
    if (!this.on) return; const h = body.head, q = h.subarray(3, 7), l = this.ctx.listener, f = [-2*(q[0]*q[2]+q[3]*q[1]), -2*(q[1]*q[2]-q[3]*q[0]), -(1-2*(q[0]*q[0]+q[1]*q[1]))], u = [2*(q[0]*q[1]-q[3]*q[2]), 1-2*(q[0]*q[0]+q[2]*q[2]), 2*(q[1]*q[2]+q[3]*q[0])]
    if (l.positionX) { [l.positionX.value, l.positionY.value, l.positionZ.value] = h; [l.forwardX.value, l.forwardY.value, l.forwardZ.value] = f; [l.upX.value, l.upY.value, l.upZ.value] = u } else { l.setPosition(h[0], h[1], h[2]); l.setOrientation(...f, ...u) }
    const top = play.place === 'top', go = !top && play.go ? play.go.stop : null, here = !top && (play.area || (go && {key: go.area, p: play.toRoom(go.at), near: 1})) || null; if (here) { this.was = here; this.hush = 1.6 } else this.hush = Math.max(0, (this.hush || 0)-1/60)
    for (const k of AREAS) { const mine = this.was?.key === k; this.#loop('area-'+k, mine && !top && (here || this.hush > 0) ? .55*this.was.near : 0, mine ? this.was.p : null, .35) }
    const t = play.top; this.#loop('wind', top ? .42*(1-play.veil) : 0, null, .8); this.#loop('city', top ? (.10+.30*(t?.city || 0))*(1-play.veil) : play.L?.night > .5 && play.state !== 'wait' ? .05 : 0, null, .8)
  }
}
