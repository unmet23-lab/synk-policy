// 첫 화면. 물건 하나가 화면을 채우고 있고, 손을 대면 그 자리에서 바로 숨이 시작된다. 나머지 물건은 아래 선반에 작은 모습 그대로 놓여 있다.
// 눈이 가는 차례: 큰 물건 -> 언제 무엇을 하는지 두 줄 -> 선반의 여섯 물건.
// 커튼, 유리창, 가야금, 노야는 진짜 방을 그대로 연 것이고(room/shell.mjs와 room/own.mjs), 이 파일은 그 위의 글과 선반만 맡는다. 물그릇은 pond.mjs가 무대에 세우고, 손을 대면 제 방으로 다가간다.
import { UX_COPY } from '../core/index.mjs';
import { ASSETS, ICON, esc } from '../ui/dom.mjs';
import { mountPond } from './pond.mjs';

const THINGS = [
  { id: 'whale', name: '고래', when: '고래의 심장', what: '바다를 톡 건드려요' },
  { id: 'curtain', name: '커튼', when: '머리가 뜨거울 때', what: '커튼을 지그시 눌러요' },
  { id: 'window', name: '유리창', when: '마음에 걸리는 말은', what: '창에 적으면 사라져요' },
  { id: 'strings', name: '가야금', when: '생각이 흩어질 때', what: '가야금 줄을 쓸어요' },
  { id: 'noya', name: '노야', when: (hour) => (hour >= 21 || hour < 5 ? '잠이 오지 않을 때' : '잠깐 쉬고 싶을 때'), what: '자는 노야를 쓰다듬어요' },
  { id: 'water', name: '물그릇', when: '마음이 출렁일 때', what: '물결을 잠재워요' },
];
const thing = (id) => THINGS.find((one) => one.id === id);

export const frontMarkup = ({ platform }) => {
  const logo = `<img class="lt" src="${ASSETS}/brand/synk-master-dark.svg" alt="SYNK" /><img class="dk" src="${ASSETS}/brand/synk-master-white.svg" alt="SYNK" />Calm`;
  return `
  <section class="front" id="front" aria-label="첫 화면">
    <div class="sash" aria-hidden="true"><i></i></div>
    ${platform.inPlatform && platform.backHref ? `<a class="mark" href="${esc(platform.backHref)}" aria-label="${esc(platform.backLabel)}으로 돌아가기">${ICON.back}${logo}</a>` : `<span class="mark">${logo}</span>`}
    <h1><span></span><strong></strong></h1>
    <button type="button" class="key past" data-open-sheet="records" aria-expanded="false"><span data-label="${UX_COPY.records}">${UX_COPY.records}</span></button>
    <nav class="shelf" aria-label="다른 물건 고르기">${THINGS.map(({ id, name }) => `<button type="button" data-thing="${id}" aria-label="${name}"><img src="${ASSETS}/home/mini-${id}.webp" alt="" draggable="false" /><span data-label="${name}">${name}</span></button>`).join('')}</nav>
  </section>`;
};

