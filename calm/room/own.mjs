// 숨을 이끌지 않는 방의 껍데기. 방은 빈 칸 하나를 받아 되풀이와 손끝과 글을 스스로 갖고, 여기서는 들고 나기와 소리와 위 줄만 맡는다.
// 방(rooms/)이 내놓는 것: id, edge(화면 위아래 끝의 빛깔), ear, shaders, warm(), prepare(), voice(소리 장치, 나갈 곳), open(칸, 도구)
//   open은 곧바로 { ready, leave, close, see, key, focus, flat }을 돌려준다. ready는 첫 장을 그린 때를 알리는 약속이고, 나머지는 여기서 때에 맞춰 부른다
import { DEFAULT_LAYERS, getRoom } from '../core/index.mjs';
import { frost } from '../rooms/window.mjs';
import { bowl } from '../rooms/water.mjs';
import { whale } from '../rooms/whale.mjs';
import { pause, rehearse } from '../rooms/gl.mjs';
import { hang, readView } from '../rooms/seats.mjs';

const KINDS = { window: frost, water: bowl, whale };
const EAR_SEC = 0.032; // 소리 단추의 선은 1초에 30장이면 된다
/** 지금까지 바뀐 것이 화면에 나간 뒤. 숨은 화면에는 장이 나가지 않으니 오래 기다리지 않는다 */
const shown = () => Promise.race([new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); }), pause(150)]);

