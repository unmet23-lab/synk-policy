// iOS 15.0~15.3의 사파리에는 아래 기능이 없어 화면을 읽다가 멈춘다. 모듈이 읽히기 전에 없는 것만 채우고, 있는 것은 그대로 둔다(두 번 읽혀도 같다).
// 같은 글이 두 곳에 있다: WORLD 홈은 world-bootstrap.js 맨 앞, 따로 여는 문(서울행, 학교, 앞마당)은 seoul-arrival/old-safari.js. qa/old-safari.test.mjs가 둘을 대조한다.
(function () {
  function give(owner, name, value) {
    if (owner && typeof owner[name] === 'undefined') Object.defineProperty(owner, name, { value: value, writable: true, configurable: true });
  }
  function at(n) { var i = Math.trunc(n) || 0; return this[i < 0 ? this.length + i : i]; }
  give(Object, 'hasOwn', function hasOwn(object, key) { return Object.prototype.hasOwnProperty.call(object, key); });
  give(Array.prototype, 'at', at);
  give(String.prototype, 'at', at);
  give(Object.getPrototypeOf(Int8Array.prototype), 'at', at);
  give(Array.prototype, 'findLastIndex', function findLastIndex(test, self) {
    for (var i = this.length - 1; i >= 0; i--) if (test.call(self, this[i], i, this)) return i;
    return -1;
  });
  give(Array.prototype, 'findLast', function findLast(test, self) {
    for (var i = this.length - 1; i >= 0; i--) { var value = this[i]; if (test.call(self, value, i, this)) return value; }
    return undefined;
  });

  function cloneError() { return typeof DOMException === 'function' ? new DOMException('The object can not be cloned.', 'DataCloneError') : new TypeError('The object can not be cloned.'); }
  function clone(value, seen) {
    if (typeof value === 'symbol' || typeof value === 'function') throw cloneError();
    if (value === null || typeof value !== 'object') return value;
    if (seen.has(value)) return seen.get(value);
    var kind = Object.prototype.toString.call(value).slice(8, -1), copy;
    if (kind === 'Date') copy = new Date(value.getTime());
    else if (kind === 'RegExp') copy = new RegExp(value.source, value.flags);
    else if (kind === 'Boolean' || kind === 'Number' || kind === 'String') copy = Object(value.valueOf());
    else if (kind === 'ArrayBuffer') copy = value.slice(0);
    else if (ArrayBuffer.isView(value)) copy = new value.constructor(clone(value.buffer, seen), value.byteOffset, kind === 'DataView' ? value.byteLength : value.length);
    else if (kind === 'Map') copy = new Map();
    else if (kind === 'Set') copy = new Set();
    else if (Array.isArray(value)) copy = new Array(value.length);
    else if (kind === 'Object') copy = {};
    else throw cloneError();
    seen.set(value, copy);
    if (kind === 'Map') value.forEach(function (item, key) { copy.set(clone(key, seen), clone(item, seen)); });
    else if (kind === 'Set') value.forEach(function (item) { copy.add(clone(item, seen)); });
    else if (kind === 'Array' || kind === 'Object') Object.keys(value).forEach(function (key) {
      Object.defineProperty(copy, key, { value: clone(value[key], seen), writable: true, enumerable: true, configurable: true });
    });
    return copy;
  }
  give(globalThis, 'structuredClone', function structuredClone(value) { return clone(value, new Map()); });

  if (typeof Crypto === 'function') give(Crypto.prototype, 'randomUUID', function randomUUID() {
    var b = this.getRandomValues(new Uint8Array(16)), text = '';
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    for (var i = 0; i < 16; i++) text += (i === 4 || i === 6 || i === 8 || i === 10 ? '-' : '') + b[i].toString(16).padStart(2, '0');
    return text;
  });

  // 둥근 네모(사파리 16.0부터). 넘치는 모서리는 표준처럼 네 곳을 함께 줄인다.
  function roundRect(x, y, w, h, radii) {
    var r = (radii && typeof radii === 'object' && typeof radii[Symbol.iterator] === 'function' ? Array.from(radii) : [radii === undefined ? 0 : radii])
      .map(function (v) { return v && typeof v === 'object' ? { x: +v.x || 0, y: +v.y || 0 } : { x: +v, y: +v }; });
    if (r.length < 1 || r.length > 4) throw new RangeError('roundRect needs one to four radii.');
    if (![x, y, w, h].every(Number.isFinite) || !r.every(function (v) { return Number.isFinite(v.x) && Number.isFinite(v.y); })) return;
    if (r.some(function (v) { return v.x < 0 || v.y < 0; })) throw new RangeError('roundRect radii must not be negative.');
    var a = r[0], b = r[1] || a, c = r[2] || a, d = r[3] || b, path = this, sx = w < 0 ? -1 : 1, sy = h < 0 ? -1 : 1;
    var k = Math.min.apply(null, [[w, a.x + b.x], [h, b.y + c.y], [w, c.x + d.x], [h, d.y + a.y]].map(function (v) { return v[1] > 0 ? Math.min(1, Math.abs(v[0]) / v[1]) : 1; }));
    // (px, py) 모서리를 돌아 (qx, qy) 쪽으로 간다. 가로세로 반지름이 다르면 타원 곡선으로 잇는다.
    function corner(px, py, qx, qy, v) {
      if (v.x === v.y) { path.arcTo(px, py, qx, qy, v.x * k); return; }
      var flat = py === qy, rx = v.x * k * sx * (px === x ? 1 : -1), ry = v.y * k * sy * (py === y ? 1 : -1), t = .4477;
      var from = flat ? [px, py + ry] : [px + rx, py], to = flat ? [px + rx, py] : [px, py + ry];
      path.lineTo(from[0], from[1]);
      path.bezierCurveTo(px + (from[0] - px) * t, py + (from[1] - py) * t, px + (to[0] - px) * t, py + (to[1] - py) * t, to[0], to[1]);
    }
    path.moveTo(x + a.x * k * sx, y);
    corner(x + w, y, x + w, y + h, b);
    corner(x + w, y + h, x, y + h, c);
    corner(x, y + h, x, y, d);
    corner(x, y, x + w, y, a);
    path.closePath();
    path.moveTo(x, y);
  }
  ['CanvasRenderingContext2D', 'OffscreenCanvasRenderingContext2D', 'Path2D'].forEach(function (name) {
    if (typeof globalThis[name] === 'function') give(globalThis[name].prototype, 'roundRect', roundRect);
  });
})();

