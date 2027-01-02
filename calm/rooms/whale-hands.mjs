// 카메라를 고른 사람만 미리보기를 연다. 팔이 보이는 동안의 숫자만
// 이 방에 쓴다. 화면을 놓거나 수면에 닿으면 카메라 사용을 끝낸다.
const copy = {
  ask: '두 팔로 만나기',
  heading: '두 팔을 벌리면 고래가 다가와요',
  privacy: '두 팔과 허리까지 보이게 서 주세요. 영상은 이 기기에서만 처리하고 저장하지 않아요. 마이크는 쓰지 않아요.',
  allow: '카메라 켜기',
  turnOff: '카메라 끄기',
  cancel: '닫기',
  back: '손끝으로 계속',
  touch: '손끝으로 하기',
  waiting: '카메라를 여는 중이에요',
  again: '다시 연결하기',
  // 화면 밖으로 나갔을 때 어느 쪽으로 움직일지 한 가지만 말한다
  none: '화면 앞에 서 주세요',
  near: '뒤로 두 걸음 물러서 주세요',
  far: '앞으로 한 걸음 다가와 주세요',
  side: '가운데로 와 주세요',
  begins: '두 팔과 허리까지 보이면 시작해요.',
  goesOn: '두 팔과 허리까지 보이면 이어져요.',
};
export function mountHands(place, tools, kit, trip, start) {
  const control = document.createElement('button');
  control.type = 'button';
  control.className = 'sea-arms';
  control.innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round">
    <circle cx="12" cy="4" r="2.2"/><path d="M2 6l10 4 10-4M12 10v4m-5 7 5-7 5 7"/></svg><span></span>`;
  const text = control.lastElementChild;
  text.textContent = copy.ask;
  const dialog = document.createElement('dialog');
  if (typeof dialog.showModal !== 'function') {
    if (!kit.showPanel) return null;
    dialog.hidden = true;
  }
  dialog.className = 'sea-panel';
  dialog.setAttribute('aria-labelledby', 'sea-heading');
  dialog.innerHTML = `<h2 id="sea-heading" aria-live="polite">${copy.heading}</h2>
    <p role="status" aria-live="polite"></p><div class="sea-preview" hidden></div>
    <div><button type="button" class="sea-on"></button><button type="button" class="sea-touch"></button></div>
    <button type="button" class="sea-cancel" aria-label="${copy.cancel}">×</button>`;
  const title = dialog.querySelector('h2'), line = dialog.querySelector('p'), preview = dialog.querySelector('.sea-preview');
  const ok = dialog.querySelector('.sea-on'), manual = dialog.querySelector('.sea-touch');
  place.append(control, dialog);
  let sensor = null, seen = 0, confirming = false, closed = false;
  let why = '', said = '', since = 0;
  // 손님은 몇 걸음 떨어져 있다. 움직일 방향은 제목 자리에 크게 쓴다.
  // 카메라가 켜진 동안은 제목 자리의 높이가 같아 아래 단추가 움직이지 않는다.
  const show = (message, way = '') => {
    if (title.textContent !== (way || copy.heading)) title.textContent = way || copy.heading;
    dialog.className = preview.hidden ? 'sea-panel' : 'sea-panel sea-way';
    if (line.textContent !== message) line.textContent = message;
    if (kit.showPanel) kit.showPanel(dialog);
    else if (!dialog.open && typeof dialog.showModal === 'function') dialog.showModal();
    manual.textContent = trip.live ? copy.back : copy.touch;
  };
  // 걷는 동안에는 까닭이 스치듯 바뀐다. 잠깐 머문 것만 말해 글이 깜빡이지 않게 한다.
  const guide = (reason, now) => {
    const next = ['near', 'far', 'side'].includes(reason) ? reason : 'none';
    if (next !== why) { why = next; since = now; }
    if (dialog.open && said && now - since < 260) return;
    said = why;
    show(trip.live ? copy.goesOn : copy.begins, copy[why]);
  };
  const stop = () => {
    const old = sensor;
    sensor = null;
    old?.stop();
    trip.arms = null;
    seen = 0;
    confirming = false;
    why = said = '';
    text.textContent = copy.ask;
    preview.hidden = true;
    ok.hidden = false;
    ok.textContent = copy.allow;
    if (dialog.open) dialog.close();
    if (trip.live) control.hidden = true;
  };
  function receive(data) {
    if (closed || !sensor) return;
    const now = performance.now();
    if (data.state === 'ready') {
      seen = now;
      confirming = false;
      if (dialog.open) {
        dialog.close();
        why = said = '';
        if (!trip.live) start();
        text.textContent = copy.turnOff;
      }
      trip.arms = { open: data.open, lean: data.figure[0], frameTime: now,
        resumed: !trip.arms, lowered: data.lowered, confirmedSeconds: data.confirmedSeconds };
      if (trip.live && !tools.blocked && !document.hidden) trip.g.observe?.(trip.arms);
      return;
    }
    if (data.state === 'blocked') {
      stop();
      ok.textContent = copy.again;
      show(kit.feedback.blocked);
      return;
    }
    // Stop counting the old pose immediately. Only the mirror waits out
    // a momentary loss. The detector already confirms the return.
    trip.arms = null;
    // A first complete body is visible again. Give it one confirmation
    // without flashing the mirror. A stream of unstable poses must still
    // lead to guidance, so only extend the grace period once.
    if (data.state === 'center' && !confirming) {
      confirming = true;
      seen = now;
    }
    if (trip.live && !dialog.open && now - seen < 360) return;
    // 돌아온 몸은 두 장이면 확인된다. 그 사이에 글을 바꾸지 않고, 머문 시간도 새로 잰다.
    if (data.state === 'center' && dialog.open) { why = ''; return; }
    if (data.state === 'lost') guide(data.why, now);
    else show(kit.feedback[data.state]);
  }
  control.onclick = () => {
    if (sensor) { stop(); return; }
    tools.claim();
    ok.textContent = copy.allow;
    show(copy.privacy);
  };
  ok.onclick = () => {
    if (closed || sensor || document.hidden) return;
    tools.claim();
    ok.hidden = true;
    preview.hidden = false;
    show(copy.waiting);
    sensor = kit.device(receive);
    sensor.video.classList.add('sea-feed');
    sensor.start(preview, false, false, true);
  };
  manual.onclick = () => { stop(); start(); };
  dialog.querySelector('.sea-cancel').onclick = stop;
  dialog.onkeydown = (e) => e.stopPropagation();
  dialog.oncancel = (e) => { e.preventDefault(); stop(); };
  return {
    get busy() { return dialog.open || !!sensor && !trip.arms; },
    get showing() { return dialog.open; },
    update() {
      if (sensor && (trip.g.stage === 'sky' || document.hidden || tools.blocked)) stop();
      if (sensor && !dialog.open && performance.now() - seen > 650) receive({ state: 'lost' });
      control.hidden = trip.live && !sensor;
    },
    stop,
    close() { closed = true; stop(); control.remove(); dialog.remove(); },
  };
}
