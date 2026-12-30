// synk.im 안내 쪽이 회원 정보 상자(play-common/me, /assets/me/me.js)와 이어지는 곳. 누르신 안내는 분야 하나로만 적고, 아는 것이 있으면 맞는 칸을 먼저 보인다.
// 처음 오셨거나 상자를 못 받았으면 쪽은 적힌 차례 그대로다. site.js 뒤, 쪽의 스크립트 앞에 싣는다. 옛 아이폰에서도 읽히게 ?.와 ??를 쓰지 않는다.
(() => {
  const all = (s, el) => [...(el || document).querySelectorAll(s)];
  const path = location.pathname.replace(/^\/en\//, '/').replace(/index\.html$/, ''), tag = document.documentElement.lang.slice(0, 2), lang = ['ko', 'mn'].includes(tag) ? tag : 'en';
  const app = path === '/' ? 'home' : /^\/study-abroad\/mn\//.test(path) ? 'mnabroad' : /^\/entertainment\/(artist\/)?$/.test(path) ? 'ent' : 'pages';
  const me = window.SynkMe && window.SynkMe.start(app);
  if (!me || !me.order) return; // 공개한 뒤 잠깐은 브라우저에 앞 판의 상자가 남아 있어 새 함수가 없을 수 있다

  // 다른 앱에서 움직임을 줄여 두셨으면 화면 속 영상도 멈춘 채로 연다. 계정에서 늦게 와도 멈추고, 멈춤 단추를 한 번이라도 직접 누르셨으면 그 뒤로는 손대지 않는다
  let chosen = false;
  document.addEventListener('click', (e) => { if (e.isTrusted && e.target.closest && e.target.closest('.pause')) chosen = true; }, true);
  const still = () => { const b = document.querySelector('.pause:not([hidden])'); if (b && !chosen && me.calm() && !document.documentElement.classList.contains('stopped')) b.click(); };
  document.addEventListener('DOMContentLoaded', still);

  /* ── 누르신 곳 ── 앞에서부터 맞는 첫 줄의 분야로 적는다. 약관과 계정, 캐스팅북은 적지 않는다 */
  const DOORS = [
    ['', /^\/(pulse|account|id|privacy|terms|data-deletion|founder)\//],
    ['ads', /^\/(studio|entertainment\/marketing|guides\/ai-video-ad-cost|apps\/synk-pulse)/],
    ['korean', /^\/(korean|level|world|hangul|guides\/topik|study-abroad\/topik|apps\/synk-(level|hangul))/],
    ['trip', /^\/try\/travel\//], ['play', /^\/try\//], ['rest', /^\/(calm|care|apps\/synk-calm)/],
    ['lecture', /^\/(ai\/|entertainment\/academy|guides\/company)/], ['work', /^\/(shift|diagnosis|solio|reserve\/solio|practice|guides\/solo)/],
    ['abroad', /^\/(study-abroad|path|job|community|classroom|reserve\/path|entertainment\/life|guides\/korea|apps\/synk-path)/],
    ['artist', /^\/entertainment\//],
  ];
  const starOf = (a, url) => app === 'ent' && ((a.dataset.g || a.dataset.call || url.hash).match(/rivet|noctin/) || [])[0];
  const tongue = (a) => a.hreflang && a.closest('.lang, .l2'); // 말을 바꾸는 자리. 휴대폰에서는 홈의 맨 아래(.l2)에 있다
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]'), url = a && new URL(a.href, location.href);
    if (!a || url.origin !== location.origin) return;
    if (tongue(a)) { me.pick('lang', a.hreflang.slice(0, 2)); return; }
    const star = starOf(a, url);
    if (star) me.did({ act: 'save', star });
  }, true);
  // 옮겨 가실 때만 적는다. 줄을 펼치거나 영상을 그 자리에서 트신 것은 그 분야를 찾아가신 것이 아니다. 쪽의 다른 처리가 모두 끝난 뒤에 본다
  addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]'), url = a && new URL(a.href, location.href), to = url && url.pathname.replace(/^\/en\//, '/');
    if (!a || e.defaultPrevented || url.origin !== location.origin || to === path || tongue(a)) return;
    const door = a.closest('#studios') ? 'artist' : (DOORS.find(([, at]) => at.test(to)) || [''])[0]; // STUDIOS의 줄은 광고가 아니라 우리 팀의 작품이다
    if (door) me.did({ act: 'go', door });
  });

  /* ── 먼저 보일 것 ── */
  const placed = {}; // 이미 맞춰 놓은 자리. 계정에서 카드가 늦게 와도 두 번 옮기지 않는다
  /** 칸들을 맞는 것부터 다시 놓는다. fits는 칸마다 무엇에 맞는지(없으면 빈칸). 바뀌었으면 상자의 답을 준다 */
  const sort = (slot, cells, fits) => {
    if (cells.length < 2 || placed[slot]) return null;
    const got = me.order(slot, cells.map((cell, id) => ({ id, for: fits[id] || {} })));
    placed[slot] = !!(got && got.used);
    return placed[slot] ? { got, cells: got.items.map((x) => cells[x.id]) } : null;
  };
  /** 까닭 한 줄과 되돌리는 단추. 모양과 글은 상자가 준다 */
  const notes = [], moved = () => { if (!me.meet()) return false; notes.splice(0).forEach((off) => off()); return true; }; // 다른 창에서 다른 분이 로그인하셨으면 앞 분께 맞춘 차례와 까닭을 거둔다
  const why = (before, hint, back, space) => { const p = me.line(hint, { lang, done: () => { back(); p.remove(); } }); if (p) { notes.push(() => { back(); p.remove(); }); p.addEventListener('click', (e) => { if (moved()) e.stopPropagation(); }, true); } if (p) { p.style.margin = space || '16px 0 12px'; before.before(p); } };
  const list = (slot, box, fitOf) => {
    const cells = box ? all(':scope > a', box) : [], nos = cells.map((cell) => cell.querySelector('.no')), first = nos.map((no) => no && no.textContent);
    const lay = (order) => order.forEach((cell, i) => { box.append(cell); const no = cell.querySelector('.no'); if (no) no.textContent = no.textContent.replace(/^\d+/, String(i + 1).padStart(2, '0')); });
    const made = sort(slot, cells, cells.map((cell) => fitOf(new URL(cell.href).pathname.replace(/^\/en\//, '/'))));
    if (!made) return;
    lay(made.cells);
    why(box, made.got, () => { lay(cells); nos.forEach((no, i) => { if (no) no.textContent = first[i]; }); });
  };

  // 홈은 첫 장면을 그대로 두고, 그다음에 저절로 설 장면의 차례만 정한다. 누를 것은 늘리지도 옮기지도 않는다. home-stage.js가 data-line을 읽는다.
  // 까닭과 원래대로를 적을 자리가 없으니 함께 쓰기를 켜신 동안에만 하고, 끄시거나 다른 분이 로그인하시면 바로 거둔다
  const SCENES = {
    ad: { door: ['ads'], job: ['brand'], goal: ['video'], chore: ['ad', 'growth'], topics: ['content-video', 'content-design'] },
    office: { door: ['work'], job: ['shop', 'solo', 'team', 'service'], goal: ['work', 'auto', 'mvp', 'quality'], chore: ['reply', 'papers', 'meeting', 'mail', 'data', 'routine'], topics: ['work-collaboration'] },
    hall: { door: ['lecture'], topics: ['ai-tools'] },
  };
  const lineup = () => {
    const stage = app === 'home' && document.querySelector('.stage'), scenes = stage ? all('.scene', stage) : [], ids = Object.keys(SCENES), spot = (id) => scenes.findIndex((x) => x.classList.contains(id));
    if (!stage || ids.some((id) => spot(id) < 1)) return;
    const got = me.sharing() === true && me.order('먼저 보일 것', ids.map((id) => ({ id, for: SCENES[id] })));
    if (got && got.used) stage.dataset.line = [0, ...got.items.map((x) => spot(x.id))].join(); else delete stage.dataset.line;
  };

  const arrange = () => {
    if (path === '/job/') {
      const NEAR = { hotel: ['travel-stay'], airport: ['travel-planning'], cafe: ['cooking', 'travel-food'], startup: ['ai-tools'] };
      list('먼저 보일 일터', document.querySelector('.arv-vr'), (to) => { const post = to.split('/')[2].replace('workday', 'hotel'); return { post: [post], topics: NEAR[post] || [] }; });
    }
    if (path === '/guides/') {
      const FITS = [
        [/video-ad/, { door: ['ads'], goal: ['video'], job: ['brand'] }], [/company/, { door: ['lecture'], job: ['team', 'school'] }], [/solo/, { door: ['work'], goal: ['work', 'auto'], job: ['solo', 'shop'] }],
        [/study-cost/, { door: ['abroad'], aim: ['study', 'degree', 'language', 'student', 'life'] }], [/topik/, { door: ['korean'], aim: ['exam'], grade: [1, 2, 3] }],
      ];
      list('먼저 보일 가이드', document.querySelector('#list .arch'), (to) => (FITS.find(([at]) => at.test(to)) || [])[1]);
    }
    if (path === '/korean/') {
      const FITS = { '/korean/topik-mock/': { grade: [1, 2], aim: ['exam', 'degree', 'study'] }, '/world/': { grade: [3, 4, 5, 6] }, '/korean/idioms/': { aim: ['joy', 'life', 'trip'] } };
      list('먼저 보일 한국어 도구', document.querySelector('.kr-tools'), (to) => FITS[to]);
    }

    if (app === 'mnabroad') {
      // 알려 주신 급수로 지원할 수 있는 과정에 표시한다. 과정이 바라는 급수는 쪽에 적힌 것을 읽는다
      const seat = !placed.grade && me.seat('내 급수로 갈 수 있는 과정'), rows = all('.mn-list a').map((a) => { const t = a.querySelector('.t'), need = t && t.textContent.match(/TOPIK\s*(\d)/); return { t, need: need ? +need[1] : 0 }; }).filter((x) => x.t);
      const fit = seat ? rows.filter((x) => x.need <= seat.value) : [], box = document.querySelector('.mn-list-wrap');
      if (box && fit.length && rows.some((x) => x.need)) {
        placed.grade = true;
        const marks = fit.map(({ t }) => { const b = document.createElement('b'); b.textContent = 'Таны түвшинд тохирно'; b.style.cssText = 'display:block;margin-top:4px;font-weight:700'; t.append(b); return b; });
        why(box, seat, () => marks.forEach((b) => b.remove()));
      }
    }

    if (path === '/entertainment/') {
      // 좋아하시는 팀의 작품이 위로 오고, 그 줄이 펼쳐져 열린다
      const every = all('#studios > .row'), rows = every.filter((row) => /work-(rivet|noctin)$/.test(row.hash)), made = sort('먼저 보일 팀', rows, rows.map((row) => ({ stars: [row.hash.slice(6)] })));
      if (made) {
        const open = every.find((row) => row.classList.contains('on')), show = (row) => { if (open) every.forEach((x) => x.classList.toggle('on', x === row)); };
        rows[0].before(...made.cells); show(made.cells[0]);
        why(made.cells[0], made.got, () => { made.cells[made.cells.length - 1].after(...rows); show(open); }, '0 20px 12px');
      }
    }
  };
  // 이 기기가 처음인 회원은 카드가 계정에서 조금 뒤에 온다. 아직 아무것도 누르거나 넘기지 않으셨을 때만 그때 맞춘다
  let busy = false;
  ['pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'].forEach((type) => addEventListener(type, () => { busy = true; }, { passive: true, capture: true, once: true }));
  arrange(); lineup();
  addEventListener('storage', () => { moved(); lineup(); still(); });
  me.ready().then(() => { if (!busy) arrange(); lineup(); still(); }); // 장면의 차례는 손대고 계셔도 다음 장면부터 바뀌니 그대로 맞춘다
})();
