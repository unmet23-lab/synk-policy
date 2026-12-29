/* 솔리오 소개의 맡기기 칸(.care): 신청을 받아 ask.mjs로 보낸다.
 * 원본: SYNK-appsscript/experiences/synk-home-v2/public/shift/solio/care.mjs (공개 주소 https://synk.im/shift/solio/)
 * 넣은 값은 이 화면의 기억에만 있고, 신청할 때만 보낸다. */
import { ask, check, fromKey, snsFrom } from './ask.mjs?v=14dc8defa62c';

const $ = (s, el = document) => el.querySelector(s);

/* 긴 글은 칸 안에 들어오게 글자를 줄이되 읽히는 크기에서 멈춘다. 16px보다 작은 칸을 누르면 아이폰이 화면을 키운다.
   여러 줄을 적는 칸은 거기서부터 줄을 바꾸고, 한 줄 칸은 칸 안에서 밀린다 */
const pen = document.createElement('canvas').getContext('2d');
const wide = (text, el, weight) => { const c = getComputedStyle(el); pen.font = `${weight || c.fontWeight} 100px ${c.fontFamily}`; const g = parseFloat(c.letterSpacing) / parseFloat(c.fontSize) || 0; return pen.measureText(text).width + [...text].length * g * 100; };
// 휴대폰에서 글자를 키워 두면 셈보다 넓게 그려진다. 한 줄 칸은 그려진 폭을 재서 넘친 만큼 더 줄여 끝자리까지 보인다
const trim = (input) => {
  const row = input.closest('.q-v'), k = input.clientWidth / input.scrollWidth;
  if (document.documentElement.classList.contains('big') && k < 0.995) row.style.setProperty('--s', Math.max(0.3, row.style.getPropertyValue('--s') * k * 0.985).toFixed(3));
};
const fitRow = (input) => {
  const row = input.closest('.q-v'), tag = $('.q-fact', row), c = getComputedStyle(row), lines = input.tagName === 'TEXTAREA';
  if (!row.clientWidth) return; // 숨어 있는 동안에는 폭이 0이라 잴 수 없다
  row.style.setProperty('--s', 1);
  const size = parseFloat(getComputedStyle(input).fontSize), room = row.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) - (tag ? tag.offsetWidth : 0) - parseFloat(c.columnGap || 0) - 6;
  const need = wide(input.value || input.placeholder, input, input.value ? 800 : 300) * size / 100;
  const least = Math.max(lines ? 18 : 16, size * (lines ? 0.36 : 0.34)) / size;
  row.style.setProperty('--s', Math.max(least, Math.min(1, room / need)).toFixed(3));
  if (!lines) return trim(input);
  input.style.height = ''; row.classList.remove('long');
  if (input.scrollHeight > input.clientHeight * 1.5) { row.classList.add('long'); input.style.height = `${input.scrollHeight}px`; }
};

