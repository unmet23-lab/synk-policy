// Run before the module shell without requiring inline-script CSP permission.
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

// 쿠키와 사이트 데이터를 모두 막아 둔 브라우저에서는 localStorage를 부르기만 해도 오류가 나서, 이 칸을 바로 읽는 여러 파일 가운데 하나만 만나도
// 「불러오고 있어요」에서 멈췄다. 그런 브라우저에서만 이 창이 열려 있는 동안 쓸 칸을 대신 둔다. 창을 닫으면 사라지고, 저장이 되는 브라우저는 건드리지 않는다.
window.__synkMemoryOnly = false;
['localStorage', 'sessionStorage'].forEach(function (name) {
  try { globalThis[name].getItem('synk'); return; } catch (error) { /* 아래에서 대신한다 */ }
  var kept = new Map(), store = Object.create({
    getItem: function (key) { return kept.has(String(key)) ? kept.get(String(key)) : null; },
    setItem: function (key, value) { kept.set(String(key), String(value)); },
    removeItem: function (key) { kept.delete(String(key)); },
    clear: function () { kept.clear(); },
    key: function (at) { return Array.from(kept.keys())[at] ?? null; },
    get length() { return kept.size; }
  });
  try { Object.defineProperty(globalThis, name, { configurable: true, value: store }); window.__synkMemoryOnly = true; } catch (error) { /* 바꾸지 못하면 전처럼 둔다 */ }
});
window.__SYNK_WORLD_CONNECTED__ = true;
window.__SYNK_WORLD_CONFIG__ = JSON.parse(document.getElementById('synk-world-config').textContent);
window.__synkOpeningSafetyTimer = setTimeout(function () {
  document.getElementById('synk-opening-cover')?.remove();
}, 5000);

// 첫 화면을 여는 동안 파일 하나를 못 받으면 브라우저는 모듈 전체를 버리고 다시 받지 않는다. 그때도 도는 자리는 모듈 밖의 이 파일뿐이라 여기서 지킨다.
// 처음 한 번은 스스로 다시 열고, 또 놓치면 「불러오고 있어요」 자리에 안내와 단추를 보인다. 실패 신호가 왔을 때만 움직이고 시간은 재지 않는다(느린 연결은 실패가 아니다).
// PC 앱 창의 보안 정책이 문서 안에 적은 스크립트를 막아서 home.html에 바로 적지 않고, 늘 받는 이 파일에 둔다(요청 수도 그대로다).
// 이 파일을 놓친 판은 app-shell.mjs가 설정을 문서에서 직접 읽어 잇는다.
(function () {
  var KEY = 'synk.world.reopened.v1';
  // 글은 brand-opening/world-strings.mjs의 home.entryError · account.reconnect와 같다(qa/world-reopen.test.mjs가 대조한다).
  var TEXT = {
    ko: ['SYNK LEVEL을 열지 못했어요. 「다시 불러오기」를 눌러 주세요.', '다시 불러오기'],
    en: ['Couldn’t open SYNK LEVEL. Tap “Load again” to try once more.', 'Load again'],
    mn: ['SYNK LEVEL-ийг нээж чадсангүй. «Дахин ачаалах» дээр дарна уу.', 'Дахин ачаалах']
  };
  var failed = false, timer = 0;
  // 주소 → 이 기기에서 고른 언어 → 기기 언어 → 한국어(world-lang.mjs와 같은 규칙).
  function language() {
    var picked = null;
    try { picked = new URLSearchParams(location.search).get('lang'); } catch (error) { /* 다음 자리를 본다 */ }
    if (picked === 'ko' || picked === 'en' || picked === 'mn') return picked;
    try { picked = localStorage.getItem('synk.world.lang'); } catch (error) { /* 다음 자리를 본다 */ }
    if (picked === 'ko' || picked === 'en' || picked === 'mn') return picked;
    var tags = navigator.languages || [navigator.language];
    for (var i = 0; i < tags.length; i++) {
      var parts = String(tags[i] || '').toLowerCase().split(/[-_]/);
      if (parts[0] === 'ko' || parts[0] === 'en') return parts[0];
      if ((parts[0] === 'mn' || parts[0] === 'khk') && parts.indexOf('mong') < 0 && parts.indexOf('cn') < 0) return 'mn';
    }
    return 'ko';
  }
  function notice() {
    var box = document.querySelector('.home-entry-status');
    if (!box || box.querySelector('button')) return;
    var lang = language(), line = box.querySelector('p'), button = document.createElement('button');
    box.classList.add('is-missed');
    line.lang = lang; line.textContent = TEXT[lang][0];
    button.type = 'button'; button.lang = lang; button.textContent = TEXT[lang][1];
    button.addEventListener('click', function () { location.reload(); });
    box.append(button);
  }
  // 스스로 다시 연 적이 없을 때만 참. 표시를 남기지 못하면 고리에 빠질 수 있으니 스스로 열지 않는다.
  function firstMiss() {
    if (window.__synkMemoryOnly) return false; // 대신 둔 칸의 표시는 다시 열면 사라진다
    try {
      if (sessionStorage.getItem(KEY)) return false;
      sessionStorage.setItem(KEY, '1');
      return sessionStorage.getItem(KEY) === '1';
    } catch (error) { return false; }
  }
  function miss() {
    if (failed) return;
    failed = true;
    document.getElementById('synk-opening-cover')?.remove();
    // 인터넷이 끊긴 채 다시 열면 이 화면마저 브라우저 오류 쪽으로 바뀐다. 그때는 바로 단추를 보인다.
    if (navigator.onLine === false || !firstMiss()) { notice(); return; }
    timer = setTimeout(function () { location.reload(); }, 1200);
  }
  // 학생이 그 사이 다른 쪽으로 떠났으면 붙잡지 않고, 돌아온 문서에는 단추를 보인다.
  window.addEventListener('pagehide', function () { clearTimeout(timer); });
  window.addEventListener('pageshow', function (event) { if (event.persisted && failed) notice(); });
  // 껍데기 모듈이나 그 아래 파일을 놓치면 그 <script>에 error가 온다(올라오지 않는 신호라 잡는 단계에서 듣는다).
  document.addEventListener('error', function (event) {
    var node = event.target;
    if (node && node.tagName === 'SCRIPT' && node.type === 'module' && /\/app-shell\.mjs(?:\?|$)/.test(node.src)) miss();
  }, true);
  // 껍데기가 뒤이어 부르는 첫 화면 모듈(home.mjs)은 app-shell.mjs가 알린다. 표시는 첫 화면이 모두 선 뒤에만 지운다.
  window.__synkWorldOpen = {
    miss: miss,
    done: function () { try { sessionStorage.removeItem(KEY); } catch (error) { /* 다음에도 단추는 보인다 */ } }
  };
})();
