// 첫 화면의 물그릇. 사진 한 장의 물낯만 셰이더로 일렁이고, 손을 대면 그 자리에서 물결이 번지며 달을 향해 다가간다.
// 다가가는 동안 물의 방(rooms/water.mjs)이 뒤에서 열리고, 다 다가간 자리의 달은 방의 달과 겹친다. 돌아올 때는 온 길을 되짚는다.
import { getRoom } from '../core/index.mjs';
import { VS_FULL, closeGL, copyOf, cover, fine, openGL, picture, programs, texture } from '../rooms/gl.mjs';
import { moonAt } from '../rooms/water-bowl.mjs';
import { WATER, WIDE, artOf, hang, readView, seats } from '../rooms/seats.mjs';

const DIVE_MS = 1300;
const BACK_RATE = 1.3; // 돌아올 때는 조금 서두른다
const EASE = 'cubic-bezier(.55,0,.2,1)';
const TOUCHES = 4;
const TAP_SEC = 7;
const FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D pic; uniform vec2 view, size; uniform vec4 at, pool; uniform float t, calm; uniform vec4 hit[${TOUCHES}];
vec2 wave(vec2 p,vec2 d,float k,float w){ float a=dot(p,d)*k+t*w; return d*cos(a); }
void main(){
  vec2 s=vec2(uv.x,1.-uv.y)*view, q=(s-at.xy)/at.z;              // 그림 픽셀
  vec2 e=(q-pool.xy)/pool.zw;                                    // 물낯을 동그라미로 편 자리
  float r=length(e), inside=smoothstep(1.,.80,r);
  vec2 g=wave(e,vec2(.94,.34),5.2,.62)+.8*wave(e,vec2(-.42,.91),6.7,.51)+.55*wave(e,vec2(.63,-.78),9.1,.83)+.32*wave(e,vec2(-.98,-.17),13.7,1.07);
  g*=calm;
  for(int i=0;i<${TOUCHES};i++){ if(hit[i].w<=0.) continue; vec2 d=e-hit[i].xy; float l=length(d)+1e-4, age=hit[i].z, front=age*.62, x=(l-front)/.13; g+=d/l*cos(x*3.6)*exp(-x*x*.55)*hit[i].w*5.*exp(-age*1.15); }
  vec2 bend=g*inside*vec2(.0075,min(.0105,3.2/pool.w))*pool.zw;
  vec3 c=texture(pic,(q+bend)/size).rgb;
  c*=1.+g.y*.05*inside;                                          // 물결의 이쪽 비탈은 조금 밝다
  float side=1.;                                                 // 사진이 창보다 좁으면 옆의 마루가 어둠에 잠긴다. 그릇은 잠기지 않는다
  if(at.x>.5) side*=smoothstep(0.,size.x>size.y?460.:150.,q.x);
  if(at.x+size.x*at.z<view.x-.5) side*=smoothstep(size.x,size.x-150.,q.x);
  c*=mix(1.,side,smoothstep(1.09,1.17,r)); vec2 on=step(vec2(0.),q)*step(q,size); c*=on.x*on.y;
  float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); o=vec4(c+(n-.5)/255.,1.);
}`;

export function mountPond(app) {
  const { root } = app;
  const stage = root.querySelector('#stage');
  const wide = window.matchMedia(WIDE);
  let live = null; // 지금 무대에 있는 물그릇
  let dive = null; // 물의 방으로 들어가 있는 길. near는 다 다가갔는지, back은 돌아오는 중인지

  /** 그림판을 열고 되풀이한다 */
  async function light(mine) {
    const { canvas } = mine;
    const gl = openGL(canvas);
    mine.gl = gl;
    const [{ p, u }] = await programs(gl, [[VS_FULL, FS, 'pond']]);
    if (live !== mine) return;
    gl.useProgram(p);
    cover(gl, p);
    texture(gl, 0);
    const load = async () => {
      const art = artOf(readView(root));
      const bitmap = await picture(app.cover.stillOf('water'));
      if (live !== mine) return;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, bitmap);
      Object.assign(mine, { art, size: [bitmap.width, bitmap.height] });
    };
    await load();
    canvas.addEventListener('webglcontextlost', () => { if (live === mine) flatten(mine); });
    const beat = (stamp) => {
      if (live !== mine || mine.flat) return;
      mine.raf = requestAnimationFrame(beat);
      if (!dive?.near || dive.back) draw(stamp); else mine.was = null; // 방이 다 덮고 있다
    };
    const draw = mine.draw = (stamp) => {
      const now = stamp / 1000;
      const dt = Math.min(0.05, now - (mine.was ?? now));
      mine.was = now;
      const view = readView(root);
      if (artOf(view) !== mine.art) { if (!mine.loading && !(stamp < mine.wait)) mine.loading = load().catch(() => { mine.wait = performance.now() + 3000; }).finally(() => { mine.loading = null; }); return; } // 못 받았으면 조금 뒤에 다시 받는다
      if (dive) view.shelf = dive.shelf;
      const box = hang('water', view);
      const s = box.width / mine.size[0];
      if (!app.still) mine.t += dt;
      fine(canvas, view.w, view.h, Math.min(window.devicePixelRatio || 1, view.phone ? 2.4 : 1.6));
      gl.viewport(0, 0, canvas.width, canvas.height);
      const [cx, cy, rx, ry] = WATER[mine.art].pool;
      mine.place = { s, x: box.left, y: box.top };
      if (!dive && !app.still && mine.t > mine.next) { mine.next = mine.t + TAP_SEC; mine.hits.unshift([-0.3, 0.12, 0, 0.8]); mine.hits.length = Math.min(mine.hits.length, TOUCHES); } // 보이지 않는 손끝이 물을 톡 건드린다. 만져도 되는 물이라고 말 대신 알린다
      for (const h of mine.hits) h[2] += dt;
      mine.hits = mine.hits.filter((h) => h[2] < 4);
      gl.uniform2f(u.view, view.w, view.h);
      gl.uniform2f(u.size, ...mine.size);
      gl.uniform4f(u.at, box.left, box.top, s, 1);
      gl.uniform4f(u.pool, cx, cy, rx, ry);
      gl.uniform1f(u.t, mine.t);
      gl.uniform1f(u.calm, app.still ? 0 : 0.8 + 0.2 * Math.sin(mine.t * 0.31));
      gl.uniform4fv(u.hit, Array.from({ length: TOUCHES }, (_, i) => mine.hits[i] ?? [0, 0, 0, 0]).flat());
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    beat(performance.now());
  }

  /** 물그릇을 무대에 올린다 */
  async function enter() {
    const veil = app.cover.open('water', app.snap());
    leave();
    app.shell.clear();
    app.own.clear();
    app.sound.leave(); // 앞 물건의 소리는 여기서 물러난다. 물그릇은 들여다볼 때부터 소리가 난다
    app.own.stock('water');
    root.querySelector('#room').setAttribute('aria-label', getRoom('water').name);
    const canvas = document.createElement('canvas');
    const node = document.createElement('div');
    node.className = 'pond';
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', '달이 비친 물그릇. 손을 대면 물을 들여다봅니다');
    node.append(canvas);
    const mine = { node, canvas, t: 3, next: 4.6, hits: [] };
    live = mine;
    stage.replaceChildren(node);
    stand();
    app.setView('home');
    app.paint('#000000');
    node.addEventListener('pointerdown', (e) => {
      if (app.view !== 'home') return;
      if (dive) { again(); return; }
      ripple(mine, e.clientX, e.clientY);
      if (!app.still) app.device.buzz(10);
      look(mine);
    });
    await light(mine).catch((error) => { console.error(error); if (live === mine) flatten(mine); });
    await veil.covered;
    if (live !== mine) return false;
    veil.reveal();
    return true;
  }

  /** 끝내 그리지 못하거나 그림판이 끊긴 기기에서는 같은 자리에 사진을 건다. 물결만 없고 다가가는 길은 같다 */
  function flatten(mine) {
    mine.flat = true;
    cancelAnimationFrame(mine.raf);
    mine.canvas.remove();
    lay(mine);
  }
  function lay(mine) {
    const view = readView(root);
    const { left, top, width, height } = hang('water', view);
    Object.assign(mine.node.style, { backgroundImage: `url(${app.cover.stillOf('water')})`, backgroundPosition: `${left}px ${top}px`, backgroundSize: `${width}px ${height}px` });
    mine.art = artOf(view);
    const [x, y, s] = seats.water(view);
    mine.place = { s, x, y };
  }

  /** 무대에 선 것은 물그릇이고, 방은 닫혀 있다 */
  function stand() {
    Object.assign(root.dataset, { room: 'water', step: 'pick', tone: 'dark', ready: 'true' });
    for (const name of ['--fg', '--soft', '--faint']) root.style.removeProperty(name);
  }

  function ripple(mine, x, y, power = 1) {
    if (!mine.place) return;
    const [cx, cy, rx, ry] = WATER[mine.art].pool;
    const { s, x: x0, y: y0 } = mine.place;
    mine.hits.unshift([((x - x0) / s - cx) / rx, ((y - y0) / s - cy) / ry, 0, power]);
    mine.hits.length = Math.min(mine.hits.length, TOUCHES);
  }

  /** 달을 향해 다가간다. 소리는 손을 댄 이 순간에만 열 수 있어서 방부터 부르고, 방은 다 다가갈 때까지 가만히 기다린다(tools.covered) */
  async function look(mine) {
    const [w, h] = [window.innerWidth, window.innerHeight];
    const here = { mine, shelf: readView(root).shelf, near: false, back: false, move: null };
    dive = here;
    root.classList.add('is-diving');
    const opened = app.enter('water', { dive: true });
    if (mine.place) {
      const u = Math.min(w, h);
      const [tx, ty, tr] = moonAt(w, h); // 방에서 달이 비치는 자리와 크기
      const [mx, my, md] = WATER[mine.art].moon;
      const { s, x, y } = mine.place;
      const [ox, oy] = [x + mx * s, y + my * s];
      const from = `${ox}px ${oy}px`;
      here.move = mine.node.animate([{ transform: 'none', transformOrigin: from }, { transform: `translate(${w / 2 + tx * u - ox}px,${h / 2 - ty * u - oy}px) scale(${2 * tr * u / (md * s)})`, transformOrigin: from }], { duration: app.still ? 1 : DIVE_MS, easing: EASE, fill: 'both' });
    }
    const [ok] = await Promise.all([opened, here.move?.finished.catch(() => {})]);
    if (dive !== here || here.back) return;
    if (!ok) { drop(); return; }
    here.near = true;
    here.mine.node.setAttribute('aria-hidden', 'true'); // 이제 방의 물이 말한다. 덮인 그릇까지 읽지 않는다
    root.classList.remove('is-diving');
  }

  /** 온 길을 되짚어 첫 화면의 그 자리로 물러난다. 되짚을 길이 없으면(주소로 바로 왔거나 그사이 창이 바뀌었으면) 거짓 */
  function out() {
    const here = dive;
    if (!here?.move || here.back || live !== here.mine) return false;
    here.back = true;
    here.mine.node.removeAttribute('aria-hidden');
    here.near = true; // 아직 다가가던 중이었으면 방의 때도 여기서 풀어 준다
    root.classList.remove('is-diving');
    app.own.leave();
    stand();
    here.move.updatePlaybackRate(-BACK_RATE);
    here.move.play();
    here.move.finished.catch(() => {}).then(() => {
      if (dive !== here) return;
      drop();
      if (here.again && app.view === 'home') look(here.mine);
    });
    return true;
  }
  /** 물러나는 1초 사이에 그릇을 또 찾았다. 다 물러난 뒤에 곧바로 다시 다가간다 */
  function again() { if (dive?.back) dive.again = true; }

  function drop() {
    dive?.move?.cancel();
    dive?.mine.node.removeAttribute('aria-hidden');
    dive = null;
    root.classList.remove('is-diving');
  }

  /** 지금 보이는 그림 한 장 */
  function snap() {
    if (!live?.place || live.flat || dive) return null;
    live.draw(performance.now());
    return copyOf(live.canvas);
  }

  function leave() {
    drop();
    if (!live) return;
    const { gl, raf, node } = live;
    cancelAnimationFrame(raf);
    live = null;
    setTimeout(() => { node.remove(); if (gl) closeGL(gl); }, 0);
  }

  // 창이 바뀌면 되짚을 길도 옛 창의 것이다. 다가가던 중이면 곧바로 다 다가간 것으로 치고, 돌아갈 때는 그릇을 새로 건다
  function turned() {
    if (live?.flat) lay(live);
    if (!dive) return;
    if (dive.back) { drop(); return; }
    dive.move?.cancel();
    dive.move = null;
  }
  window.addEventListener('resize', turned);
  wide.addEventListener('change', turned);

  return {
    enter, leave, snap, out,
    /** 글쇠나 화면 읽기로 들여다본다 */
    start() { if (dive) again(); else if (live) look(live); },
    get active() { return Boolean(live); },
    /** 물그릇으로 다가가는 중인지. 그동안 방의 시간은 흐르지 않는다 */
    get nearing() { return Boolean(dive) && !dive.near; },
  };
}
