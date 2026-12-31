// 장면. 목소리 토막과 물건 소리를 시간표에 놓아, 두 귀에 그대로 들려줄 소리 한 덩어리로 굽는다.
// 브라우저와 노드에서 똑같이 돈다. 시간표는 모두 여기 한 곳에 있다.
import { SR, undb, clamp, convolve, filter, biquad, level, fade, warp, random, spectro, smooth, reshape, scale, wavHead } from './dsp.mjs';
import { whisper } from './voice.mjs';
import { REST } from './beat.mjs';

// 사람이 바로 옆에서 여느 때 목소리로 말하는 크기. 모든 소리의 크기는 여기서 몇 dB 아래인지로 적는다.
export const NEAR = -19;

// ── 자리 울림과 물건 소리 묶음 ──────────────────────────
// sounds 는 { 이름: [왼쪽, 오른쪽] }, 크기표(snd.json)의 g 를 곱하면 구울 때의 크기로 돌아온다.
export function makeKit({ ir, irMap, sounds, soundMap }) {
  const rooms = {}, props = {};
  for (const [k, j] of Object.entries(irMap)) {
    const l = new Float32Array(j.n), r = new Float32Array(j.n), g = j.g / 32767;
    for (let i = 0; i < j.n; i += 1) { l[i] = ir[j.at + 2 * i] * g; r[i] = ir[j.at + 2 * i + 1] * g; }
    rooms[k] = [l, r];
  }
  for (const [k, [l, r]] of Object.entries(sounds)) { const g = soundMap[k]?.g ?? 1; props[k] = [scale(l, g), scale(r, g)]; }
  return { rooms, props };
}

// 한 소리를 자리에 놓는다. 자리의 울림이 두 귀에 따로 닿는다.
export function place(kit, x, where, db = 0) {
  const [l, r] = kit.rooms[where], g = undb(db);
  return [scale(convolve(x, l), g), scale(convolve(x, r), g)];
}
const prop = (kit, name, db = 0) => { const [l, r] = kit.props[name], g = undb(db); return db ? [scale(l, g), scale(r, g)] : [l, r]; };
const both = (x) => [x, x];
const long = (p) => p[0].length / SR;

// ── 시간표를 소리로 ─────────────────────────────────────
// 몇 분짜리를 한꺼번에 실수로 들고 있으면 휴대폰이 버거우니, 몇 초씩 섞어 바로 정수로 접는다.
export class Reel {
  constructor() { this.list = []; this.beds = []; this.marks = {}; }
  put(at, pair, db = 0) { if (pair) this.list.push({ a: Math.round(at * SR), l: pair[0], r: pair[1], g: undb(db) }); return at + (pair ? long(pair) : 0); }
  // 되풀이되는 바탕. curve 는 [[초, dB], …]. 이음매는 1.2초 겹쳐 지운다.
  bed(pair, curve) { this.beds.push({ l: pair[0], r: pair[1], curve }); return this; }
  mark(name, at) { this.marks[name] = at; return at; }
  // 가장 큰 자리가 -1dB 를 넘지 않게, 넘는 만큼만 부드럽게 눌러 접는다.
  *mix(sec, step = 2) {
    const n = Math.round(sec * SR), size = Math.round(step * SR), list = [...this.list].sort((a, b) => a.a - b.a);
    for (let s = 0; s < n; s += size) {
      const m = Math.min(size, n - s), L = new Float32Array(m), R = new Float32Array(m);
      for (const b of this.beds) {
        const x = Math.round(1.2 * SR), turn = b.l.length - x;
        for (let c = 0; c < m; c += 256) {
          const z = Math.min(m, c + 256), g0 = undb(along(b.curve, (s + c) / SR)), g1 = undb(along(b.curve, (s + z) / SR));
          for (let i = c; i < z; i += 1) {
            const t = s + i, k = t % turn, w = t >= turn && k < x ? k / x : 1, g = g0 + ((g1 - g0) * (i - c)) / (z - c);
            let l = b.l[k] * Math.sqrt(w), r = b.r[k] * Math.sqrt(w);
            if (w < 1) { const o = Math.sqrt(1 - w); l += b.l[k + turn] * o; r += b.r[k + turn] * o; }
            L[i] += l * g; R[i] += r * g;
          }
        }
      }
      for (const e of list) {
        if (e.a >= s + m) break;
        const to = Math.min(e.a + e.l.length, s + m), from = Math.max(e.a, s);
        for (let t = from; t < to; t += 1) { L[t - s] += e.l[t - e.a] * e.g; R[t - s] += e.r[t - e.a] * e.g; }
      }
      const out = new Int16Array(m * 2);
      for (let i = 0; i < m; i += 1) { out[2 * i] = Math.round(round(L[i]) * 32767); out[2 * i + 1] = Math.round(round(R[i]) * 32767); }
      yield out;
    }
  }
}
const round = (v) => { const a = Math.abs(v); return a < 0.7 ? v : Math.sign(v) * (0.7 + 0.19 * Math.tanh((a - 0.7) / 0.19)); };
function along(c, t) {
  if (t <= c[0][0]) return c[0][1];
  for (let i = 1; i < c.length; i += 1) if (t < c[i][0]) { const [a, x] = c[i - 1], [b, y] = c[i]; return x + ((y - x) * (t - a)) / Math.max(1e-6, b - a); }
  return c[c.length - 1][1];
}
// 소리 파일 하나로. 토막마다 숨을 돌려, 굽는 동안에도 화면이 굳지 않게 한다.
export async function bake(reel, sec, rest = null) {
  const parts = [];
  for (const p of reel.mix(sec)) { parts.push(p); if (rest) await rest(); }
  return { parts, sec, marks: reel.marks, head: wavHead(Math.round(sec * SR), SR, 2) };
}

