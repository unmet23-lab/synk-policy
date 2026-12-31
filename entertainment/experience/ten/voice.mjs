// 목소리 다루기. 손님이 말해 준 것에서 쓸 토막을 찾고, 한 번도 말한 적 없는 「열하나」를 잇는다.
// 목소리를 지어내지 않는다. 자르고, 잇고, 크기를 맞추고, 방의 웅 소리를 덜어낼 뿐이다.
import { SR, undb, clamp, rms, spectro, band, smooth, percentile, median, resample, warp, biquad, filter, noiseShape, denoise, reshape, pitch, fade, loudness, level, pad, concat, hann, pow2, fft, random, convolve } from './dsp.mjs';

const RATE = 16000; // 자리를 찾을 때만 쓰는 낮은 표본률

// ── 말이 난 자리 ────────────────────────────────────────
// 조용한 바탕을 스스로 배워, 그보다 뚜렷이 큰 토막을 말로 본다. gap 보다 짧은 쉼은 한 덩어리로 잇는다.
export function speech(x, sr, { gap = 0.22, least = 0.07, over = 9, edge = 0.03 } = {}) {
  const s = spectro(x, sr, { win: 0.025, hop: 0.01 }), e = smooth(band(s, 120, 5000), 1);
  const heard = Array.from(e).filter((v) => v > -95), bottom = heard.length ? percentile(heard, 0.1) : -95, top = percentile(e, 0.98);
  const line = Math.max(bottom + over, top - 32), out = [];
  if (top - bottom < over + 3) return out;
  let a = -1;
  for (let k = 0; k <= e.length; k += 1) {
    const on = k < e.length && e[k] > line;
    if (on && a < 0) a = k;
    if (!on && a >= 0) { out.push([a, k]); a = -1; }
  }
  const joined = [];
  for (const g of out) { const p = joined[joined.length - 1]; if (p && (g[0] - p[1]) * 0.01 < gap) p[1] = g[1]; else joined.push([...g]); }
  return joined.filter(([p, q]) => (q - p) * 0.01 >= least).map(([p, q]) => {
    let m = -200; for (let k = p; k < q; k += 1) m = Math.max(m, e[k]);
    return { from: Math.max(0, p * 0.01 - edge), to: Math.min(x.length / sr, q * 0.01 + edge), top: m };
  });
}
export const slice = (x, sr, a, b) => x.slice(clamp(Math.round(a * sr), 0, x.length), clamp(Math.round(b * sr), 0, x.length));

