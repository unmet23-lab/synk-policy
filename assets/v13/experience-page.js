// /entertainment/experience/: 여덟 사람이 저마다 몸짓을 하고, 그 뒤로 세계가 열린다.
// 사람은 관절 열세 곳의 자리(100이 1미터, 위가 +)로 적고, 옆에서 도는 영상의 시각에 맞춰 그 영상 속 몸짓을 그대로 한다.
// 쪽을 굽는 sections/bake.mjs도 이 파일의 draw와 still을 불러 처음 자세를 새긴다
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, u) => a + (b - a) * u;
const ease = (v) => { const u = clamp(v, 0, 1); return u * u * (3 - 2 * u); };
const along = (keys, step, t) => { const n = keys.length, p = ((t / step) % n + n) % n, i = Math.floor(p); return mix(keys[i], keys[(i + 1) % n], p - i); };

/* ── 몸 ── */
// 앞에서 본 몸. 팔다리는 아래가 0, 옆이 .5, 위가 1. 값은 놀이가 쓰는 뼈대와 같다
const front = ({ lean = 0, squat = 0, la = .07, ra = la, lf = la, rf = ra === la ? lf : ra, lt = .06, rt = lt, ls = lt * .7, rs = rt * .7, nod = lean * .3, hop = 0 }) => {
  const P = Math.PI, leg = (a, b) => .965 - squat * .038 - .426 * Math.cos(a * P) - .45 * Math.cos(b * P);
  const hip = .965 - squat * .283 + hop - clamp(Math.min(leg(lt, ls), leg(rt, rs)) - .073, -.02, .26);
  const hx = lean * .109, cx = hx + lean * .29, cy = hip + .57 - .047 * lean * lean, out = [cx + nod * .17, cy + .25];
  const side = [[-1, la, lf, lt, ls], [1, ra, rf, rt, rs]].map(([s, a, f, t, k]) => {
    const sx = cx + s * .165, sy = cy - .1 - lean * s * .068, ex = sx + s * .32 * Math.sin(a * P), ey = sy - .32 * Math.cos(a * P);
    const px = hx + s * .075, nx = px + s * .397 * Math.sin(t * P), ny = hip - .426 * Math.cos(t * P) + squat * .105;
    return [[sx, sy], [ex, ey], [ex + s * .3 * Math.sin(f * P), ey - .3 * Math.cos(f * P)], [px, hip], [nx, ny], [nx + s * .39 * Math.sin(k * P), Math.max(.073 + hop, ny - .45 * Math.cos(k * P) + squat * .14)]];
  });
  for (let i = 0; i < 6; i++) out.push(...side[0][i], ...side[1][i]);
  return out.map((v) => v * 100);
};
const roll = (J, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), out = []; for (let i = 0; i < J.length; i += 2) out.push(J[i] * c + J[i + 1] * s, J[i + 1] * c - J[i] * s); return out; };
// 보드를 신은 몸은 보드의 가장 낮은 곳이 바닥선에 닿게 든다. hop은 튀어 오른 높이
const ride = (J, hop = 0) => { const a = Math.atan2(J[25] - J[23], J[24] - J[22]), s = Math.abs(Math.sin(a)), up = Math.max(38 * s + 7 * Math.cos(a), 54 * s) + 10.3 - (J[23] + J[25]) / 2 + hop; return J.map((v, i) => (i % 2 ? v + up : v)); };
// 옆에서 본 걸음
const walk = (f) => {
  const s = Math.sin(f), c = Math.cos(f), P = Math.PI, hip = 90 + 2.4 * Math.abs(c), sh = hip + 50, out = [3, hip + 81];
  const at = (x, y, len, a) => [x + len * Math.sin(a * P), y - len * Math.cos(a * P)];
  const arm = [-1, 1].map((k) => { const a = .15 * s * k, S = [1.5 - k * 2, sh], E = at(...S, 30, a), W = at(...E, 28, a + .17); return [S, E, W]; });
  const leg = [1, -1].map((k) => { const a = .135 * s * k + .01, H = [k * 1.5, hip], K = at(...H, 42, a + .03), F = at(...K, 43, a - .03 - .2 * Math.max(0, c * k)); return [H, K, F]; });
  const low = Math.min(leg[0][2][1], leg[1][2][1]) - 7.3;
  for (const set of [arm, leg]) for (let i = 0; i < 3; i++) out.push(...set[0][i], ...set[1][i]);
  return out.map((v, i) => (i % 2 ? v - low : v));
};
// 쪼그려 앉아 옆에 자는 고양이를 쓰다듬는다
const pet = (t) => {
  const s = Math.sin(t * 2.1), x = -43;
  return [22 + s * 1.2, 108, 6, 82, 12, 82, 10, 58, 34 + s * 3, 64 + s, 28, 42, 57 + s * 8, 41 - s * s * 2.2, -16, 36, -11, 36, 21, 42, 29, 39, -8, 8, 8, 8].map((v, i) => (i % 2 ? v : v + x));
};

