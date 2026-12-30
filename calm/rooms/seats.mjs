// 방마다 그림을 놓는 자리. 방이 스스로 그릴 때도, 넘어가는 사이에 덮는 그림을 걸 때도, 그림판을 못 여는 기기에 멈춘 그림을 걸 때도 이 셈 하나를 쓴다.
// 셈이 두 벌이면 창의 크기에 따라 두 그림이 어긋나, 넘어가는 사이에 노야가 두 마리로 비친다.
// 자리는 모두 [왼쪽, 위, 그림 한 픽셀이 화면에서 차지하는 크기]다
import { clamp } from '../room/math.mjs';
import { PLATES } from './noya-gl.mjs';

export const WIDE = '(min-aspect-ratio: 4/5)'; // 이보다 넓으면 가로 그림을 쓴다. 모양 규칙(styles/*.css)도 같은 금으로 가른다
const SIZE = { ph: [852, 1846], pc: [1586, 992] };
const NIGHT = { ph: [852, 1846, 0.5, 0.42], pc: [1585, 992, 0.7, 0.8] }; // 창밖의 밤. 너비와 높이, 넘치는 가로와 세로를 앞쪽에서 덜어 내는 몫
/** 물그릇 사진 속의 자리(그림 픽셀). 물낯의 가운데와 반지름, 달의 가운데와 지름, 입술의 맨 위, 굽의 바닥 */
export const WATER = {
  ph: { pool: [505, 1451, 445, 385], moon: [641, 1546, 260], rim: 994, foot: 1945 },
  pc: { pool: [1080, 531, 398, 156], moon: [1212, 556, 218], rim: 308, foot: 884 },
};
/** 노야가 누운 마루와 벽(assets/home/ground.webp, ground-pc.webp)이 담은 자리. 노야의 그림 픽셀로 잰 왼쪽, 위, 너비, 높이 */
export const GROUND = { ph: [-288, 520, 1140, 1278], pc: [-574, -104, 2160, 1200] };
export const artOf = (view) => (view.phone ? 'ph' : 'pc');

/** 지금 창. phone은 세로 그림을 쓰는 창인지, sb는 화면 아래의 안전한 자리다 */
export function readView(root) {
  return {
    w: window.innerWidth,
    h: window.innerHeight,
    phone: !window.matchMedia(WIDE).matches,
    sb: parseFloat(getComputedStyle(root).getPropertyValue('--safe-b')) || 0,
    rail: parseFloat(getComputedStyle(root).getPropertyValue('--rail')) || 0, // 첫 화면의 유리창 아래 창틀(styles/front.css .sash)
    shelf: !root.dataset.choose ? root.querySelector('.shelf')?.offsetHeight ?? 0 : 0, // 첫 화면의 선반이 가린 높이. 고르는 단계의 물건은 그 위에 놓인다
  };
}

/** 그림이 화면을 다 덮게 놓는다. 넘치는 만큼은 x와 y의 몫대로 앞쪽에서 덜어 낸다. CSS의 object-fit: cover, object-position과 같은 셈이다 */
export function fillOut(w, h, [a, b, x, y]) {
  const s = Math.max(w / a, h / b);
  return [(w - a * s) * x, (h - b * s) * y, s];
}
/** 천은 창을 다 덮는다 */
export function drape(w, h, [a, b]) {
  const s = Math.max(w / a, h / b);
  return [(w - a * s) * (w > h ? 0.5 : 1), 0, s];
}

/** 첫 화면의 커튼 자락. at은 자락이 닿은 높이, wide는 접어 박은 단의 폭, ground는 그 아래 마루(assets/home/sill.webp)의 자리 */
export function hemOf({ w, h, phone, shelf }) {
  if (!shelf) return null;
  const gap = h < 560 ? 46 : phone ? clamp((h - shelf) * 0.128, 60, 140) : clamp((h - shelf) * 0.15, 76, 150);
  const at = h - shelf - gap;
  const broad = phone ? w * 1.7 : w * 1.06;
  return { at, wide: phone ? 10 : 13, ground: [phone ? -w * 0.6 : -w * 0.03, at - 16, broad, gap + 16] };
}

