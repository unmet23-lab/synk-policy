// 흐름. 단계의 이름이 하나, 둘, 셋… 열이다. 할 일은 모두 문을 두드리고, 누르고, 당기는 것뿐이다.
import { title, last, count, say, memo, read, stop, trouble, phone, label } from './words.mjs';
import { Door } from './door.mjs';
import { Player } from './play.mjs';
import { Mic, apple, canHear } from './mic.mjs';
import { Ear, Counting } from './ear.mjs';
import { REST } from './beat.mjs';
import { taps } from './taps.mjs';

const $ = (id) => document.getElementById(id), app = $('app');
const desk = matchMedia('(hover: hover) and (pointer: fine)').matches;
const words = (k) => ({ ...say[k], ...(desk ? say[k].desk : null) });
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });
const snd = (k) => fast.get(k) || `assets/snd/${k}.mp3`, fast = new Map();
const door = new Door($('door')), player = new Player(), mic = new Mic((on) => app.classList.toggle('live', on));

// ── 멈춤을 아는 시계 ────────────────────────────────────
let paused = false, clocks = 0;
function timer(sec, done) {
  let left = sec * 1000, t = performance.now(), k = 0; const off = () => { if (k) { clearInterval(k); k = 0; clocks -= 1; } };
  k = setInterval(() => { const n = performance.now(); if (!paused) left -= Math.min(n - t, 1000); t = n; if (left <= 0) { off(); done(); } }, 50); clocks += 1; return off; // 휴대폰이 잠깐 얼었다 깨어도 그동안을 한꺼번에 세지 않는다
}
const rest = (sec) => new Promise((r) => { timer(sec, r); });

// ── 일꾼 ────────────────────────────────────────────────
const asked = new Map(); let turn = 0;
function hire() {
  const w = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }) => { const f = asked.get(data.id); asked.delete(data.id); if (data.wrong) f?.no(new Error(data.wrong)); else f?.yes(data); };
  // 받지 못했거나 도중에 쓰러졌다. 기다리던 일을 모두 실패로 돌려주고, 다음에 맡길 때 새로 부른다.
  w.onerror = () => { if (helper !== w) return; w.terminate(); helper = null; const all = [...asked.values()]; asked.clear(); for (const f of all) f.no(new Error('일꾼이 쓰러졌다')); };
  return w;
}
let helper = hire();
const work = (what, m = {}) => new Promise((yes, no) => { helper ??= hire(); turn += 1; asked.set(turn, { yes, no }); helper.postMessage({ ...m, id: turn, do: what }); });
const reels = {};
const cook = (name, how) => { reels[name] = work('bake', { name, with: how }).then((r) => ({ url: URL.createObjectURL(r.wav), marks: r.marks, sec: r.sec })); reels[name].catch(() => {}); };
async function run(name, at) { const r = await reels[name]; await player.load(r.url); await here(); app.dataset.at = name; return player.go(r.marks, at); }

// ── 소리 받아 두기 ──────────────────────────────────────
const get = async (url, as) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return r[as](); };
async function gather() {
  const soundMap = await get('assets/snd.json', 'json'), ctx = new OfflineAudioContext(2, 48000, 48000), sounds = {};
  // 첫 두드림에 쓸 셋과 마이크를 여는 파일부터 받고, 그다음에 나머지를 한꺼번에. 마이크 파일을 그때 가서 부르면 느린 통신에서 큰 소리들 뒤에 밀려 켜지지 않는다.
  const near = ['tap', 'answer_l', 'answer_r', 'chime', 'creak'], names = Object.keys(soundMap).sort((a, b) => near.includes(b) - near.includes(a));
  const one = async (k) => {
    const b = await get(`assets/snd/${k}.mp3`, 'arrayBuffer');
    if (near.includes(k) && !fast.has(k)) fast.set(k, URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })));
    const a = await ctx.decodeAudioData(b.slice(0)), l = a.getChannelData(0); sounds[k] = [l, a.numberOfChannels > 1 ? a.getChannelData(1) : l];
  };
  await Promise.all([get('tape.js', 'arrayBuffer'), ...near.slice(0, 3).map(one)]);
  const [ir, irMap, refs] = await Promise.all([get('assets/ir.bin', 'arrayBuffer'), get('assets/ir.json', 'json'), get('assets/ref.json', 'json'), ...names.filter((k) => !sounds[k]).map(one)]);
  await work('kit', { ir: new Int16Array(ir), irMap, refs, sounds, soundMap });
}
let loading = null;
const ready = () => (loading ??= gather().catch((e) => { loading = null; throw e; }));