/* ── 세계마다의 몸짓. t는 영상의 시각(초), tall은 세로 영상 ── */
// 영상은 놀이의 몇 대목을 이어 붙인 것이다. [가로, 세로]마다 [영상의 시각, 그때 놀이의 시각]을 적는다. 항구에서 괴물인 대목은 놀이의 시각에 100을 더했다
const CUT = {
  stage: Array(2).fill([[0, 40.67], [1.23, 42.53], [5.57, 37.33]]),
  climb: [[[0, 18.63], [.57, 2], [2.77, 7.2], [6.2, 15.4]], [[0, 18.5], [.63, 2], [2.83, 7.2], [6.27, 15.4]]],
  harbor: [[[0, 8], [2.77, 105.9], [4.37, 5.13]], [[0, 8.03], [1.23, 105.9], [2.83, 3.63]]],
};
const when = (id, t, tall) => CUT[id][+tall].reduce((g, [a, b], i) => (!i || t > a - 1e-6 ? b + t - a : g), 0); // 나머지 셈의 끝자리 오차로 앞 장면에 머물지 않게 한다
// 눈길: 영상 속 보드가 기운 만큼을 0.2초마다 적은 값. 점프대에서 뛰어올라 내릴 때까지는 1.73초다
const LEAN = [
  [0, 0, .22, .7, .59, .12, .01, 0, 0, -.28, 0, 0, 0, 0, 0, 0, -.39, -.54, -.2, -.03, 0, 0, 0, .4, .71, .87, .94, .97, .82, .33, .11, .02, 0, 0, 0, 0],
  [0, 0, .39, .71, .42, .07, .01, 0, 0, -.39, 0, 0, 0, 0, 0, 0, -.48, -.51, -.11, -.01, 0, 0, .11, .52, .77, .9, .96, .98, .63, .23, .07, .01, 0, 0, 0, 0],
];
// 협동: 팔을 들어 던지고 내리기, 몽글이 있는 자리. 팔 위의 자리는 어깨가 0, 팔꿈치가 1, 손이 2
const toss = (g, at) => ease((g - at) / .4) * ease((at + .95 - g) / .4);
const palm = (J, s, u) => { const k = u < 1 ? 0 : 1, i = (1 + s + k * 2) * 2; return [mix(J[i], J[i + 4], u - k), mix(J[i + 1], J[i + 5], u - k) + 6]; };
const fly = (A, B, up, u) => { const v = clamp(u, 0, 1); return [mix(A[0], B[0], ease(v)), mix(A[1], B[1], v) + up * 4 * v * (1 - v)]; };
const rise = (r) => front({ la: .2, ra: mix(.2, .74, r), lean: r * .1, lt: .09 }), TOP = palm(rise(toss(7.8, 7.48)), 1, 1.9); // 두 번째로 던질 때 손을 떠나는 자리
const mongle = (J, g) => {
  if (g > 15) return [J[0], J[1] + 14 + (g < 15.7 ? 32 * (1 - ((g - 15) / .7) ** 2) : g > 16.6 ? 11 * Math.abs(Math.sin((g - 16.6) / .53 * Math.PI)) : 0)];
  if (g < 2.5) return fly(palm(J, 0, .2), palm(J, 1, .2), 54, (g - 1.95) / .55);
  if (g < 3.28) return palm(J, 1, mix(.2, 1.9, ease((g - 2.5) / .62)));
  if (g < 5) return fly(palm(J, 1, 1.9), [98, 190], 22, (g - 3.28) / .8);
  if (g < 7.8) return palm(J, 1, 1.9); // 들어 올리는 손에 얹혀 오르다가
  if (g < 9.28) return fly(TOP, palm(J, 0, 1.6), 60, (g - 7.8) / 1.48); // 머리 위로 건너간다
  return g < 10.08 ? palm(J, 0, mix(1.6, 1.9, ease((g - 9.83) / .2))) : fly(palm(J, 0, 1.9), [-98, 190], 22, (g - 10.08) / .8);
};
const act = {
  seoul: (t) => walk(t * TAU * .75),
  calm: pet,
  snow: (t, tall) => {
    const k = along(LEAN[+tall], .2, t), u = (t - [4.37, 4.3][+tall]) / 1.73, up = Math.max(0, 4 * u * (1 - u)), low = ease((u + .3) / .16) * ease((.04 - u) / .06) + ease((u - .97) / .04) * ease((1.16 - u) / .14);
    const a = .34 + .12 * up, f = .42 + .14 * up;
    return ride(roll(front({ lean: k * .5, squat: .5 + .45 * low, la: a + .1 * k, ra: a - .1 * k, lf: f + .1 * k, rf: f - .1 * k, lt: .2, ls: .1 }), k * 15), 26 * up);
  },
  // 고래가 다가와 눈을 맞출 때까지 두 팔을 벌리고 있다가, 물고기가 모이는 동안 내리고 기다린다
  ocean: (t) => { const k = ease((5 - t) / .8) + ease((t - 6.6) / 1), b = .012 * Math.sin(t * 1.8); return front({ la: mix(.08, .53 + b, k), lf: mix(.09, .56 + b, k), squat: .04 }); },
  // 비토를 따라 두 팔을 들고 박자마다 뛰다가, 팔을 옆으로 펴고 몸을 크게 흔든다
  stage: (t, tall) => {
    const b = (when('stage', t, tall) - 42.05) * 2, h = (.5 + .5 * Math.cos(b * TAU)) ** 2.2, k = .62 * Math.sin(b * Math.PI / 2);
    return b < 0 ? front({ squat: .08 + .62 * h, la: .92 - .06 * h, lf: 1.05 - .05 * h, lt: .14 + .06 * h, ls: .1, hop: .1 * (1 - h) })
      : front({ lean: k, squat: .2, la: .54, ra: .54, lf: .68 + .2 * k, rf: .68 - .2 * k, lt: .2 + Math.max(0, .31 * k), rt: .2 + Math.max(0, -.31 * k), ls: .16 });
  },
  // 거인은 고개를 숙여 다리가 되고, 한 팔을 들어 몽글을 던지고, 끝에는 두 팔을 함께 든다. 몸 뒤에 몽글의 자리를 붙여 보낸다
  climb: (t, tall) => {
    const g = when('climb', t, tall), both = ease((g - 15.72) / .4), l = Math.max(both, toss(g, 9.98)), r = Math.max(both, toss(g, 3.18), toss(g, 7.48));
    const J = front({ la: mix(.2, .74, l), ra: mix(.2, .74, r), lean: (r - l) * .1, lt: .09, squat: .55 * ease((2.55 - g) / .2) });
    return [...J, ...mongle(J, g)];
  },
  harbor: (t, tall) => {
    const g = when('harbor', t, tall), a = g - 100, on = (at, d = .3) => ease((g - at) / d);
    if (a > 0) { // 괴물: 노리는 쪽으로 기울며 두 팔을 들었다가 내려친다
      const up = on(106.1, .45) * ease((6.76 - a) / .12), down = on(106.64, .1) * ease((7.4 - a) / .5);
      return front({ lean: .8 * Math.sin(a * 1.7), squat: .1 + .75 * down, la: mix(mix(.3, .9, up), .16, down), lf: mix(mix(.52, 1.02, up), -.02, down), lt: .13 + .1 * down, ls: .08 });
    }
    // 뗏목: 친구가 있는 쪽으로 몸을 기울이고, 파도가 오면 뛰어넘는다
    const u = (g - 7.48) / .76, up = Math.max(0, 4 * u * (1 - u)), low = on(7.2, .22) * ease((7.54 - g) / .08) + on(8.2, .06) * ease((8.55 - g) / .28);
    const sway = Math.sin(g * 2.6) * .09; // 물결에 출렁인다
    return front({ lean: -.55 * on(6.5) + 1.05 * on(7.86) - .8 * on(10.5) + sway, squat: .2 + .05 * Math.sin(g * 3.4) + .5 * low, la: .3 + .25 * up + sway * .4, ra: .3 + .25 * up - sway * .4, lf: .42 + .3 * up + sway * .4, rf: .42 + .3 * up - sway * .4, lt: .16, ls: .09, hop: .2 * up });
  },
  river: (t) => { const T = t + 6.05, s = Math.max(0, Math.sin(T * 2.86)); return ride(front({ lean: .2 * Math.sin(T * 1.17), squat: 1.05 * (1 - s), la: .26 + .34 * s, lf: .5 + .2 * s, lt: .24 - .13 * s, ls: .08 }), 10 * s); },
};
const LONG = { seoul: [8, 8], calm: [7.5, 6.833], snow: [7.2, 7.2], ocean: [12.4, 12.4], stage: [8.9, 8.9], climb: [9.433, 9.367], harbor: [7.233, 7.233], river: [7.133, 7.133] };
export const pose = (id, time, tall = false) => {
  const D = LONG[id][+tall], t = (time % D + D) % D, J = act[id](t, tall), over = (t - D + .5) / .5; // 영상이 처음으로 이어지는 동안 몸짓도 처음 자세로 이어진다
  return over > 0 && id !== 'seoul' && id !== 'calm' ? J.map((v, i) => mix(v, act[id](t - D, tall)[i], ease(over))) : J;
};
// 줄에 서서 기다릴 때의 자세
const WAIT = { seoul: () => walk(1.45), calm: () => pet(.3), snow: () => ride(roll(front({ lean: -.3, squat: .5, la: .17, ra: .3, lf: .24, rf: .4, lt: .17, ls: .07 }), -10)), ocean: () => front({ la: .22, lf: .28 }), stage: () => front({ lean: .3, squat: .16, la: .14, ra: .9, lf: .3, rf: 1, lt: .2, rt: .15, ls: .14 }), climb: () => { const J = front({ la: .2, ra: .74, lt: .09 }); return [...J, ...palm(J, 1, 1.9)]; }, harbor: () => front({ squat: .1, la: .9, lf: 1.02, lt: .13, ls: .08 }), river: () => ride(front({ squat: 1.05, la: .17, lf: .6, lt: .21, ls: .08 })) };
// 세계마다의 칸에서는 뒤에 걸린 표지처럼 기다린다. 거인은 두 팔을 들고 몽글이 머리 위에 앉아 있고, 춤추는 사람은 비토를 따라 두 팔을 든다
const CARD = { climb: () => { const J = front({ la: .74, lt: .09 }); return [...J, J[0], J[1] + 14]; }, stage: () => act.stage(0, false) };
export const still = (id, card = false) => (card && CARD[id] || WAIT[id])();