// <dialog>(사파리 15.4부터). 그 전 사파리는 모르는 태그로 읽으므로 여닫기, 겹친 차례, Esc, 창 밖 누르기, 초점을 여기서 대신한다.
// 대신 연 창에는 data-synk-modal이 붙고, 자리와 뒤 막은 home.css가 그것을 보고 그린다.
(function () {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') return;
  var probe = document.createElement('dialog');
  if (!probe || (typeof probe.showModal === 'function' && typeof probe.close === 'function')) return;
  var proto = Object.getPrototypeOf(probe);
  if (!proto || proto === Object.prototype) return;
  var FOCUS = 'button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[href],[tabindex]:not([tabindex="-1"])';
  var modals = [], results = new WeakMap(), before = new WeakMap(), lastButton = null;
  function isDialog(node) { return Boolean(node && node.nodeType === 1 && node.tagName === 'DIALOG'); }
  function drop(dialog) { var i = modals.lastIndexOf(dialog); if (i >= 0) modals.splice(i, 1); dialog.removeAttribute('data-synk-modal'); }
  function top() {
    while (modals.length) { var last = modals[modals.length - 1]; if (last.isConnected !== false && last.hasAttribute('open')) return last; modals.pop(); }
    return null;
  }
  function focus(node) { if (node && typeof node.focus === 'function') try { node.focus({ preventScroll: true }); } catch (error) { /* 초점을 못 받아도 창은 쓴다 */ } }
  function focusIn(dialog) { focus(dialog.querySelector('[autofocus]:not([disabled])') || dialog.querySelector(FOCUS)); }
  function define(name, rule) { rule.configurable = true; Object.defineProperty(proto, name, rule); }
  if (!('open' in probe)) define('open', {
    get: function () { return isDialog(this) && this.hasAttribute('open'); },
    set: function (on) { if (!isDialog(this)) return; if (on) this.setAttribute('open', ''); else { this.removeAttribute('open'); drop(this); } }
  });
  if (!('returnValue' in probe)) define('returnValue', {
    get: function () { return results.get(this) || ''; },
    set: function (value) { results.set(this, String(value)); }
  });
  if (typeof proto.show !== 'function') define('show', { writable: true, value: function show() { if (isDialog(this)) this.setAttribute('open', ''); } });
  if (typeof proto.showModal !== 'function') define('showModal', { writable: true, value: function showModal() {
    if (!isDialog(this) || this.hasAttribute('data-synk-modal')) return;
    if (this.hasAttribute('open') || this.isConnected === false) {
      var text = 'The dialog can not be shown as a modal.';
      throw typeof DOMException === 'function' ? new DOMException(text, 'InvalidStateError') : new Error(text);
    }
    var under = top();
    before.set(this, document.activeElement);
    this.setAttribute('data-synk-modal', String(Math.min(4, (under ? Number(under.getAttribute('data-synk-modal')) || 0 : 0) + 1)));
    this.setAttribute('open', '');
    modals.push(this);
    focusIn(this);
  } });
  // close 이벤트는 브라우저처럼 지금 하던 일이 끝난 뒤에 온다.
  if (typeof proto.close !== 'function') define('close', { writable: true, value: function close(result) {
    if (!isDialog(this) || !this.hasAttribute('open')) return;
    var dialog = this, back = before.get(dialog);
    if (result !== undefined) dialog.returnValue = result;
    dialog.removeAttribute('open'); drop(dialog); before.delete(dialog);
    if (back && back.isConnected) focus(back);
    setTimeout(function () { dialog.dispatchEvent(new Event('close')); }, 0);
  } });
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  function inside(dialog, event) { return typeof event.composedPath === 'function' ? event.composedPath().indexOf(dialog) >= 0 : dialog.contains(event.target); }
  // 맨 위 창 밖을 누르면 뒤 화면은 눌리지 않고, 창이 뒤 막을 눌린 것으로 받는다.
  function outside(event) {
    var dialog = event.isTrusted === false ? null : top(), node = event.target;
    if (!dialog || inside(dialog, event) || (node && node.tagName === 'A' && node.hasAttribute('download'))) return;
    event.preventDefault(); event.stopImmediatePropagation();
    var Kind = /^pointer/.test(event.type) && typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
    if (event.type !== 'dblclick') dialog.dispatchEvent(new Kind(event.type, { bubbles: true, cancelable: true, clientX: event.clientX || 0, clientY: event.clientY || 0 }));
  }
  ['pointerdown', 'mousedown', 'mouseup', 'click', 'dblclick'].forEach(function (name) { window.addEventListener(name, outside, true); });
  window.addEventListener('focusin', function (event) { var dialog = top(); if (dialog && !inside(dialog, event)) focusIn(dialog); }, true);
  window.addEventListener('keydown', function (event) {
    var dialog = event.key === 'Escape' ? top() : null;
    if (!dialog) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (dialog.dispatchEvent(new Event('cancel', { cancelable: true })) && dialog.hasAttribute('open')) dialog.close();
  }, true);
  window.addEventListener('click', function (event) { lastButton = event.target && event.target.closest ? event.target.closest('button,input[type=submit],input[type=image]') : null; }, true);
  // 화면이 submit을 막았으면 브라우저처럼 창을 닫지 않는다(끝까지 올라온 뒤에 본다).
  window.addEventListener('submit', function (event) {
    if (event.defaultPrevented) return;
    var form = event.target, dialog = String(form.getAttribute('method') || '').toLowerCase() === 'dialog' ? form.closest('dialog[open]') : null;
    if (!dialog) return;
    event.preventDefault();
    var button = event.submitter || (lastButton && lastButton.form === form ? lastButton : null);
    dialog.close(button ? button.value || '' : undefined);
  });
})();