// ── 그 사람의 숨 ────────────────────────────────────────
// 숨에는 목의 떨림이 없어 누구 것인지 알기 어렵다. 그래서 그 사람이 낸 ㅎ 소리의 결로 숨의 빛깔을 바꾼다.
export function ownBreath(breath, h) {
  if (!h || h.length < SR * 0.03) return breath;
  const shape = (x) => { const s = spectro(x, SR, { win: 0.02, hop: 0.005, size: 2048 }), m = new Float32Array(1025); for (const f of s.frames) for (let i = 0; i < m.length; i += 1) m[i] += f[i]; return smooth(Float32Array.from(m, (v) => 10 * Math.log10(v / s.frames.length + 1e-12)), 14); };
  const a = shape(breath), b = shape(h), lo = Math.round((500 * 2048) / SR), hi = Math.round((6500 * 2048) / SR);
  let mean = 0;
  for (let i = lo; i < hi; i += 1) mean += (b[i] - a[i]) / (hi - lo);
  const g = new Float32Array(1025);
  for (let i = 0; i < g.length; i += 1) { const edge = clamp((i - lo * 0.6) / lo, 0, 1) * clamp((hi * 1.2 - i) / (hi * 0.25), 0, 1); g[i] = undb(clamp((b[i] - a[i] - mean) * 0.75, -8, 8) * edge); }
  return reshape(breath, SR, (re, im, k, N) => { for (let i = 0; i <= N / 2; i += 1) { re[i] *= g[i]; im[i] *= g[i]; } });
}

