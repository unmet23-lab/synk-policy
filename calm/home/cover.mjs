// 물건을 바꾸거나 방으로 들어가는 사이에 덮는 그림 한 장. 방이 뒤에서 열리는 동안, 방이 그림을 놓을 바로 그 자리에 그 방의 첫 빛을 걸어 두었다가 다 열리면 걷는다.
import { ASSETS } from '../ui/dom.mjs';
import { WIDE, hang, hemOf, readView, seats } from '../rooms/seats.mjs';

const FADE_MS = 420;
const GROUND = { whale: '#041d2c', curtain: '#dfe4ec', window: '#5f646d', strings: '#000', noya: '#000', water: '#000' }; // 그림이 풀리기 전의 바탕빛
const FRONT = ['window', 'noya', 'curtain']; // 첫 화면의 그림이 따로 있는 방. 유리창에는 한 글자가 적혀 있고, 노야는 마루에 누워 있고, 커튼은 주름이 깊다

/** 덮는 그림의 커튼 자락. 살아 있는 커튼의 자락(rooms/cloth.mjs의 edge)과 같은 물결로 자른다 */
function hemLine({ w, h }, at) {
  const fold = w > h ? w / 9.5 : w / 3.9;
  const line = Array.from({ length: 49 }, (_, i) => { const x = w * (1 - i / 48); return `${x.toFixed(1)}px ${(at + 2.8 * Math.sin(x / fold * 2.1 + 0.7) + 1.7 * Math.sin(x / fold * 1.17 + 2)).toFixed(1)}px`; });
  return `polygon(0 0, ${w}px 0, ${line.join()})`;
}

export function mountCover(app) {
  const { root } = app;
  const wide = window.matchMedia(WIDE);
  let cover = null;
  let held = []; // 받아 둔 그림. 놓으면 바꿀 때 다시 받아야 한다

  /** 그 방의 첫 빛으로 찍어 둔 온 그림. 거는 자리는 방과 같은 셈으로 정한다(rooms/seats.mjs) */
  const stillOf = (id) => `${ASSETS}/home/${FRONT.includes(id) ? `front-${id}` : id}${wide.matches ? '-pc' : ''}.webp`;
  /** 여섯 그림을 미리 받아 둔다. 고른 뒤에 받으면 까만 데서 바뀐다 */
  function stock() { held = Object.keys(GROUND).map((id) => Object.assign(new Image(), { src: stillOf(id) })); }

  /**
   * 그 방의 그림이 제자리에서 떠오른다. was는 그 밑에 깔 앞 방의 그림이다.
   *   covered  다 덮은 때를 알리는 약속. 그때까지 방은 보이지 않는다
   *   reveal   방이 열렸다. 서서히 걷는다
   *   skip     창이나 설정이 바뀌었다. 남은 움직임을 건너뛰고 지금 창에 맞춰 다시 건다
   *   clear    곧바로 치운다
   */
  function open(id, was = null) {
    was ??= cover?.freeze() ?? null; // 넘어가던 사이에 또 바꾸면 그때까지 떠오른 모습 위에서 이어 간다
    cover?.clear();
    const box = document.createElement('div');
    const pane = document.createElement('div');
    const pic = document.createElement('img');
    /** 지금 창에 맞는 그림을, 방이 그림을 놓을 자리에 건다. 둘은 늘 함께 바뀐다 */
    const lay = () => {
      const file = stillOf(id);
      if (pic.getAttribute('src') !== file) {
        pic.src = file;
        pic.style.opacity = 0; // 옛 그림이 새 자리에 비치지 않게, 다 풀린 뒤에 보인다
        const show = () => { if (pic.getAttribute('src') === file) pic.style.opacity = 1; };
        pic.decode().then(show, show);
      }
      const view = readView(root);
      const at = hang(id, view);
      const hem = id === 'curtain' ? hemOf(view) : null; // 첫 화면의 커튼은 자락 아래로 마루가 보인다(rooms/cloth.mjs)
      pic.parentNode.style.clipPath = hem ? hemLine(view, hem.at) : '';
      if (hem) { const [x, y, w, h] = hem.ground; pane.style.background = `linear-gradient(#000, transparent) 0 ${y + 14}px / 100% 12px no-repeat, url(${ASSETS}/home/sill.webp) ${x}px ${y}px / ${w}px ${h}px no-repeat, #000`; }
      for (const [side, v] of Object.entries(at)) pic.style[side] = `${v}px`;
      pic.style.maskImage = id === 'water' && at.left > 0.5 ? 'linear-gradient(90deg, transparent, #000 9% 91%, transparent)' : ''; // 창보다 좁은 사진은 옆이 어둠에 잠긴다(home/pond.mjs)
    };
    box.className = 'cover';
    pane.style.background = GROUND[id];
    pic.alt = '';
    pic.decoding = 'async';
    const frame = document.createElement('div');
    frame.append(pic);
    lay();
    pane.append(frame);
    if (was) box.append(was);
    box.append(pane);
    root.append(box);
    root.classList.add('is-covering');
    const ms = app.still ? 1 : FADE_MS;
    const rise = (was ? pane : box).animate([{ opacity: 0, easing: 'ease-in-out' }, { opacity: 1 }], { duration: ms, fill: 'both' });
    if (!app.still) { // 그림이 다 풀린 뒤에 떠오른다. 먼저 떠오르면 빈 바탕빛이 앞 장면을 잠깐 덮는다
      rise.pause();
      const go = () => { if (cover === mine && rise.playState === 'paused') rise.play(); };
      pic.decode().then(go, go);
      setTimeout(go, 600);
    }
    const free = () => { if (cover !== mine) return; cover = null; root.classList.remove('is-covering'); queueMicrotask(app.turn); };
    let leaving = false;
    const mine = {
      // 방을 여는 무거운 일에 화면이 붙잡히면 움직임도 늦게 떠난다. 시계가 아니라 움직임이 끝난 때를 본다. 다른 앱에 가 있어 움직임이 서 있으면 시간으로 넘어간다
      covered: Promise.race([rise.finished.catch(() => {}), new Promise((done) => { setTimeout(done, ms + 1500); })]).then(() => { if (cover === mine && !leaving) root.classList.remove('is-covering'); }),
      reveal() {
        if (leaving) return;
        leaving = true;
        rise.cancel();
        free();
        box.classList.add('is-gone');
        setTimeout(() => box.remove(), app.still ? 30 : 760);
      },
      /** 지금까지 떠오른 모습 그대로 떼어 준다 */
      freeze() {
        if (leaving) return null;
        const kept = document.createElement('div');
        const now = getComputedStyle(was ? pane : box).opacity;
        (was ? pane : kept).style.opacity = now;
        kept.append(...box.childNodes);
        return kept;
      },
      skip() {
        if (leaving) { mine.clear(); return; }
        rise.cancel();
        lay();
      },
      clear() {
        rise.cancel();
        box.remove();
        free();
      },
    };
    cover = mine;
    return mine;
  }

  wide.addEventListener('change', () => { if (held.length) stock(); });
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => { if (app.still) cover?.skip(); });
  // 걸린 그림은 옛 창의 것이다. 걷히던 그림은 곧바로 치운다
  window.addEventListener('resize', () => { cover?.skip(); root.querySelectorAll('.cover.is-gone').forEach((old) => old.remove()); });

  return {
    open, stillOf, stock,
    has: (id) => Boolean(GROUND[id] && seats[id]),
    /** 그림이 아직 덮고 있는지 */
    get on() { return Boolean(cover); },
  };
}