// ── 화면 ────────────────────────────────────────────────
// 문짝에 적는 답. 자리와 글자 크기는 문 그림의 너비를 따른다: [왼쪽, 오른쪽, 글자 크기]
const tags = { p: [[0.3, 0.375], [0.7, 0.4], 0.064], l: [[0.602, 0.52], [0.742, 0.545], 0.0208] };
door.lay = () => { const t = tags[door.side]; ['left', 'right'].forEach((k, i) => { const [x, y] = door.spot(...t[i]); Object.assign($(k).style, { left: `${x}px`, top: `${y}px`, fontSize: `${Math.max(16, (door.at?.w || innerWidth) * t[2])}px` }); }); };
function put({ word = '', line = '', sub = '', note = [], left = '', right = '', row = '' }) {
  $('word').textContent = word; $('word').classList.toggle('long', word.length > 4); $('line').textContent = line; $('sub').textContent = sub;
  $('note').replaceChildren(...note.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  for (const [k, t] of [['left', left], ['right', right]]) { $(k).textContent = t; $(k).hidden = !t; }
  $('memo').hidden = !row; $('memo').querySelector('time').textContent = row; $('memo').style.setProperty('--run', 0);
}
let since = 0;
// 눈을 한 번 깜빡이고 다음 장면. 문은 그사이에만 움직인다.
async function page(step, text, { gap, light = 1, at } = {}) {
  if (step > 3) armed = true;
  app.classList.add('blink'); $('say').style.opacity = ''; await sleep(230);
  app.dataset.at = at || `step${step}`; app.classList.toggle('reading', at === 'read'); $('speak').hidden = true; $('quit').hidden = step === 1 || app.classList.contains('night');
  put({ word: step ? count[step - 1] : '', ...text });
  if (gap !== undefined) await door.draw(String(gap));
  door.light(light); await sleep(110); app.classList.remove('blink'); since = performance.now();
}
// 같은 장면에서 글만.
async function text(t) { $('say').style.opacity = 0; await sleep(200); put({ word: $('word').textContent, ...t }); $('say').style.opacity = ''; }

// ── 손 ──────────────────────────────────────────────────
// 셋에서 멈추는 법을 배운 뒤로는(armed) 어디서든 두 번 두드리면 멈춘다. 다만 두드리기를 기다리던 자리에서는 「똑똑똑」 하고 몇 번을 이어 두드려도 한 번 두드린 것이다(spent).
let waiting = null, pair = null, armed = false, spent = -Infinity, moving = false;
function trail() { const now = performance.now(), on = moving || now - spent < 600; if (on) spent = now; return on; }
// 두드림 하나. 쓸 데가 있었거나 앞의 손길에 이어진 것이면 참을 돌려준다. 거짓이면 아무 데도 쓰이지 않은 것이라, 하나가 더 이어지면 멈춤이다(taps.mjs).
function touch(side) {
  if (trail()) return true;
  const now = performance.now(), f = waiting; if (!paused && nudge) { spent = now; nudge.play(); return true; } // 저절로 틀지 못한 소리부터 튼다
  if (paused || (!f && !pair)) return false; // 이어서 하려고 마이크를 다시 켜는 사이에도 두 번이면 멈춘다
  if (f && now - since < 260) return true;
  if (f) spent = now; waiting = null; player.wake('tap'); player.hit('tap', snd('tap')); door.shake(); navigator.vibrate?.(14); f?.(side); return !!f;
}
function twice() { if (pair) { const f = pair; pair = null; f(); } else if (armed) halt(); }
{ // 끌거나 오래 누른 것은 두드린 것이 아니다.
  const box = $('door'), hand = taps({ tap: touch, twice, busy: () => !!(waiting || nudge) }), side = (e) => (e.clientX < door.mid ? 'left' : 'right'); let press = null;
  box.addEventListener('pointerdown', (e) => { press = e.isPrimary ? e : null; });
  box.addEventListener('pointerup', (e) => { const p = press; press = null; if (p) hand.up(e.timeStamp, side(e), Math.hypot(e.clientX - p.clientX, e.clientY - p.clientY) < (box.dataset.busy ? 8 : 30) && e.timeStamp - p.timeStamp < 700); });
  box.addEventListener('click', (e) => { hand.click(e.timeStamp, side(e)); });
  box.addEventListener('keydown', (e) => { if (e.repeat) return; const to = { ArrowLeft: 'left', ArrowRight: 'right', Enter: 'right', ' ': 'right' }[e.key]; if (to && !box.dataset.busy) { e.preventDefault(); hand.key(e.timeStamp, to); } });
}
addEventListener('keydown', (e) => { if (e.key === 'Escape' && (armed || !$('quit').hidden)) halt(); });
addEventListener('contextmenu', (e) => e.preventDefault());
const knock = () => new Promise((r) => { waiting = r; });
const both = () => new Promise((r) => { pair = r; });
// 두드리셨는데 다음 장면이 아직 준비되지 않았다. 글을 거두어 받았다는 것을 알리고, 그사이에 또 두드리시는 것은 앞의 두드림에 이어진 것으로 친다.
async function between(f) { moving = true; $('say').style.opacity = 0; try { return await f(); } finally { moving = false; } }
const within = (p, sec) => new Promise((r) => { const off = timer(sec, () => r(null)); p.then((v) => { off(); r(v); }); });

// ── 하얀 화면 ───────────────────────────────────────────
// 소리도 마이크도 시계도 함께 선다. 듣던 중이었으면 이어서 할 때 다시 켜고, 다시 켜지지 않으면 하얀 화면에 남아 까닭을 알린다.
let resume = [], halts = 0, again = null, ahead = false; // ahead: 장 안에서 대답을 들을 일이 아직 남았다
const running = () => (paused ? new Promise((r) => { resume.push(r); }) : Promise.resolve());
// 소리를 틀거나 마이크를 켜기 바로 앞에 늘 지난다. 다른 앱에 가 계시면 멈춰 두고, 돌아와 이어서 하실 때까지 기다린다.
async function here() { for (;;) { if (document.hidden) halt(); await running(); if (!paused && !document.hidden) return; await sleep(50); } }
async function halt() {
  if (!player.awake || !$('white').hidden) return;
  if (paused) { again(); return; } // 이어서 하려고 마이크를 다시 켜는 사이에 또 멈췄다
  paused = true; halts += 1; player.hold(); const opt = ear && mic.live && ear.of === mic.live ? want : null; // 듣던 귀의 마이크일 때만. 허락을 붙들려고 잠깐 켠 것은 다시 켜지 않는다
  for (let why = null; ;) {
    const more = new Promise((r) => { again = () => r('또'); }); mic.close(false);
    if (!(await white(why ? `${why.line} ${why.sub}` : stop.real, stop.go, true, !!why))) { location.reload(); return; }
    why = await Promise.race([more, reopen(opt)]); if (!why) break; if (why === '또') why = null;
  }
  paused = false; await player.free(); for (const f of resume.splice(0)) f();
}
// 듣던 중이었으면 다시 켜고, 켜지지 않으면 까닭을 돌려준다. 멈춘 사이에 다 듣고 끝난 것이면(hush) 켜지 않는다.
async function reopen(opt) {
  if (opt && want === opt) return listen(opt).then(() => null, (e) => (want ? blame(e) : null));
  if (ahead) await mic.touch(true); // 멈춰 있는 동안 아이폰이 허락을 잊었을 수 있다. 깜깜해지기 전에, 화면을 보고 계신 지금 묻는다
  return null;
}
// leave: 그만두는 단추도 둔다. any: 단추가 아니라 화면 어디를 두드려도 이어서 한다.
function white(line, go, leave, any) {
  $('halted').textContent = stop.line; $('white').querySelector('p').textContent = line; $('resume').textContent = go; $('leave').textContent = stop.leave; $('leave').hidden = !leave; $('white').hidden = false; $('resume').focus({ preventScroll: true });
  return new Promise((r) => { const born = performance.now(), end = (v) => { if (performance.now() - born < 450) return; $('white').hidden = true; // 하얀 화면을 부른 손가락이 단추까지 누르지 않게
    $('door').focus({ preventScroll: true }); r(v); }; $('resume').onclick = () => end(true); $('leave').onclick = () => end(false); $('white').onclick = any ? () => end(true) : null; });
}
$('quit').onclick = halt; player.pulled = halt; mic.lost = halt;
// 저절로 틀지 못하게 막혔다. 한 번 두드려 달라고 부탁하고 그 손길로 튼다. 그 두드림은 소리를 트는 데만 쓰고 다음으로 넘기지 않는다.
let nudge = null;
const unask = () => { nudge?.p.remove(); nudge = null; };
player.need = (play) => new Promise((r) => { unask(); const p = document.createElement('p'); p.textContent = trouble.touch; p.id = 'nudge'; app.append(p); nudge = { p, play: () => { unask(); play().then(r); } }; });
player.el.main.addEventListener('playing', unask);
// 화면이 저절로 꺼지지 않게 붙든다. 다 끝나면 놓고, 그 뒤에 돌아오셔도 다시 붙들지 않는다.
let lock = null, wakeful = false;
const free = () => { wakeful = false; lock?.release?.().catch(() => {}); lock = null; };
const awake = async () => { wakeful = true; try { lock = await navigator.wakeLock?.request('screen'); } catch { lock = null; } if (!wakeful) free(); };
// 다른 앱으로 가시면 멈춘다. 두드리시거나 누르시기를 기다리기만 하는 자리는 그대로 둔다.
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (player.on || mic.on || (armed && (clocks || !(waiting || $('memo').onclick)))) halt(); } else if (wakeful) awake(); });

