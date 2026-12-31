// SYNK PATH partners page: language switch, link language carry-over, sample audio
// with a 0.8x toggle, offline SVG QR codes and the A4 print button.
// Nothing here sends data anywhere; the page only reads its own files.
import { COPY, LANGS, SLOW_RATE, pickLang, pageLinks, qrTargets, copyAt, sampleAria, cardAria } from './copy.mjs?v=9dfd719fe47c';
import { renderQrSvg } from './qr_svg.mjs?v=1';

const LANG_ATTR = { ko: 'ko', mn: 'mn', en: 'en', vi: 'vi', zh: 'zh-Hans', uz: 'uz' };
// 전시장 로비에서 넘어오신 창에서는 여러 분이 같은 기기를 쓰시니 아무것도 읽거나 적지 않는다
const inBooth = (() => { try { return JSON.parse(sessionStorage.getItem('synk-path-vr-booth'))?.enabled === true; } catch { return false; } })();
const me = inBooth ? null : globalThis.SynkMe?.start('partners');

function currentLangFromUrl() {
  try {
    const params = new URLSearchParams(location.search);
    const shared = params.has('lang') ? null : me?.lang();
    return pickLang(params.has('lang') ? params.get('lang') : LANGS.includes(shared) ? shared : null);
  } catch {
    return 'ko';
  }
}

function applyCopy(lang) {
  const c = COPY[lang];
  document.documentElement.lang = LANG_ATTR[lang] || lang;
  document.title = c.title;
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute('content', c.description);
  for (const el of document.querySelectorAll('[data-copy]')) {
    const value = copyAt(lang, el.dataset.copy);
    if (typeof value === 'string' && value) el.textContent = value;
  }
  for (const el of document.querySelectorAll('[data-copy-aria]')) {
    const value = copyAt(lang, el.dataset.copyAria);
    if (typeof value === 'string' && value) el.setAttribute('aria-label', value);
  }
  for (const btn of document.querySelectorAll('.lang-btn')) {
    btn.setAttribute('aria-pressed', btn.dataset.lang === lang ? 'true' : 'false');
  }
  applyAria(lang);
}

// Each sample player and card link gets its own name so a screen reader list tells them apart.
function applyAria(lang) {
  for (const card of document.querySelectorAll('.sample[data-sample]')) {
    const names = sampleAria(lang, card.dataset.sample);
    if (!names.article) continue;
    const play = card.querySelector('.sample-play');
    const slow = card.querySelector('.sample-slow');
    if (play) play.setAttribute('aria-label', names.play);
    if (slow) slow.setAttribute('aria-label', names.slow);
  }
  for (const link of document.querySelectorAll('.work-cta[data-card]')) {
    const name = cardAria(lang, link.dataset.card);
    if (name) link.setAttribute('aria-label', name);
  }
}

function applyLinks(lang) {
  const links = pageLinks(lang);
  for (const el of document.querySelectorAll('[data-link]')) {
    const href = links[el.dataset.link];
    if (href) el.setAttribute('href', href);
  }
}

function applyQr(lang) {
  const c = COPY[lang];
  const targets = qrTargets(lang);
  const pairs = [
    ['qr-lobby', 'qr-lobby-url', targets.lobby, c.qrLobbyLabel],
    ['qr-reserve', 'qr-reserve-url', targets.reserve, c.qrReserveLabel]
  ];
  for (const [boxId, urlId, url, label] of pairs) {
    const box = document.getElementById(boxId);
    if (box) box.innerHTML = renderQrSvg(url, { margin: 2, dark: '#111827', light: '#ffffff', label });
    const urlEl = document.getElementById(urlId);
    if (urlEl) urlEl.textContent = url;
  }
}

function rememberLang(lang) {
  try {
    const params = new URLSearchParams(location.search);
    if (lang === 'ko') params.delete('lang');
    else params.set('lang', lang);
    const q = params.toString();
    history.replaceState(null, '', `${location.pathname}${q ? `?${q}` : ''}${location.hash}`);
  } catch {}
}

function setLang(lang) {
  const l = pickLang(lang);
  applyCopy(l);
  applyLinks(l);
  applyQr(l);
  syncSampleButtons(l);
  return l;
}

let activeLang = 'ko';

function syncSampleButtons(lang) {
  const c = COPY[lang];
  for (const card of document.querySelectorAll('.sample')) {
    const audio = card.querySelector('audio');
    const play = card.querySelector('.sample-play');
    if (play && audio) play.textContent = audio.paused ? c.audioPlay : c.audioStop;
  }
}

function stopOthers(except) {
  for (const audio of document.querySelectorAll('.sample-audio')) {
    if (audio !== except && !audio.paused) {
      audio.pause();
      audio.currentTime = 0;
    }
  }
}

function wireSamples() {
  for (const card of document.querySelectorAll('.sample')) {
    const audio = card.querySelector('audio');
    const play = card.querySelector('.sample-play');
    const slow = card.querySelector('.sample-slow');
    if (!audio || !play || !slow) continue;
    const rate = () => (slow.getAttribute('aria-pressed') === 'true' ? SLOW_RATE : 1);
    const refresh = () => {
      play.setAttribute('aria-pressed', audio.paused ? 'false' : 'true');
      card.classList.toggle('is-playing', !audio.paused);
      syncSampleButtons(activeLang);
    };
    play.addEventListener('click', () => {
      if (audio.paused) {
        stopOthers(audio);
        audio.playbackRate = rate();
        const p = audio.play();
        if (p && typeof p.catch === 'function') p.catch(refresh);
      } else {
        audio.pause();
        audio.currentTime = 0;
      }
    });
    slow.addEventListener('click', () => {
      const next = slow.getAttribute('aria-pressed') !== 'true';
      slow.setAttribute('aria-pressed', next ? 'true' : 'false');
      audio.playbackRate = rate();
    });
    audio.addEventListener('play', refresh);
    audio.addEventListener('pause', refresh);
    audio.addEventListener('ended', () => {
      audio.currentTime = 0;
      refresh();
    });
  }
}

function printProposal() {
  stopOthers(null);
  window.print();
}

function init() {
  let picked = false;
  me?.calm();
  activeLang = setLang(currentLangFromUrl());
  me?.ready?.()?.then(() => {
    me.calm();
    const next = currentLangFromUrl();
    if (!picked && next !== activeLang) activeLang = setLang(next);
  });
  for (const btn of document.querySelectorAll('.lang-btn')) {
    btn.addEventListener('click', () => {
      picked = true;
      activeLang = setLang(btn.dataset.lang);
      me?.pick('lang', activeLang);
      rememberLang(activeLang);
    });
  }
  for (const id of ['btn-print-proposal', 'btn-print-hero']) {
    const btn = document.getElementById(id);
    if (btn) btn.addEventListener('click', printProposal);
  }
  for (const link of document.querySelectorAll('[data-link="reserve"], a[href="mailto:hello@synk.im"]')) {
    link.addEventListener('click', () => me?.did({ act: 'go', door: 'abroad' }));
  }
  wireSamples();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}

export { LANGS };
