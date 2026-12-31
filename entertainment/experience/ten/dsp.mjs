// 소리 셈. 브라우저와 노드에서 똑같이 돈다. 화면이나 마이크를 모르고, 숫자 배열만 받아 숫자 배열을 돌려준다.

export const SR = 48000;
export const EPS = 1e-12;
export const db = (g) => 20 * Math.log10(Math.max(g, 1e-9));
export const undb = (d) => 10 ** (d / 20);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function rms(x, a = 0, b = x.length) {
  let s = 0;
  for (let i = a; i < b; i += 1) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, b - a));
}

export function peak(x) {
  let p = 0;
  for (let i = 0; i < x.length; i += 1) { const v = Math.abs(x[i]); if (v > p) p = v; }
  return p;
}

// ── 푸리에 ──────────────────────────────────────────────
const tables = new Map();
function table(n) {
  let t = tables.get(n);
  if (t) return t;
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2), rev = new Uint32Array(n);
  for (let i = 0; i < n / 2; i += 1) { cos[i] = Math.cos((2 * Math.PI * i) / n); sin[i] = Math.sin((2 * Math.PI * i) / n); }
  for (let i = 1, j = 0; i < n; i += 1) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; rev[i] = j; }
  t = { cos, sin, rev };
  tables.set(n, t);
  return t;
}

export function fft(re, im, inverse = false) {
  const n = re.length, { cos, sin, rev } = table(n);
  for (let i = 1; i < n; i += 1) {
    const j = rev[i];
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  const sg = inverse ? 1 : -1;
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1, step = n / size;
    for (let i = 0; i < n; i += size) {
      for (let k = 0, t = 0; k < half; k += 1, t += step) {
        const wr = cos[t], wi = sg * sin[t], a = i + k, b = a + half;
        const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i += 1) { re[i] /= n; im[i] /= n; }
}

export const pow2 = (n) => { let p = 1; while (p < n) p <<= 1; return p; };

const hanns = new Map();
export function hann(n) {
  let w = hanns.get(n);
  if (!w) { w = new Float64Array(n); for (let i = 0; i < n; i += 1) w[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n); hanns.set(n, w); }
  return w;
}

// 짧은 창으로 나눠 매 토막의 세기(파워)를 준다. 가운데 정렬.
export function spectro(x, sr, { win = 0.025, hop = 0.005, size = 0 } = {}) {
  const n = Math.round(win * sr), h = Math.round(hop * sr), N = size || pow2(n), w = hann(n), half = n >> 1;
  const count = Math.max(1, Math.floor(x.length / h) + 1), out = new Array(count);
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let k = 0; k < count; k += 1) {
    re.fill(0); im.fill(0);
    const s = k * h - half;
    for (let i = 0; i < n; i += 1) { const j = s + i; if (j >= 0 && j < x.length) re[i] = x[j] * w[i]; }
    fft(re, im);
    const p = new Float32Array(N / 2 + 1);
    for (let i = 0; i <= N / 2; i += 1) p[i] = re[i] * re[i] + im[i] * im[i];
    out[k] = p;
  }
  return { frames: out, hop: h, N, sr, at: (t) => clamp(Math.round((t * sr) / h), 0, count - 1), time: (k) => (k * h) / sr };
}

export function band(spec, lo, hi) {
  const a = Math.max(0, Math.ceil((lo * spec.N) / spec.sr)), b = Math.min(spec.N / 2, Math.floor((hi * spec.N) / spec.sr));
  const out = new Float32Array(spec.frames.length);
  for (let k = 0; k < out.length; k += 1) { let s = 0; const f = spec.frames[k]; for (let i = a; i <= b; i += 1) s += f[i]; out[k] = 10 * Math.log10(s + 1e-10); }
  return out;
}

export function smooth(x, r) {
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i += 1) { let s = 0, n = 0; for (let j = Math.max(0, i - r); j <= Math.min(x.length - 1, i + r); j += 1) { s += x[j]; n += 1; } out[i] = s / n; }
  return out;
}

export function percentile(x, p) {
  const s = Array.from(x).sort((a, b) => a - b);
  return s.length ? s[clamp(Math.round((s.length - 1) * p), 0, s.length - 1)] : 0;
}
export const median = (x) => percentile(x, 0.5);

