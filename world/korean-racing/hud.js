// 레이스 화면(3D 해안도로 위)을 그린다 — 문제 카드, 차선 답 꼬리표, 정답 글자, 화면 읽기 안내.
// 언제 무엇을 보일지(흐름·판정)는 app.js가 정하고, 여기서는 종이 카드와 펠트 꼬리표에 글을 얹기만 한다.
import { $, el, esc, fitText } from './kit/lab.mjs';
import { ko, koIn } from './kit/ko.mjs';

const card = () => $('#question');
const lanes = () => $('#lane-choices');

/** 화면 읽기 프로그램에 한 줄 알린다(같은 글도 다시 읽히게 비웠다가 넣는다). */
export function announce(...parts) {
  const live = $('#sr-live');
  if (!live) return;
  live.textContent = '';
  requestAnimationFrame(() => { live.replaceChildren(...parts); });
}

/* ── 문제 카드: 듣기(listening) → 고르기(choose) → 답(answer). 기울이지 않는 종이 카드 ── */
let answerTimer = 0, captioned = null;
/** korean: ask 안에서 브라우저가 번역하지 않게 묶을 한국어(묻는 문장이나 낱말). 둘레의 안내는 번역된다. captionWord: 안내로 시작하는 자막이면 그 끝에 오는 낱말. 없으면 자막이 통째로 한국어 문제다. */
export function showQuestion({ phase, tag, ask, korean = null, passage = null, caption = null, captionWord = null, help = '', expanded = false }) {
  clearTimeout(answerTimer);
  const box = card();
  box.hidden = false;
  box.dataset.phase = phase;
  delete box.dataset.result;
  $('#feedback-continue').hidden = true;
  $('#q-tag').textContent = tag;
  if (korean) { const [before, after = ''] = ask.split(korean); $('#prompt').replaceChildren(before, ko(korean), after); } else $('#prompt').textContent = ask;
  if (passage || caption) box.dataset.open = passage ? 'text' : 'caption'; else delete box.dataset.open;   // 카드가 차선 꼬리표를 덮지 않게 줄이는 모양 규칙이 읽는다(style.css)
  const text = $('#question-passage'), said = $('#voice-caption');
  text.hidden = !passage;
  if (passage && text.textContent !== passage) { text.textContent = passage; text.scrollTop = 0; }
  said.hidden = !caption;
  if (caption && captioned !== caption) {   // 번역되면 화면 글이 달라진다. 마지막에 넣은 자막과 견줘야 같은 자막을 되풀이해 넣지 않는다
    const at = captionWord ? Math.max(0, caption.lastIndexOf(captionWord)) : 0;
    captioned = caption; said.replaceChildren(caption.slice(0, at), ko(caption.slice(at))); said.scrollTop = 0;
  }
  $('#question-help').textContent = help;
  const toggle = $('#question-toggle');
  toggle.hidden = false;
  toggle.textContent = expanded ? '접기' : '글로 보기';
  toggle.setAttribute('aria-expanded', String(expanded));
  markMore();
}

/** 펼친 글이나 자막이 카드에 다 들어가지 않으면(낮은 화면의 긴 글) 아래 끝을 옅게 해 더 있음을 알리고, 끝까지 밀면 거둔다. 8px 안쪽은 글이 아니라 여백만 넘친 것이다. */
let textWatch = null;
function markMore() {
  const texts = [$('#question-passage'), $('#voice-caption')];
  if (!textWatch && globalThis.ResizeObserver) { textWatch = new ResizeObserver(markMore); for (const node of texts) { textWatch.observe(node); node.addEventListener('scroll', markMore, { passive: true }); } }
  for (const node of texts) node.classList.toggle('more', node.scrollTop + node.clientHeight < node.scrollHeight - 8);
}

/** 판정 뒤: 맞으면 펠트 체크와 ‘맞았어요!’, 틀리면 종이 쪽지에 정답과 이유(빨간 X는 쓰지 않는다). 잠시 뒤 접는다. korean: why 안에서 번역하지 않을 말(고른 답, 지문). */
export function answerQuestion({ ok, word, why = '', korean = [], hold = 4200 }) {
  const box = card();
  box.hidden = false;
  box.dataset.phase = 'answer';
  delete box.dataset.open;
  box.dataset.result = ok ? 'ok' : 'miss';
  box.classList.remove('narrating');
  $('#question-toggle').hidden = true;
  $('#prompt').innerHTML = ok ? `맞았어요! <span translate="no">${esc(word)}</span>` : `정답: <b translate="no">${esc(word)}</b>`;
  $('#question-passage').hidden = true;
  $('#voice-caption').hidden = true;
  $('#question-help').replaceChildren(...koIn(why, ...korean));
  clearTimeout(answerTimer);
  if (hold !== null) answerTimer = setTimeout(hideQuestion, hold);
  announce(`${ok ? '맞았어요' : '정답은'} `, ko(word), '. ', ...koIn(why, ...korean));
}