export const seats = {
  whale(view) {
    const [, , w, h] = SHOT.whale[artOf(view)];
    const scale = Math.max(view.w / w, view.h / h);
    return [(view.w - w * scale) / 2, (view.h - h * scale) / 2, scale];
  },
  /** 물그릇의 사진. 그릇의 굽이 선반 바로 위에 온다 */
  water({ w, h, phone, shelf = 0 }) {
    const [a, b] = phone ? [1024, 2219] : SIZE.pc;
    const { foot, rim } = WATER[phone ? 'ph' : 'pc'];
    const low = phone ? (h - shelf) * 0.075 : 12;
    const head = phone ? (w >= 700 ? 262 : h <= 700 ? 146 : 176) : 14; // 세로 화면에서는 제목 아래에, 눕힌 휴대폰에서는 화면 위 끝 안에 그릇이 다 들어온다
    const s = Math.min(phone ? w / a * 0.955 : Math.max(w / a, (h - shelf * 0.6) / b), (h - shelf - low - head) / (foot - rim));
    return [(w - a * s) * (phone ? 0.5 : 1) + (phone ? 9 * s : 0), h - shelf - low - foot * s, s]; // 휴대폰에서는 그릇의 양옆에 같은 숨 쉴 틈을 둔다
  },
  curtain: ({ w, h, phone }) => drape(w, h, phone ? [852, 1847] : SIZE.pc),

  /** 눕힌 휴대폰처럼 납작한 창에서는 처마 끝 풍경(그림의 323픽셀째)과 불 켜진 창(760픽셀째까지)이 함께 보이는 데까지만 위를 덜어 낸다 */
  window(view) {
    if (view.shelf) { // 첫 화면에서는 적어 둔 글자의 끝(foot)이 창틀 위에 온다
      const [a, b, x] = NIGHT[artOf(view)];
      const foot = view.phone ? 1440 : 735;
      const under = view.shelf + (view.rail ?? 0);
      const s = Math.max(view.w / a, view.h / b, under / (b - foot));
      return [(view.w - a * s) * x, clamp(view.h - under - foot * s, view.h - b * s, 0), s];
    }
    const [x, y, s] = fillOut(view.w, view.h, NIGHT[artOf(view)]);
    return [x, view.phone ? y : Math.max(y, Math.min(0, 60 - 323 * s, view.h - 760 * s)), s];
  },

  /** 줄은 늘 화면 양끝을 지나고, 글과 단추는 그 위와 아래의 검은 자리에 놓인다. crest는 맨 위 줄이 지나는 높이(그림 픽셀) */
  strings(view, step = 'pick', [wide] = SIZE[artOf(view)], crest = view.phone ? 714 : 330) {
    const { w, h, phone, sb } = view;
    const play = step === 'learn' || step === 'lead';
    const low = !phone && h < 560; // 눕힌 휴대폰에서는 줄이 글을 지나지 않게 조금 물러선다
    const short = h < 740;
    const slate = phone && w >= 700; // 세워 든 태블릿은 글이 커서 첫 줄이 더 내려온다
    const grow = phone ? (play ? clamp((h - 330) / (780 * w / wide), 1, 1.24) : step === 'end' ? 1 : 1.04) : play ? 1.01 : 1;
    const small = !phone && !low && w < (step === 'end' ? 800 : 640); // 작은 창에서는 아래의 글과 단추가 두 줄이고, 끝의 언덕은 글 아래에 놓인다
    const back = low ? 0.83 : small && step === 'end' ? 0.88 : 1; // 줄이 물러서는 만큼. 이보다 작으면 뒤집어 이은 나무에서 안족 하나가 오른쪽 끝에 비친다
    const s = w / wide * grow * back;
    const middle = phone ? 1080 : 601;
    const head = phone ? (step === 'end' ? (short ? 214 : 282) : slate ? 214 : short ? 118 : 158) : low ? 134 : small && step === 'end' ? 256 : 214;
    const foot = view.shelf && step === 'pick' ? view.shelf + 14 : phone ? (short ? 112 : 134) + (step === 'end' ? 60 : 0) + sb : low ? (w < 560 ? 92 : 74) : 116 + (small ? (step === 'end' ? 84 : 36) : 0);
    const under = (h < 800 ? 245 : 294) + (middle - crest) * s; // 넓은 화면에서는 맨 위 줄이 글 아래에 놓인다
    const y = play ? (phone ? h * (slate ? 0.58 : 0.565) : low ? h * 0.6 : Math.max(h * 0.55, under)) : view.shelf && !phone && !low ? Math.max(h * 0.5, h * 0.326 + (middle - crest) * s) : Math.max((head + h - foot) / 2, view.shelf && slate ? 300 + (middle - crest) * s : 0); // 태블릿의 첫 화면은 글이 커서 첫 줄이 그 아래로 내려온다
    return [(w - wide * s) * (phone ? 0.5 : back < 1 ? 0 : 0.62), y - middle * s, s];
  },

  /** 고르는 화면과 끝 화면에서는 글과 단추에 자리를 내주고, 숨 쉬는 동안에는 한 걸음 다가간다 */
  noya(view, step = 'pick', plate = PLATES[artOf(view)]) {
    const { w, phone, sb } = view;
    const front = step === 'pick' ? view.shelf ?? 0 : 0;
    const h = front && !phone ? (view.h - front) / 0.965 : view.h;
    const [wide] = plate.size;
    const tall = plate.floor - plate.ridge;
    const play = step === 'learn' || step === 'lead';
    if (phone) {
      const short = h < 740;
      const slim = w < 300 ? 38 : w < 370 ? 20 : 0; // 좁은 화면에서는 장면의 글이 두 줄이 된다
      const pick = front ? [w >= 700 ? 230 : short ? 142 : 168, front - sb + (w >= 700 ? 74 : short ? 24 : 50)] : w >= 700 ? [204, 214] : short ? [122, 186 + slim] : [172, 202 + slim]; // 태블릿은 글이 크다
      const [head, foot] = step === 'pick' ? pick : step === 'end' ? (short ? [222, 166] : [294, 190]) : (short ? [70, 40] : [150, 78]);
      const s = Math.min(w / wide * (play ? 1.1 : 1), (h - head - foot - sb) / tall);
      return [Math.max(w - wide * s, 24 - plate.left * s), h - foot - sb - plate.floor * s, s];
    }
    const full = Math.min(w / wide, h * 0.84 / tall);
    if (play) return [w - wide * full * 1.05, h * 0.985 - plate.floor * full * 1.05, full * 1.05];
    // 글과 단추는 왼쪽 아래에 있다(styles/room.css의 .pick, .end). 좁은 창에서는 몸이 거기에 걸리지 않게 작아지고, 펼친 접이폰처럼 네모에 가까운 창에서는 옆보다 넓은 그 위로 올라간다
    const [side, head, foot] = h < 560 ? [28, 96, w < 560 ? 168 : 146] : [48, 150, 216];
    if (front) { const low = h < 560 ? 0.955 : 0.915; const s = Math.min(w / wide, (h * low - head) / tall); return [w - wide * s, h * low - plate.floor * s, s]; }
    const beside = (w - side - clamp(w * 0.235, 296, 372) - 18) / (wide - plate.left);
    const above = step === 'pick' ? Math.min(w / wide, (h - head - foot) / tall) : 0;
    const up = above > beside;
    const s = up ? above : clamp(beside, full * 0.55, full);
    return [w - wide * s, (up ? h - foot : h * 0.955) - plate.floor * s, s];
  },
};