// ── 빠르기 바꾸기(표본률) ───────────────────────────────
// 창 씌운 싱크. ratio 만큼 빨리 읽는다. ratio 가 함수면 자리마다 다르게 읽어(테이프 빠르기) 높이를 매끄럽게 옮긴다.
export function resample(x, from, to) {
  if (from === to) return Float32Array.from(x);
  return warp(x, from / to, Math.floor((x.length * to) / from));
}
export function warp(x, ratio, length = 0) {
  const fn = typeof ratio === 'function' ? ratio : null, R = 16;
  const out = [], fixed = fn ? 0 : ratio;
  const n = length || Infinity, res = length ? new Float32Array(length) : null;
  let pos = 0;
  for (let i = 0; i < n && pos < x.length; i += 1) {
    const r = fn ? fn(pos) : fixed, cut = Math.min(1, 1 / r), reach = Math.ceil(R / cut);
    const c = Math.floor(pos), fr = pos - c;
    let s = 0, g = 0;
    for (let k = -reach + 1; k <= reach; k += 1) {
      const j = c + k, d = k - fr, u = d / reach;
      if (u <= -1 || u >= 1) continue;
      const a = Math.PI * d * cut, w = 0.42 + 0.5 * Math.cos(Math.PI * u) + 0.08 * Math.cos(2 * Math.PI * u);
      const h = (Math.abs(d) < 1e-9 ? 1 : Math.sin(a) / a) * w;
      g += h;
      if (j >= 0 && j < x.length) s += x[j] * h;
    }
    const v = s / g;
    if (res) res[i] = v; else out.push(v);
    pos += r;
  }
  return res || Float32Array.from(out);
}

// ── 거르개 ──────────────────────────────────────────────
export function biquad(type, sr, f, q = 0.7071, gain = 0) {
  const w = (2 * Math.PI * clamp(f, 5, sr * 0.49)) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), A = 10 ** (gain / 40);
  let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'hp') { b1 = -(1 + c); b0 = b2 = (1 + c) / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
  else if (type === 'peak') { b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A; }
  else {
    const k = 2 * Math.sqrt(A) * al, sg = type === 'low' ? 1 : -1;
    b0 = A * (A + 1 - sg * (A - 1) * c + k); b1 = sg * 2 * A * (A - 1 - sg * (A + 1) * c); b2 = A * (A + 1 - sg * (A - 1) * c - k);
    a0 = A + 1 + sg * (A - 1) * c + k; a1 = -sg * 2 * (A - 1 + sg * (A + 1) * c); a2 = A + 1 + sg * (A - 1) * c - k;
  }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
export function filter(x, ...chain) {
  const y = Float32Array.from(x);
  for (const [b0, b1, b2, a1, a2] of chain) {
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < y.length; i += 1) {
      const v = y[i], o = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = v; y2 = y1; y1 = o; y[i] = o;
    }
  }
  return y;
}

// ── 겹쳐 곱하기 ─────────────────────────────────────────
export function convolve(x, h) {
  const len = x.length + h.length - 1, out = new Float32Array(len);
  if (!x.length || !h.length) return out;
  const N = pow2(Math.max(4096, h.length * 2)), step = N - h.length + 1;
  const hr = new Float64Array(N), hi = new Float64Array(N);
  hr.set(h); fft(hr, hi);
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let p = 0; p < x.length; p += step) {
    re.fill(0); im.fill(0);
    for (let i = 0; i < step && p + i < x.length; i += 1) re[i] = x[p + i];
    fft(re, im);
    for (let i = 0; i < N; i += 1) { const a = re[i], b = im[i]; re[i] = a * hr[i] - b * hi[i]; im[i] = a * hi[i] + b * hr[i]; }
    fft(re, im, true);
    for (let i = 0; i < N && p + i < len; i += 1) out[p + i] += re[i];
  }
  return out;
}

// ── 토막마다 손보고 다시 잇기(잡음 줄이기, 속삭임이 함께 쓴다) ──
export function reshape(x, sr, fn, { size = 2048, over = 4, seedPhase = null } = {}) {
  const N = pow2((size * sr) / SR), hop = N / over, w = hann(N), len = x.length;
  const out = new Float32Array(len + N), norm = new Float32Array(len + N), re = new Float64Array(N), im = new Float64Array(N);
  let k = 0;
  for (let s = -N + hop; s < len; s += hop, k += 1) {
    re.fill(0); im.fill(0);
    for (let i = 0; i < N; i += 1) { const j = s + i; if (j >= 0 && j < len) re[i] = x[j] * w[i]; }
    fft(re, im);
    fn(re, im, k, N, s + N / 2);
    for (let i = 1; i < N / 2; i += 1) { re[N - i] = re[i]; im[N - i] = -im[i]; }
    im[0] = 0; im[N / 2] = 0;
    fft(re, im, true);
    for (let i = 0; i < N; i += 1) { const j = s + i; if (j >= 0) { out[j] += re[i] * w[i]; norm[j] += w[i] * w[i]; } }
  }
  const y = new Float32Array(len);
  for (let i = 0; i < len; i += 1) y[i] = norm[i] > 1e-6 ? out[i] / norm[i] : 0;
  return y;
}

