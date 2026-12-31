// 화면에 놓을 것을 모은다. 구운 그림과 묶음은 모두 bake/에서 나온다.
import * as THREE from './three.module.js'
import {Ruin} from './logic/ruin.mjs'
import {ground} from './logic/port.mjs'
import {BONES} from './logic/body.mjs'
import {pieces} from './view/harbor.mjs'
import {sea} from './view/sea.mjs'
import {puffs} from './view/puffs.mjs'
import {rain, beam, crowd} from './view/weather.mjs'
import {skin, unpack, oneHand, sleeves} from './view/skin.mjs'
import {thing, shape, openFloor} from './view/thing.mjs'
import {halo, glare} from './view/halo.mjs'
import {rotor} from './view/rotor.mjs'
// 한 번 못 받은 파일은 조금 쉬었다 다시 받는다
const again = async (get, left = 3) => { for (;;) try { return await get() } catch (e) { if (!--left) throw e; await new Promise(ok => setTimeout(ok, 350)) } }
const paint = async (name, gl) => {
  const t = await again(() => new THREE.TextureLoader().loadAsync('assets/'+name+'.webp')); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; gl.initTexture(t); return t
}
export async function load(gl) {
  const bin = n => again(() => unpack('assets/'+n+'.bin')), maps = ['port-albedo', 'port-glow', 'boat-albedo', 'boat-glow', 'heli-albedo', 'heli-glow', 'room-albedo', 'room-glow']
  const [hand, port, boat, heli, room, body, small, folk, ...m] = await Promise.all([...['hand', 'port', 'boat', 'heli', 'room', 'body', 'small', 'folk'].map(bin), ...maps.map(n => paint(n, gl))])
  return {hand, port, boat, heli, room, body, small, folk, map: Object.fromEntries(maps.map((n, i) => [n, m[i]]))}
}
// real: 진짜 방이 보이는 기기. 손은 깊이와 불빛만 남기고 시험용 방은 그리지 않는다. room: 읽어 낸 진짜 방
export function dress(raw, {real = false} = {}) {
  const {hand, map} = raw, pair = look => ['left', 'right'].map(s => skin(oneHand(hand, s), 25, {look})), roomShape = shape(raw.room), both = {side: THREE.DoubleSide}
  const sky = openFloor(thing(roomShape, {map: map['room-albedo'], look: 'sky', ...both}), roomShape), show = real ? {mesh: new THREE.Group()} : openFloor(thing(roomShape, {map: map['room-albedo'], glow: map['room-glow'], top: 2, look: 'room', ...both}), roomShape)
  sky.mesh.clear(); show.at?.makeScale(59, 59, 59); sky.uniforms.uMoon.value.set(0, 82, 146) // 2막의 바닥은 바다다
  // 진짜 방의 불을 낮추는 검은 막. 항구보다 먼저 그려 방만 어두워진다
  const dim = new THREE.Mesh(new THREE.SphereGeometry(.5, 16, 10), new THREE.ShaderMaterial({side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, uniforms: {uDim: {value: 0}},
    vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uDim;void main(){gl_FragColor=vec4(0.,0.,0.,uDim);}'})); dim.renderOrder = -8; dim.frustumCulled = false
  const moon = thing(new THREE.PlaneGeometry(1.7, 1.5), {tint: [.8, .8, .8], look: 'moon', ...both}); moon.mesh.visible = false; sky.mesh.add(moon.mesh)
  return {hand, dim, ruin: new Ruin(raw.port, ground), harbor: r => pieces(r, {...raw.port, map: map['port-albedo'], glow: map['port-glow']}), sea, crowd: c => crowd(c, shape(raw.folk)), puffs: puffs(), rain: rain(), beam: beam(), halo: halo(), glare: glare(), rotor: rotor(),
    boat: thing(shape(raw.boat), {map: map['boat-albedo'], glow: map['boat-glow'], ...both}), heli: thing(shape(raw.heli), {map: map['heli-albedo'], glow: map['heli-glow']}), sky, moon, room: show, giant: skin(raw.body, BONES.length), tiny: skin(raw.small, BONES.length, {look: 'tiny'}),
    giantHands: pair('hand'), tinyHands: pair('glove'), myHands: pair(real ? 'ghost' : 'skin'), deckHands: pair('glove'), sleeves: skin(sleeves(raw.body), BONES.length, {look: 'tiny', side: THREE.DoubleSide}), real, tanks: [[68, 14], [88, 14], [68, 35], [88, 35]].map(([x, z]) => ({x, z}))}
}
// 읽어 낸 진짜 방을 2막의 하늘로 바꿔 끼운다
export function ownSky(art, found) {
  if (!found) return
  const own = thing(found.geo, {look: 'sky', side: THREE.DoubleSide}); art.sky.mesh.geometry.dispose(); art.sky.mesh.material.dispose(); art.sky.mesh.geometry = found.geo; art.sky.mesh.material = own.mat; own.uniforms.uAt.value = art.sky.at; own.uniforms.uMoon.value.copy(found.moon).multiplyScalar(59)
  art.moon.mesh.visible = found.pane; art.moon.uniforms.uAt.value.makeTranslation(...found.moon.toArray()).premultiply(new THREE.Matrix4().makeScale(59, 59, 59))
}
