// /entertainment/experience/: 한 줄로 선 사람들이 저마다 몸짓을 하고, 그 뒤로 세계가 열린다.
// 사람은 관절 열세 곳의 자리(100이 1미터, 위가 +)로 적고, 옆에서 도는 영상의 시각에 맞춰 그 영상 속 몸짓을 그대로 한다.
// 쪽을 굽는 sections/bake.mjs도 이 파일의 draw와 still을 불러 처음 자세를 새긴다
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, u) => a + (b - a) * u;
const ease = (v) => { const u = clamp(v, 0, 1); return u * u * (3 - 2 * u); };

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
// 쪼그려 앉아, 방만큼 커진 고양이를 쓰다듬는다
const pet = (t) => {
  const s = Math.sin(t * TAU / 3), x = -72;
  return [22 + s * 1.2, 108, 6, 82, 12, 82, 10, 58, 34 + s * 3, 64 + s, 28, 42, 57 + s * 8, 47 - s * s * 2.2, -16, 36, -11, 36, 21, 42, 29, 39, -8, 8, 8, 8].map((v, i) => (i % 2 ? v : v + x));
};

// 무릎을 안고 앉아 귀를 기울인다. hug는 0이 고개를 든 몸, 1이 무릎을 안은 몸, 2가 바짝 웅크린 몸이다. 적은 차례는 머리, 어깨, 팔꿈치, 손
const SIT = [[-27, 95, -33, 65, -6, 50, 22, 50], [-14, 91, -26, 64, 2, 52, 27, 40], [2, 82, -18, 59, 7, 46, 30, 33]];
const sit = (hug, dip = 0, turn = 0) => {
  const i = hug < 1 ? 0 : 1, [hx, hy, sx, sy, ex, ey, ax, ay] = SIT[i].map((v, k) => mix(v, SIT[i + 1][k], hug - i));
  return [hx + turn, hy - dip, sx - 3, sy, sx + 3, sy, ex - 2, ey + 1, ex + 2, ey - 1, ax - 2, ay + 2, ax + 2, ay - 2, -43, 12, -37, 12, 15, 64, 21, 62, 32, 8, 38, 8];
};

// 거인이 된 나. 몸을 낮춰 한 손을 바닥까지 뻗은 몸과, 그것을 뒤집어 다른 손을 뻗은 몸이다
const LOW = [34, 92, 6, 76, 36, 66, -16, 56, 52, 36, -31, 52, 62, 9, -8, 42, 7, 42, -34, 50, 34, 50, -24, 8, 26, 8];
const flip = (J) => J.map((_, i) => { const k = i < 2 ? i : (i - 2) % 4 < 2 ? i + 2 : i - 2; return i % 2 ? J[k] : -J[k]; });
// [때, 몸]을 차례로 지나간다
const along = (s, list) => { const i = Math.max(1, list.findIndex(([t]) => s <= t)), [a, A] = list[i - 1], [b, B, go = ease] = list[i], u = go((s - a) / (b - a)); return A.map((v, k) => mix(v, B[k], u)); };

