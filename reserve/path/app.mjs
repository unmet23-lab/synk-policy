/* SYNK PATH 사전예약: 화면 동작.
 * 원본: SYNK-appsscript/experiences/path-reserve/app.mjs (공개 주소 https://synk.im/reserve/path/)
 * 하는 일: 화면 언어 고르기(?lang, 없으면 기기 언어가 한국어면 한국어, 아니면 영어), 들어온 곳(?from), 사전예약 보내기.
 * 보내기: 홈페이지 문의 구글 폼(copy.mjs FORM)의 formResponse에 바로 보낸다(no-cors라 응답을 못 읽는다. 요청이 끝나면 접수로 본다).
 * 문의 내용(받는 쪽 website-inquiry-registration.mjs의 app-reserve가 이 꼴만 사전예약으로 센다):
 *   [SYNK 사전예약]
 *   관심: 유학 · 취업
 *   들어온 곳: <from> · 화면 언어 한국어|영어
 *   다시 등록: ...   (이메일을 고쳐 다시 보낸 때만)
 * 기록: 이 기기에는 아무것도 남기지 않는다.
 */
import { FORM, INTERESTS, LANGS, COPY } from './copy.mjs?v=2027e77cbe9a';

export const PUBLIC_URL = 'https://synk.im/reserve/path/';
export const DEFAULT_FROM = 'path-reserve';
export const MIN_FILL_MS = 2000;
// 받는 쪽 관심 줄의 구분 글자(화면에는 쓰지 않는다).
const JOIN = ' · ';

/** 화면 언어: ?lang=ko|en이 먼저, 없으면 기기 언어가 ko로 시작하면 한국어, 아니면 영어. */
export function pickLang(search, navLangs) {
  const q = new URLSearchParams(search || '').get('lang');
  if (q && LANGS.includes(q)) return q;
  for (const raw of navLangs || []) {
    const x = String(raw || '').toLowerCase();
    if (x === 'ko' || x.startsWith('ko-')) return 'ko';
  }
  return 'en';
}

/** 들어온 곳(?from): 영소문자, 숫자, 하이픈 40자까지만 받고, 아니면 path-reserve. */
export function fromKey(search) {
  const raw = String(new URLSearchParams(search || '').get('from') || '').trim().toLowerCase();
  return /^[a-z0-9][a-z0-9-]{0,39}$/.test(raw) ? raw : DEFAULT_FROM;
}

/** 이메일: 구글 폼과 <input type="email">이 거절할 꼴을 미리 막는다. */
export function validEmail(s) {
  const v = String(s || '').trim();
  const m = /^([a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64})@((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,24}|xn--[a-z0-9]{2,59}))$/i.exec(v);
  if (!m || v.length > 254) return false;
  return !/^\.|\.$|\.\./.test(m[1]);
}

/** 고른 관심 칸을 INTERESTS 순서대로, 아는 것만 남긴다. */
export function pickedInterests(interests) {
  const set = new Set(interests || []);
  return INTERESTS.filter((i) => set.has(i.id));
}

/** 보내기 전 확인. 맞으면 null, 아니면 copy의 오류 글 키. */
export function validate({ interests, email, consent, openedAt, now } = {}) {
  if (!pickedInterests(interests).length) return 'errInterest';
  if (!validEmail(email)) return 'errEmail';
  if (!consent) return 'errConsent';
  if (typeof openedAt === 'number' && typeof now === 'number' && now - openedAt < MIN_FILL_MS) return 'errTooFast';
  return null;
}