/* ── 그리기 ── */
const n1 = (v) => Math.round(v * 10) / 10, line = (J, list) => list.map((i, k) => `${k ? 'L' : 'M'}${n1(J[i * 2])} ${n1(-J[i * 2 + 1])}`).join('');
// 관절 차례: 머리, 어깨 둘, 팔꿈치 둘, 손 둘, 골반 둘, 무릎 둘, 발 둘
export const draw = (J) => ({ body: `${line(J, [1, 2, 8, 7])}Z`, legs: line(J, [7, 9, 11]) + line(J, [8, 10, 12]), arms: line(J, [1, 3, 5]) + line(J, [2, 4, 6]), head: [n1(J[0]), n1(-J[1])] });
const BOARD = 'M-54 0Q-48 7-38 7H38Q48 7 54 0';
const CAT = 'M51-3C61-3 62-14 58-21L59-34 49-27Q45-29 41-27L32-34 33-22C25-32 3-30-3-15-7-5-4-3 3-3Z';
// 거인의 팔을 건너는 몽글. 발밑 가운데가 0이고, 까만 구슬 눈 두 개는 뒤가 비쳐 보이게 뚫는다
const MONGLE = 'M-11 0V-14.5A11 12 0 0 1 11-14.5V0q-3.67 4-7.33 0q-3.67 4-7.34 0q-3.67 4-7.33 0ZM-5.7-14.5a1.8 1.9 0 1 0 3.6 0a1.8 1.9 0 1 0-3.6 0ZM2.1-14.5a1.8 1.9 0 1 0 3.6 0a1.8 1.9 0 1 0-3.6 0Z';
// 몸에 딸린 것: 보드, 자는 고양이, 몽글
export const extra = (id, J) => {
  if (id === 'snow' || id === 'river') { const x = (J[22] + J[24]) / 2, y = (J[23] + J[25]) / 2 - 7.3, a = Math.atan2(J[25] - J[23], J[24] - J[22]) * -180 / Math.PI; return { board: `translate(${n1(x)} ${n1(-y)}) rotate(${n1(a)})` }; }
  if (id === 'climb') return { small: `translate(${n1(J[26])} ${n1(-J[27])})` };
  return {};
};
// card는 세계마다의 칸에 혼자 선 사람. 협동은 몽글이 머리 위로 날 자리까지 담느라 조금 물러나 그린다
export const markup = (id, card = false) => {
  const J = still(id, card), d = draw(J), x = extra(id, J), man = (m, sw = '') => `<path class="b" d="${m.body}"/><path class="l" d="${m.legs}"/><path class="a" d="${m.arms}"/><circle r="14.5" cx="${m.head[0]}" cy="${m.head[1]}"/>${sw}`;
  const more = id === 'snow' || id === 'river' ? `<path class="o" d="${BOARD}" transform="${x.board}"/>` : id === 'calm' ? `<path class="f" d="${CAT}"/>` : id === 'climb' ? `<g class="s" transform="${x.small}"><path class="p" d="${MONGLE}"/></g>` : '';
  return `<svg class="man" data-act="${id}" viewBox="${card && id === 'climb' ? '-132 -246 264 256' : '-110 -205 220 213'}" aria-hidden="true" focusable="false">${man(d)}${more}</svg>`;
};

