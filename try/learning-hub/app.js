'use strict';
const $ = id => document.getElementById(id);
const me = globalThis.SynkMe?.start('hub');
const dayNow = () => new Date().toDateString();
let todayChoice = me?.seat('오늘은 가볍게')?.value === true ? 'no_time' : null, chosenOn = dayNow(); // 오늘 고르신 것은 날짜가 바뀌면 풀린다
const games = { 'hangul-stage': ['listening'], 'racing': ['listening', 'reading'], 'rhythm': ['listening'], 'order-rush': ['listening'], 'runner': ['listening'], 'entry-check': ['reading'], 'story-classroom': ['reading'], 'blank-slice': ['reading'], 'talk-rally': ['listening'], 'word-magic': ['listening'] };
const apps = { 'racing': 'racing', 'rhythm': 'rhythm', 'order-rush': 'order', 'runner': 'runner', 'entry-check': 'entry', 'story-classroom': 'story', 'blank-slice': 'slice', 'talk-rally': 'rally', 'word-magic': 'magic' };
const cards = [...document.querySelectorAll('.games, .beginner-games')].map(group => ({ group, nodes: [...group.children] }));
// Each entry names only ability/difficulty/format cells its game really has (catalog.test.js):
// a cell no game can fill would stay "unseen" for ever and keep suggesting the same game.
const catalog = [
  { id: 'racing-reading', label: '읽기부터 짧게 확인하기', href: '/try/racing/?learning=reading', skillIds: ['ko.reading.grammar','ko.reading.main'], difficulty: 1, modality: 'reading', responseFormat: 'single-choice' },
  { id: 'racing-listening', label: '들리는 뜻 따라 달리기', href: '/try/racing/?learning=listening', skillIds: ['ko.listening.detail'], difficulty: 1, modality: 'listening', responseFormat: 'single-choice' },
  { id: 'order', label: '주문의 조건을 듣고 준비하기', href: '/try/order-rush/', skillIds: ['ko.listening.negation'], difficulty: 2, modality: 'listening', responseFormat: 'cup-compose' },
  { id: 'rhythm', label: '다른 목소리로 뜻 확인하기', href: '/try/rhythm/', skillIds: ['ko.listening.detail','ko.listening.negation'], difficulty: 1, modality: 'listening', responseFormat: 'binary-choice' },
  { id: 'reading-entry-check', label: '안내문을 읽고 손님 입장 검사하기', href: '/try/entry-check/', skillIds: ['ko.reading.detail','ko.reading.negation','ko.reading.condition'], difficulty: 2, modality: 'reading', responseFormat: 'single-choice' },
  { id: 'reading-story-classroom', label: '이야기를 읽고 친구들과 교실 정리하기', href: '/try/story-classroom/?reading=1', skillIds: ['ko.reading.detail'], difficulty: 1, modality: 'reading', responseFormat: 'action' },
  { id: 'reading-blank-slice', label: '빈칸에 맞는 낱말 베기', href: '/try/blank-slice/', skillIds: ['ko.reading.vocabulary','ko.reading.grammar'], difficulty: 1, modality: 'reading', responseFormat: 'single-choice' },
  { id: 'talk-rally', label: '몽글의 말에 알맞은 대답 받아치기', href: '/try/talk-rally/', skillIds: ['ko.listening.detail','ko.listening.main'], difficulty: 1, modality: 'listening', responseFormat: 'single-choice' },
];
// The item families each entry can give (catalog.test.js keeps them equal to the games' items). Once every
// family of an entry has been presented the game cannot give a new first try there, so Core puts it behind
// entries that still can, instead of suggesting the same spent game for ever.
const families = {
  'racing-reading': ['korean-racing:c03q1:v1', 'korean-racing:c03q2:v1', 'korean-racing:c03q3:v1', 'korean-racing:c03q4:v1', 'korean-racing:c03q5:v1', 'korean-racing:c04q2:v1'],
  'racing-listening': ['korean-racing:c01q1:v1', 'korean-racing:c01q2:v1', 'korean-racing:c01q3:v1', 'korean-racing:c01q4:v1', 'korean-racing:c01q5:v1', 'korean-racing:c02q1:v1', 'korean-racing:c02q2:v1', 'korean-racing:c02q3:v1', 'korean-racing:c02q4:v1', 'korean-racing:c02q5:v1'],
  'order': ['order-rush.o03.v1', 'order-rush.o07.v1', 'order-rush.o09.v1', 'order-rush.o11.v1', 'order-rush.r01.v1'],
  'rhythm': ['korean-rhythm:t0q0:v1', 'korean-rhythm:t0q1:v1', 'korean-rhythm:t0q2:v1', 'korean-rhythm:t0q3:v1', 'korean-rhythm:t0q4:v1', 'korean-rhythm:t1q1:v1', 'korean-rhythm:t1q3:v1'],
  'reading-entry-check': ['entry-check.pool-01.v1', 'entry-check.pool-02.v1', 'entry-check.pool-03.v1', 'entry-check.pool-04.v1', 'entry-check.pool-05.v1', 'entry-check.pool-06.v1', 'entry-check.pool-07.v1', 'entry-check.pool-08.v1', 'entry-check.library-01.v1', 'entry-check.library-02.v1', 'entry-check.library-03.v1', 'entry-check.library-04.v1', 'entry-check.library-05.v1', 'entry-check.library-06.v1', 'entry-check.library-07.v1', 'entry-check.library-08.v1', 'entry-check.library-09.v1', 'entry-check.museum-01.v1', 'entry-check.museum-02.v1', 'entry-check.museum-03.v1', 'entry-check.museum-04.v1', 'entry-check.museum-05.v1', 'entry-check.museum-06.v1', 'entry-check.museum-07.v1', 'entry-check.museum-08.v1', 'entry-check.concert-01.v1', 'entry-check.concert-02.v1', 'entry-check.concert-03.v1', 'entry-check.concert-04.v1', 'entry-check.concert-05.v1', 'entry-check.concert-06.v1', 'entry-check.concert-07.v1', 'entry-check.concert-08.v1', 'entry-check.concert-09.v1'],
  'reading-story-classroom': ['story-classroom.cleanup-snacks.classroom-birthday-2', 'story-classroom.clue-flowers.classroom-birthday-2', 'story-classroom.surprise-cake.classroom-birthday-2', 'story-classroom.review-snacks.classroom-birthday-2'],
  'reading-blank-slice': ['blank-slice.p01.v1', 'blank-slice.v01.v1', 'blank-slice.p02.v1', 'blank-slice.v02.v1', 'blank-slice.v03.v1', 'blank-slice.p03.v1', 'blank-slice.t01.v1', 'blank-slice.v04.v1', 'blank-slice.p04.v1', 'blank-slice.v05.v1', 'blank-slice.p05.v1', 'blank-slice.v06.v1', 'blank-slice.v07.v1', 'blank-slice.v08.v1', 'blank-slice.g01.v1', 'blank-slice.g02.v1', 'blank-slice.e01.v1', 'blank-slice.v09.v1', 'blank-slice.v10.v1', 'blank-slice.e02.v1', 'blank-slice.v11.v1', 'blank-slice.v12.v1', 'blank-slice.e04.v1', 'blank-slice.v13.v1', 'blank-slice.a01.v1', 'blank-slice.e06.v1', 'blank-slice.e07.v1', 'blank-slice.e08.v1', 'blank-slice.g03.v1', 'blank-slice.a02.v1', 'blank-slice.p06.v1', 'blank-slice.v14.v1'],
  'talk-rally': ['talk-rally.r01.v1', 'talk-rally.r02.v1', 'talk-rally.r03.v1', 'talk-rally.r04.v1', 'talk-rally.r05.v1', 'talk-rally.r06.v1', 'talk-rally.w01.v1', 'talk-rally.w02.v1', 'talk-rally.w03.v1', 'talk-rally.w04.v1', 'talk-rally.w05.v1', 'talk-rally.w06.v1', 'talk-rally.w07.v1', 'talk-rally.w08.v1', 'talk-rally.f01.v1', 'talk-rally.f02.v1', 'talk-rally.f03.v1', 'talk-rally.f04.v1', 'talk-rally.f05.v1', 'talk-rally.f06.v1', 'talk-rally.f07.v1', 'talk-rally.f08.v1', 'talk-rally.f09.v1', 'talk-rally.f10.v1', 'talk-rally.f11.v1', 'talk-rally.f12.v1', 'talk-rally.r07.v1', 'talk-rally.r09.v1', 'talk-rally.r10.v1', 'talk-rally.w09.v1', 'talk-rally.w10.v1', 'talk-rally.w11.v1', 'talk-rally.w12.v1', 'talk-rally.w13.v1', 'talk-rally.f13.v1', 'talk-rally.f14.v1', 'talk-rally.f15.v1', 'talk-rally.f16.v1', 'talk-rally.f17.v1', 'talk-rally.f18.v1', 'talk-rally.f19.v1', 'talk-rally.f20.v1', 'talk-rally.f21.v1', 'talk-rally.f22.v1', 'talk-rally.f23.v1'],
};
// The reading story opens text-only from here so that its answers are reading, unless the person chose
// step-by-step help: then the requests are read aloud as they asked.
function hrefFor(entry) {
  let support = null;
  try { support = coach?.presentation?.()?.support ?? null; } catch { support = null; }
  return entry.id === 'reading-story-classroom' && support === 'step' ? '/try/story-classroom/' : entry.href;
}
let coach;
try { coach = SynkLearning.createGame({ gameId: 'learning-hub', storage: localStorage }); }
catch { $('reason').textContent = '기록을 연결하지 못했어요. 아래에서 원하는 게임을 골라 주세요.'; }
const labels = { checking: '새 표현으로 더 확인해요', practice: '다시 연습할 표현이 있어요', supported: '도움을 받으며 연습했어요', 'recent-independent': '최근 새 문항을 혼자 수행했어요', review: '다시 살펴볼 때예요' };
const formats = { 'single-choice': '보기 고르기', 'binary-choice': 'O/X 판단', 'cup-compose': '주문 조합', action: '행동 연습', unknown: '이전 연습' };
const whys = new Map(); // 차례를 바꿔 둔 까닭. 바꿀 것이 없어지면 처음 차례로 돌려놓고 거둔다
function render() {
  let recommended = null;
  if (coach) try {
    const plan = coach.recommend(catalog.map(entry => ({ ...entry, familyKeys: families[entry.id] })), { audioAvailable: $('audio').checked });
    $('recommend-title').textContent = plan.selected?.label || '원하는 게임을 골라 주세요';
    $('reason').textContent = plan.reason;
    $('start').href = plan.selected ? hrefFor(plan.selected) : '/try/racing/';
    recommended = plan.selected?.href.split('?')[0];
    const summary = coach.summary(), observed = summary.skills.filter(s => s.status !== 'unseen');
    $('empty').hidden = observed.length > 0; $('skills').replaceChildren();
    for (const skill of observed) {
      const li = document.createElement('li'), note = document.createElement('span'); li.textContent = skill.label;
      note.textContent = `${formats[skill.responseFormat] || '연습'} · ${labels[skill.status]}`; li.append(note); $('skills').append(li);
    }
    $('storage').textContent = summary.storage.warning || '이 브라우저에 저장돼요. 함께 쓰는 기기라면 다른 사람이 시작하기 전에 기록을 지워 주세요.';
  } catch { $('reason').textContent = '기록을 확인하지 못했어요. 아래의 기본 게임은 계속 이용할 수 있어요.'; }
  for (const { group, nodes } of cards) {
    const first = nodes.find(n => n.getAttribute('href').split('?')[0] === recommended), rest = nodes.filter(n => n !== first);
    // 하던 놀이를 이어서 하시는 분께는 그 놀이를 앞에, 늘 새것을 고르시는 분께는 뒤에 둔다
    const fresh = me?.seat('권할 놀이')?.value === '새것', items = rest.map(n => { const id = n.getAttribute('href'), game = id.split('/')[2], last = apps[game] ? { last: [apps[game]] } : {}; return { id, for: { weak: games[game] || [], ...(fresh ? {} : last) }, not: fresh ? last : {} }; });
    const order = me?.order?.('먼저 권할 놀이', items);
    const arranged = order?.used ? [...(first ? [first] : []), ...order.items.map(item => rest.find(n => n.getAttribute('href') === item.id))] : nodes, said = whys.get(group), text = order?.used ? order.why('ko') : null;
    if ((order?.used || said) && arranged.some((n, i) => group.children[i] !== n)) group.append(...arranged);
    if (said?.text === text) continue;
    said?.line?.remove(); whys.delete(group);
    if (text === null) continue;
    const line = me.line?.(order, { done: () => { group.append(...nodes); line.remove(); whys.delete(group); } });
    if (line) { line.style.marginBottom = '12px'; group.before(line); }
    whys.set(group, { text, line });
  }
}
// Today's condition (Atlas design §8-3): pressed only by the person, kept until the end of the day,
// never stored as a trait and never shown to anyone else. Games start gentler on a tired day.
const todayNotes = { good: '좋아요. 평소처럼 시작해요.', okay: '알겠어요. 평소처럼 시작해요.', tired: '알겠어요. 오늘은 어느 게임도 판 안에서 더 어려워지지 않고, 힌트를 줄이자는 말도 하지 않아요.', no_time: '짧게 해도 괜찮아요. 멈추면 그때까지 기록돼요.' };
const todayDefault = '누르지 않아도 괜찮아요. 고르면 오늘 하루만, 속도와 도움을 맞추는 게임(주문 폭주·말의 리듬·빈칸 베기·입장 검사)의 시작에 반영해요.';
function renderToday() {
  let value = null;
  try { value = coach?.today?.() ?? null; me?.tell({ easy: ['tired', 'no_time'].includes(value) ? true : null }); } catch { value = null; }
  if (chosenOn !== dayNow()) { todayChoice = null; chosenOn = dayNow(); }
  value ??= todayChoice;
  document.querySelectorAll('[data-today]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.today === value)));
  $('today-note').textContent = value ? todayNotes[value] : todayDefault;
}
document.querySelectorAll('[data-today]').forEach(b => b.addEventListener('click', () => {
  if (!coach?.setToday && !me) return;
  todayChoice = b.getAttribute('aria-pressed') === 'true' ? null : b.dataset.today; me?.pick('easy', ['tired', 'no_time'].includes(todayChoice) ? true : null);
  try { coach?.setToday?.(todayChoice); } catch { /* the choice is only for today */ }
  renderToday();
}));
// The help style (Core personalization vocabulary, Flow.declaredFrom): pressed only by the person,
// kept on this device until pressed again or the record is cleared, and every game's hint and
// help timing follows it. It is a choice, never a measure of ability.
// Only two games show help by themselves (the magnifier, reading a request aloud); in the others help
// comes when it is pressed, so the notes say where the choice applies.
const helpNotes = { step: '단계별로 도와 드릴게요. 입장 검사는 돋보기가 바로 나오고, 선생님이 돌아왔다는 부탁을 읽어 주며 시작해요. 다시 누르면 지워요.',
  choose: '그때그때 맞춰 드릴게요. 막히면 도움이 먼저 나오고, 도움을 줄이는 건 여쭤본 뒤에만 해요.',
  independent: '혼자 해 보시도록 도움은 누를 때만 나와요. 틀려도 도움이 끼어들지 않아요. 다시 누르면 지워요.' };
const helpDefault = '고르지 않아도 괜찮아요. 고르면 이 기기에 기억해서, 도움이 저절로 나오는 게임(입장 검사 돋보기·선생님이 돌아왔다 읽어 주기)에 적용해요. 다른 게임의 도움은 누를 때만 나와요.';
function renderHelp() {
  let value = null;
  try { value = coach?.presentation?.()?.support ?? null; } catch { value = null; }
  document.querySelectorAll('[data-help]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.help === value)));
  $('help-note').textContent = value ? helpNotes[value] : helpDefault;
}
document.querySelectorAll('[data-help]').forEach(b => b.addEventListener('click', () => {
  if (!coach?.setPresentation) return;
  try { const current = coach.presentation()?.support ?? null; coach.setPresentation(current === b.dataset.help ? null : { support: b.dataset.help }); } catch { /* kept only where this browser can store it */ }
  renderHelp(); render();
}));
$('audio').addEventListener('change', render);
$('reset').addEventListener('click', () => { if (window.confirm('이 브라우저에서 여러 게임이 함께 쓰는 학습 기록을 지울까요?')) { coach?.reset(); todayChoice = null; me?.pick('easy', null); render(); renderToday(); renderHelp(); } });
const refreshAll = () => { render(); renderToday(); renderHelp(); };
addEventListener('pageshow', refreshAll); addEventListener('focus', refreshAll); addEventListener('storage', refreshAll); refreshAll();