const care = $('.care'), send = $('.q-ask-in', care), got = $('.q-got', care), err = $('#care-err', care);
const mail = $('#ask-email', send), memo = $('#ask-memo', send), agree = $('#ask-agree', send), fire = $('.q-fire', send), note = $('[data-after]', send);
const NOTE = note.textContent, FIRE = fire.textContent, FAIL = ['신청이 잘 갔는지 바로 확인되지 않았습니다. 적으신 내용은 화면에 그대로 있으니 다시 시도하거나 ', 'hello@synk.im', '으로 메일 주세요.'];
const from = fromKey(location.search), opened = Date.now();
if (from && from !== 'solio') {
  for (const a of document.querySelectorAll('a[href^="/reserve/solio/"]')) {
    const u = new URL(a.getAttribute('href'), location.origin);
    u.searchParams.set('from', from);
    a.setAttribute('href', u.pathname + u.search + u.hash);
  }
}
let busy = false, again = false, before = '';
send.noValidate = true; // 스크립트가 안 뜬 때는 브라우저가 이메일과 동의를 확인하고, 뜬 뒤에는 칸 옆에 우리 글로 알린다
for (const t of ['pointerdown', 'focusin']) send.addEventListener(t, () => care.classList.add('used'), { once: true, passive: true });
// 고칠 것은 그 칸 옆에 적는다. 화면이 밀리지 않는다
const tell = (el, text) => { const tag = $('.q-fact', el.closest('.q-v')); tag.dataset.name ||= tag.textContent; tag.textContent = text || tag.dataset.name; el.closest('.q-v').classList.toggle('bad', !!text); el.toggleAttribute('aria-invalid', !!text); if (text) el.setAttribute('aria-invalid', 'true'); err.textContent = text; fitRow(el); };
// 동의와 보내기의 일은 단추 바로 위 한 줄에 적는다
const warn = (...x) => { note.replaceChildren(...(x.length ? x : [NOTE])); note.classList.toggle('bad', x.length > 0); err.textContent = note.classList.contains('bad') ? note.textContent : ''; };
const calm = () => { if (mail.closest('.q-v').classList.contains('bad')) tell(mail, ''); agree.closest('.q-yes').classList.remove('bad'); agree.removeAttribute('aria-invalid'); if (note.classList.contains('bad')) warn(); };
// 결과를 확인할 수 없어 메일을 여는 경우에는 지금 적힌 업무를 담는다.
const letter = () => { const x = $('a', note), m = memo.value.trim(); if (x) x.href = `mailto:${FAIL[1]}?subject=${encodeURIComponent('솔리오 맞춤 설정 상담')}${m ? `&body=${encodeURIComponent(`맡길 주문 업무: ${m}`)}` : ''}`; };
for (const el of [mail, memo]) {
  const mark = () => { el.closest('.q-v').classList.toggle('set', !!el.value.trim()); fitRow(el); };
  el.addEventListener('input', () => { if (el === mail) calm(); else letter(); mark(); });
}
agree.addEventListener('change', calm);
send.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  calm();
  const put = { email: mail.value.trim(), memo: memo.value.trim(), agree: agree.checked, from, sns: snsFrom(), again, before };
  const wrong = check({ ...put, openedAt: opened, now: Date.now() });
  if (wrong === 'empty' || wrong === 'email') { tell(mail, wrong === 'empty' ? '이메일을 입력해야 합니다.' : '이메일 형식을 확인해야 합니다.'); mail.focus(); return; }
  if (wrong === 'agree') { warn('개인정보 이용에 동의해야 합니다.'); agree.closest('.q-yes').classList.add('bad'); agree.setAttribute('aria-invalid', 'true'); agree.focus(); return; }
  if (wrong) { warn('잠시 뒤에 다시 눌러 주세요.'); return; }
  busy = true; fire.setAttribute('aria-disabled', 'true'); fire.textContent = '보내는 중';
  mail.readOnly = memo.readOnly = agree.disabled = true;
  let ok;
  try { ok = await ask(put); }
  finally { mail.readOnly = memo.readOnly = agree.disabled = false; }
  busy = false; fire.removeAttribute('aria-disabled'); fire.textContent = FIRE;
  if (!ok) {
    const x = document.createElement('a');
    x.textContent = FAIL[1];
    warn(FAIL[0], x, FAIL[2]); letter();
    if (fire.getBoundingClientRect().bottom > innerHeight) fire.scrollIntoView({ block: 'nearest', behavior: 'instant' });
    return;
  }
  before = put.email;
  for (const k of ['email', 'memo']) { const dd = $(`[data-g="${k}"]`, got); dd.textContent = put[k]; dd.parentNode.hidden = !put[k]; }
  send.style.display = 'none'; got.hidden = false; got.focus({ preventScroll: true });
  if (got.getBoundingClientRect().top < 0) got.scrollIntoView({ block: 'start' });
  care.dispatchEvent(new CustomEvent('solio:asked', { bubbles: true }));
});
// 고쳐서 다시 보낸다. 동의는 그때 다시 받는다
const settle = () => { for (const el of [mail, memo]) fitRow(el); };
$('.q-again', got).addEventListener('click', () => { again = true; agree.checked = false; got.hidden = true; send.style.display = ''; settle(); mail.focus({ preventScroll: true }); });

settle();
document.fonts?.ready.then(settle);
// 시작하는 날을 넘겨 열어 둔 화면도 그 시각이 되면 신청을 받는다. 1분마다, 그리고 다시 볼 때 확인한다
const soon = $('.q-soon', care);
if (soon) {
  const day = Date.parse(soon.dataset.until);
  const open = () => {
    if (Date.now() < day) return;
    clearInterval(watch); removeEventListener('pageshow', open); document.removeEventListener('visibilitychange', open);
    for (const el of document.querySelectorAll('[data-until]')) el.remove();
    for (const el of document.querySelectorAll('[data-from]')) el.hidden = false;
    settle();
  };
  const watch = setInterval(open, 60000);
  addEventListener('pageshow', open); document.addEventListener('visibilitychange', open);
}
let rest = 0; addEventListener('resize', () => { clearTimeout(rest); rest = setTimeout(settle, 80); });