export function createOwn(app) {
  const { root, sound, session, shell } = app;
  const stage = root.querySelector('#stage');
  let kind = null;
  let room = null;
  let place = null;
  let flat = false;
  let visit = 0; // 방에 든 차례. 늦게 열린 방이 다른 방 위에 놓이지 않게 한다
  let raf = 0;
  let before = 0;
  let heardAt = -1; // 소리 장치의 시계를 마지막으로 읽은 값
  let movedAt = 0; // 그 시계가 마지막으로 움직인 때

  /** 지금 이 껍데기의 방에 들어와 있는지. 아직 열리는 중인 방도 친다 */
  const active = () => (app.view !== 'home' || Boolean(app.front)) && root.dataset.step === 'own';

  /** 소리 장치의 시계를 읽는다. 물어볼 때만 읽으면 한참 전에 멎은 시계도 방금 움직인 것으로 보이니, 장마다 읽어 둔다 */
  function hear() {
    const ear = sound.heard;
    if (ear && ear.at !== heardAt) { heardAt = ear.at; movedAt = performance.now(); }
    return ear;
  }
  /** 소리 단추의 선 */
  function listen(now) {
    raf = requestAnimationFrame(listen);
    hear();
    const dt = now / 1000 - before;
    if (dt < EAR_SEC) return;
    before = now / 1000;
    shell.ear.draw(Math.min(0.1, dt), sound.on && !app.still ? sound.tap : null, sound.muted);
  }

  /** 멈춘 그림을 방이 그림을 놓을 자리에 건다 */
  function lay() {
    if (!flat || !room) return;
    const { left, top, width, height } = hang(kind.id, readView(root));
    Object.assign(place.style, { backgroundImage: `url(${app.cover.stillOf(kind.id)})`, backgroundPosition: `${left}px ${top}px`, backgroundSize: `${width}px ${height}px` });
  }

  /** 방이 쓰는 것. grown은 첫 화면의 그림이 자라며 들어올 때다 */
  const tools = (grown, mine) => ({
    root, grown,
    begin: () => { if (mine === visit && app.view === 'home') app.setView('room'); },
    get blocked() { return app.sheets.open || app.cover.on; },
    get still() { return app.still; },
    /** 첫 화면의 그림이 아직 덮고 있거나, 첫 화면의 물그릇으로 다가가는 중인지 */
    get covered() { return app.cover.on || app.front.pond.nearing; },
    /** 방의 소리. 장치가 잠들어 있어도 준다. 그때 낸 소리는 깨어나는 순간 한꺼번에 나니, 내기 전에 live를 본다 */
    get voice() { return sound.room; },
    get live() { return sound.on && !sound.resting && !sound.muted; },
    /** 손님이 끄지 않았는데 소리가 나지 않는지 */
    get silent() { return !sound.on && !sound.resting && !sound.muted; },
    get muted() { return sound.muted; },
    /** 방의 소리가 귀에 들리는지. 숨을 소리만으로 이끌어도 되는지를 여기서 본다 */
    get audible() {
      const ear = hear();
      if (!ear?.on || !(session.getState().mix.layers.breathWave > 0)) return false;
      return performance.now() - movedAt < 1200; // 아이폰은 드물게 켜져 있다면서 시계가 서 있다. 들리지 않는 소리를 눈 감고 기다리게 하지 않는다
    },
    /** 물그릇에 모은 조약돌 */
    get stones() { return app.stones; },
    /** 이 방에서 쉰 초. 30초를 넘으면 오늘을 쉰 날로 남긴다 */
    rested: (sec) => { app.storage.recordSession({ room: kind.id, completedSec: sec }); app.turn(); }, // 지난 일주일을 펴 둔 채 쉬고 있어도 그 자리에서 오늘이 찬다
    stir: () => { shell.stir(); },
    /** 손을 대기 시작했다. 무음 스위치를 켠 아이폰에서도 들리게 한다 */
    claim: () => { sound.engage(true); shell.stir(); },
    buzz: (ms) => { if (!app.still) app.device.buzz(ms); },
    awake: (on) => { app.device.stay(on); },
    edge: (head, foot) => { app.paint([head, foot]); },
    /** 끝내 그리지 못한다. 떠난 방에서 늦게 온 소식은 지금 방의 일이 아니다 */
    fail: (error) => { if (mine === visit) fail(error); },
  });

  /** 끝내 그리지 못하는 기기에서는 멈춘 그림을 깐다 */
  function fail(error) {
    console.error(error);
    flat = true;
    room.flat();
    lay();
  }

  function clear() {
    visit += 1; // 아직 열리던 방도 여기서 멈춘다
    if (!room) return;
    cancelAnimationFrame(raf);
    app.device.stay(false);
    if (root.dataset.step === 'own') root.dataset.ready = 'false'; // 물그릇에서 첫 화면으로 돌아와 있으면 무대에는 이미 그 물그릇이 서 있다
    room.close();
    place.remove();
    room = place = null;
  }

  /** 방에 들어선다. 소리를 열 수 있는 것은 손님이 누른 그 순간뿐이라, 첫 await 앞에서 소리 길부터 연다 */
  async function enter(id, { grown = false, front = false } = {}) {
    sound.open();
    clear();
    const mine = visit;
    kind = KINDS[id];
    flat = false;
    session.reset();
    kind.prepare().catch(() => {}); // 못 받았으면 소리 없이 열린다
    Object.assign(root.dataset, { room: id, step: 'own', tone: 'dark', ready: 'false' });
    for (const name of ['--fg', '--soft', '--faint']) root.style.removeProperty(name);
    shell.ear.shape(kind.ear);
    app.setView(front ? 'home' : 'room');
    app.paint(kind.edge);
    await shown();
    if (mine !== visit) return false;
    const { protocol, mix } = session.getState();
    // 주소로 바로 열린 방은 손이 닿기 전까지 조용하다. 소리를 그냥 내주는 브라우저에서도 골라 둔 곁 소리는 첫 손길부터 난다
    sound.enter(kind.voice, protocol, grown ? mix : { ...mix, binauralEnabled: false, layers: { ...DEFAULT_LAYERS, breathWave: mix.layers.breathWave } });
    if (!grown) for (const name of ['pointerdown', 'keydown']) window.addEventListener(name, () => { if (mine === visit) sound.setMix(session.getState().mix); }, { capture: true, once: true });
    if (document.hidden) sound.rest(0); // 여는 사이에 다른 앱으로 갔다
    await pause();
    if (mine !== visit) return false;
    place = document.createElement('div');
    place.className = 'own';
    stage.append(place);
    room = kind.open(place, tools(grown, mine));
    try { await room.ready; } catch (error) {
      if (mine !== visit) return false;
      fail(error);
    }
    if (mine !== visit) return false;
    root.dataset.ready = 'true';
    raf = requestAnimationFrame(listen);
    await shown();
    if (mine !== visit) return false;
    app.paint();
    if (!document.hidden) shell.stir(); // 손이 없으면 소리를 거둘 때를 잰다
    return true;
  }

  /** 방을 나선다. 그림판은 첫 화면이 다시 덮은 뒤 놓는다 */
  function leave() {
    visit += 1;
    const mine = visit;
    if (!room) return;
    cancelAnimationFrame(raf);
    app.device.stay(false);
    sound.leave();
    room.leave();
    setTimeout(() => { if (mine === visit) clear(); }, 600);
  }

  /** 지금 보이는 그림 한 장 */
  const snap = () => (active() && room && !flat ? room.snap() : null);

  window.addEventListener('resize', lay);

  return {
    enter, leave, clear, snap,
    has: (id) => Boolean(KINDS[id] && getRoom(id)?.own),
    /** 곧 열 방이 쓸 것을 미리 받는다 */
    stock: (id) => KINDS[id].prepare().catch(() => {}),
    /** 첫 화면이 한가할 때 하나씩 해 둘 일 */
    chores: () => Object.values(KINDS).flatMap((k) => [k.warm, () => rehearse(k.shaders)]),
    /** 화면이 숨거나 다시 보인다. 숨으면 소리도 곧바로 물러난다 */
    seen(yes) {
      room?.see(yes);
      if (!active()) return;
      if (yes) shell.stir(); else sound.rest(0);
    },
    key(e) { if (e.key === 'Escape') app.goBack(); else if (!flat) room?.key(e); },
    focus() { room?.focus(); },
    get active() { return active(); },
    get room() { return room; },
    get flat() { return flat; },
  };
}
