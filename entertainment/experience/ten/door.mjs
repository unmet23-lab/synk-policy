// 장 문. 화면을 가득 채우는 물건 하나이고, 두드리고 누르고 당기는 일을 모두 여기서 받는다.
const FRAMES = 24;
// 미리 받는 그림은 풀어 두기까지 한다. 곧바로 그릴 첫 그림(now)은 받자마자 넘긴다.
const load = (src, now) => new Promise((r) => { const i = new Image(); i.onload = () => (now || !i.decode ? Promise.resolve() : i.decode().catch(() => {})).then(() => r(i)); i.onerror = () => r(null); i.src = src; });

export class Door {
  constructor(box) {
    this.box = box; this.cv = box.querySelector('canvas'); this.g = this.cv.getContext('2d'); this.kept = new Map(); this.now = null;
    addEventListener('resize', () => this.fit()); this.fit();
  }
  // 세로로 든 휴대폰과 태블릿은 p, 누인 화면과 PC 는 l. style.css 의 85/100 과 같은 값이다.
  get side() { return innerWidth / innerHeight < 0.85 ? 'p' : 'l'; }
  fit() {
    const k = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * k), h = Math.round(innerHeight * k);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; if (this.now) this.draw(this.now); }
    this.lay?.();
  }
  image(name, now) { const key = this.side + name; if (!this.kept.has(key)) this.kept.set(key, load(`assets/door/${key}.webp`, now)); return this.kept.get(key); }
  // 다음에 볼 그림을 미리 받아 둔다.
  ready(...names) { return Promise.all(names.map((n) => this.image(n))); }
  frames() { return this.ready(...Array.from({ length: FRAMES }, (_, i) => `in${String(i).padStart(2, '0')}`)); }
  // 문이 보이는 자리. 화면이 그림보다 넓거나 좁으면 문을 남기고 둘레를 자른다.
  // 짧은 휴대폰에서는 글이 문을 덮지 않게 문을 통째로 위에 세우고, 둘레는 어둠으로 잇는다.
  map(i) {
    const W = innerWidth, H = innerHeight, short = this.side === 'p' && W / H > 0.6, s = short ? (H * 0.93) / i.height : Math.max(W / i.width, H / i.height), w = i.width * s, h = i.height * s;
    if (short) return { x: (W - w) / 2, y: 0, w, h };
    const [fx, fy] = this.side === 'p' ? [0.5, 0.36] : [0.67, 0.4];
    return { x: (W - w) * fx, y: (H - h) * fy, w, h };
  }
  async draw(name) {
    this.now = name; const i = await this.image(name); if (!i || this.now !== name) return;
    const { x, y, w, h } = this.map(i), k = this.cv.width / innerWidth; const g = this.g;
    if (x > 0) { g.fillStyle = '#000'; g.fillRect(0, 0, this.cv.width, this.cv.height); }
    g.drawImage(i, x * k, y * k, w * k, h * k); this.at = { x, y, w, h };
    if (x > 0) for (const [a, b, c, d] of [[x, 0, x + w * 0.14, 0], [x + w, 0, x + w * 0.9, 0], [0, y + h, 0, y + h * 0.86]]) { const f = g.createLinearGradient(a * k, b * k, c * k, d * k); f.addColorStop(0, '#000'); f.addColorStop(1, 'transparent'); g.fillStyle = f; g.fillRect((x - 1) * k, 0, (w + 2) * k, (h + 1) * k); }
    this.lay?.();
  }
  // 두 문이 만나는 줄의 화면 위 자리.
  get mid() { const m = this.at; return m ? m.x + m.w * (this.side === 'p' ? 0.507 : 0.672) : innerWidth / 2; }
  // 그림 안의 자리(0~1)를 화면의 자리로.
  spot(px, py) { const m = this.at || { x: 0, y: 0, w: innerWidth, h: innerHeight }; return [m.x + m.w * px, m.y + m.h * py]; }
  light(v) { this.cv.style.opacity = v; }
  // 두드린 만큼 아주 조금 흔들린다.
  shake() { this.cv.animate?.([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(1.5px,.5px,0) scale(1.002)' }, { transform: 'translate3d(-1px,0,0)' }, { transform: 'none' }], { duration: 170, easing: 'ease-out' }); }
  // 안에서 문을 밀어 닫는다. 어느 쪽으로 밀어도 손가락을 따라 닫히고, 톡 두드리거나 글쇠를 누르면 스르르 끝까지 닫힌다.
  // held()가 참인 동안에는 그 자리에 선다. trail()이 참이면 앞 화면을 두드린 손길에 이어진 두드림이라 문을 닫는 데 쓰지 않는다.
  pull(moved, held = () => false, trail = () => false) {
    const span = this.side === 'p' ? Math.min(150, innerWidth * 0.36) : 190; let p = 0, from = null, base = 0, shown = -1, push = 0;
    const show = () => { const n = Math.min(FRAMES - 1, Math.round(p * (FRAMES - 1))); if (n !== shown) { shown = n; this.draw(`in${String(n).padStart(2, '0')}`); moved(p); } };
    show();
    return new Promise((done) => {
      const end = () => { cancelAnimationFrame(push); for (const [k, f] of on) this.box.removeEventListener(k, f); removeEventListener('keydown', key); done(); };
      const go = (v) => { p = Math.max(p, Math.min(1, v)); show(); if (p >= 1) end(); };
      // 천천히 떨어져 나와 점점 빨라진다. 끝까지 1.2초쯤.
      const glide = () => { cancelAnimationFrame(push); let t = performance.now(); const step = (now) => { if (held()) return; go(p + (Math.min(50, Math.max(0, now - t)) / 1000) * (0.45 + p)); t = now; if (p < 1) push = requestAnimationFrame(step); }; push = requestAnimationFrame(step); };
      const on = [
        ['pointerdown', (e) => { cancelAnimationFrame(push); from = [e.clientX, e.clientY, 0, trail()]; base = p; try { this.box.setPointerCapture?.(e.pointerId); } catch { /* 이미 떼었다 */ } }],
        ['pointermove', (e) => { if (!from || held()) return; from[2] = Math.max(from[2], Math.hypot(e.clientX - from[0], e.clientY - from[1])); if (from[2] > 8) go(base + from[2] / span); }],
        ['pointerup', () => { const tap = from && from[2] <= 8 && !from[3]; from = null; if (held()) return; if (p > 0.86) go(1); else if (tap) glide(); }], ['pointercancel', () => { from = null; }],
      ];
      const key = (e) => { if (held() || e.target?.tagName === 'BUTTON' || !['ArrowRight', 'ArrowLeft', 'Enter', ' '].includes(e.key)) return; e.preventDefault(); if (!e.repeat && !trail()) glide(); };
      for (const [k, f] of on) this.box.addEventListener(k, f); addEventListener('keydown', key);
    });
  }
}