// ── 듣기 ────────────────────────────────────────────────
let ear = null, sink = null, want = null; // want: 지금 듣고 있어야 하는 방법. 다 들으면 비운다
const fresh = (rate) => Object.assign(new Ear(rate, want), { of: mic.live });
async function listen(opt) { ear = null; want = opt; const rate = await mic.open((x) => { if (ear && !paused) for (const e of ear.feed(x)) sink?.(e); }); ear = fresh(rate); }
// 마이크를 켜기 바로 앞. 이어폰에서 나던 두드림이 잦아들기까지 기다린다.
async function still() { do { await here(); await player.over(); } while (paused || document.hidden); }
// 아이폰이 마이크 허락을 잊지 않게 잠깐 켰다 끈다. 멈추느라 거둔 것이면 이어서 할 때 다시 한다.
async function grip(ask) { for (let n = -1; apple && n !== halts;) { await still(); n = halts; await mic.touch(ask); } }
// 다 들었다. 담긴 소리를 지우고 끈다.
async function hush(back) { want = null; ear?.wipe(); ear = null; await mic.close(back); }
// 왜 켜지지 않았는지. 막힌 것, 소리 길을 받지 못한 것, 마이크가 없거나 다른 데서 쓰는 것은 고치는 법이 다르다. 대답이 없으면 허락 창을 못 보신 것이다.
const blame = (e) => ({ NotAllowedError: trouble.shut, SecurityError: trouble.shut, RoadError: trouble.net }[e?.name] || (e ? trouble.deaf : trouble.shut));
// 손님이 화면을 보고 있을 때 켠다. 허락 창을 읽는 동안은 기다리고, 막혔으면 알려 드린 뒤 두드리실 때 다시 켠다. 알려 드린 적이 있으면 참.
async function open(opt) {
  for (let told = false; ;) {
    await still(); const n = halts; let bad = null;
    const on = listen(opt).then(() => true, (e) => { bad = e; return false; }), never = new Promise(() => {});
    if (await Promise.race([on, sleep(25000)])) return told;
    if (halts !== n) continue; // 멈추느라 거둔 것이다. 이어서 할 때 다시 켠다
    told = true; await text(blame(bad)); since = performance.now();
    if (await Promise.race([on.then((ok) => ok || never), knock().then(() => false)])) { waiting = null; return true; }
  }
}
// 깜깜한 데서는 묻지도 오래 기다리지도 않는다. 일곱 초 안에 켜지지 않으면 듣지 않고 넘어간다.
async function softly(opt) {
  for (;;) {
    await still(); const n = halts, may = await mic.quiet(); if (n !== halts) continue; if (!may) return false; // 허락이 남았는지 알아보는 사이에 멈추셨으면 처음부터
    if (await Promise.race([listen(opt).then(() => true, () => false), sleep(7000).then(() => false)])) return true;
    if (halts === n) { await hush(); return false; }
  }
}
// 한 마디가 끝날 때까지. 아무 말도 없으면 null.
const utter = (sec) => new Promise((done) => { const off = timer(sec, () => { sink = null; done(null); }); sink = (e) => { if (e.off === undefined) return; sink = null; off(); done({ ...e, rate: ear.rate, x: ear.cut(e.on - 0.25, e.off + 0.25) }); }; });
// 말하는 만큼 글자가 굵어지고 문에 빛이 든다.
let glowing = false;
function glow(on) { glowing = on; const step = () => { if (!glowing) { $('big').style.fontWeight = ''; return; } const v = ear?.loud || 0; $('big').style.fontWeight = Math.round(300 + 600 * v); door.light(0.03 + 0.62 * v); requestAnimationFrame(step); }; if (on) step(); }

