/* 첫 화면을 앱보다 먼저 보인다(2026-12-30).
   느린 휴대폰에서는 앱(app.mjs)이 오는 데 5초쯤 걸리는데, 처음 오신 분께 앱이 그리는 화면은 말마다 늘 같다. 그래서 그 화면을 index.html에
   미리 그려 두고, 여기서는 어느 말로 보일지만 고른다. 그동안 누르신 단추와 고르신 말은 synkPathFirst에 적어 두었다가 앱이 오면 이어받는다.
   이 탭에서 쓰시던 것이 남아 있거나, 로그인에서 돌아오셨거나, 뒤로 가기로 오셨으면 앱이 무엇을 그릴지 모르므로 앱을 기다린다. */
(() => {
  /* 앱을 받다가 끊기면(지하철, 엘리베이터) 누르셔도 되는 것이 없다. 연결이 돌아온 것을 확인하고 한 번만 새로 연다 */
  addEventListener('error', (e) => {
    const app = e.target;
    if (app?.tagName !== 'SCRIPT' || app.type !== 'module' || performance.getEntriesByType('navigation')[0]?.type === 'reload') return;
    let n = 0;
    const again = () => { n += 1; setTimeout(() => fetch(app.src, { method: 'HEAD', cache: 'no-store' }).then((r) => (r.ok ? location.reload() : again()), again), Math.min(2500 * n, 15000)); };
    again();
  }, true);
  const doc = document, root = doc.getElementById('app'), shell = root?.querySelector('.app-shell');
  if (!shell?.hasAttribute('data-pre')) return;
  const LANGS = ['ko', 'mn', 'en'], known = (v) => (LANGS.includes(v) ? v : null), TAB = 'synk-path-ui-lang';
  const keys = (store) => Array.from({ length: store.length }, (_, i) => store.key(i));
  /* 어느 SYNK 앱에서든 마지막에 고르신 말. play-common/me/said.mjs의 saidLang과 같은 규칙이고, app.test.mjs가 앱이 고르는 말과 견준다 */
  const said = (box) => {
    const rows = Object.entries(box.rows ?? {}).filter(([k, r]) => k.startsWith('lang|') && r?.said).sort(([x], [y]) => (x < y ? -1 : 1)).map(([, r]) => r.said);
    return known([box.fixed?.lang, ...rows].filter(Boolean).reduce((x, y) => (x && !(y.at > x.at) ? x : y), null)?.v);
  };
  const langNow = () => {
    const asked = new URLSearchParams(location.search), here = String(navigator.language || '').toLowerCase();
    if (location.hash || history.state?.pathView || ['code', 'state', 'error'].some((k) => asked.has(k))) return null;
    if (keys(sessionStorage).some((k) => k !== TAB && /^synk(-path|\.oauth)/.test(k))) return null;
    const box = JSON.parse(localStorage.getItem('synk.me.v1'));
    if (box ? box.v !== 1 : keys(localStorage).some((k) => /^synk[.-]/.test(k))) return null; // 상자가 생기기 전에 다른 앱에서 고르신 말은 상자(me.js)가 읽어야 안다
    return known(asked.get('lang')) ?? (box && said(box)) ?? known(sessionStorage.getItem(TAB)) ?? (here.startsWith('mn') ? 'mn' : !here || here.startsWith('ko') ? 'ko' : 'en');
  };
  const pages = { ko: shell }, first = globalThis.synkPathFirst = { lang: null, tap: null }; // tap: 누르신 단추의 data 값. 앱이 그린 화면에서 같은 단추를 찾는다
  let now = shell;
  const show = (lang) => {
    const page = pages[lang] ??= doc.getElementById(`first-${lang}`)?.content.querySelector('.app-shell');
    if (!page) return;
    page.setAttribute('data-pre', 'on');
    if (page !== now) { now.replaceWith(page); now = page; }
    doc.documentElement.lang = lang;
  };
  try { const lang = langNow(); if (!lang) return; show(lang); } catch { return; } // 저장을 막아 둔 브라우저에서도 앱은 열린다
  root.addEventListener('click', (e) => {
    const button = e.target.closest('button[data-action]');
    if (!button || !now.contains(button)) return; // 앱이 화면을 이어받은 뒤에는 앱이 듣는다
    const lang = button.dataset.action === 'setLang' && known(button.dataset.id);
    now.querySelector('[data-wait]')?.removeAttribute('data-wait');
    if (lang) { first.lang = lang; first.tap = null; show(lang); now.querySelector(`[data-action="setLang"][data-id="${lang}"]`)?.focus(); return; }
    first.tap = { ...button.dataset };
    button.setAttribute('data-wait', '');
  });
})();