/* ── 손끝으로 하는 두 세계: 모서리 칸에서 손이 동네를 골라 길을 잇고, 자는 고양이를 쓰다듬는다 ── */
const PIN = [[-76, -112], [-14, -178], [52, -116]], ROAD = ['M-76-112Q-66-176-14-178', 'M-14-178Q46-172 52-116'];
const HAND = 'M0 9V74M18 50V80M36 54V82M53 61V86', PALM = 'M-4 74H57V98Q56 114 46 120V146H14V122Q2 112-4 98Z', THUMB = 'M0 104L-21 84';
// t초의 손끝 자리와 누름, 그어진 길 둘
const finger = (id, t) => {
  if (id === 'calm') { const x = 12 + Math.sin(t * 2.1) * 26; return { x, y: -106 + Math.max(0, x - 26) * .34, press: 1 }; }
  const T = ((t % 7) + 7) % 7, go = (a, b) => ease((T - a) / (b - a)), a = go(.7, 1.7), b = go(2.2, 3.2), home = go(5.9, 6.8), out = go(5.7, 6.1);
  const on = (k, u) => { const [p, q] = [PIN[k], PIN[k + 1]], c = [[-66, -176], [46, -172]][k], v = 1 - u; return [0, 1].map((i) => v * v * p[i] + 2 * u * v * c[i] + u * u * q[i]); };
  let [x, y] = b > 0 ? on(1, b) : on(0, a);
  if (home > 0) { x = mix(PIN[2][0], PIN[0][0], home); y = mix(PIN[2][1], PIN[0][1], home) + Math.sin(home * Math.PI) * 14; }
  return { x, y, press: 1 - .55 * Math.sin(home * Math.PI), road: [a * (1 - out), b * (1 - out)] };
};
const REST = { seoul: 4.6, calm: .5 };
const grip = (f) => `translate(${n1(f.x)} ${n1(f.y - (1 - f.press) * 16)}) rotate(-24) scale(.74)`;
export const touch = (id) => {
  const f = finger(id, REST[id]), hand = `<path class="b" d="${PALM}"/><path class="l" d="${HAND}"/><path class="l" d="${THUMB}"/>`;
  const under = id === 'calm' ? `<path class="f" d="${CAT}" transform="translate(68 -20) scale(-2.6 2.6)"/>` : ROAD.map((d, k) => `<path class="r" d="${d}" pathLength="1" stroke-dasharray="${n1(f.road[k])} 2"/>`).join('') + PIN.map(([x, y]) => `<circle r="10" cx="${x}" cy="${y}"/>`).join('');
  return `<svg class="man touch" data-touch="${id}" viewBox="-110 -205 220 213" aria-hidden="true" focusable="false">${under}<g class="h" transform="${grip(f)}"><g class="cut">${hand}</g>${hand}<path class="gap" d="M9 62V84M27 64V86M45 70V88"/></g></svg>`;
};

