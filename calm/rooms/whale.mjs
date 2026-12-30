// 고래를 처음 만난 자리에서 바로 잠수한다. 소리와 기록은 캄이 맡는다.
// 카메라는 두 팔로 만나기를 고르고 직접 켤 때에만 쓴다.
import { mountHands } from './whale-hands.mjs';
import { Breath } from './water-breath.mjs';

const player = '/entertainment/experience/play/';
const words = {
  name: '고래의 심장',
  touch: '바다를 톡 건드려요',
  again: '한 번 더 숨 고르기',
  dive: '다시 잠수하기',
  play: '다른 체험 보기',
  enter: '바다에 들어가기',
  gather: '물고기가 모이고 있어요',
  near: '고래가 다가오고 있어요',
  call: '한 번 눌러 고래 부르기',
  meet: '한 번 눌러 수면으로 올라가기',
  light: '물결을 따라 숨을 골라요',
  rise: '편안히 들이쉬고',
  fall: '천천히 내쉬어요',
  end: '파도가 한결 잔잔해졌어요',
};
let ocean;
const prepare = () => (ocean ??= import(player + 'whale.mjs').catch((e) => { ocean = null; throw e; }));

// 다운로드가 끊겨도 선반을 막지 않는다. 저장된 바다 그림과 물그릇의
// 숨으로 끝까지 갈 수 있다. 다른 방으로 갔다 오면 다시 바다를 받아 본다.
function quiet(tools) {
  let breath = null, elapsed = 0;
  const g = { stage: 'sky', swell: 0 };
  return {
    live: false, done: false, g,
    release() { this.held = false; }, move() {},
    start() { if (!this.live) this.repeat(); },
    repeat() {
      breath = new Breath({ total: 36, patience: 3.1 });
      this.live = true; this.done = false; elapsed = 0;
    },
    frame(dt, blocked) {
      if (blocked || !this.live || this.done) return;
      if (breath.step !== 'wait') elapsed += dt;
      if (breath.read(0, this.held ? 1 : 0, dt)?.over) {
        this.done = true;
        if (elapsed >= 30) tools.rested(elapsed);
      }
      g.swell = breath.amount;
    },
    get message() {
      if (!this.live) return [words.name, words.touch];
      if (this.done) return [words.end, ''];
      return [breath.step === 'wait' ? words.light : breath.rising ? words.rise : words.fall, ''];
    },
  };
}

// 스위치나 화면 읽기 기능은 꾹 누르는 대신 한 번씩 실행한다.
// 고래를 부른 손길로 수면까지 지나치지 않도록 지금 가능한 한 동작만 받는다.
export function seaAction(trip) {
  if (!trip || trip.done || trip.arms) return null;
  if (!trip.live) return 'enter';
  const { stage, near, released } = trip.g;
  if (stage === 'call') return 'call';
  if (stage === 'meet' && near === 1 && released) return 'meet';
  return null;
}

// 고래가 다가오는 동안에도 스위치의 자리를 유지한다. 다른 곳을
// 고른 뒤에는 초점을 되찾아 오지 않고, 다음 동작만 다시 드러낸다.
export function updateSeaStep(step, trip) {
  const action = seaAction(trip);
  const waiting = !action && trip.live && !trip.done && !trip.arms && step.matches(':focus')
    && (trip.g.stage === 'shoal' || trip.g.stage === 'meet');
  if (step.hidden !== !(action || waiting)) step.hidden = !(action || waiting);
  if (step.hidden) return;
  const label = action ? words[action] : trip.g.stage === 'shoal' ? words.gather : words.near;
  if (step.textContent !== label) step.textContent = label;
  if (step.getAttribute('aria-disabled') !== String(waiting)) step.setAttribute('aria-disabled', String(waiting));
}

