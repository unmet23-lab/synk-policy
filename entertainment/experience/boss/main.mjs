// 여는 곳. 헤드셋이면 첫 손짓(집기나 누르기)이 곧 시작이고, 다른 기기에서는 같은 체험을 혼자 도는 몸으로 보여 준다.
import * as THREE from './three.module.js'
import {Play} from './play.mjs'
import {load, dress, ownSky} from './art.mjs'
import {Pilot} from './pilot.mjs'
import {Sound} from './sound.mjs'
import {Wearer, Room, modeFor, ask} from './xr.mjs'
import {shared} from './view/glsl.mjs'
const opt = new URLSearchParams(location.search), still = opt.has('still')
const canvas = document.querySelector('canvas'), renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'}), gl = renderer.xr
gl.enabled = true; gl.setReferenceSpaceType('local-floor'); renderer.setClearColor(0, 0); renderer.info.autoReset = false
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(80, 1, .03, 700), world = new THREE.Group(); world.matrixAutoUpdate = false; scene.add(world)
const veil = new THREE.Mesh(new THREE.SphereGeometry(.4, 16, 10), new THREE.MeshBasicMaterial({color: 0, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, opacity: 0})); veil.renderOrder = 999; veil.frustumCulled = false; scene.add(veil)
const cover = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({colorWrite: false, side: THREE.DoubleSide})); cover.renderOrder = -20; cover.frustumCulled = false; cover.visible = false; scene.add(cover)
let play, art, pilot, wearer = null, room = null, last = 0, clock = 0, fresh = true, busy = false
let sound = {start() {}, at() {}, frame() {}}; if (!still) try { sound = new Sound() } catch { /* 소리를 낼 수 없는 브라우저에서는 소리 없이 간다 */ }
const way = still ? Promise.resolve(null) : modeFor(navigator.xr), coming = load(renderer), fog = new THREE.Color()
// 그림을 받는 동안의 첫 집기도 받는다. 손을 뗄 때(click)라야 브라우저가 손님의 허락으로 친다
if (!still) addEventListener('click', enter)
coming.catch(() => { document.querySelector('p').textContent = '화면을 다 불러오지 못했어요. 한 번 더 누르면 다시 불러와요'; document.body.classList.add('flat'); removeEventListener('click', enter); addEventListener('click', () => location.reload()) })
const raw = await coming, mode = await way
function stage(real, hooks = {}) {
  if (art) { scene.remove(art.dim); art.dim.geometry.dispose(); art.dim.material.dispose()
    world.traverse(o => { o.geometry?.dispose(); for (const u of Object.values(o.material?.uniforms || {})) if (u.value?.isDataTexture) u.value.dispose(); o.material?.dispose() }); world.clear() }
  art = dress(raw, {real}); scene.add(art.dim); play = new Play({world, art, sound, hooks}); pilot = new Pilot(raw.hand); clock = 0; fresh = true; Object.assign(window, {play, art, pilot})
}
// 2막의 비와 거인까지 첫 칸에 크기 0으로 한 번 그려 둔다. 깜깜해진 뒤에 처음 지으면 헤드셋이 그 순간 얼어붙는다
function warm() {
  const all = [], at = world.matrix.clone(); world.traverse(o => { all.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false })
  world.matrix.makeScale(0, 0, 0); world.matrixWorldNeedsUpdate = true; renderer.render(scene, camera)
  for (const [o, seen, cull] of all) { o.visible = seen; o.frustumCulled = cull } world.matrix.copy(at); world.matrixWorldNeedsUpdate = true; fresh = false
}
function draw(body, dt) {
  play.frame(dt, body); if (fresh) warm()
  const deck = play.act !== 'floor'; renderer.setClearColor(fog.copy(shared.uFogColor.value).multiplyScalar(1+shared.uFlash.value*22), deck ? 1 : 0)
  veil.material.opacity = THREE.MathUtils.clamp(play.veil, 0, 1); veil.visible = play.veil > .003; veil.position.set(...body.head.subarray(0, 3)); art.dim.position.copy(veil.position)
  art.dim.material.uniforms.uDim.value = deck ? 0 : play.dim; art.dim.visible = !deck && play.dim > .003; cover.visible = !deck && !!room?.stamp
  if (!gl.isPresenting) { camera.position.set(...body.head.subarray(0, 3)); camera.quaternion.set(...body.head.subarray(3, 7)) }
  sound.frame(play, body); renderer.info.reset(); renderer.render(scene, camera)
}
function size() { if (gl.isPresenting) return; const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w/h; camera.fov = +opt.get('fov') || (w < h ? 88 : 72); camera.updateProjectionMatrix() }
size(); addEventListener('resize', size)
function loop(now, frame) {
  const gone = last ? (now-last)/1000 : .014, dt = Math.min(.05, gone); last = now
  if (!gl.isPresenting) { if (!document.hidden) { if (play.state === 'rest' && play.st > 7) play.begin(pilot.head); window.tick(dt) } return }
  const ref = gl.getReferenceSpace(), session = gl.getSession(); if (!frame || !ref || session.visibilityState === 'hidden') { wearer?.skip(gone); return }
  if (gone > dt) wearer.skip(gone-dt)
  const body = wearer.read(frame, ref, session, dt); if (!body) return
  if (room && play.act === 'floor') { const was = room.stamp; room.read(frame, ref); if (room.stamp !== was) { const g = room.cover(); cover.geometry.dispose(); cover.geometry = g || new THREE.BufferGeometry() } }
  draw(body, dt)
}
async function enter() {
  sound.start(); if (busy || gl.isPresenting) return
  busy = true; const mode = await way, session = mode && await ask(navigator.xr, mode).catch(() => null); if (!session) { busy = false; return }
  let on = false, over = false; session.addEventListener('end', () => { busy = false; over = true; if (!on) return; room = wearer = null; cover.visible = false; stage(false); requestAnimationFrame(size) })
  const raw = await coming.catch(() => null); if (over) return; if (!raw) { session.end(); return }
  on = true
  wearer = new Wearer(raw.hand); room = mode === 'immersive-ar' ? new Room() : null; gl.setFoveation(.7); session.updateTargetFrameRate?.(72)?.catch?.(() => {})
  stage(!!room, room ? {ready: st => st > .3 && (room.walls.length > 2 || st > 1.6), place: (x, z, yaw) => room.place(x, z, yaw), dark: m => ownSky(art, room.sky(new THREE.Matrix4().makeScale(1/59, 1/59, 1/59).multiply(m.clone().invert())))} : {})
  await gl.setSession(session); fresh = true
}
if (!play) stage(false); document.body.classList.toggle('flat', !mode && !still)
Object.assign(window, {renderer, scene, camera, shared, THREE, sound, room: () => room})
// 시험과 촬영은 시계를 밖에서 한 칸씩 돌린다
window.tick = (dt, show = true) => { clock += dt; window.now = clock; const b = pilot.body(play, clock, dt); if (show) draw(b, dt); else play.frame(dt, b); return {state: play.state, st: play.st, t: play.t, T: play.T, share: play.ruin.share()} }
if (!still) renderer.setAnimationLoop(loop)
window.ready = true
