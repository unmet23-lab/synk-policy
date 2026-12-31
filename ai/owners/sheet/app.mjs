/* 우리 가게 한 장을 적는 화면 (synk.im/ai/owners/sheet/)
 * 열여섯 줄 가운데 여섯 줄을 한 화면에 하나씩 묻는다. 오른쪽 종이 셋(답장, 네 장면, 명패)은 가상의 케이크 공방으로 만든 완성본이고,
 * 지금 묻는 줄에서 나온 구절만 진하게 남아 내 글이 어디에 쓰이는지 보인다. 왼쪽 빈 칸의 흐린 보기도 같은 가게가 적은 글이라 둘이 한 쌍이다.
 * 줄과 읽는 법은 shop-sheet.mjs, 이 기기에 두는 일은 store.mjs, 보내는 일은 send.mjs가 한다. 여기는 화면만 다룬다.
 * 들어오는 길: ?from=<보낸 곳>, #sheet=<다른 화면이 넘긴 한 장>. 둘 다 읽은 뒤 주소에서 한 장을 지운다. */
import { LINES, cleanSheet, countLines, differentShop, exerciseSheet, packSheet, readSheetText, sheetText, unpackSheet } from './shop-sheet.mjs?v=3575d90a8';
import { addSpace, canKeep, forgetSheet, fromDesk, giveWork, heldSheet, holdSheet, loadSheet, mergeSheet, orderBook, putSheet, readHandoff, readWork, sameSheet, shareLines, space, STAFF, switchSpace, takeWork, wiped, workFields, writeWork } from './store.mjs?v=f0901fb7c';
import { NEED, check, fromKey, send, snsFrom } from './send.mjs?v=4a3a7a69f';
import { dropSecondPress } from './press.mjs';
import { downloadReplyWallet } from './wallet.mjs?v=bcb0e0a83';

const $ = (s, root = document) => root.querySelector(s), $$ = (s, root = document) => [...root.querySelectorAll(s)];
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const LINE = Object.fromEntries(LINES.map(l => [l.id, l]));
/** 받는 세 가지와 그것을 만드는 두 줄씩. 이 차례로 묻는다 */
const LEGS = [['tent', '소개 한 줄', ['name', 'goods']], ['talk', '문의 답장', ['price', 'terms']], ['strip', '광고 대본', ['worry', 'why']]];
/** 먼저 묻는 여섯 줄 */
const FIRST = LEGS.flatMap(l => l[2]);
/** 그 줄을 적을 때 무대에 남는 종이. talk 답장, strip 네 장면, tent 명패. 없으면 셋이 함께 선다 */
const LIT = { name: 'tent', type: 'tent', line: 'tent', goods: 'tent', price: 'talk', who: 'strip', worry: 'strip', why: 'strip', proof: 'strip', act: 'talk', way: 'strip', tone: 'talk', mood: 'strip', avoid: 'strip', terms: 'talk' };
/** 여섯 줄 가운데 지금 몇째인지 */
const NTH = ['첫째 줄', '둘째 줄', '셋째 줄', '넷째 줄', '다섯째 줄', '마지막 줄'];
const HOW = '한 두 세 네 다섯 여섯 일곱 여덟 아홉 열 열한 열두 열세 열네 열다섯 열여섯'.split(' ');

const app = $('.app'), cam = $('.cam'), start = $('.start'), firstName = $('#first-name');
const from = fromKey(location.search), sns = snsFrom(window);
const here = space(), kept = loadSheet(), practice = here?.kind === 'practice';
/* before: 붙여서 바뀐 줄 { id: { was, now } }, left: 붙인 글에서 어느 줄에도 넣지 않은 글, lost: 다른 화면을 보는 사이에 도착한 안내, saved: 이 기기에 남았다 */
const S = { view: 'open', at: 0, sheet: kept?.sheet ?? (wiped() ? null : fromDesk()) ?? {}, sent: kept?.sent ?? null, got: null, left: [], picked: {}, before: null, look: 'strip', email: '', typed: false, lost: false, saved: !!here && canKeep() };
// 전송 당시 주소는 이 탭의 메모리에만 남긴다. 방문 기록에는 주소 대신 그 화면의 번호만 둔다.
let receipt = null, shop = {}, step = 0;
function visitState() {
  const state = { view: S.view, at: S.at };
  if (S.view === 'sent' && receipt) state.step = receipt.step;
  return state;
}
// 같은 탭에서 글자를 고치는 동안에는 연락처만 비운다. 다른 가게를 열거나
// 한 장을 지우면 기다리던 요청도 끊어, 새 사람에게 앞사람의 결과를 보이지 않는다.
function clearContact(editing = false) {
  if (!editing) shop = {};
  receipt = null; S.lost = false;
  email.value = S.email = $('[data-sent-to]').textContent = '';
  toPulse.href = PULSE; toSolio.href = SOLIO;
}

dropSecondPress(() => `${S.view} ${S.at}`);

/* ---- 무대: 종이 위의 글 ---- */
const tent = $('.ob-tent'), card = [...tent.childNodes];
/** 명패에 우리 가게 이름을 크게 얹는다. 첫 화면에서 이름을 적는 동안과, 여섯 줄을 다 적어 예시가 물러난 뒤(메일 주소, 보낸 뒤)에 쓴다.
 *  돌아온 첫 화면이나 이름 칸이 없는 휴대폰에서는 소개 한 줄의 예시를 그대로 둔다 */
function paint() {
  const done = S.view === 'send' || S.view === 'sent', name = done ? S.sheet.name : S.view === 'open' && S.typed && firstName.offsetWidth ? firstName.value.trim() : '';
  cam.classList.toggle('blank', done);
  tent.replaceChildren(...(name ? [make('strong', 'plate', name.replace(/\n/g, ' '))] : card));
}

