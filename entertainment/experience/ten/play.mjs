// 들려주기. 소리는 모두 <audio>로 튼다. 아이폰의 무음 스위치는 <audio>만 막지 않는다.
// 아이폰은 손가락이 닿은 순간에 한 번 튼 <audio>만 나중에 저절로 틀게 해 주므로, 첫 두드림에 모두 한 번씩 깨워 두고 끝까지 돌려쓴다.
const QUIET = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQgAAAAAAAAAAAAAAA==';
const soon = (ms) => new Promise((r) => { setTimeout(r, ms); });

export class Player {
  constructor() {
    this.el = {}; this.on = false; this.stopped = false; this.away = false; this.pulled = null; this.need = null;
    for (const k of ['tap', 'fx', 'main']) { const a = new Audio(); a.preload = 'auto'; a.setAttribute('playsinline', ''); this.el[k] = a; }
    // 우리가 멈추지 않았는데 멈췄다면 이어폰이 빠졌거나 전화가 온 것이다.
    this.el.main.addEventListener('pause', () => { const a = this.el.main; if (this.on && !this.held && a.paused && !a.ended) this.pulled?.(); });
  }
  // 소리가 멎는 까닭은 둘이다. 멈춤(hold), 그리고 문에 대고 누를 때만 들리는 자리에서 손을 뗀 것(lean). 둘 다 풀려야 다시 난다.
  get held() { return this.stopped || this.away; }
  // 손가락이 닿은 순간에 부른다. except 는 바로 이어서 진짜 소리를 틀 것.
  wake(except) {
    if (this.awake) return; this.awake = true;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 옛 사파리에는 없다 */ }
    for (const [k, a] of Object.entries(this.el)) if (k !== except) { a.src = QUIET; a.play().then(() => { if (a.src === QUIET) a.pause(); }).catch(() => {}); }
  }
  // 곧 틀 짧은 소리를 미리 걸어 둔다. 그 순간에 걸면 받아 오는 만큼 늦게 난다.
  aim(k, src) { const a = this.el[k]; if (a.dataset.src === src) return; a.src = src; a.dataset.src = src; a.load(); }
  // 짧은 소리. 겹치면 처음부터 다시. 멈춘 동안에는 새로 틀지 않는다. 아이폰에서는 <audio>의 크기를 바꿀 수 없어, 여기서 트는 소리는 파일이 제 크기로 구워져 있다(bake/foley.py의 AS_IS).
  hit(k, src) { if (this.stopped) return Promise.resolve(); const a = this.el[k]; if (a.dataset.src !== src) { a.src = src; a.dataset.src = src; } else a.currentTime = 0; return a.play().catch(() => {}); }
  // 마이크를 켜기 바로 앞에 부른다. 두드린 소리가 잦아들면(0.28초면 서른 몇 dB 작아진다) 남은 짧은 소리를 그친다. 휴대폰은 마이크를 켜는 순간 이어폰 소리를 통화 음질로 떨어뜨린다.
  async over() { const { tap, fx } = this.el; for (let i = 0; i < 15 && !tap.paused && tap.currentTime < 0.28; i += 1) await soon(20); tap.pause(); fx.pause(); }
  async sound(src) { const a = this.el.fx, end = new Promise((r) => { a.onended = r; a.onerror = r; }); await this.hit('fx', src); await Promise.race([end, soon(6000)]); }
  // 장면을 걸어 둔다. 이어지는 go()가 곧바로 튼다.
  async load(src) { this.stop(); const a = this.el.main; a.src = src; await Promise.race([new Promise((r) => { a.oncanplaythrough = r; a.onerror = r; a.load(); }), soon(600)]); }
  // 걸어 둔 장면을 처음부터 끝까지. marks 는 { 이름: 초 }, 그 자리를 지날 때 at(이름)을 부른다. 끝나면 true, 도중에 stop()하면 false, 끝내 틀지 못하면 던진다.
  async go(marks = {}, at = () => {}) {
    const a = this.el.main, left = Object.entries(marks).sort((x, y) => x[1] - y[1]);
    const end = new Promise((yes, no) => { this.close = yes; this.fail = no; }); this.on = true; this.tries = 0;
    a.onended = () => this.finish(true); a.onerror = () => this.broken(this.tries);
    let spot = -1, since = 0;
    this.look = setInterval(() => {
      while (left.length && a.currentTime >= left[0][1]) at(left.shift()[0]);
      // 트는 중인데 4초 동안 한 자리에 있으면 멎은 것이다. 깜깜한 장 안에 소리도 안내도 없이 남지 않게, 멈춤으로 넘긴다.
      const now = performance.now(); if (this.held || a.paused || a.currentTime !== spot) { spot = a.currentTime; since = now; } else if (now - since > 4000) { since = now; this.pulled?.(); }
    }, 40);
    if (!this.held) this.start(a);
    const done = await end; if (done) for (const [k] of left) at(k);
    return done;
  }
  // 저절로 틀지 못하게 막히면, 한 번 두드려 달라고 부탁하고 그 손길로 튼다. 그래도 막히면 다시 부탁한다.
  async start(a) {
    const n = this.tries;
    try { await a.play(); } catch (e) {
      if (e.name === 'NotAllowedError' && this.need) await this.need(async () => { if (this.on && !this.held) await this.start(a); });
      else if (e.name !== 'AbortError') this.broken(n); // AbortError는 트는 사이에 우리가 멈춘 것이다
    }
  }
  // n번째로 튼 것이 틀어지지 않았다. 한 번은 그 자리에 다시 걸어 보고, 그래도 안 되면 기다리는 쪽에 알린다.
  broken(n) {
    if (!this.on || n !== this.tries) return; const a = this.el.main;
    if (n) { this.finish(false, new Error('소리를 틀지 못했다')); return; }
    this.tries = 1; const t = a.currentTime || 0; a.load(); if (t) a.currentTime = t; if (!this.held) this.start(a);
  }
  finish(done, wrong) { if (!this.on) return; clearInterval(this.look); this.on = false; if (wrong) this.fail(wrong); else this.close(done); }
  stop() { if (this.on) { this.finish(false); this.el.main.pause(); } }
  get time() { return this.el.main.currentTime; }
  hold() { this.stopped = true; this.el.tap.pause(); for (const k of ['fx', 'main']) { const a = this.el[k]; if (!a.paused) { a.dataset.held = '1'; a.pause(); } } }
  async free() { this.stopped = false; const { fx, main } = this.el; if (fx.dataset.held) { delete fx.dataset.held; fx.play().catch(() => {}); } delete main.dataset.held; if (this.on && !this.held && main.paused) await this.start(main); }
  // 문에 대고 누르면 on, 떼면 거짓.
  async lean(on) { this.away = !on; const a = this.el.main; if (!on) a.pause(); else if (this.on && !this.held && a.paused) await this.start(a); }
}
