// 밤물 위의 물결. 줄마다 물마루 하나에 달빛이 부서진다. 펴면 일렁이다가 잔잔해지고, 손끝이 지나가면 그 줄이 다시 일렁인다.
// 줄은 물이 흔들리는 셈(파동 방정식)으로 움직이고, 빛 가닥은 그 물 높이를 탄다. 달은 오른쪽 위에 있어 빛이 그 아래로 모인다.
import { clamp, mix } from '../room/math.mjs';

const N = 120; // 한 줄을 나눈 칸
const STEP = 1 / 120; // 셈하는 걸음(초)
const SPEED = 62; // 물결이 1초에 지나는 칸
const PULL = 9; // 잔잔한 자리로 되돌리는 힘
const DRAG = 1.5; // 잦아드는 빠르기
const REACH = 26; // 손끝이 닿는 높이(px)
const WAKE = 0.13; // 펼 때 줄마다 늦게 일렁이는 틈(초)
const MOON = 0.6; // 달빛이 모이는 자리(0~1)
const CELL = 256; // 돌 그림(assets/water/stones.webp) 한 칸의 크기. 위 두 줄은 돌의 빛깔, 아래 두 줄은 그 테두리다

/** 돌 여덟을 테두리대로 오린다. 그림을 못 받으면 돌 없이 물결만 있다 */
let cut = null;
const pebbles = () => (cut ||= (async () => {
  const pic = Object.assign(new Image(), { src: './assets/water/stones.webp' });
  await pic.decode();
  return Array.from({ length: 8 }, (_, k) => {
    const at = [(k % 4) * CELL, Math.floor(k / 4) * CELL];
    const c = Object.assign(document.createElement('canvas'), { width: CELL, height: CELL });
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(pic, at[0], at[1] + 2 * CELL, CELL, CELL, 0, 0, CELL, CELL);
    const edge = x.getImageData(0, 0, CELL, CELL).data;
    x.drawImage(pic, ...at, CELL, CELL, 0, 0, CELL, CELL);
    const face = x.getImageData(0, 0, CELL, CELL);
    for (let i = 0; i < edge.length; i += 4) face.data[i + 3] = edge[i];
    x.putImageData(face, 0, 0);
    return c;
  });
})().catch(() => { cut = null; return null; }));

