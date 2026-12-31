// SYNK Calm. 물건 다섯이 저마다 방이다. 커튼과 가야금과 자는 고양이에서는 손의 빠르기에서 지금 숨을 읽고 그 숨에서 출발해 조금씩 길어지게 이끈다.
// 물그릇에서는 손의 기울기에서 숨을 읽고, 눈을 감고 물소리를 따라가게 이끈다. 서린 창에서는 숨을 이끌지 않는다. 적으면 김이 걷히고 적은 말은 남지 않는다.
//   core/   숨의 차례표, 소리 장치, 세션, 저장, 문구     home/   첫 화면과, 방으로 넘어가는 사이의 그림
//   room/   방의 껍데기 둘. shell은 고르기, 읽기, 이끌기, 끝을 함께 쓰는 방, own은 제 흐름대로 가는 방(유리창, 물그릇)
//   rooms/  방마다의 그림과 손의 대답                    sound/  방마다의 소리
//   sheets/ 소리, 기록, 근거, 도움 전화 시트             ui/     메뉴, 기기, 뒤로 가기
//   qa/     시험(node qa/verify-calm.mjs)
import {
  PROTOCOLS, createCalmStorage, createSessionEngine, createSoundEngine, detectPlatformContext, getProtocol, getRoom, lightOf, roomOfScene, sceneOfHour,
} from './core/index.mjs';
import { mountCover } from './home/cover.mjs';
import { frontMarkup, mountFront } from './home/front.mjs';
import { roomMarkup } from './room/markup.mjs';
import { Stones } from './rooms/water-stones.mjs';
import { createOwn } from './room/own.mjs';
import { createShell } from './room/shell.mjs';
import { mountSheets, sheetsMarkup } from './sheets/sheets.mjs';
import { createMenus } from './ui/menu.mjs';
import { createBack } from './ui/back.mjs';
import { createDevice } from './ui/handset.mjs';

function localStore() {
  try { return window.localStorage; } catch (_) { return null; }
}
const END_MS = 1000;
/** 시험에서는 이 시계를 대신 돌린다 */
const now = () => globalThis.__synkCalmClock ?? performance.now();

