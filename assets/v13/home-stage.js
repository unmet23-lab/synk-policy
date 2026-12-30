// synk.im 홈(/, /en/): 장면 넷이 저절로 넘어가고, 아래 이름을 가리키면 그 장면이 선다
(() => {
  const root = document.documentElement, stage = document.querySelector('.stage');
  const all = (s, el = stage) => [...el.querySelectorAll(s)];
  const scenes = all('.scene'), names = stage.querySelector('.doors'), doors = all('.doors a'), button = stage.querySelector('.pause');
  const films = scenes.map((s) => all('video[data-src]', s)), loops = films.flat();
  // 첫 장면은 영상의 첫 컷 둘을 다 보여 주고, 나머지는 읽을 만큼만 머문다
  // 솔리오가 깨어나는 장면은 빛이 종이로 잦아들기 직전에 넘긴다
  const STAY = [6500, 4500, 4400, 4500];
  // 움직임 줄이기나 데이터 절약을 켠 손님에게는 그림만 보이고, 단추를 누르면 그때 받는다
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), net = navigator.connection;
  let saving = !!(net && net.saveData), stopped = calm.matches || saving;
  // held는 지금 고르고 있는 이름을 고른 차례대로 담는다([['mouse', 장면], ['key', 장면]]). finger는 이름에 마지막으로 닿은 것이 손가락인지다
  let at = 0, held = [], finger = false, timer = 0, turn = 0;
  // 넘어가는 차례. 회원이 고르신 것에 맞춰 known.js가 stage의 data-line에 적어 두면 그 차례로, 없으면 적힌 차례로 넘어간다
  const line = () => (stage.dataset.line ? stage.dataset.line.split(',').map(Number) : scenes.map((_, i) => i));
  const after = (i) => line()[(line().indexOf(i) + 1) % scenes.length];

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
  // AV1을 지원하는 브라우저는 더 가벼운 AV1(data-av1)을 먼저 쓰고, 재생에 실패하면 H.264(data-src)로 바로 내려앉는다
  const av1 = (() => { try { return !!document.createElement('video').canPlayType('video/mp4; codecs="av01.0.08M.08"'); } catch (e) { return false; } })();
  // 밑에 깔린 그림과 같은 판을 받는다. 화면을 돌리면 자리를 지킨 채 그 판으로 바꾼다
  const rawSrc = (v) => v.dataset['src' + v.previousElementSibling.dataset.v.toUpperCase()] || v.dataset.src;
  const av1Src = (v) => { const k = v.previousElementSibling.dataset.v.toUpperCase(); return k ? v.dataset['av1' + k] : v.dataset.av1; };
  const fit = (v) => (av1 && !v.dataset.noAv1 && av1Src(v)) || rawSrc(v);
  let pairTimer = 0, fresh0 = false, direct = false;
  const load = (v) => {
    const url = fit(v);
    if (v.dataset.now === url) return;
    const time = v.currentTime;
    v.dataset.now = url;
    delete v.dataset.aligned;
    v.classList.remove('on', 'lost');
    v.muted = true;
    v.preload = 'auto';
    v.src = url;
    if (time) v.addEventListener('loadedmetadata', () => { v.currentTime = time % v.duration; }, { once: true });
  };
  const clear = (v) => {
    v.classList.remove('on', 'lost');
    delete v.dataset.now;
    delete v.dataset.aligned;
    v.removeAttribute('src');
    v.load();
  };
  // 받다 만 영상 가운데 지금도 다음에도 안 쓰는 것은 그만 받는다. 한 번이라도 돈 영상은 그대로 둔다
  const drop = (v, i) => { if (v.dataset.now && !v.classList.contains('on') && (stopped || ![...films[i], ...films[after(i)]].includes(v))) clear(v); };
  const playOne = (v) => v.play().catch((e) => { if (e.name === 'NotAllowedError' && loops.every((x) => x.paused)) stop(true); });
  // 첫 장면의 밤과 낮은 둘 다 준비됐을 때 한 박자에 출발해 처음 400ms 어긋남을 없앤다(한쪽이 느려도 900ms 안에 출발)
  const kickPair = () => {
    clearTimeout(pairTimer);
    pairTimer = 0;
    if (stopped || document.hidden || at !== 0) return;
    const [n, d] = films[0];
    if (n.readyState >= 2 && d.readyState >= 2 && Math.abs(n.currentTime - d.currentTime) > 0.04) d.currentTime = n.currentTime;
    films[0].forEach((x) => { if (!x.classList.contains('lost')) playOne(x); });
  };
  const checkPair = () => {
    if (!pairTimer || stopped || document.hidden || at !== 0) return;
    if (films[0].every((x) => x.readyState >= 3 || x.classList.contains('lost'))) kickPair();
  };
  const run = (v) => {
    if (stopped || document.hidden || !films[at].includes(v)) { v.pause(); return; }
    load(v);
    if (!direct && at === 0 && films[0].length === 2 && films[0].every((x) => !x.classList.contains('on'))) {
      films[0].forEach(load);
      if (films[0].every((x) => x.readyState >= 3 || x.classList.contains('lost'))) { kickPair(); return; }
      if (!pairTimer) pairTimer = setTimeout(kickPair, 900);
      return;
    }
    // 절전 모드처럼 브라우저가 저절로 도는 것을 막으면 단추를 재생으로 바꿔, 누르면 돌게 한다
    playOne(v);
  };
  // 다음 장면의 영상은 지금 장면이 다 돌기 시작한 뒤에 미리 받는다
  const ahead = () => { if (!stopped && films[at].every((v) => v.classList.contains('on'))) films[after(at)].forEach(load); };
  const alignLate = (v) => {
    if (at !== 0 || !films[0].includes(v) || v.classList.contains('on') || v.dataset.aligned) return;
    const other = films[0][0] === v ? films[0][1] : films[0][0];
    if (other && other.classList.contains('on') && !other.paused && other.readyState >= 2 && v.readyState >= 2 && Math.abs(other.currentTime - v.currentTime) > 0.08) {
      v.dataset.aligned = '1';
      v.currentTime = v.duration ? other.currentTime % v.duration : other.currentTime;
    }
  };
  loops.forEach((v) => {
    v.addEventListener('canplay', () => { if (pairTimer) checkPair(); else alignLate(v); });
    v.addEventListener('playing', () => {
      v.classList.remove('cued');
      alignLate(v);
      v.classList.add('on');
      ahead();
      // 첫 장면의 영상이 실제로 돌기 시작하면 처음 예약한 전환을 미루고, 두 영상이 다 돌거나 한쪽 실패가 확정된 시점부터 6.5초를 센다
      if (at === 0 && fresh0 && !held.length) {
        if (films[0].every((x) => x.classList.contains('on') || x.classList.contains('lost'))) fresh0 = false;
        wait();
      }
    });
    v.addEventListener('error', () => {
      if (v.dataset.now && v.dataset.now === av1Src(v) && !v.dataset.noAv1) {
        v.dataset.noAv1 = '1';
        delete v.dataset.now;
        if (!stopped && !document.hidden && films[at].includes(v)) run(v);
        return;
      }
      v.classList.add('lost');
      checkPair();
      if (at === 0 && fresh0 && !held.length && films[0].some((x) => x.classList.contains('on')) && films[0].every((x) => x.classList.contains('on') || x.classList.contains('lost'))) {
        fresh0 = false;
        wait();
      }
      still();
    });
  });

  /* ── 장면 넘기기 ── */
  // 그림이 다 펼쳐진 장면만 세운다. 느린 통신에서도, 그림을 못 받아도 빈 장면이 나오지 않는다
  // .lit는 영상이 돌지 않을 때만 받는 그림이라 세지 않는다
  const stills = (i) => all('picture:not(.lit) img', scenes[i]);
  const whole = (i) => stills(i).every((m) => m.complete && m.naturalWidth);
  // 기다리는 사이에 화면을 돌리면 그림이 다른 판으로 바뀐다. 그때는 새 그림을 다시 기다린다
  const ready = (i, left = 5) => Promise.all(stills(i).map((m) => m.decode().catch(() => {})))
    .then(() => whole(i) || (left > 0 && stills(i).some((m) => !m.complete) && ready(i, left - 1)));
  const wait = () => {
    clearTimeout(timer);
    const mine = ++turn;
    if (stopped || held.length || document.hidden) return;
    const go = (i, left) => ready(i).then((ok) => { if (mine === turn) { if (ok) show(i); else if (left) go(after(i), left - 1); else wait(); } });
    timer = setTimeout(() => go(after(at), scenes.length), STAY[at]);
  };
  // 사업 여럿을 이어 붙인 영상은 떠날 때 다음 사업의 첫 컷으로 넘겨 둔다. 다시 오면 그 사업이 처음부터 깨어난다.
  // 아침이 밝기 전(한 사업의 앞 4분의 1)에 떠났으면 아직 못 보신 것이라 같은 사업의 처음으로 되돌린다
  const leaf = (v) => { const cut = +v.dataset.cut; if (cut && v.duration) { v.currentTime = (Math.floor(v.currentTime / cut + 0.75) % Math.max(1, Math.round(v.duration / cut))) * cut; v.classList.add('cued'); } };
  // 영상을 받지 못했거나, 멈춘 채 고른 장면이라 돌지 않는 손님께는 다 갖춰진 그림(.lit)을 그때 받아, 다 온 뒤에 세운다
  const idle = () => films[at].some((v) => v.matches('.lost') || (stopped && v.matches(':not(.on),.cued')));
  const still = () => {
    const m = scenes[at].querySelector('.lit img');
    if (!m || !idle()) { stage.classList.remove('still'); return; }
    m.loading = 'eager';
    m.decode().then(() => { if (idle() && scenes[at].contains(m)) stage.classList.add('still'); }, () => {});
  };
  const show = (i) => {
    if (i !== at) { films[at].forEach(leaf); stage.classList.remove('melt'); }
    clearTimeout(pairTimer);
    pairTimer = 0;
    at = i;
    fresh0 = i === 0 && !films[0].every((x) => x.classList.contains('on'));
    still();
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
  button.addEventListener('click', () => { direct = true; try { stop(!stopped); } finally { direct = false; } });
  // 쪽을 연 뒤에 움직임 줄이기나 데이터 절약을 켜도 바로 멈춘다. 다시 켜는 것은 손님이 단추로 한다.
  // 통신 상태의 change는 속도가 달라질 때마다 오니, 데이터 절약을 새로 켠 순간에만 멈춘다
  calm.addEventListener('change', () => { if (calm.matches && !stopped) stop(true); });
  if (net && net.addEventListener) net.addEventListener('change', () => { const was = saving; saving = !!net.saveData; if (saving && !was && !stopped) stop(true); });
  // 화면을 돌려 판이 달라지면 앞 판의 영상은 걷고 새 그림을 보인다. 지금 도는 장면만 자리를 지킨 채 새 판으로 이어 간다
  addEventListener('resize', () => {
    if (barMoved()) return;
    sort();
    loops.forEach((v) => { if (v.dataset.now && v.dataset.now !== fit(v) && (stopped || !films[at].includes(v))) clear(v); });
    if (!stopped && !document.hidden && at === 0 && films[0].some((v) => v.dataset.now !== fit(v))) {
      clearTimeout(pairTimer);
      pairTimer = 0;
      films[0].forEach(load);
    }
    films[at].forEach(run);
    still();
  }, { passive: true });
  document.addEventListener('visibilitychange', again);
  addEventListener('pageshow', (e) => { if (e.persisted) reread(); });

  /* ── 컷이 바뀌는 순간 글자 색도 함께 바뀐다. data-cues='[[시작 초, "클래스"], …]' ── */
  [stage, ...all('.half'), ...all('.office')].forEach((box) => {
    // 솔리오 장면의 컷은 그 위에 얹힌 머리줄의 색을 바꾼다
    const page = box.matches('.office') ? stage : box;
    // 글자가 얹힌 낮의 영상을 따른다
    const v = box.querySelector('.day video') || box.querySelector('video'), cues = JSON.parse(box.dataset.cues);
    const kinds = [...new Set(cues.flatMap((c) => c[1].split(' ')))];
    let last = -1;
    const paint = (t) => {
      let i = cues.length - 1;
      // 영상이 아직 안 보일 때는 밑에 깔린 첫 장에 맞춘다
      while (i && (cues[i][0] > t + 0.012 || !v.classList.contains('on'))) i--;
      if (i === last) return;
      // 빛이 번지는 동안에만 머리줄 색을 잇는다. 장면이 넘어가는 순간에는 그림과 함께 끊어 바뀐다
      if (last >= 0 && scenes[at] === box) stage.classList.add('melt');
      last = i;
      page.classList.remove(...kinds);
      page.classList.add(...cues[i][1].split(' '));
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