/** 문의 내용 본문. */
export function buildBody({ interests, from, lang, resubmit, prevEmail, email } = {}) {
  const picked = pickedInterests(interests).map((i) => i.record);
  const src = /^[a-z0-9][a-z0-9-]{0,39}$/.test(String(from || '')) ? from : DEFAULT_FROM;
  const lines = [
    FORM.marker,
    `관심: ${picked.join(JOIN)}`,
    `들어온 곳: ${src}${JOIN}화면 언어 ${lang === 'en' ? '영어' : '한국어'}`,
  ];
  if (resubmit) {
    const prev = String(prevEmail || '').trim();
    const same = !prev || prev.toLowerCase() === String(email || '').trim().toLowerCase();
    lines.push(`다시 등록: 앞서 ${same ? '같은 이메일' : prev}로 보낸 사전예약을 고쳐 다시 보냄(앞 등록은 버림)`);
  }
  return lines.join('\n');
}

/** 구글 폼에 보낼 값. */
export function buildPayload(v = {}) {
  const p = new URLSearchParams();
  p.set(FORM.email, String(v.email || '').trim());
  p.set(FORM.type, FORM.typeValue);
  p.set(FORM.body, buildBody({ ...v, email: String(v.email || '').trim() }));
  p.set(FORM.consent, FORM.consentValue);
  return p;
}

/** 친구에게 보낼 주소. */
export function shareUrl(lang, base = PUBLIC_URL) {
  const u = new URL(base);
  u.search = '';
  u.searchParams.set('from', 'friend');
  u.searchParams.set('lang', LANGS.includes(lang) ? lang : 'ko');
  return u.toString();
}

/** 완료 글을 이메일 앞과 뒤로 나눈다(이메일은 textContent로 따로 넣는다). */
export function doneText(lang) {
  const t = (COPY[lang] || COPY.ko).doneBody;
  const i = t.indexOf('{email}');
  return i < 0 ? { before: t, after: '' } : { before: t.slice(0, i), after: t.slice(i + '{email}'.length) };
}

/* ---------- 화면 ---------- */

