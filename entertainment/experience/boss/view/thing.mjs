// 배, 헬리콥터, 방처럼 통째로 움직이는 물건. 자리는 uAt(물건 → 항구 미터) 하나로 정한다.
import * as THREE from '../three.module.js'
import {shared, lit, out} from './glsl.mjs'
export function thing(geo, {map = null, glow = null, tint = [.3, .3, .3], look = 'plain', side = THREE.FrontSide, top = 3.2} = {}) {
  const at = new THREE.Matrix4(), own = {uAt: {value: at}, tMap: {value: map}, tGlow: {value: glow}, uTint: {value: new THREE.Color(...tint)}, uOn: {value: 1}, uShow: {value: 1}, uMoon: {value: new THREE.Vector3(0, 90, 160)}}
  const looks = {
    plain: `c=base*(uSky*ao*(.6+.4*n.y)+lamps(vP,n,.15))+baked*uOn;vec3 r=reflect(-v,n);c+=uSky*pow(max(0.,r.y),4.)*.5*ao*(1.-abs(dot(n,v)));`,
    // 2막에서 하늘이 된 내 방: 창 쪽만 밝고 나머지는 안개 속의 산맥이다
    sky: `vec3 m=normalize(uMoon-vP);float d=distance(vP,uMoon);c=base*(uSky*1.3*(.5+.5*n.y)+vec3(.62,.72,.85)*max(0.,dot(n,m))*(2600./(500.+d*d))+vec3(.5,.6,.75)*uFlash*max(0.,dot(n,m))*.7)+baked;`,
    // 창을 찾지 못한 방의 네모난 달
    moon: `vec2 g=abs(fract(vUv*vec2(2.,2.)+.5)-.5);c=vec3(.62,.72,.85)*(.55+.45*vUv.y)*step(.022,min(g.x,g.y*.9));`,
    // 시험용 방에서만 쓴다. 헤드셋에서는 진짜 방이 보인다
    room: `c=baked*uOn+base*lamps(vP,n,.25)*.16*step(uOn,.99);`
  }
  const mat = new THREE.ShaderMaterial({uniforms: {...shared, ...own}, side, defines: {...(map ? {MAPPED: 1} : {}), ...(glow ? {GLOW: top.toFixed(1)} : {}), ...(geo.attributes.color ? {TINTED: 1} : {})},
    vertexShader: `uniform mat4 uAt;varying vec3 vP,vN;varying vec2 vUv;
#ifdef TINTED
attribute vec4 color;varying vec4 vC;
#endif
void main(){vec4 p=uAt*vec4(position,1.);vP=p.xyz;vN=mat3(uAt)*normal;vUv=uv;
#ifdef TINTED
vC=color;
#endif
gl_Position=projectionMatrix*modelViewMatrix*p;}`,
    fragmentShader: `${lit}
uniform vec3 uTint,uMoon;uniform float uOn,uShow;uniform sampler2D tMap,tGlow;varying vec3 vP,vN;varying vec2 vUv;
#ifdef TINTED
varying vec4 vC;
#endif
void main(){vec3 n=normalize(vN),v=normalize(uEye-vP),base=uTint,baked=vec3(0),c;float ao=1.;
#ifdef TINTED
base=vC.rgb;baked=vC.rgb*vC.a*3.;
#endif
#ifdef MAPPED
base=texture2D(tMap,vUv).rgb;base*=base;
#endif
#ifdef GLOW
baked=texture2D(tGlow,vUv).rgb;baked*=baked*GLOW;
#endif
if(!gl_FrontFacing)n=-n;
${looks[look]}c=finish(c,vP);gl_FragColor=vec4(c,1.);${out}}`})
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false
  return {mesh, at, uniforms: mat.uniforms, mat}
}
// 방바닥은 깊이를 남기지 않아야 그 아래로 내려간 물골과 배 밑이 보인다. 헤드셋의 진짜 바닥도 그렇다
export function openFloor(t, geo) {
  const {index, attributes: {position: p}} = geo, low = [], rest = []
  for (let i = 0; i < index.count; i += 3) { const f = [0, 1, 2].map(k => index.getX(i+k)); (f.every(v => p.getY(v) < .004) ? low : rest).push(...f) }
  const part = list => { const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(list); return g }
  t.mesh.geometry = part(rest); const mat = t.mat.clone(); mat.uniforms = t.uniforms; mat.depthWrite = false
  const floor = new THREE.Mesh(part(low), mat); floor.frustumCulled = false; floor.renderOrder = -12; t.mesh.renderOrder = -11; t.mesh.add(floor); return t
}
export function shape(d) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(d.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.normal, 3)); g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2)); g.setIndex(new THREE.BufferAttribute(d.index, 1))
  return g
}