/* 카메라: 그 화면이 비워 둔 자리에 종이를 맞춘다. 값은 800x1000 바탕 위의 네모 */
const BOX = { all: [116, 46, 684, 922], talk: [118, 50, 676, 398], strip: [126, 418, 674, 682], tent: [210, 710, 678, 916] };
const phone = matchMedia('(max-width:560px),(max-width:1100px) and (orientation:portrait)');
/** 휴대폰 첫 화면에서 종이를 하나씩 고르는가. 키가 큰 휴대폰은 셋이 함께 보여 고르는 줄이 없다 */
const oneByOne = () => getComputedStyle($('.picks')).display !== 'none';
function aim(still) {
  const W = app.clientWidth, H = app.clientHeight, paperTone = app.dataset.tone === 'paper', head = $('.top').offsetHeight;
  // 종이가 이동하는 중에도 머리줄과 예시 영역 밖의 글은 가리지 않는다.
  let clipTop = head, clipBottom = 0;
  let box = S.view === 'ask' ? LIT[FIRST[S.at]] : S.view === 'send' ? 'tent' : 'all', r;
  if (!phone.matches) {
    const low = H < 600, side = box === 'all' ? 12 : low ? 20 : 48;
    r = { x: W / 2 + side, y: head, w: W / 2 - side * 2, h: H - head - (low ? 28 : 62) };
  } else if (paperTone) {
    const band = parseFloat(getComputedStyle(app, '::before').top) || 0;
    r = { x: 20, y: head + 4, w: W - 40, h: band - head - ($('.stage .made').offsetHeight ? 38 : 24) }; // 한 장, 붙이기, 고르기에서는 띠가 머리줄뿐이라 무대를 접는다
  } else {
    const w = $(`[data-v="${S.view}"] [data-window]`).getBoundingClientRect(), a = app.getBoundingClientRect();
    r = { x: 8, y: w.top - a.top + 14, w: W - 16, h: w.height - 28 };
    clipTop = Math.max(head, w.top - a.top);
    clipBottom = Math.max(0, a.bottom - w.bottom);
    if (S.view === 'open' && oneByOne()) box = S.look;
  }
  $('.stage').style.clipPath = `inset(${clipTop}px 0 ${clipBottom}px)`;
  if (r.h < 40) { cam.style.visibility = 'hidden'; return; }
  cam.style.visibility = '';
  const [x0, y0, x1, y1] = BOX[box] || BOX.all, k = Math.min(r.w / (x1 - x0), r.h / (y1 - y0), Math.max(1.3, H / 760));
  if (still) cam.classList.add('still');
  cam.style.transform = `translate(${(r.x + (r.w - (x1 - x0) * k) / 2 - x0 * k).toFixed(2)}px,${(r.y + (r.h - (y1 - y0) * k) / 2 - y0 * k).toFixed(2)}px) scale(${k.toFixed(4)})`;
  if (still) { cam.getBoundingClientRect(); requestAnimationFrame(() => cam.classList.remove('still')); }
}
/* 그 줄이 쓰이는 종이만 밝히고, 종이 위에서는 그 줄에서 나온 구절만 진하게 남긴다 */
function light(paper, line = '') {
  if (paper) cam.dataset.lit = paper; else delete cam.dataset.lit;
  let any = false;
  for (const e of $$('[data-l]', cam)) { const on = e.dataset.l === line; e.classList.toggle('ink', on); any ||= on; }
  cam.classList.toggle('pick', any);
}
/** 화면이 바뀌었을 때의 빛 */
function lamp() {
  const id = FIRST[S.at];
  if (S.view === 'ask') light(LIT[id], id);
  else light(S.view === 'send' ? 'tent' : S.view === 'open' && phone.matches && oneByOne() ? S.look : '');
}

