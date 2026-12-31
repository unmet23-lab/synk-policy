// 회사 소개. 첫 문장 속 작은 사무실이 그대로 커져 SYNK의 하루가 되고, 화면을 내리면 시간이 간다.
// 시간 줄을 밀면 하루 어디로든 가고, 낱말을 누르면 그 작은 화면이 커지며 해당 장면으로 넘어간다.
// 스크립트가 없으면 문장, 사무실 한 장, 책상 여섯이 차례로 놓인 보통 쪽이다(about.css).
(() => {
  const $ = (s, r = document) => r.querySelector(s), all = (s, r = document) => [...r.querySelectorAll(s)];
  const day = $('.ab-day'), stage = $('.ab-stage'), win = $('.ab-win');
  if (!day || !win) return;
  const small = matchMedia('(max-width:700px) and (min-height:521px),(max-aspect-ratio:4/5)'), hand = matchMedia('(hover:none)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
  const net = navigator.connection || {}, lean = !!net.saveData || /(^|-)[23]g$/.test(net.effectiveType || '');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), turn = (m) => ((m % 1440) + 1440) % 1440;
  const hhmm = (m) => { m = turn(Math.round(m)); return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };
  const seoul = () => { const d = new Date(Date.now() + 324e5); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
  const top = (el) => el.getBoundingClientRect().top + scrollY, jump = (y) => scrollTo({ top: y, behavior: 'instant' });

  // ── 화면 속 움직임: 보이는 것만 틀고, 멈춤 단추 하나로 모두 멈춘다
  let stopped = calm.matches, playing = null;
  const eyes = new Map(), clips = all('main video[loop]');
  const av1 = (() => { try { return !!document.createElement('video').canPlayType('video/mp4; codecs="av01.0.08M.08"'); } catch (e) { return false; } })();
  const load = (v) => {
    const url = (av1 && !v.dataset.noAv1 && v.dataset.av1) || v.dataset.src;
    if (url && v.dataset.now !== url) { v.dataset.now = url; v.src = url; }
  };
  const roll = (v) => { const go = eyes.get(v) && !stopped && (!v.closest('.ab-show') || v === playing); if (go) { load(v); v.play().catch(() => {}); } else if (!v.paused) v.pause(); };
  clips.forEach((v) => v.addEventListener('error', () => {
    if (v.dataset.av1 && v.dataset.now === v.dataset.av1 && !v.dataset.noAv1) {
      v.dataset.noAv1 = '1';
      roll(v);
    }
  }));
  if (!lean) {
    const o = new IntersectionObserver((es) => es.forEach((e) => { eyes.set(e.target, e.isIntersecting); roll(e.target); }), { threshold: 0.12 });
    clips.forEach((v) => o.observe(v));
  }
  const pauses = all('.ab-pause'), mark = () => { document.documentElement.classList.toggle('ab-stopped', stopped); for (const b of pauses) { b.hidden = lean; b.setAttribute('aria-label', stopped ? b.dataset.play : b.dataset.stop); } };
  for (const b of pauses) b.addEventListener('click', () => { stopped = !stopped; mark(); clips.forEach(roll); });
  mark();

  // ── 하루. 단위는 화면 높이의 100분의 1이다. 길이가 늘 같아야 다른 장면의 주소(#solio 등)가 제자리에 선다
  const GROW = 80, OPEN = 40, HOUR = 6, HOLD = 44, TOTAL = GROW + OPEN + 24 * HOUR + 3 * HOLD; // about.css의 .js .ab-day 높이와 같다
  const desks = all('.ab-desk'), marks = desks.map((d) => +d.dataset.t);
  // 어디로 나가셨든 뒤로 가기로 돌아오시면 보던 하루와 자리를 그대로 편다. 새로 고침이나 새 방문은 지금 서울에서 시작한다
  const KEY = () => 'ab ' + location.pathname + location.hash;
  let N0, stops, seg, left = null;
  try { const nav = performance.getEntriesByType('navigation')[0], act = window.navigation && window.navigation.activation; if ((act && act.navigationType === 'traverse') || (nav && nav.type === 'back_forward')) left = JSON.parse(sessionStorage.getItem(KEY())); } catch (e) { /* 저장을 막은 브라우저 */ }
  const plan = (n = seoul()) => { N0 = n; stops = desks.filter((d) => 'stop' in d.dataset).map((d) => ({ o: turn(+d.dataset.t - N0), i: desks.indexOf(d) })).sort((a, b) => a.o - b.o);
    let y = GROW + OPEN, t = 0; seg = [[0, y, 0, 0]];
    for (const s of stops) { const d = (s.o - t) / 60 * HOUR; seg.push([y, y + d, t, s.o], [y + d, y + d + HOLD, s.o, s.o, s.i]); s.y = y + d + HOLD / 2; y += d + HOLD; t = s.o; }
    seg.push([y, TOTAL, t, 1440]); };
  plan(left ? left.n : undefined);
  const timeAt = (y) => { for (const s of seg) if (y <= s[1]) return { o: s[1] > s[0] ? s[2] + (s[3] - s[2]) * (y - s[0]) / (s[1] - s[0]) : s[2], i: s[4] }; return { o: 1440 }; };
  const placeOf = (o) => { for (const s of stops) if (Math.abs(s.o - o) < 9) return s.y; if (o <= 0) return GROW + OPEN; for (const s of seg) if (s[3] > s[2] && o <= s[3]) return s[0] + (s[1] - s[0]) * (o - s[2]) / (s[3] - s[2]); return TOTAL; };
  const unit = () => (day.offsetHeight - stage.offsetHeight) / TOTAL;

  const sky = $('.ab-sky', win), film = $('video', sky), still = $('img', sky), slot = $('[data-k=day] .t', stage), word = slot.closest('a');
  const num = $('.ab-clock b', win), job = $('.ab-clock span', win), jobs = JSON.parse($('#ab-jobs').textContent), jobAt = (m) => { m = turn(m); let r = jobs[jobs.length - 1]; for (const j of jobs) if (j[0] <= m + 0.5) r = j; return r[1]; };
  const live = $('.ab-live', win), tape = $('.ab-tape', win), cv = $('canvas', tape), cx = cv.getContext('2d');
  const tell = () => { $('b', live).textContent = hhmm(N0); $('span', live).textContent = jobAt(N0); };
  tell();

  // 멈춘 순간에는 그 시각의 고운 그림을 한 장 받아 얹는다. 10분에 한 장씩 있다
  let tall = small.matches, bucket = -1;
  const stillUrl = (s) => day.dataset.day + day.dataset.h.substr(((tall ? 144 : 0) + s) * 16, 16) + '/' + (tall ? 't-' : 'w-') + String(s).padStart(3, '0') + '.webp';
  const settle = (m) => { const s = Math.floor(turn(m) / 10); if (s === bucket) { if (still.dataset.s === String(s)) still.classList.add('on'); return; } bucket = s; const im = new Image(), u = stillUrl(s); im.onload = () => { if (bucket === s) { still.src = u; still.dataset.s = s; still.classList.add('on'); } }; im.src = u; };
  // 하루 영상은 통째로 받아 자리를 옮긴다. 조각으로 받으면 빨리 밀 때 그림이 시계를 못 따라온다
  let asked = '', turnNo = 0;
  const loadFilm = () => { const u = tall ? day.dataset.t : day.dataset.w; if (lean || asked === u) return; asked = u; const me = ++turnNo;
    const own = location.hostname === 'synk.im' ? fetch(u) : Promise.reject(); // 영상 창고는 synk.im에서만 통째로 내준다. 다른 데서는 주소를 바로 건다
    own.then((r) => { if (!r.ok) throw 0; return r.blob(); }).then((b) => URL.createObjectURL(b)).catch(() => u).then((s) => { const put = (s) => { if (me !== turnNo) return; film.onerror = s === u ? null : () => put(u); film.src = s; film.load(); const p = film.play(); if (p) p.then(() => film.pause()).catch(() => {}); }; put(s); }); }; // 받아 둔 것을 못 트는 브라우저에는 주소를 바로 건다
  const seek = (m) => { if (film.readyState < 2 || film.seeking) return; const v = Math.min(film.duration - 0.03, turn(m) / 1440 * film.duration); if (Math.abs(film.currentTime - v) > 0.012) film.currentTime = v; };

  let W = 0, H = 0, cur = 0, goal = 0, shown = '', idle = 0, full = false, byTape = !!(left && left.tape), home = !left, hold = null, before = 0, seen = true, big = 0;
  const ppm = () => (tall ? 1.35 : 2.3); // 1분이 몇 px인가
  const size = () => { const r = tape.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); cx.setTransform(d, 0, 0, d, 0, 0); shown = ''; };
  const draw = (m) => { cx.clearRect(0, 0, W, H); cx.fillStyle = '#fff'; cx.textAlign = 'center'; cx.font = '400 14px "Inter Tight"'; const p = ppm(), half = W / 2 / p;
    for (let t = Math.floor((m - half) / 10) * 10; t <= m + half + 10; t += 10) { const x = W / 2 + (t - m) * p, hr = t % 60 === 0; cx.globalAlpha = hr ? 0.9 : 0.34; cx.fillRect(Math.round(x), 0, 1, hr ? 22 : 10);
      if (hr) { cx.globalAlpha = Math.abs(x - W / 2) < 34 ? 0 : 0.92 * clamp((Math.min(x, W - x) - 22) / 26, 0, 1); cx.fillText(hhmm(t), x, H - 18); } }
    cx.globalAlpha = 1; for (const t of marks) for (const k of [-1440, 0, 1440, 2880]) { const x = W / 2 + (t + k - m) * p; if (x > -20 && x < W + 20) cx.fillRect(Math.round(x) - 1, 0, 3, 36); } };
  const paint = (m) => { const s = hhmm(m); if (s === shown) return; shown = s; num.textContent = s; const j = jobAt(m); if (job.textContent !== j) job.textContent = j; if (full) draw(turn(m)); tape.setAttribute('aria-valuenow', turn(Math.round(m))); tape.setAttribute('aria-valuetext', s + ' ' + j); };

  const frame = (now) => {
    if (!seen) return;
    const dt = Math.min(60, now - before); before = now;
    const y = clamp((scrollY - top(day)) / unit(), 0, TOTAL), p = clamp(y / GROW, 0, 1), e = calm.matches ? +(p > 0.4) : p * p * (3 - 2 * p), was = full;
    full = e > 0.999;
    if (full !== was) { win.classList.toggle('full', full); shown = ''; }
    if (+(p > 0.02) !== big) { big = +(p > 0.02); win.style.pointerEvents = big ? 'auto' : ''; } // 커지기 시작하면 가려진 낱말이 눌리지 않는다
    if (!full) { // 문장 속 자리에서 화면 전체로
      const a = slot.getBoundingClientRect(), b = stage.getBoundingClientRect(), q = 1 - e;
      win.style.clipPath = `inset(${(a.top - b.top) * q}px ${(b.right - a.right) * q}px ${(b.bottom - a.bottom) * q}px ${(a.left - b.left) * q}px)`;
      sky.style.transform = `translate(${(a.left + a.width / 2 - b.left - b.width / 2) * q}px,${(a.top + a.height / 2 - b.top - b.height / 2) * q}px) scale(${1 - (1 - Math.max(a.width / b.width, a.height / b.height)) * q})`;
    } else if (!was) win.style.clipPath = sky.style.transform = 'none';
    if (y < GROW + OPEN && home && !hold && seoul() !== N0) { const old = N0; plan(); if (y < 1) cur += old - N0; tell(); idle = 0; } // 「지금 서울」이 보이는 동안에는 분이 바뀌는 대로 따라간다
    const at = timeAt(y); goal = at.o;
    if (y < 1 && stopped) { if (++idle === 8) settle(N0 + cur); } // 멈춤을 누른 그 시각에 선다
    else if (y < 1 && film.readyState > 1) { cur = turn(cur + dt * 0.05); idle = 0; still.classList.remove('on'); } // 맨 위에서는 작은 화면 속 하루가 저절로 돈다
    else { if (y < GROW + OPEN && cur > 720) cur -= 1440; const d = goal - cur;
      if (Math.abs(d) > 0.4) { cur += calm.matches || lean ? d : d * (hold ? 0.42 : 0.16); idle = 0; if (film.readyState > 1) still.classList.remove('on'); } else { cur = goal; if (++idle === 8) settle(N0 + cur); } }
    paint(N0 + cur); if (idle < 8) seek(N0 + cur);
    let on = at.i ?? -1; if (byTape && on < 0) on = marks.findIndex((t) => { const g = turn(t - N0 - goal); return Math.min(g, 1440 - g) < 12; });
    if (!full || Math.abs(goal - cur) > 16) on = -1;
    win.classList.toggle('roll', y > GROW + OPEN - 8); win.classList.toggle('near', on > -1); desks.forEach((d, i) => d.classList.toggle('on', i === on));
    requestAnimationFrame(frame);
  };

  // 시간 줄을 잡고 민다. 놓으면 밀던 힘만큼 더 가고, 책상 가까이에서 멈추면 그 책상 앞에 선다
  let vel = 0, fling = 0, aim = -9;
  const go = (o) => jump(top(day) + placeOf(clamp(o, 0, 1440)) * unit());
  const here = () => timeAt(clamp((scrollY - top(day)) / unit(), 0, TOTAL)).o; // 자판을 빨리 눌러도 한 걸음도 잃지 않게 지금 자리에서 센다
  const near = (o, r) => marks.map((t) => turn(t - N0)).find((x) => Math.abs(x - o) < r);
  tape.addEventListener('pointerdown', (e) => { if (e.button || !full) return; cancelAnimationFrame(fling); const o = here(); hold = { x: e.clientX, o, p: o, moved: 0, t: performance.now() }; vel = 0; tape.setPointerCapture(e.pointerId); });
  tape.addEventListener('pointermove', (e) => { if (!hold) return; const dx = e.clientX - hold.x; hold.moved = Math.max(hold.moved, Math.abs(dx)); if (hold.moved < 4) return; byTape = true; tape.classList.remove('hint'); const o = hold.o - dx / ppm(), t = performance.now(); vel = vel * 0.6 + (o - hold.p) / Math.max(8, t - hold.t) * 0.4; hold.p = o; hold.t = t; go(o); });
  const drop = (e) => { if (!hold) return; const c = hold; hold = null; if (e.type === 'pointercancel') return; // 세로로 쓸어 내린 것이라 브라우저가 가져갔다
    if (c.moved < 4) { byTape = true; tape.classList.remove('hint'); const o = goal + (e.clientX - tape.getBoundingClientRect().left - W / 2) / ppm(); scrollTo({ top: top(day) + placeOf(clamp(near(o, 22) ?? o, 0, 1440)) * unit(), behavior: calm.matches ? 'auto' : 'smooth' }); return; }
    let o = c.p; const end = () => { const s = near(o, 16); if (s !== undefined) go(s); };
    const run = () => { vel *= 0.94; o += vel * 16; go(o); if (Math.abs(vel) > 0.02 && o > 0 && o < 1440) fling = requestAnimationFrame(run); else end(); };
    if (Math.abs(vel) > 0.1 && performance.now() - c.t < 90 && !calm.matches) run(); else end(); };
  tape.addEventListener('pointerup', drop); tape.addEventListener('pointercancel', drop);
  tape.addEventListener('keydown', (e) => { const k = { ArrowRight: 10, ArrowUp: 10, ArrowLeft: -10, ArrowDown: -10, PageUp: 60, PageDown: -60 }[e.key]; if (!k || !full || !seen) return; e.preventDefault(); byTape = true; tape.classList.remove('hint'); const h = here(); aim = clamp((Math.abs(h - aim) < 2 ? aim : h) + k, 0, 1440); go(aim); }); // 화면은 px 단위로 멈추니 겨눈 시각을 따로 둔다
  for (const t of ['wheel', 'touchmove', 'keydown']) addEventListener(t, (e) => { if (t === 'keydown' ? e.target !== tape && /^(Page|Arrow|Home|End| )/.test(e.key) : t === 'wheel' || !hold || hold.moved < 4) byTape = false; }, { passive: true }); // 줄을 옆으로 미는 동안만 줄로 온 것이다
  // 커지는 중인 사무실을 누르면 마저 커진다
  win.addEventListener('click', () => { if (!full && big) scrollTo({ top: top(day) + (GROW + 4) * unit(), behavior: calm.matches ? 'auto' : 'smooth' }); });

  // 한 쪽씩 넘기는 자판은 한 번에 거의 한 화면을 간다. 그 사이에 멈출 책상이 있으면 그 앞에 선다
  let leaf = null;
  addEventListener('keydown', (e) => {
    const k = e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? 1 : e.key === 'PageUp' || (e.key === ' ' && e.shiftKey) ? -1 : 0;
    if (!k || !seen || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,select,[role=slider]') || (e.key === ' ' && e.target.closest('button,a'))) return;
    const y = leaf && e.timeStamp - leaf.t < 700 ? leaf.y : (scrollY - top(day)) / unit(), s = stops.filter((s) => (s.y - y) * k > 2 && (s.y - y) * k < 92).sort((a, b) => (a.y - b.y) * k)[0];
    if (!s) return (leaf = null);
    e.preventDefault(); leaf = { y: s.y, t: e.timeStamp }; scrollTo({ top: top(day) + s.y * unit(), behavior: calm.matches ? 'auto' : 'smooth' });
  });

  // 자판으로 옮겨 다닐 때, 초점이 간 것이 가려져 있지 않게 화면을 데려온다
  let led = false;
  const focusVis = (el) => { if (!el || typeof el.matches !== 'function') return false; try { return el.matches(':focus-visible'); } catch (e) { return el.matches(':focus'); } };
  tape.addEventListener('focus', () => { if (!full && !led) jump(top(day) + (GROW + 4) * unit()); });
  $('.ab-line').addEventListener('focusin', (e) => { if (full && focusVis(e.target)) jump(top(day)); });

  // ── 낱말을 누르면 작은 화면이 커지며 그 장면으로 간다
  const team = (() => { // 여섯 팀: 가리키거나 지나가는 줄의 작품이 옆에 뜬다
    const rows = all('.ab-teams [data-i]'), shows = all('.ab-show > *'); let now = -1;
    const pick = (i) => { if (i === now || !shows[i]) return; now = i; rows.forEach((a, k) => a.classList.toggle('on', k === i)); shows.forEach((v, k) => v.classList.toggle('on', k === i)); const old = playing; playing = shows[i].matches('video') ? shows[i] : null; if (old) roll(old); if (playing) roll(playing); };
    rows.forEach((a, i) => { a.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) pick(i); }); // 화면만 움직여 커서 밑에 들어온 줄은 고른 것이 아니다
      a.addEventListener('focus', () => pick(i)); });
    // 손가락으로 보는 화면에서는 화면 한가운데를 지나는 줄이 고른 줄이다
    const o = new IntersectionObserver((es) => { if (small.matches || hand.matches) for (const e of es) if (e.isIntersecting) pick(rows.indexOf(e.target)); }, { rootMargin: '-50% 0px -50%' });
    rows.forEach((a) => o.observe(a)); pick(0);
    // 골라 둔 줄로 데려갈 때 줄 윗선이 설 자리. 휴대폰에서는 위쪽 그림(38vh) 바로 밑이고, 어디서든 화면 한가운데가 그 줄 안에 든다
    return (i) => { pick(i); if (!small.matches && !hand.matches) return Math.max(top($('#teams')), top(rows[i]) + rows[i].offsetHeight + 24 - innerHeight); const h = rows[i].offsetHeight, mid = innerHeight / 2; return top(rows[i]) - (small.matches ? Math.max(innerHeight * 0.38, mid - h + 4) : mid - h / 2); };
  })();
  const land = (a) => { const to = $(a.hash), row = +a.dataset.i ? team(+a.dataset.i) : (a.dataset.i && team(0), null); // 첫 팀은 칸의 맨 위에 있다
    if (location.hash !== a.hash) history.pushState(null, '', a.hash); jump(a === word ? top(day) + (GROW + 4) * unit() : row ?? top(to)); const h = $('h2', to); if (h && a !== word) { h.tabIndex = -1; h.focus({ preventScroll: true }); } };
  let trip = 0;
  for (const a of all('.ab-line [data-full]')) for (const t of ['pointerenter', 'focus', 'touchstart']) a.addEventListener(t, () => { new Image().src = a.dataset.full; }, { once: true, passive: true });
  for (const a of all('.ab-line [data-k]')) a.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault();
    const me = ++trip; for (const old of all('.ab-fly')) old.remove(); // 나중에 고른 곳이 이긴다
    if (a === word) { byTape = false; loadFilm(); led = true; tape.focus({ preventScroll: true }); led = false; if (calm.matches) land(a); else { if (location.hash !== a.hash) history.pushState(null, '', a.hash); scrollTo({ top: top(day) + (GROW + 4) * unit(), behavior: 'smooth' }); } return; }
    if (calm.matches) return land(a);
    const t = $('.t', a), r = t.getBoundingClientRect(), fly = document.createElement('div'), w = innerWidth, h = innerHeight, im = new Image(), near = new Image(), thumb = t.firstElementChild;
    fly.className = 'ab-fly'; fly.style.cssText = `--t:${r.top}px;--l:${r.left}px;--r:${w - r.right}px;--b:${h - r.bottom}px;--x:${r.left + r.width / 2 - w / 2}px;--y:${r.top + r.height / 2 - h / 2}px;--s:${Math.max(r.width / w, r.height / h)}`;
    near.src = thumb.poster || thumb.src; im.src = a.dataset.full; im.className = 'big'; near.alt = im.alt = ''; if (a.dataset.pos) im.style.objectPosition = a.dataset.pos; fly.append(near, im); document.body.append(fly);
    im.decode().then(() => im.classList.add('come')).catch(() => {});
    fly.getBoundingClientRect(); fly.classList.add('on'); setTimeout(() => { if (me !== trip) return; land(a); fly.classList.add('off'); setTimeout(() => fly.remove(), 420); }, 640);
  });

  // ── 시작
  // 휴대폰을 눕히거나 창 너비를 바꾸면 하루의 길이가 달라진다. 보던 시각, 보던 칸을 그대로 이어 보인다
  const parts = all('main > section'); let wide = innerWidth, high = stage.offsetHeight, spot = null;
  const keep = () => { for (const s of parts) { const r = s.getBoundingClientRect(); if (r.bottom > 1) { spot = s === day ? [day, (scrollY - top(day)) / unit()] : [s, -r.top / r.height]; return; } } spot = null; };
  addEventListener('scroll', () => { if (innerWidth === wide && stage.offsetHeight === high) keep(); }, { passive: true });
  const back = () => { if (innerWidth === wide && stage.offsetHeight === high) return; wide = innerWidth; high = stage.offsetHeight; if (spot && scrollY > 0) jump(spot[0] === day ? top(day) + spot[1] * unit() : top(spot[0]) + spot[1] * spot[0].offsetHeight); };
  const fit = () => { const k = small.matches; back(); if (k !== tall) { tall = k; bucket = -1; if (asked) loadFilm(); } size(); idle = 0; };
  addEventListener('resize', fit); new ResizeObserver(fit).observe(stage); // 휴대폰에서는 resize가 화면이 실제로 바뀌기 전에 오기도 한다
  film.addEventListener('loadeddata', () => { idle = 0; shown = ''; });
  if (document.fonts) document.fonts.ready.then(() => { shown = ''; });
  size(); settle(N0);
  new IntersectionObserver((es) => { const was = seen; seen = es[es.length - 1].isIntersecting; if (seen && !was) { before = performance.now(); requestAnimationFrame(frame); } }).observe(day);
  before = performance.now(); requestAnimationFrame(frame);
  const ready = (f) => { if (document.readyState === 'complete') f(); else addEventListener('load', () => setTimeout(f), { once: true }); };
  if (left) ready(() => { const y = top(day) + left.y * unit(); if (Math.abs(scrollY - y) > 2) jump(y); requestAnimationFrame(() => { home = true; }); });
  addEventListener('pagehide', () => { try { sessionStorage.setItem(KEY(), JSON.stringify({ n: N0, tape: byTape, y: (scrollY - top(day)) / unit() })); } catch (e) { /* 저장을 막은 브라우저 */ } });
  const later = () => (window.requestIdleCallback || ((f) => setTimeout(f, 600)))(loadFilm);
  ready(later);
})();