function mount(doc, win) {
  const $ = (id) => doc.getElementById(id);
  const form = $('form');
  if (!form) return;
  // 전시장 로비에서 넘어오신 창에서는 여러 분이 같은 기기를 쓰시니 아무것도 읽거나 적지 않는다
  let inBooth = false; try { inBooth = JSON.parse(win.sessionStorage.getItem('synk-path-vr-booth'))?.enabled === true; } catch { /* 저장이 막힌 창 */ }
  const me = inBooth ? null : globalThis.SynkMe?.start('pathreserve');
  me?.calm();
  const sharedLang = !new URLSearchParams(win.location.search).has('lang') && me?.lang();
  const state = {
    lang: LANGS.includes(sharedLang) ? sharedLang : pickLang(win.location.search, win.navigator.languages || [win.navigator.language]),
    from: snsOrigin1219('land',win) || fromKey(win.location.search),
    openedAt: Date.now(),
    sending: false,
    resubmit: false,
    prevEmail: '',
    lastEmail: '',
    lastInterests: '',
  };
  const live = $('live');
  const say = (msg) => { if (live) { live.textContent = ''; win.setTimeout(() => { live.textContent = msg; }, 30); } };
  const T = () => COPY[state.lang];
  // 두 칸이 처음부터 켜져 있다. 무엇 때문에 오셨는지 알면 그 칸만 켜 두고, 하나만 고르셨을 때만 그것을 적는다
  const chips = [...form.querySelectorAll('input[name="interest"]')];
  let seat = null, lent = false, why = null;
  function suggest() {
    const wasLent = lent;
    seat = me?.seat('관심');
    lent = chips.some(c => c.value === seat?.value);
    if (wasLent || lent) for (const c of chips) c.checked = !lent || c.value === seat.value;
  }
  function reason() { // 화면 말을 바꾸시면 까닭도 그 말로 다시 적고, 손수 고르시면 거둔다
    const old = why;
    why = lent ? me.line?.(seat, { lang: state.lang, done: () => { for (const c of chips) c.checked = true; lent = false; reason(); chips[0].focus(); } }) : null;
    if (why) chips[0].closest('.pr-chips').after(why);
    old?.remove();
  }
  for (const c of chips) c.addEventListener('change', () => { lent = false; reason(); const on = chips.filter((x) => x.checked); me?.pick('aim', on.length === 1 ? on[0].value : null); });

  // 안내문에 미리 적어 둔 주소만 연결한다. 신청자가 쓴 값은 링크에 넣지 않는다.
  function withContact(el, text) {
    const address = 'hello@synk.im', [before, after] = text.split(address);
    if (after === undefined) { el.textContent = text; return; }
    const contact = doc.createElement('a');
    contact.href = 'mailto:' + address;
    contact.textContent = address;
    el.replaceChildren(before, contact, after);
  }

  function apply() {
    const t = T();
    doc.documentElement.lang = t.htmlLang;
    doc.title = t.title;
    reason();
    for (const el of doc.querySelectorAll('[data-t]')) {
      const k = el.getAttribute('data-t');
      if (k === 'doneHelp') withContact(el, t[k]);
      else if (k in t) el.textContent = t[k];
    }
    for (const el of doc.querySelectorAll('[data-t-attr]')) {
      for (const pair of el.getAttribute('data-t-attr').split(';')) {
        const [attr, k] = pair.split(':').map((s) => s.trim());
        if (attr && k in t) el.setAttribute(attr, t[k]);
      }
    }
    for (const el of doc.querySelectorAll('[data-href-en]')) {
      const target = state.lang === 'en' ? el.getAttribute('data-href-en') : el.getAttribute('data-href-ko');
      if (target) el.setAttribute('href', target);
    }
    for (const b of doc.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === state.lang));
    if (state.lastEmail) fillDone(state.lastEmail);
    const shareOut = $('share-state');
    if (shareOut && shareOut.dataset.mode === 'copied') shareOut.textContent = t.copied;
    else if (shareOut && shareOut.dataset.mode === 'url') shareOut.textContent = shareUrl(state.lang);
    const err = $('send-error');
    if (err && err.dataset.key) withContact(err, t[err.dataset.key] || '');
    const sub = $('f-submit');
    if (sub) sub.textContent = state.sending ? t.sending : t.submit;
  }

  function fillDone(email) {
    const body = $('done-body');
    const { before, after } = doneText(state.lang);
    const span = doc.createElement('span');
    span.className = 'pr-mail';
    span.textContent = email;
    body.replaceChildren(doc.createTextNode(before), span, doc.createTextNode(after));
  }

  function showError(key, field, focusTarget = field) {
    const err = $('send-error');
    err.dataset.key = key || '';
    withContact(err, key ? T()[key] : '');
    err.hidden = !key;
    for (const el of form.querySelectorAll('[aria-invalid]')) el.removeAttribute('aria-invalid');
    if (field) field.setAttribute('aria-invalid', 'true');
    if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus();
    if (key) say(T()[key]);
  }

  function values() {
    return {
      interests: [...form.querySelectorAll('input[name="interest"]:checked')].map((i) => i.value),
      email: $('f-email').value.trim(),
      consent: $('f-consent').checked,
      from: state.from,
      lang: state.lang,
      resubmit: state.resubmit,
      prevEmail: state.prevEmail,
    };
  }

  function showDone() {
    fillDone(state.lastEmail);
    form.hidden = true;
    $('done').hidden = false;
    const shareOut = $('share-state');
    shareOut.dataset.mode = '';
    shareOut.textContent = '';
    $('done-title').focus();
    say(T().doneTitle);
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (state.sending || form.hidden) return;
    const v = values();
    const key = validate({ ...v, openedAt: state.openedAt, now: Date.now() });
    if (key) {
      if (key === 'errInterest') {
        showError(key, $('interests'), form.querySelector('input[name="interest"]'));
      } else {
        const field = key === 'errEmail' ? $('f-email') : key === 'errConsent' ? $('f-consent') : null;
        showError(key, field);
      }
      return;
    }
    showError(null);
    // 같은 주소라도 분야가 바뀌면 정정이다. 둘 다 그대로면 앞 접수만 보여 준다.
    const interests = v.interests.join(',');
    if (state.resubmit && state.lastEmail.toLowerCase() === v.email.toLowerCase() && state.lastInterests === interests) {
      showDone();
      return;
    }
    state.sending = true;
    const sub = $('f-submit');
    const controls = [...form.querySelectorAll('input:enabled, button:enabled')];
    for (const el of controls) el.disabled = true;
    sub.textContent = T().sending;
    let timer;
    try {
      const stop = new AbortController();
      timer = win.setTimeout(() => stop.abort(), 20000);
      await win.fetch(FORM.action, { method: 'POST', mode: 'no-cors', body: buildPayload(v), signal: stop.signal });
      state.lastEmail = v.email;
      state.lastInterests = interests;
      showDone();
    } catch {
      showError('errSend');
    } finally {
      win.clearTimeout(timer);
      state.sending = false;
      for (const el of controls) el.disabled = false;
      sub.textContent = T().submit;
    }
    if (!form.hidden) sub.focus();
  });

  $('again').addEventListener('click', () => {
    if (state.sending || !form.hidden) return;
    state.resubmit = true;
    state.prevEmail = state.lastEmail;
    state.openedAt = Date.now();
    showError(null);
    const shareOut = $('share-state');
    shareOut.dataset.mode = '';
    shareOut.textContent = '';
    $('f-consent').checked = false;
    $('done').hidden = true;
    form.hidden = false;
    $('f-email').focus();
    if (typeof $('f-email').select === 'function') $('f-email').select();
  });

  $('share').addEventListener('click', async () => {
    const url = shareUrl(state.lang);
    const out = $('share-state');
    const t = T();
    if (win.navigator.share) {
      try { await win.navigator.share({ title: t.title, text: t.shareText, url }); return; }
      catch (err) { if (err && err.name === 'AbortError') return; }
    }
    try {
      await win.navigator.clipboard.writeText(url);
      out.dataset.mode = 'copied';
      out.textContent = t.copied;
      say(t.copied);
    } catch {
      out.dataset.mode = 'url';
      out.textContent = url;
    }
  });

  let choseLang = new URLSearchParams(win.location.search).has('lang');
  for (const b of doc.querySelectorAll('[data-lang]')) {
    b.addEventListener('click', () => {
      choseLang = true;
      state.lang = b.getAttribute('data-lang');
      me?.pick('lang', state.lang);
      const u = new URL(win.location.href);
      u.searchParams.set('lang', state.lang);
      win.history.replaceState(null, '', u.pathname + u.search + u.hash);
      apply();
    });
  }

  // 폼은 즉시 쓸 수 있다. 입력이나 제출을 시작했다면 뒤늦게 관심사를 바꾸지 않는다.
  suggest();
  if (me?.ready) {
    let touched = false;
    const mark = () => { touched = true; };
    const events = ['input', 'change', 'submit'];
    for (const e of events) form.addEventListener(e, mark, true);
    const finish = () => {
      for (const e of events) form.removeEventListener(e, mark, true);
      const language = !choseLang && me.lang?.();
      if (!touched) suggest();
      if (LANGS.includes(language) && state.lang !== language) { state.lang = language; apply(); }
      else if (!touched) reason();
    };
    me.ready().then(finish, finish);
  }
  apply();
  doc.documentElement.classList.add('js');
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') mount(document, window);

