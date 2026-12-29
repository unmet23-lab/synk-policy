// 게임을 다 불러오기 전에 누르신 시작 단추를 기억했다가 준비되는 대로 대신 눌러 준다(원본: experiences/play-common/kit/, 게임마다 kit/ 사본).
// 시작 단추는 html과 함께 먼저 보이고, 단추를 잇는 앱은 느린 4G에서 2~6초 뒤에 온다. 그사이의 누름은 듣는 이가 없어 사라졌다(2026-12-29).
//
//   <script src="kit/early-start.js" data-start="#start"></script>   kit/lab.css 앞에 둔다. 단추가 보이기 전부터 듣고, CSS와 나란히 받아 첫 그림을 늦추지 않는다
//     data-wait  data-again   기다리시는 동안과 한 번 더 누르셔야 할 때의 단추 글
//     data-media              <audio>로 말하거나 음악을 트는 게임. 그 요소도 누르신 순간에 열어 둔다. 값은 소리 설정을 두는 저장 이름이고, 거기에 'off'면 열지 않는다
//     data-unless             앱이 이어진 뒤 이 단추가 보이면 대신 누르지 않는다(하던 판이 남아 있으면 고르시게)
//   globalThis.SynkEarlyStart?.ready()                         앱의 맨 끝에서 한 번: 단추를 다 이었다
//   globalThis.SynkEarlyStart?.wired()                         단추를 이은 뒤에도 더 기다리는 앱만, 그 기다림 앞에서: 이제 누르신 것은 앱이 듣는다
//   globalThis.SynkEarlyStart?.sound() || new AudioContext()   누르신 순간에 열어 둔 소리를 이어받는다. 아이폰은 누름 밖에서 소리를 열어 주지 않는다
//   globalThis.SynkEarlyStart?.media() || new Audio()
//
// 지키는 것
//   진짜 누름은 막지 않는다. 앱이 듣지 못한 누름만, 몇 번을 누르셨든 한 번 대신 낸다.
//   소리를 열지 못했으면 시작하지 않고 한 번 더 누르시게 한다. 앱이 끝내 오지 않으면 단추를 처음 모습으로 돌리고 잊는다.
(() => {
  const at = document.currentScript.dataset;
  const WAIT = at.wait || '준비되면 바로 시작해요', AGAIN = at.again || '한 번 더 눌러 주세요';
  const GIVE_UP = 10000, SOUND = 1500, SETTLE = 400, SPARE = 30000;   // 밀리초: 앱, 소리, 새 화면, 늦게 열리는 놀이와 안 쓴 소리를 기다리는 한도
  const SILENT = 'data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
  const media = 'media' in at ? new Audio() : null;
  let held = null, said = '', before = '';   // 기억한 단추, 내가 넣은 글, 그 앞의 글
  let context = null, opened = null, opening = null, timer = 0, heard = false, told = false;   // 넘겨줄 소리, 누르신 순간에 연 소리, 정말 열렸는지의 약속, 앱이 누름을 듣는지, 앱이 다 되었다고 알렸는지

  // text가 비면 앞의 글로 돌린다. 앱이 이어지며 스스로 바꾼 글은 건드리지 않는다
  function say(text) {
    const label = held.querySelector('b') || held.querySelector('span') || held, mine = label.textContent === said;
    if (text) { if (!mine) before = label.textContent; label.textContent = text; }
    else if (mine) label.textContent = before;
    said = text;
  }
  function wait() { say(WAIT); held.setAttribute('aria-busy', 'true'); }
  function forget() { clearTimeout(timer); if (held) { say(''); held.removeAttribute('aria-busy'); held = null; } }
  function close() { const spare = context; context = null; spare?.close().catch(() => {}); }
  function over() { document.removeEventListener('click', press, true); forget(); setTimeout(close, SPARE); }

  // 누르신 그 순간에만 부른다. 소리 장치가 없는 브라우저에서는 열 것도 기다릴 것도 없다
  function open() {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    let sound = true, voice = true;
    if (Context) { try { opened = context ||= new Context(); sound = opened.resume(); } catch { opened = context = null; sound = false; } }
    if (media && !quiet()) { media.src = SILENT; voice = media.play()?.catch((error) => error.name !== 'NotAllowedError'); }   // 앱이 먼저 가져가 다른 소리를 넣어 끊긴 것은 막힌 것이 아니다
    opening = Promise.all([sound, voice]).then((all) => !all.includes(false), () => false);
  }
  const quiet = () => { try { return localStorage.getItem(at.media) === 'off'; } catch { return false; } };   // 아이폰은 <audio>를 틀면 듣던 음악을 멈춘다
  // 앱이 먼저 이어받았어도(sound) 누르신 순간에 연 그 소리를 본다
  const sounding = () => Promise.race([opening.then((ok) => ok && (!opened || opened.state === 'running')), new Promise((done) => setTimeout(done, SOUND, false))]);

  function press(event) {
    const button = event.target.closest?.(at.start);
    if (heard) { if (button || (said === AGAIN && event.target.closest?.('button,a'))) over(); return; }   // 이제는 앱이 듣는다. 「한 번 더」가 뜬 뒤 다른 단추로 판을 여셔도 그 글은 거둔다
    if (!button) return;
    if (held !== button) forget();
    held = button; wait(); open(); arm();
  }
  function arm() {
    clearTimeout(timer);
    if (held && !told && document.readyState === 'complete') timer = setTimeout(() => { forget(); close(); }, GIVE_UP);
  }

  // 창을 떠나셨거나, 단추가 잠기거나 치워졌거나, 먼저 답하실 창이나 고르실 단추가 보이면 대신 누르지 않는다
  const seen = (el) => el.getClientRects().length > 0, any = (selector) => [...document.querySelectorAll(selector)].some(seen);
  const blocked = () => document.hidden || held.disabled || !seen(held) || any(`dialog[open]${at.unless ? `,${at.unless}` : ''}`);
  function wired() { heard = true; }
  async function ready() {
    heard = told = true; clearTimeout(timer);
    const button = held;
    if (!button) { over(); return; }
    if (context && context.state !== 'running') wait();
    const sound = await sounding();
    if (held !== button) return;   // 소리를 기다리는 사이 직접 누르셨다
    if (blocked()) { over(); close(); return; }
    if (!sound) { close(); say(AGAIN); button.removeAttribute('aria-busy'); return; }
    over(); settle(button); button.click();
  }
  // 기다리며 더 누르신 누름을 버린다. 대신 누르고 0.4초까지는 두 번 시작하지 않게, 단추가 치워지거나 창이 열리고 새 화면이 그려진 뒤 0.4초까지는
  // 막 열린 놀이에 닿지 않게. 그림이나 소리를 받느라 늦게 열리는 놀이도 있어 열린 때부터 센다. 그사이 입구에서 누르신 것은 앱이 듣는다
  function settle(button) {
    const moved = () => !seen(button) || any('dialog[open]');
    const kinds = ['pointerdown', 'pointerup', 'click'], drop = (event) => { if (event.isTrusted && (fresh || moved())) { event.preventDefault(); event.stopImmediatePropagation(); } };
    const stop = () => { frames = 0; for (const kind of kinds) removeEventListener(kind, drop, true); };
    const look = () => { if (frames && moved() && !(frames -= 1)) setTimeout(stop, SETTLE); if (frames) requestAnimationFrame(look); };
    let frames = 2, fresh = true;
    for (const kind of kinds) addEventListener(kind, drop, true);
    requestAnimationFrame(look); setTimeout(() => { fresh = false; }, SETTLE); setTimeout(stop, SPARE);
  }

  document.addEventListener('click', press, true);
  addEventListener('load', arm);
  globalThis.SynkEarlyStart = { wired, ready, sound() { const ours = context; context = null; return ours; }, media: () => media };
})();