// ── 하나 ────────────────────────────────────────────────
async function front() {
  await page(1, { ...words('front'), word: title }, { gap: 0 }); if (desk) { $('qr').hidden = false; $('qr').querySelector('p').textContent = phone; }
  await knock(); awake(); $('qr').hidden = true; let side = Math.random() < 0.5 ? 'left' : 'right', ok = 0, miss = 0;
  while (ok < 2) {
    await sleep(520); let told = ok > 0 || miss > 0;
    // 대답이 다 끝나기 전에 두드려도 받는다.
    const got = await within(Promise.race([knock(), player.sound(snd(side === 'left' ? 'answer_l' : 'answer_r')).then(async () => { if (!told) { told = true; await text({ word: title, ...words('heard') }); } return new Promise(() => {}); })]), 10);
    told = true;
    if (got === null) { await text({ word: title, ...words('louder') }); await knock(); continue; }
    if (got === side) { ok += 1; miss = 0; side = side === 'left' ? 'right' : 'left'; if (ok < 2) $('line').textContent = words('heard').line; } else { miss += 1; if (miss > 1) await text({ word: title, ...words('swapped') }); }
  }
  await sleep(300);
}
// ── 둘, 셋, 넷, 다섯 ────────────────────────────────────
// 멈추는 법과 끝나는 소리는 불이 켜져 있을 때 미리 겪는다. 귤은 불을 끈 다음에 손끝으로만 센다.
let fruit = true;
async function settle() {
  await page(2, words('place')); fruit = (await knock()) === 'left';
  await page(3, words('pause')); player.aim('fx', snd('chime')); await both(); app.dataset.at = 'white'; player.hold(); await white(stop.try, stop.known); player.free(); armed = true;
  await page(3, words('bell'), { at: 'bell' }); await rest(0.5); player.sound(snd('chime')); await knock();
  await page(4, words('dark')); await knock();
  await page(5, words(fruit ? 'fruit' : 'empty')); await knock();
}
// ── 여섯: 목소리 ────────────────────────────────────────
const show = async (q, a, kind = '') => { app.classList.add('swap'); await sleep(110); $('ask').textContent = q; $('big').textContent = a; $('big').className = kind; $('hint').textContent = ''; app.classList.remove('swap'); };
const slow = { rest: 0.42 }, tempo = (sec) => { slow.rest = sec; if (ear) ear.rest = sec; }; // 낱말은 0.42초, 문장은 0.75초 조용하면 다 말한 것이다
const askMic = async () => { await page(6, words('voice'), { gap: 0 }); await knock(); await open(slow); };
const reading = async () => { await page(6, {}, { light: 0.03, at: 'read' }); $('speak').hidden = false; };
// 한 마디를 받아 일꾼에게 넘긴다. 못 들었거나 너무 길면 같은 말을 다시 부탁한다.
async function take(name, most) {
  for (let miss = 0; ;) {
    const r = await utter(7);
    if (!r) { miss += 1; $('hint').textContent = read.louder; if (miss < 3) continue; miss = 0; glow(false); await hush(false); mic.device = null; await page(6, trouble.deaf); await knock(); await open(slow); await reading(); glow(true); continue; }
    if (r.off - r.on > most) { $('hint').textContent = read.slow; continue; }
    if (!(await work('add', { name, x: r.x, rate: r.rate })).good) { $('hint').textContent = read.again; continue; }
    return;
  }
}
async function voice() {
  const calm = async () => { await askMic(); await reading(); await show('', read.calm, 'soft'); glow(true); };
  await calm();
  for (;;) { try { await ready(); break; } catch { glow(false); await hush(false); await page(6, trouble.net); await knock(); await calm(); } }
  for (let i = 0; i < 5; i += 1) { await running(); ear = fresh(ear.rate); await rest(1.6); if (ear.calm) break; }
  await work('quiet', { x: ear.cut(0.25, 9), rate: ear.rate });
  const word = async (i, hint = '') => { app.dataset.at = `read:n${i}`; await show('', count[i]); $('hint').textContent = hint; await take(`n${i}`, 1.3); };
  const talk = async (k, name, hint = '') => { app.dataset.at = `read:${k}`; await show(...read[k], 'long'); $('hint').textContent = hint; tempo(0.75); await take(name, 4.5); tempo(0.42); };
  for (let i = 0; i < 10; i += 1) { if (i === 5) door.draw('1'); await word(i, i ? '' : read.how); }
  await talk('time', 'time', read.reply); let joined = work('join'); door.draw('2');
  await talk('naya', 'naya'); await talk('knew', 'how'); await talk('hungry', 'hungry');
  for (let i = 0; i < 2; i += 1) { const j = await joined; if (j.good) break; if (j.why.includes('하나')) await word(0, read.again); else await talk('time', 'time', read.again); joined = work('join'); }
  await joined; glow(false); await hush();
  cook('check'); cook('door'); cook('naya'); cook('ten', { fruit }); for (const k of ['nudge', 'silent', 'again']) cook(k);
}
// 한 줄 녹음을 튼다. 도중에 다음으로 넘어가면 멎는다.
async function playMemo(name) {
  const b = $('memo'); if (nudge) nudge.play(); if (b.classList.contains('on') || !b.onclick) return false;
  b.classList.add('on'); let k = 0, done = false;
  try { const r = await reels[name]; await player.load(r.url); await here(); if (b.onclick) { app.dataset.at = name; k = setInterval(() => b.style.setProperty('--run', Math.min(1, player.time / r.sec)), 60); done = await player.go(r.marks); } } catch { /* 틀지 못했으면 다시 누르실 수 있게 둔다 */ }
  clearInterval(k); b.classList.remove('on'); b.style.setProperty('--run', done ? 1 : 0); return done;
}
// ── 일곱: 소리 크기 ─────────────────────────────────────
async function tune() {
  await page(7, { ...words('tune'), row: memo.ten }, { gap: 2 }); $('memo').onclick = () => playMemo('check');
  rest(0.6).then(() => playMemo('check')); await knock(); $('memo').onclick = null; player.stop(); await between(() => grip());
}
// ── 여덟: 등지고 세기 ───────────────────────────────────
async function first() {
  await page(8, words('back'), { gap: 2 }); await knock();
  await open({ rest: 0.28 }); app.dataset.at = 'count'; await page(8, words('shut'), { light: 0.22, at: 'count' }); await running();
  const c = new Counting(); let mine = ear;
  await new Promise((done) => { let off = () => {}; const look = setInterval(() => { if (ear && ear !== mine) { c.turn(mine); mine = ear; } if (!paused && ear && c.done(ear.now, !!ear.talk)) end(); }, 60), end = () => { clearInterval(look); off(); sink = null; done(); }; off = timer(50, end); sink = (e) => { if (e.off !== undefined) c.word(e); }; });
  const last = performance.now() - (c.from === null ? 0 : (ear.now - c.to) * 1000), said = c.end(ear); await hush();
  // 다 세고 여덟 초가 되는 때에 등 뒤에서 난다. 다 셌는지 살피고 이어폰 소리가 돌아오길 기다린 만큼은 뺀다. 장 안에서 다시 들을 때도 여덟 초다(scene.mjs의 found).
  cook('first', { wait: said ? Math.min(5.8, Math.max(1.5, 7.7 - (performance.now() - last) / 1000)) : 5 });
  if (said) work('add', { name: 'count', ...said }).catch(() => {});
  cook('shut'); cook('answered');
  let turned = null;
  await run('first', (m) => { if (m === 'knock') turned = rest(1.7).then(() => page(8, words('turn'), { gap: 3, at: 'turn' })); });
  await turned; await rest(5);
}
// ── 아홉: 문에 대고 듣기 ────────────────────────────────
async function second() {
  door.frames(); const r = await reels.door; await player.load(r.url); player.lean(false); // 장 문이 닫히는 그림은 미리 받아 둔다
  await page(9, words('lean'), { gap: 3 });
  const box = $('door'), press = (e) => { e.preventDefault?.(); if (paused) return; app.classList.add('press'); player.lean(true); }, up = () => { if (!app.classList.contains('press')) return; app.classList.remove('press'); player.lean(false); };
  const down = (e) => { if (e.key === ' ' || e.key === 'Enter') press(e); };
  box.addEventListener('pointerdown', press); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, up); box.addEventListener('keydown', down); addEventListener('keyup', up);
  await player.go(r.marks);
  box.removeEventListener('pointerdown', press); for (const k of ['pointerup', 'pointercancel']) removeEventListener(k, up); box.removeEventListener('keydown', down); removeEventListener('keyup', up); app.classList.remove('press'); player.lean(true);
  await page(9, words('ask'), { gap: 4, at: 'asking' }); if (await open({ least: 0.15, rest: 0.8 })) await text(words('ask')); app.dataset.at = 'who';
  const who = await utter(12); await hush(); if (who) await work('add', { name: 'who', x: who.x, rate: who.rate });
  cook('found'); $('say').style.opacity = 0; await run('naya'); await rest(1.6);
}
// ── 열: 장 안 ───────────────────────────────────────────
const lull = async () => { const r = rest(REST); await grip(); await r; };
async function answer() {
  for (let i = 0; i < 2; i += 1) {
    app.dataset.at = `answer${i + 1}`;
    if (await softly({ least: 0.12, rest: 0.9 })) { const e = await utter(16); await hush(); if (e) return true; } else await rest(10);
    if (!i) await run('nudge');
  }
  return false;
}
async function inside() {
  await page(10, words('hide'), { gap: 5, at: 'hide' }); await rest(3.4); await text(words('enter')); app.dataset.at = 'step10'; await knock();
  const r = await between(async () => {
    await grip(true); ahead = true; await Promise.all([...['shut', 'found', 'ten', 'nudge', 'answered', 'silent'].map((k) => reels[k]), door.frames()]);
    const shut = await reels.shut; await player.load(shut.url); return shut;
  });
  player.aim('fx', snd('creak')); await page(10, words('pull'), { gap: 'in00', at: 'pull' }); $('door').dataset.busy = '1'; let half = 0;
  await door.pull((p) => { if (p > 0.06 + half * 0.46 && half < 2) { half += 1; player.hit('fx', snd('creak')); } $('say').style.opacity = Math.max(0, 1 - p * 1.6); }, () => paused, trail);
  delete $('door').dataset.busy; navigator.vibrate?.(30); app.classList.add('night'); $('quit').hidden = true; app.dataset.at = 'shut';
  const shut = player.go(r.marks); put(words('down')); $('say').style.opacity = ''; rest(5.5).then(() => app.classList.add('still')); await shut;
  await lull(); await run('found'); await lull(); await run('ten');
  const said = await answer(); ahead = false; await run(said ? 'answered' : 'silent');
}
// ── 열하나 ──────────────────────────────────────────────
async function extra() {
  put({}); await door.draw(fruit ? 'open' : 'none'); app.classList.remove('night', 'still'); await page(10, words('out'), { gap: fruit ? 'open' : 'none', at: 'out' }); await knock();
  document.title = last; await page(0, { word: last, ...words('extra'), row: memo.eleven }, { at: 'eleven' });
  await new Promise((r) => { $('memo').onclick = async () => { if (!trail() && await playMemo('again')) { $('memo').onclick = null; r(); } }; });
  $('quit').hidden = true; armed = false; // 더는 멈출 것이 없다
  helper?.terminate(); for (const p of Object.values(reels)) p.then(({ url }) => URL.revokeObjectURL(url)).catch(() => {}); player.el.main.removeAttribute('src'); player.el.main.load(); ear = null;
  app.dataset.at = 'gone'; await sleep(1400); await text({ word: last, ...words('gone') }); await sleep(4200);
  await text({ word: last, ...words(fruit ? 'end' : 'endNone') }); app.dataset.at = 'end'; free();
}

