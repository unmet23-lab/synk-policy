// 비와 불빛 기둥, 달아나는 사람들.
import * as THREE from '../three.module.js'
import {shared, lit, out} from './glsl.mjs'
// near를 주면 같은 비를 더 먼 깊이에 한 겹 더 내린다. 내린 시각과 세기는 함께 쓴다
export function rain(max = 1500, near = null) {
  const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv
  const seed = new Float32Array(max*3); for (let i = 0; i < seed.length; i++) seed[i] = Math.random()
  geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 3)); geo.instanceCount = max
  const uniforms = {...shared, uBox: {value: new THREE.Vector3(16, 11, 16)}, uMid: {value: new THREE.Vector3()}, uDrop: {value: new THREE.Vector3(.006, .55, 11)}, uAmount: {value: 0}, uFall: {value: 0}, uLong: {value: 1}, uPixel: {value: .0016}} // uFall: 비가 내린 시각. 멎거나 거꾸로 갈 수 있다. uPixel: 한 걸음 앞에서 한 화소의 너비
  if (near) { for (const k of ['uMid', 'uAmount', 'uFall', 'uLong']) uniforms[k] = near.uniforms[k]; uniforms.uBox.value.set(116, 46, 116); uniforms.uDrop.value.set(.04, 2.4, 17) }
  const mat = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec3 seed;uniform vec3 uBox,uMid,uDrop,uEye;uniform float uFall,uLong,uAmount,uPixel;varying vec3 vP;varying vec2 vU;varying float vA;
void main(){vec3 o=seed*uBox;o.y-=uFall*uDrop.z*(.85+.3*seed.x);o.x+=uFall*1.1;vec3 c=uMid-uBox*.5+mod(o-(uMid-uBox*.5),uBox);
 vec3 v=normalize(uEye-c),fall=normalize(vec3(.1,-1.,0.)),side=normalize(cross(fall,v));float far=distance(c,uEye),thin=min(uDrop.x,far*.0021),wide=max(thin,far*uPixel*2.);vP=c+side*position.x*wide+fall*position.y*uDrop.y*uLong;vU=uv; // 눈앞을 지나는 빗방울도 실처럼 가늘다. 두 화소보다 가늘면 점선처럼 끊기므로 두 화소로 그리고 그만큼 옅게 한다
 vec3 e=abs(c-uMid)/(uBox*.5);vA=(1.-smoothstep(.7,1.,max(e.x,e.z)))*step(seed.y,uAmount)*smoothstep(.7,2.6,far/uDrop.y)*thin/wide;gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
    fragmentShader: `${lit}
varying vec3 vP;varying vec2 vU;varying float vA;
void main(){float a=(1.-abs(vU.x*2.-1.))*sin(vU.y*3.14)*vA;if(a<.004)discard;vec3 c=uSky*2.6+lamps(vP,vec3(0,1,0),1.)*1.1+.01*uPower;c=1.-exp(-c*uExpose);gl_FragColor=vec4(c*a*.5,a*.12);${out}}`})
  const mesh = new THREE.Mesh(geo, mat), view = new THREE.Vector4(); mesh.frustumCulled = false; mesh.renderOrder = 9
  mesh.onBeforeRender = (r, scene, cam) => { uniforms.uPixel.value = 2/(cam.projectionMatrix.elements[5]*r.getCurrentViewport(view).w) }
  return {mesh, uniforms}
}
export function beam() {
  const n = 28, P = [], I = []
  for (const f of [0, 1]) for (let i = 0; i <= n; i++) { const a = i/n*Math.PI*2; P.push(Math.cos(a), Math.sin(a), f) }
  for (let i = 0; i < n; i++) I.push(i, i+1, i+n+1, i+1, i+n+2, i+n+1)
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I)
  const uniforms = {...shared, uLong: {value: 130}, uHaze: {value: 1}}
  const mat = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `uniform vec3 uLampAt,uLampTo;uniform float uLong;varying vec3 vP,vN;varying float vF;
void main(){vec3 f=uLampTo,r=normalize(cross(f,vec3(.02,1.,.01))),u=cross(r,f);vF=position.z;vec3 o=r*position.x+u*position.y;vP=uLampAt+f*vF*uLong+o*(.09+vF*uLong*.056);vN=o;gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
    fragmentShader: `${lit}
