// 화면에 놓을 것을 모은다. 구운 그림과 묶음은 모두 bake/에서 나온다.
import * as THREE from './three.module.js'
import {Ruin} from './logic/ruin.mjs'
import {ground} from './logic/port.mjs'
import {RIG} from './logic/body.mjs'
import {pieces} from './view/harbor.mjs'
import {sea} from './view/sea.mjs'
import {puffs} from './view/puffs.mjs'
import {rain, beam, crowd} from './view/weather.mjs'
import {skin, unpack, oneHand, sleeves} from './view/skin.mjs'
import {thing, shape, openFloor} from './view/thing.mjs'
import {halo, glare} from './view/halo.mjs'
import {rotor} from './view/rotor.mjs'
import {visor} from './view/visor.mjs'
import {shared} from './view/glsl.mjs'
// 한 번 못 받은 파일은 조금 쉬었다 다시 받는다
const again = async (get, left = 3) => { for (;;) try { return await get() } catch (e) { if (!--left) throw e; await new Promise(ok => setTimeout(ok, 350)) } }
const paint = async (name, gl) => {
  const t = await again(() => new THREE.TextureLoader().loadAsync('assets/'+name+(name.endsWith('-n') ? '.jpg' : '.webp'))); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy()); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; if (name === 'foam') t.wrapS = t.wrapT = THREE.RepeatWrapping // 올린 뒤에 바꾸면 먹지 않는다
  gl.initTexture(t); return t
}
// 색 말고 넷째 값(진하기, 손톱 자리)까지 쓰는 그림은 넷째 값을 다른 파일(-a)에 두고 그래픽카드에서 한 장으로 합친다. 한 파일에 담으면 아이폰의 브라우저가 넷째 값이 0인 곳의 색을 버려 손이 새까매진다
const FOUR = ['hand-look', 'fx-puff', 'fx-fire', 'fx-flame', 'fx-jet'], bring = async (name, gl) => {
  const [rgb, a] = await Promise.all([name, name+'-a'].map(n => again(() => new THREE.TextureLoader().loadAsync('assets/'+n+'.webp')))), wide = rgb.image.width, to = new THREE.WebGLRenderTarget(wide, wide, {depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: Math.min(4, gl.capabilities.getMaxAnisotropy())})
  for (const t of [rgb, a]) { t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.minFilter = t.magFilter = THREE.NearestFilter } // 작은 그림을 만드는 값(generateMipmaps)은 켜 둔다. 올리기만 하고 쓰지 않은 그림은 아이폰이 비워 버린다
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({uniforms: {a: {value: rgb}, b: {value: a}}, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D a,b;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(a,u).rgb,texture2D(b,u).r);}'})); quad.frustumCulled = false
  gl.setRenderTarget(to); gl.render(quad, new THREE.Camera()); gl.setRenderTarget(null); for (const o of [rgb, a, quad.geometry, quad.material]) o.dispose(); return to.texture
}
export async function load(gl) {
  // 얼굴 그림과 눈 둘레 그림은 끝내 받지 못해도 시작한다. 그때 거인은 몸 그림의 얼굴로 서고, 유리 속에는 밋밋한 살빛과 눈만 남는다(view/skin.mjs)
  const pic = n => { const got = (FOUR.includes(n) ? bring : paint)(n, gl); return /^(face|eye)-/.test(n) ? got.catch(() => null) : got }
  const bin = n => again(() => unpack('assets/'+n+'.bin')), maps = ['port-albedo', 'port-glow', 'boat-albedo', 'boat-glow', 'heli-albedo', 'heli-glow', 'room-albedo', 'room-glow', 'body-n', 'body-look', 'face-n', 'face-look', 'eye-n', 'eye-look', 'hand-n', 'hand-look', 'fx-puff', 'fx-fire', 'fx-flame', 'fx-jet', 'foam']
  const [hand, port, boat, heli, room, body, small, folk, {trim}, ...m] = await Promise.all([...['hand-skin', 'port', 'boat', 'heli', 'room', 'body', 'small', 'folk', 'fx-trim'].map(bin), ...maps.map(pic)])
  return {hand, port, boat, heli, room, body, small, folk, map: {trim, ...Object.fromEntries(maps.map((n, i) => [n, m[i]]))}}
}
const MOON = [0, 82, 146] // 창을 못 찾은 방에서 달이 뜨는 자리
// real: 진짜 방이 보이는 기기. 손은 깊이와 불빛만 남기고 시험용 방은 그리지 않는다. room: 읽어 낸 진짜 방
export function dress(raw, {real = false, glass = null, face = visor()} = {}) {
  const {hand, map} = raw, wear = {n: map['body-n'], look: map['body-look']}, bare = {n: map['hand-n'], look: map['hand-look']}, pair = ghost => ['left', 'right'].map(s => skin(oneHand(hand, s), 25, {art: bare, left: s === 'left', ghost})), roomShape = shape(raw.room), both = {side: THREE.DoubleSide}
  const sky = openFloor(thing(roomShape, {map: map['room-albedo'], look: 'sky', ...both}), roomShape), show = real ? {mesh: new THREE.Group()} : openFloor(thing(roomShape, {map: map['room-albedo'], glow: map['room-glow'], top: 2, look: 'room', ...both}), roomShape)
  sky.mesh.clear(); sky.base = {geometry: sky.mesh.geometry, material: sky.mesh.material, uniforms: sky.uniforms}
  if (real) { // 읽어 낸 방으로 바꿔 끼울 때 쓸 셰이더를 처음에 지어 붙들어 둔다(그 모형에는 빛깔이 있다). 방을 못 읽은 판에 되돌릴 기본 하늘도 곁에 남긴다
    const flat = new THREE.PlaneGeometry(); flat.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(16), 4)); const own = thing(flat, {look: 'sky', ...both}).mesh, base = new THREE.Mesh(sky.base.geometry, sky.base.material); own.visible = base.visible = false; sky.mesh.add(own, base)
  }
  show.at?.makeScale(59, 59, 59); shared.uMoonAt.value.set(...MOON) // 2막의 바닥은 바다다
  // 진짜 방의 불을 낮추는 검은 막. 항구보다 먼저 그려 방만 어두워진다
  const dim = new THREE.Mesh(new THREE.SphereGeometry(.5, 16, 10), new THREE.ShaderMaterial({side: THREE.BackSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, depthTest: false, depthWrite: false, uniforms: {uDim: {value: 0}, uShade: {value: 0}, uFrom: {value: new THREE.Vector3(0, 1.6, 0)}, uHand: {value: new THREE.Vector4(0, 0, 0, 1)}, uBox: {value: new THREE.Vector4(-2.1, 2.1, -2.7, 2.7)}, uCurl: {value: 0}},
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // uShade: 마지막에 진짜 방 위로 지나가는 아주 큰 손의 그림자. uHand: 그림자의 자리 둘, 돌아간 각, 크기. uBox: 방의 네 벽
    fragmentShader: `uniform float uDim,uShade,uCurl;uniform vec3 uFrom;uniform vec4 uHand,uBox;varying vec3 vD;
float bar(vec2 p,vec2 a,vec2 b,float r){vec2 d=b-a,q=p-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r;}
float soft(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
// 손 그림자의 가장자리까지의 거리. 손가락은 +y로 뻗고, 오므리면 짧아지며 모인다
float palm(vec2 p){float k=1.-uCurl*.55,s=1.-uCurl*.5,d=soft(bar(p,vec2(-.10,.0),vec2(-.10,.26),.15),bar(p,vec2(.10,.0),vec2(.10,.24),.15),.08);d=soft(d,bar(p,vec2(.3,-7.),vec2(0.,-.16),.155),.12);
 d=soft(d,bar(p,vec2(-.20,.34),vec2(-.20-.17*s,.34+.44*k),.056),.05);d=soft(d,bar(p,vec2(-.07,.38),vec2(-.07-.05*s,.38+.54*k),.060),.045);d=soft(d,bar(p,vec2(.06,.37),vec2(.06+.06*s,.37+.50*k),.057),.045);d=soft(d,bar(p,vec2(.185,.32),vec2(.185+.15*s,.32+.36*k),.048),.045);return soft(d,bar(p,vec2(-.19,.02),vec2(-.27-.25*s,.18+.12*k),.066),.07);}
void main(){float a=uDim;if(uShade>.001){vec3 d=normalize(vD);float t=d.y<0.?-uFrom.y/d.y:9.;if(d.y>0.)t=(2.45-uFrom.y)/max(d.y,1e-4);
 vec2 w=mix(uBox.xz,uBox.yw,step(0.,d.xz));vec2 s=(w-uFrom.xz)/(d.xz+sign(d.xz)*1e-5);t=min(t,min(s.x,s.y));vec3 h=uFrom+d*t;vec2 p=h.xz+vec2(.32,.55)*h.y-uHand.xy;float c=cos(uHand.z),n=sin(uHand.z);p=vec2(p.x*c-p.y*n,p.x*n+p.y*c)/uHand.w;
 a=1.-(1.-a)*(1.-uShade*smoothstep(.05,-.045,palm(p)));}gl_FragColor=vec4(0.,0.,0.,a);}`})); dim.renderOrder = -8; dim.frustumCulled = false
  const boatShape = shape(raw.boat), boat = () => thing(boatShape, {map: map['boat-albedo'], glow: map['boat-glow'], look: 'boat', ...both})
  const moon = thing(new THREE.PlaneGeometry(1.7, 1.5), {tint: [.8, .8, .8], look: 'moon', ...both}); moon.mesh.visible = false; sky.mesh.add(moon.mesh)
  const near = rain(); return {hand, dim, ruin: new Ruin(raw.port, ground), harbor: r => pieces(r, {...raw.port, map: map['port-albedo'], glow: map['port-glow']}), sea: w => sea(w, map.foam, glass), crowd: c => crowd(c, shape(raw.folk)), puffs: puffs({puff: map['fx-puff'], fire: map['fx-fire'], flame: map['fx-flame'], jet: map['fx-jet'], trim: map.trim}), rain: near, veil: rain(1200, near), beam: beam(), halo: halo(), glare: glare(), rotor: rotor(),
    boat: boat(), toy: boat(), heli: thing(shape(raw.heli), {map: map['heli-albedo'], glow: map['heli-glow']}), sky, moon, room: show, giant: skin(raw.body, RIG.length, {art: {...wear, face: map['face-look'], faceN: map['face-n'], eye: map['eye-look'], eyeN: map['eye-n']}, eyes: face.uniforms}), tiny: skin(raw.small, RIG.length, {art: wear}), me: skin(raw.small, RIG.length, {art: wear}), cuffs: skin(sleeves(raw.body), RIG.length, {art: wear}), face,
    giantHands: pair(), tinyHands: pair(), myHands: pair(real), deckHands: pair(), sleeves: skin(sleeves(raw.body), RIG.length, {art: wear, near: true}), real, tanks: [[68, 14], [88, 14], [68, 35], [88, 35]].map(([x, z]) => ({x, z}))}
}
// 읽어 낸 진짜 방을 2막의 하늘로 바꿔 끼운다. 이번 판에 방을 못 읽었으면 앞 판의 방이 남지 않게 기본 하늘로 되돌린다
export function ownSky(art, found) {
  const {sky, moon} = art, {base, mesh} = sky, own = found && thing(found.geo, {look: 'sky', side: THREE.DoubleSide}), show = sky.uniforms.uShow.value; if (mesh.geometry !== base.geometry) { mesh.geometry.dispose(); mesh.material.dispose() }
  mesh.geometry = own ? found.geo : base.geometry; mesh.material = own ? own.mat : base.material; sky.uniforms = own ? own.uniforms : base.uniforms; sky.uniforms.uAt.value = sky.at; sky.uniforms.uShow.value = show; moon.mesh.visible = !!found?.pane
  if (!found) { shared.uMoonAt.value.set(...MOON); return }
  shared.uMoonAt.value.copy(found.moon).multiplyScalar(59); moon.uniforms.uAt.value.makeTranslation(...found.moon.toArray()).premultiply(new THREE.Matrix4().makeScale(59, 59, 59))
}