// ── 본보기와 맞춰 보기 ──────────────────────────────────
let mel = null;
function melBank(N) {
  if (mel && mel.N === N) return mel.w;
  const M = 24, to = (f) => 2595 * Math.log10(1 + f / 700), back = (m) => 700 * (10 ** (m / 2595) - 1), a = to(120), b = to(7000);
  const p = Array.from({ length: M + 2 }, (_, i) => (back(a + ((b - a) * i) / (M + 1)) * N) / RATE);
  const w = Array.from({ length: M }, (_, m) => { const r = []; for (let i = Math.ceil(p[m]); i <= Math.floor(p[m + 2]); i += 1) r.push([i, i <= p[m + 1] ? (i - p[m]) / (p[m + 1] - p[m]) : (p[m + 2] - i) / (p[m + 2] - p[m + 1])]); return r; });
  mel = { N, w };
  return w;
}
export function melFrames(x, hop = 0.01, win = 0.025) {
  const s = spectro(x, RATE, { win, hop, size: 512 }), w = melBank(512);
  return s.frames.map((f) => Float32Array.from(w, (r) => { let v = 0; for (const [i, g] of r) v += f[i] * g; return 10 * Math.log10(v + 1e-9); }));
}
// 목소리 결을 숫자 열셋으로. 사람마다 다른 바탕색은 평균을 빼서 지운다.
export function shape(x) {
  const m = melFrames(x), C = 12, out = m.map((f) => { const c = new Float32Array(C + 1); for (let i = 0; i <= C; i += 1) { let s = 0; for (let j = 0; j < f.length; j += 1) s += f[j] * Math.cos((Math.PI * i * (j + 0.5)) / f.length); c[i] = s / f.length; } return c; });
  const top = out.reduce((a, f) => Math.max(a, f[0]), -200), live = out.filter((f) => f[0] > top - 30), mean = new Float32Array(C + 1);
  for (const f of live) for (let i = 0; i <= C; i += 1) mean[i] += f[i] / live.length;
  for (const f of out) { f[0] = clamp((f[0] - top) / 6, -5, 0); for (let i = 1; i <= C; i += 1) f[i] = (f[i] - mean[i]) * 0.9; }
  return out;
}
export function align(ref, now) {
  const n = ref.length, m = now.length, D = new Float32Array((n + 1) * (m + 1)).fill(1e9), P = new Uint8Array((n + 1) * (m + 1)), W = m + 1;
  D[0] = 0;
  for (let i = 1; i <= n; i += 1) for (let j = 1; j <= m; j += 1) {
    let d = 0; const a = ref[i - 1], b = now[j - 1];
    for (let k = 0; k < a.length; k += 1) d += (a[k] - b[k]) ** 2;
    d = Math.sqrt(d);
    const diag = D[(i - 1) * W + j - 1], up = D[(i - 1) * W + j] + 0.6, left = D[i * W + j - 1] + 0.6;
    if (diag <= up && diag <= left) { D[i * W + j] = diag + d; P[i * W + j] = 0; } else if (up <= left) { D[i * W + j] = up + d; P[i * W + j] = 1; } else { D[i * W + j] = left + d; P[i * W + j] = 2; }
  }
  const map = new Float32Array(n).fill(-1);
  let i = n, j = m, steps = 0;
  while (i > 0 && j > 0) { map[i - 1] = map[i - 1] < 0 ? j - 1 : (map[i - 1] + j - 1) / 2; steps += 1; const p = P[i * W + j]; if (p === 0) { i -= 1; j -= 1; } else if (p === 1) i -= 1; else j -= 1; }
  for (let k = 1; k < n; k += 1) if (map[k] < 0) map[k] = map[k - 1];
  return { cost: D[n * W + m] / steps, map };
}
// 본보기 여럿과 맞춰, 가장 닮은 셋이 가리키는 자리의 가운데 값을 준다.
export function guess(x, refs) {
  const now = shape(x);
  const r = refs.map((ref) => { const { cost, map } = align(ref.f, now); return { cost, at: ref.at.map((t) => (map[clamp(Math.round(t * 100), 0, map.length - 1)]) / 100) }; }).sort((a, b) => a.cost - b.cost);
  const best = r.slice(0, 3);
  return { cost: best[0]?.cost ?? 99, at: (best[0]?.at || []).map((_, i) => median(best.map((b) => b.at[i]))) };
}

// ── 자리를 또렷이 ───────────────────────────────────────
export function lines(x) {
  const s = spectro(x, RATE, { win: 0.02, hop: 0.004, size: 512 });
  return { s, lo: smooth(band(s, 90, 450), 1), mid: smooth(band(s, 600, 3000), 1), hi: smooth(band(s, 4500, 7800), 1), n: s.frames.length, step: 0.004 };
}
const at = (l, t) => clamp(Math.round(t / l.step), 0, l.n - 1);
function top(v, a, b) { let m = -1e9, p = a; for (let k = a; k <= b; k += 1) if (v[k] > m) { m = v[k]; p = k; } return [p, m]; }
function low(v, a, b) { let m = 1e9, p = a; for (let k = a; k <= b; k += 1) if (v[k] < m) { m = v[k]; p = k; } return [p, m]; }

