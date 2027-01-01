// 솔리오 소개의 내려받는 자리. 보는 기기에 맞는 파일 하나를 크게 세우고, 받기를 누르면 그 자리에 다음에 누를 것이 차례로 선다. 휴대폰에서는 파일 대신 PC에서 칠 주소를 보낸다.
// 받기 자체는 그냥 링크라 이 파일이 없어도 받아진다. 글은 복사한 뒤의 한 줄만 빼고 모두 html에 있다
const FIRST_NEW = [0, 6, 64]; // 이 판부터 앱 첫 화면의 단추가 「시작하기」 하나다. 그 앞 판이 걸려 있는 동안은 그 판의 그림을 보인다
const ADDRESS = 'https://synk.im/solio/#platform';
const COPIED = '복사했습니다', LOST = '복사하지 못했습니다';

const box = document.querySelector('.sg'), section = box?.closest('section');
if (box) {
  const $ = (s) => box.querySelector(s), $$ = (s) => [...box.querySelectorAll(s)];
  const ua = navigator.userAgent, hints = navigator.userAgentData, still = matchMedia('(prefers-reduced-motion:reduce)');
  const link = Object.fromEntries($$('.sg-f').map((a) => [a.dataset.f, a])), sizes = {};
  let taken = null; // 받은 파일. 받은 다음에 새 판이 걸려도 손님이 가진 파일의 이름과 그 판의 그림을 그대로 보인다

  // 보는 기기(data-os)는 html 안의 짧은 줄이 먼저 가린다. 이 파일이 늦게 와도 휴대폰에 설치 파일이 먼저 보이지 않는다.
  // 그 줄이 마지막으로 받은 파일(data-got)도 적는다. 이 파일이 오기 전에 받으셨으면 오자마자 그 파일의 안내를 연다.
  // 아이패드는 맥으로, 태블릿의 PC 화면은 리눅스로 알려 오므로 거기서 손가락을 받는지로 가린다.
  // 맥의 칩: 크롬은 물으면 답한다. 답이 오기 전에는 어느 맥 파일도 크게 권하지 않고, 1초가 지나도 답이 없으면 그래픽 이름으로 가린다.
  // 파이어폭스와 답을 막아 둔 크롬도 그래픽 이름으로 안다. 사파리는 어느 쪽인지 밝히지 않아 옆의 「인텔 맥용 받기」에 맡긴다
  const intel = () => {
    try {
      const gl = document.createElement('canvas').getContext('webgl'), info = gl?.getExtension('WEBGL_debug_renderer_info');
      return /Intel|AMD|Radeon/.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
    } catch { return false; /* 그림판이 없으면 애플 칩으로 둔다 */ }
  };
  if (box.dataset.os !== 'mac') box.dataset.chip = 'arm';
  else (async () => {
    let chip = '';
    try { chip = (await Promise.race([hints?.getHighEntropyValues?.(['architecture']), new Promise((late) => setTimeout(late, 1000))]))?.architecture; } catch { /* 막아 두었다 */ }
    box.dataset.chip = (chip ? chip === 'x86' : intel()) ? 'x64' : 'arm'; fill();
  })();

  const mine = () => (box.dataset.os === 'mac' ? box.dataset.chip || 'arm' : 'win');
  const look = (which) => {
    const v = (section.dataset.platformVersion || '').split('.').map(Number), d = FIRST_NEW.map((n, i) => (v[i] || 0) - n).find(Boolean) || 0;
    return { which, href: link[which].href, door: d < 0 ? 'old' : 'new' };
  };
  function fill() {
    const { href, door } = taken || look(mine());
    for (const e of $$('[data-name]')) e.textContent = href.split('/').pop();
    for (const e of $$('[data-size]')) e.textContent = sizes[href] || '';
    box.dataset.door = door;
  }
  // 받은 파일을 막을 때 누를 말은 브라우저마다 다르다. 파이어폭스와 사파리는 막지 않는다
  if (hints) box.dataset.br = /Edg\//.test(ua) ? 'e' : /Whale|OPR|SamsungBrowser/.test(ua) ? 'o' : 'c';

  // 새 판이 걸리면 release/client.js가 링크와 판을 갈아 끼운다. 이름과 용량, 그림도 따라 바꾼다
  new MutationObserver(fill).observe(section, { attributes: true, attributeFilter: ['data-platform-version'] });
  new IntersectionObserver((seen, eye) => {
    if (!seen.some((e) => e.isIntersecting)) return;
    eye.disconnect();
    fetch('/desktop/releases/preview.json', { credentials: 'omit' }).then((r) => r.ok ? r.json() : null).then((v) => {
      for (const f of v?.artifacts || []) if (f.bytes > 0) sizes[f.url] = `${Math.round(f.bytes / 1048576)}MB`;
      fill();
    }).catch(() => {});
  }, { rootMargin: '800px' }).observe(box);
  fill();

  // 잠든 솔리오의 장면이 그대로 줄어들어 설치 창이 된다
  const turn = (at) => {
    const room = $('.sg-setup'), a = room.getBoundingClientRect();
    box.dataset.at = at; box.classList.remove('sg-play');
    if (still.matches || !room.animate) return;
    const b = room.getBoundingClientRect();
    if (at === 'open') { void box.offsetWidth; box.classList.add('sg-play'); }
    if (b.width) room.animate([{ transformOrigin: '0 0', transform: `translate(${a.left - b.left}px,${a.top - b.top}px) scale(${a.width / b.width})` }, { transformOrigin: '0 0', transform: 'none' }], { duration: at === 'open' ? 950 : 700, easing: 'cubic-bezier(.3,0,.1,1)' });
  };
  const show = (which) => {
    taken = look(which); box.dataset.way = which === 'win' ? 'win' : 'mac'; fill(); turn('open');
    box.scrollIntoView({ block: 'nearest', behavior: still.matches ? 'auto' : 'smooth' });
    $('.sg-way').focus({ preventScroll: true });
  };
  // 받기를 두 번 누르셔도 파일은 하나만 받는다. 더 받을 때는 「다시 받기」로 돌아온다
  for (const [which, a] of Object.entries(link)) a.addEventListener('click', (e) => { if (taken) e.preventDefault(); else show(which); });
  $('.sg-how').addEventListener('click', () => show(box.dataset.got || mine()));
  $('.sg-back').addEventListener('click', () => { const was = taken?.which || mine(); taken = null; turn('get'); fill(); link[was].focus({ preventScroll: true }); });

  // 휴대폰: 공유 창이 있으면 그것으로, 없으면 주소를 복사한다
  const copy = async (b) => {
    let ok = true;
    try { await navigator.clipboard.writeText(ADDRESS); } catch {
      const t = document.createElement('textarea'); t.value = ADDRESS; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
      try { ok = document.execCommand('copy'); } catch { ok = false; } t.remove();
    }
    const said = ok ? COPIED : LOST;
    b.dataset.word ||= b.textContent; b.textContent = said; $('[data-said]').textContent = said;
    clearTimeout(b.back); b.back = setTimeout(() => { b.textContent = b.dataset.word; $('[data-said]').textContent = ''; }, ok ? 2400 : 6000);
  };
  $('.sg-addr').addEventListener('click', () => copy($('.sg-addr span')));
  $('.sg-send').addEventListener('click', async () => {
    if (!navigator.share) return copy($('.sg-send span'));
    try { await navigator.share({ title: '솔리오', url: ADDRESS }); } catch (e) { if (e?.name !== 'AbortError') copy($('.sg-send span')); }
  });
  // 여기까지 와야 누른 것이 듣는다. 그 전에는 눌리지 않게 두어 첫 손짓을 헛되게 하지 않는다
  for (const b of $$('.sg-addr,.sg-send')) b.disabled = false;
  if (box.dataset.got) show(box.dataset.got);
}