/* ── 세계마다의 몸짓. s는 장면의 시각(초)이다 ── */
// 영상은 저마다 표지로 쓴 순간에서 시작해 한 바퀴를 돈다. [가로, 세로]의 시작 시각과 한 바퀴의 길이
const FROM = { seoul: [3.6, 3.6], calm: [5.2, 5.2], ocean: [4.2, 4.2], stage: [0, 0], climb: [3, 3], boss: [5.9, 5.9], snow: [3.45, 3.8], closet: [6.9, 6.9] };
export const LONG = { seoul: 9, calm: 9, ocean: 9, stage: 247 / 30, climb: 9, boss: 9, snow: 9, closet: 9 };
const slam = (v) => { const u = clamp(v, 0, 1), r = .3; return (u < r ? u * u / (2 * r) : u - r / 2) / (1 - r / 2); }; // 내려치는 손은 점점 빨라져 그대로 닿는다
const swell = (s, a, b, c, d) => ease((s - a) / (b - a)) * (1 - ease((s - c) / (d - c))); // a에서 b까지 차오르고 c에서 d까지 가라앉는다
// 몽글이 친구의 왼손에서 뛰어 머리 위 정자에 들렀다가 오른팔로 건너가는 길. 팔 위의 자리는 어깨가 0, 팔꿈치가 1, 손이 2
const palm = (J, s, u) => { const k = u < 1 ? 0 : 1, i = (1 + s + k * 2) * 2; return [mix(J[i], J[i + 4], u - k), mix(J[i + 1], J[i + 5], u - k) + 6]; };
const fly = (A, B, up, u) => { const v = clamp(u, 0, 1); return [mix(A[0], B[0], ease(v)), mix(A[1], B[1], v) + up * 4 * v * (1 - v)]; };
const mongle = (J, s) => {
  const top = [J[0], J[1] + 14];
  const at = s < 3.1 ? palm(J, 0, mix(1.9, 1.35, ease((s - 2.5) / .6))) : s < 3.6 ? fly(palm(J, 0, 1.35), palm(J, 0, .15), 24, (s - 3.1) / .5) : s < 4.4 ? palm(J, 0, .15) : s < 5 ? fly(palm(J, 0, .15), top, 10, (s - 4.4) / .6) : s < 5.5 ? top : s < 6.1 ? fly(top, palm(J, 1, .55), 14, (s - 5.5) / .6) : palm(J, 1, mix(.55, 1.8, ease((s - 6.3) / 1.9)));
  return [...at, swell(s, 2.3, 2.6, 8.3, 8.6)];
};
// 발치의 바다를 내려치고(hit), 떠 있는 작은 배를 손바닥에 올려(scoop) 눈앞까지 들어 본다(meet). 때는 exp-boss가 영상을 뜨며 적어 준 시각이다(exp-room/README.md)
const BOSS = { sea: 1.3, up: 2.45, hit: 2.9, rise: 4.15, scoop: 4.9, meet: 5.65, low: 7.55, home: 8.2 };
const STAND = front({ la: .07, lf: .1 }), RAISE = front({ la: .9, lf: .98, ra: .12, rf: .16, lean: .1 }), HOLD = front({ la: .1, lf: .2, ra: .25, rf: .86, lean: .08, nod: .2 });
const boat = (J, s, g, k) => [mix(64, J[12] + 5, g), mix(3.5 + Math.sin(s * 2.6) * (1 + 3 * swell(s, BOSS.hit, BOSS.hit + .3, BOSS.hit + .5, BOSS.hit + 2)), J[13] + 9, g), k];
const act = {
  // 두 손을 들어 올리면 도시가 솟고, 한 손으로 가리키는 대로 길이 이어진다
  seoul: (s) => {
    const up = swell(s, 1.3, 3, 3.9, 4.8), way = swell(s, 4.8, 5.4, 7.2, 7.9), u = ease((s - 5.2) / 1.9), low = swell(s, 7.8, 8.2, 8.7, 9), a = .08 + .3 * up + .12 * low;
    return front({ la: a, lf: a + .24 * up, ra: mix(a, mix(.24, .5, u), way), rf: mix(a + .24 * up, mix(.27, .55, u), way), lean: way * mix(-.18, .22, u), lt: .08 });
  },
  calm: pet,
  // 보드 위에서 웅크렸다 뛰어올라, 내려앉은 뒤 좌우로 기울이며 멀어진다. 기우는 박자는 영상과 같은 식이다(exp-room/scenes/snow.mjs의 carve)
  snow: (s) => {
    const u = (s - 2.75) / 1.05, up = Math.max(0, 4 * u * (1 - u)), low = swell(s, 2.3, 2.6, 2.7, 2.85) + swell(s, 3.72, 3.85, 3.95, 4.3), k = .85 * Math.sin((s - 3.8) * 3.1) * swell(s, 3.9, 4.3, 6.1, 6.8), a = .34 + .12 * up, f = .42 + .14 * up;
    return ride(roll(front({ lean: k * .5, squat: .5 + .45 * low, la: a + .1 * k, ra: a - .1 * k, lf: f + .1 * k, rf: f - .1 * k, lt: .2, ls: .1 }), k * 15), 26 * up);
  },
  // 머리 위로 손뼉을 쳐 불을 끄고(0.8초), 코앞에 드러난 새끼에게 한 손을 내밀었다가(2.1초), 어미가 벽을 열고 들어오면(5.15초) 두 팔을 벌린다. 심장이 뛸 때마다 두 팔이 조금 들린다
  ocean: (s) => {
    const q = (s + .6) % 9, up = swell(q, 0, 1.15, 1.6, 2.7), hit = swell(q, 1.18, 1.4, 1.4, 1.62); // q는 다시 켜진 불 아래에서 손을 들기 시작한 뒤로 흐른 시간
    const meet = swell(s, 2.1, 2.9, 4.5, 5.2), wide = swell(s, 5.1, 6, 7.6, 8.4), b = .012 * Math.sin(s * TAU / 3) + .04 * (swell(s, 6.9, 7.08, 7.12, 7.45) + swell(s, 7.45, 7.62, 7.66, 8));
    const a = mix(mix(.08, .53 + b, wide), .9 + .05 * hit, up), f = mix(mix(.09, .56 + b, wide), 1.02 + .234 * hit, up);
    return front({ la: a, lf: f, ra: mix(a, .46, meet), rf: mix(f, .6, meet), lean: -.1 * meet, squat: .04 });
  },
  // 박자마다 무릎을 번갈아 들고 두 팔을 머리께에서 엇갈린다
  stage: (s) => { const p = s / LONG.stage * 16 * Math.PI, l = Math.max(0, Math.sin(p)), r = Math.max(0, -Math.sin(p)); return front({ lean: .3 * Math.sin(p), squat: .12, la: .5 + .3 * r, lf: 1 - .2 * l, ra: .5 + .3 * l, rf: 1 - .2 * r, lt: .1 + .3 * l, ls: .03, rt: .1 + .3 * r, rs: .03, hop: .05 * Math.abs(Math.sin(p)) }); },
  // 친구가 팔을 벌려 산이 된다. 몸 뒤에 몽글의 자리와 크기를 붙여 보낸다
  climb: (s) => { const k = swell(s, 1.7, 2.6, 8.1, 8.9), J = front({ la: mix(.16, .5, k), lf: mix(.18, .5, k), lt: .07 }); return [...J, ...mongle(J, s)]; },
  boss: (s) => {
    const B = BOSS, J = along(s, [[0, STAND], [B.up - .7, STAND], [B.up, RAISE], [B.hit - .41, RAISE], [B.hit, flip(LOW), slam], [B.hit + .5, flip(LOW)], [B.rise, STAND], [B.scoop, LOW], [B.meet, HOLD], [B.low - .8, HOLD], [B.low, LOW], [B.home, STAND], [LONG.boss, STAND]]);
    return [...J, ...boat(J, s, swell(s, B.scoop - .3, B.scoop, B.low, B.low + .3), swell(s, B.sea - .2, B.sea + .4, B.low, B.low + .4))];
  },
  // 불이 꺼지면 무릎을 안고 고개를 끄덕이며 열을 센다. 등 뒤에서 문이 벌어지는 만큼 웅크리고, 불이 켜지면 고개를 들어 둘러본다. 때는 exp-room/tools/night.json과 같다
  closet: (s) => {
    const q = (s + .5) % 9, n = (q - 3.4) / .546, look = ease((q - .3) / .8) * (1 - ease((q - 2.3) / .7)); // q는 불이 켜진 뒤로 흐른 시간
    return sit(1.8 * (1 - ease(q / .8)) + ease((q - 2.9) / .8) + .8 * ease((q - 5.8) / 1.7), n > 0 && n < 10 ? 2 - 2 * Math.cos(n * TAU) : 0, 7 * look * Math.sin((q - .3) * 3));
  },
};
export const pose = (id, time, tall = false) => { const D = LONG[id]; return act[id](((time + FROM[id][+tall]) % D + D) % D); };
// 줄에 서서 기다릴 때는 저마다 가장 잘 보이는 순간에 멈춰 있다
const WAIT = { seoul: () => act.seoul(6.4), calm: () => pet(.3), ocean: () => front({ la: .22, lf: .28 }), stage: () => act.stage(.257), climb: () => act.climb(2.95), boss: () => act.boss(BOSS.meet + .2), snow: () => ride(roll(front({ lean: -.3, squat: .5, la: .17, ra: .3, lf: .24, rf: .4, lt: .17, ls: .07 }), -10)), closet: () => sit(1) };
export const still = (id) => WAIT[id]();