// 「지금 열한 시야」에서 「열한」. 쉿 소리(ㅅ)를 찾고, 거기서 거꾸로 모음 덩어리의 왼쪽 끝까지 간다.
export function findTime(x, prior) {
  const l = lines(x), [gy, , gs] = prior, b = Math.min(l.n - 1, at(l, gs + 0.16));
  const d = Float32Array.from({ length: l.n }, (_, k) => l.hi[k] - l.lo[k]);
  const [hiss] = top(smooth(d, 2), Math.min(b, at(l, gs - 0.1)), b);
  const [, loud] = top(l.lo, at(l, hiss * l.step - 0.16), hiss), quiet = l.lo[hiss], line = (loud + quiet) / 2;
  let s = hiss; while (s > 1 && l.lo[s] < line) s -= 1;
  const [v, m] = top(l.mid, Math.max(0, s - Math.round(0.17 / l.step)), Math.max(0, s - 3));
  // 왼쪽으로. ㄹ 튀김은 짧은 골이라 건너뛰고, ㅁ 은 긴 골이라 거기서 멈춘다.
  let k = v, gap = 0, y = 0;
  for (; k > 0; k -= 1) { if (l.mid[k] < m - 13) { gap += 1; if (gap * l.step >= 0.034) { y = k + gap; break; } } else gap = 0; }
  const guessY = at(l, gy);
  // 골이 얕아 못 찾거나 너무 멀면, 본보기가 가리킨 자리 둘레의 가장 깊은 골 끝을 쓴다.
  if (!y || Math.abs(y - guessY) * l.step > 0.07) {
    const [p] = low(l.mid, Math.max(0, guessY - 15), Math.min(v - 20 > guessY ? guessY + 10 : guessY, l.n - 1));
    const [, r] = top(l.mid, p, Math.min(l.n - 1, p + 25)); y = p; const h = (l.mid[p] + r) / 2; while (y < v && l.mid[y] < h) y += 1;
  }
  return { y: y * l.step, v: v * l.step, s: s * l.step, l };
}
// 「하나」에서 두 모음 사이의 ㄴ.
export function findOne(x, prior) {
  const l = lines(x), [, gn, ga, ge] = prior, c = (gn + ga) / 2, flat = smooth(l.mid, 2);
  // 약한 ㅎ 이 방 소리에 묻히면 본보기가 밀린다. 그래서 둘레를 넓게 보고, 양옆 모음보다 가장 깊이 꺼진 골을 고른다.
  let pn = at(l, c), deep = -99;
  for (let k = Math.max(8, at(l, c - 0.18)); k <= Math.min(l.n - 9, at(l, c + 0.18)); k += 1) {
    const d = Math.min(top(flat, Math.max(0, k - 40), k)[1], top(flat, k, Math.min(l.n - 1, k + 45))[1]) - flat[k], w = d - 45 * Math.abs(k * l.step - c);
    if (w > deep) { deep = w; pn = k; }
  }
  const [v1, m1] = top(l.mid, Math.max(0, pn - 45), Math.max(0, pn - 4)), [v2, m2] = top(l.mid, Math.min(l.n - 1, pn + 4), Math.min(l.n - 1, pn + 45));
  const h1 = (m1 + l.mid[pn]) / 2, h2 = (m2 + l.mid[pn]) / 2;
  let a = pn, b = pn; while (a > v1 && l.mid[a] < h1) a -= 1; while (b < v2 && l.mid[b] < h2) b += 1;
  let e = Math.max(b + 5, at(l, ge)); const [, t] = top(l.mid, b, l.n - 1); e = l.n - 1; while (e > b && Math.max(l.mid[e], l.lo[e] - 6) < t - 30) e -= 1;
  return { v: v1 * l.step, n: a * l.step, m: pn * l.step, a: b * l.step, e: e * l.step, deep: Math.min(m1, m2) - l.mid[pn], l };
}

