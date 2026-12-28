// 솔리오 쪽의 움직임: 첫 화면의 밤과 아침, 눌러 보는 앱 화면, 주문 무대.
// 주문 무대는 그림만 그린다. 셈과 답장, 마감은 /shift/solio/workshop.mjs가 같은 입력 칸으로 한다.
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion:reduce)'), phone = matchMedia('(max-width:560px),(max-width:1100px) and (orientation:portrait)'), tall = matchMedia('(max-width:1100px) and (max-aspect-ratio:1/2)');

  /* 첫 화면: 밤에서 아침까지 한 번 흐르고, 아침 장면이 이어서 되풀이된다 */
  const dawn = $('.dawn'), night = $('.in', dawn), day = $('.lp', dawn), hold = $('.pause', dawn);
  let held = !dawn.classList.contains('pm'), seen = true, up = held;
  const cues = [[3.95, 'n1'], [4.6, 'n2'], [4.8, 'n3']];      // 빛이 닿는 차례: 로고, 메뉴, 바닥 줄. 휴대폰은 한꺼번에 닿는다
  const load = (v) => { const u = tall.matches ? v.dataset.m : phone.matches ? v.dataset.p : v.dataset.s; if (v.dataset.now !== u) { v.dataset.now = u; v.preload = 'auto'; v.src = u; } };
  const light = (t) => cues.forEach(([at, c]) => dawn.classList.toggle(c, t < (phone.matches ? 5.25 : at)));
  const morning = () => { up = true; light(99); dawn.classList.remove('pm'); };
  const run = () => {
    const v = up ? day : night;
    (up ? night : day).pause();
    if (held || !seen || document.hidden || dawn.classList.contains('cover')) { v.pause(); return; }      // cover: 누르는 사무실이 영상을 덮었다
    load(v);
    v.play().catch((e) => { if (e.name === 'NotAllowedError') { morning(); held = true; mark(); } });
  };
  const mark = () => { dawn.classList.toggle('held', held); hold.setAttribute('aria-label', held ? hold.dataset.play : hold.dataset.stop); };
  for (const v of [night, day]) v.addEventListener('playing', () => v.classList.add('on'));
  night.addEventListener('timeupdate', () => { light(night.currentTime); if (night.currentTime > 3) load(day); });
  night.addEventListener('ended', () => { up = true; light(99); run(); });
  night.addEventListener('error', () => { if (night.src) { morning(); run(); } });
  hold.hidden = false;
  hold.addEventListener('click', () => { held = !held; mark(); run(); });
  new IntersectionObserver((es) => { const e = es.pop(); seen = e.isIntersecting; run(); }, { threshold: 0.15 }).observe(dawn);
  document.addEventListener('visibilitychange', run);
  mark(); run();

  /* 앱: 노란 단추와 아래의 세 낱말이 화면을 연다. 「오늘」은 앱처럼 밤사이 온 것에서 시작해 하나씩 끝내고 저녁달까지 간다 */
  const scr = $('.scr'), pics = $$('picture', scr), tabs = $$('.app .pick .w8'), line = $('.app .pick .fact span'), next = $('.n', scr), heard = $('[role=status]', scr);
  // 읽어 주는 이름에는 그림 속 단추의 글 뒤에 여기서 하는 일을 붙인다. 듣는 사람이 정말 보내는 단추로 알지 않게 한다
  const story = [['today', '오늘 결재 열기, 다음 장면 보기'], ['today-1', '답장 복사하기, 다음 장면 보기'], ['today-2', '남은 22,000원 받고 건넸어요, 다음 장면 보기'], ['today-3', '확인했어요, 다음 장면 보기'], ['today-4', '닫기, 첫 장면 보기']];
  let now = 'today', job = null, auto = [], used = false, turned = -600;      // now: 보이는 화면, job: 그림을 기다리는 일 하나(p: 열 화면, self: 저절로 넘기는 것)
  const mark3 = (p) => tabs.forEach((x) => { const on = x.dataset.go === p.split('-')[0]; x.setAttribute('aria-pressed', on); if (on) line.textContent = x.dataset.f; });
  const turn = (p) => {
    now = p;
    pics.forEach((x) => x.classList.toggle('on', x.dataset.p === p));
    const i = story.findIndex(([x]) => x === p);
    scr.dataset.v = p.split('-')[0]; scr.dataset.p = p;
    next.hidden = i < 0;
    if (i >= 0) { next.setAttribute('aria-label', story[i][1]); next.dataset.go = story[(i + 1) % story.length][0]; }
  };
  // 그림이 다 풀릴 때까지 기다린다. 못 받은 그림은 주소를 다시 넣어 새로 받고, 기다리는 사이 화면을 돌려 다른 크기의 그림으로 바뀌면 그 그림을 이어 기다린다
  const ready = async (i, live) => {
    i.loading = 'eager';
    if (i.complete && !i.naturalWidth) i.src = i.src;
    for (;;) {
      const was = i.currentSrc;
      try { await i.decode(); return true; } catch { await new Promise((ok) => setTimeout(ok, 50)); }
      if (!live() || (i.complete && i.currentSrc === was)) return i.complete && i.naturalWidth > 0;
    }
  };
  // 고른 낱말은 바로 바뀌고, 그림과 노란 단추는 새 그림이 다 풀렸을 때 함께 바뀐다. 그사이 다시 누르셔도 같은 화면을 기다리고, 그림을 받지 못하면 보던 화면에 그대로 있다
  const wait = (on) => {
    scr.classList.toggle('wait', on);
    if (on) { scr.setAttribute('aria-busy', 'true'); next.setAttribute('aria-busy', 'true'); }
    else { scr.removeAttribute('aria-busy'); next.removeAttribute('aria-busy'); }
  };
  const open = async (p, self) => {
    if (job && job.p === p && (self || !job.self)) return;
    const mine = job = { p, self }, i = $('img', pics.find((x) => x.dataset.p === p)), at = performance.now(), cached = p === now && i.naturalWidth > 0;
    mark3(p);
    wait(!self && !cached);
    const ok = cached || await ready(i, () => job === mine);
    if (job !== mine) return;
    job = null; wait(false);
    if (!ok) { mark3(now); return; }
    if (p !== now) { turn(p); if (self || performance.now() - at > 600) turned = performance.now(); }
    if (!self) tell();
  };
  const tell = () => { heard.textContent = $('.on img', scr).alt; };      // 그림이 바뀐 것을 읽어 주는 도구에도 알린다
  const stop = () => { used = true; auto.forEach(clearTimeout); if (job && job.self) { job = null; wait(false); mark3(now); } };      // 저절로 넘기려고 기다리던 그림도 함께 거둔다
  $$('.app [data-go]').forEach((x) => x.addEventListener('click', (e) => {
    stop();
    if (x !== next || e.timeStamp - turned > 600) open(x.dataset.go);      // 저절로 넘어가거나 늦게 바뀐 바로 뒤의 누름은 앞 화면의 단추를 누른 것이고, 그 다음 화면은 이미 열려 있다
    else tell();
  }));
  // 누르러 온 마우스나 키보드 초점 밑에서 화면이 바뀌지 않게 한다. 단추가 커지며 가만히 있던 마우스에 닿은 것은 누르러 오신 것이 아니다
  let spot = '';
  document.addEventListener('pointermove', (e) => { const here = e.screenX + ',' + e.screenY; if (e.target === next && e.pointerType === 'mouse' && here !== spot) stop(); spot = here; }, { passive: true });
  $('.app').addEventListener('focusin', stop);
  // 처음 보일 때 한 번, 하루를 아침부터 저녁까지 넘겨 눌러 볼 수 있는 화면임을 보인다
  new IntersectionObserver((es, io) => {
    if (!es.pop().isIntersecting) return;
    io.disconnect();
    $$('img', scr).forEach((i) => { i.loading = 'eager'; });
    if (still.matches || phone.matches || used) return;
    [['today-1', 2400], ['today-2', 5800], ['today-3', 8200], ['today-4', 10800], ['today', 14200]].forEach(([p, t]) => auto.push(setTimeout(() => open(p, true), t)));
  }, { threshold: 0.6 }).observe(scr);

  /* 주문 무대: 케이크 42,000원, 토퍼 1,000원. 수량은 단추로도, 숫자를 바로 적어서도 바꾼다 */
  const order = $('.order'), sum = $('.sum', order), say = $('[data-say]', order), cakes = $$('.cakes i', order), [less, more] = $$('.qty button', order);
  const units = $('#trial-units'), topper = $('#trial-topper'), reply = $('#trial-reply'), thread = $('#trial-thread');
  let n = 1, shown = 43000, goal = 43000, tick = 0;
  const won = (v) => v.toLocaleString('ko-KR') + '원';
  const draw = () => {
    if (/^[1-5]$/.test(units.value.trim())) n = +units.value;      // 적는 도중의 빈칸이나 틀린 수에는 앞의 그림을 둔다
    const to = n * (42000 + (topper.checked ? 1000 : 0)), from = shown, t0 = performance.now();
    order.dataset.n = n;
    order.classList.toggle('top1', topper.checked);
    cakes.forEach((c, i) => c.classList.toggle('no', i >= n));
    $('[data-qty]', order).textContent = n + '개';
    less.disabled = n < 2; more.disabled = n > 4;
    if (to === goal) return;
    goal = to;
    say.textContent = thread.hidden ? '견적 ' + won(to) : '';      // 답장을 펼친 뒤에는 아래 계산 칸이 읽어 준다
    cancelAnimationFrame(tick);
    if (still.matches) { shown = to; sum.textContent = won(to); return; }
    const step = (t) => { const k = Math.min(1, (t - t0) / 420), e = 1 - (1 - k) ** 3; shown = k < 1 ? Math.round((from + (to - from) * e) / 100) * 100 : to; sum.textContent = won(shown); if (k < 1) tick = requestAnimationFrame(step); };
    tick = requestAnimationFrame(step);
  };
  const set = (v) => { units.value = v; units.dispatchEvent(new Event('input', { bubbles: true })); };
  less.addEventListener('click', () => { if (n > 1) set(n - 1); });
  more.addEventListener('click', () => { if (n < 5) set(n + 1); });
  units.addEventListener('focus', () => units.select());
  units.addEventListener('input', () => { const d = units.value.trim(); if (/^[06-9]$/.test(d)) { set(+d ? 5 : 1); units.select(); } else draw(); });
  units.addEventListener('change', () => { if (!/^[1-5]$/.test(units.value.trim())) set(Math.min(5, Math.max(1, Math.round(+units.value) || n))); });
  topper.addEventListener('change', draw);
  $('#trial-reset').addEventListener('click', () => setTimeout(draw));      // 되돌리기는 계산 칸이 값을 고친 뒤에 그린다
  addEventListener('pageshow', () => { draw(); setTimeout(draw, 300); });
  // 답장을 펼치면 고르는 줄이 화면 맨 위로 가고 그 아래로 이야기가 이어진다
  reply.addEventListener('click', () => requestAnimationFrame(() => { if (!thread.hidden) $('.order>.pick').scrollIntoView({ block: 'start', behavior: still.matches ? 'auto' : 'smooth' }); }));
  draw();
})();
