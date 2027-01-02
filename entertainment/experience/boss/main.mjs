// 여는 곳. 헤드셋이면 첫 손짓(집기나 누르기)이 곧 시작이고, 다른 기기에서는 같은 체험을 혼자 도는 몸으로 보여 준다.
import * as THREE from './three.module.js'
import {Play} from './play.mjs'
import {load, dress, ownSky} from './art.mjs'
import {Pilot} from './pilot.mjs'
import {Finger} from './finger.mjs'
import {Sound} from './sound.mjs'
import {WORDS} from './words.mjs'
import {Wearer, Room, modeFor, ask} from './xr.mjs'
import {Pace, LEAN} from './logic/pace.mjs'
import {shared} from './view/glsl.mjs'
import {mirror} from './view/mirror.mjs'
import {visor} from './view/visor.mjs'
const opt = new URLSearchParams(location.search), still = opt.has('still')
const canvas = document.querySelector('canvas'), renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'}), gl = renderer.xr
gl.enabled = true; gl.setReferenceSpaceType('local-floor'); renderer.setClearColor(0, 0); renderer.info.autoReset = false
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(80, 1, .03, 700), world = new THREE.Group(); world.matrixAutoUpdate = false; scene.add(world)
const veil = new THREE.Mesh(new THREE.SphereGeometry(.4, 16, 10), new THREE.MeshBasicMaterial({color: 0, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, opacity: 0})); veil.renderOrder = 999; veil.frustumCulled = false; scene.add(veil)
const cover = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({colorWrite: false, side: THREE.DoubleSide})); cover.renderOrder = -20; cover.frustumCulled = false; cover.visible = false; scene.add(cover)
const finger = new Finger(); let play, art, pilot, wearer = null, room = null, pace = new Pace(), used = 0, last = 0, clock = 0, fresh = true, busy = false, making = 0
let sound = {start() {}, rest() {}, at() {}, frame() {}}; if (!still) try { sound = new Sound() } catch { /* 소리를 낼 수 없는 브라우저에서는 소리 없이 간다 */ }
const glass = mirror(), face = visor(), turn = new THREE.Quaternion(), eye = new THREE.Vector3(); let frames = 0
const way = still ? Promise.resolve(null) : modeFor(navigator.xr), coming = load(renderer), fog = new THREE.Color()
// 맨 아래 한 줄. 항구가 떠오를 때와 끝난 방에서는 헤드셋 이야기를 하고, 부수는 동안에는 한 번 눌러 볼 때까지만 말을 건다
const line = document.querySelector('p'); let said = '', soon = 0, dead = false
function say(what) { if (what === said) return; clearTimeout(soon); if (what) soon = setTimeout(() => { line.textContent = WORDS[what] || line.dataset[what]; line.classList.add('on') }, said ? 550 : 0); said = what; line.classList.remove('on') }
// 보이지 않는 동안에는 소리도 쉰다. 헤드셋 안에서는 쪽이 가려져도 장면이 보이고, 다른 앱으로 넘어가면 장면까지 숨는다
const quiet = () => sound.rest(gl.isPresenting ? gl.getSession()?.visibilityState === 'hidden' : document.hidden)
// 그림을 받는 동안의 첫 집기도 받는다. 손을 뗄 때(click)라야 브라우저가 손님의 허락으로 친다
if (!still) { addEventListener('click', enter); addEventListener('pointerup', () => sound.start()); addEventListener('visibilitychange', quiet) } // 꾹 눌렀다 뗀 손길에는 click이 오지 않는 휴대폰이 있다
// 그림을 다 못 받았거나 휴대폰이 메모리를 거둬 가 그림판이 꺼지면, 까만 화면 대신 다시 불러오는 길을 보인다
const fail = () => { if (dead) return; dead = true; renderer.setAnimationLoop(null); say('fail'); document.body.classList.add('flat'); removeEventListener('click', enter); addEventListener('click', () => location.reload()) }
coming.catch(fail); canvas.addEventListener('webglcontextlost', fail)
const raw = await coming, mode = await way
const level = {place: () => ({x: 0, z: 0, yaw: 0})} // 혼자 도는 몸은 항구가 제 앞에 반듯하다고 여기고 움직인다. 시작하는 순간의 숨결만큼 어긋나면 끝에 들여다보는 배가 화면 가운데를 벗어난다
// 무대를 새로 짓는다. 셰이더는 한꺼번에 지어 다 될 때까지 기다리고, 앞 무대의 것은 그다음에 치운다. 먼저 치우면 헤드셋에 들어가는 순간 똑같은 것을 처음부터 다시 짓느라 멎는다
async function stage(real, hooks = level) {
  making++; const old = art && [art.dim, ...world.children]; if (art) scene.remove(art.dim); world.clear()
  art = dress(raw, {real, glass, face}); scene.add(art.dim); play = new Play({world, art, sound, hooks}); pilot = new Pilot(raw.hand); pilot.finger = finger; finger.clear(); clock = 0; fresh = true; Object.assign(window, {play, art, pilot})
  renderer.compile(scene, camera); while (renderer.info.programs.some(p => !p.isReady())) await new Promise(r => setTimeout(r, 16))
  const sheets = o => [o.material].flat().flatMap(m => Object.values(m?.uniforms || {})).map(u => u.value).filter(v => v?.isDataTexture), kept = new Set(); world.traverse(o => { for (const t of sheets(o)) kept.add(t) })
  for (const top of old || []) top.traverse(o => { o.geometry?.dispose(); for (const t of sheets(o)) if (!kept.has(t)) t.dispose(); for (const m of [o.material].flat()) m?.dispose() })
  making--
}
// 모형과 그림을 그래픽카드에 올려 두려고 첫 칸에 크기 0으로 모두 한 번 그린다. 깜깜해진 뒤에 처음 올리면 헤드셋이 그 순간 얼어붙는다
function warm() {
  const all = [], at = world.matrix.clone(); world.traverse(o => { all.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false })
  world.matrix.makeScale(0, 0, 0); world.matrixWorldNeedsUpdate = true; renderer.render(scene, camera)
  for (const [o, seen, cull] of all) { o.visible = seen; o.frustumCulled = cull } world.matrix.copy(at); world.matrixWorldNeedsUpdate = true; fresh = false
}
function draw(body, dt) {
  play.frame(dt, body); if (fresh) warm()
  const deck = play.act !== 'floor', bright = play.flash > play.veil, cloud = Math.max(play.veil, play.flash); renderer.setClearColor(fog.copy(shared.uFogColor.value).multiplyScalar(1+shared.uFlash.value*22), deck ? 1 : 0)
  veil.material.opacity = THREE.MathUtils.clamp(cloud, 0, 1); veil.material.color.setRGB(...(bright ? [.80, .745, .66] : [0, 0, 0])); veil.visible = cloud > .003; veil.position.set(...body.head.subarray(0, 3)); art.dim.position.copy(veil.position)
  art.dim.material.uniforms.uDim.value = deck ? 0 : play.dim; art.dim.visible = !deck && (play.dim > .003 || play.state === 'shade'); cover.visible = !deck && !!room?.stamp && !(play.state === 'dive' && play.dim > .9)
  if (!gl.isPresenting) { camera.position.set(...body.head.subarray(0, 3)); camera.quaternion.set(...body.head.subarray(3, 7)); const j = finger.shake(dt); if (j) { camera.translateX(j[0]*.006); camera.translateY(j[1]*.006); camera.rotateX(j[1]*.008); camera.rotateY(j[0]*.005); camera.rotateZ(j[2]*.005) } }
  sound.frame(play, body); renderer.info.reset()
  // 따로 그려 둘 그림 셋은 한 장에 몰지 않는다. 헤드셋이 끊기는지는 가장 무거운 한 장이 정한다. 물에 비친 항구와 거인의 유리에 비칠 나는 엇갈려 두 장에 한 번씩, 유리에 비칠 항구는 열여섯 장에 한 번, 거인의 얼굴이 크게 움직이는 동안에는 네 장에 한 번 물의 차례를 빌려 그린다
  const turnOf = frames++, first = play.glassy && !play.wasGlassy, wide = play.glassy && (first || turnOf%16 === 0 || (turnOf%4 === 0 && art.face.uniforms.uFarEye.value.distanceTo(play.glassAt) > .4))
  if (turnOf%2 === 0 && !wide) {
    const a = art, h = shared.uEye.value; h.y *= -1; eye.set(...body.head.subarray(0, 3)); turn.set(...body.head.subarray(3, 7))
    const ok = glass.draw(renderer, scene, world, eye, turn, [play.sea.mesh, a.rain.mesh, a.veil.mesh, a.beam.mesh, a.glare.mesh, a.dim, a.room.mesh, a.sleeves.mesh, a.toy.mesh, veil, cover, ...a.deckHands.map(o => o.mesh), ...(a.real ? a.myHands.map(o => o.mesh) : [])], gl.isPresenting ? {fov: 100, aspect: 1.1} : {fov: Math.min(100, camera.fov+8), aspect: camera.aspect})
    h.y *= -1; play.sea.uniforms.uGlass.value = ok ? 1 : 0
  }
  if (play.glassy) {
    const a = art, {city} = play.harbor, shown = city.visible
    if (wide) { city.visible = true; a.face.draw(renderer, world, play.glassAt, play.meAt, [play.harbor.top, play.sea.mesh, a.sky.mesh, a.puffs.mesh], true); city.visible = shown }
    if (first || turnOf%2 === 1) a.face.draw(renderer, world, play.glassAt, play.meAt, [a.me.mesh, a.cuffs.mesh, a.boat.mesh, ...a.deckHands.filter(o => o.mesh.visible).map(o => o.mesh), ...a.giantHands.map(o => o.mesh)], false)
  }
  play.wasGlassy = play.glassy
  renderer.render(scene, camera)
}
// 헤드셋이 아닌 화면에서는 그 기기의 촘촘함대로 그린다. 한 배로만 그리면 휴대폰에서 세 배로 늘어나 흐리다
function size() { if (gl.isPresenting) return; const w = innerWidth, h = innerHeight, fine = Math.min(devicePixelRatio || 1, 2.5, Math.max(1, Math.sqrt(4.2e6/(w*h)))); renderer.setPixelRatio(fine*LEAN[pace.step].flat); renderer.setSize(w, h, false); camera.aspect = w/h; camera.fov = +opt.get('fov') || (w < h ? 88 : 72); camera.updateProjectionMatrix(); finger.tan = Math.tan(camera.fov*Math.PI/360); finger.wide = w/h }
size(); addEventListener('resize', size)
const lean = () => { const l = LEAN[pace.step]; glass.size(l.glass); play.art.puffs.room = l.haze; play.art.veil.mesh.geometry.instanceCount = pace.step ? 500 : 1200; if (wearer) { gl.setFoveation(l.fovea); wearer.scale = l.scale } else size() }
function loop(now, frame) {
  if (making) return; const gone = last ? (now-last)/1000 : .014, dt = Math.min(.05, gone); last = now
  if (!gl.isPresenting) { if (!document.hidden) { if (play.state === 'rest' && (play.st > 7 || (play.st > 1 && finger.downs !== finger.seen))) { finger.seen = finger.downs; play.begin(Float32Array.of(...pilot.head.subarray(0, 3), 0, 0, 0, 1)) } // 마우스를 따라 돌아간 고개가 아니라 똑바로 선 몸 앞에 항구를 놓는다
      if (!busy && pace.beat(gone, 60, used, 30)) lean(); const t = performance.now(); window.tick(dt); used = (performance.now()-t)/1000; say(play.state === 'rage' ? finger.used ? '' : 'touch' : ['wait', 'rise', 'shade', 'rest'].includes(play.state) ? 'headset' : '') } return }
  const ref = gl.getReferenceSpace(), session = gl.getSession(); if (!frame || !ref || session.visibilityState === 'hidden') { wearer?.skip(gone); return }
  if (gone > dt) wearer.skip(gone-dt)
  if (session.visibilityState === 'visible' && play.state !== 'wait' && pace.beat(gone, session.frameRate || 72, used)) lean()
  const body = wearer.read(frame, ref, session, dt); if (!body) return
  if (room && play.act === 'floor') { const was = room.stamp; room.read(frame, ref); if (room.stamp !== was) { const g = room.cover(); cover.geometry.dispose(); cover.geometry = g || new THREE.BufferGeometry() } }
  const t = performance.now(); draw(body, dt); used = (performance.now()-t)/1000
}
async function enter() {
  sound.start(); if (busy || gl.isPresenting) return
  busy = true; const mode = await way, session = mode && await ask(navigator.xr, mode).catch(() => null); if (!session) { busy = false; return } if (session.interactionMode === 'screen-space') { busy = false; removeEventListener('click', enter); session.end(); return }
  let on = false, over = false; session.addEventListener('visibilitychange', quiet); session.addEventListener('end', () => { busy = false; over = true; sound.rest(document.hidden); if (!on) return; room = wearer = null; cover.visible = false; glass.size(1); pace = new Pace(); stage(false); requestAnimationFrame(size) })
  const raw = await coming.catch(() => null); if (over) return; if (!raw) { session.end(); return }
  on = true
  wearer = new Wearer(raw.hand); room = mode === 'immersive-ar' ? new Room() : null; pace = new Pace(); lean(); session.updateTargetFrameRate?.(72)?.catch?.(() => {})
  await stage(!!room, room ? {ready: st => st > .3 && (room.walls.length > 2 || st > 1.6), place: (x, z, yaw) => room.place(x, z, yaw), dark: m => { ownSky(art, room.sky(new THREE.Matrix4().makeScale(1/59, 1/59, 1/59).multiply(m.clone().invert()))); const b = new THREE.Box3(); room.walls.forEach(w => b.union(w.box)); art.dim.material.uniforms.uBox.value.set(...(b.isEmpty() ? [-2.1, 2.1, -2.7, 2.7] : [b.min.x, b.max.x, b.min.z, b.max.z])); fresh = true }} : {}); if (over) return
  await gl.setSession(session); fresh = true
}
if (!play) await stage(false); document.body.classList.toggle('flat', !mode && !still)
if (!still) finger.listen(canvas)
Object.assign(window, {renderer, scene, camera, shared, THREE, sound, finger, room: () => room, pace: () => pace.step})
// 시험과 촬영은 시계를 밖에서 한 칸씩 돌린다
window.tick = (dt, show = true) => { clock += dt; window.now = clock; const b = pilot.body(play, clock, dt); b.pulse = finger.feel; if (show) draw(b, dt); else play.frame(dt, b); return {state: play.state, st: play.st, t: play.t, T: play.T, share: play.ruin.share()} }
if (!still && !dead) renderer.setAnimationLoop(loop)
document.body.classList.toggle('still', still); requestAnimationFrame(() => document.body.classList.add('on')) // 제목은 항구가 떠오르면 물러난다
window.ready = true