// ── 잇기 ────────────────────────────────────────────────
// 「열한」이 콧소리로 넘어가는 비탈과 「하나」가 콧소리로 넘어가는 비탈에서 결이 가장 닮은 두 자리를 고른다. 겹칠 만큼 길지 않으면 null.
export function splice(time, one, sr, T, O) {
  const x16 = resample(time, sr, RATE), y16 = resample(one, sr, RATE), hop = 0.002;
  const A = melFrames(x16, hop, 0.02), B = melFrames(y16, hop, 0.02);
  const i0 = Math.round((T.v + 0.3 * (T.s - T.v)) / hop), i1 = Math.round((T.s - 0.006) / hop), j0 = Math.round((O.v + 0.4 * (O.n - O.v)) / hop), j1 = Math.round((O.m + 0.25 * (O.a - O.m)) / hop);
  const soft = [biquad('lp', RATE, 900), biquad('lp', RATE, 1100)], px = filter(x16, ...soft), py = filter(y16, ...soft);
  const F = (v, t) => pitch(v, RATE, t, { lo: 75, hi: 450 }), nasal = (O.a - O.n), all = [];
  const gainA = percentile(Array.from(A[Math.round(T.v / hop)] || A[0]), 0.9), gainB = percentile(Array.from(B[Math.round(O.v / hop)] || B[0]), 0.9);
  for (let i = i0; i <= i1; i += 1) for (let j = j0; j <= j1; j += 1) {
    const a = A[i], b = B[j], a2 = A[i - 3] || a, b2 = B[j - 3] || b; if (!a || !b) continue;
    let d = 0;
    for (let k = 0; k < a.length; k += 1) { const w = k < 16 ? 1 : 0.5; d += w * Math.abs(a[k] - gainA - (b[k] - gainB)) + 0.5 * w * Math.abs(a[k] - a2[k] - (b[k] - b2[k])); }
    d /= a.length;
    const left = (T.s - i * hop) < 0.014 ? 2 : 0, kept = O.a - j * hop, short = kept < 0.045 ? (0.045 - kept) * 120 : 0, long = kept - nasal > 0.05 ? 1.5 : 0;
    const cost = d + left + short + long;
    all.push({ cost, i: i * hop, j: j * hop });
  }
  // 결이 비슷비슷하게 닮은 자리가 여럿이면, 그 가운데 떨림까지 맞물리는 자리를 고른다.
  if (!all.length) return null;
  all.sort((a, b) => a.cost - b.cost);
  let best = all[0];
  const wide = Math.round(0.02 * RATE), turn = Math.round(RATE / 90);
  for (const c of all.slice(0, 40)) {
    if (c.cost > all[0].cost + 1.6) break;
    const e = Math.round(c.i * RATE), b = Math.round(c.j * RATE);
    let m = -1;
    for (let k = 0; k <= turn; k += 2) { let s = 0, p = 0, q = 0; for (let n = 0; n < wide; n += 1) { const u = x16[e - wide + n] || 0, v = y16[b + k + n] || 0; s += u * v; p += u * u; q += v * v; } m = Math.max(m, s / Math.sqrt(p * q + 1e-12)); }
    c.total = c.cost - 3.2 * m;
    if (best.total === undefined || c.total < best.total) best = c;
  }
  // 높이를 맞춘다. 두 쪽이 반씩 다가가고, 한쪽이 옮기는 폭은 7% 안쪽이다(목소리 굵기가 달라 보이지 않는 폭).
  const fa = F(px, best.i - 0.025), fb = F(py, Math.min(best.j + 0.02, O.a)), sure = fa.sure > 0.55 && fb.sure > 0.55;
  let gap = sure ? fa.f / fb.f : 1; if (gap > 1.7) gap /= 2; else if (gap < 0.6) gap *= 2;
  const half = clamp(Math.sqrt(gap), 0.93, 1.07);
  let L = slice(time, sr, T.y, best.i + 0.03), R = slice(one, sr, best.j - 0.012, O.e + 0.09);
  if (Math.abs(half - 1) > 0.008) {
    const cut = (best.i - T.y) * sr, back = 0.16 * sr;
    L = warp(L, (p) => 1 + (1 / half - 1) * clamp(1 - (cut - p) / (0.14 * sr), 0, 1)); // 이음매로 갈수록 다가간다
    R = warp(R, (p) => 1 + (half - 1) * clamp(1 - p / back, 0, 1)); // 이음매에서 멀어지며 제 높이로 돌아간다
  }
  const period = sr / (sure ? fa.f / half : 180), n = Math.round(clamp(period * 2.2, 0.012 * sr, 0.026 * sr));
  // 떨림의 결이 맞는 자리에서 겹친다.
  const end = Math.min(L.length, Math.round((best.i - T.y) * sr) + (n >> 1)), tail = L.subarray(Math.max(0, end - n), end), seek = Math.round(period * 1.1);
  if (end < n || R.length < n) return null;
  let hit = { c: -2, k: 0 };
  for (let k = 0; k <= seek && k + n < R.length; k += 1) { let s = 0, p = 0, q = 0; for (let i = 0; i < n; i += 1) { s += tail[i] * R[k + i]; p += tail[i] ** 2; q += R[k + i] ** 2; } const c = s / Math.sqrt(p * q + 1e-12); if (c > hit.c) hit = { c, k }; }
  R = R.slice(hit.k);
  const g = clamp(rms(tail) / Math.max(1e-6, rms(R, 0, n)), 0.2, 5), up = Math.sqrt(g), span = Math.round(0.1 * sr);
  const out = new Float32Array(end - n + R.length);
  for (let i = 0; i < end - n; i += 1) out[i] = L[i] * (1 + (1 / up - 1) * clamp((i - (end - n - span)) / span, 0, 1));
  for (let i = 0; i < R.length; i += 1) {
    const r = R[i] * (1 + (up - 1) * clamp(1 - i / span, 0, 1));
    if (i < n) { const w = Math.sin((Math.PI / 2) * ((i + 0.5) / n)) ** 2; out[end - n + i] = (tail[i] / up) * (1 - w) + r * w; } else out[end - n + i] = r;
  }
  return { x: fade(out, sr, 0.014, 0.07), cost: best.cost, fit: hit.c, gap, i: best.i, j: best.j, seam: (end - n / 2) / sr };
}

