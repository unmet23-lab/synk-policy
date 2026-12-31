// 놀이 고르기의 움직임. 이 파일이 오지 않아도 띠는 그대로 서 있고 누르면 그 놀이로 간다(index.html은 그냥 링크 다섯이다).
import { first, tongue } from './order.mjs?v=1';
import { WORDS } from './words.mjs?v=1';

const html = document.documentElement, $ = (s) => document.querySelector(s), ways = $('#ways'), list = [...ways.children], name = (li) => li.dataset.way;
const box = globalThis.SynkMe?.start('hub') ?? null;
// 회원 응답이 오기 전에도 링크를 누를 수 있다. 먼저 짚은 띠가 손가락 밑에서 바뀌지 않게 한다.
let touched = false;
if (box?.ready) {
  const mark = () => { touched = true; }, events = ['pointerdown', 'focusin', 'keydown'];
  for (const type of events) ways.addEventListener(type, mark, true);
  try { await box.ready(); } finally { for (const type of events) ways.removeEventListener(type, mark, true); }
}
const { lang, asked } = tongue(globalThis, box), T = WORDS[lang];
const still = matchMedia('(prefers-reduced-motion:reduce)'), calm = () => still.matches || box?.calm?.() === true, mouse = matchMedia('(hover:hover) and (pointer:fine)');

html.lang = lang; html.dataset.lang = lang; document.title = T.title; $('h1').textContent = T.ask; $('#letters').textContent = T.letters; $('#mine').textContent = T.mine;
// 한글 무대는 기기의 말을 보지 않는다. 한글을 아직 못 읽으시는 분이 한국어 화면을 만나지 않게 이 화면의 말을 늘 붙인다
$('#letters').href = `/world/hangul-stage/?lang=${lang}`;
for (const li of list) { li.querySelector('small').textContent = T[name(li)]; if (asked) { const a = li.querySelector('a'), to = new URL(a.getAttribute('href'), location.href); to.searchParams.set('lang', asked); a.href = to.href; } }

/** 맨 앞의 큰 띠. 다른 SYNK 앱에서 아쉬우셨던 영역의 놀이나 하시던 놀이가 있으면 그것이 앞에 서고, 까닭과 「원래대로」가 아래에 한 줄로 선다 */
function arrange() {
  const want = first(box, list.map(name)); if (!want) return; ways.append(...want.ids.map((id) => list.find((li) => name(li) === id)));
  const line = want.line({ lang, done: () => { plain(); list[0].querySelector('a').focus({ preventScroll: true }); } }); if (line) $('#why').append(line);
}
/** 처음 차례로 되돌리고 맨 앞을 크게 세운다 */
function plain() { ways.append(...list); $('#why').replaceChildren(); now = null; big(list[0]); }

let now = null, film = null, turns = 0, soon = 0, going = 0, quiet = calm();
/** 장면이 세 번쯤 돌고 첫 장으로 멈춘다. 데이터를 아끼는 휴대폰과 움직임을 줄이신 분께는 멈춘 장면만 보인다 */
function roll(li) {
  if (film) { film.pause(); delete film.dataset.on; film = null; } if (calm() || navigator.connection?.saveData) return;
  const v = film = li.querySelector('video'); turns = 0; if (!v.getAttribute('src')) v.src = v.dataset.src; v.currentTime = 0;
  v.onplaying = () => { v.dataset.on = ''; }; v.onended = () => { if (v !== film) return; if (++turns < 3) { v.currentTime = 0; v.play().catch(() => {}); } }; v.play().catch(() => {});          // 저절로 못 틀게 막힌 기기에서는 멈춘 장면이 남는다
}
/** li를 크게 세운다. 누르신 띠가 펼쳐지는 동안에는 바꾸지 않는다 */
function big(li) {
  if (li === now || html.hasAttribute('data-go')) return; now = li; const all = [...ways.children]; for (const x of all) x.toggleAttribute('data-big', x === li);
  ways.style.setProperty('--tracks', all.map((x) => (x === li ? '3.4fr' : '1fr')).join(' ')); roll(li);
}
/** 누르신 띠가 화면을 채운 다음 그 놀이로 간다. 새 탭으로 여시는 것은 막지 않고, 펼쳐지는 사이에 또 누르셔도 한 번만 간다 */
function go(e) {
  const li = e.target.closest('li'); if (!li || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; if (html.hasAttribute('data-go')) { e.preventDefault(); return; } const { href } = li.querySelector('a'); if (calm()) return;
  e.preventDefault(); clearTimeout(soon); html.dataset.go = name(li); ways.style.setProperty('--tracks', [...ways.children].map((x) => (x === li ? '1fr' : '0fr')).join(' ')); going = setTimeout(() => { location.assign(href); going = setTimeout(fold, 8000); }, 400);
}
/** 다시 고르는 화면으로 접는다. 놀이에서 뒤로 돌아오셨거나, 여시다가 멈추셨거나, 여덟 초가 지나도 놀이가 열리지 않을 때다 */
function fold() { clearTimeout(going); if (!html.hasAttribute('data-go')) return; delete html.dataset.go; const li = now; now = null; big(li); }
/** 기기나 다른 창에서 바꾸고 돌아오셨을 수 있다. 움직임을 줄이셨으면 도는 장면을 멈추고, 함께 쓰기를 끄셨으면 권하던 차례를 거둔다. 새로 권할 것은 다음에 여실 때 보인다. 보시는 앞에서 띠가 자리를 바꾸지 않는다 */
function recheck() {
  if (document.hidden || html.hasAttribute('data-go')) return; if (calm() !== quiet) { quiet = !quiet; roll(now); }
  if ($('#why').firstChild && !first(box, list.map(name))) plain();
}

if (!touched) arrange();
big(ways.firstElementChild); ways.addEventListener('click', go);
// 마우스를 움직여 얹으신 띠가 커진다. 띠가 움직여 가만히 있는 마우스 밑으로 들어온 것은 고르신 것이 아니다(pointerover는 그때도 온다)
let eye = null; ways.addEventListener('pointermove', (e) => { const li = e.target.closest('li'); if (li === eye) return; eye = li; clearTimeout(soon); if (li && e.pointerType === 'mouse' && mouse.matches && !html.hasAttribute('data-go')) soon = setTimeout(() => big(li), 90); });
ways.addEventListener('pointerleave', () => { eye = null; clearTimeout(soon); }); ways.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) big(e.target.closest('li')); });
still.addEventListener?.('change', recheck); addEventListener('storage', recheck); document.addEventListener('visibilitychange', recheck);
// 놀이에서 뒤로 돌아오시면 나가실 때의 펼쳐진 화면이 되살아난다. 여시다가 멈추신 것은 Esc로, 또는 브라우저가 알려 주는 대로(navigateerror) 안다
addEventListener('pageshow', (e) => { if (e.persisted) { fold(); recheck(); } }); addEventListener('keydown', (e) => { if (e.key === 'Escape') fold(); }); globalThis.navigation?.addEventListener?.('navigateerror', fold);