/* ── 쪽 ── */
// 사람 둘이 손을 맞잡고 함께 든다. up은 0이 내린 손, 1이 든 손
const TWO = (k, up) => { const a = mix(.24, .8, up), o = .165 + .62 * Math.sin(a * Math.PI), out = mix(.09, .5, up * up), s = k ? 1 : -1; const J = front({ la: k ? a : out, lf: k ? a : out + .06, ra: k ? out : a, rf: k ? out + .06 : a, nod: -s * .3, lt: .07 }); return J.map((v, i) => (i % 2 ? v : v + s * o * 100)); };
export const pair = (up = .35) => `<svg class="man" data-two viewBox="-200 -205 400 213" aria-hidden="true" focusable="false">${[0, 1].map((k) => { const d = draw(TWO(k, up)); return `<g><path class="b" d="${d.body}"/><path class="l" d="${d.legs}"/><path class="a" d="${d.arms}"/><circle r="14.5" cx="${d.head[0]}" cy="${d.head[1]}"/></g>`; }).join('')}</svg>`;

const start = () => {
  const root = document.documentElement, all = (s, r = document) => [...r.querySelectorAll(s)];
  const touch = matchMedia('(hover:none)'), stopped = () => root.classList.contains('stopped');

  // 자판으로 단추를 고르면 그 칸이 다음 칸에 덮이지 않는 자리에 서게 데려온다
  all('.full').forEach((s) => s.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) requestAnimationFrame(() => s.previousElementSibling.scrollIntoView({ block: 'start', behavior: 'instant' })); }));

  // 사람: 깨어 있는 동안에만 한 장씩 그린다. 자세가 바뀔 때는 늘 지금 자세에서 이어진다
  const awake = new Set();
  let raf = 0, last = 0;
  const frame = (now) => {
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    for (const m of awake) if (!m.step(dt)) awake.delete(m);
    raf = awake.size ? requestAnimationFrame(frame) : 0;
  };
  const wake = (m) => { awake.add(m); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const limbs = (g) => { const [b, l, a, c] = [':scope>.b', ':scope>.l', ':scope>.a', ':scope>circle'].map((s) => g.querySelector(s)); return (J) => { const d = draw(J); b.setAttribute('d', d.body); l.setAttribute('d', d.legs); a.setAttribute('d', d.arms); c.setAttribute('cx', d.head[0]); c.setAttribute('cy', d.head[1]); }; };
  const near = (J, to, k) => { let far = 0; for (let i = 0; i < J.length; i++) { const d = to[i] - J[i]; J[i] += d * k; far = Math.max(far, Math.abs(d)); } return far; };
  const person = (svg, film, card) => {
    const id = svg.dataset.act, put = limbs(svg), board = svg.querySelector('.o'), small = svg.querySelector('.s');
    const rest = [still(id, card), still(id, true)], me = { live: false, clock: 0, J: [...rest[0]], step(dt) { // 멈춰 두면 줄에서는 기다리고, 창 안에서는 표지처럼 선다
      const on = me.live && !stopped(); let t = 0, tall = false;
      if (on) {
        me.clock += dt;
        const rolling = film && film.readyState > 1 && !film.paused;
        t = rolling ? film.currentTime : me.clock; tall = rolling && /-m-/.test(film.currentSrc);
        if (rolling) me.clock = t;
      }
      const far = near(me.J, on ? pose(id, t, tall) : rest[+me.live], 1 - Math.exp(-dt * (on ? 20 : 11)));
      put(me.J);
      const x = extra(id, me.J);
      if (board) board.setAttribute('transform', x.board);
      if (small) small.setAttribute('transform', x.small);
      return on || far > .15;
    }, set(live) { if (me.live !== live) { me.live = live; if (live) me.clock = 0; } wake(me); } };
    return me;
  };
  const toucher = (svg) => {
    const id = svg.dataset.touch, hand = svg.querySelector('.h'), roads = all('.r', svg);
    const me = { live: false, clock: REST[id], step(dt) {
      const on = me.live && !stopped(), end = REST[id];
      if (on) me.clock += dt; else me.clock = end;
      const f = finger(id, me.clock);
      hand.setAttribute('transform', grip(f));
      roads.forEach((r, k) => r.setAttribute('stroke-dasharray', `${f.road[k].toFixed(3)} 2`));
      return on;
    }, set(live) { if (me.live !== live) { me.live = live; if (live) me.clock = id === 'seoul' ? 6.5 : 0; } wake(me); } };
    return me;
  };
  const crew = [];
  new MutationObserver(() => crew.forEach((m) => m.live && wake(m))).observe(root, { attributes: true, attributeFilter: ['class'] });

  /* 첫 화면 */
  const stand = document.querySelector('.stand');
  if (stand) {
    const ones = all('.one', stand), views = all('.view', stand), films = views.map((v) => v.querySelector('video'));
    const men = ones.map((o, i) => person(o.querySelector('.man'), films[i])); crew.push(...men);
    let at = ones.findIndex((o) => o.classList.contains('on')), timer = 0, early = 0, soon = 0, hold = false, seen = false;
    const ready = (i) => {
      const v = films[i], img = views[i].querySelector('img'), url = v.dataset.src;
      img.loading = 'eager';
      if (stopped() || v.dataset.now === url) return;
      v.dataset.now = url; v.muted = true; v.preload = 'auto'; v.src = url;
    };
    const show = (i) => {
      if (i === at) return;
      const old = at; at = i;
      ones[old].classList.remove('on'); ones[old].removeAttribute('aria-current'); men[old].set(false);
      views.forEach((v) => v.classList.remove('off'));
      views[old].classList.replace('on', 'off'); setTimeout(() => { if (at !== old) views[old].classList.remove('off'); }, 800);
      if (films[i].readyState) films[i].currentTime = 0;
      ones[i].classList.add('on'); ones[i].setAttribute('aria-current', 'true'); views[i].classList.add('on'); men[i].set(true);
    };
    // 다음 영상은 열리기 조금 전에 받는다. 스쳐 지나가는 손님에게는 보이는 것만 받게 한다
    const live = () => seen && !hold && !stopped() && !document.hidden;
    const next = (wait = 6200) => { clearTimeout(timer); clearTimeout(early); timer = setTimeout(() => { if (live()) show((at + 1) % ones.length); next(); }, wait); early = setTimeout(() => { if (live()) ready((at + 1) % ones.length); }, wait - 3000); };
    const pick = (i) => { show(i); next(9000); };
    let moved = false, x0 = null, y0 = 0, line = false;
    const strip = matchMedia('(max-width:560px),(max-width:1100px) and (orientation:portrait)'); // 사람들이 창 아래에 따로 한 줄로 서는 화면
    ones.forEach((o, i) => {
      o.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse') return; hold = true; clearTimeout(soon); ready(i); soon = setTimeout(() => pick(i), 90); });
      o.addEventListener('pointerleave', () => { hold = false; clearTimeout(soon); });
      o.addEventListener('focus', () => { if (o.matches(':focus-visible')) { hold = true; pick(i); } });
      o.addEventListener('blur', () => { hold = false; });
      o.addEventListener('click', (e) => { if (moved || ((touch.matches || e.pointerType === 'touch') && at !== i)) { e.preventDefault(); if (!moved) pick(i); } });
    });
    stand.addEventListener('dragstart', (e) => e.preventDefault()); // 누른 채 옆 사람에게 옮겨도 링크가 딸려 오지 않고 그 창이 열린다
    views.forEach((v) => v.addEventListener('click', (e) => { if (moved) e.preventDefault(); }));
    stand.addEventListener('touchstart', (e) => {
      const o = e.target.closest('.one');
      line = !!o && !(o.classList.contains('on') && (!strip.matches || e.target.closest('.man'))); // 사람들의 줄에서 시작한 손짓인지. 열린 창과 그 안에 선 사람은 큰 장면이다
      moved = false; x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY;
    }, { passive: true });
    stand.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const x = e.changedTouches[0].clientX, dx = x - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
      if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      moved = true; setTimeout(() => { moved = false; }, 350);
      // 사람들의 줄을 끌면 손을 뗀 자리의 사람이, 큰 장면을 밀면 바로 옆 창이 열린다
      const under = line ? ones.findIndex((o) => { const b = o.getBoundingClientRect(); return x >= b.left && x < b.right; }) : -1;
      pick(under < 0 ? (at + (dx < 0 ? 1 : -1) + ones.length) % ones.length : under);
    }, { passive: true });
    new IntersectionObserver((es) => { const now = es.pop().isIntersecting; if (now === seen) return; seen = now; men[at].set(now); if (now) next(); }, { threshold: .3 }).observe(stand);
  }

  /* 세계 하나가 한 화면. 다 덮인 세계는 영상을 멈춘다 */
  const full = all('.full').map((el) => { const m = el.querySelector('.man'); return { el, on: false, man: m.dataset.touch ? toucher(m) : person(m, el.querySelector('video'), true) }; });
  crew.push(...full.map((f) => f.man));
  let queued = false;
  const look = () => {
    queued = false;
    const top = full.map((f) => f.el.getBoundingClientRect());
    full.forEach((f, i) => {
      const gone = !!top[i + 1] && top[i + 1].top <= top[i].top + 1 && top[i].top < innerHeight * .5, on = !gone && top[i].top < innerHeight * .8 && top[i].bottom > innerHeight * .2;
      f.el.classList.toggle('gone', gone);
      if (on !== f.on) { f.on = on; f.man.set(on); }
    });
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(look); } };
  addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); look();

  /* 만드는 까닭: 한 사람은 손끝을 따라 팔을 뻗고, 두 사람은 맞잡은 손을 함께 든다 */
  const sea = document.querySelector('.two .sea'), hands = document.querySelector('.two .hands');
  if (sea && hands) {
    const solo = (() => {
      const svg = sea.querySelector('.man'), put = limbs(svg), me = { J: front({ la: .16 }), to: null, hi: 0, step(dt) {
        me.hi = Math.max(0, me.hi - dt);
        let to = front({ la: me.hi > .6 ? .56 : .16, lf: me.hi > .6 ? .62 : .2 });
        if (me.to) {
          const [x, y] = me.to, reach = (s) => Math.max(.03, Math.atan2(s * x - .165, 1.42 - y) / Math.PI), l = reach(-1), r = reach(1), lean = clamp(x / 2.4, -1, 1) * .6;
          to = front({ lean, squat: clamp((.55 - y) * 1.3, 0, .9), la: mix(l, .12, x > .3 ? .5 : 0), lf: l, ra: mix(r, .12, x < -.3 ? .5 : 0), rf: r });
        }
        const far = near(me.J, to, 1 - Math.exp(-dt * 9)); put(me.J); return far > .15 || me.hi > 0;
      } };
      const track = (e) => { const b = svg.getBoundingClientRect(), u = b.height / 2.13; me.to = [(e.clientX - b.left - b.width / 2) / u, (b.bottom - .08 * u - e.clientY) / u]; wake(me); };
      sea.addEventListener('pointermove', track, { passive: true }); sea.addEventListener('pointerdown', track, { passive: true });
      for (const e of ['pointerleave', 'pointercancel']) sea.addEventListener(e, () => { me.to = null; wake(me); });
      return me;
    })();
    const both = (() => {
      const put = all('.man>g', hands).map(limbs), me = { up: .35, to: .35, hi: 0, step(dt) {
        me.hi = Math.max(0, me.hi - dt);
        const to = me.hi > 0 ? 1 : me.to, d = to - me.up;
        me.up += d * (1 - Math.exp(-dt * 7)); put.forEach((p, k) => p(TWO(k, me.up))); return Math.abs(d) > .002 || me.hi > 0;
      } };
      const track = (e) => { const b = hands.getBoundingClientRect(); me.hi = 0; me.to = clamp(1.15 - (e.clientY - b.top) / b.height * 1.2, 0, 1); wake(me); };
      hands.addEventListener('pointermove', track, { passive: true }); hands.addEventListener('pointerdown', track, { passive: true });
      for (const e of ['pointerleave', 'pointercancel']) hands.addEventListener(e, () => { me.to = .35; wake(me); });
      return me;
    })();
    // 처음 보일 때 한 번만 몸짓을 한다
    for (const [el, m] of [[sea, solo], [hands, both]]) new IntersectionObserver((es, io) => { if (es.pop().isIntersecting) { io.disconnect(); if (!stopped()) { m.hi = 1.7; wake(m); } } }, { threshold: .55 }).observe(el);
  }
};
if (typeof document !== 'undefined') start();