// ── 속삭임 ──────────────────────────────────────────────
// 목의 떨림을 걷어내고 입 모양만 남겨 숨으로 다시 채운다. mix 만큼 본래 목소리를 낮게 남겨 누구인지는 알 수 있게 한다.
export function whisper(x, sr, { mix = 0.22, seed = 7 } = {}) {
  const r = random(seed), envs = [], size = 1024;
  // 봉우리를 잇는 매끈한 윤곽을 토막마다 잰다. 골에 끌려 내려가지 않게 여러 번 다시 잰다.
  reshape(x, sr, (re, im, k, N) => {
    const n = N / 2, lr = new Float64Array(N), quef = Math.round(sr * 0.0016);
    for (let i = 0; i <= n; i += 1) { lr[i] = Math.log(Math.hypot(re[i], im[i]) + 1e-7); if (i && i < n) lr[N - i] = lr[i]; }
    const env = Float64Array.from(lr);
    for (let pass = 0; pass < 6; pass += 1) {
      const a = Float64Array.from(env), b = new Float64Array(N);
      fft(a, b, true);
      for (let i = quef; i <= N - quef; i += 1) { a[i] = 0; b[i] = 0; }
      fft(a, b);
      for (let i = 0; i < N; i += 1) env[i] = pass === 5 ? a[i] : Math.max(lr[i], a[i]);
    }
    envs.push(Float64Array.from(env.subarray(0, n + 1), Math.exp));
  }, { size });
  // 끊김 없이 이어지는 숨 하나를 그 윤곽으로 거른다. 토막마다 새 잡음을 만들면 긁는 소리가 난다.
  const wind = new Float32Array(x.length); for (let i = 0; i < wind.length; i += 1) wind[i] = r() + r() + r() - 1.5;
  const air = reshape(wind, sr, (re, im, k, N) => {
    const n = N / 2, e = envs[k] || envs[envs.length - 1], p = envs[k - 1] || e, q = envs[k + 1] || e;
    for (let i = 0; i <= n; i += 1) {
      const f = (i * sr) / N, tilt = f < 300 ? -34 + (22 * f) / 300 : f < 1000 ? -12 + (12 * (f - 300)) / 700 : f < 4500 ? ((f - 1000) / 3500) * 6 : Math.max(-8, 6 - ((f - 4500) / 4500) * 10), g = (0.25 * p[i] + 0.5 * e[i] + 0.25 * q[i]) * undb(tilt);
      re[i] *= g; im[i] *= g;
    }
  }, { size });
  const voiced = filter(x, biquad('hp', sr, 140), biquad('lp', sr, 3000)), a = loudness(air, sr), v = loudness(voiced, sr), out = new Float32Array(x.length);
  for (let i = 0; i < out.length; i += 1) out[i] = air[i] * (undb(-23) / Math.max(1e-6, a)) + voiced[i] * mix * (undb(-23) / Math.max(1e-6, v));
  return out;
}

