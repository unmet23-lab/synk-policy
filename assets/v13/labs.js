// /shift/의 LABS: M 자판을 누르면 쌓인 설명이 한 장으로 줄고, 그 한 장으로 받은 답이 선다. 글은 모두 html에 있어 한국어와 영어가 이 파일을 함께 쓴다. 옛 아이폰에서도 읽히게 ?.와 ??를 쓰지 않는다.
// 멈춰 있을 때는 html의 그림(더미와 한 장)이 보이고, 움직이는 동안만 화폭에 장을 넘긴다. 장 묶음(.bin)은 칸이 가까워지면 받고, 못 받거나 데이터 절약을 켜 두셨으면 두 그림이 바로 이어 바뀐다.
(() => {
  const box = document.querySelector('.heap'); if (!box) return;
  // N장은 더미가 내려앉는 동안, 그 뒤의 장은 키가 떴다 앉는 동안이다. SIZE는 그림 한 장의 너비와 높이(칸의 그림 자리를 셈하는 자), REST는 더미일 때와 한 장일 때 종이의 네 귀와 키 한가운데(그림의 너비와 높이를 1로 친 자리)다
  const N = 48, SIZE = { w: [1880, 1120], m: [1140, 1900] }, REST = { w: [[.4934, .2204, .6842, .1598, .7806, .2621, .5739, .3377, .7209, .1841], [.474, .3071, .7656, .21, .857, .5248, .5353, .6453, .7845, .4023]], m: [[.2736, .4085, .5926, .3688, .7209, .4354, .3783, .4831, .6263, .3912], [.1366, .4273, .7267, .3703, .8478, .6079, .1951, .6782, .7046, .5199]] };
  const MOVE = { 'w-dark': '/assets/v13/img/labs/move-w-dark-20261230.bin', 'w-light': '/assets/v13/img/labs/move-w-light-20261230.bin', 'm-dark': '/assets/v13/img/labs/move-m-dark-20261230.bin', 'm-light': '/assets/v13/img/labs/move-m-light-20261230.bin' };
  const FIRST = 3600, NEXT = 4200, root = document.documentElement, hold = /[?&]hold(=|&|$)/.test(location.search);
  const works = [...box.querySelectorAll('.works li')], pages = [...box.querySelectorAll('.page')], scene = box.querySelector('.scene'), key = box.querySelector('.press'), hint = key.querySelector('.hint'), told = box.querySelector('[aria-live]'), first = hint.innerHTML;
  const tall = matchMedia('(max-width:560px),(max-width:1100px) and (orientation:portrait)'), still = matchMedia('(prefers-reduced-motion:reduce)'), me = window.SynkMe && window.SynkMe.start('pages'), calm = () => still.matches || !!(me && me.calm && me.calm()); // 기기에서든 다른 SYNK 앱에서든 움직임을 줄여 두셨나
  const cv = scene.appendChild(document.createElement('canvas')), g = cv.getContext('2d'), sets = {};
  let cur = 0, timer = 0, busy = false, hands = false, down = false, late = '', near = false, since = 0, k = 1, W = 0, H = 0, ox = 0, oy = 0;
  const known = () => box.classList.contains('known'), spot = (one) => REST[tall.matches ? 'm' : 'w'][+one];

  // 장 묶음: 앞의 4바이트가 표의 길이, 그다음이 표, 그 뒤로 webp가 이어진다
  const name = () => (tall.matches ? 'm' : 'w') + (root.classList.contains('shifted') ? '-light' : '-dark');
  const load = () => {
    const n = name(); if (!g || sets[n] || calm() || (navigator.connection && navigator.connection.saveData)) return;
    const s = sets[n] = {};
    fetch(MOVE[n]).then((r) => { if (!r.ok) throw Error(r.status); return r.arrayBuffer(); }).then((b) => {
      const size = new DataView(b).getUint32(0, true), t = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, size))); let p = 4 + size;
      const im = t.b.map((z) => { const x = new Image(); x.src = URL.createObjectURL(new Blob([new Uint8Array(b, p, z)], { type: 'image/webp' })); p += z; return x; });
      return Promise.all(im.map((x) => new Promise((ok, no) => { x.onload = ok; x.onerror = no; }))).then(() => { s.q = t.q; s.xy = t.xy; s.im = im; });
    }).catch(() => { s.off = true; });
  };

  // 1000×760의 종이에 적은 글을 그림 속 종이에 맞춰 기울인다. 가로 기울기는 글의 가운데 높이(.4)에서, 세로 기울기는 글이 시작하는 왼쪽 여백(.06)에서 잰다.
  // 원근까지 맞추는 matrix3d는 쓰지 않는다. 원근을 버리고 그리는 브라우저에서 줄이 종이 가장자리와 어긋나고, 글자도 한 번 그린 것을 늘여 흐려진다
  const lay = (q) => {
    const at = (i) => { const p = [0, 2, 4, 6].map((n) => i ? oy + q[n + 1] * H : ox + q[n] * W), x = (p[1] - p[0]) * .6 + (p[2] - p[3]) * .4, y = (p[3] - p[0]) * .94 + (p[2] - p[1]) * .06; return [x / 1000, y / 760, (p[0] * .94 + p[1] * .06) * .6 + (p[3] * .94 + p[2] * .06) * .4 - x * .06 - y * .4]; };
    const [a, c, e] = at(0), [b, d, f] = at(1), m = `matrix(${[a, b, c, d, e, f].map((v) => +v.toFixed(5)).join(',')})`; pages.forEach((p) => { p.style.transform = m; });
  };
  // 멈춘 자리: 글을 한 장에 맞춰 눕히고, 누를 곳의 말을 더미에서는 키 오른쪽에(종이 귀보다 위에), 한 장에서는 종이 아래에 둔다
  const rest = () => {
    const T = tall.matches, q = spot(known()), x = ox + q[8] * W, edge = box.clientWidth - (box.clientWidth < 760 ? 8 : 24);
    hint.classList.toggle('two', T && !known()); if (!known() && x + 90 * k + hint.offsetWidth > edge) hint.classList.add('two'); // 키 오른쪽이 좁으면 두 줄로 선다
    const w = hint.offsetWidth, end = edge - w;
    lay(spot(true));
    const y = known() ? oy + (q[7] + (q[5] - q[7]) * (q[8] - q[6]) / (q[4] - q[6])) * H + (T ? 14 : 22) : oy + Math.min(q[9] * H - hint.offsetHeight / 2, q[5] * H - hint.offsetHeight - 6);
    hint.style.transform = `translate(${Math.min(end, known() ? x - w / 2 : x + 90 * k) - key.offsetLeft}px,${y - key.offsetTop}px)`;
  };
  // 그림을 앉힌다. k는 그림의 자 한 칸이 화면의 몇 픽셀인가. 세로 화면에서는 더미(높이 634칸)가 누를 곳 안에, 한 장(너비 811칸)이 화면 너비 안에 든다.
  // 넓은 화면에서는 물건이 선 900칸 높이를 창 높이에 맞추되, 한 장(너비 769칸)이 글 칸을 넘지 않고 그림이 창 너비를 덮는다. 한 장의 가운데(그림의 왼쪽에서 1251칸, 위에서 505칸)가 글 오른쪽 자리의 가운데에 선다
  const fit = () => {
    const T = tall.matches, cw = box.clientWidth, ch = box.clientHeight, y = key.offsetTop, room = key.offsetHeight, [w, h] = SIZE[T ? 'm' : 'w'];
    k = T ? Math.min(room / 634, (cw - 24) / 811) : Math.min(1.1 * ch / 900, Math.max(cw / w, Math.min(ch / 900, (cw - key.offsetLeft - 12) / 769)));
    W = w * k; H = h * k; ox = T ? cw / 2 - 562 * k : W < cw ? (cw - W) / 2 : Math.min(0, Math.max(cw - W, (key.offsetLeft + cw) / 2 - 1251 * k)); oy = T ? y + room / 2 - 998 * k : ch / 2 - 505 * k;
    if (!T && H > ch) oy = Math.min(0, Math.max(ch - H, oy, 88 - 173 * k)); // 낮은 창에서는 더미(위에서 173칸)가 머리글(88px) 아래에 서게 내린다
    const side = ox > .5 || ox + W < cw - .5, top = oy > .5, end = oy + H < ch - .5; scene.classList.toggle('faded', side || top || end);
    Object.entries({ x: ox + 'px', y: oy + 'px', w: W + 'px', h: H + 'px', fx: side ? '7%' : '0%', ft: top ? '7%' : '0%', fb: end ? '7%' : '0%' }).forEach(([n, v]) => scene.style.setProperty('--' + n, v));
    if (!box.classList.contains('busy')) rest(); if (near) load(); // 기기를 돌리시면 그 모양의 묶음을 받는다
  };

  const paint = (i) => {
    const s = sets[name()]; if (!s || !s.im) { cv.classList.remove('on'); lay(spot(true)); return; } // 도는 사이에 뒤집거나 돌리셔서 그 벌이 아직 없으면 멈춘 그림에 맞춘다
    const im = s.im[i], a = s.im[0]; if (cv.width !== a.naturalWidth || cv.height !== a.naturalHeight) { cv.width = a.naturalWidth; cv.height = a.naturalHeight; }
    g.clearRect(0, 0, cv.width, cv.height); g.drawImage(im, i < N ? 0 : s.xy[0], i < N ? 0 : s.xy[1]); cv.classList.add('on');
    if (i < N && known()) lay(s.q[i]);
  };
  // 장을 넘긴다. 느린 처음과 끝에 장이 더 촘촘하다(굽는 대본의 G와 같은 식). 묶음을 못 받았으면 두 그림이 이어 바뀌는 동안만 기다린다.
  // 저절로 돌다가 칸이 화면에서 사라지면 그 장에 멈춰 기다리고(.wait는 종이에 적히던 글도 함께 멈춘다), 움직임을 줄이시면 바로 끝낸다
  const ease = (u) => .35 * u + .65 * (1 - Math.pow(1 - u, 3) * (1 + 3 * u));
  const play = (from, to, ms, even) => new Promise((done) => {
    const s = sets[name()]; if (!s || !s.im) { setTimeout(done, even ? 0 : 400); return; }
    let u = 0, t0 = 0; paint(from);
    const f = (t) => {
      const r = box.getBoundingClientRect(), gone = !hands && !calm() && (r.bottom <= 0 || r.top >= innerHeight); box.classList.toggle('wait', gone);
      if (gone) { t0 = 0; setTimeout(() => requestAnimationFrame(f), 200); return; }
      if (calm()) u = 1; else { t0 = t0 || t - u * ms; u = Math.min(1, (t - t0) / ms); }
      paint(Math.round(from + (to - from) * (even ? u : ease(u)))); if (u < 1) requestAnimationFrame(f); else done();
    };
    requestAnimationFrame(f);
  });

  // 소리 내어 읽을 글. 견적서는 줄마다 마침표를 찍어 금액과 다음 항목이 붙지 않게 한다
  const text = (w) => [...w.querySelectorAll(known() ? '.q,p.ans,.ans div,.by' : '.q,.back')].map((x) => x.textContent.replace(/\s+/g, ' ').trim() + (x.matches('div') ? '.' : '')).join(' ');
  const show = (i) => { cur = i; works.forEach((w, j) => w.classList.toggle('on', j === i)); hint.innerHTML = known() ? works[i].dataset.next : first; rest(); if (hands) told.textContent = text(works[i]); };
  const step = async () => {
    if (busy) return;
    clearTimeout(timer);
    if (calm()) { const next = known() ? (cur + 1) % works.length : cur; box.classList.add('known'); show(next); return; }
    busy = true;
    if (!known()) { box.classList.add('known', 'busy'); await play(0, N - 1, 1400); box.classList.remove('busy'); show(cur); }
    else if (cur < works.length - 1) { await play(N, N + 11, 320, true); if (g) g.clearRect(0, 0, cv.width, cv.height); show(cur + 1); }
    else { box.classList.add('busy'); box.classList.remove('known'); show(0); await play(N - 1, 0, 1000); box.classList.remove('busy'); rest(); }
    cv.classList.remove('on'); busy = false;
    if (!hands && cur < works.length - 1) tour(NEXT);
  };

  // 칸이 절반 넘게 들어왔거나 화면을 거의 채웠다. 가로로 눕힌 휴대폰은 화면이 칸보다 낮아 뒤의 것으로 본다
  const seen = () => { const r = box.getBoundingClientRect(), h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); return h >= r.height * .55 || h >= innerHeight * .8; };
  // 그림 속 M이 화면에 보이나. 칸이 다 올라오지 않았어도 M이 보이면 자판의 M이 듣는다
  const sees = () => { const y = box.getBoundingClientRect().top + oy + spot(known())[9] * H; return y > 0 && y < innerHeight; };
  // 가만히 두시면 셋을 한 바퀴만 보인다. 읽으실 시간은 칸이 보이는 동안에만 줄고, 스크롤해 떠나셨거나 다른 탭을 보시다 돌아오시면 처음부터 다시 센다.
  // 누르고 계신 동안과 장 묶음이 오는 동안은 기다리고(느린 망에서는 12초까지), 손을 대시면 멈춘다. 도는 사이에 움직임을 줄이시면 한 장에 멈춘다
  const tour = (ms) => {
    let left = ms; clearTimeout(timer);
    const f = () => {
      const s = sets[name()], away = document.hidden || !seen();
      if (calm()) { box.classList.add('known'); show(cur); return; }
      if (away) left = ms; else if (!down) left -= 200;
      if (left > 0 || down || (s && !s.im && !s.off && Date.now() - since < 12000)) timer = setTimeout(f, away ? 600 : 200); else step();
    };
    timer = setTimeout(f, 200);
  };
  const press = () => { hands = true; step(); };
  // 저절로 넘어가던 사이에 누르기 시작하신 것(late)은 그 한 장으로 친다. 손가락이든 스페이스바든 떼실 때 한 장 더 넘어가지 않는다
  const hit = (how) => { down = true; late = busy && !hands ? how : ''; };
  key.addEventListener('pointerdown', () => hit('point'));
  key.addEventListener('keydown', (e) => { if (e.key === ' ' && !e.repeat) hit('key'); else if (e.key === 'Enter' && e.repeat) e.preventDefault(); });
  ['pointerup', 'pointercancel', 'pointerleave', 'keyup', 'blur'].forEach((n) => key.addEventListener(n, () => { down = false; if (n === 'blur') late = ''; }));
  key.addEventListener('click', (e) => { const one = late === (e.detail ? 'point' : 'key'); late = ''; if (!one) { press(); return; } hands = true; clearTimeout(timer); if (!busy) told.textContent = text(works[cur]); });
  addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && (seen() || sees()) && !(e.target.closest && e.target.closest('input,textarea,select'))) press(); });

  key.disabled = false; if (!calm()) box.classList.remove('known');
  void box.offsetWidth; box.classList.add('ready'); // 더미로 되돌린 모습이 먼저 서야 처음부터 흐려졌다 나타나지 않는다
  fit(); show(0); if (document.fonts) document.fonts.ready.then(() => { if (!busy) rest(); }); // 글꼴이 늦게 오면 안내의 폭이 달라진다
  addEventListener('resize', fit); if (window.ResizeObserver) { const o = new ResizeObserver(fit); o.observe(box); o.observe(key); }
  new IntersectionObserver((es) => { near = es[es.length - 1].isIntersecting; if (near) load(); }, { rootMargin: '100% 0px' }).observe(box);
  new MutationObserver(() => { if (near) load(); }).observe(root, { attributes: true, attributeFilter: ['class'] });
  // 알림은 칸이 2.5% 들어올 때마다 받는다. 성기게 받으면 낮은 화면에서 마지막 알림 뒤에야 조건이 차 끝내 시작하지 않는다
  if (!hold) new IntersectionObserver((es, o) => { if (!seen()) return; o.disconnect(); since = Date.now(); if (!hands) tour(FIRST); }, { threshold: [...Array(41).keys()].map((i) => i / 40) }).observe(box);
})();