// 그 방의 빛으로 온 그림을 찍어 둔 것(home/cover.mjs의 stillOf)이 담은 자리. [왼쪽, 위, 너비, 높이](그림 픽셀).
// 가야금은 위아래로 나무가 어둠에 잠기는 데까지, 눕힌 휴대폰에서 줄이 물러서는 만큼 오른쪽으로도 더 담았다
const SHOT = {
  whale: { ph: [0, 0, 936, 2026], pc: [0, 0, 2160, 1350] },
  water: { ph: [0, 0, 1024, 2219], pc: [0, 0, 1586, 992] },
  curtain: { ph: [0, 0, 852, 1847], pc: [0, 0, 1586, 992] },
  window: { ph: [0, 0, 852, 1846], pc: [0, 0, 1585, 992] },
  strings: { ph: [0, -300, 852, 2406], pc: [0, -300, 1912, 1552] },
  noya: GROUND, // 누운 마루와 벽까지 담았다
};
/** 찍어 둔 그림을 방이 그림을 놓을 그 자리에 건다 */
export function hang(id, view, step = 'pick') {
  const [x, y, s] = seats[id](view, step);
  const [a, b, w, h] = SHOT[id][artOf(view)];
  return { left: x + a * s, top: y + b * s, width: w * s, height: h * s };
}