function open(place, tools) {
  place.classList.add('whale');
  place.innerHTML = `
    <canvas aria-hidden="true"></canvas>
    <div class="sea-glow" aria-hidden="true"></div>
    <div class="sea-hint" role="status" aria-live="polite" aria-atomic="true">
      <strong></strong><span></span><i aria-hidden="true"></i>
    </div>
    <button type="button" class="sea-step" hidden></button>
    <div class="sea-choices" hidden>
      <button type="button">${words.again}</button>
      <button type="button">${words.dive}</button>
      <a href="${player}#works">${words.play}</a>
    </div>`;
  const canvas = place.querySelector('canvas');
  const hint = place.querySelector('.sea-hint');
  const [lead, detail, line] = hint.children;
  const step = place.querySelector('.sea-step');
  const choices = place.querySelector('.sea-choices');
  const [more, again] = choices.children;
  const voice = tools.voice;
  let trip, sea, instrument, hands, eager = false, closed = false;
  let frame = 0, was = 0, clock = 0, drawn = -1, visible = !document.hidden;
  let assisted = null;
  let hand = null, down = false, lastX = 0, lastY = 0, lastAt = 0;
  const listeners = new AbortController();
  const on = (el, name, fn) => el.addEventListener(name, fn, { signal: listeners.signal });

  function start() {
    if (closed || tools.blocked) return;
    tools.claim();
    tools.begin();
    if (!trip) { eager = true; return; }
    if (trip.live) return;
    trip.start();
    tools.awake(true);
    tools.buzz(9);
    if (!step.matches(':focus')) place.focus({ preventScroll: true });
  }
  function repeat(dive) {
    tools.claim();
    tools.awake(true);
    trip.repeat(dive);
    place.focus({ preventScroll: true });
  }
  function move(e) {
    const dt = Math.max(12, e.timeStamp - lastAt);
    const speed = Math.hypot(e.clientX - lastX, e.clientY - lastY) / dt;
    lastX = e.clientX; lastY = e.clientY; lastAt = e.timeStamp;
    trip?.move(lastX / innerWidth, lastY / innerHeight, speed * 1.8);
  }
  function release(e) {
    if (e && e.pointerId !== hand) return;
    hand = null; down = false; trip?.release();
  }
  place.tabIndex = -1;
  place.setAttribute('role', 'group');
  place.setAttribute('aria-label', words.name);
  on(step, 'keydown', (e) => { if (e.repeat) e.preventDefault(); });
  on(step, 'click', () => {
    if (closed || !visible || tools.blocked || hands?.busy || down) return;
    const action = seaAction(trip);
    if (!action) return;
    if (action === 'enter') { start(); return; }
    tools.claim();
    assisted = action;
  });
  on(place, 'pointerdown', (e) => {
    if (e.target.closest('a,button,dialog') || hand !== null || e.button !== 0 || tools.blocked) return;
    e.preventDefault();
    assisted = null;
    hand = e.pointerId;
    place.setPointerCapture(hand);
    start();
    down = true;
    lastX = e.clientX; lastY = e.clientY;
    move(e);
  });
  on(place, 'pointermove', (e) => { if (e.pointerId === hand) move(e); });
  for (const key of ['pointerup', 'pointercancel', 'lostpointercapture']) on(place, key, release);
  on(place, 'contextmenu', (e) => { if (!e.target.closest('a')) e.preventDefault(); });
  on(window, 'keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') release(); });
  on(window, 'blur', () => { assisted = null; release(); });
  on(more, 'click', () => repeat(false));
  on(again, 'click', () => repeat(true));
  on(canvas, 'webglcontextlost', (e) => { e.preventDefault(); still(); });

  function tell() {
    const { g, done, live } = trip;
    const [first, next, amount] = trip.message;
    updateSeaStep(step, trip);
    const status = !live ? 'home' : done ? 'end' : g.stage;
    if (place.dataset.sea !== status) {
      place.dataset.sea = status;
      if (done) tools.awake(false);
      choices.hidden = !done;
    }
    if (lead.textContent !== first) lead.textContent = first;
    if (detail.textContent !== next) detail.textContent = next;
    if (amount > 0 && amount <= 1) {
      line.hidden = false;
      line.style.transform = 'scaleX(' + amount + ')';
    } else line.hidden = true;
    if (!sea) {
      const strength = g.swell || g.pulse || (down ? 0.7 : 0);
      place.style.setProperty('--swell', strength.toFixed(3));
    }
  }
  function still() {
    const old = sea;
    sea = null; canvas.hidden = true;
    place.classList.add('sea-still');
    old?.destroy();
  }
  function paint(dt) {
    if (!sea) return;
    try { sea.draw(trip, clock, dt, tools.still); } catch { still(); }
  }
  function animate(now) {
    if (!visible || closed) return;
    frame = requestAnimationFrame(animate);
    const dt = was ? Math.min(0.12, (now - was) / 1000) : 0;
    was = now;
    hands?.update();
    const paused = tools.blocked || hands?.busy;
    if (paused && down) release();
    if (instrument && instrument.paused !== (paused || !tools.live)) instrument.pause(paused || !tools.live);
    if (paused || (assisted && seaAction(trip) !== assisted)) assisted = null;
    trip.held = down || !!assisted;
    trip.frame(dt, paused);
    if (paused) return;
    clock += dt;
    const rate = tools.still ? 18 : trip.live && !trip.done ? 60 : 30;
    if (clock - drawn < 1 / rate - 0.001) return;
    const elapsed = Math.min(0.12, clock - drawn);
    drawn = clock;
    tell();
    paint(elapsed);
  }
  function see(onScreen) {
    visible = onScreen;
    cancelAnimationFrame(frame);
    was = 0;
    if (!visible) { assisted = null; hands?.stop(); release(); instrument?.pause(true); }
    else if (trip && !closed) frame = requestAnimationFrame(animate);
  }
  function close() {
    if (closed) return;
    closed = true;
    listeners.abort();
    hands?.close();
    cancelAnimationFrame(frame);
    instrument?.pause(true);
    sea?.destroy();
    sea = null;
  }

  async function load() {
    let kit;
    try { kit = await prepare(); } catch { /* 보관된 캄에서도 숨은 이어진다 */ }
    if (closed) return;
    if (kit) {
      instrument = kit.voice(voice?.ac, voice?.out);
      if (voice) voice.instrument = instrument;
      trip = new kit.Voyage({ sound: instrument, rested: tools.rested, pulse: tools.buzz });
      hands = mountHands(place, tools, kit, trip, start);
    } else {
      trip = quiet(tools);
      again.hidden = true;
    }
    tell();
    if (eager) start();
    hands?.update();
    see(visible);
    if (!kit) { still(); return; }
    // 모형을 기다리는 동안에도 첫 그림 위에서 손끝과 소리, 두 팔이 먼저 응답한다.
    canvas.style.opacity = '0';
    kit.openSea(canvas).then((scene) => {
      if (closed) { scene.destroy(); return; }
      sea = scene;
      paint(0);
      canvas.style.opacity = '';
    }).catch(() => { if (!closed) still(); });
  }
  return {
    ready: load(), start, see, close, leave: close, flat: still,
    snap: () => sea?.snap() ?? null,
    focus: () => place.focus({ preventScroll: true }),
    key(e) {
      if ((e.key !== ' ' && e.key !== 'Enter') || e.target.closest?.('button, a')) return;
      e.preventDefault();
      if (!e.repeat) { assisted = null; start(); down = true; }
    },
  };
}

export const whale = {
  id: 'whale',
  edge: ['#073449', '#03141e'],
  ear: { waves: 2, rate: 0.85 },
  shaders: [],
  warm() {},
  prepare,
  voice: (ac, out) => ({ ac, out, stop() { this.instrument?.pause(true); } }),
  open,
};
