// 여는 곳. 헤드셋이면 첫 손짓이 곧 시작이고, 휴대폰이면 카메라에 비친 바닥을 누르고, PC에서는 같은 체험이 혼자 끝까지 흐른다.
import './logic/old.mjs'
import * as THREE from './three.module.js'
import {Play} from './play.mjs'
import {gather, dress, shared, Shade} from './art.mjs'
import {Pilot} from './pilot.mjs'
import {loadRoom} from './view/backdrop.mjs'
import {Plan} from './logic/plan.mjs'
import {Sound} from './sound.mjs'
import {Wearer, Room, modeFor, ask} from './xr.mjs'
import {words, english} from './words.mjs'
import {spin, mul} from './logic/body.mjs'
import {Phone, held} from './phone.mjs'
import {spotOf, put, SMALL} from './logic/phone.mjs'
import {MODEL} from './play.mjs'
const opt = new URLSearchParams(location.search), still = opt.has('still'), $ = q => document.querySelector(q), say = t => { $('p').textContent = t || $('p').textContent; $('p').classList.toggle('on', !!t) }, wait = on => document.body.classList.toggle('wait', !!on)
document.title = words.title; document.documentElement.lang = english ? 'en' : 'ko'
const canvas = $('canvas'), renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'}), gl = renderer.xr; gl.enabled = true; gl.setReferenceSpaceType('local-floor'); renderer.setClearColor(0, 0); renderer.info.autoReset = false
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, .03, 34000), stage = new THREE.Group(); scene.add(stage)
const veil = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 10), new THREE.MeshBasicMaterial({color: 0, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, opacity: 0})); veil.renderOrder = 999; veil.frustumCulled = false; scene.add(veil)
const cover = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({colorWrite: false, side: THREE.DoubleSide})); cover.renderOrder = -20; cover.frustumCulled = false; cover.visible = false; scene.add(cover)
// 해가 지면 진짜 방도 함께 어두워진다
const dim = new THREE.Mesh(new THREE.SphereGeometry(25, 16, 10), new THREE.MeshBasicMaterial({color: 0, side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, opacity: 0})); dim.renderOrder = -90; dim.frustumCulled = false; dim.visible = false; scene.add(dim)
let play, art, pilot, wearer = null, room = null, set = null, phone = null, aim = null, spot = null,  last = 0, clock = 0, busy = false, fresh = true, shifted = false; const sound = new Sound()
const way = still ? Promise.resolve(null) : modeFor(navigator.xr), plan = new Plan(opt.get('date') || undefined), coming = gather(renderer.capabilities.maxTextureSize, held); plan.open(new URL('day/ways/', location.href).href).catch(() => {})
if (!still) addEventListener('click', enter)
coming.catch(e => { console.error(e); wait(false); say(words.fail); removeEventListener('click', enter); addEventListener('click', () => location.reload()) })
const [raw, living] = await Promise.all([coming, way.then(m => m && !held ? null : loadRoom(held ? 2048 : 4096).catch(() => loadRoom(2048)).catch(e => { console.warn(e); return null }))]); // 거실 그림은 없어도 도시는 선다
 set = living; if (set) scene.add(set.mesh)