// ── 쓸 목소리 ───────────────────────────────────────────
// takes 는 voice.mjs 의 Takes. 쓰이는 순간에 한 번만 셈해 둔다.
// 열 사람은 모두 나지만 아주 조금씩 다르다. 테이프를 2% 안쪽으로 빠르고 느리게 돌린 만큼이다.
const TAPE = [1, 0.984, 1.014, 0.99, 1.02, 0.978, 1.01, 0.995, 1.006, 1];
export function voices(takes, kit) {
  const near = (x) => (x && x.length ? level(x, SR, NEAR) : null), air = (k) => ownBreath(kit.props[k][0], takes.h), kept = {};
  const make = {
    n: () => takes.n.map((x, i) => near(TAPE[i] === 1 ? x : warp(x, TAPE[i]))),
    eleven: () => near(takes.eleven) || near(join(takes.n[9], takes.n[0])), hungry: () => near(takes.hungry),
    naya: () => filter(near(takes.naya), biquad('high', SR, 3200, 0.7, -3)),
    count: () => near(takes.count) || line(takes.n), who: () => near(takes.who) || near(takes.naya),
    ten: () => fade(whisper(takes.n[9], SR, { mix: 0.24, seed: 5 }), SR, 0.02, 0.08), how: () => fade(whisper(takes.how, SR, { mix: 0.3, seed: 9 }), SR, 0.02, 0.08),
    in: () => air('breath_in'), out: () => air('breath_out'), gasp: () => air('gasp'), hush: () => filter(v.in, biquad('lp', SR, 3600), biquad('lp', SR, 5200)),
  };
  const v = {};
  for (const k of Object.keys(make)) Object.defineProperty(v, k, { get: () => (kept[k] ??= make[k]()) });
  return v;
}
// 못 이은 때만 쓴다. 「열」과 「하나」를 붙여 말한 것처럼.
const join = (a, b) => { const gap = Math.round(SR * 0.03), y = new Float32Array(a.length + gap + b.length); y.set(a); y.set(b, a.length + gap); return y; };
// 하나부터 열까지를 step 초마다 한 낱말씩 놓은 한 줄. 「마이크 확인 0:10」도 이것이다.
export function line(n, step = 0.95, end = 0) {
  const y = new Float32Array(Math.round((step * n.length + end) * SR));
  n.forEach((x, i) => { const v = level(x, SR, NEAR), a = Math.round((step * i + 0.06) * SR); for (let k = 0; k < v.length && a + k < y.length; k += 1) y[a + k] += v[k]; });
  return y;
}

// 휴대폰을 문에 대고 듣는 소리. 나무가 높은 소리를 먹고 몇 군데서 운다.
const wood = (x) => filter(x, biquad('hp', SR, 80), biquad('peak', SR, 190, 2.4, 6), biquad('peak', SR, 430, 3.2, 5), biquad('lp', SR, 1250), biquad('lp', SR, 2100));

// ── 장면 ────────────────────────────────────────────────

// 「마이크 확인 0:10」. 녹음을 그대로 튼다.
export function check(v) { const r = new Reel(); r.put(0, both(line(v.n, 1))); return { reel: r, sec: 10 }; }

// 첫째: 등 뒤 장 안에서. wait 초 고요한 뒤 「열하나.」 똑, 똑.
export function first(kit, v, wait = 5.8) {
  const r = new Reel(); r.bed(kit.props.tone_room, [[0, -80], [1.2, -8]]);
  let t = r.mark('eleven', wait); t = r.put(t, place(kit, v.eleven, 'closet_back', -9)); r.mark('knock', t + 0.55); t = r.put(t + 0.55, prop(kit, 'knock_back', 0));
  return { reel: r, sec: t + 2.6 };
}

// 둘째: 문 너머의 숨. 누르는 동안만 들리고, 스스로 숨을 죽인다.
export function door(kit, v, sec = 9) {
  const r = new Reel(), R = random(3), a = wood(level(v.in, SR, NEAR - 9)), b = wood(level(v.out, SR, NEAR - 11)); r.bed(kit.props.tone_box, [[0, -2]]);
  let t = 0.5, k = 0;
  while (t < sec - 2.4) { const up = Math.min(0, -7 + k * 3); r.put(t, both(a), up); r.put(t + 1.28, both(b), up - 1); t += 3.05 + R() * 0.4; k += 1; }
  r.put(t, both(a), 1); r.mark('hold', t + a.length / SR); // 들이마신 채로 멎는다
  return { reel: r, sec: t + a.length / SR + 0.5 };
}
export function naya(kit, v) { const r = new Reel(); r.bed(kit.props.tone_box, [[0, -2]]); const t = r.put(1.6, both(wood(v.naya)), 1); return { reel: r, sec: t + 1.2 }; }