// 방의 웅 소리를 덜어낸다. 말이 없는 토막에서 잡음의 생김새를 배우고, 깎는 깊이는 floor 까지만.
export function noiseShape(x, sr, quiet = null) {
  const s = spectro(x, sr, { win: 2048 / SR, hop: 1024 / SR, size: pow2((2048 * sr) / SR) });
  const e = s.frames.map((f) => { let v = 0; for (let i = 0; i < f.length; i += 1) v += f[i]; return v; });
  const picks = [];
  const lim = percentile(e.filter((v) => v > 1e-9), 0.15);
  s.frames.forEach((f, k) => { const t = s.time(k); if (quiet ? quiet(t) : e[k] <= lim && e[k] > 1e-9) picks.push(f); });
  const n = new Float32Array(s.N / 2 + 1);
  if (!picks.length) return n;
  for (let i = 0; i < n.length; i += 1) { let v = 0; for (const f of picks) v += f[i]; n[i] = v / picks.length; }
  return smooth(n, 2);
}
export function denoise(x, sr, noise, { floor = -16, over = 1.6 } = {}) {
  const g0 = undb(floor);
  let last = null;
  return reshape(x, sr, (re, im, k, N) => {
    const g = new Float32Array(N / 2 + 1);
    for (let i = 0; i <= N / 2; i += 1) {
      const p = re[i] * re[i] + im[i] * im[i];
      g[i] = Math.max(g0, 1 - (over * noise[i]) / (p + 1e-12));
    }
    const s = smooth(g, 2);
    for (let i = 0; i <= N / 2; i += 1) {
      const v = last ? Math.max(s[i], last[i] * 0.62) : s[i];
      s[i] = v; re[i] *= v; im[i] *= v;
    }
    last = s;
  });
}

// ── 높이(사람 목소리의 밑소리) ──────────────────────────
export function pitch(x, sr, t, { lo = 70, hi = 420 } = {}) {
  const n = Math.round(0.04 * sr), c = Math.round(t * sr), a = clamp(c - (n >> 1), 0, Math.max(0, x.length - n));
  const max = Math.floor(sr / lo), min = Math.floor(sr / hi);
  if (a + n + max >= x.length + max) return { f: 0, sure: 0 };
  const seg = x.subarray ? x.subarray(a, Math.min(x.length, a + n + max)) : x.slice(a, a + n + max);
  let best = 0, bl = 0;
  const score = new Float32Array(max + 1);
  for (let l = min; l <= max; l += 1) {
    let s = 0, p = 0, q = 0;
    for (let i = 0; i + l < seg.length && i < n; i += 2) { s += seg[i] * seg[i + l]; p += seg[i] * seg[i]; q += seg[i + l] * seg[i + l]; }
    score[l] = s / Math.sqrt(p * q + EPS);
    if (score[l] > best) { best = score[l]; bl = l; }
  }
  if (!bl) return { f: 0, sure: 0 };
  // 두 배로 긴 주기를 고르지 않게, 거의 같은 점수면 짧은 쪽을 고른다.
  for (let d = 4; d >= 2; d -= 1) {
    const l = Math.round(bl / d);
    if (l < min) continue;
    let m = 0, ml = l;
    for (let j = Math.max(min, l - 2); j <= l + 2; j += 1) if (score[j] > m) { m = score[j]; ml = j; }
    if (m > best * 0.88) { bl = ml; best = m; break; }
  }
  return { f: sr / bl, sure: best };
}

// ── 가장자리와 크기 ─────────────────────────────────────
export function fade(x, sr, i = 0.008, o = 0.03) {
  const y = Float32Array.from(x), a = Math.min(y.length, Math.round(i * sr)), b = Math.min(y.length, Math.round(o * sr));
  for (let k = 0; k < a; k += 1) y[k] *= 0.5 - 0.5 * Math.cos((Math.PI * k) / a);
  for (let k = 0; k < b; k += 1) y[y.length - 1 - k] *= 0.5 - 0.5 * Math.cos((Math.PI * k) / b);
  return y;
}
// 말소리가 실제로 나는 토막만의 크기.
export function loudness(x, sr) {
  const n = Math.round(0.02 * sr), v = [];
  for (let i = 0; i + n <= x.length; i += n) v.push(rms(x, i, i + n));
  if (!v.length) return rms(x);
  const top = percentile(v, 0.95), live = v.filter((e) => e > top * 0.18);
  return Math.sqrt(live.reduce((s, e) => s + e * e, 0) / Math.max(1, live.length));
}
export function level(x, sr, target = -23) {
  const g = undb(target) / Math.max(1e-6, loudness(x, sr));
  return scale(x, g);
}
export function scale(x, g) { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i += 1) y[i] = x[i] * g; return y; }
export function pad(x, sr, a = 0, b = 0) { const p = Math.round(a * sr), y = new Float32Array(p + x.length + Math.round(b * sr)); y.set(x, p); return y; }
export function concat(list) { let n = 0; for (const x of list) n += x.length; const y = new Float32Array(n); n = 0; for (const x of list) { y.set(x, n); n += x.length; } return y; }

// ── 한결같은 뽑기(시험이 늘 같게) ───────────────────────
export function random(seed = 1) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ── 소리 파일로 싸기 ────────────────────────────────────
export function wavHead(samples, sr, channels) {
  const b = new ArrayBuffer(44), v = new DataView(b), bytes = samples * channels * 2;
  const s = (o, t) => { for (let i = 0; i < t.length; i += 1) v.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); v.setUint32(4, 36 + bytes, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, channels, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * channels * 2, true); v.setUint16(32, channels * 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, bytes, true);
  return b;
}
