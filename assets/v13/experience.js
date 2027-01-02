// EXPERIENCE 구역: 추구하는 것 한 문장에서 시작해 세계를 하나씩 보여 준다. 창을 가리키거나 누르면 그 창이 커져 화면을 채운다.
// 영상을 받고 돌리고 멈추는 일은 home-daynight.js가 맡고(보이는 칸만 돈다), 여기서는 어느 세계를 보일지만 정한다
(() => {
  const root = document.documentElement, touch = matchMedia('(hover:none)');
  const phone = matchMedia('(max-width:560px),(max-width:1100px) and (orientation:portrait)');
  const stopped = () => root.classList.contains('stopped');
  document.querySelectorAll('.worlds').forEach((box) => {
    const list = [...box.querySelectorAll('.world')], film = (a) => a.querySelector('video');
    if (!list.length) return;
    const first = list.findIndex((a) => a.classList.contains('first')); // 문장 뒤에 깔려 있는 세계
    let at = -1, lit = list[first < 0 ? 0 : first], timer = 0, early = 0, soon = 0, hold = false, seen = false, late = true;

    // 다음에 열릴 세계의 영상은 열리기 조금 전에 받는다. 스쳐 지나가는 손님에게는 보이는 것만 받게 한다
    const ready = (a) => {
      const v = film(a), url = v && ((phone.matches && v.dataset.srcM) || v.dataset.src);
      if (!url || stopped() || v.dataset.now === url) return;
      v.dataset.now = url; v.muted = true; v.preload = 'auto'; v.src = url;
    };
    const show = (i, grow) => {
      if (i === at) return;
      at = i;
      const a = i < 0 ? list[first < 0 ? 0 : first] : list[i];
      list.forEach((x, k) => x.classList.toggle('on', k === i));
      box.toggleAttribute('data-on', i >= 0);
      if (a === lit) return;
      const old = lit; lit = a; late = true;
      list.forEach((x) => x.classList.remove('was'));
      a.classList.remove('first', 'grow');
      const v = film(a);
      if (v && v.readyState) v.currentTime = 0;                     // 이야기는 처음부터
      a.classList.add('lit'); a.classList.toggle('grow', !!grow);
      old.classList.remove('lit', 'grow'); old.classList.add('was'); // 새 세계가 다 덮을 때까지 밑에 남는다
      setTimeout(() => { if (lit === a) old.classList.remove('was'); }, 950);
    };
    const next = (wait) => {
      const stay = wait || 9000, live = () => seen && !hold && !stopped() && !document.hidden; // 다른 탭을 보시는 동안에는 넘기지도 받지도 않는다
      clearTimeout(timer); clearTimeout(early);
      timer = setTimeout(() => { if (live()) show((at + 1) % list.length); next(); }, stay);
      early = setTimeout(() => { if (live()) ready(list[(at + 1) % list.length]); }, stay - 3000);
    };
    const pick = (i) => { show(i, true); next(); };
    list.forEach((a) => {
      film(a)?.addEventListener('playing', () => { if (late && a === lit) { late = false; next(); } }); // 늦게 도착한 영상은 돌기 시작한 때부터 한 바퀴를 센다
      film(a)?.addEventListener('error', () => { delete film(a).dataset.now; });                        // 받다가 끊긴 영상은 다음에 그 작품을 열 때 다시 받는다
    });
    // 이름과 설명이 차지한 높이를 적어 두면 휴대폰의 장면이 그만큼 올라간다. 언어와 글자 크기에 따라 달라진다
    const caps = list.map((a) => a.querySelector('.cap'));
    const room = new ResizeObserver(() => { const tall = caps.map((c) => c.offsetHeight); list.forEach((a, i) => a.style.setProperty('--cap', `${tall[i]}px`)); box.style.setProperty('--caps', `${Math.max(...tall)}px`); });
    caps.forEach((c) => room.observe(c));

    list.forEach((a, i) => {
      const c = a.querySelector('.c');
      c.addEventListener('pointerenter', (e) => {
        if (e.pointerType !== 'mouse') return;
        hold = true; clearTimeout(soon); ready(a);
        soon = setTimeout(() => pick(i), 90);                       // 스쳐 지나가는 창은 열지 않는다
      });
      c.addEventListener('pointerleave', () => { hold = false; clearTimeout(soon); });
      a.addEventListener('focus', () => { // 자판으로 고르면 구역이 화면에 꽉 차게 데려온다
        if (!a.matches(':focus-visible')) return;
        hold = true; show(i); next(9000);
        if (Math.abs(box.getBoundingClientRect().top) > 8) box.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
      a.addEventListener('blur', () => { hold = false; });
      for (const s of ['.cap', '.m']) a.querySelector(s).addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && at === i) next(); }, { passive: true });
      // 손가락은 창을 처음 누르면 열고, 열린 세계를 다시 누르면 들어간다
      a.addEventListener('click', (e) => { if (moved || ((touch.matches || e.pointerType === 'touch') && at !== i)) { e.preventDefault(); if (!moved) pick(i); } });
    });
    box.addEventListener('dragstart', (e) => e.preventDefault()); // 누른 채 옆 창으로 옮겨도 링크가 딸려 오지 않고 그 창이 열린다
    // 옆으로 밀면 옆 세계로 간다
    let x0 = null, y0 = 0, moved = false, line = false;
    box.addEventListener('touchstart', (e) => { line = !!e.target.closest('.c'); moved = false; x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
    box.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const { clientX: x, clientY: y } = e.changedTouches[0], dx = x - x0, dy = y - y0;
      x0 = null;
      if (Math.abs(dx) < 44 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      moved = true; setTimeout(() => { moved = false; }, 350);
      // 작은 창을 끌면 손을 뗀 자리의 창이, 큰 화면을 밀면 바로 옆 세계가 열린다
      const under = line ? list.findIndex((a) => { const b = a.querySelector('.c').getBoundingClientRect(); return x >= b.left && x < b.right && y >= b.top && y < b.bottom; }) : -1;
      const to = under >= 0 ? under : at < 0 ? (dx < 0 ? 0 : list.length - 1) : (at + (dx < 0 ? 1 : -1) + list.length) % list.length;
      show(to, under >= 0); next(9000);
    }, { passive: true });

    new IntersectionObserver((es) => { const now = es.pop().isIntersecting; if (now && !seen) { seen = true; next(); } seen = now; }, { threshold: 0.4 }).observe(box);
    new IntersectionObserver((es, io) => { if (es.pop().isIntersecting) { io.disconnect(); ready(lit); } }, { rootMargin: '60% 0px' }).observe(box);
  });
})();
