// 맨 아래 두 문의 움직임. SHIFT 키는 가리키면 눌리며 흑백이 뒤집히고, 광고 제작은 보내신 사진이 움직이는 광고로 바뀐다. 저절로 움직이는 것은 화면에 들어올 때 한 번뿐이다
(() => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)'), still = () => calm.matches || document.documentElement.classList.contains('stopped');
  // 문이 절반 넘게 보이거나 화면의 절반을 넘게 채우는지(눕힌 휴대폰에서는 문이 화면보다 크다), 조금이라도 보이는지가 바뀔 때마다 알린다
  const enter = (el, then) => { let was; new IntersectionObserver((es) => { const e = es.pop(), most = e.intersectionRatio >= .55 || e.intersectionRect.height > innerHeight * .55, now = most + e.isIntersecting; if (now !== was) { was = now; then(most, e.isIntersecting); } }, { threshold: [0, .15, .3, .45, .55, .7] }).observe(el); };

  document.querySelectorAll('.k-key').forEach((g) => {
    // 뒤집힌 면은 같은 글에 밝은 자판을 깐 한 겹이다
    const lit = document.createElement('div'), key = g.querySelector('.g-key');
    lit.className = 'g-flip'; lit.setAttribute('aria-hidden', 'true');
    lit.append(...[...g.children].map((x) => x.cloneNode(true)));
    const copy = lit.querySelector('.g-key'), light = document.createElement('picture');
    light.innerHTML = key.querySelector('.down').innerHTML.replace(/-down-/g, '-light-');
    copy.replaceChildren(light);
    lit.querySelector('h2').outerHTML = lit.querySelector('h2').outerHTML.replace(/h2/g, 'b');
    g.append(lit);
    let t = 0, shown = false, over = false;
    // 밝은 자판 그림이 아직 오지 않았으면 키만 누르고, 그림이 온 뒤에 뒤집는다
    const lamp = light.querySelector('img'), flip = () => { if (g.classList.contains('press') && lamp.naturalWidth) g.classList.add('flip'); };
    lamp.loading = 'eager'; lamp.addEventListener('load', () => { if (over) flip(); });
    const down = (on) => { clearTimeout(t); over = on; g.classList.toggle('press', on); if (on) t = setTimeout(flip, 90); else g.classList.remove('flip'); };
    g.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { shown = true; down(true); } });
    g.addEventListener('pointerleave', () => down(false));
    g.addEventListener('focus', () => { if (g.matches(':focus-visible')) down(true); });
    g.addEventListener('blur', () => down(false));
    g.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') down(true); });
    g.addEventListener('pointercancel', () => down(false));
    // 손끝으로 톡 눌러도 뒤집힌 채로 다음 쪽을 기다린다. 새 탭으로 열 때는 그대로 둔다
    g.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; down(true); flip(); });
    addEventListener('pagehide', () => down(false));
    // 누르는 것인 줄 알게 한 번 눌렸다 올라온다
    enter(g, (on) => {
      if (!on || shown || still()) return;
      shown = true;
      setTimeout(() => { if (g.classList.contains('press')) return; g.classList.add('press'); t = setTimeout(() => g.classList.remove('press'), 200); }, 500);
    });
  });

  document.querySelectorAll('.k-ad').forEach((g) => {
    let turn = 0, over = false, most = false, part = false, now = 0;
    const boxes = [...g.querySelectorAll('.g-ad div')], films = boxes.map((d) => d.querySelector('video')), pics = boxes.map((d) => d.querySelector('img'));
    // 영상은 칸이 다가올 때 받고, 드러난 장면의 것만 처음부터 한 번 돈다. 움직임 줄이기나 데이터 절약을 켠 손님에게는 그림만 보인다
    const save = !!(navigator.connection && navigator.connection.saveData);
    const load = (n) => { const v = films[n]; if (!v || v.src || save || still()) return; v.muted = true; v.preload = 'auto'; v.src = v.dataset.film; };
    // 절반 넘게 보이거나 보이는 곳을 가리키고 있을 때만 움직인다. 다른 탭을 보시거나 움직임 줄이기를 켜시면 그 장면에서 쉰다
    const live = () => (most || (over && part)) && !document.hidden && !still();
    const roll = () => films.forEach((v, n) => { if (!v) return; if (n === now && live() && v.src) { if (!v.ended) v.play().catch(() => {}); } else v.pause(); });
    const at = (n) => { now = n; if (n) g.dataset.at = n; else delete g.dataset.at; load(n); load(n + 1); const v = films[n]; if (v && v.readyState) v.currentTime = 0; roll(); };
    films.forEach((v) => { if (v) v.addEventListener('playing', () => v.classList.add('on')); });
    new IntersectionObserver((es, io) => { if (es.pop().isIntersecting) { io.disconnect(); load(1); } }, { rootMargin: '60% 0px' }).observe(g);
    // 그림이 늦으면 빈 칸으로 넘어가지 않고 앞 장면에 머문다
    const came = (n) => new Promise((ok) => { if (pics[n].naturalWidth) ok(); else pics[n].addEventListener('load', ok, { once: true }); });
    const play = async (wait) => {
      const mine = ++turn;
      for (let n = now + 1; n < boxes.length; n++, wait = 5400) {
        await came(n - 1);
        await new Promise((ok) => setTimeout(ok, wait));
        await came(n);
        if (mine !== turn) return;
        at(n);
      }
    };
    // 쉬었다가 돌아오면 보시던 장면에서 이어 간다
    let was = false;
    const follow = () => { const on = live(); if (on !== was) { was = on; if (on) { load(now); load(now + 1); play(now ? Math.max(1300, 5400 - films[now].currentTime * 1000) : 1300); } else turn++; } roll(); };
    const again = (wait) => { at(0); was = live(); if (was) play(wait); else turn++; };
    document.addEventListener('visibilitychange', follow);
    calm.addEventListener('change', follow);
    new MutationObserver(follow).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    enter(g, (m, p) => {
      const fresh = m && !most; most = m; part = p;
      if (fresh && still()) came(1).then(() => at(1));
      else if (fresh && !over) again(1300);
      else follow();
    });
    // 가리키면 보내신 사진부터 다시 보여 준다
    g.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'mouse' || over || still()) return; over = part = true; again(900); });
    g.addEventListener('pointerleave', () => { over = false; follow(); });
  });
})();