// 그리는 속도를 보고 화면과 그림자의 촘촘함을 스스로 맞춘다
let tally = {sum: 0, n: 0}, fine = 1
const shade = new Shade(shared, ...(held || /Quest/.test(navigator.userAgent) ? [1280, 1000] : [2048, 1600])), mode = await way
function build(real, touch = false) { if (art) stage.clear(); art = dress(raw, words, {real, touch, sharp: Math.min(2, devicePixelRatio)}); stage.add(art.world); play = new Play({city: raw.city, plan, art, sound, english, hooks: {card: p => { art.card.write(p, q => play.name(q)); if (touch) { const g = $('.go'); g.href = p.link; g.textContent = words.open; g.classList.add('on') } }, take, move, ready: st => real ? st > .3 && (!room || room.parts.size > 2 || st > 1.5) : touch ? !!spot : st > .25, place: () => { if (real) settle(wearer.out); else if (touch) lay(spot) }}}); pilot = new Pilot(raw.hand); clock = 0; fresh = true; Object.assign(window, {play, art, pilot}) }
function take(p) { const link = p.link; if (phone && !gl.isPresenting) { location.href = link; return } if (gl.isPresenting) { const s = gl.getSession(); s.addEventListener('end', () => { location.href = link }, {once: true}); s.end() } else open(link, '_blank', 'noopener') }
// 놓인 자리(stage)의 안쪽 좌표로 몸을 옮긴다
const inv = new THREE.Matrix4(), v3 = new THREE.Vector3(), qi = new THREE.Quaternion(), local = {head: new Float32Array(7), hands: [null, null], ray: [null, null], from: [null, null], press: [null, null]}, buf = [new Float32Array(175), new Float32Array(175)]
function within(body) {
  if (!body.touch && stage.matrixWorld.equals(IDENT)) return body; inv.copy(stage.matrixWorld).invert(); qi.copy(stage.quaternion).invert(); const Q = [qi.x, qi.y, qi.z, qi.w], put = (a, o, to) => { v3.set(a[o], a[o+1], a[o+2]).applyMatrix4(inv); to[o] = v3.x; to[o+1] = v3.y; to[o+2] = v3.z; const q = mul(Q, [a[o+3], a[o+4], a[o+5], a[o+6]]); to[o+3] = q[0]; to[o+4] = q[1]; to[o+5] = q[2]; to[o+6] = q[3] }
  put(body.head, 0, local.head); for (const k of [0, 1]) { local.hands[k] = null; if (body.hands[k]) { for (let j = 0; j < 25; j++) put(body.hands[k], j*7, buf[k]); const h = local.hands[k] = buf[k], c = stage.scale.x; if (c < .99) { const g = [h[63], h[64], h[65]]; for (let j = 0; j < 25; j++) for (let i = 0; i < 3; i++) h[j*7+i] = g[i]+(h[j*7+i]-g[i])*c } } local.press[k] = body.press?.[k]; local.ray[k] = body.ray?.[k] ? spin(Q, body.ray[k]) : null; local.from[k] = body.from?.[k] ? v3.set(...body.from[k]).applyMatrix4(inv).toArray() : null } local.pulse = body.pulse; local.touch = body.touch; if (body.touch) local.press[1] = local.hands[1] ? phone.finger.press(play.state, local.from[1], local.ray[1], play.place !== 'top' ? play.bead : play.top.n < 0 ? play.sunDir.map((v, i) => local.from[1][i]+v*100) : null, plan.stops.length ? play.tower : null) : phone.finger.press('', [0, 0, 0], [0, 0, -1]); return local
}
const IDENT = new THREE.Matrix4(), eye = new THREE.Vector3()
function draw(world, dt) {
  stage.updateMatrixWorld(); const body = within(world); play.frame(dt, body); const top = play.place === 'top'; if (!top) shade.update(renderer, shared.uSunDir.value, still || fresh ? 11 : 3)
  renderer.setClearColor(0, top ? 1 : 0); veil.material.opacity = play.veil; veil.visible = play.veil > .003; veil.position.set(world.head[0], world.head[1], world.head[2]); cover.visible = !top && !!room?.stamp; if (set) set.show(!top && !gl.isPresenting && !phone, play); dim.visible = !top && !!(room || phone) && play.L?.night > .01; dim.material.opacity = .62*(play.L?.night || 0); dim.position.copy(veil.position)
  if (!gl.isPresenting) { camera.position.copy(veil.position); camera.quaternion.set(world.head[3], world.head[4], world.head[5], world.head[6]) } eye.set(body.head[0], body.head[1], body.head[2]); art.after(dt, eye, body, play, veil.position, stage.scale.x); if (aim) aim.frame(dt); sound.frame(play, body, dt); renderer.info.reset(); if (fresh) warm(); renderer.render(scene, camera)
}
// 남산과 큰 손까지 첫 칸에 한 번 그려 둔다. 깜깜해진 뒤에 처음 지으면 헤드셋이 그 순간 얼어붙는다
function warm() { fresh = false; const was = []; art.world.traverse(o => { was.push([o, o.visible]); o.visible = true }); const s = stage.scale.clone(); stage.scale.setScalar(1e-6); renderer.render(scene, camera); stage.scale.copy(s); for (const [o, v] of was) o.visible = v; stage.updateMatrixWorld(true) }
function size() { if (gl.isPresenting) return; const w = innerWidth, h = innerHeight; renderer.setPixelRatio(still ? 1 : Math.min(2, devicePixelRatio)*fine); renderer.setSize(w, h, false); camera.aspect = w/h; camera.fov = +opt.get('fov') || (phone?.video ? phone.fov(w, h) : w < h ? 78 : 66); camera.updateProjectionMatrix() }
size(); addEventListener('resize', size)
function loop(now, frame) {
  const gone = last ? (now-last)/1000 : .014, dt = Math.min(.05, gone); last = now
  if (phone?.video) { if (gone < .5) slow(gone); // 다른 앱에 다녀온 틈은 느린 것이 아니다
    if (play.top?.tip && !phone.tipped) { phone.tipped = true; phone.goal = [phone.face, -.10] } const b = phone.tilt(dt, camera); point(b.ray[1] ? [b.from[1], b.ray[1]] : null); draw(b, dt); return }
  if (!gl.isPresenting) { if (!document.hidden && !busy) { if (gone < .5) slow(gone); if (play.state === 'keep' && play.st > 9) again(); window.tick(dt) } return }
  const ref = gl.getReferenceSpace(), session = gl.getSession(); if (!frame || !ref || session.visibilityState === 'hidden') return
  if (phone) { const b = phone.read(frame, ref, session); if (!b) return; if (!spot) { reticle(phone.hit); phone.dry = phone.hit ? 0 : phone.dry+Math.min(.5, gone); if (phone.finger.live && phone.last) phone.asked = phone.last; const [dir, from] = phone.asked || []; if (phone.asked && phone.hit) { const d = [phone.hit[0]-b.head[0], 0, phone.hit[2]-b.head[2]]; land(put(phone.hit, Math.atan2(-d[0], -d[2]), MODEL)) } else if (phone.asked && dir[1] > -.12) phone.asked = null; else if (phone.asked && (!phone.source || phone.dry > 2.5)) land(spotOf(from, dir, 0, MODEL)); if (!spot) wait(phone.asked) } draw(b, dt); return }
  const body = wearer.read(frame, ref, session, dt); if (!body) return; if (room && play.place === 'room') { const was = room.stamp; room.read(frame, ref); if (room.stamp !== was) { cover.geometry.dispose(); cover.geometry = room.cover() || new THREE.BufferGeometry() } }
  if (shifted) { shifted = false; if (play.place === 'room') settle(body); else { laid = null; stand(body.head) } } draw(body, dt)
}
function again() { play.begin(); pilot.reset(); clock = 0 }
function settle(body) { const f = spin(body.head.subarray(3, 7), [0, 0, -1]), yaw = Math.atan2(-f[0], -f[2]), p = room?.place(body.head[0], body.head[2], yaw) || {x: body.head[0], z: body.head[2], yaw, y: 0}; stage.position.set(p.x, p.y || 0, p.z); stage.rotation.y = p.yaw; stage.updateMatrixWorld(true) }
// ---------- 휴대폰 ----------
// 카메라에 비친 바닥을 누르면 그 자리에 도시가 놓인다
function point(ray) { if (spot) return; const q = phone.q || [0, 0, 0, 1], at = spin(q, [0, 0, -1]), p = spotOf([0, 1.4, 0], at, 0, [0, 0, 0]); reticle(at[1] < -.12 ? [p.x, 0, p.z] : null); if (ray && ray[1][1] < -.08) land(spotOf(ray[0], ray[1], 0, MODEL)) }
function land(s) { spot = s; reticle(null); wait(false); phone.asked = null; phone.finger.up(phone.finger.id, false); phone.finger.left = 0; say(''); phone.out.pulse(1, .8, 50) }
function lay(s) { stage.position.set(s.x, s.y, s.z); stage.rotation.y = s.yaw; stage.scale.setScalar(s.scale || 1); stage.updateMatrixWorld(true) }
function reticle(p) {
  if (!aim) { if (!p) return; aim = new THREE.Mesh(new THREE.PlaneGeometry(.5, .5).rotateX(-Math.PI/2), new THREE.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, uniforms: {uT: {value: 0}, uOn: {value: 0}}, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'precision highp float;uniform float uT,uOn;varying vec2 v;void main(){float r=length(v),w=fwidth(r);float a=smoothstep(.035+w,.025,abs(r-.62-.05*sin(uT*2.6)))+exp(-r*r*40.);gl_FragColor=vec4(1.,.80,.50,a*uOn);}'})); aim.renderOrder = 20; aim.frame = dt => { const u = aim.material.uniforms; u.uT.value += dt; u.uOn.value += ((aim.want ? 1 : 0)-u.uOn.value)*Math.min(1, dt*8); aim.visible = u.uOn.value > .01 }; scene.add(aim) }
  aim.want = !!p; if (p) aim.position.set(...p)
}
// 도시 안에 설 때는 지금 머리가 있는 자리가 전망대다. 돌아오면 놓았던 바닥으로 되돌린다
let laid = null
function move(to) { const h = (wearer || phone)?.out.head; if (!h) return; if (to === 'top') { laid = {x: stage.position.x, y: stage.position.y, z: stage.position.z, yaw: stage.rotation.y, scale: stage.scale.x}; if (phone) { phone.face = phone.drag[0]; phone.goal = [phone.face, .06]; phone.tipped = false } stand(h, phone ? undefined : laid.yaw) } else { if (phone) phone.goal = [phone.face, -.75]; if (laid) lay(laid); else if (wearer) settle(wearer.out) } }
function stand(h, yaw) { const f = spin(h.subarray(3, 7), [0, 0, -1]); lay({x: h[0], y: h[1]-1.6, z: h[2], yaw: yaw ?? Math.atan2(-f[0], -f[2]), scale: 1}) }
function slow(gone) {
  tally.sum += gone; if (++tally.n < (fine === 1 ? 24 : 60)) return; const hz = tally.n/tally.sum; window.hz = hz; tally = {sum: 0, n: 0}; if (hz < 42) shade.resize(1024, 800)
  const want = Math.min(1, Math.max(phone ? .5 : .62, fine*(hz < 24 ? .7 : hz < 42 ? .86 : hz > 57 ? 1.04 : 1))); if (Math.abs(want-fine) > .02) { fine = want; renderer.setPixelRatio(Math.min(2, devicePixelRatio)*fine); renderer.setSize(innerWidth, innerHeight, false) }
}
function leave() { phone?.close(); busy = shifted = false; wait(false); phone = room = wearer = spot = laid = null; if (aim) aim.want = false; cover.visible = false; document.body.classList.remove('cam', 'ar'); $('.go').classList.remove('on'); lay({x: 0, y: 0, z: 0, yaw: 0, scale: 1}); build(false); again(); say(held ? words.tap : ''); requestAnimationFrame(size) }
async function enter(e) {
  sound.start(); if (!window.ready || busy || gl.isPresenting || e?.target?.closest?.('a')) return
  if (phone) { if (phone.lost) phone.see().then(phone.back, phone.gone); return } const mode = await way; if (busy) return; if (held) return handheld(mode); if (!mode) return; busy = true; const session = await ask(navigator.xr, mode).catch(() => null); if (!session) { busy = false; return }
  session.addEventListener('end', leave); wearer = new Wearer(raw.hand); room = mode === 'immersive-ar' ? new Room() : null; gl.setFoveation(.6); session.updateTargetFrameRate?.(72)?.catch?.(() => {}); build(true)
  // 헤드셋에서 가운데를 다시 맞추면 도시도 새 앞자리로 따라온다
  try { await gl.setSession(session); fresh = true; gl.getReferenceSpace()?.addEventListener?.('reset', () => { room?.parts.clear(); shifted = true }) } catch (e) { console.warn(e); session.end().catch(() => {}) }
}
async function handheld(mode) {
  busy = true; say(''); wait(true); sound.at('touch', [0, 1.3, -.6], 1); const p = new Phone(raw.hand); let over = false; $('.go').classList.remove('on')
  const session = mode === 'immersive-ar' ? await ask(navigator.xr, mode, true).catch(() => null) : null
  try {
    if (session) { session.addEventListener('end', () => { over = true; leave() }); phone = p; document.body.classList.add('ar'); build(false, true); await gl.setSession(session); await p.attach(session, () => gl.getReferenceSpace()); if (!over && !session.domOverlayState) { art.paper = true; art.card.mesh.scale.setScalar(2.2) } } // 화면 위에 단추를 못 얹는 기기에는 종이를 세운다
    else { p.back = () => say(spot ? '' : words.floor); p.gone = () => say(words.camera); await p.open($('video')); phone = p; document.body.classList.add('cam'); build(false, true); size() }
    if (over) return; spot = null; fresh = true; say(words.floor)
  } catch (e) { if (over) return; console.warn(e); if (session) await session.end().catch(() => {}); p.close(); phone = null; document.body.classList.remove('cam', 'ar'); say(words.camera) } finally { busy = false; wait(false) }
}
build(false); Object.assign(window, {renderer, scene, camera, shared, THREE, sound, plan, room: () => room, again})
window.tick = (dt, show = true) => { clock += dt; window.now = clock; const b = pilot.body(play, clock, dt); if (show) draw(b, dt); else play.frame(dt, b); return {state: play.state, st: play.st, time: play.time, stops: plan.stops.length} }
if (!still) renderer.setAnimationLoop(loop)
window.ready = true; wait(false); if (held && !still) say(words.tap)