uniform float uLong,uHaze;varying vec3 vP,vN;varying float vF;
void main(){vec3 v=normalize(uEye-vP);float side=abs(dot(normalize(vN),normalize(v-uLampTo*dot(v,uLampTo)))),e=p5(side)*.75+pow(side,1.6)*.10;float n=noise(vP.xz*.35+vP.y*.2-uTime*vec2(.5,.3))*.5+noise(vP.xz*1.3-vP.y*.9+uTime*vec2(.9,-.7))*.35+.35;float d=vF*uLong;
 float inside=smoothstep(.93,.80,dot(normalize(uEye-uLampAt),uLampTo));float a=e*n*uHaze*min(uLamp,1.2)*.1*exp(-d*.022)*(1.-vF)*(1.-vF)*smoothstep(0.,.6,d)*smoothstep(uFog>0.?.4:14.,uFog>0.?2.5:70.,distance(uEye,vP))*(1.-smoothstep(.9,.985,dot(-v,uLampTo)))*inside;gl_FragColor=vec4(vec3(1.,.97,.9)*a,0.);${out}}`})
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 10
  return {mesh, uniforms}
}
export function crowd(people, art) {
  const list = people.sites.flatMap((s, k) => Array.from({length: s.people}, (_, i) => {
    const a = i*2.4+k, r = Math.sqrt((i+.5)/s.people)*s.r*.62; return {site: s, i, x: s.x+Math.cos(a)*r, z: s.z+Math.sin(a)*r, seed: (i*.618+k*.37)%1}
  }))
  const at = new Float32Array(list.length*4), way = new Float32Array(list.length*4)
  const A = new THREE.InstancedBufferAttribute(at, 4), B = new THREE.InstancedBufferAttribute(way, 4)
  const body = art || new THREE.CapsuleGeometry(.24, 1.2, 3, 7).translate(0, .85, 0)
  const wrap = g => { const o = new THREE.InstancedBufferGeometry(); o.index = g.index; for (const k in g.attributes) o.attributes[k] = g.attributes[k]; o.setAttribute('at', A); o.setAttribute('way', B); o.instanceCount = list.length; return o }
  // at = 자리, 등불 밝기 / way = 달리는 방향 cos, sin, 걸음, 살아 있음
  const uniforms = {...shared, uGrow: {value: 1}}
  const figure = new THREE.Mesh(wrap(body), new THREE.ShaderMaterial({uniforms,
    vertexShader: `attribute vec4 at,way;uniform float uGrow;varying vec3 vP,vN;varying float vOn;
void main(){vec3 p=position;float s=sin(way.z),c=cos(way.z);if(way.w>1.5){float k=smoothstep(.95,.1,p.y);p.z+=sign(p.x)*s*k*.45;p.y+=abs(c)*.06;p.z-=smoothstep(.7,1.6,p.y)*.14;}
 p*=step(.5,way.w)*uGrow;vec3 q=vec3(p.x*way.x-p.z*way.y,p.y,p.x*way.y+p.z*way.x);vP=at.xyz+q;vN=vec3(normal.x*way.x-normal.z*way.y,normal.y,normal.x*way.y+normal.z*way.x);vOn=at.w;gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
    fragmentShader: `${lit}
varying vec3 vP,vN;varying float vOn;void main(){vec3 n=normalize(vN);vec3 c=vec3(.16,.15,.14)*(uSky*1.6+lamps(vP,n,.5)*1.6)+vec3(.16,.1,.05)*vOn*max(.1,n.x*.5+.5)*.35;c=finish(c,vP);gl_FragColor=vec4(c,1.);${out}}`}))
  const glow = new THREE.Mesh(wrap(new THREE.PlaneGeometry(1, 1)), new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `attribute vec4 at,way;uniform float uGrow;uniform vec3 uEye;varying vec2 vU;varying float vOn,vFar;
void main(){vec3 c=at.xyz+vec3(way.x*.35,1.05+.05*sin(way.z*2.),way.y*.35)*uGrow;vec3 f=normalize(uEye-c),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);vU=uv*2.-1.;vOn=at.w*step(.5,way.w);vFar=distance(uEye,c);gl_Position=projectionMatrix*modelViewMatrix*vec4(c+(r*position.x+u*position.y)*1.5*uGrow,1.);}`,
    fragmentShader: `uniform float uFog;varying vec2 vU;varying float vOn,vFar;void main(){float d=length(vU);float a=(smoothstep(.16,.0,d)*1.4+pow(max(0.,1.-d),3.)*.4)*vOn*exp(-vFar*uFog*.6);gl_FragColor=vec4(vec3(1.,.74,.42)*a,0.);${out}}`}))
  for (const m of [figure, glow]) { m.frustumCulled = false; m.renderOrder = 5 }
  function step(t, dt, land) {
    list.forEach((p, i) => {
      const s = p.site, o = i*4, gone = Math.max(0, Math.min(1, s.away*1.5-p.seed*.5)), dead = p.i < s.lost, dx = s.x < 0 ? -1 : 1, town = s.z < -100
      const run = s.warned && gone < 1 ? 1 : 0, back = !s.warned && gone > 0 ? 1 : 0, far = 34
      p.step = (p.step || p.seed*6)+dt*(run ? 13 : back ? 6 : 0)
      const vx = town ? (p.seed > .5 ? .5 : -.5) : dx, vz = town ? -.9 : (p.seed-.5)*.5
      at[o] = p.x+vx*far*gone; at[o+2] = p.z+vz*far*gone; at[o+1] = land(at[o], at[o+2]); at[o+3] = dead ? 0 : .75+.25*Math.sin(t*3+p.seed*40)
      const a = run ? Math.atan2(vz, vx) : p.seed*6.28+Math.sin(t*.4+p.seed*9)*.5; way[o] = Math.cos(a+Math.PI/2*(run ? 1 : 0)); way[o+1] = Math.sin(a+Math.PI/2*(run ? 1 : 0)); way[o+2] = p.step; way[o+3] = dead ? 0 : run || back ? 2 : 1
    })
    A.needsUpdate = B.needsUpdate = true
  }
  return {figure, glow, step, uniforms, list}
}
