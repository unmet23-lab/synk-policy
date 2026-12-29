// 회사 소개의 두 장면. 솔리오 사무실은 고른 사업의 것으로, 휴대폰 석 대는 그분이 알려 준 것으로 한꺼번에 바뀐다.
// 고르는 칸은 여기서 이어진 뒤에만 보이고(live), 스크립트가 없으면 마지막 모습 하나만 남는다(profile.css).
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  for (const box of document.querySelectorAll('[data-scene]')) {
    const tabs = [...box.querySelectorAll('.pick button')], parts = [...box.querySelectorAll('[data-for]')];
    let turn = 0, shown = parts.find((x) => x.classList.contains('on')).dataset.for;
    const press = (id) => { for (const b of tabs) b.setAttribute('aria-pressed', b.dataset.to === id); };
    const show = async (id) => {
      const mine = ++turn, next = parts.filter((x) => x.dataset.for === id);
      press(id);
      // 새 그림이 다 온 뒤에 그림과 글을 함께 바꾼다. 늦으면 앞 모습으로 기다리고, 못 받으면 고른 칸도 앞으로 되돌린다
      const pics = next.flatMap((x) => (x.matches('img') ? x : [...x.querySelectorAll('img')]));
      let ok = true;
      await Promise.all(pics.map((p) => {
        p.loading = 'eager';
        if (p.complete && !p.naturalWidth) p.src = p.getAttribute('src'); // 앞서 못 받은 그림은 다시 청한다
        return p.decode().catch(() => { ok = ok && p.naturalWidth > 0; });
      }));
      if (mine !== turn) return;
      if (!ok) { press(shown); return; }
      shown = id;
      for (const x of parts) {
        const on = x.dataset.for === id;
        x.classList.toggle('on', on);
        if (on) x.removeAttribute('aria-hidden'); else x.setAttribute('aria-hidden', 'true');
      }
    };
    for (const b of tabs) b.addEventListener('click', () => { box.dataset.held = ''; show(b.dataset.to); });
    box.classList.add('live');
    // 처음 오신 분의 화면에서 시작해, 눈에 들어오면 알려 준 뒤의 화면으로 한 번 바뀐다. 먼저 누르셨으면 끼어들지 않는다
    const [from, to] = (box.dataset.play || '').split(' ');
    if (!to || still.matches || !('IntersectionObserver' in window)) continue;
    show(from);
    const eye = new IntersectionObserver((es) => {
      if (!es.pop().isIntersecting) return;
      eye.disconnect();
      setTimeout(() => { if (!('held' in box.dataset)) show(to); }, 1400);
    }, { threshold: 0.6 });
    eye.observe(box.querySelector('.ph') || box);
  }
})();
