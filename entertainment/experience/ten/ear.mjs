// 듣기. 마이크에서 온 소리 토막을 차례로 먹이면, 말이 시작되고 끝난 때를 알려 준다. 화면도 마이크도 모른다.
import { biquad, clamp, concat, resample } from './dsp.mjs';

const STEP = 0.01;
export class Ear {
  // over: 방 소리보다 몇 dB 커야 말로 볼지. least: 이보다 짧으면 딸깍 소리로 보고 버린다. rest: 이만큼 조용하면 말이 끝난 것이다.
  constructor(rate, { over = 10, least = 0.1, rest = 0.45 } = {}) {
    Object.assign(this, { rate, over, least, rest, tape: [], total: 0, n: 0, sum: 0, fill: 0, seen: [], floor: -58, loud: 0, talk: null, hot: 0, none: 0, gate: false, burst: null });
    this.step = Math.round(rate * STEP);
    this.chain = [biquad('hp', rate, 160), biquad('lp', rate, 5200)].map((c) => ({ c, s: [0, 0, 0, 0] }));
  }
  get now() { return this.total / this.rate; }
  // 돌려주는 것: { on: 초 } 말이 시작됐다, { off: 초, on: 초, sound: 초 } 말이 끝났다.
  feed(x) {
    const out = [];
    this.tape.push(x); this.total += x.length;
    for (let i = 0; i < x.length; i += 1) {
      let v = x[i];
      for (const { c, s } of this.chain) { const o = c[0] * v + c[1] * s[0] + c[2] * s[1] - c[3] * s[2] - c[4] * s[3]; s[1] = s[0]; s[0] = v; s[3] = s[2]; s[2] = o; v = o; }
      this.sum += v * v; this.fill += 1;
      if (this.fill === this.step) { const e = 10 * Math.log10(this.sum / this.step + 1e-12); this.sum = 0; this.fill = 0; const r = this.frame(e); if (r) out.push(r); }
    }
    return out;
  }
  frame(e) {
    const t = this.n * STEP; this.n += 1;
    if (t < 0.2) return null; // 마이크가 막 켜질 때의 톡 소리
    // 완전한 침묵(0). 마이크가 아직 소리를 주지 않는 때도 있고, 작은 소리를 스스로 0으로 잘라 버리는 마이크(gate)도 있다.
    // 잘라 버리는 마이크로 보는 때는 둘이다: 0만 오다가 난 소리가 다시 0으로 돌아왔을 때, 3초가 넘도록 0만 올 때. 그 전의 0은 세지 않는다.
    if (e < -100) {
      this.none += 1; const b = this.burst; this.burst = null;
      if (b && !steady(b.all)) { const had = this.talk; this.cuts(); this.talk = spoken(b); return had ? null : { on: this.talk.on }; }
      if (this.none >= 300 && !this.gate && !this.talk) this.cuts();
      if (!this.talk && !this.gate) return null;
      e = -90;
    } else {
      // 방의 바탕을 모르는 채 0 다음에 처음 난 소리. 방 소리인지 말인지는 어떻게 끝나는지를 보아야 안다. 처음 반 초가 한결같거나 4초가 넘게 이어지면 보통 마이크가 켜진 것이다.
      if (this.none && !this.gate && !this.talk && !this.seen.length) this.burst = { at: t, all: [] };
      this.none = 0; const b = this.burst; if (b && (b.all.push(e) > 400 || (b.all.length === 50 && steady(b.all)))) this.burst = null;
    }
    // 방의 바탕. 말하는 동안에는 배우지 않는다.
    if (!this.talk) { this.seen.push(e); if (this.seen.length > 300) this.seen.shift(); }
    if (this.seen.length >= 20 && this.n % 5 === 0 && !this.talk) this.floor = [...this.seen].sort((a, b) => a - b)[Math.floor(this.seen.length * 0.15)];
    const line = Math.max(this.floor + this.over, -64), aim = clamp((e - this.floor - 6) / 32, 0, 1);
    this.loud += (aim - this.loud) * (aim > this.loud ? 0.55 : 0.09);
    if (!this.talk) {
      if (this.seen.length < 25) return null; // 방의 바탕부터 배운다
      this.hot = e > line ? this.hot + 1 : Math.max(0, this.hot - 2);
      if (this.hot < 4) return null;
      this.talk = { on: t - 0.04, last: t, top: e, sound: 0.04, all: [] }; this.hot = 0;
      return { on: this.talk.on };
    }
    const k = this.talk; k.top = Math.max(k.top, e); k.all.push(e);
    // 4초 넘게 한결같은 소리는 말이 아니다. 선풍기처럼 새로 켜진 바탕으로 보고 다시 배운다.
    if (k.all.length >= 400 && k.all.length % 50 === 0) { const s = k.all.slice(-400).sort((a, b) => a - b); if (s[380] - s[20] < 7) { this.talk = null; this.seen = k.all.slice(-60); return null; } }
    if (e > Math.max(line - 3, k.top - 32)) { k.last = t; k.sound += STEP; }
    if (t - k.last < this.rest) return t - k.on > 30 ? this.end(k) : null;
    return this.end(k);
  }
  cuts() { this.gate = true; this.seen = Array(60).fill(-90); this.floor = -90; this.hot = 0; }
  end(k) { this.talk = null; this.burst = null; this.seen = this.seen.slice(-60); return k.sound >= this.least ? { off: k.last, on: k.on, sound: k.sound } : null; }
  // 녹음에서 a초부터 b초까지.
  cut(a, b) {
    const from = clamp(Math.round(a * this.rate), 0, this.total), to = clamp(Math.round(b * this.rate), from, this.total), out = new Float32Array(to - from);
    let at = 0;
    for (const x of this.tape) { const s = Math.max(from, at), e = Math.min(to, at + x.length); if (e > s) out.set(x.subarray(s - at, e - at), s - from); at += x.length; if (at >= to) break; }
    return out;
  }
  // 조용히 있었는지. 1초 넘게 0만 오거나, 가장 큰 때와 가장 작은 때가 크게 벌어지지 않으면 조용한 것이다.
  get calm() { if (this.talk) return false; if (this.none >= 100) return true; if (this.seen.length < 60) return false; const s = [...this.seen].sort((a, b) => a - b); return s[Math.floor(s.length * 0.97)] - s[Math.floor(s.length * 0.1)] < 11; }
  wipe() { for (const x of this.tape) x.fill(0); this.tape = []; }
}