/* ── 그리기 ── */
const n1 = (v) => Math.round(v * 10) / 10, line = (J, list) => list.map((i, k) => `${k ? 'L' : 'M'}${n1(J[i * 2])} ${n1(-J[i * 2 + 1])}`).join('');
// 관절 차례: 머리, 어깨 둘, 팔꿈치 둘, 손 둘, 골반 둘, 무릎 둘, 발 둘
export const draw = (J) => ({ body: `${line(J, [1, 2, 8, 7])}Z`, legs: line(J, [7, 9, 11]) + line(J, [8, 10, 12]), arms: line(J, [1, 3, 5]) + line(J, [2, 4, 6]), head: `translate(${n1(J[0])} ${n1(-J[1])})` });
// 머리. 헤드셋을 쓴 얼굴은 앞에서 본 것과 옆에서 본 것이 있고, 친구는 맨얼굴이다. 소리로 하는 체험은 두 귀를 덮는다
const FACE = {
  bare: '<circle r="14.5"/>',
  front: '<path d="M-10.6-9.9A14.5 14.5 0 0 1 10.6-9.9ZM-11.7 8.6A14.5 14.5 0 0 0 11.7 8.6Z"/><rect x="-17.5" y="-7" width="35" height="12.8" rx="5"/>',
  side: '<path d="M10.6-9.9A14.5 14.5 0 1 0 11.7 8.6H1.6V-9.9Z"/><rect x="4.4" y="-7" width="16" height="12.8" rx="4.5"/>',
  ears: '<circle r="14.5"/><path d="M-21.6-1V-1.6A21.6 21.6 0 0 1 21.6-1.6V-1H18.2V-1.6A18.2 18.2 0 0 0-18.2-1.6V-1Z"/><rect x="-23.4" y="-4.6" width="6.6" height="13.6" rx="3.3"/><rect x="16.8" y="-4.6" width="6.6" height="13.6" rx="3.3"/>',
};
const faceOf = (id) => FACE[{ climb: 'bare', calm: 'side', closet: 'ears' }[id] || 'front'];
const man = (d, face) => `<path class="b" d="${d.body}"/><path class="l" d="${d.legs}"/><path class="a" d="${d.arms}"/><g class="h" transform="${d.head}">${face}</g>`;
const BOARD = 'M-54 0Q-48 7-38 7H38Q48 7 54 0';
const CAT = 'M51-3C61-3 62-14 58-21L59-34 49-27Q45-29 41-27L32-34 33-22C25-32 3-30-3-15-7-5-4-3 3-3Z';
// 친구의 팔을 건너는 몽글. 발밑 가운데가 0이고, 까만 구슬 눈 두 개는 뒤가 비쳐 보이게 뚫는다
const MONGLE = 'M-11 0V-14.5A11 12 0 0 1 11-14.5V0q-3.67 4-7.33 0q-3.67 4-7.34 0q-3.67 4-7.33 0ZM-5.7-14.5a1.8 1.9 0 1 0 3.6 0a1.8 1.9 0 1 0-3.6 0ZM2.1-14.5a1.8 1.9 0 1 0 3.6 0a1.8 1.9 0 1 0-3.6 0Z';
// 손바닥에 올린 작은 배. 배 밑 가운데가 0이고 뱃머리는 사람을 본다. 선실의 창은 뒤가 비쳐 보이게 뚫는다
const BOAT = 'M23-9.5Q5-6.5-25-13L-16.5 3Q0 6 16.5 3ZM-4-9V-21H13V-9ZM-.8-18V-13.6H3.4V-18ZM6-18V-13.6H10.2V-18ZM3.4-21V-33H5.8V-21Z';
// 몸에 딸린 것: 보드, 방만 한 고양이, 몽글, 작은 배
export const extra = (id, J) => {
  if (id === 'snow') { const x = (J[22] + J[24]) / 2, y = (J[23] + J[25]) / 2 - 7.3, a = Math.atan2(J[25] - J[23], J[24] - J[22]) * -180 / Math.PI; return { board: `translate(${n1(x)} ${n1(-y)}) rotate(${n1(a)})` }; }
  if (id === 'climb' || id === 'boss') return { small: `translate(${n1(J[26])} ${n1(-J[27])}) scale(${Math.round(J[28] * 100) / 100})` };
  return {};
};
export const markup = (id) => {
  const J = still(id), x = extra(id, J);
  const more = id === 'snow' ? `<path class="o" d="${BOARD}" transform="${x.board}"/>` : id === 'calm' ? `<path class="f" d="${CAT}" transform="translate(-8 0) scale(-2.05 2.05) translate(-58 0)"/>` : x.small ? `<g class="s" transform="${x.small}"><path class="p" d="${id === 'boss' ? BOAT : MONGLE}"/></g>` : '';
  return `<svg class="man" data-act="${id}" viewBox="-110 -205 220 213" aria-hidden="true" focusable="false">${man(draw(J), faceOf(id))}${more}</svg>`;
};

