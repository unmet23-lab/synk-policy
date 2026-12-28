// 창을 부른 손가락 바로 밑에 닫기, 건너뛰기, 코스가 새로 나타나는 경우만 막는다.
// 다른 자리와 자판은 곧장 받는다. 놀이 중의 연타나 같은 단추를 거듭 누르는 동작은 건드리지 않는다.
export function protectPanel(doc, selector) {
  const win = doc.defaultView;
  let first, blocked = false;
  const reset = () => { first = null; };
  doc.addEventListener('keydown', reset, true);
  doc.addEventListener('visibilitychange', () => { blocked = false; reset(); });
  doc.addEventListener('pointercancel', () => { blocked = false; }, true);
  const guard = event => {
    const click = event.type === 'click';
    if (!event.isTrusted) return;
    if (event.type === 'pointerdown') blocked = false;
    if ((click && !event.detail) || event.button !== 0 || event.defaultPrevented) return reset();
    const { target, clientX: x, clientY: y } = event;
    const now = win.performance.now();
    // 그리는 동안 대기열에 쌓인 실제 누름은 발생 시각으로 가린다.
    const at = event.timeStamp > 0 && event.timeStamp <= now ? event.timeStamp : now;
    // 손을 떼면서 시간이나 거리 기준을 넘어도 이미 막은 누름의 click까지 함께 막는다.
    if (blocked || (first && at >= first.at && at < first.until && !first.button.contains(target)
      && Math.hypot(first.x - x, first.y - y) < first.radius
      && !first.button.contains(doc.elementFromPoint(first.x, first.y)))) {
      blocked = !click;
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    if (!click) return;
    const button = target.closest?.(selector);
    if (!button) return reset();
    const mouse = event.pointerType === 'mouse' && !win.matchMedia('(pointer: coarse)').matches;
    const press = { button, x, y, at, radius: mouse ? 8 : 28, until: now + 1200 };
    first = press;
    // 무거운 화면은 첫 누름 뒤에도 한동안 그려지지 않는다. 그려진 다음부터 0.62초만 기다린다.
    win.requestAnimationFrame(() => win.requestAnimationFrame(() => {
      press.until = Math.min(press.until, win.performance.now() + 620);
    }));
  };
  // 누르는 순간 초점이 건너뛰기로 이동하면 Enter까지 잘못 전달된다.
  for (const type of ['pointerdown', 'mousedown', 'click']) doc.addEventListener(type, guard, true);
}

if (typeof document !== 'undefined') {
  const selector = document.querySelector('script[data-panel-entry]')?.dataset.panelEntry;
  if (selector) protectPanel(document, selector);
}