export function hideQuestion() {
  clearTimeout(answerTimer);
  const box = card();
  box.hidden = true;
  $('#feedback-continue').hidden = true;
  box.dataset.phase = 'idle';
  delete box.dataset.open;
  delete box.dataset.result;
  box.classList.remove('narrating');
}

/* ── 차선 답 꼬리표: 크림 펠트 쿠션 셋(화면 왼쪽·가운데·오른쪽). 누르면 그 길을 고른다 ── */
let laneHold = 0, pendingLanes = null;
const DIRECTIONS = ['왼쪽 길', '가운데 길', '오른쪽 길'];

/** list는 화면 순서의 [{id, text}] 셋. 앞 문제의 판정 표시가 남아 있으면 그 표시가 끝난 뒤에 바꾼다. */
export function setLanes(list, { picture = false, onPick } = {}) {
  const render = () => {
    const box = lanes();
    box.hidden = true;
    box.classList.remove('judged');
    box.replaceChildren(...list.map(({ id, text }, i) => {
      const button = el('button', `lane-tag${picture ? ' picture' : ''}`);
      button.type = 'button';
      button.dataset.word = id;
      const dir = el('span', 'dir', DIRECTIONS[i]), say = el('span', 'say', text); say.setAttribute('translate', 'no');
      dir.id = `lane-dir-${i}`; say.id = `lane-say-${i}`;
      button.setAttribute('aria-labelledby', `${dir.id} ${say.id}`);   // aria-label로 적으면 크롬 번역이 안쪽의 길 이름을 번역하지 않는다
      button.append(dir, say);
      button.addEventListener('click', () => onPick?.(id, button));
      return button;
    }));
  };
  if (laneHold) pendingLanes = render;
  else render();
}

/** 새 문제가 나오면 앞 문제의 판정 표시를 바로 거두고 새 꼬리표를 보인다. */
export function showLanes() {
  if (laneHold) endHold();
  const box = lanes();
  if (!box.children.length) return;
  box.hidden = false;
  fitLanes();
}
function endHold() {
  clearTimeout(laneHold);
  laneHold = 0;
  const box = lanes();
  box.hidden = true;
  box.classList.remove('judged');
  const next = pendingLanes;
  pendingLanes = null;
  next?.();
}

/** 고른 길에 크림 칼선, 맞는 길에 펠트 체크를 잠깐 남긴다. */
export function markLanes(chosenId, answerId, hold = 2200) {
  const box = lanes();
  box.classList.add('judged');
  for (const tag of box.children) {
    tag.classList.toggle('chosen', tag.dataset.word === chosenId);
    tag.classList.toggle('right', tag.dataset.word === answerId);
  }
  clearTimeout(laneHold);
  laneHold = setTimeout(endHold, hold);
}

export function chooseLane(id) {
  for (const tag of lanes().children) tag.classList.toggle('chosen', tag.dataset.word === id);
}

export function resetLanes() {
  clearTimeout(laneHold);
  laneHold = 0;
  pendingLanes = null;
  const box = lanes();
  box.hidden = true;
  box.classList.remove('judged');
  box.replaceChildren();
}

/** 긴 답(‘다음 주 수요일까지 돌려줘요’)은 두 줄로 고르게 접고, 그래도 넘치면 그 꼬리표만 글자를 줄인다(키트 fitText). */
export function fitLanes() {
  for (const tag of lanes().children) {
    const say = tag.querySelector('.say');
    if (say && !tag.classList.contains('picture')) fitText(say, { maxLines: 2, minPx: 11, commaBreak: false });
  }
}

/* ── 정답 글자: 차 위로 잠깐 떠올랐다 사라진다(움직임 줄이기에서는 제자리에서 보였다 사라진다) ── */
export function pop(text, combo = 1) {
  const node = $('#pop');
  node.textContent = text;
  node.hidden = false;
  node.dataset.tier = combo >= 6 ? '3' : combo >= 3 ? '2' : '1';
  node.classList.remove('go');
  void node.offsetWidth;
  node.classList.add('go');
  clearTimeout(pop.timer);
  pop.timer = setTimeout(() => { node.hidden = true; }, 900);
}

export function clearPop() {
  clearTimeout(pop.timer);
  $('#pop').hidden = true;
}