// 방 소리처럼 한결같은지.
const steady = (all) => { const s = [...all].sort((a, b) => a - b); return s[Math.floor(s.length * 0.95)] - s[Math.floor(s.length * 0.05)] < 7; };
// 0과 0 사이에 난 소리를 한 마디로 본다. 가장 큰 데보다 32dB 넘게 작은 앞뒤와, 말보다 먼저 와 있던 한결같은 방 소리는 뺀다.
function spoken({ at, all }) {
  const top = all.reduce((a, b) => Math.max(a, b)), head = all.slice(0, 15), room = steady(head) ? Math.min(top - 10, Math.max(...head) + 6) : -Infinity, line = Math.max(-67, top - 32, room), heard = all.flatMap((e, i) => (e > line ? [i] : []));
  return { on: at + (heard[0] ?? 0) * STEP - 0.04, last: at + (heard.at(-1) ?? 0) * STEP, top, sound: heard.length * STEP, all: [] };
}

// 열까지 세는 것을 듣는다. 하나씩 끊어 세든 이어 세든, 다 셌다고 볼 때를 정한다.
export class Counting {
  constructor() { this.past = []; this.start(); }
  start() { this.words = 0; this.sound = 0; this.from = null; this.to = 0; this.slow = 0; }
  // 낱말 하나가 끝날 때마다 부른다.
  word({ on, off, sound }) { if (this.from === null) this.from = on; else this.slow = Math.max(this.slow, on - this.to); this.to = off; this.words += 1; this.sound += sound; }
  // now: 지금 시각, talking: 지금 말하는 중인지.
  done(now, talking) {
    if (talking) return false;
    const { sum } = near([...this.past, this]); if (this.from === null) return now >= 2 && sum >= 10; // 다 세고 나서 멈췄다가 온 사람
    // 열 마디를 다 들었거나, 쉬지 않고 이어 세어 한 덩어리에 수가 여럿이면 2초. 그 밖에는 뜸을 들이는 것일 수 있어 5초를 기다린다.
    // 멈추기 앞의 것과 합쳐 열이면, 하나부터 아주 천천히 다시 세시는 중일 수도 있어 이번에 뜸을 들이신 것보다 1초를 더 기다린다.
    const linked = this.sound >= 2.6 && (this.words <= 2 || this.sound / this.words >= 0.9);
    return now - this.to >= (this.words >= 10 || linked ? 2 : sum >= 10 ? clamp(this.slow + 1, 2, 5) : 5);
  }
  // 멈췄다가 새 귀로 이어 듣는다. 그때까지 다 말한 것을 챙겨 두고 여기부터 다시 센다.
  turn(ear) { if (this.from !== null) this.past.push({ words: this.words, sound: this.sound, x: ear.cut(this.from - 0.2, this.to + 0.3), rate: ear.rate }); ear.wipe(); this.start(); }
  // 들은 것을 한 줄로 잇는다. 아무것도 못 들었으면 null.
  end(ear) {
    this.turn(ear); const { rate } = ear;
    return this.past.length ? { x: concat(this.past.slice(near(this.past).from).map((p) => (p.rate === rate ? p.x : resample(p.x, p.rate, rate)))), rate } : null;
  }
}
// 멈췄다가 이어서 센 사람도 하나부터 다시 센 사람도 있다. 뒤에서부터 모아 열에 가장 가까워지는 데까지를 한 번 센 것으로 본다. 쉬지 않고 이어 센 덩어리는 길이로 어림한다.
function near(all) {
  let n = 0, best = null;
  for (let i = all.length - 1; i >= 0; i -= 1) { const p = all[i]; if (!p.words) continue; n += p.sound / p.words >= 0.9 ? p.sound / 0.4 : p.words; if (!best || Math.abs(n - 10) <= Math.abs(best.sum - 10)) best = { sum: n, from: i }; }
  return best || { sum: 0, from: 0 };
}
