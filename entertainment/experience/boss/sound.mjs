// 소리는 늘 난 자리에서 난다. 1막의 항구는 발치에서 작고 높게, 내 손은 낮고 무겁게 울린다.
// 2막에서는 같은 녹음이 느리고 낮게 뒤집혀 머리 위에서 내려온다.
const FILES = {crunch0: 0, crunch1: 0, crunch2: 0, crash0: 0, crash1: 0, boom: 0, fist: 0, wave: 0, splash: 0, hull: 0, thunder: 0, close: 0, lift: 0, undo0: 0, undo1: 0, undo2: 0, rip: 0, whoosh: 0, glass0: 0, glass1: 0, rise: 0, power: 0, off: 0, plunge: 0, drain: 0, slam: 0, bell: 0, breath_in: 0, breath_out: 0, rain: 1, deep: 1, siren: 1, heli: 1, tide: 1, unwind: 1}
// [1막 크기, 1막 빠르기, 1막 낮은 소리 깎기, 2막 크기, 2막 빠르기]
const MIX = {crunch: [.42, 1.75, 420, .75, .62], crash: [.5, 1.7, 300, 1, .86], boom: [.8, 1.25, 90, 1.05, .95], fist: [1.1, .9, 0, 1.2, 1.25], wave: [.6, 1.3, 140, .95, .66], splash: [.42, 1.5, 300, .9, .6], hull: [0, 1, 0, 1, .9], thunder: [0, 1, 0, 1.1, .9], close: [1, 1, 0, 1.4, .8], lift: [.5, 1, 0, .5, 1], bell: [.4, 1.4, 0, .35, 1], undo: [0, 1, 0, 1.15, .8], rip: [.55, 1.5, 260, 1.25, .58], whoosh: [.5, 1.9, 180, 1.7, .8], glass: [.34, 1.5, 900, .8, .8], rise: [.85, 1, 0, 0, 1], power: [.8, 1, 0, 0, 1], off: [.8, 1, 0, 0, 1], plunge: [.9, 1, 0, .9, 1], drain: [.9, 1, 0, 0, 1]}
const MANY = {crunch: 3, crash: 2, undo: 3, glass: 2} // 같은 소리가 거듭 나지 않게 번갈아 쓰는 것
export class Sound {
  // 소리는 쪽을 여는 동안 하나씩 풀어 둔다. 하나를 못 받아도 나머지는 나고, 처음 누르면 풀린 것부터 바로 난다
  constructor() {
    this.buf = {}; this.voices = 0; this.loops = {}; const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.wire(c)
    this.raw = Promise.all(Object.keys(FILES).map(async n => { try { const r = await fetch('assets/snd/'+n+'.mp3'); if (!r.ok) return; this.buf[n] = await c.decodeAudioData(await r.arrayBuffer()); if (this.ready) this.begin() } catch { /* 이 소리만 빠진다 */ } }))
  }
  start() { this.ctx.resume().catch(() => {}); if (!this.ready) { this.ready = true; this.begin() } }
  // 다른 탭이나 앱으로 가 있는 동안에는 빗소리와 사이렌도 쉰다
  rest(away) { if (this.ready) (away ? this.ctx.suspend() : this.ctx.resume()).catch(() => {}) }
  wire(c) {
    this.out = c.createGain(); this.dim = c.createBiquadFilter(); this.dim.type = 'lowpass'; this.dim.frequency.value = 20000; const press = c.createDynamicsCompressor(); press.threshold.value = -20; press.knee.value = 16; press.ratio.value = 3; press.attack.value = .005; press.release.value = .25
    // 귀에도 스피커에도 안 들리는 아주 낮은 울림이 자리를 다 차지해 타격이 작아진다. 먼저 덜어 낸다.
    // 거인이 내리칠 때는 열 소리가 겹친다. 눌러 담고도 넘치는 꼭대기는 둥글려 헤드셋 스피커에서 찢어지지 않게 한다
    const cut = c.createBiquadFilter(), trim = c.createGain(), ceil = c.createWaveShaper(); cut.type = 'highpass'; cut.frequency.value = 48; trim.gain.value = .8/4; ceil.oversample = '2x'; ceil.curve = Float32Array.from({length: 2049}, (_, i) => { const x = (i/1024-1)*4, a = Math.abs(x); return Math.sign(x)*(a < .6 ? a : .6+.36*Math.tanh((a-.6)/.36)) })
    this.out.connect(this.dim).connect(cut).connect(press).connect(trim).connect(ceil).connect(c.destination)
    const len = c.sampleRate*2.6, ir = c.createBuffer(2, len, c.sampleRate) // 큰 방의 울림
    for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let low = 0; for (let i = 0; i < len; i++) { const f = i/len; low += ((Math.random()*2-1)-low)*(.45-.38*f); d[i] = low*Math.min(1, i/900)*Math.exp(-f*5.5) } }
    this.hall = c.createConvolver(); this.hall.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = 0; this.hall.connect(this.wet).connect(this.out)
  }
  begin() {
    for (const n of ['rain', 'deep', 'siren', 'heli', 'tide', 'unwind']) {
      if (this.loops[n] || !this.buf[n]) continue
      const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), place = ['siren', 'heli', 'tide'].includes(n) ? this.panner(0, 0, 0, n === 'tide' ? 1.2 : .7) : null
      s.buffer = this.buf[n]; s.loop = true; g.gain.value = 0; s.connect(g); if (place) g.connect(place).connect(this.out); else g.connect(this.out); s.start(this.ctx.currentTime, Math.random()*s.buffer.duration*.5); this.loops[n] = {s, g, place, want: 0}
    }
  }
  // 위아래까지 가르는 셈(HRTF)은 무거워서 한꺼번에 열넷까지만 한다
  panner(x, y, z, ref) { const p = this.ctx.createPanner(); p.panningModel = this.voices < 14 ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1; this.put(p, x, y, z); return p }
  put(p, x, y, z) { if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z } else p.setPosition(x, y, z) }
  // p가 없으면 어디라고 할 수 없이 온 방에서 난다
  at(name, p, gain = 1, rate = 1, act = 'floor') {
    if (!this.ready || this.voices > 26) return
    const m = MIX[name] || [1, 1, 0, 1, 1], deck = act !== 'floor', n = MANY[name] ? name+Math.floor(Math.random()*MANY[name]) : deck && name === 'fist' ? 'slam' : name, loud = gain*(deck ? m[3] : m[0]); if (loud < .03 || !this.buf[n]) return
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), pan = p ? this.panner(p.x, p.y, p.z, deck ? 42 : .9) : c.createGain(); s.buffer = this.buf[n]; s.playbackRate.value = rate*(deck ? m[4] : m[1]); g.gain.value = Math.min(2, loud); let last = s
    if (!deck && m[2]) { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = m[2]; last = last.connect(f) }
    last.connect(g).connect(pan).connect(this.out); if (deck) pan.connect(this.hall)
    // 멀리서 난 소리는 눈으로 본 뒤에 닿는다
    const far = deck && p ? Math.hypot(p.x, p.y, p.z)/340 : 0; this.voices++; s.onended = () => { this.voices--; pan.disconnect() }; s.start(c.currentTime+far); return pan
  }
  loop(name, gain, p, rate) { const l = this.loops[name]; if (!l) return; l.g.gain.setTargetAtTime(gain, this.ctx.currentTime, .25); if (p && l.place) this.put(l.place, p.x, p.y, p.z); if (rate) l.s.playbackRate.setTargetAtTime(rate, this.ctx.currentTime, .1) }
  // play가 한 칸마다 부른다: 머리 자리와 지금 막
  frame(play, body) {
    if (!this.ready) return
    const h = body.head, l = this.ctx.listener, q = h.subarray(3, 7), f = [-(2*(q[0]*q[2]+q[3]*q[1])), -(2*(q[1]*q[2]-q[3]*q[0])), -(1-2*(q[0]*q[0]+q[1]*q[1]))], u = [2*(q[0]*q[1]-q[3]*q[2]), 1-2*(q[0]*q[0]+q[2]*q[2]), 2*(q[1]*q[2]+q[3]*q[0])]
    if (l.positionX) { l.positionX.value = h[0]; l.positionY.value = h[1]; l.positionZ.value = h[2]; l.forwardX.value = f[0]; l.forwardY.value = f[1]; l.forwardZ.value = f[2]; l.upX.value = u[0]; l.upY.value = u[1]; l.upZ.value = u[2] } else { l.setPosition(h[0], h[1], h[2]); l.setOrientation(...f, ...u) }
    const s = play.state, act = play.act, rage = s === 'rage', floor = act === 'floor', deck = act === 'deck', face = act === 'face', alarm = play.alarm || 0
    this.loop('siren', rage ? alarm*.13 : deck ? alarm*.10 : 0, play.xr(...(deck ? [-60, 12, -20] : [-46, 4, -20])), floor ? 1.5 : .8); if (this.loops.siren) this.loops.siren.place.refDistance = floor ? .5 : 30
    this.loop('heli', (rage || s === 'hush') && play.t > 5 && !play.heli.down && !play.heli.gone && play.art.heli.mesh.visible ? .22 : 0, play.xr(play.heli.p.x, play.heli.p.y, play.heli.p.z), 1.7)
    this.loop('tide', floor && s !== 'rest' && s !== 'drain' ? .5 : 0, play.xr(10, 0, -20)); this.loop('unwind', s === 'rewind' ? Math.min(.62, (play.rain < 0 ? .18 : 0)+Math.abs(play.rate || 0)*.06) : 0, null, .82+Math.min(.5, Math.abs(play.rate || 0)*.05)); this.loop('rain', s === 'rewind' ? 0 : deck ? .25 : face ? .15 : rage ? play.art.rain.uniforms.uAmount.value*.05 : 0, null, floor ? 1.5 : 1)
    this.loop('deep', act === 'dark' ? .45 : deck ? .2 : face ? .36 : s === 'held' ? .3 : 0, null, face ? .8 : 1); this.wet.gain.setTargetAtTime(floor ? 0 : .55, this.ctx.currentTime, .3)
    if (face && !play.lost) { const k = Math.floor(play.st/2.6); if (k !== this.breathK) { this.breathK = k; const p = play.xr(play.boat.p.x, play.boat.p.y, play.boat.p.z), n = k%2 ? 'breath_out' : 'breath_in'; if (play.breathFrom) p.copy(play.breathFrom); this.at(n, p, k%2 ? .78 : .55, k%2 ? .30 : .36, 'face') } }
  }
}
