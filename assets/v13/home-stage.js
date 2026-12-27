// synk.im 홈(/, /en/): 장면 넷이 저절로 넘어가고, 아래 이름을 가리키면 그 장면이 선다
(() => {
  const root = document.documentElement, stage = document.querySelector('.stage');
  const all = (s, el = stage) => [...el.querySelectorAll(s)];
  const scenes = all('.scene'), names = stage.querySelector('.doors'), doors = all('.doors a'), button = stage.querySelector('.pause');
  const films = scenes.map((s) => all('video[data-src]', s)), loops = films.flat();
  // 첫 장면은 영상의 첫 컷 둘을 다 보여 주고, 나머지는 읽을 만큼만 머문다
  const STAY = [6500, 4500, 4500, 4500];
  // 움직임 줄이기나 데이터 절약을 켠 손님에게는 그림만 보이고, 단추를 누르면 그때 받는다
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), net = navigator.connection;
  let saving = !!(net && net.saveData), stopped = calm.matches || saving;
  // held는 지금 고르고 있는 이름을 고른 차례대로 담는다([['mouse', 장면], ['key', 장면]]). finger는 이름에 마지막으로 닿은 것이 손가락인지다
  let at = 0, held = [], finger = false, timer = 0, turn = 0;
  const after = (i) => (i + 1) % scenes.length;

  /* ── 그림의 판 ── */
  // 화면 비율에 맞는 판을 고른다. 솔리오 장면의 판은 stage의 data-v에 적어 css도 같은 것을 따른다.
  // 휴대폰에서는 고른 판에 그림을 묶어 둔다. 쪽을 밀어 주소창이 접힐 때마다 비율이 달라져 그림이 바뀌는 것을 막는다
  const pictures = all('picture'), touch = matchMedia('(hover:none),(pointer:coarse)'), phone = matchMedia('(max-width:560px),(max-aspect-ratio:17/20)');
  let wide, tall, upright;
  const sort = () => {
    wide = innerWidth;
    tall = innerHeight;
    upright = phone.matches;
    pictures.forEach((p) => {
      const list = all('source', p);
      list.forEach((s) => { s.dataset.media = s.dataset.media || s.media; });
      const pick = list.find((s) => matchMedia(s.dataset.media).matches);
      list.forEach((s) => { s.media = touch.matches ? (s === pick ? 'all' : 'not all') : s.dataset.media; });
      p.dataset.v = pick ? pick.dataset.v : '';
    });
    stage.dataset.v = stage.querySelector('.office picture').dataset.v;
  };
  const barMoved = () => touch.matches && innerWidth === wide && upright === phone.matches && Math.abs(innerHeight - tall) < 160;
  sort();

  /* ── 영상 ── */
  // 밑에 깔린 그림과 같은 판을 받는다. 화면을 돌리면 자리를 지킨 채 그 판으로 바꾼다
  const fit = (v) => v.dataset['src' + v.previousElementSibling.dataset.v.toUpperCase()] || v.dataset.src;
  const load = (v) => {
    const url = fit(v);
    if (v.dataset.now === url) return;
    const time = v.currentTime;
    v.dataset.now = url;
    v.classList.remove('on');
    v.muted = true;
    v.preload = 'auto';
    v.src = url;
    if (time) v.addEventListener('loadedmetadata', () => { v.currentTime = time % v.duration; }, { once: true });
  };
  const clear = (v) => {
    v.classList.remove('on');
    delete v.dataset.now;
    v.removeAttribute('src');
    v.load();
  };
  // 받다 만 영상 가운데 지금도 다음에도 안 쓰는 것은 그만 받는다. 한 번이라도 돈 영상은 그대로 둔다
  const drop = (v, i) => { if (v.dataset.now && !v.classList.contains('on') && (stopped || ![...films[i], ...films[after(i)]].includes(v))) clear(v); };
  const run = (v) => {
    if (stopped || document.hidden || !films[at].includes(v)) { v.pause(); return; }
    load(v);
    // 절전 모드처럼 브라우저가 저절로 도는 것을 막으면 단추를 재생으로 바꿔, 누르면 돌게 한다
    v.play().catch((e) => { if (e.name === 'NotAllowedError' && loops.every((x) => x.paused)) stop(true); });
  };
  // 다음 장면의 영상은 지금 장면이 다 돌기 시작한 뒤에 미리 받는다
  const ahead = () => { if (!stopped && films[at].every((v) => v.classList.contains('on'))) films[after(at)].forEach(load); };
  loops.forEach((v) => v.addEventListener('playing', () => { v.classList.add('on'); ahead(); }));

  /* ── 장면 넘기기 ── */
  // 그림이 다 펼쳐진 장면만 세운다. 느린 통신에서도, 그림을 못 받아도 빈 장면이 나오지 않는다
  const whole = (i) => all('img', scenes[i]).every((m) => m.complete && m.naturalWidth);
  // 기다리는 사이에 화면을 돌리면 그림이 다른 판으로 바뀐다. 그때는 새 그림을 다시 기다린다
  const ready = (i, left = 5) => Promise.all(all('img', scenes[i]).map((m) => m.decode().catch(() => {})))
    .then(() => whole(i) || (left > 0 && all('img', scenes[i]).some((m) => !m.complete) && ready(i, left - 1)));
  const wait = () => {
    clearTimeout(timer);
    const mine = ++turn;
    if (stopped || held.length || document.hidden) return;
    const go = (i, left) => ready(i).then((ok) => { if (mine === turn) { if (ok) show(i); else if (left) go(after(i), left - 1); else wait(); } });
    timer = setTimeout(() => go(after(at), scenes.length), STAY[at]);
  };
  const show = (i) => {
    at = i;
    stage.dataset.at = i;
    delete stage.dataset.pick;
    loops.forEach((v) => { drop(v, i); run(v); });
    ahead();
    wait();
  };
  // 고른 장면은 바로 세운다. 그림이 아직이면 이름만 먼저 검게 뒤집고, 장면은 그림이 오는 대로 세운다
  const choose = (i) => {
    if (whole(i)) { show(i); return; }
    stage.dataset.pick = i;
    clearTimeout(timer);
    const mine = ++turn;
    ready(i).then((ok) => { if (ok && mine === turn) show(i); });
  };
  const stop = (on) => {
    stopped = on;
    root.classList.toggle('stopped', on);
    button.setAttribute('aria-label', on ? button.dataset.play : button.dataset.stop);
    again();
  };

  // 이름을 마우스로 가리키거나 키보드로 고르면 그 장면에 머물고, 벗어나면 이어서 넘어간다. 둘이 다른 이름을 고르면 나중에 고른 쪽을, 하나가 벗어나면 남은 쪽을 따른다.
  // 손가락은 누르는 대로 그 쪽으로 간다. :focus-visible을 모르는 옛 브라우저에서는 고른 것으로 친다
  const byKey = (a) => { try { return a.matches(':focus-visible'); } catch (e) { return true; } };
  const settle = () => { if (held.length) { choose(held[held.length - 1][1]); return; } delete stage.dataset.pick; wait(); };
  const again = () => { show(at); settle(); };
  const hold = (by, i) => { held = held.filter((h) => h[0] !== by); if (i) held.push([by, i]); settle(); };
  doors.forEach((a, i) => {
    a.addEventListener('pointerenter', (e) => { finger = e.pointerType === 'touch'; if (!finger) hold('mouse', i + 1); });
    a.addEventListener('focus', () => { if (byKey(a)) hold('key', i + 1); });
  });
  names.addEventListener('pointerleave', () => hold('mouse', 0));
  names.addEventListener('focusout', (e) => { if (!names.contains(e.relatedTarget)) hold('key', 0); });
  // 스크립트가 오기 전에 이미 가리키고 있던 이름, 뒤로 돌아왔을 때 키보드가 그대로 서 있는 이름을 다시 읽는다
  const reread = () => {
    const mouse = touch.matches || finger ? 0 : doors.findIndex((a) => a.matches(':hover')) + 1, key = doors.findIndex((a) => a === document.activeElement && byKey(a)) + 1;
    held = [['mouse', mouse], ['key', key]].filter((h) => h[1]);
    again();
  };

  button.hidden = false;
  button.addEventListener('click', () => stop(!stopped));
  // 쪽을 연 뒤에 움직임 줄이기나 데이터 절약을 켜도 바로 멈춘다. 다시 켜는 것은 손님이 단추로 한다.
  // 통신 상태의 change는 속도가 달라질 때마다 오니, 데이터 절약을 새로 켠 순간에만 멈춘다
  calm.addEventListener('change', () => { if (calm.matches && !stopped) stop(true); });
  if (net && net.addEventListener) net.addEventListener('change', () => { const was = saving; saving = !!net.saveData; if (saving && !was && !stopped) stop(true); });
  // 화면을 돌려 판이 달라지면 앞 판의 영상은 걷고 새 그림을 보인다. 지금 도는 장면만 자리를 지킨 채 새 판으로 이어 간다
  addEventListener('resize', () => {
    if (barMoved()) return;
    sort();
    loops.forEach((v) => { if (v.dataset.now && v.dataset.now !== fit(v) && (stopped || !films[at].includes(v))) clear(v); });
    films[at].forEach(run);
  }, { passive: true });
  document.addEventListener('visibilitychange', again);
  addEventListener('pageshow', (e) => { if (e.persisted) reread(); });

  /* ── 컷이 바뀌는 순간 글자 색도 함께 바뀐다. data-cues='[[시작 초, "클래스"], …]' ── */
  [stage, ...all('.half')].forEach((box) => {
    // 글자가 얹힌 낮의 영상을 따른다
    const v = box.querySelector('.day video') || box.querySelector('video'), cues = JSON.parse(box.dataset.cues);
    const kinds = [...new Set(cues.flatMap((c) => c[1].split(' ')))];
    let last = -1;
    const paint = (t) => {
      let i = cues.length - 1;
      // 영상이 아직 안 보일 때는 밑에 깔린 첫 장에 맞춘다
      while (i && (cues[i][0] > t + 0.012 || !v.classList.contains('on'))) i--;
      if (i === last) return;
      last = i;
      box.classList.remove(...kinds);
      box.classList.add(...cues[i][1].split(' '));
    };
    paint(0);
    if (v.requestVideoFrameCallback) {
      const tick = (_, frame) => { paint(frame.mediaTime); v.requestVideoFrameCallback(tick); };
      v.requestVideoFrameCallback(tick);
    } else {
      const tick = () => { paint(v.currentTime); if (!v.paused) requestAnimationFrame(tick); };
      v.addEventListener('playing', tick);
    }
    for (const e of ['seeked', 'emptied']) v.addEventListener(e, () => paint(v.currentTime));
  });

  /* ── 나란히 도는 밤과 낮은 같은 순간에 컷이 바뀐다. 조금 어긋나면 빠르기로, 많이 어긋나면 자리로 맞춘다 ── */
  const [night, day] = films[0];
  setInterval(() => {
    if (night.paused || day.paused || night.seeking || day.seeking || night.readyState < 3 || day.readyState < 3) return;
    let gap = night.currentTime - day.currentTime;
    if (gap > night.duration / 2) gap -= night.duration; else if (gap < -night.duration / 2) gap += night.duration;
    if (Math.abs(gap) > 0.5) { day.playbackRate = 1; day.currentTime = night.currentTime; }
    else day.playbackRate = Math.abs(gap) < 0.02 ? 1 : 1 + Math.max(-0.12, Math.min(0.12, gap));
  }, 400);

  if (stopped) stop(true);
  reread();
})();