export function mountFront(app) {
  const { root } = app;
  const node = root.querySelector('#front');
  const head = node.querySelector('h1');
  const pond = mountPond(app);
  const list = [...node.querySelectorAll('.shelf button')];
  const past = node.querySelector('.past');
  if (app.eve) { const small = document.createElement('small'); small.textContent = app.eve.why('ko'); head.prepend(small); }
  let now = null;
  let turn = 0;
  let eager = false; // 물건이 다 놓이기 전에 시작을 눌렀다

  /** 첫 줄. 노야의 것은 때를 따른다 */
  const line = (id) => { const { when } = thing(id); return typeof when === 'function' ? when(new Date().getHours()) : when; };
  /** 두 줄을 바꿔 적는다. 앞의 글이 물러난 뒤에 새 글이 떠오른다 */
  function tell(id) {
    const { what } = thing(id);
    const mine = ++turn;
    const write = () => { if (mine !== turn) return; root.dataset.tone = id === 'curtain' ? 'light' : 'dark'; for (const name of ['--fg', '--soft', '--faint']) root.style.removeProperty(name); head.querySelector('span').textContent = line(id); head.lastChild.textContent = what; head.classList.remove('is-away'); };
    if (!head.lastChild.textContent || app.still) { write(); return; }
    head.classList.add('is-away');
    setTimeout(write, 260);
  }

  /** 화면을 지금에 맞춘다. 아직 쉰 날이 없으면 볼 것도 없다. 밤에 열어 둔 앱을 아침에 다시 보면 첫 줄도 아침의 것이다 */
  function refresh() {
    past.hidden = !app.week().some((day) => day.rested);
    if (now && !head.classList.contains('is-away') && head.querySelector('span').textContent !== line(now)) tell(now);
  }

  /** 그 물건을 무대에 올린다 */
  function show(id) {
    now = id;
    eager = false;
    const opened = raise(id);
    opened.then((ok) => { if (ok && now === id && eager && app.view === 'home') start(); });
    return opened;
  }
  async function raise(id) {
    // 옛 조각이 남았을 때 index.html이 새 판을 받을 때까지 없는 방을 열지 않는다.
    if (id === 'whale' && (!app.own.has?.(id) || !app.cover.has?.(id))) return false;
    root.dataset.thing = id;
    for (const b of list) {
      const mine = b.dataset.thing === id;
      if (mine) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      b.setAttribute('aria-label', `${thing(b.dataset.thing).name}${mine ? ' 시작하기' : ''}`);
    }
    tell(id);
    refresh();
    if (id === 'water') return pond.enter();
    const opened = app.enter(id, { front: true }); // 떠나는 물그릇의 모습을 밑에 깔고 나서 그 그림판을 놓는다
    pond.leave();
    return opened;
  }

  /** 무대에 선 물건을 시작한다. 글쇠로 다니거나 화면을 귀로 듣는 손님은 무대를 만지는 대신 선반의 같은 물건을 한 번 더 누른다 */
  function start() {
    eager = root.dataset.ready !== 'true' || (now === 'whale' && app.cover.on);
    if (eager) {
      if (now === 'whale') {
        app.sound.engage(true);
        head.lastChild.textContent = '바다에 들어가요';
      }
      return;
    }
    if (now === 'whale') { app.own.room?.start(); return; }
    if (now === 'water') pond.start(); else if (now === 'window') { app.setView('room'); app.own.focus(); } else app.shell.begin();
  }

  // 첫 그림도 손을 받는다. 이때 한 번 누른 손을 방이 열릴 때까지 기억한다.
  root.addEventListener('pointerdown', (e) => {
    if (now !== 'whale' || app.view !== 'home' || e.button !== 0 || app.sheets.open) return;
    if (!e.target.closest('.cover') || e.target.closest('button, a')) return;
    start();
  }, { capture: true });

  node.querySelector('.shelf').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    app.device.buzz(8);
    if (b.dataset.thing === now) start(); else show(b.dataset.thing);
  });
  // 유리창은 스스로 흐르는 방이라 손이 닿은 때를 여기서 알려 준다. 숨을 이끄는 방은 껍데기가 스스로 안다
  root.querySelector('#stage').addEventListener('pointerdown', () => { if (app.view === 'home' && now === 'window') app.setView('room'); }, { capture: true });
  window.addEventListener('keydown', (e) => {
    if (app.view !== 'home' || app.sheets.open || e.metaKey || e.ctrlKey || e.altKey) return;
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const next = THINGS[(THINGS.findIndex(({ id }) => id === now) + d + THINGS.length) % THINGS.length].id;
    show(next);
    mine().focus({ preventScroll: true });
  });
  /** 선반에서 지금 물건의 단추 */
  const mine = () => list.find((b) => b.dataset.thing === now);

  return {
    node, show, pond, refresh, mine,
    get now() { return now; },
    /** 앱을 열었다 */
    open() {
      const asked = new URLSearchParams(window.location.search).get('thing');
      const opened = show(thing(asked) ? asked : 'whale');
      opened.then(app.cover.stock);
      return opened;
    },
    /** 방에서 돌아왔다. 물그릇은 온 길을 되짚어 물러나고, 유리창은 새 김으로 다시 연다 */
    back() {
      if (!pond.out()) { show(root.dataset.room); return; }
      app.setView('home');
      app.paint('#000000');
    },
    /** 글쇠로 물그릇을 들여다본다. 나머지 물건의 글쇠는 그 방이 듣는다 */
    key(e) {
      if (now === 'whale' && (e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button, a')) {
        e.preventDefault(); if (!e.repeat) start(); return true;
      }
      if (now === 'window' && (e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button, a')) app.setView('room'); // 글쇠로 입김을 분다. 유리창은 손이 닿은 때를 여기서 알려 주어야 한다
      if (now !== 'water') return false;
      if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button, a')) { e.preventDefault(); pond.start(); }
      return true;
    },
  };
}