/** rows는 { y: 0~1, near: 0~1, rested, stone }. near는 가까운 정도로, 가까운 물결일수록 굵고 크게 흔들린다. stone은 그날 놓인 조약돌의 생김새(0~7)이고 없으면 null이다 */
export function createWater(canvas, { still, buzz }) {
  const paper = canvas.getContext('2d');
  let rows = [];
  let [w, h, dpr] = [0, 0, 1];
  let raf = 0;
  let before = 0;
  let t = 0;
  let left = 0;
  let stones = null;

  /** 물마루 아래로 흩어진 빛 가닥. 달 아래에서 길고 밝고, 멀어질수록 짧고 옅다 */
  function scatter({ near }, i) {
    let seed = i * 97 + 13;
    const roll = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const deep = 9 + 25 * near;
    return Array.from({ length: Math.round(9 + 10 * near) }, (_, n) => {
      const off = (roll() + roll() - 1) * (0.2 + 0.24 * near); // 가운데에 몰린다
      const close = 1 - Math.abs(off) / 0.5;
      const down = n < 4 ? 0 : roll() ** 1.4;
      return {
        u: MOON + off, long: (0.05 + 0.2 * roll()) * (0.6 + 0.6 * near) * (1 - 0.45 * down) * close, drop: down * deep,
        thick: (1.5 + 2.6 * near) * (1 - 0.5 * down) * (0.5 + 0.5 * roll()), alpha: (0.95 - 0.62 * down) * close, pace: 0.5 + roll() * 0.9, phase: roll() * 6.28,
      };
    });
  }
  const make = (row, i) => ({ ...row, i, glints: scatter(row, i), y: new Float32Array(N + 1), v: new Float32Array(N + 1), at: row.y, wake: row.rested && !still() ? i * WAKE : -1 });

  function swell(row) {
    const size = 5 + 9 * row.near;
    for (let n = 0; n <= N; n += 1) {
      const u = n / N;
      row.v[n] += size * 11 * Math.sin(u * (15 - 5 * row.near) + row.i * 2.3) * Math.exp(-(((u - 0.3 - 0.07 * (row.i % 4)) / 0.3) ** 2));
    }
  }

  function step(dt) {
    t += dt;
    for (const row of rows) {
      if (row.wake >= 0 && t > row.wake) { row.wake = -1; swell(row); }
      const { y, v } = row;
      for (let n = 0; n <= N; n += 1) {
        const bend = (y[Math.max(0, n - 1)] + y[Math.min(N, n + 1)] - 2 * y[n]);
        v[n] += (bend * SPEED * SPEED - y[n] * PULL - v[n] * DRAG) * dt;
      }
      for (let n = 0; n <= N; n += 1) y[n] += v[n] * dt;
      for (let n = 1; n < N; n += 1) v[n] += (v[n - 1] + v[n + 1] - 2 * v[n]) * 0.06; // 잔 떨림은 물이 먼저 삼킨다
    }
  }

  /** 그 줄의 물 높이. u는 왼쪽 끝 0에서 오른쪽 끝 1 */
  function level(row, u, air) {
    const x = clamp(u) * N;
    const n = Math.min(N - 1, Math.floor(x));
    const sway = (Math.sin(u * 9 + air * 0.5 + row.i * 1.9) + 0.6 * Math.sin(u * 21 - air * 0.36 + row.i)) * (0.5 + 1.1 * row.near);
    return mix(row.y[n], row.y[n + 1], x - n) + sway;
  }

  /** 빛 한 가닥. 가운데가 두껍고 양 끝이 뾰족하게 스민다 */
  function strand(row, air, { u, long, drop, thick, alpha }) {
    const parts = Math.max(6, Math.round(long * w / 9));
    const base = row.at * h + drop;
    const give = 1 - drop / 90; // 물마루에서 먼 빛은 덜 흔들린다
    const up = [];
    const down = [];
    for (let n = 0; n <= parts; n += 1) {
      const k = n / parts;
      const at = u + (k - 0.5) * long;
      const y = base + level(row, at, air) * give;
      const half = thick * Math.sin(Math.PI * k) ** 0.8 * 0.5;
      up.push([at * w, y - half]);
      down.push([at * w, y + half]);
    }
    paper.globalAlpha = alpha;
    paper.beginPath();
    for (const [x, y] of up) paper.lineTo(x, y);
    for (const [x, y] of down.reverse()) paper.lineTo(x, y);
    paper.fill();
  }

  /** 그날의 조약돌. 물마루 바로 아래에 잠겨 있고, 그 위로 달빛이 지나간다 */
  function lay({ near, stone, at, ...row }, air) {
    const u = 0.31 + 0.035 * Math.sin(stone * 2.4);
    const size = 34 + 26 * near; // 칸의 너비. 돌은 그 가운데 열에 여덟쯤을 채운다
    paper.globalAlpha = 0.62 + 0.3 * near;
    paper.drawImage(stones[stone], u * w - size / 2, at * h + 5 + 5 * near + level({ near, ...row }, u, air) * 0.35 - size * 0.24, size, size);
  }

  function paint() {
    paper.setTransform(dpr, 0, 0, dpr, 0, 0);
    paper.clearRect(0, 0, w, h);
    paper.fillStyle = '#fff';
    const air = still() ? 0 : t;
    for (const row of rows) {
      if (!row.rested) continue;
      const { near } = row;
      if (stones && row.stone !== null) lay(row, air);
      strand(row, air, { u: 0.5, long: 1.04, drop: 0, thick: 0.9 + 0.7 * near, alpha: 0.34 + 0.2 * near }); // 물마루
      for (const g of row.glints) {
        const lit = 0.5 + 0.5 * Math.sin(air * g.pace + g.phase);
        strand(row, air, { u: g.u + 0.006 * Math.sin(air * 0.4 + g.phase), long: g.long * (0.72 + 0.28 * lit), drop: g.drop, thick: g.thick * (0.55 + 0.45 * lit), alpha: g.alpha * (0.35 + 0.65 * lit) });
      }
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    left = Math.min(0.1, left + Math.min(0.1, (now - before) / 1000));
    before = now;
    for (; left >= STEP; left -= STEP) step(STEP);
    paint();
  }

  /** 손끝이 (x0,y0)에서 (x1,y1)로 갔다. 스친 줄은 손이 가는 쪽으로 밀린다 */
  function touch(x0, y0, x1, y1) {
    if (still()) return;
    for (const row of rows) {
      if (!row.rested) continue;
      const base = row.at * h;
      const near = Math.max(0, 1 - Math.min(Math.abs(y1 - base), Math.abs(y0 - base), (y0 - base) * (y1 - base) < 0 ? 0 : Infinity) / REACH);
      if (!near) { row.held = false; continue; }
      if (!row.held) { row.held = true; buzz(6); }
      const push = clamp((y1 - y0) * 9 + Math.abs(x1 - x0) * 5, -150, 150) * near;
      const c = (x1 / w) * N;
      for (let n = Math.max(0, Math.floor(c - 14)); n <= Math.min(N, c + 14); n += 1) row.v[n] += push * Math.exp(-(((n - c) / 5) ** 2));
    }
  }

  return {
    touch,
    /** 톡 건드렸다. 돌 하나 떨어진 듯 퍼진다 */
    tap(x, y) { touch(x, y - 12, x, y); },
    lift() { for (const row of rows) row.held = false; },
    lay(list) {
      t = 0;
      rows = list.map(make);
      if (list.some((row) => row.stone !== null)) pebbles().then((made) => { stones = made; if (still()) paint(); });
      if (still()) paint(); // 멈춰 있는 물결은 다시 그려 줄 장이 없다
    },
    fit() {
      [w, h] = [canvas.clientWidth, canvas.clientHeight];
      dpr = Math.min(3, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      paint();
    },
    play() { cancelAnimationFrame(raf); before = performance.now(); if (still()) paint(); else raf = requestAnimationFrame(frame); },
    rest() { cancelAnimationFrame(raf); raf = 0; },
  };
}
