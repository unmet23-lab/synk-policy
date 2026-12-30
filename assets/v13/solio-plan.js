// 솔리오 소개의 움직임: 사무실 깨우기, 홈페이지 끝까지 보기, 문서 벽, 한 번에 점검. 화면의 글은 html과 shift/solio/sheets.json에 있다.
// 주소 뒤에 ?hold를 붙이면 저절로 시작하는 움직임이 멈춘다(시험과 화면 캡처용)
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, narrow = matchMedia('(max-width:700px),(max-aspect-ratio:3/4)'), square = matchMedia('(max-aspect-ratio:9/7)');
  const hold = still || /[?&]hold/.test(location.search), wait = (ms) => new Promise((f) => setTimeout(f, ms));
  const IMG = '/assets/v13/img/solio-plan/', DAY = '-20261228.webp', NAME = { lamp: '밤나무방', piano: '고른음', paddy: '논물지기' };
  let relay = () => {}; // 첫 화면에서 손님이 고르신 사업을 문서 벽에 알린다
  if (!('registerProperty' in (window.CSS || {}))) document.documentElement.classList.add('fadeonly');

  // ── 하얀 사무실: 사업계획서에서 빛이 번져 나가며 부서가 차례로 깨어나고, 사업계획서를 바꾸면 다 따라 바뀐다
  {
    const top = $('.s2-top'), stage = $('.stage', top), plan = $('.plan', top), wake = $('.wake', top), picks = $$('.seg button', top);
    const pic = Object.fromEntries($$('[data-p]', stage).map((p) => [p.dataset.p, p]));
    // 사업계획서가 놓인 자리를 화면에 맞춘다. 넓은 판은 1600×800, 정사각형에 가까운 판은 1240×1300, 세로 판은 780×1520으로 센다
    const lay = () => {
      const w = stage.clientWidth, h = stage.clientHeight, [W, H, x0, y0, x1, y1] = narrow.matches ? [780, 1520, 340, 1326, 448, 1485] : square.matches ? [1240, 1300, 557, 1084, 663, 1238] : [1600, 800, 772, 584, 878, 738], k = Math.max(w / W, h / H);
      const [ox, oy] = getComputedStyle($('img', stage)).objectPosition.split(' ').map((v, i) => v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v) / ((i ? h - H * k : w - W * k) || 1)); // 자리는 꾸밈 파일이 정한 대로 읽는다
      const a = (w - W * k) * ox + x0 * k, b = (h - H * k) * oy + y0 * k, x = a + (x1 - x0) * k / 2, y = b + (y1 - y0) * k / 2, far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y));
      Object.assign(plan.style, { left: `${a}px`, top: `${b}px`, width: `${(x1 - x0) * k}px`, height: `${(y1 - y0) * k}px` });
      for (const [n, v] of [['--px', x], ['--py', y], ['--ff', far * 0.34], ['--far', far * 1.34]]) stage.style.setProperty(n, `${v}px`);
    };
    // 앞 그림은 새 그림이 다 덮을 때까지 밑에 두고, 밤의 글은 그 사이에 물러났다가 아침의 글로 선다
    let trip = 0, z = 1, end = 0, now = 'blank', want = 'blank';
    const press = (b) => { want = b; for (const e of picks) e.setAttribute('aria-pressed', String(e.dataset.b === b)); };
    const got = async (m) => { if (m.complete && !m.naturalWidth) m.src = m.src; for (let n = 0; n < 3; n++) { try { await m.decode(); break; } catch { if (m.complete) break; } } return m.naturalWidth > 0; };
    async function rise(b, hand) {
      top.classList.toggle('warm', now === 'blank'); press(b); // 아침 그림이 아직 안 왔으면 종이에 불빛부터 든다
      const p = pic[b], m = $('img', p), there = await got(m);
      if (want !== b) return;
      top.classList.remove('warm');
      if (!there) { press(now); return; } // 그림을 받지 못했으면 보던 사무실에 그대로 있다가, 다시 누를 때 새로 받는다
      if (hand) relay(b); // 손님이 고르신 사업은 사무실이 실제로 바뀔 때 문서 벽에도 알린다
      if (now === b || p.matches('.under,.rise')) return; // 아직 밑에 깔린 그림이면 지금 것이 끝난 뒤에 잇는다
      const dawn = now === 'blank', ms = dawn ? 1300 : 850;
      const open = () => { const held = document.activeElement === wake; top.dataset.s = now; if (held) $('.seg [aria-pressed=true]', top).focus({ preventScroll: true }); }; // 그사이 다른 곳으로 옮긴 초점은 가져오지 않는다
      if (still) { now = b; open(); return; }
      pic[now].classList.add('under'); p.style.zIndex = ++z; p.style.setProperty('--tm', `${ms}ms`); p.classList.add('rise'); now = b;
      if (dawn) { top.classList.add('turning'); setTimeout(() => { open(); top.classList.remove('turning'); }, ms * 0.46); } else top.dataset.s = b;
      clearTimeout(end);
      end = setTimeout(() => { for (const e of Object.values(pic)) { e.classList.remove('under', 'rise'); e.style.zIndex = ''; } z = 1; if (want !== now) rise(want); }, ms + 40);
    }
    // 저절로 한 바퀴만 돌고 멈춘다. 고르거나 자리를 떠나면 그 자리에서 선다
    async function tour() {
      const me = ++trip; await rise('lamp'); if (still) return;
      for (const b of ['piano', 'paddy', 'lamp']) { await wait(b === 'piano' ? 4000 : 3400); if (me !== trip || document.hidden || scrollY > innerHeight * 0.7) return; rise(b); }
    }
    for (const e of [wake, plan]) {
      e.addEventListener('click', tour);
      e.addEventListener('pointerenter', () => top.classList.add('warm')); e.addEventListener('pointerleave', () => top.classList.remove('warm'));
    }
    for (const e of picks) e.addEventListener('click', () => { trip++; rise(e.dataset.b, true); });
    addEventListener('resize', lay); for (const m of [narrow, square]) m.addEventListener('change', lay); lay();
    if (!hold) setTimeout(() => { if (now === 'blank' && !document.hidden && scrollY < innerHeight * 0.5) tour(); }, 4200);
  }

  // ── 홈페이지 끝까지 보기
  {
    const box = document.createElement('dialog');
    box.className = 'full'; box.innerHTML = '<header><span></span><div class="seg" role="group" aria-label="화면 크기"><button type="button" data-w="pc">PC</button><button type="button" data-w="phone">휴대폰</button></div><button class="x" type="button" aria-label="닫기"></button></header><div class="view" tabindex="0"><img alt=""></div>';
    document.body.append(box);
    const im = $('img', box), view = $('.view', box); let now = 'lamp';
    const src = (w) => `${IMG}${w === 'pc' ? 'homefull' : 'phonefull'}-${now}${DAY}`;
    // 새 그림이 다 올 때까지 앞서 본 홈페이지를 가리고, 늘 맨 위에서 시작한다
    const draw = (w) => {
      box.dataset.w = w; for (const b of $$('.seg button', box)) b.setAttribute('aria-pressed', String(b.dataset.w === w));
      const u = src(w), show = () => { if (im.getAttribute('src') === u) im.style.visibility = ''; };
      im.style.visibility = 'hidden'; im.alt = `${NAME[now]} 홈페이지의 ${w === 'pc' ? 'PC' : '휴대폰'} 화면 전체`; im.src = u; im.decode().then(show, show); view.scrollTop = 0;
    };
    // 방문 기록에는 공개된 견본과 보기 크기만 넣는다. 주소와 다른 구역의 상태는 그대로 둔다.
    const keys = $$('[data-full]');
    const show = (shop, w) => {
      now = shop;
      if (!box.showModal) { location.href = src(w); return; } // 창을 띄우지 못하는 옛 아이폰에서는 그림을 바로 연다
      $('header span', box).textContent = NAME[now];
      if (!box.open) box.showModal();
      draw(w); document.documentElement.classList.add('watching');
    };
    const entry = () => {
      try {
        const v = history.state?.solioExample;
        if (keys.some(b => b.dataset.full === v?.shop) && ['pc', 'phone'].includes(v.w)) return v;
      } catch { /* 방문 기록을 막은 브라우저 */ }
    };
    const remember = (w, replace) => {
      try {
        history[replace ? 'replaceState' : 'pushState']({ ...history.state, solioExample: { shop: now, w } }, '');
      } catch { /* 방문 기록이 없어도 열고 닫을 수 있다 */ }
    };
    for (const b of keys) b.addEventListener('click', () => {
      const w = narrow.matches ? 'phone' : 'pc';
      show(b.dataset.full, w);
      if (box.open) remember(w, !!entry());
    });
    for (const b of $$('.seg button', box)) b.addEventListener('click', () => {
      draw(b.dataset.w);
      if (entry()) remember(b.dataset.w, true);
    });
    $('.x', box).addEventListener('click', () => box.close());
    let returning = false;
    const restoreFocus = () => {
      if (box.open) return;
      const button = keys.find(b => b.dataset.full === now);
      if (!button) return;
      button.focus({ preventScroll: true });
      const r = button.getBoundingClientRect();
      if (r.bottom < 40 || r.top > innerHeight - 40) button.scrollIntoView({ block: 'center', behavior: 'instant' });
    };
    box.addEventListener('close', () => {
      if (box.open) return; // 닫힘 소식보다 다음 견본이 먼저 열린 경우
      document.documentElement.classList.remove('watching');
      restoreFocus();
      if (entry()) { try { returning = true; history.back(); } catch { returning = false; } }
    });
    const restore = () => {
      const v = entry();
      if (v && box.showModal) show(v.shop, v.w);
      else if (box.open) box.close();
      else if (returning) requestAnimationFrame(restoreFocus); // 사파리는 이동하면서 먼저 돌려준 초점을 푼다
      returning = false;
    };
    addEventListener('popstate', restore);
    restore();
  }

  // ── 브랜드 셋: 좁은 화면에서 옆으로 넘어갈 때만 자판으로도 넘기게 한다
  for (const e of $$('.s2-kit [data-scroll-x]')) new ResizeObserver(() => { if (e.scrollWidth > e.clientWidth + 1) e.tabIndex = 0; else e.removeAttribute('tabindex'); }).observe(e);

  // ── 문서 벽: 솔리오가 실제로 낸 글을 낱장마다 그대로 적는다
  {
    const wall = $('.s2-wall'), pile = $('.pile', wall), one = $('.one', wall), DEPT = { 몽글: '영업', 유주: '회계', 노야: '마케팅', 모루: '디자인', 비토: '기획' };
    const START = { lamp: '견적서', piano: '견적서', paddy: '고객이 겪는 문제' };
    let all = null, biz = wall.dataset.b, at = 0, own = false, near = false, busy = false;
    pile.innerHTML = '<li><button type="button" tabindex="-1" disabled></button></li>'.repeat(45); pile.setAttribute('aria-hidden', 'true'); // 글이 오기 전에도 자리를 지켜 아래 구역이 밀리지 않게 한다. 빈 단추는 낭독기에 읽히지 않는다
    const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
    const body = (s) => { // 값이 적힌 줄은 이름과 값으로 가른다
      if (!s.r) return `<div class="b">${esc(s.b)}</div>`;
      return `<div class="b"><dl>${s.b.split('\n').filter(Boolean).map((l) => { const [a, b] = l.split('\t'); return b ? `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>` : `<div><dt>${esc(a)}</dt></div>`; }).join('')}</dl></div>`;
    };
    const sheet = (s, big) => `<span class="sh"><span class="in"><span class="hdr">${big ? `<img src="${IMG}name-${biz}${DAY}" alt="${NAME[biz]}" width="520" height="150">` : ''}</span><span class="k">${esc(s.k)}</span><h3>${esc(s.t)}</h3>${body(s)}<span class="w"><b>${DEPT[s.w]}</b> ${s.w}</span></span></span>`;
    const fit = () => { for (const e of [pile, one]) { const s = $('.sh', e); if (s) e.style.setProperty('--k', s.clientWidth / 460); } };
    const turn = (i, focus) => {
      const s = all[biz]; at = Math.max(0, Math.min(s.length - 1, i)); one.innerHTML = sheet(s[at], true);
      $$('button', pile).forEach((b, k) => { b.setAttribute('aria-current', String(k === at)); b.tabIndex = k === at ? 0 : -1; if (k === at && focus) b.focus(); }); fit();
    };
    const fill = () => {
      if (!all) return;
      wall.dataset.b = biz; pile.removeAttribute('aria-hidden'); pile.innerHTML = all[biz].map((s) => `<li><button type="button" aria-label="${esc(s.k)}, ${esc(s.t)}">${sheet(s)}</button></li>`).join('');
      turn(Math.max(0, all[biz].findIndex((s) => s.t === START[biz])));
    };
    const nth = (e) => { const b = e?.closest?.('.pile button'); return b && all ? $$('button', pile).indexOf(b) : -1; };
    pile.addEventListener('click', (e) => { const i = nth(e.target); if (i >= 0) turn(i); });
    let spot = '';
    pile.addEventListener('pointermove', (e) => { // 자판으로 넘기면 쪽이 밀려 가만히 둔 마우스 밑으로 다른 종이가 온다. 손이 정말 움직였을 때만 가리킨 종이를 따른다
      const mouse = e.pointerType === 'mouse', was = spot; spot = `${e.clientX},${e.clientY}`;
      if (mouse && spot === was) return;
      const i = nth(mouse ? e.target : document.elementFromPoint(e.clientX, e.clientY)); if (i >= 0 && i !== at) turn(i);
    });
    pile.addEventListener('keydown', (e) => { const d = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 9, ArrowUp: -9 }[e.key]; if (d && all) { e.preventDefault(); turn(at + d, true); } });
    const take = (b) => { biz = b; for (const x of $$('.seg button', wall)) x.setAttribute('aria-pressed', String(x.dataset.b === b)); if (all) fill(); else if (near) load(2); };
    for (const b of $$('.seg button', wall)) b.addEventListener('click', () => { own = true; take(b.dataset.b); });
    relay = (b) => { if (!own) take(b); }; // 여기서 따로 고르신 뒤에는 그대로 둔다
    new ResizeObserver(fit).observe(wall);
    const load = async (left) => { // 글을 받지 못하면 조금 뒤에 다시 받는다. 다 놓친 뒤에도 사업을 누르거나 연결이 돌아오면 또 받는다
      if (all || busy) return;
      busy = true;
      try { const r = await fetch(wall.dataset.sheets); if (!r.ok) throw r; all = await r.json(); } catch { if (left) setTimeout(load, 3000, left - 1); }
      busy = false; fill();
    };
    new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); near = true; load(8); } }, { rootMargin: '900px' }).observe(wall);
    addEventListener('online', () => { if (near) load(2); });
  }

  // ── 한 번 누르는 점검
  {
    const box = $('.s2-check'), orb = $('.orb', box), svg = $('svg', orb), said = $('[role=status]', box);
    const [left, right] = $$('.qs', box).map((ul) => $$('li', ul)), line = left.flatMap((e, i) => [e, right[i]]);
    for (const e of line) e.q = [e.textContent, e.dataset.k]; // 살피는 말과, 끝난 뒤에 남는 할 일
    // 눈은 구슬 겉의 작은 불빛이다. 살피는 쪽을 보고, 끝나면 웃는다
    const EYE = { calm: [[0, 2], ...[1, 0, -1].flatMap((y) => [-1, 0, 1].map((x) => [x, y])), [0, -2]], joy: [[-2, -0.9], [-1.15, 0.15], [0, 0.6], [1.15, 0.15], [2, -0.9]], shut: [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0]] };
    let look = [0, 0], mood = 'calm', run = 0;
    const eyes = () => { svg.innerHTML = [-1, 1].flatMap((s) => EYE[mood].map(([a, b]) => { const x = s * 0.284 + a * 0.05 + look[0], y = 0.074 + b * 0.05 + look[1], z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return `<ellipse cx="${(50 + x * 50).toFixed(2)}" cy="${(50 - y * 50).toFixed(2)}" rx="${(0.95 * (0.35 + 0.65 * z)).toFixed(2)}" ry="0.95" fill="#ffe9cc"/>`; })).join(''); };
    eyes();
    const wrap = () => { // 줄마다 구슬의 둥근 겉을 따라 물러선다
      const flat = narrow.matches, r = orb.offsetWidth / 2, R1 = r * 1.16;
      [left, right].forEach((rows, k) => rows.forEach((e, i) => { const d = (i - (rows.length - 1) / 2) * e.offsetHeight, c = Math.abs(d) < R1 ? Math.sqrt(R1 * R1 - d * d) : 0; e.style.transform = flat ? '' : `translateX(${(k ? -1 : 1) * (r - Math.max(c, r * 0.09))}px)`; }));
    };
    new ResizeObserver(wrap).observe(box); narrow.addEventListener('change', wrap); document.fonts?.ready.then(wrap);
    async function sweep() {
      const me = ++run; box.dataset.on = '1'; mood = 'calm'; said.textContent = '';
      for (const e of line) { e.className = ''; e.textContent = e.q[0]; }
      if (!still) for (let i = 0; i < line.length; i++) { line[i - 1]?.classList.replace('now', 'ok'); line[i].className = 'now'; look = [i % 2 ? 0.13 : -0.13, 0.1 - (i / line.length) * 0.22]; eyes(); await wait(78); if (me !== run) return; }
      for (const e of line) e.className = 'ok'; look = [0, 0]; eyes(); await wait(still ? 0 : 420); if (me !== run) return;
      for (const e of line) { e.className = e.q[1] ? 'keep' : ''; if (e.q[1]) e.textContent = e.q[1]; }
      mood = 'joy'; eyes(); box.dataset.on = '2';
      said.textContent = [...$$('.aft', box), ...$$('.left li', box)].map((e) => e.textContent).join('. ');
    }
    orb.addEventListener('click', sweep);
    const glance = (e) => { if (box.dataset.on === '1' || e.pointerType !== 'mouse') return; const b = orb.getBoundingClientRect(), x = (e.clientX - b.x - b.width / 2) / innerWidth, y = (e.clientY - b.y - b.height / 2) / innerHeight; look = [x * 0.32, -y * 0.3]; eyes(); };
    if (!still) box.addEventListener('pointermove', glance);
    if (!hold) { let t = 0; const o = new IntersectionObserver((es) => { clearTimeout(t); if (es[es.length - 1].isIntersecting) t = setTimeout(() => { o.disconnect(); if (box.dataset.on === '0') sweep(); }, 1500); }, { threshold: 0.6 }); o.observe(narrow.matches ? orb : box); }
    // 이따금 눈을 깜빡인다
    if (!still) setInterval(async () => { if (box.dataset.on === '1' || mood === 'joy' || document.hidden) return; mood = 'shut'; eyes(); await wait(110); if (mood === 'shut') { mood = 'calm'; eyes(); } }, 3600);
  }
})();