async function begin() {
  $('quit').textContent = stop.quit; $('memo').querySelector('b').textContent = memo.name; $('memo').setAttribute('aria-label', `${memo.name}, ${label.play}`); $('door').setAttribute('aria-label', label.knock);
  if (!canHear()) { await outside(); return; }
  // 첫 그림이 온 다음에 나머지를 받는다. 한꺼번에 부르면 느린 통신에서 소리들이 길을 다 차지해 검은 화면만 스무 초 떠 있다.
  door.image('0', true).then(() => { ready().catch(() => {}); door.ready('1', '2', '3', '4', '5', 'open', 'none'); });
  await front(); await settle(); await voice(); await tune(); await first(); await second(); await inside(); await extra();
}
// 카카오톡이나 인스타그램 안의 창처럼 마이크를 켤 수 없는 곳.
async function outside() {
  await page(1, { word: title, ...trouble.inapp }, { gap: 0, at: 'outside' }); $('open').hidden = false; $('go').textContent = trouble.inapp.go; $('copy').textContent = trouble.inapp.copy;
  const here = location.href, a = navigator.userAgent;
  $('go').onclick = () => { location.href = /KAKAOTALK/i.test(a) ? `kakaotalk://web/openExternal?url=${encodeURIComponent(here)}` : /Android/i.test(a) ? `intent://${here.replace(/^https?:\/\//, '')}#Intent;scheme=https;package=com.android.chrome;end` : here.replace(/^https?/, 'x-safari-https'); };
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(here); } catch { const t = Object.assign(document.createElement('textarea'), { value: here }); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); } $('copy').textContent = trouble.inapp.copied; };
}
begin().catch(async (e) => { console.error(e); unask(); player.stop(); player.lean(true); await hush(false).catch(() => {}); app.classList.remove('night', 'still', 'press'); $('say').style.opacity = ''; glow(false); await page(1, { word: title, ...trouble.net }, { gap: 0, at: 'wrong' }); await knock(); location.reload(); });