function snsOrigin1219(mode,win){try{return (function source(win, accounts, mode, at = Date.now()) {
  try {
    const u=new URL(win.location.href), s=win.sessionStorage, key='synk.sns.source.1';
    if(u.origin!=='https://synk.im')return '';
    const v=u.searchParams.get('from')||u.searchParams.get('utm_source')||'';
    const clear=()=>{s.removeItem(key);return ''};
    if(win.navigator?.webdriver||win.navigator?.globalPrivacyControl||win.document?.prerendering||
       /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pagespeed/i.test(win.navigator?.userAgent||'')||
       u.searchParams.get('nocount')==='1'||win.localStorage.getItem('synk.count.off')==='1'||
       s.getItem('synk.visit.skip')==='1'||['qa','self','launch-check'].includes(v))return clear();
    const match=accounts.includes(v);
    if(mode==='land'){
      if(match)s.setItem(key,JSON.stringify({v,at}));
      else if(v||u.searchParams.has('synk_ref')||(win.document?.referrer&&new URL(win.document.referrer).origin!==u.origin))return clear();
    }
    const saved=JSON.parse(s.getItem(key)||'null');
    if(!saved||!accounts.includes(saved.v)||!Number.isSafeInteger(saved.at)||saved.at>at||at-saved.at>=86400000)return clear();
    return saved.v;
  }catch{return ''}
})(win||window,["synkbrief-youtube","p-synkbrief-youtube","yuhobuilds-youtube","p-yuhobuilds-youtube","lab-youtube","p-lab-youtube","pulse-youtube","p-pulse-youtube","lab-us-youtube","p-lab-us-youtube","lab-br-youtube","p-lab-br-youtube","lab-jp-youtube","p-lab-jp-youtube","lab-tw-youtube","p-lab-tw-youtube","lab-au-youtube","p-lab-au-youtube","lab-ca-youtube","p-lab-ca-youtube","yuhokorean-youtube","p-yuhokorean-youtube","politics-youtube","p-politics-youtube","lab-np-youtube","p-lab-np-youtube","lab-nz-youtube","p-lab-nz-youtube","lab-uz-youtube","p-lab-uz-youtube","lab-mx-youtube","p-lab-mx-youtube","lab-vn-youtube","p-lab-vn-youtube","lab-in-youtube","p-lab-in-youtube","lab-my-youtube","p-lab-my-youtube","lab-mm-youtube","p-lab-mm-youtube","lab-id-youtube","p-lab-id-youtube","lab-py-youtube","p-lab-py-youtube","lab-th-youtube","p-lab-th-youtube","lab-ph-youtube","p-lab-ph-youtube","lab-kg-youtube","p-lab-kg-youtube","lab-lk-youtube","p-lab-lk-youtube","lab-instagram","p-lab-instagram","lab-tiktok","p-lab-tiktok","lab-facebook","p-lab-facebook","lab-uz-instagram","p-lab-uz-instagram","lab-mm-tiktok","p-lab-mm-tiktok","lab-jp-instagram","p-lab-jp-instagram","yuhobuilds-instagram","p-yuhobuilds-instagram","pulse-instagram","p-pulse-instagram","pulse-tiktok","p-pulse-tiktok","pulse-facebook","p-pulse-facebook","lab-vn-instagram","p-lab-vn-instagram","synkbrief-instagram","p-synkbrief-instagram","synkbrief-tiktok","p-synkbrief-tiktok","lab-vn-tiktok","p-lab-vn-tiktok","lab-id-tiktok","p-lab-id-tiktok","lab-th-tiktok","p-lab-th-tiktok","lab-mx-tiktok","p-lab-mx-tiktok","lab-kz-tiktok","p-lab-kz-tiktok","lab-kh-tiktok","p-lab-kh-tiktok","lab-np-facebook","p-lab-np-facebook","lab-kh-facebook","p-lab-kh-facebook","lab-lk-facebook","p-lab-lk-facebook","yuhokorean-instagram","p-yuhokorean-instagram","yuhokorean-tiktok","p-yuhokorean-tiktok","yuhokorean-facebook","p-yuhokorean-facebook","politics-facebook","p-politics-facebook","p-igshift","topik4-p-lab-facebook","ig-ad-pulse-reels","ig-ad-pulse-feed","ig-ad-pulse-story","yt-ad-pulse-shorts","ig-ad-book-reels","ig-ad-book-feed","ig-ad-book-story","yt-ad-book-shorts"],mode)}catch{return ""}}