export function mountCalm(root) {
  const query = new URLSearchParams(window.location.search);
  // 주소의 mode(장면), room(방), view(session, done), drawer(시트)로 바로 열 수 있다
  const scene = getProtocol(query.get('mode'))?.id ?? null;
  const wanted = query.get('view');
  const way = getRoom(query.get('room'))?.id ?? (scene || wanted === 'session' || wanted === 'done' ? roomOfScene(scene || PROTOCOLS[0].id) : null);
  // 잠금 화면이나 이어폰에서 멈추거나 전화가 오면 숨도 함께 멈추고, 소리가 다시 나면 함께 이어진다
  const sound = createSoundEngine({
    onCut(cut) {
      if (cut) { session.pause(); return; }
      session.resume();
      if (document.hidden) shell.unseen(); // 잠금 화면에서 소리가 깨어났다. 다음 1초를 기다리지 않고 숨의 소리를 적는다
    },
  });
  const storage = createCalmStorage(localStore());
  const session = createSessionEngine({ soundEngine: sound, storage, now, byEar: globalThis.__synkCalmClock === undefined });
  const platform = detectPlatformContext(window);
  const prefs = storage.getPrefs();
  // SYNK 앱들이 함께 쓰는 상자(play-common/me). 말, 소리, 움직임, 끝까지 쉬셨는지만 오간다. 느낌과 창에 쓰신 말은 이 앱 밖으로 나가지 않는다. 못 받았으면 이 앱의 기록만 쓴다
  const me = globalThis.SynkMe?.start('calm') ?? null;
  const usual = me?.seat('처음 길이')?.value; // 다른 앱에서 늘 짧게 쓰시는지(short), 오래 쓰시는지(long)
  storage.tidy();
  const alone = !way && !query.get('drawer') && storage.isLight(); // 방 하나만 놓아 드린다. 주소로 고른 방이나 시트가 있으면 그대로 둔다
  let met = storage.today(); // 앱이 맞이한 날

  root.className = `calm by-hand${way || alone ? ' is-direct' : ''}`; // 방으로 바로 들어온 손님에게는 첫 화면이 스쳐 지나가지 않는다
  root.dataset.view = 'home';
  root.dataset.step = 'pick';
  root.classList.toggle('has-fine-pointer', window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  root.innerHTML = `${roomMarkup()}${frontMarkup({ platform })}${sheetsMarkup()}`;
  const $ = (id) => root.querySelector(`#${id}`);

  // 움직임 줄이기. 앱을 연 뒤에 켜도 곧바로 따른다. 크롬은 바뀐 값을 누가 먼저 읽어 가면 바뀌었다고 알려 주지 않아서, 그림마다 읽지 않고 알림이 올 때 적어 둔다
  const quiet = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hushed = () => quiet.matches || me?.calm() === true;
  let still = hushed();
  quiet.addEventListener('change', () => { still = hushed(); app.sheets?.still(); });
  const app = {
    root, sound, session, storage, platform, now,
    stones: new Stones(localStore(), () => app.turn()), // 물그릇에 모은 조약돌. 지난 일주일에도 같은 돌이 놓이고, 펴 둔 채 숨을 마쳤으면 그 자리에서 놓인다
    view: 'home',
    get still() { return still; },
    fast: globalThis.__synkCalmClock !== undefined,
    protocol: () => session.getState().protocol,
    /** 장면마다 고른 길이(초). 고른 적이 없으면 그 장면에 권하는 길이 */
    lengthOf(scene) {
      const { durationsSec } = getProtocol(scene);
      return storage.getPrefs().length[scene] ?? (usual === 'short' ? durationsSec[0] : usual === 'long' ? durationsSec[durationsSec.length - 1] : null);
    },
    eve: me?.seat('첫 줄') ?? null, // 내일이 정하신 시험 날이면 첫 화면이 한 줄을 건넨다
    remember: (partial) => storage.savePrefs(partial),
    /** 지난 이레와 그날의 조약돌. 물 한 그릇만 따로 여는 쪽(synk.im/calm-water)에서 모은 돌에는 쉰 날이 적혀 있지 않다. 돌이 놓인 날은 물그릇에서 쉰 날이다 */
    week() {
      const kinds = new Map(app.stones.load().shown().map(({ d, kind }) => [d, kind]));
      return storage.getWeek().map((d) => (kinds.has(d.day) ? { ...d, stone: kinds.get(d.day), rested: true, rooms: d.rooms.includes('water') ? d.rooms : [...d.rooms, 'water'] } : { ...d, stone: null }));
    },
  };

  // ---------------------------------------------------------------- 화면 바깥의 빛: 상태 줄과 주소창이 화면의 위아래 끝을 따른다
  // 안드로이드와 iOS 18까지는 theme-color를 본다. iOS 26부터는 화면 끝에 붙박인 요소의 바탕색을 보는데, 그런 요소가 새로 생길 때만 다시 읽는다. 그래서 빛이 바뀔 때마다 갈아 끼운다
  const bar = document.querySelector('meta[name="theme-color"]');
  const BLACK = '#000000';
  const SHEET = '#111112';
  const shade = (hex) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.48 + 2).toString(16).padStart(2, '0')).join('')}`; // 시트 뒤에 깔리는 그늘(styles/sheets.css .scrim)
  let rims = [];
  app.paint = (color = app.tint) => {
    app.tint = color;
    const dark = root.classList.contains('is-direct') && root.dataset.ready !== 'true'; // 주소로 바로 들어온 방은 검은 데서 빛이 든다
    let ends = dark ? [BLACK, BLACK] : Array.isArray(color) ? color : [color, color]; // 위와 아래의 빛깔이 다른 방은 둘을 준다
    if (app.view === 'home') ends = [ends[0], BLACK]; // 첫 화면의 아래는 언제나 까만 선반이다
    if (app.sheets?.open) ends = [app.sheets.low ? shade(ends[0]) : SHEET, SHEET];
    if (rims.length && rims.every((rim, i) => rim.dataset.color === ends[i])) return;
    if (bar) [bar.content] = ends;
    document.documentElement.style.background = document.body.style.background = ends[1];
    rims.forEach((rim) => rim.remove());
    rims = ends.map((end, i) => {
      const rim = document.createElement('i');
      rim.className = `rim ${i ? 'foot' : 'head'}`;
      rim.dataset.color = rim.style.backgroundColor = end;
      return rim;
    });
    root.append(...rims);
  };

  // ---------------------------------------------------------------- 마지막 손길
  // 사파리는 손가락이나 마우스로 누른 단추에 초점을 두지 않아, 그 뒤 코드가 옮긴 초점까지 글쇠로 온 것(:focus-visible)으로 친다.
  // 마지막 손길을 직접 적어 두고, 글쇠로 다니는 손님에게만 초점을 굵은 글로 알린다
  window.addEventListener('pointerdown', () => root.classList.add('by-hand'), { capture: true, passive: true });
  window.addEventListener('keydown', () => root.classList.remove('by-hand'), { capture: true });
  const keyed = () => !root.classList.contains('by-hand');
  /** 글쇠로 온 손님을 새 화면의 그 자리에 세운다. 막 떠오르는 단추는 몇 장이 지나야 초점을 받고, 느린 기기에서는 더 걸린다 */
  const stand = (view, find, left = 12) => {
    if (keyed() && left) setTimeout(() => {
      const node = app.view === view && find();
      if (!node || document.activeElement === node) return;
      node.focus({ preventScroll: true });
      if (document.activeElement !== node) stand(view, find, left - 1);
    }, 80);
  };

  // ---------------------------------------------------------------- 부품
  app.cover = mountCover(app);
  app.hold = () => app.shell?.keep(true);
  app.wake = () => { if (!app.sheets?.open && !app.menus?.open) app.shell?.keep(false); };
  app.sheets = mountSheets(app);
  app.menus = createMenus(app, { room: { btn: $('moreBtn'), menu: $('moreMenu'), onOpen: guide } });
  app.device = createDevice(app);
  app.shell = createShell(app);
  app.own = createOwn(app);
  const { shell, own } = app;
  app.front = mountFront(app);
  /** 지금 무대에 보이는 그림 한 장. 다음 그림이 그 위로 떠오른다 */
  app.snap = () => shell.snap() ?? own.snap() ?? app.front.pond.snap();

  // ---------------------------------------------------------------- 화면 바꾸기: home 첫 화면, room 고르기, session 이끄는 숨, done 끝
  app.setView = (next) => {
    if (next === app.view) return;
    app.view = next;
    root.dataset.view = next;
    if (next === 'home') { root.classList.remove('is-direct'); app.front.refresh(); }
    app.front.node.toggleAttribute('inert', next !== 'home'); // 방은 언제나 첫 화면 뒤에 살아 있다. 첫 화면인 동안 방의 글과 단추는 보이지 않아 짚이지도 않는다
    app.front.node.setAttribute('aria-hidden', String(next !== 'home'));
    if (next === 'home') stand('home', app.front.mine);
    app.paint();
    app.menus.hide();
    app.sheets.syncExpanded();
    app.device.sync(session.getState());
    app.back?.sync();
    if (next !== 'done' || app.sheets.open) return;
    $('room').focus({ preventScroll: true });
    // 끝 화면의 단추는 조금 뒤에 떠오른다(styles/room.css의 .end). 글쇠로 온 손님은 그때 거기에 세운다
    if (keyed()) setTimeout(() => { if (app.view === 'done' && document.activeElement === $('room')) $('again').focus({ preventScroll: true }); }, END_MS);
  };

  /**
   * 방에 들어선다. scene과 length가 비면 손님이 이 방에서 마지막에 고른 것으로, 처음이면 하루의 때에 맞는 것으로 연다.
   * front면 첫 화면의 무대에 올려만 두고, dive면 덮는 그림 없이 첫 화면의 물그릇으로 다가가며 연다(home/pond.mjs).
   * 소리는 손님이 누른 이 순간에만 열 수 있어서 껍데기가 첫 await 앞에서 소리부터 꽂는다
   */
  app.enter = async (id, { scene = null, length = null, bare = false, start = false, only = false, front = false, dive = false } = {}) => {
    app.sheets.close({ restoreFocus: false });
    const room = getRoom(id);
    if (front || dive) delete root.dataset.choose; else root.dataset.choose = 'true'; // 첫 화면을 거치지 않고 바로 들어온 방에는 선반이 없다. 물건은 고르는 칸을 비켜 선다(rooms/seats.mjs)
    const cover = bare || dive ? null : app.cover.open(id, app.snap());
    $('room').setAttribute('aria-label', room.own ? room.name : '숨 고르기');
    let opened;
    if (room.own) {
      shell.clear();
      opened = own.enter(id, { grown: !bare, front });
    } else {
      own.clear();
      const kept = storage.getPrefs();
      const which = scene || kept.scene[id] || room.best || sceneOfHour(new Date().getHours());
      opened = shell.enter(id, { scene: which, length: length ?? app.lengthOf(which), grown: !bare, only, front });
    }
    if (!(await opened)) return false;
    await cover?.covered;
    if (app.view === 'home' && !front) return false; // 여는 동안 되돌아갔다
    cover?.reveal();
    if (front) return true;
    if (room.own && keyed()) own.focus();
    else if (start && !room.own) shell.begin();
    else (keyed() ? only ? $('others') : $('scenes').querySelector('[aria-checked="true"]') : $('room'))?.focus({ preventScroll: true });
    return true;
  };

  /** 「내일은 가볍게」를 고른 다음 날. 방을 고르게 하지 않고 하나만 놓는다 */
  const lay = () => {
    const { room, scene, length } = lightOf(new Date().getHours());
    root.classList.add('is-direct');
    return app.enter(room, { scene, length, bare: true, only: true });
  };
  /** 새날을 처음 맞았으면 참 */
  const dawn = () => {
    if (met === storage.today()) return false;
    met = storage.today();
    return true;
  };
  /**
   * 앱을 열어 둔 채 때가 바뀌었다. 화면에 돌아왔거나, 펴 둔 것을 닫았거나, 덮은 그림이 걷혔거나, 다른 탭에서 무언가를 적은 때에 부른다.
   * 펴 둔 물결과 노야의 단추를 지금에 맞추고, 새날이면 방 하나를 놓거나 어제 놓은 방을 거둔다. 숨을 쉬는 중이거나 시트를 펴 두었으면 방은 그대로 둔다
   */
  app.turn = () => {
    if (document.hidden) return;
    if (app.view === 'session') session.tick(); // 휴대폰이 잠든 사이에 다 쉰 숨은 여기서 끝난다
    storage.tidy();
    app.sheets.turn();
    app.front.refresh();
    if (app.view === 'session' || (own.active && app.view !== 'home')) return; // 첫 화면에 세워 둔 유리창은 아직 들어간 방이 아니다
    shell.turn();
    if (app.sheets.open || app.cover.on || (app.view === 'room' && shell.S.step !== 'pick')) return;
    const only = app.view !== 'home' && shell.S.only;
    const light = storage.isLight();
    const other = app.view === 'room' && only && light && lightOf(new Date().getHours()).room !== root.dataset.room; // 낮의 방을 놓아 둔 채 밤이 되었다
    if (!dawn() && !other) return;
    if (light) { app.menus.hide(); lay(); } else if (only) app.goHome();
  };

  app.goHome = () => {
    if (app.view === 'home') return;
    if (dawn() && storage.isLight()) { lay(); return; } // 화면을 켜 둔 채 새날이 되었다
    delete root.dataset.choose;
    app.sheets.close({ restoreFocus: false });
    if (own.active || !shell.S.front) app.front.back(); else if (!shell.back()) shell.pick(); // 첫 화면에서 바로 시작한 방은 그대로 두고 그 위의 글과 선반만 돌아온다
    prime(400);
  };
  /** 한 단계 되돌아간다. 숨을 쉬는 중이거나 끝 화면이면 그 방의 고르는 화면으로, 고르는 화면이면 첫 화면으로. to가 0이면 어디서든 첫 화면까지 */
  app.goBack = (to = 1) => { if (app.view !== 'home' && (!shell.back() || !to)) app.goHome(); };

  /** 저장한 소리를 고르면 섞은 소리가 바뀐다. 아직 숨을 시작하지 않았으면 그 장면으로도 간다. 방 하나만 놓은 날에는 고르는 칸이 없으니 장면과 길이는 그대로 둔다. 숨을 이끌지 않는 방에서는 화음과 이어폰 주파수만 그 장면의 것이 된다 */
  app.applyPreset = (preset) => {
    session.applyPreset(preset);
    if (app.view === 'home') app.enter(roomOfScene(preset.protocolId), { scene: preset.protocolId });
    else if (own.active) session.selectMode(preset.protocolId);
    else if (!shell.S.only) shell.choose(preset.protocolId);
  };
  app.mute = (on) => {
    me?.pick('sound', !on);
    sound.mute(on);
    app.remember({ muted: on });
    shell.muted(on);
    shell.stir(); // 소리를 켠 때부터 쉬기까지의 때를 새로 잰다
  };
  /** 고르는 화면에서 소리를 섞는 동안에는 무음 스위치를 켠 휴대폰에서도 들리게 한다. 시트를 닫으면 되돌린다 */
  app.listen = () => { sound.engage(true); shell.stir(); };

  $('backBtn').addEventListener('click', () => { if (app.view === 'session' || app.view === 'done') app.goBack(); else app.goHome(); });
  function guide() {
    const { protocol, nsdrEnabled } = session.getState();
    $('guideBtn').hidden = !protocol.guided || own.active;
    $('choiceBtn').hidden = own.active || app.view === 'room' || shell.S.only; // 방 하나만 놓은 날에는 고를 것이 없다
    $('guideBtn').setAttribute('aria-checked', String(nsdrEnabled));
  }
  // 첫 화면은 때와 길이를 묻지 않고 바로 시작한다. 바꾸고 싶은 손님은 여기서 고르는 칸을 연다
  $('choiceBtn').addEventListener('click', () => { app.menus.hide(); shell.S.front = false; root.dataset.choose = 'true'; window.dispatchEvent(new Event('resize')); if (!shell.back()) shell.pick(); stand('room', () => $('scenes').querySelector('[aria-checked="true"]')); });
  $('guideBtn').addEventListener('click', () => {
    const on = !session.getState().nsdrEnabled;
    session.setNsdrEnabled(on);
    app.remember({ guide: on });
    guide();
  });

  // ---------------------------------------------------------------- 세션에서 일이 나면 방과 시트와 잠금 화면에 비춘다
  let ended = false; // 한 번의 쉼을 한 번만 센다
  session.subscribe((state) => {
    if (state.lastResult && !ended) me?.did({ act: state.lastResult.completed ? 'done' : 'quit' });
    ended = !!state.lastResult;
    shell.render(state);
    app.sheets.sync(state);
    if (app.view !== 'home') app.device.sync(state);
  });
  session.setNsdrEnabled(prefs.guide);
  const muted = prefs.muted || me?.quiet() === true;
  if (muted) sound.mute(true);
  shell.muted(muted);

  // ---------------------------------------------------------------- 소리
  // 소리 장치를 처음 만들고 셰이더를 짓는 동안에는 화면이 잠깐 멈칫한다. 첫 화면이 다 뜬 뒤 한가할 때 하나씩 미리 해 두고, 누르는 순간에는 켜기만 한다
  let priming = 0;
  let chores = null;
  function prime(ms) {
    clearTimeout(priming);
    chores ||= [() => app.cover.stock(), () => sound.prime(), ...shell.chores(), ...own.chores()];
    const next = async () => {
      if (app.view !== 'home' || !chores.length) return;
      await chores.shift()();
      prime(60);
    };
    priming = setTimeout(() => (window.requestIdleCallback || setTimeout)(next), ms);
  }
  // 전화나 다른 앱이 세운 소리는 손님이 손을 떼면 다시 켠다. 휴대폰은 누르는 순간이 아니라 떼는 순간에 소리를 허락한다
  const revive = () => { if (!document.hidden && app.view !== 'home') shell.stir(); };
  for (const name of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(name, revive, { capture: true, passive: true });
  window.addEventListener('pageshow', revive);

  // ---------------------------------------------------------------- 두 번 톡톡
  // 첫 손길에 화면이 바뀌면, 버릇처럼 곧바로 뒤따른 둘째 손길은 같은 자리에 새로 놓인 것을 누른다. 그 손길은 흘려보낸다
  const place = () => [app.view, app.front.now, shell.S.step, app.sheets.open, app.menus.open].join();
  let was = '';
  let first = null; // 화면을 바꾼 손길
  let twice = false;
  const drop = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
  window.addEventListener('pointerdown', (e) => {
    twice = Boolean(first) && e.timeStamp - first.timeStamp < 450 && Math.hypot(e.clientX - first.clientX, e.clientY - first.clientY) < 40;
    if (twice) drop(e); else first = null; // 그사이 다른 손길이 있었으면 버릇으로 뒤따른 둘째가 아니다
  }, { capture: true });
  window.addEventListener('click', (e) => { if (twice && e.detail) drop(e); else was = place(); }, { capture: true });
  window.addEventListener('click', (e) => { if (e.detail && place() !== was) first = e; });

  // ---------------------------------------------------------------- 빠르게 쓸고 난 뒤의 단추
  // 크롬은 손끝으로 빠르게 쓸고 나면 화면이 아직 미끄러지는 줄 알고, 그사이(길게는 1초) 누른 단추를 삼킨다. 쓰는 움직임을 막으면 미끄러지지 않는다.
  // 시트에서는 한 손가락만 막고, 글은 한 화면에 다 들어갈 때만 막는다. 두 손가락으로 키워 보거나 밀 글이 있는데 막으면 커지지도 밀리지도 않는다. 아이폰은 손길을 막으면 왼쪽 끝을 밀어 뒤로 갈 수 없으니 그대로 둔다
  if (!CSS.supports('-webkit-touch-callout', 'none')) {
    const hold = (e) => { if (e.cancelable) e.preventDefault(); };
    const one = (e) => e.touches.length < 2 && !(window.visualViewport?.scale > 1.01);
    $('stage').addEventListener('touchmove', hold, { passive: false });
    for (const at of root.querySelectorAll('.sheet-head')) at.addEventListener('touchmove', (e) => { if (one(e)) hold(e); }, { passive: false });
    for (const at of root.querySelectorAll('.sheet-body')) at.addEventListener('touchmove', (e) => { if (one(e) && at.scrollHeight - at.clientHeight < 2 && !e.target.closest('input')) hold(e); }, { passive: false });
  }

  // 화면이 꺼지거나 다른 앱에 가 있어도 시작한 숨은 소리로 이어진다. 그림이 멈춰 숨을 세는 이가 없으니 1초에 한 번 맞추고, 시간이 다 되면 그때 끝낸다
  let unseen = 0;
  document.addEventListener('visibilitychange', () => {
    clearInterval(unseen);
    unseen = document.hidden ? setInterval(shell.unseen, 1000) : 0;
    shell.seen(!document.hidden);
    own.seen(!document.hidden);
    if (document.hidden) shell.unseen();
    app.turn();
  });
  window.addEventListener('storage', app.turn);

  // ---------------------------------------------------------------- 키보드
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape' && (app.menus.open || app.sheets.open)) { if (app.menus.open) app.menus.hide({ restoreFocus: true }); else app.sheets.close(); return; }
    if (app.menus.open || app.sheets.open) return;
    if (e.key === 'f' || e.key === 'F') { e.preventDefault(); app.device.toggleFull(); return; }
    if (app.view === 'home' && app.front.key(e)) return;
    (own.active ? own : shell).key(e);
  });

  // ---------------------------------------------------------------- 처음 화면
  app.paint(BLACK);
  const direct = way ? app.enter(way, { scene, bare: true, start: wanted === 'session' }).then((ok) => { if (ok && wanted === 'done' && !own.active) shell.sample(); return ok; }) : alone ? lay() : app.front.open().then((ok) => { app.paint(); prime(2600); return ok; });
  if (query.get('drawer')) Promise.resolve(direct).then((ok) => { if (ok !== false) app.sheets.show(query.get('drawer')); }); // 여는 사이에 나간 방의 시트는 열지 않는다
  app.back = createBack(app);

  window.__synkCalmDebug = {
    app, session, sound, storage, shell, own,
    getView: () => app.view, getStep: () => shell.S.step, getOpenDrawer: () => app.sheets.open, isMenuOpen: () => Boolean(app.menus.open),
    getState: () => session.getState(), getTelemetry: () => sound.getTelemetry(), getPresets: () => session.getPresets(),
    getFrameCount: () => shell.frames,
  };
  return { destroy() { clearInterval(unseen); clearTimeout(priming); app.device.letSleep(); own.clear(); shell.destroy(); session.destroy(); sound.destroy(); } };
}
