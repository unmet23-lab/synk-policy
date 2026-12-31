// 문의한 과정만 배움의 목표로 남긴다. 보러 온 주소, 추천을 펼친 사실이나 메일 내용은 기록하지 않는다.
(() => {
  const menu = window.__synkAi, sec = document.getElementById('curriculum'), panel = document.getElementById('curPanel');
  if (!sec || !panel || !menu || !menu.selectCourse || !window.SynkMe || !window.SynkMe.start) return;
  const me = window.SynkMe.start('lecture');
  if (!me || !['ready', 'seat', 'order', 'line', 'tell', 'meet', 'sharing'].every(k => typeof me[k] === 'function')) return;
  const fit = {
    talk: { goal: ['work'], gap: ['work', 'align'] },
    report: { goal: ['quality'], gap: ['quality'], chore: ['papers', 'meeting', 'mail'] },
    automation: { goal: ['auto'], gap: ['auto'], chore: ['routine', 'data'] },
    maker: { goal: ['mvp'], gap: ['infra'] },
    video: { goal: ['video'], gap: ['video'] },
    promo: { chore: ['ad', 'reply', 'growth'] },
  };
  const tab = () => sec.querySelector('[role=tab][aria-selected=true]');
  const course = () => sec.querySelector('.cur-row[aria-current=true]').dataset.id;
  const banner = document.getElementById('diagBanner');
  const explicit = () => (banner && !banner.hidden) || /[?&#](askLabel|askKind|handoff)=/.test(location.search + location.hash);
  let touched = false, hint = null, pickedTab = false;
  const clear = () => { if (hint) hint.remove(); hint = null; };
  const reset = () => { clear(); if (!touched && (!banner || banner.hidden)) menu.selectCourse('cur-tab-all', 'talk'); };
  const keep = () => { touched = true; clear(); };
  const choosing = e => e.target.closest('[role=tab], .cur-row, .long i, .cur-go');
  // 화면을 밀거나 설명을 펴는 동안에는 추천과 되돌리기를 그대로 둔다.
  sec.addEventListener('pointerdown', e => { if (!hint && choosing(e)) touched = true; });
  sec.addEventListener('keydown', e => {
    if (e.target.closest('[role=tab]') && ['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
      pickedTab = true; keep();
    }
  });
  sec.addEventListener('click', e => {
    if (!choosing(e)) return;
    keep();
    if (e.target.closest('[role=tab]')) pickedTab = true;
    if (!e.target.closest('.cur-go') || e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const choice = fit[course()];
    if (me.sharing() && choice) me.tell({ job: pickedTab && tab().dataset.aud || undefined, goal: choice.goal && choice.goal[0] }, false, true);
  });
  // 진단에서 따로 이어받은 과정이 나중에 도착해도 추천보다 먼저다.
  if (banner) new MutationObserver(() => { if (!banner.hidden) keep(); }).observe(banner, { attributes: true, attributeFilter: ['hidden'] });
  const check = () => {
    if (me.meet() || !me.sharing()) {
      if (hint) reset();
      pickedTab = false;
    }
  };
  for (const event of ['storage', 'pageshow']) addEventListener(event, check);
  Promise.resolve(me.ready()).then(() => {
    me.meet();
    if (touched || explicit() || !me.sharing() || !tab() || !sec.querySelector('.cur-row[aria-current=true]')) return;
    const audience = me.seat('듣는 분');
    const target = audience && [...sec.querySelectorAll('[role=tab]')].find(b => b.dataset.aud === audience.value);
    if (target) menu.selectCourse(target.id, '');
    const options = [...sec.querySelectorAll('.cur-row')].filter(r => !r.parentNode.hidden).map(r => ({ id: r.dataset.id, for: fit[r.dataset.id] || {} }));
    const order = me.order('먼저 보일 강의', options);
    const best = order && order.used && order.items[0];
    const changed = best && best.id !== course();
    if (changed) menu.selectCourse(tab().id, best.id);
    if (!target && !changed) return;
    // 두 자리를 함께 맞춰도 교육 대상을 고른 까닭을 보여 준다. 되돌리면 둘 다 거둔다.
    const reason = target && changed ? { ...audience, undo() { audience.undo(); order.undo(); } } : target ? audience : order;
    const lang = document.documentElement.lang.startsWith('en') ? 'en' : 'ko';
    hint = me.line(reason, { lang, done: reset });
    if (hint) panel.before(hint);
    else reset();
  });
})();

// 출강 문의에 쓰는 주소만 복사한다. 복사가 막히거나 스크립트를 못 읽어도 주소를 직접 선택할 수 있다.
(() => {
  const button = document.getElementById('copyBtn'), field = document.getElementById('mailAddress');
  if (!button || !field) return;
  const en = document.documentElement.lang.startsWith('en'), idle = button.textContent;
  let reset, busy = false;
  // 이미 고른 주소 위를 다시 눌러도 Chrome이 선택을 한 글자로 줄이지 않게 한다.
  field.addEventListener('mousedown', e => {
    if (e.button === 0 && field.selectionStart === 0 && field.selectionEnd === field.value.length) e.preventDefault();
  });
  field.addEventListener('click', () => { field.focus({ preventScroll: true }); field.select(); });
  button.addEventListener('click', async () => {
    // Safari에서는 단추를 눌러도 문의 구역에 초점이 남을 수 있다.
    button.focus({ preventScroll: true });
    if (busy) return;
    busy = true;
    clearTimeout(reset);
    let ok = false, timeout;
    try {
      await Promise.race([navigator.clipboard.writeText(field.value),
        new Promise((_, reject) => { timeout = setTimeout(reject, 1200); })]);
      ok = true;
    } catch {
      field.hidden = false;
      // 다른 칸으로 옮겨 간 손님의 선택이나 초점을 빼앗지 않는다.
      if (document.activeElement === button) {
        field.focus({ preventScroll: true });
        field.select();
        try { ok = document.execCommand('copy'); } catch { /* 직접 선택을 유지한다. */ }
        if (ok) button.focus({ preventScroll: true });
        else field.scrollIntoView({ block: 'nearest' });
      }
    } finally { clearTimeout(timeout); busy = false; }
    if (ok && document.activeElement !== field) field.hidden = true;
    button.textContent = ok ? (en ? 'Copied' : '복사했습니다') : (en ? 'Copy manually' : '직접 복사');
    reset = setTimeout(() => { button.textContent = idle; }, ok ? 2200 : 3200);
  });
  field.hidden = true;
  button.hidden = false;
})();

// /ai/, /en/ai/ 전용: 강의실의 슬라이드, 사무실의 하루, 여섯 역할, 긴 책상
// 멈춤 단추와 전체 보기 창은 홈과 같은 home-daynight.js가 맡고, 여기서는 그 상태(html의 stopped, watching)를 따른다
(() => {
  const root = document.documentElement, $ = (s, el = document) => el.querySelector(s), all = (s, el = document) => [...el.querySelectorAll(s)];
  const phone = matchMedia('(max-width:560px),(orientation:portrait)');
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const halted = () => document.hidden || root.classList.contains('stopped') || root.classList.contains('watching');
  // 멈춰 두었던 움직임을 다시 켜면(again) 손으로 고른 장면에서도 저절로 넘어가기가 이어진다
  let was = root.classList.contains('stopped');
  const follow = [], again = [], tell = () => { const now = root.classList.contains('stopped'); if (was && !now) again.forEach((f) => f()); was = now; follow.forEach((f) => f()); };
  new MutationObserver(tell).observe(root, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', tell);
  const onStage = (el, fn, margin = '-38% 0px -38% 0px') => new IntersectionObserver((es) => fn(es.pop().isIntersecting), { rootMargin: margin }).observe(el);
  const two = (n) => String(n).padStart(2, '0');
  // 서울은 한 해 내내 세계 표준시보다 아홉 시간 빠르다
  const seoul = () => { const d = new Date(Date.now() + 324e5); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
  const jobs = all('.ticks i').map((i) => ({ at: +i.dataset.t, name: i.dataset.n }));
  const turn = (m) => { let k = jobs.length - 1; for (let i = 0; i < jobs.length; i++) if (jobs[i].at <= m) k = i; return [jobs[k], jobs[(k + 1) % jobs.length]]; };

  const hhmm = (m) => two(Math.floor(m / 60)) + ':' + two(Math.floor(m % 60));

  /* ── 1. 강의실의 스크린에 슬라이드 세 장이 넘어간다. 검은 장이 뜨면 방도 어두워진다 ── */
  const hall = $('.hall');
  if (hall) {
    const set = all('[data-go]', hall), clock = $('time', hall), job = $('[data-h]', hall), stay = [0, 5200, 6200, 5600];
    let at = 1, timer = 0, here = false, auto = true, ready = document.readyState === 'complete';
    const run = () => { clearTimeout(timer); if (auto && here && ready && !halted()) timer = setTimeout(() => show(at % 3 + 1), stay[at]); };
    const show = (n) => { at = n; hall.dataset.at = n; set.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.go === n)); run(); };
    set.forEach((b) => b.addEventListener('click', () => { auto = false; show(+b.dataset.go); }));
    const tick = () => { const m = seoul(); clock.textContent = hhmm(m); if (jobs.length) job.textContent = turn(m)[0].name; };
    tick(); setInterval(tick, 5000);
    onStage(hall, (on) => { here = on; if (!on) auto = true; run(); });
    again.push(() => { auto = true; });
    follow.push(run);
    if (!ready) addEventListener('load', () => { ready = true; run(); });
  }

  /* ── 1-2. 사무실의 하루. 영상 한 장이 10분이고(24시간 144장, 초당 24장), 멈춘 자리에는 같은 순간의 큰 그림이 선다.
        아래 여섯 칸을 누르면 그 시각의 책상으로 다가간다 ── */
  const wall = $('.wall');
  if (wall && jobs.length) {
    const stage = $('.stage', wall), sky = $('.sky', wall), still = $('img.now', sky), film = $('video', sky), bar = $('input', wall), day = $('.day', wall), clock = $('.cap time', wall), name = $('.cap b', wall), back = $('.back', wall), zone = $('.cap .vh', wall);
    const six = all('.six button', wall), near = all('.near', wall);
    const DAY = 1440, SEC = 6, FRAMES = 144;
    // phase: 0 멈춤, 1 재생을 기다림, 2 떠날 칸의 장을 기다림, 3 하루를 도는 중
    // home은 떠난 10분 칸, far는 거기서 앞으로 간 장의 수, held는 손님이 고른 칸
    let phase = 0, turnNo = 0, here = false, toured = false, kicks = 0, held = null, home = 0, far = 0, shown = -1, said = '', wait = 0, want = '';
    const place = (i) => (i + 0.3) / FRAMES * SEC;      // 그 10분 칸의 장이 서 있는 시각
    const slotOf = (t) => Math.floor(t / SEC * FRAMES + 0.05) % FRAMES;      // 장의 시각은 백만분의 1초에서 잘려 온다
    const kind = () => (phone.matches ? 't' : 'w');
    // 그림마다 폴더가 다르다: data-h에 가로 144장, 세로 144장의 폴더 이름이 열여섯 글자씩 이어져 있다
    const file = (i) => { const k = kind(), h = sky.dataset.h; return sky.dataset.day + (h ? h.substr(((k === 't' ? 144 : 0) + i) * 16, 16) + '/' : '') + k + '-' + String(i).padStart(3, '0') + '.webp'; };
    // 시각, 눈금, 지금 하는 일을 한꺼번에 맞춘다. 고른 책상이 있으면 그 이름을 쓴다
    const paint = (m, pick) => {
      const slot = Math.floor(m / 10), n = pick ? pick.dataset.n : turn(m)[0].name;
      day.style.setProperty('--at', (m / DAY).toFixed(4));
      clock.textContent = pick ? pick.dataset.c : hhmm(m);
      zone.hidden = !!pick && !/^\d\d:\d\d$/.test(pick.dataset.c);      // 「30분마다」 앞에는 「서울 시각」을 붙여 읽지 않는다
      if (name.textContent !== n) name.textContent = n;
      if (slot !== shown || n !== said || +bar.value !== slot) { shown = slot; said = n; bar.value = slot; bar.setAttribute('aria-valuetext', (document.documentElement.lang === 'en' ? String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0') + ', ' : Math.floor(m / 60) + '시 ' + Math.floor(m % 60) + '분, ') + n); }
    };
    const closer = (k) => { stage.dataset.k = k; near.forEach((p) => p.classList.toggle('on', +p.dataset.k === k)); six.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.k === k)); };
    const lit = (m) => six.forEach((b) => b.classList.toggle('lit', m !== null && Math.abs(+b.dataset.t - m) < 45));

    // 큰 그림. 마지막에 부탁한 것만 세우고, 서면 그 위의 멈춘 영상을 거둔다
    const picture = (i) => {
      const u = want = file(i);
      const done = () => { if (!phase && (held === null || held === i)) film.classList.remove('on'); };
      if (still.getAttribute('src') === u && still.naturalWidth) { done(); return; }
      const im = new Image();
      im.onload = () => { if (want !== u) return; still.src = u; done(); };
      // 그림을 받지 못하면 멈춘 영상을 그 시각의 장으로 맞춰 두고, 다음 눈금에서 다시 받는다
      im.onerror = () => { if (want === u && !phase && film.readyState && film.classList.contains('on')) film.currentTime = place(i); };
      im.src = u;
    };
    const now = () => { const m = seoul(); paint(m); picture(Math.floor(m / 10)); };

    // 영상. 지금 시각에서 떠나 하루를 한 바퀴 돌고 지금으로 돌아와 멈춘다
    const load = () => { const u = film.dataset[kind() === 't' ? 'dayT' : 'dayW']; if (film.dataset.now !== u || film.error) { film.dataset.now = u; film.classList.remove('on'); film.muted = true; film.preload = 'auto'; film.src = u; } };
    const tour = () => {
      if (phase || toured || held !== null || !here || halted()) return;
      load(); phase = 1; kicks = 0;
      const my = ++turnNo, mine = () => my === turnNo && phase === 1;
      // 아이폰은 재생을 부르기 전에는 영상을 받지 않는다. 그래서 가려 둔 채 먼저 틀고, 받아지면 지금 시각의 자리로 옮긴다
      film.play().then(() => {
        if (!mine()) return;
        home = Math.floor(seoul() / 10); far = 0; phase = 2; film.playbackRate = 0.6; film.currentTime = place(home);
      }, () => { if (mine()) phase = 0; });
    };
    // 멈추고 지금 시각의 그림으로 돌아온다. 반도 못 보고 멎었으면 다시 왔을 때 처음부터 돈다
    const end = () => { if (phase === 3 && far < FRAMES / 2) toured = false; phase = 0; lit(null); film.pause(); if (held === null) now(); };
    const begin = () => { phase = 3; toured = true; film.classList.add('on'); paint(seoul()); };
    // 화면에 그려진 장(drawn)이나 재생 위치를 받아 시계를 맞춘다. 진행은 떠난 칸에서 앞으로 간 장의 수(n)로만 세므로,
    // 알림이 빠지거나 겹쳐 와도, 자정을 넘어도 어긋나지 않는다
    const step = (t, drawn) => {
      if (phase < 2 || film.seeking) return;
      const i = slotOf(t), n = (i - home + FRAMES) % FRAMES;
      if (phase === 2) {
        // 떠날 칸의 장이 그려지면 연다. 그 장의 알림을 놓쳤거나 가려 둔 영상의 장을 알려 주지 않는 브라우저에서는, 그 칸을 막 지났을 때 되감아 연다
        if (drawn ? i >= home && n < 6 : n && n < FRAMES / 2) { if (n) film.currentTime = place(home); begin(); }
        return;
      }
      if (n < far - FRAMES / 2) { end(); return; }      // 떠난 칸으로 돌아왔다
      if (n > far) { far = n; paint(i * 10); lit(i * 10); }      // 늦게 온 앞 장은 버린다
    };
    if (film.requestVideoFrameCallback) { const tick = (_, f) => { step(f.mediaTime, true); film.requestVideoFrameCallback(tick); }; film.requestVideoFrameCallback(tick); }
    film.addEventListener('timeupdate', () => step(film.currentTime));
    // 영상이 스스로 멎으면(자정에서 되풀이하지 않는 브라우저, 걸려 온 전화) 이어서 틀고, 그래도 멎으면 지금 시각의 그림으로 돌아온다
    film.addEventListener('pause', () => {
      if (phase < 2 || !film.paused) return;
      if (halted() || ++kicks > 3) { end(); return; }
      const my = turnNo;
      film.play().catch(() => { if (my === turnNo && phase > 1) end(); });
    });

    // 눈금과 책상. 고르면 영상은 멈추고, 앞서 부탁한 그림은 늦게 와도 쓰지 않는다
    const hold = (i) => { phase = 0; toured = true; lit(null); held = i; want = ''; back.hidden = false; film.pause(); };
    const peek = () => { if (held !== null && film.readyState) film.currentTime = place(held); };
    const seek = () => {
      hold(+bar.value); closer(0); load(); paint(held * 10); peek();
      if (!film.readyState) film.play().then(() => { if (!phase) film.pause(); }, () => {});
    };
    film.addEventListener('loadedmetadata', peek);
    // 그 시각의 큰 그림이 먼저 섰으면, 늦게 도착한 영상 장으로 덮지 않는다
    film.addEventListener('seeked', () => { if (held !== null && stage.dataset.k === '0' && still.getAttribute('src') !== file(held)) film.classList.add('on'); });
    bar.addEventListener('input', seek);
    bar.addEventListener('change', () => { if (held !== null) picture(held); });
    // 손잡이 위를 누르거나 아이폰에서 줄을 누르면 값이 따라오지 않는다. 그때는 누른 자리의 시각으로 옮긴다.
    // 손가락은 끌지 않고 떼었을 때 맞춘다. 쪽을 밀어 내리는 손가락은 떼기 전에 신호가 끊겨 여기로 오지 않는다
    let press = [0, 0];
    const put = (x) => {
      const r = day.getBoundingClientRect(), i = Math.max(0, Math.min(FRAMES - 1, Math.round((x - r.left) / r.width * FRAMES)));
      if (i !== +bar.value) { bar.value = i; seek(); picture(i); }
    };
    bar.addEventListener('pointerdown', (e) => { press = [e.clientX, e.clientY]; });
    bar.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 10) put(e.clientX); });
    bar.addEventListener('click', (e) => { if (e.detail) put(e.clientX); });
    const leave = () => { held = null; back.hidden = true; closer(0); end(); };
    six.forEach((b) => b.addEventListener('click', () => {
      if (stage.dataset.k === b.dataset.k) { leave(); return; }      // 켜 둔 칸을 다시 누르면 사무실 전체로 돌아간다
      const i = Math.floor(+b.dataset.t / 10);
      hold(i); paint(+b.dataset.t, b); closer(+b.dataset.k); picture(i);
      // 휴대폰처럼 무대가 화면 위로 지나가 있으면 다가간 책상이 보이는 자리로 올린다
      const r = stage.getBoundingClientRect(), nav = $('.pnav'), top = nav ? nav.offsetHeight : 0;
      if (Math.min(r.bottom, innerHeight) - Math.max(r.top, top) < Math.min(r.height, innerHeight - top) * 0.7) stage.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' });
    }));
    back.addEventListener('click', () => { bar.focus({ preventScroll: true }); leave(); });

    // 5초마다 시계를 지금에 맞춘다. 도는 중이면 나아가는지 보고, 한 칸도 못 갔으면(연결이 끊긴 때) 지금 시각의 그림으로 돌아온다
    let seen = -1;
    setInterval(() => {
      if (phase < 2 || document.hidden) seen = -1; else if (seen === far) end(); else seen = far;
      if (phase > 1 || document.hidden) return;
      if (held === null) now(); else picture(held);
    }, 5000);
    // 기기를 돌리면 그림과 영상을 그 비율의 것으로 바꾸고, 보던 하루는 처음부터 다시 돈다
    phone.addEventListener('change', () => { end(); film.classList.remove('on'); if (held !== null) picture(held); tour(); });
    const stop = () => { if (phase) end(); };
    // 뒤로 돌아온 쪽에서 사파리는 눈금 값만 한 박자 늦게 처음으로 되돌린다. 그 뒤에 보이는 시각의 칸으로 다시 맞춘다
    addEventListener('pageshow', () => setTimeout(() => { bar.value = shown; }, 60));
    follow.push(() => { if (halted()) stop(); else tour(); });
    onStage(wall, (on) => { here = on; clearTimeout(wait); if (on) wait = setTimeout(tour, 450); else stop(); });
    paint(seoul());
  }

  /* ── 2. 한 편이 조사부터 회고까지 지나가는 여섯 단계 ── */
  const crew = $('.crew');
  if (crew) {
    const set = all('[data-go]', crew), stay = [0, 4200, 4600, 5400, 8200, 6400, 4800], films = { 3: $('.try video', crew), 5: $('.post video', crew) };
    let timer = 0, swap = 0, here = false, auto = true;
    const load = (v) => { if (!v.src || v.error) { v.muted = true; v.preload = 'auto'; v.src = v.dataset.v; } };
    Object.values(films).forEach((v) => v.addEventListener('playing', () => v.classList.add('on')));
    const run = () => {
      clearTimeout(timer);
      const go = here && !halted(), n = +crew.dataset.at;
      for (const k in films) { const v = films[k]; if (go && +k === n) { load(v); v.play().catch(() => {}); } else { if (go && +k === n + 1) load(v); v.pause(); } }
      if (go && auto) timer = setTimeout(() => show(n % 6 + 1), stay[n]);
    };
    const show = (n) => {
      if (films[n] && films[n].readyState) films[n].currentTime = 0;
      crew.dataset.at = n;
      set.forEach((b) => b.setAttribute('aria-pressed', +b.dataset.go === n));
      // 움직임을 줄인 손님에게도 처음 그림과 지적한 자리를 먼저 보인 뒤에 고친 그림으로 바꾼다
      clearTimeout(swap); crew.classList.toggle('old', calm.matches && n === 4);
      if (calm.matches && n === 4) swap = setTimeout(() => crew.classList.remove('old'), 4600);
      run();
    };
    set.forEach((b) => b.addEventListener('click', () => { auto = false; show(+b.dataset.go); }));
    // 키보드로 이 구역에 들어온 손님이 읽는 동안에는 저절로 넘기지 않는다
    crew.addEventListener('focusin', (e) => { if (auto && e.target.matches(':focus-visible')) { auto = false; run(); } });
    onStage(crew, (on) => { here = on; if (on) crew.classList.add('seen'); else auto = true; run(); });
    again.push(() => { auto = true; });
    follow.push(run);
  }

  /* ── 3. 고른 수업의 자리로 책상이 미끄러진다 ── */
  const study = $('.study');
  if (study) {
    const rows = all('.cur-row', study), spots = all('.long i', study);
    // 책상의 자리는 여섯 수업의 차례(--k), 굵은 표시의 자리는 지금 보이는 이름의 차례(--c)다
    const slide = () => {
      const k = rows.findIndex((r) => r.getAttribute('aria-current') === 'true'), seen = rows.filter((r) => !r.parentNode.hidden);
      if (k >= 0) { study.style.setProperty('--k', k); study.style.setProperty('--c', Math.max(0, seen.indexOf(rows[k]))); }
      rows.forEach((r) => { const i = seen.indexOf(r); r.parentNode.classList.toggle('first', i === 0); r.parentNode.classList.toggle('edge', i >= 0 && i % 3 === 0); });
    };
    const eye = new MutationObserver(slide);
    rows.forEach((r) => { eye.observe(r, { attributes: true, attributeFilter: ['aria-current'] }); eye.observe(r.parentNode, { attributes: true, attributeFilter: ['hidden'] }); });
    slide();
    // 책상 위의 물건을 눌러도 그 수업이 열린다. 지금 고른 대상에 없는 수업이면 전체로 넓힌 뒤에 연다
    spots.forEach((s, k) => s.addEventListener('click', () => { if (!rows[k]) return; if (rows[k].parentNode.hidden) $('#cur-tab-all').click(); rows[k].click(); }));
  }
})();
