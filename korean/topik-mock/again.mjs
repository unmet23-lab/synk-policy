// 틀린 듣기와 읽기 문제를 SYNK LEVEL이 다음 날부터 다시 묻게 잇는 일과 그것을 알리는 한 줄(설계 4절 「틀린 문제 다시 묻기」). 목록은 두 앱이 함께 쓰는 missed.mjs가 적는다.
// 실전은 결과가 처음 열릴 때 한 번, 연습은 틀린 답을 고를 때마다 건넨다. 무엇을 적든 문제의 이름과 고른 번호, 날짜뿐이고 이 기기 밖으로 나가지 않는다.
import { ENOUGH, back, dayOf, give, named, read } from './vendor/missed.mjs?v=ce73c2d03dc6';
import { scoredSections, wrongNotes } from './exam.mjs?v=905ad329eb23';

const MOST = 12, SENT = 'synk.topikMock.asked';
/** 실전 한 번에 건넬 문제들 [{ id, mine }]: 쉬운 것부터, 듣기와 읽기를 번갈아 열둘까지. 맞힐 수 있었던 문제를 먼저 되찾게 한다. 그림이 든 문제는 LEVEL이 물을 수 없어 뺀다 */
export function chosen(form, state) {
  const wrong = wrongNotes(form, state, scoredSections(state)).wrong.filter(({ item }) => named(item.id) && !item.media).sort((a, b) => a.item.targetGrade - b.item.targetGrade || a.item.number - b.item.number);
  const rows = ['listening', 'reading'].map(id => wrong.filter(x => x.item.section === id)), out = [];
  for (let i = 0; i < Math.max(...rows.map(row => row.length)); i += 1) for (const row of rows) if (row[i]) out.push({ id: row[i].item.id, mine: row[i].mine });
  return out.slice(0, MOST);
}

/** level()은 SYNK LEVEL과 함께 쓰는 이 기기의 저장 칸이다. 건네면 안 될 때(앱 안 모드, 따로 쓰기, 그 말씀을 읽지 못한 창)는 null이다 */
export function createAgain({ h, T, lang, level }) {
  let quit = false, told = null; // told: 결과에서 「묻지 않기」에 답한 줄 { of: 그 결과가 건넨 문제들, high: 줄의 높이 }
  /** 이 탭에서 「묻지 않기」를 누르셨나. 그 뒤로는 건네지 않는다. 새로고침해도 지키게 이 탭의 칸에도 적고, 뒤로 가기로 되살아난 앞 화면도 알게 건넬 때마다 읽는다. 건네도 되는 창인지 안 뒤에 처음 읽는다. 앱 안 모드는 이 칸도 건드리지 않는다 */
  function refused() { try { quit ||= sessionStorage.getItem(SENT) === 'no'; } catch { /* 이 화면에서 답하신 것만 안다 */ } return quit; }
  function refuse() { quit = true; try { sessionStorage.setItem(SENT, 'no'); } catch { /* 새로고침하기 전까지만 안다 */ } }
  function hand(list) { const box = level(); return box && list.length && !refused() && give(box, list) ? list.map(x => x.id) : []; }
  /** 건넨 문제들이 지금 어떻게 되었는지 알리는 한 줄. 목록에 남은 것이 없거나 그사이 따로 쓰기로 바꾸셨으면 없다. 다시 맞혀 되찾은 것이 있으면 그것을 먼저 알린다 */
  function line(ids, words, open) {
    const box = level(), cards = (box && read(box))?.filter(x => ids.includes(x.id)) ?? [], text = cards.length ? words(cards) : null;
    if (!text) return null;
    const el = h('p', { class: 'because again', tabindex: '-1' }, h('span', {}, text),
      open ? h('a', { href: `/level/?lang=${lang()}`, 'data-key': 'again-level' }, T('mend.level')) : null,
      h('button', { type: 'button', 'data-key': 'again-unask', onclick: unask }, T('mend.unask')));
    /** 이 기기에 남은 틀린 문제를 모두 거둔다. 다른 날이나 다른 창에서 틀린 것이 남으면, 다시 묻지 않겠다고 답하고도 LEVEL이 묻는다 */
    function unask() {
      refuse(); // 거두는 말을 적지 못했어도 이 뒤로는 건네지 않는다
      const from = level() ?? box, left = read(from);
      if (!left || !back(from, left.map(x => x.id))) return; // 단추를 남겨 두어 다시 누르실 수 있다
      const high = el.offsetHeight; if (open) told = { of: String(ids), high };
      el.style.setProperty('--tall', `${high}px`); // 아래의 글이 손 밑에서 올라오지 않게 자리를 그대로 둔다
      el.replaceChildren(h('span', {}, T('again.unasked')));
      el.focus({ preventScroll: true });
    }
    return el;
  }
  return {
    /** 실전을 마쳤다. 답: 건넨 문제들의 이름. 시험의 기록(again)에 함께 적어 두어 결과를 다시 열어도 알린다 */
    real: (form, state) => hand(chosen(form, state)),
    /** 연습에서 틀린 답을 골랐다 */
    one: (item, choice) => { if (!item.media) hand([{ id: item.id, mine: choice }]); },
    realLine: (ids, form) => (Array.isArray(ids) ? ids : []).length ? (told?.of === String(ids) ? h('p', { class: 'because again', vars: { '--tall': `${told.high}px` } }, h('span', {}, T('again.unasked'))) : line(ids, cards => { // 답한 뒤에 다른 앱에 다녀오셔도 그 줄은 그대로 서 있다. 사라지면 보시던 오답 노트가 밀린다
      const won = cards.filter(x => x.n >= ENOUGH), left = cards.length - won.length, today = cards.every(x => !x.n && x.on === dayOf());
      return won.length ? T('again.won', { n: won.length, p: form.items.filter(item => won.some(x => x.id === item.id)).reduce((sum, item) => sum + item.points, 0) }) : T(today ? 'again.real' : 'again.later', { n: left });
    }, true)) : null,
    oneLine: item => line([item.id], ([x]) => (x.n >= ENOUGH ? null : T(!x.n && x.on === dayOf() ? 'again.one' : 'again.later', { n: 1 })), false),
  };
}
