// 화면에 서는 것을 모두 한자리에 짓는다.
import * as THREE from './three.module.js'
import {loadCity, cityMesh} from './view/city.mjs'
import {shared} from './view/glsl.mjs'
import {Shade} from './view/shade.mjs'
import {Sun} from './view/sun.mjs'
import {Route} from './view/route.mjs'
import {Label, part} from './view/label.mjs'
import {Hand, unpack, loadSkin} from './view/hand.mjs'
import {Doll} from './view/doll.mjs'
import {Card} from './view/card.mjs'
import {loadTop, Top} from './view/top.mjs'
import {K, MODEL, FACE, toRoom} from './play.mjs'
import {shape, SHAPES} from './logic/poses.mjs'
const clamp01 = v => Math.min(1, Math.max(0, v))
export async function gather(max, light = false) { const top = loadTop('assets/', light ? Math.min(4096, max) : max); top.catch(() => {}); const [city, hand, skin, thin] = await Promise.all([loadCity('assets/', light ? 2048 : 4096), unpack('assets/hand-skin.bin'), loadSkin('assets/'), !light && globalThis.navigator?.xr ? unpack('assets/hand.bin').catch(() => null) : null]); return {city, hand, skin, thin, top: await top} }
export function dress(raw, words, {real = false, touch = false, sharp = 1} = {}) {
  const {city, hand, skin, thin} = raw, room = new THREE.Group(), model = new THREE.Group(), mesh = cityMesh(city); model.scale.setScalar(K); model.position.set(...MODEL); model.add(mesh.group); room.add(model); const route = new Route(); model.add(route.group); const sun = new Sun(); room.add(sun.group)
  const near = city.head.marks.namsan, foot = [near[0], city.ground(near[0], near[2]), near[2]], tower = toRoom(foot)
  // 짚은 곳의 고리와 남산의 등불
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1).rotateX(-Math.PI/2), new THREE.ShaderMaterial({uniforms: {uF: {value: 0}, uTime: {value: 0}}, transparent: true, depthWrite: false, depthTest: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'precision highp float;uniform float uF,uTime;varying vec2 vUv;void main(){float r=length(vUv),R=mix(.86,.16,uF);float w=fwidth(r);float a=smoothstep(.045+w,.03,abs(r-R))*.95+exp(-r*r*22.)*(.25+.6*uF);gl_FragColor=vec4(1.,.74,.36,a);}'})); ring.renderOrder = 8; ring.visible = false; model.add(ring)
  const beacon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({uniforms: {uOn: {value: 0}}, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: 'varying vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*(modelViewMatrix*vec4(0.,0.,0.,1.)+vec4(position.xy*.34*length(modelMatrix[0].xyz),0.,0.));}', fragmentShader: 'precision highp float;uniform float uOn;varying vec2 vUv;void main(){float r=length(vUv),g=exp(-r*7.)*.8+exp(-r*r*120.);g*=smoothstep(1.,.5,r)*uOn;gl_FragColor=vec4(vec3(1.,.56,.24)*g,g);}'})); beacon.position.set(tower[0], tower[1]+.112, tower[2]); beacon.renderOrder = 9; beacon.frustumCulled = false; room.add(beacon)
  const labels = Array.from({length: 4}, () => new Label(.30)), ask = new Label(.30); for (const l of [...labels, ask]) { l.want = 0; l.left = 0; l.at = [0, 1, -1]; room.add(l.mesh) }
  const doll = new Doll(); room.add(doll.group); const card = new Card(words); room.add(card.group)
  const top = new Top(raw.top, city); top.group.rotation.y = FACE; top.group.visible = false
  const hands = ['left', 'right'].map(n => new Hand(real && thin || hand, n, real ? 'ghost' : 'flesh', skin)), giant = ['left', 'right'].map(n => { const h = new Hand(hand, n, 'giant', skin); h.mesh.visible = false; h.mesh.renderOrder = -6; return h })
  const M = new THREE.Matrix4(), A = new THREE.Matrix4(), v = new THREE.Vector3(), rests = giant.map(g => g.rest), idle = rests.map((r, k) => shape(r, SHAPES.pinch, k ? 1 : -1)), aim = rests.map((r, k) => shape(r, SHAPES.point, k ? 1 : -1))
  for (const l of [...labels, ask]) l.big = touch ? 1.5 : real ? 1 : 1.9; const world = new THREE.Group(); world.add(room, top.group, ...giant.map(g => g.mesh), ...hands.map(h => h.mesh)); let time = 0
  top.deck.rotation.y = -FACE; const art = {world, room, model, mesh, route, sun, ring, beacon, labels, ask, top, hands, giant, card, city, px: sharp, paper: !touch, doll: (body, on, dt) => { doll.frame(body, on, dt, [tower[0]+.0005, tower[1]+.1078, tower[2]+.0085]); doll.mat.uniforms.uGlow.value = on },
    // 하늘의 손: 해를 쥔 손과, 마지막에 내려오는 손끝
    sky(play, body) {
      if (play.place === 'top' && play.top) top.deck.children[0].material.uniforms.uSunDir.value.set(...play.sunDir)
      const t = play.top; for (const g of giant) g.mesh.visible = false; if (!t || play.place !== 'top') return; const d = play.sunDir, L = play.sky, tint = (g, haze) => { const u = g.u; u.uSunDir.value.set(...d); u.uSun.value.set(...L.sun).multiplyScalar(1.25); u.uSky.value.set(...L.low).lerp(v.set(...L.high), .35).multiplyScalar(1.35); u.uGround.value.set(...L.glow).multiplyScalar(.35).add(v.set(...L.amb).multiplyScalar(.6)); u.uFog.value.set(L.low[0]+L.glow[0]*.35, L.low[1]+L.glow[1]*.35, L.low[2]+L.glow[2]*.35, haze); }
      if (t.tip) { // 멀리서 가까이로 오는 동안 크기도 함께 줄어 하늘에서 본 크기가 이어진다
        const k = play.touched ? play.t2 ?? (play.t2 = t.side) : t.side, g = giant[k], f = t.tip.f, far = Math.exp(Math.log(2600)*(1-f)+Math.log(.78)*f), size = Math.exp(Math.log(5200)*(1-f)+Math.log(5.2)*f), at = play.tipAt, dir = v.set(at[0], at[1]-1.6, at[2]).normalize(), lift = (1-f)**1.5*.75, j = aim[k]; const o = [at[0]*f+dir.x*far*(1-f), at[1]*f+(1.6+far*(.28+lift))*(1-f), at[2]*f-far*(1-f)]
        M.makeTranslation(...o).multiply(A.makeRotationFromEuler(new THREE.Euler(-.62+.22*f, Math.PI+(k ? 1 : -1)*.62, (k ? 1 : -1)*.25, 'YXZ'))).multiply(A.makeScale(size, size, size)).multiply(A.makeTranslation(-j[63], -j[64]+.004, -j[65]-.005)); g.set(j, M); g.u.uSize.value = size; g.mesh.visible = true; tint(g, .55*(1-f)); g.u.uDeep.value = .2; g.u.uSun.value.setScalar(0); g.u.uSky.value.set(.06, .075, .13); g.u.uGround.value.set(.62, .36, .17).multiplyScalar(.7+.5*t.city); g.u.uBead.value.set(at[0], at[1]-.02, at[2]+.03, .10+.10*(play.touched ? 1 : 0)); g.u.uBeadC.value.set(1, .55, .24).multiplyScalar(f*(play.touched ? .30+.42*t.beat[1] : .14)); return
      }
      if (t.hand > .001) {
        const k = t.side, g = giant[k], live = body?.hands[k] && t.T > 6 ? body.hands[k] : null, j = live || (play.grab?.side === k ? play.grab.joints : idle[k]), R = 4600, size = 2.35*R*(1.0), px = (j[28]+j[63])/2, py = (j[29]+j[64])/2, pz = (j[30]+j[65])/2, e = 1-t.hand
        M.makeTranslation(d[0]*R+e*R*.35*(k ? 1 : -1), 1.6+d[1]*R+e*R*.85, d[2]*R).multiply(A.makeRotationFromEuler(new THREE.Euler(0, FACE-(k ? .5 : -.5)*.5, 0))).multiply(A.makeScale(size, size, size)).multiply(A.makeTranslation(-px, -py, -pz)); g.set(j, M); g.u.uSize.value = size; g.mesh.visible = true; tint(g, .20+.18*t.u+.5*e); g.u.uDeep.value = .36; g.u.uBead.value.set(d[0]*R, 1.6+d[1]*R, d[2]*R, R*.10); g.u.uBeadC.value.set(...L.sun).multiplyScalar(.8*t.hand)
      }
    },
    after(dt, eye, body, play, seen = eye, scale = 1, lens = null) { time += dt; for (const l of [...labels, ask]) { l.mesh.position.set(...l.at); l.frame(dt, l.want, seen, scale, lens) } part([ask, ...[...labels].sort((a, b) => b.left-a.left)]); card.frame(this.paper ? play.card : 0, time); mesh.water.material.uniforms.uEyeKm.value.set((eye.x-MODEL[0])/K, (eye.y-MODEL[1])/K, (eye.z-MODEL[2])/K); this.sky(play, body); hands.forEach((h, i) => {
      h.mesh.visible = !!body.hands[i] && !touch; if (!h.mesh.visible) return; const e = body.head, side = i ? .26 : -.26, yaw = Math.atan2(2*(e[3]*e[5]+e[6]*e[4]), 1-2*(e[3]*e[3]+e[4]*e[4])); h.set(body.hands[i], null, [e[0]+Math.cos(yaw)*side, e[1]-.50, e[2]-Math.sin(yaw)*side+.10]); if (real) return; const u = h.u, p = play.place === 'room' ? play.bead : null, L = play.sky
      if (p) { const n = play.L.night; u.uSunDir.value.set(.80, .50, -.32).normalize(); u.uSun.value.set(1.15, 1.02, .88).multiplyScalar((1-n)*.95).add(v.set(.55, .33, .16).multiplyScalar(n)); u.uSky.value.set(.50, .52, .55).multiplyScalar(1-.86*n); u.uGround.value.set(.34, .28, .22).multiplyScalar(1-.3*n); u.uBead.value.set(...p, .10); u.uBeadC.value.set(1, .52, .20).multiplyScalar((play.sunUp ?? 1)*clamp01(1.2-n)*.9) }
      else if (L) { u.uSunDir.value.set(...play.sunDir); u.uSun.value.set(...L.sun).multiplyScalar(1.1); u.uSky.value.set(...L.low).lerp(v.set(...L.high), .4).multiplyScalar(1.1); u.uGround.value.set(...L.glow).multiplyScalar(.25).add(v.set(...L.amb).multiplyScalar(.35)).add(v.set(.30, .17, .07).multiplyScalar(play.top.city)); const t = play.top.tip; if (t) { u.uBead.value.set(...play.tipAt, .08); u.uBeadC.value.set(1, .55, .24).multiplyScalar(t.f*(play.touched ? .4+.6*play.top.beat[1] : .15)) } else u.uBead.value.w = 0 }
    }) }}
  return art
}
export {shared, Shade}