// 셋째: 장 안. 손님이 조금 전에 겪은 일을, 이번에는 반대쪽에서 다시 듣는다.
// 세 토막으로 굽는다. 토막 사이는 이야기에서 원래 아무 소리도 없는 자리이고, 휴대폰은 그때만 마이크를 만진다. 쉬는 길이는 REST 초다.
export const SEATS = ['cheek', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7', 'n8', 'n9', 'n10'];
export const GAPS = [4.8, 4.6, 4.4, 4.1, 3.9, 3.7, 3.4, 3.1, 2.8];
const hum = (r, sec) => r.bed(r.box, [[0, -70], [0.6, 0], [sec - 0.6, 0], [sec, -70]]);

// 셋째 하나. 문이 닫히는 순간이 0초. 방문 쪽에서 누가 들어와 장을 등지고 선다. 아까의 나다.
export function shut(kit, v) {
  const r = new Reel(); r.box = kit.props.tone_box;
  r.put(0, prop(kit, 'shut')); r.put(0.12, prop(kit, 'hang'));
  r.put(8.2, prop(kit, 'walk_in')); r.put(10.7, prop(kit, 'turn'));
  const sec = r.put(r.mark('count', 13.1), place(kit, v.count, 'out_back', -11)) + 0.7;
  hum(r, sec); return { reel: r, sec };
}
// 셋째 둘. 다 세고 여덟 초가 되는 때, 귀 뒤에서 「열하나.」 밖의 나는 놀라고, 문에 귀를 대고, 묻고, 간다.
export function found(kit, v) {
  const r = new Reel(); r.box = kit.props.tone_box; let t;
  const say = r.mark('eleven', 8 - 0.7 - REST); r.put(say - 1.5, place(kit, v.in, 'behind', -9));
  t = r.put(say, place(kit, v.eleven, 'behind', 0)); r.mark('knock', t + 0.75); t = r.put(t + 0.75, prop(kit, 'knock_in'));
  t = r.put(t + 0.35, prop(kit, 'flinch'));
  // 돌아서서, 다가와, 문에 휴대폰을 댄다.
  r.put(t + 0.8, prop(kit, 'turn')); t = r.put(t + 2.8, prop(kit, 'approach')); t = r.put(t + 0.7, prop(kit, 'touch'));
  r.put(t + 0.5, place(kit, v.in, 'out_door', -6)); r.put(t + 1.75, place(kit, v.out, 'out_door', -8)); r.put(t + 3.6, place(kit, v.in, 'out_door', -7));
  t = r.mark('who', t + 5.4); t = r.put(t, place(kit, v.who, 'out_door', -6)); t = r.mark('naya', t + 1.6); t = r.put(t, place(kit, v.naya, 'cheek', -1));
  // 밖의 나는 아무 일도 없던 사람처럼 나간다. 손님이 한 적 없는 일은 여기서 시작한다.
  t = r.mark('leave', t + 3); t = r.put(t, prop(kit, 'leave')); r.put(t - 0.35, prop(kit, 'room_open')); t = r.mark('hungry', t + 0.95); t = r.put(t, place(kit, v.hungry, 'out_far', -9)); t = r.put(t + 0.5, prop(kit, 'room_shut'));
  hum(r, t + 0.9); return { reel: r, sec: t + 0.9 };
}
// 셋째 셋. 아무도 없는 몇 초 밑으로 열 사람의 숨이 천천히 깔린다. 누가 내 귤을 먹고, 번호를 센다.
export function ten(kit, v, { fruit = true } = {}) {
  const r = new Reel(), R = random(41); r.box = kit.props.tone_box; let t = 5.6;
  if (fruit) { t = r.mark('fruit', t); t = r.put(t, prop(kit, 'peel')); t = r.put(t + 1.1, prop(kit, 'eat')); t += 1.5; } else { t = r.mark('fruit', t); t = r.put(t, prop(kit, 'stir')); t = r.put(t + 1.4, place(kit, v.out, 'cheek', -10)); t += 1.8; }
  SEATS.forEach((seat, i) => { r.mark(`n${i + 1}`, t); r.put(t, i === 9 ? place(kit, v.ten, seat, -5) : place(kit, v.n[i], seat, [-3, -6, -4, -5, -3, -5, -3, -2, -1][i])); if (i === 5) r.put(t + 1.9, prop(kit, 'sleeve', -3)); t += GAPS[i] ?? 0; });
  t += v.ten.length / SR; const stop = r.mark('hush', t + 2.2);
  // 마지막 번호가 끝나고 열 사람의 숨이 한꺼번에 멎는다. 멎고 나서야 여태 들렸다는 것을 안다.
  SEATS.forEach((seat) => {
    const a = place(kit, v.hush, seat, 0), b = place(kit, v.out, seat, 0), pace = 3.7 + R() * 1.5; let s = 0.4 + R() * pace;
    while (s < stop) { const g = -48 + 26 * clamp(s / 40, 0, 1) ** 0.75 - (seat === 'n10' || seat === 'cheek' ? 4 : 0); if (s + 1.05 < stop) r.put(s, a, g); if (s + 2.75 < stop) r.put(s + 1.3, b, g - 1); s += pace * (0.92 + R() * 0.16); }
  });
  hum(r, stop + 0.6); return { reel: r, sec: stop + 0.6 };
}
// 아무도 말하지 않으면, 한참 뒤에 왼쪽 귓가에서 한 번만 더 일러 준다.
export function nudge(kit, v) { const r = new Reel(), t = r.put(0.1, place(kit, v.ten, 'n10', -7)); return { reel: r, sec: t + 0.1 }; }

// 끝 하나: 대답한 사람. 열이 한꺼번에 들이마시고 내쉬지 않는다. 그리고 밖의 내가 다시 들어와 센다.
export function answered(kit, v) {
  const r = new Reel(), R = random(6); r.bed(kit.props.tone_box, [[0, -30], [0.8, 0]]);
  SEATS.forEach((seat) => { r.put(0.15 + R() * 0.07, place(kit, v.gasp, seat, seat === 'n10' || seat === 'cheek' ? -5 : 1)); });
  let t = r.mark('room', 7.4); r.put(t, prop(kit, 'room_open', 2)); t = r.put(t + 1.3, prop(kit, 'back')); r.put(t + 0.2, prop(kit, 'turn')); t = r.mark('count', t + 2.2); t = r.put(t, place(kit, v.count, 'out_back', -11));
  t = r.mark('slot', t); t = r.mark('chime', t + 8); t = r.put(t, prop(kit, 'chime'));
  return { reel: r, sec: t + 0.6 };
}
// 끝 둘: 끝까지 다문 사람. 문이 천천히 열리고, 왼쪽 귓가에서.
export function silent(kit, v) {
  const r = new Reel(); r.bed(kit.props.tone_box, [[0, 0], [1.2, 0], [4.2, -14]]); r.bed(kit.props.tone_room, [[0, -80], [0.8, -34], [4.4, 0]]);
  let t = r.put(0.3, prop(kit, 'open')); t = r.mark('how', t + 3.5); t = r.put(t, place(kit, v.how, 'left', -3)); t = r.mark('chime', t + 4); t = r.put(t, prop(kit, 'chime'));
  return { reel: r, sec: t + 0.6 };
}

// 나온 뒤: 「마이크 확인 0:11」. 열까지는 그냥 녹음이고, 마지막 1초만 등 뒤다.
export function again(kit, v) {
  const r = new Reel(); r.put(0, both(line(v.n, 1))); r.mark('eleven', 10.05); const t = r.put(10.05, place(kit, v.eleven, 'behind', 0));
  return { reel: r, sec: Math.max(11, t) };
}

// 이름으로 부르는 장면표.
export const SCENES = { check: (k, v) => check(v), first: (k, v, o) => first(k, v, o.wait), door: (k, v) => door(k, v), naya, shut, found, ten, nudge, answered, silent, again };
