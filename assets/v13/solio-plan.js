// 솔리오 소개의 움직임: 사무실 깨우기, 솔리오의 눈, 진짜 홈페이지 셋, 받은 양식 채우기. 화면의 글은 모두 html에 있다. 다른 두 사업의 사업계획서와 채워진 양식은 그 구역의 자료 칸에 있다.
// 주소 뒤에 ?hold를 붙이면 저절로 시작하는 움직임이 멈춘다(시험과 화면 캡처용)
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, narrow = matchMedia('(max-width:700px),(max-aspect-ratio:3/4)'), square = matchMedia('(max-aspect-ratio:9/7)');
  const hold = still || /[?&]hold/.test(location.search), wait = (ms) => new Promise((f) => setTimeout(f, ms));
  const NAME = { cafe: '하루첫잔', house: '반듯집', paddy: '논물지기' };
  const follow = [], relay = (b, hand) => { for (const f of follow) f(b, hand); }; // 첫 화면의 사무실이 바뀌면 아래 구역에 알린다. hand는 손님이 직접 고르신 것이다
  const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const data = (box) => JSON.parse($('script[type="application/json"]', box).textContent);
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
    const gone = () => document.hidden || scrollY > innerHeight * 0.4; // 아래에서 솔리오가 읽기 시작할 즈음에는 사무실을 저절로 바꾸지 않는다
    const got = async (m) => { if (m.complete && !m.naturalWidth) m.src = m.src; for (let n = 0; n < 3; n++) { try { await m.decode(); break; } catch { if (m.complete) break; } } return m.naturalWidth > 0; };
    async function rise(b, hand) {
      top.classList.toggle('warm', now === 'blank'); press(b); // 아침 그림이 아직 안 왔으면 종이에 불빛부터 든다
      const p = pic[b], m = $('img', p), there = await got(m);
      if (want !== b) return;
      top.classList.remove('warm');
      if (!there || (!hand && now !== 'blank' && gone())) { press(now); return; } // 그림을 받지 못했으면 보던 사무실에 그대로 있다가, 다시 누를 때 새로 받는다
      relay(b, hand); // 아래 구역에는 사무실이 실제로 바뀔 때 알린다
      if (now === b || p.matches('.under,.rise')) return; // 아직 밑에 깔린 그림이면 지금 것이 끝난 뒤에 잇는다
      const dawn = now === 'blank', ms = dawn ? 1300 : 850;
      const open = () => { const held = document.activeElement === wake; top.dataset.s = now; if (held) $('.seg [aria-pressed=true]', top).focus({ preventScroll: true }); }; // 그사이 다른 곳으로 옮긴 초점은 가져오지 않는다
      if (still) { now = b; open(); return; }
      pic[now].classList.add('under'); p.style.zIndex = ++z; p.style.setProperty('--tm', `${ms}ms`); p.classList.add('rise'); now = b;
      if (dawn) { top.classList.add('turning'); setTimeout(() => { open(); top.classList.remove('turning'); }, ms * 0.46); } else top.dataset.s = b;
      clearTimeout(end);
      end = setTimeout(() => { for (const e of Object.values(pic)) { e.classList.remove('under', 'rise'); e.style.zIndex = ''; } z = 1; if (want !== now) rise(want, true); }, ms + 40);
    }
    // 저절로 한 바퀴만 돌고 멈춘다. 고르거나 자리를 떠나면 그 자리에서 선다
    async function tour() {
      const me = ++trip; await rise('cafe'); if (still) return;
      for (const b of ['house', 'paddy', 'cafe']) { await wait(b === 'house' ? 4000 : 3400); if (me !== trip || gone()) return; rise(b); }
    }
    for (const e of [wake, plan]) {
      e.addEventListener('click', tour);
      e.addEventListener('pointerenter', () => top.classList.add('warm')); e.addEventListener('pointerleave', () => top.classList.remove('warm'));
    }
    for (const e of picks) e.addEventListener('click', () => { trip++; rise(e.dataset.b, true); });
    addEventListener('resize', lay); for (const m of [narrow, square]) m.addEventListener('change', lay); lay();
    if (!hold) setTimeout(() => { if (now === 'blank' && !gone()) tour(); }, 4200);
  }

  // ── 홈페이지 셋: 그림이 아니라 진짜 홈페이지다. 하나씩 넓어지며 손님이 쓰는 모습을 저절로 보이고, 가리키면 그것이 넓어진다
  const site = (k) => `/shift/solio/made/${k}/`;
  {
    const box = $('.s2-homes'), shelf = $('.shelf', box), panes = $$('li', shelf), flat = matchMedia('(max-width:700px),(max-aspect-ratio:3/4)');
    const easy = navigator.connection?.saveData; // 자료를 아끼는 기기에는 첫 화면 그림만 보낸다
    let on = 0, trip = 0, own = false, seen = false, done = false, k = 1, self = 0;
    const lay = () => {
      const w = shelf.clientWidth, shut = Math.max(88, w * 0.146), open = flat.matches ? panes[0].clientWidth : w - 2 * (shut + 6), dw = flat.matches ? 390 : open > 820 ? 1440 : 1024;
      k = open / dw; for (const [n, v] of [['--open', `${open}px`], ['--shut', `${shut}px`], ['--dw', `${dw}px`], ['--k', k]]) shelf.style.setProperty(n, v);
    };
    shelf.classList.add('wide'); new ResizeObserver(lay).observe(shelf); lay();
    // 진짜 홈페이지가 다 온 뒤에 첫 화면 그림 위로 스며든다. 받지 못하면 그림이 그대로 남는다
    const live = (li) => li.site || (li.site = new Promise((ok) => {
      const f = document.createElement('iframe'); f.tabIndex = -1; f.inert = true; f.setAttribute('aria-hidden', 'true'); f.src = site(li.dataset.k);
      f.addEventListener('load', async () => {
        try { const d = f.contentDocument; if (!$('[data-hero]', d)) throw 0; d.documentElement.style.scrollBehavior = 'auto'; d.head.append(Object.assign(d.createElement('style'), { textContent: '.nav{transition:margin-top .9s cubic-bezier(.65,0,.15,1)}.shut .nav{margin-top:-80px}.say{transition:opacity .5s .35s}.shut .say{opacity:0;transition-delay:0s}' })); d.documentElement.classList.toggle('shut', !flat.matches && li !== panes[on]); await d.fonts?.ready; li.classList.add('live'); ok(f.contentWindow); } catch { f.remove(); li.site = null; ok(null); }
      }, { once: true });
      $('.page', li).append(f);
    }));
    // 보여 드리느라 누른 것을 거꾸로 되돌리고 첫 화면으로 올린다. 다시 볼 때 수와 값이 쌓이지 않는다
    const clear = (li, w) => { for (const undo of (li.done || []).splice(0).reverse()) undo(); w.scrollTo(0, 0); };
    const turn = (i) => { // 물러선 칸은 다 접힌 뒤에 첫 화면으로 돌아간다
      if (i === on) return; const was = panes[on]; on = i; panes.forEach((li, n) => { li.classList.toggle('on', n === i); $('iframe', li)?.contentDocument?.documentElement.classList.toggle('shut', !flat.matches && n !== i); });
      if (flat.matches) { self = Date.now() + 1200; shelf.scrollTo({ left: panes[i].offsetLeft - panes[0].offsetLeft, behavior: still ? 'auto' : 'smooth' }); }
      setTimeout(async () => { const w = panes[on] !== was && await was.site; if (w) clear(was, w); }, 1050);
    };
    // 손님이 하는 일: 자리로 내려가고(go), 누르고(tap), 넘긴다(drag)
    const ride = (li, w, me) => {
      const d = w.document, hand = $('.hand', li), did = li.done = [], rest = async (ms) => { await wait(ms); if (me !== trip) throw 0; };
      const over = (ms, f) => new Promise((ok, no) => { const t0 = performance.now(), step = (t) => { if (me !== trip) return no(0); const p = Math.min(1, Math.max(0, (t - t0) / ms)); f(p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) ** 2); if (p < 1) requestAnimationFrame(step); else ok(); }; requestAnimationFrame(step); });
      const put = (x, y) => { hand.style.left = `${x * k}px`; hand.style.top = `${y * k}px`; hand.classList.add('is-on'); };
      return {
        rest,
        go: async (s, stay) => { hand.classList.remove('is-on', 'is-drag'); const a = w.scrollY, b = $(s, d).getBoundingClientRect().top + a; await over(950, (p) => w.scrollTo(0, a + (b - a) * p)); await rest(stay); },
        tap: async (s, near) => { const e = $(s, d), r = e.getBoundingClientRect(); put(r.left + r.width * (near ?? 0.55), r.top + r.height * 0.55); await rest(600); hand.classList.add('is-down'); e.click(); did.push(() => (e.dataset.step ? $(`[data-step="${-e.dataset.step}"]`, e.parentElement) : e).click()); await rest(130); hand.classList.remove('is-down'); await rest(430); },
        drag: async (s, ms) => { const e = $(s, d), r = e.getBoundingClientRect(), y = r.top + r.height * 0.42; put(r.left + 24, y); await rest(560); did.push(() => e.parentElement.dispatchEvent(new w.PointerEvent('pointerleave', { pointerType: 'mouse' }))); hand.classList.add('is-drag'); await over(ms, (p) => { put(r.left + 24 + (r.width * 0.9 - 24) * p, y); e.value = e.max * p; e.dispatchEvent(new w.Event('input')); }); },
        off: () => hand.classList.remove('is-on', 'is-drag', 'is-down'),
      };
    };
    const ACT = {
      cafe: async ({ rest, go, tap }) => { await rest(1300); await go('#hours', 1500); await go('#menu', 1200); await go('#order', 1100); for (let i = 0; i < 3; i++) await tap('#order [data-step="1"]'); await rest(1300); },
      house: async ({ rest, go, tap, drag }) => { await rest(900); await drag('.room input', 3400); await rest(700); await go('#quote', 500); for (const n of [2, 3, 4]) await tap(`#quote li:nth-child(${n}) [data-pick]`, 0.2); await go('#quote .total', 1700); },
      paddy: async ({ rest, go, tap }) => { await rest(1300); await go('#watch', 4600); await go('#price', 500); for (let i = 0; i < 3; i++) await tap('#price [data-step="1"]'); await rest(1300); },
    };
    async function play(i) {
      const me = ++trip; turn(i); const w = easy ? null : await live(panes[i]); if (me !== trip) return false;
      if (still || !w) { await wait(still ? 0 : 2600); return me === trip; }
      clear(panes[i], w); const act = ride(panes[i], w, me);
      try { await act.rest(1000); await ACT[panes[i].dataset.k](act); return true; } catch { return false; } finally { if (me === trip) act.off(); else $('.hand', panes[i]).classList.remove('is-on', 'is-drag', 'is-down'); }
    }
    // 저절로 한 바퀴만 돌고 첫 칸에서 멈춘다. 손님이 고르시면 그 자리에 선다
    async function tour() {
      for (let i = on; i < panes.length; i++) if (!(await play(i)) || own) return;
      done = true; trip++; turn(0);
    }
    const choose = (i) => { own = true; if (i >= 0 && i !== on) play(i); };
    let spot = '';
    shelf.addEventListener('pointermove', (e) => { // 쪽이 밀려 가만히 둔 마우스 밑으로 칸이 온 것은 고른 것이 아니다
      if (e.pointerType !== 'mouse' || flat.matches) return;
      const was = spot; spot = `${e.clientX},${e.clientY}`; if (was && was !== spot) choose(panes.indexOf(e.target.closest('li')));
    });
    shelf.addEventListener('pointerleave', () => { spot = ''; });
    shelf.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) choose(panes.indexOf(e.target.closest('li'))); });
    shelf.addEventListener('pointerdown', () => { own = true; });
    let settle = 0;
    shelf.addEventListener('scroll', () => { // 좁은 화면에서는 넘겨서 선 칸이 움직인다
      if (!flat.matches || Date.now() < self) return; clearTimeout(settle);
      settle = setTimeout(() => { const x = shelf.scrollLeft, i = panes.map((li, n) => [Math.abs(li.offsetLeft - panes[0].offsetLeft - x), n]).sort((a, b) => a[0] - b[0])[0][1]; choose(shelf.scrollLeft + shelf.clientWidth > shelf.scrollWidth - 4 ? panes.length - 1 : i); }, 160);
    }, { passive: true });
    if (!hold) {
      new IntersectionObserver((es, o) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); if (!easy) live(panes[0]).then(() => { if (!flat.matches) for (const li of panes) live(li); }); } }, { rootMargin: '700px' }).observe(shelf);
      new IntersectionObserver((es) => { const e = es[es.length - 1]; if (e.isIntersecting === seen) return; seen = e.isIntersecting; if (!seen) trip++; else if (!done && !own) tour(); }, { threshold: 0.45 }).observe(shelf);
    }
  }

  // ── 홈페이지 하나를 크게 열어 직접 만져 본다
  {
    const box = document.createElement('dialog');
    box.className = 'full'; box.innerHTML = '<header><span></span><div class="seg" role="group" aria-label="화면 크기"><button type="button" data-w="pc">PC</button><button type="button" data-w="phone">휴대폰</button></div><button class="x" type="button" aria-label="닫기"></button></header><div class="view"></div>';
    document.body.append(box);
    const view = $('.view', box); let now = 'cafe', frame = null;
    // 창(dialog)을 모르는 iOS 15.3까지의 사파리에서도 멈추지 않는다. 그때는 열림 표시만 달고 떼며, 닫힌 소식도 직접 낸다
    const shut = () => { if (typeof box.close === 'function') box.close(); else { box.removeAttribute('open'); box.dispatchEvent(new Event('close')); } };
    const size = () => { const z = view.clientWidth / 1440; box.style.setProperty('--z', z); frame?.classList.toggle('small', z < 0.6); };
    // 홈페이지 안에서 차례를 누르셔도 방문 기록이 쌓이지 않고, 닫기 글쇠는 홈페이지 안에서도 듣는다
    const tame = (d) => {
      d.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#"]'); if (a) { e.preventDefault(); (d.getElementById(a.hash.slice(1)) ?? d.documentElement).scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); } });
      d.addEventListener('keydown', (e) => { if (e.key === 'Escape') shut(); });
    };
    const draw = (w) => { // 크기를 바꾸면 같은 홈페이지가 그 자리에서 다시 짜인다
      box.dataset.w = w; for (const b of $$('.seg button', box)) b.setAttribute('aria-pressed', String(b.dataset.w === w));
      if (frame?.dataset.k !== now) {
        frame?.remove(); frame = document.createElement('iframe'); frame.dataset.k = now; frame.title = `${NAME[now]} 홈페이지`; frame.src = site(now);
        frame.addEventListener('load', (e) => { try { tame(e.target.contentDocument); } catch { /* 받지 못한 쪽 */ } }); view.append(frame);
      } else { try { frame.contentWindow.scrollTo({ top: 0, behavior: 'instant' }); } catch { /* 아직 오지 않은 쪽 */ } }
      size();
    };
    new ResizeObserver(size).observe(view);
    // 방문 기록에는 공개된 견본과 보기 크기만 넣는다. 주소와 다른 구역의 상태는 그대로 둔다.
    const keys = $$('[data-full]');
    const show = (shop, w) => {
      now = shop; $('header span', box).textContent = NAME[now];
      if (!box.open) { if (typeof box.showModal === 'function') box.showModal(); else box.setAttribute('open', ''); }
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
    for (const b of keys) b.addEventListener('click', (e) => {
      if (!box.showModal || e.ctrlKey || e.metaKey || e.shiftKey) return; // 창을 띄우지 못하는 옛 아이폰에서는 그 홈페이지로 바로 간다
      e.preventDefault(); const w = narrow.matches ? 'phone' : 'pc';
      show(b.dataset.full, w);
      if (box.open) remember(w, !!entry());
    });
    for (const b of $$('.seg button', box)) b.addEventListener('click', () => {
      draw(b.dataset.w);
      if (entry()) remember(b.dataset.w, true);
    });
    $('.x', box).addEventListener('click', shut);
    let returning = false;
    const restoreFocus = () => {
      if (box.open) return;
      const button = keys.find(b => b.dataset.full === now);
      if (!button) return;
      button.focus({ preventScroll: true });
      const r = button.closest('li').getBoundingClientRect();
      if (r.bottom < 40 || r.top > innerHeight - 40) button.closest('li').scrollIntoView({ block: 'center', behavior: 'instant' });
    };
    box.addEventListener('close', () => {
      if (box.open) return; // 닫힘 소식보다 다음 견본이 먼저 열린 경우
      frame?.remove(); frame = null;
      document.documentElement.classList.remove('watching');
      restoreFocus();
      if (entry()) { try { returning = true; history.back(); } catch { returning = false; } }
    });
    const restore = () => {
      const v = entry();
      if (v && box.showModal) show(v.shop, v.w);
      else if (box.open) shut();
      else if (returning) requestAnimationFrame(restoreFocus); // 사파리는 이동하면서 먼저 돌려준 초점을 푼다
      returning = false;
    };
    addEventListener('popstate', restore);
    restore();
  }

  // ── 브랜드 셋: 좁은 화면에서 옆으로 넘어갈 때만 자판으로도 넘기게 한다
  for (const e of $$('.s2-kit [data-scroll-x]')) new ResizeObserver(() => { if (e.scrollWidth > e.clientWidth + 1) e.tabIndex = 0; else e.removeAttribute('tabindex'); }).observe(e);

  // ── 받은 양식: 솔리오가 실제로 채운 양식 셋이다. 종이가 위에서부터 차오르고, 다 차면 물러나 사장님이 적을 칸만 남는다
  {
    const box = $('.s2-form'), win = $('.sheet', box), paper = $('.paper', win), num = $('.gap b', box), list = $('.gap ol', box), bef = $('.gap .bef', box), picks = $$('.trio button', box), said = $('[role=status]', box);
    const all = data(box); let biz = 'cafe', own = false, kept = false, near = false, seen = false, done = false, run = 0;
    // 원본의 글과 표를 그대로 편다. 채운 자리는 on, 사장님이 적을 자리는 ask다
    const mark = (f, m) => m.on ? `<span class="on">${esc(m.v)}</span>` : `<span class="ask">${f.left.findIndex((a) => a.s === m.s) + 1}</span>`;
    const lay = (f, bs) => bs.map((b) => {
      if (b.t) { const w = b.t.cols.reduce((a, c) => a + c, 0) || 1; return `<table><colgroup>${b.t.cols.map((c) => `<col style="width:${(c / w * 100).toFixed(2)}%">`).join('')}</colgroup>${b.t.rows.map((r) => `<tr>${r.map((c) => `<td${r.length === 1 && c.cs === b.t.cols.length ? ' class="flat"' : ''}${c.rs ? ` rowspan="${c.rs}"` : ''}${c.cs ? ` colspan="${c.cs}"` : ''}>${lay(f, c.b)}</td>`).join('')}</tr>`).join('')}</table>`; }
      const t = b.p.every((m) => typeof m === 'string') && b.p.join(''); return `<p${t && t.trim() === f.title ? ' class="ttl"' : ''}>${b.p.map((m) => typeof m === 'string' ? esc(m) : mark(f, m)).join('')}</p>`;
    }).join('');
    // 양식마다 글의 양이 다르다. A4 한 장이 알맞게 차는 글자 크기를 고른다
    const spread = (f) => { paper.innerHTML = lay(f, f.sheet); let n = 19; do paper.style.fontSize = `${n}px`; while (paper.offsetHeight > paper.offsetWidth * 1.416 && (n -= 0.5) >= 14); };
    // 종이를 보는 자리: 크기(s)와 높이(y). 목표를 부드럽게 따라간다
    const cam = { s: 1, y: 0 }, goal = { s: 1, y: 0, e: null }; let live = 0, last = 0;
    const put = () => { paper.style.transform = `translate(${(win.clientWidth - paper.offsetWidth * cam.s) / 2}px,${cam.y}px) scale(${cam.s})`; };
    const aim = (e) => { // 칸을 주면 그 칸에 다가가고, 주지 않으면 한 장이 다 보이게 물러난다
      const W = win.clientWidth, H = win.clientHeight, w = paper.offsetWidth, h = paper.offsetHeight, m = narrow.matches ? 0 : H * 0.055; goal.e = e; if (!w || !h) return;
      if (!e) { goal.s = Math.min((W - (narrow.matches ? 0 : 48)) / w, (H - 2 * m) / h); goal.y = (H - h * goal.s) / 2; return; }
      const a = paper.getBoundingClientRect(), b = e.getBoundingClientRect(), k = a.width / w || 1; goal.s = W / w; goal.y = Math.min(0, Math.max(Math.min(0, H - h * goal.s), H * 0.52 - (b.top - a.top + b.height / 2) / k * goal.s));
    };
    const step = (t) => { const k = 1 - Math.exp(-Math.min(64, t - last) / 240); last = t; cam.s += (goal.s - cam.s) * k; cam.y += (goal.y - cam.y) * k; const near = Math.abs(goal.s - cam.s) < 0.0006 && Math.abs(goal.y - cam.y) < 0.3; if (near) Object.assign(cam, { s: goal.s, y: goal.y }); put(); live = near ? 0 : requestAnimationFrame(step); };
    const move = (now) => { if (now || still) { Object.assign(cam, { s: goal.s, y: goal.y }); put(); } else if (!live) { last = performance.now(); live = requestAnimationFrame(step); } };
    new ResizeObserver(() => { aim(goal.e?.isConnected ? goal.e : null); move(true); }).observe(win); paper.classList.add('is-in'); // 글을 펴기 전에도 흰 종이가 놓여 있다
    const end = (f) => { // 다 찬 모습
      for (const e of $$('.on', paper)) e.classList.remove('wait'); num.textContent = f.left.length; list.innerHTML = f.left.map((a, i) => `<li><i>${i + 1}</i>${esc(a.label)}</li>`).join(''); box.dataset.on = '2'; win.removeAttribute('aria-hidden'); aim(null); move(); // 다 채운 종이는 화면을 듣는 분께도 읽힌다
      said.textContent = `${f.title}. 빈칸 ${f.total}개 가운데 ${f.total - f.left.length}개를 채웠습니다. 적을 칸은 ${f.left.map((a) => a.label).join(', ')}입니다.`;
    };
    const press = () => { for (const b of picks) b.setAttribute('aria-pressed', String(b.dataset.b === biz)); };
    const open = () => { const f = all[biz]; press(); win.setAttribute('aria-hidden', 'true'); list.innerHTML = ''; said.textContent = ''; num.textContent = f.total; bef.textContent = `칸이 비어 있는 ${f.name}`; spread(f); return f; }; // 고른 양식을 빈칸인 채로 편다
    const blank = () => { open(); box.dataset.on = '0'; for (const e of $$('.on', paper)) e.classList.add('wait'); aim(null); move(true); };
    async function fill(go) {
      const me = ++run; paper.classList.remove('is-in'); box.dataset.on = '1'; const f = open();
      await document.fonts?.ready; if (me !== run) return false;
      const spots = $$('.on', paper); for (const e of spots) { if (e.offsetHeight > 40) e.classList.add('far'); if (go) e.classList.add('wait'); }
      aim(null); move(true); void paper.offsetWidth; paper.classList.add('is-in');
      if (!go) { end(f); move(true); return true; }
      await wait(1150); if (me !== run) return false;
      for (const [i, e] of spots.entries()) {
        aim(e); move(); if (!i) await wait(620); if (me !== run) return false;
        e.classList.remove('wait'); num.textContent = Math.round(f.total + (f.left.length - f.total) * (i + 1) / spots.length); await wait(e.classList.contains('far') ? 430 : 215); if (me !== run) return false;
      }
      await wait(380); if (me !== run) return false; end(f); return true;
    }
    // 화면에 들어오면 셋을 한 번씩 채워 보이고 멈춘다. 손님이 여기서나 첫 화면에서 고르시면 그 양식에 선다
    // 떠나시면 그 자리에서 멈추고, 돌아오시면 다 찬 양식은 두고 다음 것부터 잇는다
    async function tour() {
      for (let i = picks.findIndex((b) => b.dataset.b === biz), full = box.dataset.on === '2'; ; full = false) {
        if (!full && !(await fill(true))) return; if (kept || i === picks.length - 1) break;
        const me = run; await wait(3600); if (me !== run) return; biz = picks[++i].dataset.b;
      }
      done = true;
    }
    for (const b of picks) b.addEventListener('click', () => { own = done = true; biz = b.dataset.b; fill(!still); });
    follow.push((b, hand) => { if (!hand || own) return; kept = true; biz = b; if (near) fill(seen && !hold); else press(); }); // 여기서 따로 고르신 뒤에는 그대로 둔다
    new IntersectionObserver((es, o) => { if (!es.some((e) => e.isIntersecting)) return; o.disconnect(); near = true; if (own) return; if (hold) fill(false); else if (box.dataset.on === '0') blank(); }, { rootMargin: '900px' }).observe(box);
    new IntersectionObserver((es) => { const e = es[es.length - 1]; if (e.isIntersecting === seen) return; seen = e.isIntersecting; if (hold || own) return; if (!seen) run++; else if (!done) tour(); }, { threshold: 0.45 }).observe(box);
  }

  // ── 솔리오의 눈: 첫 화면 바로 밑에서는 사업계획서 한 장을 읽고, 끝에서는 한 번 눌러 서른 가지를 살핀다
  for (const box of $$('.s2-check')) {
    const reads = box.classList.contains('s2-read'), orb = $('.orb', box), svg = $('svg', orb), said = $('[role=status]', box);
    const [left, right] = $$('.qs', box).map((ul) => $$('li', ul)), line = left.flatMap((e, i) => [e, right[i]]);
    for (const e of line) e.q = [e.innerHTML, e.dataset.k]; // 살피는 말과, 끝난 뒤에 남는 말
    if (reads && !still) box.classList.add('brief'); // 좁은 화면에서는 세 줄을 접고 읽는다. 움직임을 줄인 화면에는 모두 둔다
    // 눈은 구슬 겉의 작은 불빛이다. 살피는 쪽을 보고, 끝나면 웃는다
    const EYE = { calm: [[0, 2], ...[1, 0, -1].flatMap((y) => [-1, 0, 1].map((x) => [x, y])), [0, -2]], joy: [[-2, -0.9], [-1.15, 0.15], [0, 0.6], [1.15, 0.15], [2, -0.9]], shut: [[-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0]] };
    let look = [0, 0], mood = 'calm', run = 0, seen = null, soon = 0;
    const eyes = () => { svg.innerHTML = [-1, 1].flatMap((s) => EYE[mood].map(([a, b]) => { const x = s * 0.284 + a * 0.05 + look[0], y = 0.074 + b * 0.05 + look[1], z = Math.sqrt(Math.max(0, 1 - x * x - y * y)); return `<ellipse cx="${(50 + x * 50).toFixed(2)}" cy="${(50 - y * 50).toFixed(2)}" rx="${(0.95 * (0.35 + 0.65 * z)).toFixed(2)}" ry="0.95" fill="#ffe9cc"/>`; })).join(''); };
    eyes();
    const wrap = () => { // 줄마다 구슬의 둥근 겉을 따라 물러선다
      const flat = narrow.matches, r = orb.offsetWidth / 2, R1 = r * 1.16;
      [left, right].forEach((rows, k) => rows.forEach((e, i) => { const d = (i - (rows.length - 1) / 2) * e.offsetHeight, c = Math.abs(d) < R1 ? Math.sqrt(R1 * R1 - d * d) : 0; e.style.transform = flat ? '' : `translateX(${(k ? -1 : 1) * (r - Math.max(c, r * 0.09))}px)`; }));
    };
    new ResizeObserver(wrap).observe(box); narrow.addEventListener('change', wrap); document.fonts?.ready.then(wrap);
    // 넓은 화면에서는 줄이 구슬의 양옆에, 좁은 화면의 사업계획서는 구슬 아래에 있다
    const gaze = (go, right) => { look = reads && narrow.matches ? [right ? 0.1 : -0.1, -0.1 - go * 0.14] : [right ? 0.13 : -0.13, 0.1 - go * 0.22]; eyes(); };
    const rest = () => { box.dataset.on = '0'; mood = 'calm'; look = [0, 0]; eyes(); said.textContent = ''; for (const e of line) { e.className = ''; e.innerHTML = e.q[0]; } return ++run; };
    async function sweep() {
      const me = rest(); box.dataset.on = '1';
      const lit = line.filter((e) => e.offsetHeight); // 좁은 화면에서 접은 줄은 건너뛴다
      if (!still) for (let i = 0; i < lit.length; i++) { lit[i - 1]?.classList.replace('now', 'ok'); lit[i].className = 'now'; gaze(i / lit.length, i % 2); await wait(reads ? 104 : 78); if (me !== run) return; }
      for (const e of line) e.className = 'ok'; look = [0, 0]; eyes(); await wait(still ? 0 : 420); if (me !== run) return;
      for (const e of line) { e.className = e.q[1] ? 'keep' : ''; if (e.q[1]) e.textContent = e.q[1]; }
      mood = 'joy'; eyes(); box.dataset.on = '2';
      said.textContent = [...$$('.aft', box), ...$$('.left li', box)].map((e) => e.textContent).join('. ');
    }
    orb.addEventListener('click', () => { if (still && box.dataset.on === '2') rest(); else sweep(); }); // 움직임을 줄인 화면에서는 다시 누르면 처음의 줄로 돌아온다
    const glance = (e) => { if (box.dataset.on === '1' || e.pointerType !== 'mouse') return; const b = orb.getBoundingClientRect(), x = (e.clientX - b.x - b.width / 2) / innerWidth, y = (e.clientY - b.y - b.height / 2) / innerHeight; look = [x * 0.32, -y * 0.3]; eyes(); };
    if (!still) box.addEventListener('pointermove', glance);
    const arm = () => { // 화면에 들어오면 한 번만 저절로 시작한다
      seen?.disconnect(); clearTimeout(soon); if (hold) return;
      const at = narrow.matches && !reads ? orb : box;
      seen = new IntersectionObserver((es) => { clearTimeout(soon); if (es[es.length - 1].isIntersecting) soon = setTimeout(() => { seen.disconnect(); if (box.dataset.on === '0') sweep(); }, reads ? 1100 : 1500); }, { threshold: Math.min(0.6, innerHeight * 0.6 / at.offsetHeight) }); // 눕힌 휴대폰처럼 창이 낮으면 구역이 창보다 길다
      seen.observe(at);
    };
    arm();
    // 첫 화면의 사무실이 다른 사업으로 바뀌면 그 사업계획서를 읽는다. 저절로 바뀐 것은 아직 읽기 전일 때만 따른다
    if (reads) {
      const plans = { cafe: line.map((e) => e.q[0]) }; let now = 'cafe';
      for (const [b, rows] of Object.entries(data(box))) plans[b] = rows.flatMap(([name, what, made]) => [`<i>${esc(name)}</i> ${esc(what)}`, esc(made)]);
      follow.push((b, hand) => { if (box.dataset.on === '0' ? b === now : !hand) return; now = b; line.forEach((e, i) => { e.q[0] = plans[b][i]; }); rest(); wrap(); arm(); });
    }
    // 이따금 눈을 깜빡인다
    if (!still) setInterval(async () => { if (box.dataset.on === '1' || mood === 'joy' || document.hidden) return; mood = 'shut'; eyes(); await wait(110); if (mood === 'shut') { mood = 'calm'; eyes(); } }, 3600);
  }
})();