// ── 한 마디 다듬기 ──────────────────────────────────────
export function clean(x, sr, noise) {
  const y = noise ? denoise(x, sr, noise) : x;
  return filter(y, biquad('hp', sr, 75), biquad('hp', sr, 55));
}
// 가장 또렷한 덩어리만 남긴다. 앞뒤에 끼어든 딸깍 소리는 버린다.
export function trim(x, sr, { gap = 0.3, before = 0.03, after = 0.09 } = {}) {
  const s = speech(x, sr, { gap });
  if (!s.length) return null;
  const big = s.reduce((a, b) => ((b.to - b.from) * (b.top + 90) > (a.to - a.from) * (a.top + 90) ? b : a));
  return { x: fade(slice(x, sr, big.from - before, big.to + after), sr, 0.01, 0.05), from: big.from, to: big.to };
}

// 「열하나」를 만든다. 셋을 돌려준다: 소리, 믿을 만한지, 왜.
export function eleven(time, one, sr, refs) {
  const t16 = resample(time, sr, RATE), o16 = resample(one, sr, RATE);
  const gt = guess(t16, refs.time), go = guess(o16, refs.one), T = findTime(t16, gt.at), O = findOne(o16, go.at);
  const span = T.s - T.y, why = [];
  if (span < 0.13 || span > 0.55) why.push('열한');
  if (O.deep < 6) why.push('하나');
  const s = splice(time, one, sr, T, O);
  if (!s || !s.x.every(Number.isFinite)) return { ok: false, why: why.length ? why : ['열한'] };
  const made = shape(resample(s.x, sr, RATE)), like = Math.min(...refs.real.map((r) => align(r.f, made).cost));
  if (s.cost > 9) why.push('이음');
  if (s.x.length / sr < 0.32 || s.x.length / sr > 1.3) why.push('길이');
  return { x: s.x, ok: !why.length, why, like, cost: s.cost, fit: s.fit, gap: s.gap, seam: s.seam, T: { y: T.y, v: T.v, s: T.s }, O: { v: O.v, n: O.n, m: O.m, a: O.a, e: O.e, deep: O.deep }, from: { time: gt.cost, one: go.cost } };
}

// 열까지 센 것은 뜸을 들인 자리까지 통째로 남긴다. 장 안에서 손님이 센 그대로 다시 들려야 한다. 말보다 한참 작은 부스럭 소리만 양 끝에서 덜어낸다.
// 장 안에서 듣는 토막이 이보다 길면 그사이 아이폰이 마이크 허락을 잊는다. 아주 느리게 센 사람 것만, 말은 그대로 두고 사이의 빈 곳을 고르게 줄인다(most).
export function whole(x, sr, { far = 20, before = 0.05, after = 0.12, most = 34 } = {}) {
  const s = speech(x, sr, { gap: 0.3 }), top = Math.max(...s.map((g) => g.top)), said = s.filter((g) => g.top > top - far);
  if (!said.length) return null;
  const from = said[0].from, to = said[said.length - 1].to;
  const all = s.filter((g) => g.from >= from && g.to <= to), gaps = all.slice(1).map((g, i) => g.from - all[i].to), spare = gaps.map((g) => Math.max(0, g - 0.4)), cut = clamp((to - from + before + after - most) / (spare.reduce((p, q) => p + q, 0) || 1), 0, 1);
  if (!cut) return { x: fade(slice(x, sr, from - before, to + after), sr, 0.01, 0.05), from, to };
  const half = gaps.map((g, i) => (g - spare[i] * cut) / 2), end = all.length - 1; // 사이에 작게 말한 것도 말이다. 덜어 내는 것은 아무 말도 없는 데뿐이다
  const parts = all.map((g, i) => fade(slice(x, sr, i ? g.from - half[i - 1] : from - before, i < end ? g.to + half[i] : to + after), sr, 0.01, i < end ? 0.01 : 0.05));
  return { x: concat(parts), from, to };
}