/* ---- 이 기기에 두기 ---- */
let timer = 0, edits = {}, baseline = { ...S.sheet }; // 이 화면에서 고쳤고 아직 저장하지 않은 줄
function switched() {
  const now = space();
  if (now?.sheet === here?.sheet && now?.isolated === here?.isolated) return false;
  if (timer && here && !heldSheet(undefined, here)) holdSheet(S.sheet, undefined, here);
  clearTimeout(timer); timer = 0;
  app.hidden = true;
  location.reload();
  return true;
}
const tidy = (id, value) => cleanSheet({ [id]: value })[id] || '';
function keep() {
  clearTimeout(timer); timer = 0;
  if (switched()) return false;
  const now = putSheet({ sheet: S.sheet, edits, sent: S.sent, expected: here, baseline });
  S.saved = now.saved; S.sent = now.sent; told();
  if (now.saved) { edits = {}; baseline = { ...now.sheet }; follow(now.sheet); }
  return now.saved;
}
const later = () => { clearTimeout(timer); timer = setTimeout(keep, 350); };
addEventListener('pagehide', () => { if (timer) keep(); });
function edit(id, value) {
  const v = tidy(id, value);
  if (v === (S.sheet[id] || '')) return;
  if (id === 'name') shop.again = false;
  cancelSharing(id === 'name' || id === 'goods', true);
  if (v) S.sheet[id] = v; else delete S.sheet[id];
  edits[id] = v; later();
}
/** 다른 창에서 적거나 지운 줄을 이 화면에도 옮긴다. 이 화면에서 적고 있는 줄은 그대로다 */
function follow(sheet) {
  if (sameSheet(sheet, S.sheet)) { S.sheet = sheet; return; }
  cancelSharing(sheet.name !== S.sheet.name || sheet.goods !== S.sheet.goods || differentShop(sheet, S.sheet));
  if (S.view === 'send') sendErr.textContent = '적은 내용이 바뀌었습니다. 한 장을 다시 확인한 뒤 동의해 주세요.';
  S.sheet = sheet;
  if (S.view === 'open') drawOpen();
  if (S.view === 'ask' && tidy(FIRST[S.at], answer.value) !== (sheet[FIRST[S.at]] || '')) drawAsk();
  if (S.view === 'sheet') fillRows();
  if (S.view === 'clash') drawClash();
  if (S.view === 'sent') show('sheet', { push: false });
  paint();
}
function pull() {
  if (switched()) return;
  const now = loadSheet();
  if (!now && !wiped()) return; // 아직 저장한 적이 없거나 저장이 막혔다
  if (differentShop(now?.sheet, baseline) || !now) {
    clearTimeout(timer); timer = 0; edits = {}; S.before = null;
  }
  baseline = { ...now?.sheet };
  S.sent = now?.sent ?? null;
  follow(cleanSheet({ ...now?.sheet, ...edits }));
}
addEventListener('storage', e => {
  if (switched()) return;
  if (e.key === here?.sheet || e.key === null) pull();
  if (e.key === here?.sheet + ':details' || e.key === null) pullDetails();
});
addEventListener('pageshow', e => { if (e.persisted) { pull(); pullDetails(); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { pull(); pullDetails(); } });

/* ---- 화면 바꾸기 ---- */
let torn = false; // 다른 화면이 넘긴 한 장이 도중에 잘려 읽지 못했다
const TONE = { open: 'night', sent: 'night' };
const LOST = '적으신 한 장이 잘 갔는지 바로 확인되지 않았습니다. 내용은 화면에 그대로 있으니 다시 시도하거나 hello@synk.im으로 메일 주세요.', told_ = $('.told');
const CHANGED = '보내는 중에 내용이 바뀌어 고치기 전 한 장만 보냈고, 바뀐 내용은 아직 보내지 않았습니다.';
function reportLoss(el, note) {
  if (!note) { el.textContent = ''; return; }
  if (note === CHANGED) el.textContent = CHANGED;
  else {
    const address = 'hello@synk.im', [before, after] = LOST.split(address);
    const link = document.createElement('a');
    link.href = 'mailto:' + address;
    link.textContent = address;
    el.replaceChildren(before, link, after);
  }
  // 작은 화면에서 안내가 두세 줄 늘어도 다음에 누를 단추까지 보인다.
  if (el === sendErr) { const form = el.closest('form'); form.scrollTop = form.scrollHeight; }
}
/** 저장 여부와 앞 화면으로 간 사이에 생긴 전송 결과를 안내한다. */
function told() {
  for (const e of $$('[data-if]')) e.hidden = (e.dataset.if === 'saved') !== S.saved;
  const on = !!S.lost && S.view !== 'send', text = $('p', told_);
  if (told_.hidden === on || (on && text.textContent !== S.lost)) {
    told_.hidden = !on; reportLoss(text, on && S.lost);
  }
  app.style.setProperty('--told', on ? `${told_.offsetHeight}px` : '0px');
}
function show(view, { at = S.at, push = true, focus = true, still = false } = {}) {
  if (switched()) return;
  if (practice && (view === 'send' || view === 'sent')) view = 'sheet';
  const was = S.view, moved = was !== view || at !== S.at;
  S.view = view; S.at = Math.min(Math.max(at, 0), FIRST.length - 1);
  if (was !== view) S.typed = false;
  if (view !== 'paste') torn = false;
  holdSheet(view === 'clash' ? S.got : null, undefined, here);
  app.dataset.view = view; app.dataset.tone = TONE[view] || 'paper';
  for (const v of $$('.v')) v.hidden = v.dataset.v !== view;
  for (const b of $$('.top [data-when]')) b.hidden = !b.dataset.when.split(' ').includes(view);
  if (!here) $('[data-spaces]').hidden = true;
  ({ open: drawOpen, ask: drawAsk, sheet: drawSheet, paste: drawPaste, clash: drawClash, send: drawSend, sent: drawSent })[view]();
  legs(); paint(); lamp(); told();
  if (moved && view === 'sent') $('.v-sent .after').scrollTop = 0;
  if (push && moved) history.pushState(visitState(), ''); else history.replaceState(visitState(), '');
  aim(still);
  const v = $(`[data-v="${view}"]`);
  if (moved && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    const box = $('.card,.scroll', v) || v;
    box.animate([{ opacity: 0, transform: `translateY(${view === was && at < S.at ? -14 : 14}px)` }, { opacity: 1, transform: 'none' }], { duration: TONE[was] !== TONE[view] ? 620 : 340, delay: TONE[was] !== TONE[view] ? 160 : 0, fill: 'backwards', easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  if (focus) (view === 'ask' ? $('#answer') : view === 'paste' ? $('#pasted') : view === 'send' ? $('#email') : $('h1,h2', v))?.focus({ preventScroll: true });
}
addEventListener('popstate', e => {
  const st = e.state;
  if (!st) { history.replaceState(visitState(), ''); return; } // 주소의 # 뒤만 바뀌었다
  // 다 고른 뒤에 앞으로 가서 고르기 화면을 만나거나, 새로 고쳐 메일 주소를 잊은 뒤에 보낸 뒤 화면을 만나면 한 장으로 돌린다
  const stale = st.view === 'sent' && (!receipt || st.step !== receipt.step || S.sent?.at !== receipt.at || !sameSheet(receipt.sheet, S.sheet));
  show(st.view === 'clash' && !clashes().length || stale ? 'sheet' : st.view, { at: st.at, push: false });
});
$('.skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });
const back = () => history.back();

/* 받는 세 가지와 두 줄씩. 지나온 줄은 진한 막대로 차오르고, 지금 만드는 것의 이름이 굵다 */
function legs() {
  const nav = $(`[data-v="${S.view}"] .legs`);
  if (!nav) return;
  const here = S.view === 'ask' ? S.at : FIRST.length;
  nav.replaceChildren(...LEGS.map(([, name, ids]) => {
    const leg = make('div', 'leg');
    if (ids.includes(FIRST[here])) leg.classList.add('now');
    leg.append(...ids.map(id => {
      const i = FIRST.indexOf(id), b = make('button', i <= here ? 'on' : '');
      b.type = 'button'; b.setAttribute('aria-label', `${name}: ${LINE[id].label}`);
      if (i === here) b.setAttribute('aria-current', 'step');
      b.addEventListener('click', () => show('ask', { at: i }));
      return b;
    }), make('b', '', name));
    return leg;
  }));
}

/* 첫 화면 */
function drawOpen() {
  const old = countLines(S.sheet) > 0;
  $('[data-start]').textContent = old ? '이어서 적기' : '여섯 줄 적기';
  if (document.activeElement !== firstName) firstName.value = S.sheet.name || '';
  for (const b of $$('[data-look]')) b.setAttribute('aria-pressed', String(b.dataset.look === S.look));
}
for (const b of $$('[data-look]')) b.addEventListener('click', () => { S.look = b.dataset.look; drawOpen(); lamp(); aim(); });
firstName.addEventListener('input', () => { S.typed = true; edit('name', firstName.value); paint(); drawStart(); });
const drawStart = () => { $('[data-start]').textContent = countLines(S.sheet) > (S.sheet.name ? 1 : 0) ? '이어서 적기' : '여섯 줄 적기'; };
start.addEventListener('submit', e => {
  e.preventDefault();
  const next = FIRST.findIndex(id => !S.sheet[id]);
  next < 0 ? show('sheet') : show('ask', { at: next });
});

/* 한 줄씩 묻기 */
const answer = $('#answer'), askErr = $('#ask-err'), next = $('[data-next]'), count = $('[data-count]');
const fit = t => { if (!CSS.supports('field-sizing', 'content')) { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; } };
function dress() {
  const l = LINE[FIRST[S.at]], n = [...answer.value].length;
  answer.classList.toggle('long', n > (phone.matches ? 44 : 62) || answer.value.includes('\n'));
  count.hidden = n < l.max * .85; count.textContent = `${n.toLocaleString('ko-KR')} / ${l.max.toLocaleString('ko-KR')}`;
  const last = S.at === FIRST.length - 1, blank = !answer.value.trim();
  next.textContent = last ? (practice ? '연습한 글 보기' : '소개, 답장, 대본 받기') : blank && !NEED.includes(l.id) ? '건너뛰기' : '다음';
  next.classList.toggle('pale', blank && !last && !NEED.includes(l.id));
  fit(answer);
}
/** 보기 글의 짧은 토막(「그림 추가 5,000원」)이 줄 끝에서 갈라지지 않게 묶고, 긴 것이 둘이면 한 줄에 하나씩 놓는다 */
const together = s => {
  const parts = s.split(', ');
  return parts.map(x => (x.length < 16 ? x.replace(/ /g, '\u00a0') : x)).join(parts.length === 2 && s.length > 26 ? ',\n' : ', ');
};
function drawAsk() {
  const l = LINE[FIRST[S.at]];
  $('[data-nth]').textContent = NTH[S.at];
  $('[data-q-ask]').textContent = l.ask.replace(/ (?=점은)/g, '\u00a0').replace(/(꼭|추가) /g, '$1\u00a0'); // 「꼭 알릴 점은」, 「추가 비용은」이 줄 끝에서 갈라지지 않게
  answer.value = S.sheet[l.id] || ''; answer.placeholder = together(l.eg); answer.maxLength = l.max;
  answer.enterKeyHint = l.id === 'name' ? 'next' : 'enter';
  askErr.textContent = ''; answer.removeAttribute('aria-invalid');
  dress();
}
answer.addEventListener('input', () => { edit(FIRST[S.at], answer.value); askErr.textContent = ''; answer.removeAttribute('aria-invalid'); dress(); });
answer.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  if (FIRST[S.at] === 'name' || e.ctrlKey || e.metaKey) { e.preventDefault(); $('.v-ask .card').requestSubmit(); }
});
function lack() {
  const id = NEED.find(x => !S.sheet[x]);
  if (!id) return false;
  show('ask', { at: FIRST.indexOf(id) });
  askErr.textContent = '가게 이름과 파는 것은 꼭 적어야 합니다.'; answer.setAttribute('aria-invalid', 'true');
  return true;
}
$('.v-ask .card').addEventListener('submit', e => {
  e.preventDefault();
  const id = FIRST[S.at];
  if (NEED.includes(id) && !S.sheet[id]) { askErr.textContent = '가게 이름과 파는 것은 꼭 적어야 합니다.'; answer.setAttribute('aria-invalid', 'true'); answer.focus(); return; }
  if (S.at < FIRST.length - 1) show('ask', { at: S.at + 1 });
  else if (!lack()) show('send');
});

/* 이 기기의 가게, 지점, 프로젝트와 연습장. 바꿀 때는 입력 중인 메일, 동의, 되돌리기도 새로 시작한다. */
const spaces = $('.spaces'), choose = $('select', spaces), title = $('input', spaces), warning = $('p', spaces);
const kinds = { shop: '가게', branch: '지점', project: '프로젝트', practice: '연습장' };
const roomTitle = r => {
  if (!r?.label) return '기본 가게';
  if (r.assigned) return '맡은 ' + (r.assigned.project ? '프로젝트' : r.assigned.branch ? '지점' : '가게') + ' / ' + r.label;
  const parent = r.parent && here.rooms.find(x => x.id === r.parent);
  return (parent ? roomTitle(parent) + ' / ' : '') + kinds[r.kind] + ' / ' + r.label;
};
if (here) {
  $('summary', spaces).textContent = roomTitle(here) + ' 바꾸기';
  for (const room of here.rooms) choose.add(new Option(roomTitle(room), room.id, false, room.id === here.id));
  for (const [kind, label] of Object.entries(kinds)) {
    if ((practice || here.assigned) && (kind === 'branch' || kind === 'project')) continue;
    choose.add(new Option('새 ' + label + ' 만들기', kind));
  }
  const guide = () => {
    const kind = kinds[choose.value];
    title.hidden = !kind; title.required = !!kind;
    title.placeholder = (kind || '') + ' 이름';
    title.setAttribute('aria-label', title.placeholder);
    warning.textContent = (choose.value === 'practice' || here.rooms.some(r => r.id === choose.value && r.kind === 'practice'))
      ? '연습한 글은 이 기기에만 남고 문의로 보내지 않습니다.'
      : '이 기기의 업무실과 실습에서도 선택한 가게를 씁니다. 새로 만들면 빈 장에서 시작합니다.';
  };
  choose.addEventListener('change', guide);
  guide();
} else spaces.hidden = true;
$('[data-spaces]').addEventListener('click', () => { show('sheet'); spaces.open = true; choose.focus(); });
const details = $('.work-notes'), detailFields = workFields(here), detailMessage = $('p',details);
let onFile = readWork();
const detailValues = () => Object.fromEntries($$('input',details).map(el => [el.name,el.value]));
const detailChanged = () => Object.entries(detailValues()).some(([key,value]) => value.trim() !== (onFile?.[key] || ''));
function pullDetails() {
  if (details.hidden || switched()) return;
  const next = readWork(undefined,here);
  if (JSON.stringify(next) === JSON.stringify(onFile)) return;
  const dirty = detailChanged();
  if (dirty && next) {
    detailMessage.textContent = '다른 창에서 메모가 바뀌었습니다. 고치던 글을 복사한 뒤 다시 열어 주세요.';
    return;
  }
  for (const el of $$('input',details)) el.value = next?.[el.name] || '';
  onFile = next;
  detailMessage.textContent = next ? '다른 창에서 저장한 메모입니다.' :
    dirty ? '다른 창에서 이 메모를 지웠습니다. 고치던 글도 지웠습니다.' : '다른 창에서 이 메모를 지웠습니다.';
}
function saveDetails() {
  if (!writeWork(here,detailValues(),onFile)) {
    detailMessage.textContent = '다른 창에서 메모를 바꿨거나 저장할 수 없습니다. 적은 글을 복사한 뒤 다시 열어 주세요.';
    details.open = true;
    return false;
  }
  onFile = readWork();
  detailMessage.textContent = '이 업무에만 저장했습니다. 답장과 직원용 사본에는 들어가지 않습니다.';
  return true;
}
if (Object.keys(detailFields).length) {
  details.hidden = false;
  $('summary',details).textContent = detailFields.address ? '이 지점의 주소, 영업시간, 재고' : '이 프로젝트의 예산과 일정, 조건, 담당자';
  for (const [key,name] of Object.entries(detailFields)) {
    const label = make('label'), field = make('input');
    field.name = key; field.maxLength = 300; field.autocomplete = 'off'; field.value = onFile?.[key] || '';
    label.append(name,field); $('div',details).append(label);
  }
  $('form',details).addEventListener('submit', e => { e.preventDefault(); if (!switched()) saveDetails(); });
}
function changeRoom(select, note) {
  if (switched()) return;
  if (busy) { note.textContent = '보내기가 끝나면 바꿀 수 있습니다.'; return; }
  if (detailChanged() && !saveDetails()) { note.textContent = detailMessage.textContent; return; }
  if ((timer || Object.keys(edits).length) && !keep()) { note.textContent = '적은 글을 저장할 수 없어 그대로 두었습니다.'; return; }
  if (!select()) { note.textContent = '이름이 겹치거나 저장할 자리가 부족합니다. 다른 이름과 저장 공간을 확인해 주세요.'; return; }
  holdSheet(null, undefined, here);
  history.replaceState({ openRoom: space()?.sheet }, '');
  app.hidden = true;
  location.reload();
}
$('#switch-space').addEventListener('submit', e => {
  e.preventDefault();
  if (choose.value === here?.id) { spaces.open = false; return; }
  changeRoom(() => kinds[choose.value] ? addSpace(choose.value,title.value,undefined,null,null,here) : switchSpace(choose.value,undefined,here),warning);
});

/* 한 장 전체 */
const lines = $('.lines'), undo = $('[data-undo]'), wipe = $('.wipe');
const rows = LINES.map(l => {
  const row = make('label', 'ln'), name = make('span', '', l.label), t = make('textarea');
  t.rows = 1; t.maxLength = l.max; t.placeholder = l.ask;
  t.addEventListener('input', () => { edit(l.id, t.value); row.classList.toggle('on', !!S.sheet[l.id]); undo.hidden = !undoable().length; fit(t); });
  t.addEventListener('focus', () => light(LIT[l.id] || '', l.id));
  row.append(name, t);
  return { id: l.id, row, t };
});
lines.append(...rows.map(r => r.row));
lines.addEventListener('focusout', e => { if (!lines.contains(e.relatedTarget)) light(''); });
/** 화면에 적힌 글이 한 장과 다른 칸만 다시 채운다. 적고 있는 칸의 커서와 끝의 빈칸을 건드리지 않는다 */
function fillRows() {
  for (const r of rows) { if (tidy(r.id, r.t.value) !== (S.sheet[r.id] || '')) r.t.value = S.sheet[r.id] || ''; r.row.classList.toggle('on', !!S.sheet[r.id]); fit(r.t); }
  undo.hidden = !undoable().length;
}
/** 붙여서 바뀐 줄 가운데 그 뒤에 손대지 않은 줄. 붙인 뒤에 직접 적은 글은 되돌리지 않는다 */
const undoable = () => Object.keys(S.before || {}).filter(id => (S.sheet[id] || '') === S.before[id].now);
function drawSheet() {
  $('[data-send]').hidden = practice;
  $('.v-sheet [data-wallet]').hidden = practice;
  $('.v-sheet [data-copy]').hidden = practice;
  $('.handoff').hidden = practice || !!here?.assigned;
  $('.left').hidden = !S.left.length; $('.left p').textContent = some(S.left, 6, 80, '\n');
  fillRows(); wipe.hidden = true; $('[data-wipe-desk]').hidden = !fromDesk(); $('[data-sheet-note]').textContent = '';
}
$('[data-send]').addEventListener('click', () => { if (!lack()) show('send'); });
$('[data-wipe]').addEventListener('click', () => { wipe.hidden = false; $('[data-wipe-no]').focus(); wipe.scrollIntoView({ block: 'nearest' }); });
$('[data-wipe-no]').addEventListener('click', () => { wipe.hidden = true; $('[data-wipe]').focus(); });
$('[data-wipe-yes]').addEventListener('click', () => {
  if (switched()) return;
  if (here && !forgetSheet(undefined,here) && (S.saved || loadSheet() || onFile)) { $('[data-sheet-note]').textContent = '이 기기의 저장본을 지우지 못했습니다.'; return; }
  S.sheet = {}; baseline = {}; edits = {}; S.sent = null; S.before = null; S.got = null; S.left = []; S.lost = false; clearTimeout(timer); timer = 0;
  clearContact(); agree.checked = false;
  $('.handoff').open = false; $('.handoff div').replaceChildren();
  onFile = null; for (const el of $$('input',details)) el.value = '';
  details.open = false; detailMessage.textContent = ''; $('[data-staff]').checked = false;
  firstName.value = ''; pasted.value = ''; S.look = 'strip'; show('open');
});
undo.addEventListener('click', () => { const was = S.before; for (const id of undoable()) edit(id, was[id].was); S.before = null; S.left = []; keep(); drawSheet(); });

/* 글로 복사하기 */
const day = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const t = make('textarea', 'vh'); t.value = text; document.body.append(t); t.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch {}
  t.remove(); return ok;
}
const handoff = $('.handoff'), chosen = $('div', handoff), status = $('p', handoff);
function cancelSharing(identityChanged, editing = false) {
  agree.checked = false;
  if (identityChanged) { clearContact(editing); told(); }
  if (handoff.open) {
    handoff.open = false;
    chosen.replaceChildren();
    $('[data-staff]').checked = false;
  }
}
handoff.addEventListener('toggle', () => {
  status.textContent = '';
  chosen.replaceChildren();
  if (!handoff.open || practice || here?.assigned) return;
  for (const line of LINES.filter(l => S.sheet[l.id])) {
    const label = make('label'), box = make('input');
    box.type = 'checkbox'; box.value = line.id;
    label.append(box, line.label); chosen.append(label);
  }
  status.textContent = chosen.childElementCount ? '받는 분이 가게를 먼저 고른 뒤 미리 쓴 글에 붙여 넣습니다.' : '한 줄 이상 적어 주세요.';
});
$('[data-staff]').addEventListener('change', e => {
  status.textContent = e.target.checked ? '받는 분이 미리 쓴 글에 붙여 넣고 새 이름을 정하면 별도 사본으로 저장됩니다.' : '받는 분이 가게를 먼저 고른 뒤 미리 쓴 글에 붙여 넣습니다.';
});
$('button', handoff).addEventListener('click', async () => {
  if (practice || here?.assigned || switched()) return;
  const part = shareLines(S.sheet, $$('input:checked', chosen).map(el => el.value));
  if (!countLines(part)) { status.textContent = '넘길 항목을 골라 주세요.'; return; }
  if ($('[data-staff]').checked) {
    const memo = giveWork(here,S.sheet,Object.keys(part));
    status.textContent = memo && await copy(memo) ? '직원용 사본을 복사했습니다. 받을 분에게 직접 전달하세요.' : '사본을 만들거나 복사하지 못했습니다.';
    return;
  }
  status.textContent = await copy(sheetText(part)) ? '고른 항목만 복사했습니다.' : '복사하지 못했습니다.';
});
for (const b of $$('[data-copy]')) b.addEventListener('click', async () => {
  if (practice || switched()) return;
  const label = $('b', b) || b, was = b.dataset.was || (b.dataset.was = label.textContent);
  label.textContent = await copy(sheetText(S.sheet, { date: day() })) ? '복사했습니다' : '복사하지 못했습니다';
  clearTimeout(b.timer); b.timer = setTimeout(() => { label.textContent = was; }, 2600);
});
for (const b of $$('[data-wallet]')) b.addEventListener('click', async () => {
  if (practice || switched()) return;
  if (lack()) return;
  const label = $('b', b) || b, was = b.dataset.was || (b.dataset.was = label.textContent);
  if (timer) keep();
  if (switched() || lack()) return;
  const book = here ? orderBook(here,undefined,S.sheet) : undefined;
  const res = await downloadReplyWallet(S.sheet, { date: day(), from, book });
  if (!res.ok && !switched()) pull();
  label.textContent = res.ok ? (res.number ? '받았습니다 (' + res.number + ')' : '받았습니다') : '한 장을 다시 확인해 주세요';
  clearTimeout(b.timer); b.timer = setTimeout(() => { label.textContent = was; }, 2600);
});

/* 적어 둔 글 붙이기와, 다른 화면이 넘긴 한 장 */
const pasted = $('#pasted'), read = $('#paste-read'), take = $('[data-take]');
const listed = ids => LINES.filter(l => ids.includes(l.id)).map(l => l.label).join(', ');
/** 남은 글을 앞에서부터 몇 줄만, 긴 줄은 줄여서 */
const some = (left, most, long, gap = ', ') => left.slice(0, most).map(t => ([...t].length > long ? `${[...t].slice(0, long).join('').trim()}…` : t)).join(gap) + (left.length > most ? `${gap === '\n' ? gap : ' '}외 ${left.length - most}줄` : '');
/** 수업 활동지를 옮긴 글이다: 활동지에 인쇄된 묻는 말이 들어 있다. 사진에서 뽑은 글은 묻는 말 가운데서도 줄이 바뀐다 */
const fromPaper = text => { const tight = s => s.replace(/[^\p{L}\p{N}]/gu, ''), all = tight(text); return LINES.some(l => all.includes(tight(l.ask))); };
function look(left = []) {
  const staff = pasted.value.trim().startsWith(STAFF);
  $('.staff-title').hidden = !staff;
  take.textContent = staff ? '별도 사본으로 받기' : '다음';
  if (staff) {
    const memo = readHandoff(pasted.value);
    take.disabled = !memo || !here || practice;
    $('[data-destination]').textContent = '현재 가게는 그대로 두고 새 업무로 받습니다.';
    const known = memo && here?.rooms.some(r => r.assigned?.company === memo.scope.company);
    read.textContent = !memo ? '직원용 사본이 잘렸거나 바뀌었습니다. 전체를 다시 붙여 주세요.'
      : practice || !here ? '저장할 수 있는 가게에서 받아 주세요.'
      : (known ? '앞서 맡은 가게와 같은 사업체에서 온 사본입니다. ' : '') + '받을 항목은 ' + listed(Object.keys(memo.sheet)) + '입니다. 보낸 분의 원본은 열리지 않습니다.';
    return {};
  }
  $('[data-destination]').textContent = '받을 곳은 ' + roomTitle(here) + (S.sheet.name ? ' (' + S.sheet.name + ')' : '') + '입니다.';
  const got = readSheetText(pasted.value, left), ids = Object.keys(got), row = (head, text) => { const r = make('span'); r.append(`${head} `, make('span', '', text)); return r; };
  take.disabled = !ids.length;
  if (!ids.length && left[0]?.startsWith('연습용 한 장과')) { read.textContent=left[0]; return {}; }
  if (!practice && exerciseSheet(got)) {
    $('[data-destination]').textContent = '연습용 자료입니다. 지금 가게의 내용은 바뀌지 않습니다.';
    take.textContent = '새 연습장에 넣기';
  }
  read.replaceChildren(...(ids.length ? [row(`${HOW[ids.length - 1]} 줄을 읽었습니다.`, listed(ids)), ...(left.length ? [row('남은 글', some(left, 3, 30))] : [])] : left.length > 1 && fromPaper(pasted.value) ? ['답이 뒤로 몰려 어느 번호의 답인지 알 수 없습니다. 늘 쓰던 AI에 사진을 올려 「번호대로 옮겨 줘」라고 적고 받은 글을 붙이면 됩니다.'] : pasted.value.trim() ? ['채울 내용을 찾지 못했습니다. 한 줄씩 직접 적을 수 있습니다.'] : torn ? ['도중에 글이 잘려 읽지 못했으니 적어 둔 글을 복사해 이 칸에 붙이면 됩니다.'] : []));
  return got;
}
pasted.addEventListener('input', () => look());
const drawPaste = () => look();
$('.v-paste .card').addEventListener('submit', e => {
  e.preventDefault();
  const left = [], got = look(left);
  if (take.disabled) return;
  if (pasted.value.trim().startsWith(STAFF)) {
    const name = $('.staff-title input');
    if (!name.value.trim()) { read.textContent = '받은 업무를 구분할 이름을 적어 주세요.'; name.focus(); return; }
    return changeRoom(() => takeWork(pasted.value,name.value,undefined,here),read);
  }
  if (!practice && exerciseSheet(got)) {
    let label = got.name, n = 1;
    while (here?.rooms.some(r => r.kind === 'practice' && r.label === label)) label = got.name.slice(0,70) + ' ' + (++n);
    return changeRoom(() => addSpace('practice',label,undefined,got,null,here),read);
  }
  if (countLines(got)) receive(got, undefined, left);
});
/** 새로 들어온 한 장: 빈 줄은 채우고, 이미 다른 글이 있는 줄은 고르게 한다. 고르는 동안에는 적힌 글을 건드리지 않아, 이전으로 나가면 받기 전 그대로다 */
function receive(got, opt, left = [], review = false) {
  S.got = cleanSheet(got); S.left = left; S.picked = {};
  (review || clashes().length) ? show('clash', opt) : settle(opt);
}
const clashes = () => (S.got ? mergeSheet(S.sheet, S.got).clash : []);
function settle(opt) {
  if (switched()) return;
  const old = { ...S.sheet }, m = mergeSheet(old, S.got), put = m.filled.map(id => [id, m.sheet[id]]);
  if (m.separate) {
    if (S.picked[m.clash[0].id] === 'theirs') {
      const label = m.clash[0].id === 'name' ? S.got.name : S.got.goods.slice(0,80);
      changeRoom(() => addSpace(practice ? 'practice' : 'shop',label,undefined,S.got,null,here), $('[data-clash-note]'));
      return;
    }
    S.got = null; S.left = []; show('sheet', opt);
    return;
  }
  for (const { id, theirs } of m.clash) if (S.picked[id] === 'theirs') put.push([id, theirs]);
  S.before = countLines(old) ? Object.fromEntries(put.map(([id, now]) => [id, { was: old[id] || '', now }])) : null; S.got = null;
  for (const [id, v] of put) edit(id, v);
  pasted.value = '';
  keep(); show('sheet', opt);
  if (!m.clash.length && m.filled.length) $('[data-sheet-note]').textContent = `${HOW[m.filled.length - 1]} 줄을 채웠습니다.`;
}
const pairs = $('.pairs');
function drawClash() {
  const { separate, clash, filled } = mergeSheet(S.sheet, S.got);
  $('#t-clash').textContent = clash.length ? '이미 적힌 내용과 다릅니다' : '받은 글을 확인해 주세요';
  $('[data-settle]').textContent = clash.length ? '다음' : '이 가게로 받기';
  $('[data-clash-note]').textContent = separate ? (clash[0].id === 'name' ? '가게 이름이 달라 한 줄도 섞지 않았습니다.' : '상품이 달라 가격과 조건을 따로 두었습니다.')
    : filled.length ? roomTitle(here) + '에 채울 항목은 ' + listed(filled) + '입니다.' : '';
  pairs.replaceChildren(...clashes().map(({ id, mine, theirs }) => {
    const f = make('fieldset', 'pair');
    f.append(make('legend', '', LINE[id].label), ...[['mine', separate ? '지금 가게 유지' : '지금 적힌 글', mine], ['theirs', separate ? (practice ? '새 연습장으로 받기' : '새 가게로 받기') : '새로 넣은 글', theirs]].map(([k, name, text]) => {
      const row = make('label'), r = make('input'), cell = make('p', '', text);
      r.type = 'radio'; r.name = `pick-${id}`; r.value = k; r.checked = (S.picked[id] || 'mine') === k;
      r.addEventListener('change', () => { S.picked[id] = k; });
      const tag = make('span'); tag.append(r, name);
      row.append(tag, cell);
      return row;
    }));
    return f;
  }));
  if (!clash.length) {
    for (const id of filled) pairs.append(make('p', 'lead', LINE[id].label + ' / ' + S.got[id]));
  }
}
$('[data-settle]').addEventListener('click', () => settle({ push: false }));

/* 보내기 */
const email = $('#email'), agree = $('#agree'), sendErr = $('#send-err'), fire = $('[data-fire]');
let busy = false;
function drawSend() { email.value = S.email; reportLoss(sendErr, S.lost); S.lost = false; for (const e of [email, agree]) e.removeAttribute('aria-invalid'); }
email.addEventListener('input', () => { S.email = email.value; sendErr.textContent = ''; email.removeAttribute('aria-invalid'); });
agree.addEventListener('change', () => { sendErr.textContent = ''; agree.removeAttribute('aria-invalid'); });
$('.v-send .card').addEventListener('submit', async e => {
  e.preventDefault();
  if (busy || practice || switched()) return;
  // 다른 창에서 수정한 직후 저장소 알림보다 전송 버튼이 먼저 눌릴 수 있다.
  if (!timer && !Object.keys(edits).length && S.saved) {
    const now = loadSheet();
    // 한 장을 처음 여는 분은 저장본 없이 업무실에서 가져온 그대로 보낼 수 있다.
    const expected = now?.sheet ?? (!wiped() && fromDesk()) ?? {};
    if (!sameSheet(expected,S.sheet)) {
      cancelSharing(true); pull();
      sendErr.textContent = '저장한 글이 바뀌었습니다. 한 장을 다시 확인한 뒤 동의해 주세요.';
      return;
    }
  }
  const put = { sheet: { ...S.sheet }, email: email.value.trim(), agree: agree.checked, from, sns, again: !!(S.sent || shop.again), separate: !!here?.isolated }, wrong = check(put);
  if (wrong === 'need') { lack(); return; }
  if (wrong === 'practice') { sendErr.textContent = '연습용 가게는 문의로 보낼 수 없습니다. 연습장에 붙여 넣어 주세요.'; return; }
  if (wrong) {
    const at = wrong === 'email' ? email : agree;
    sendErr.textContent = wrong === 'email' ? '메일 주소를 바르게 적어야 합니다.' : '동의 항목을 눌러야 보낼 수 있습니다.';
    at.setAttribute('aria-invalid', 'true'); at.focus(); return;
  }
  // 두 창의 전송 순서는 응답이 도착한 때가 아니라 보내기를 누른 때로 정한다.
  const sending = shop, at = Math.max(Date.now(), (S.sent?.at ?? 0) + 1);
  busy = true; fire.setAttribute('aria-disabled', 'true'); fire.textContent = '보내고 있습니다'; sendErr.textContent = '';
  email.readOnly = agree.disabled = true;
  let ok;
  try { ok = await send(put); }
  finally {
    email.readOnly = agree.disabled = busy = false;
    fire.removeAttribute('aria-disabled'); fire.textContent = '보내기';
  }
  if (switched() || sending !== shop) return;
  if (S.saved) pull();
  if (sending !== shop || !countLines(S.sheet) || S.sent?.at >= at) return;
  // 같은 화면에서 메뉴를 고치는 동안에는 결과만 알린다. 앞서 보낸 내용과
  // 주소를 다른 상품의 저장본에 붙이지 않는다.
  const changed = differentShop(put.sheet, S.sheet);
  if (changed) {
    if (!put.sheet.name || put.sheet.name !== S.sheet.name || put.sheet.goods === S.sheet.goods ||
        differentShop({ ...put.sheet, goods: S.sheet.goods }, S.sheet)) return;
    if (ok) shop.again = true;
  }
  const sent = { at, sheet: put.sheet };
  if (ok && !changed) {
    agree.checked = false; S.sent = sent; keep();
    if (sending !== shop || S.sent?.at > at) return;
  }
  if (!ok || !sameSheet(put.sheet, S.sheet)) {
    const note = ok ? CHANGED : LOST;
    if (S.view === 'send') reportLoss(sendErr, note);
    else { S.lost = note; told(); aim(true); }
    return;
  }
  S.left = []; S.email = put.email;
  receipt = { ...sent, email: put.email, step: performance.timeOrigin + '/' + ++step };
  show('sent', { push: false });
});
/** 광고를 맡기실 분은 같은 한 장을 들고 PULSE 의뢰서로 간다. 새 의뢰를 받기 시작하는 때부터 보인다 */
const toPulse = $('[data-pulse]'), PULSE = toPulse.href, PULSE_OPENS = Date.parse('2027-01-04T00:00:00+09:00');
/** 솔리오는 Windows용 PC 앱만 웹에서 넘긴 한 장을 받는다(desktop/src/solio-launch.cjs의 solioFill). 주소에 다 실리지 않는 긴 글은 복사해 드리고 앱만 연다 */
const toSolio = $('[data-solio]'), solioSays = $('[data-solio-says]'), toWallet = $('.v-sent [data-wallet]'), SOLIO = toSolio.href, SOLIO_MAX = 2048;
const onWin = /^Win/.test(navigator.platform);
toSolio.hidden = !onWin;
if (toWallet) toWallet.hidden = onWin;
toSolio.addEventListener('click', async () => {
  const text = toSolio.href === SOLIO ? await copy(sheetText(S.sheet, { date: day() })) ? '글이 길어 복사해 두었으니 솔리오에 붙여 넣으면 됩니다.' : '복사하지 못했습니다.' : '솔리오를 먼저 설치해야 바로 열립니다.';
  $('span', solioSays).textContent = text; solioSays.hidden = false; solioSays.scrollIntoView({ block: 'nearest' });
});
function drawSent() {
  $('[data-sent-to]').textContent = receipt.email;
  const sheet = S.sheet; toPulse.hidden = Date.now() < PULSE_OPENS; toSolio.href = SOLIO; solioSays.hidden = true;
  packSheet(sheet).then(code => {
    if (sheet !== S.sheet) return;
    toPulse.href = `${PULSE}#sheet=${code}` + (here?.isolated ? '&separate=1' : '');
    const to = `synk-solio:sheet?s=${code}`; if (to.length <= SOLIO_MAX) toSolio.href = to;
  });
}
$('[data-again]').addEventListener('click', () => show('sheet'));

/* 이전, 머리줄 */
for (const b of $$('[data-back]')) b.addEventListener('click', back);
for (const b of $$('[data-go]')) b.addEventListener('click', () => { if (S.view !== b.dataset.go) show(b.dataset.go); });

/* 자판이 올라오면 남은 높이에 맞춘다 */
const vv = window.visualViewport;
const size = () => {
  // 두 손가락으로 키운 동안에는 그대로 둔다. 자판 때문에 줄어든 때만 맞춘다
  if (vv && vv.scale < 1.01) for (const [k, v] of [['--vh', vv.height], ['--vt', vv.offsetTop]]) document.documentElement.style.setProperty(k, `${Math.round(v)}px`);
  app.toggleAttribute('data-low', phone.matches && app.clientHeight < 520);
  if (S.view === 'open') lamp(); // 높이만 바뀌어도 예시를 하나씩 고르는 줄이 나타나거나 사라진다.
  aim(true);
};
vv?.addEventListener('resize', size); vv?.addEventListener('scroll', size); addEventListener('resize', size); phone.addEventListener('change', () => { paint(); lamp(); aim(true); });

/* 시작 */
/** 주소에 실려 온 한 장. 실린 것이 없으면 undefined, 도중에 잘려 읽지 못했으면 null */
async function carried() {
  const code = /^#sheet=([\w-]*)/.exec(location.hash)?.[1]; // 옮기다 뒤에 붙은 마침표나 빈칸은 지나친다
  if (code === undefined) return undefined;
  history.replaceState(visitState(), '', location.pathname + location.search);
  return unpackSheet(code);
}
function welcome(sheet, opt) {
  if (sheet === null) { torn = true; show('paste', opt); }
  else if (!practice && exerciseSheet(sheet)) { pasted.value = sheetText(sheet); show('paste', opt); }
  // 링크만 열어서는 빈칸에도 쓰지 않는다. 사용자가 붙여 넣은 글과 달리 어디서 온 링크인지 알 수 없다.
  else if (sheet && !sameSheet(sheet, S.sheet)) receive(sheet, opt, [], true);
}
const come = await carried(), held = heldSheet(undefined, here);
if (!switched()) {
  size();
  const opened = here && history.state?.openRoom === here.sheet;
  show(opened ? 'sheet' : 'open', { push: false, focus: false, still: true });
  welcome(come === undefined ? held ?? undefined : come, { focus: false });
}
addEventListener('hashchange', async () => welcome(await carried()));
document.fonts?.ready.then(() => { aim(true); cam.classList.add('set'); });