/* ── 쪽 ── */
// 사람 둘이 손을 맞잡고 함께 든다. up은 0이 내린 손, 1이 든 손
const TWO = (k, up) => { const a = mix(.24, .8, up), o = .165 + .62 * Math.sin(a * Math.PI), out = mix(.09, .5, up * up), s = k ? 1 : -1; const J = front({ la: k ? a : out, lf: k ? a : out + .06, ra: k ? out : a, rf: k ? out + .06 : a, nod: -s * .3, lt: .07 }); return J.map((v, i) => (i % 2 ? v : v + s * o * 100)); };
export const pair = (up = .35) => `<svg class="man" data-two viewBox="-200 -205 400 213" aria-hidden="true" focusable="false">${[0, 1].map((k) => { return `<g>${man(draw(TWO(k, up)), FACE.bare)}</g>`; }).join('')}</svg>`;

const start = () => {
  const root = document.documentElement, all = (s, r = document) => [...r.querySelectorAll(s)];
  const touch = matchMedia('(hover:none)'), strip = matchMedia('(max-width:560px),(max-width:1100px) and (orientation:portrait)'), stopped = () => root.classList.contains('stopped');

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
  const limbs = (g) => { const [b, l, a, h] = ['.b', '.l', '.a', '.h'].map((s) => g.querySelector(`:scope>${s}`)); return (J) => { const d = draw(J); b.setAttribute('d', d.body); l.setAttribute('d', d.legs); a.setAttribute('d', d.arms); h.setAttribute('transform', d.head); }; };
  const near = (J, to, k) => { let far = 0; for (let i = 0; i < J.length; i++) { const d = to[i] - J[i]; J[i] += d * k; far = Math.max(far, Math.abs(d)); } return far; };
  // tall은 그 칸이 세로 영상과 세로 표지를 쓰는지 답한다. 첫 화면의 창은 늘 세로이고, 작품 칸은 세로로 선 화면에서만 세로다
  const person = (svg, film, tall) => {
    const id = svg.dataset.act, put = limbs(svg), board = svg.querySelector('.o'), small = svg.querySelector('.s');
    const me = { live: false, clock: 0, J: still(id), step(dt) {
      const on = me.live && !stopped(), shown = !!film && film.classList.contains('on');
      if (!shown) me.clock = 0; else if (film.readyState > 1) me.clock = film.currentTime; // 영상이 아직 오지 않았거나, 화면을 돌려 새 영상을 기다리는 동안에는 사람도 보이는 표지의 순간에 선다
      const far = near(me.J, me.live ? pose(id, me.clock, shown ? /-m-/.test(film.currentSrc) : tall()) : still(id), 1 - Math.exp(-dt * (on ? 20 : 11))); // 멈춰 두면 줄에서는 기다리고, 창 안에서는 보이는 그림의 순간으로 선다. 돌다 멈춘 영상이면 그 자리, 아직 돌지 않았으면 표지다
      put(me.J);
      const x = extra(id, me.J);
      if (board) board.setAttribute('transform', x.board);
      if (small) small.setAttribute('transform', x.small);
      return on || far > .15;
    }, set(live) { if (me.live !== live) { me.live = live; if (live) me.clock = 0; } wake(me); } };
    return me;
  };
  const crew = [];
  all('.view video, .full video').forEach((v) => v.addEventListener('error', () => { delete v.dataset.now; })); // 받다가 끊긴 영상은 다음에 그 작품을 열 때 다시 받는다
  const again = () => crew.forEach((m) => m.live && wake(m)); // 멈추거나 다시 돌릴 때, 창을 돌려 표지가 가로와 세로로 바뀔 때 자세를 다시 맞춘다
  new MutationObserver(again).observe(root, { attributes: true, attributeFilter: ['class'] }); strip.addEventListener('change', again);

  /* 첫 화면 */
  const stand = document.querySelector('.stand');
  if (stand) {
    const ones = all('.one', stand), views = all('.view', stand), films = views.map((v) => v.querySelector('video'));
    const men = ones.map((o, i) => person(o.querySelector('.man'), films[i], () => true)); crew.push(...men);
    let at = ones.findIndex((o) => o.classList.contains('on')), timer = 0, early = 0, soon = 0, hold = false, seen = false, late = true;
    const ready = (i) => {
      const v = films[i], img = views[i].querySelector('img'), url = v.dataset.src;
      img.loading = 'eager';
      if (stopped() || v.dataset.now === url) return;
      v.dataset.now = url; v.muted = true; v.preload = 'auto'; v.src = url;
    };
    const show = (i) => {
      if (i === at) return;
      const old = at; at = i; late = true;
      ones[old].classList.remove('on'); ones[old].removeAttribute('aria-current'); men[old].set(false);
      views.forEach((v) => v.classList.remove('off'));
      views[old].classList.replace('on', 'off'); setTimeout(() => { if (at !== old) views[old].classList.remove('off'); }, 800);
      if (films[i].readyState) films[i].currentTime = 0;
      ones[i].classList.add('on'); ones[i].setAttribute('aria-current', 'true'); views[i].classList.add('on'); men[i].set(true);
    };
    // 다음 영상은 열리기 조금 전에 받는다. 스쳐 지나가는 손님에게는 보이는 것만 받게 한다
    const live = () => seen && !hold && !stopped() && !document.hidden;
    const next = (wait = 9000) => { clearTimeout(timer); clearTimeout(early); timer = setTimeout(() => { if (live()) show((at + 1) % ones.length); next(); }, wait); early = setTimeout(() => { if (live()) ready((at + 1) % ones.length); }, wait - 3000); };
    const pick = (i) => { show(i); next(); };
    films.forEach((v, i) => v.addEventListener('playing', () => { if (late && i === at) { late = false; next(); } })); // 늦게 도착한 영상은 돌기 시작한 때부터 한 바퀴를 센다
    let moved = false, x0 = null, y0 = 0, line = false;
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
  const full = all('.full').map((el) => { return { el, on: false, man: person(el.querySelector('.man'), el.querySelector('video'), () => strip.matches) }; });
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