// 「하나」 맨 앞의 ㅎ. 목이 떨리기 전, 숨만 나오는 짧은 토막이다. 없거나 너무 짧으면 null.
export function breathOf(one, sr) {
  const x = resample(one, sr, RATE), l = lines(x), s = speech(x, RATE, { gap: 0.3 })[0];
  if (!s) return null;
  const a = at(l, s.from + 0.03), b = Math.min(l.n - 1, a + Math.round(0.3 / l.step)), [, loud] = top(l.lo, a, b);
  let v = a; while (v < b && l.lo[v] < loud - 14) v += 1;
  const from = a * l.step, to = v * l.step - 0.008;
  return to - from > 0.03 ? slice(one, sr, from, to) : null;
}

// ── 받아 둔 목소리 ──────────────────────────────────────
// 한 마디 받을 때마다 바로 다듬어 둔다. 다 받고 나서 한꺼번에 하면 휴대폰에서 한참 기다리게 된다.
const WAY = { time: { gap: 0.45 }, how: { gap: 0.45 }, hungry: { gap: 0.45 }, who: { gap: 0.6 } };
export class Takes {
  constructor(refs) { this.refs = refs; this.n = []; this.noise = null; }
  // 아무 말도 하지 않은 잠깐. 방의 웅 소리를 여기서 배운다.
  quiet(x, rate) { const y = resample(x, rate, SR); if (y.length > SR * 0.4) this.noise = noiseShape(y, SR); }
  // name 은 n0~n9, time, naya, how, hungry, count, who. 쓸 만한 말이 없으면 false.
  add(name, x, rate) {
    const y = resample(x, rate, SR), noise = this.noise || (this.noise = noiseShape(y, SR)), z = clean(y, SR, noise), t = name === 'count' ? whole(z, SR) : trim(z, SR, WAY[name]);
    if (!t) return false;
    if (/^n\d$/.test(name)) { this.n[+name[1]] = t.x; if (name === 'n0') this.h = breathOf(t.x, SR); } else this[name] = t.x;
    return true;
  }
  // 「열하나」. 만들어 보고, 믿을 만한지까지 돌려준다.
  join() {
    let m = { ok: false, why: ['말'] };
    if (this.time && this.n[0]) try { m = eleven(this.time, this.n[0], SR, this.refs); } catch { m = { ok: false, why: ['열한'] }; }
    // 낱말의 자리는 찾았는데 이은 데만 거친 것은 더 나은 것이 없을 때 쓴다. 자리부터 못 찾은 것은 버린다. 그때는 scene.mjs가 「열」과 「하나」를 붙인다.
    const rough = !!m.x && m.why.every((w) => w === '이음');
    if (rough && (m.ok || !(this.cost <= m.cost))) { this.eleven = m.x; this.cost = m.ok ? -1 : m.cost; }
    this.made = m; return m;
  }
}
// 본보기 파일의 정수를 숫자 배열로 편다.
export const openRefs = (j) => Object.fromEntries(Object.entries(j).map(([k, v]) => [k, v.map((r) => ({ at: r.at, f: r.f.map((f) => Float32Array.from(f, (x) => x / 10)) }))]));

export { SR, level, pad, concat, noiseShape, convolve, hann, pow2 };
