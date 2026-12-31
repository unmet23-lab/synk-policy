// 고른 차례대로 이어지는 금빛 길과 곳마다 꽂히는 불씨. 모형 위에서도, 진짜 크기의 도시 위에서도 같은 길을 쓴다.
import * as THREE from '../three.module.js'
const gold = `vec3 gold(float t,float run,float night){float p=pow(max(0.,1.-abs(fract(t*.9-run)-.5)*2.),14.);vec3 c=mix(vec3(.93,.42,.04),vec3(1.,.72,.34),night);return c*(1.+.5*night)+vec3(1.,.85,.55)*p*1.1;}`
export function ribbon(points, wide, {sides = 6, flat = false} = {}) {                          // points: [x,y,z], 길이는 점 사이를 더한 값
  const n = points.length, P = [], T = [], N = [], I = []; let run = 0; const up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3(), v = points.map(p => new THREE.Vector3(...p))
  for (let i = 0; i < n; i++) {
    d.copy(v[Math.min(n-1, i+1)]).sub(v[Math.max(0, i-1)]).normalize(); s.crossVectors(d, up).normalize(); if (!Number.isFinite(s.x) || s.lengthSq() < .5) s.set(1, 0, 0); u.crossVectors(s, d); if (i) run += v[i].distanceTo(v[i-1])
    for (let k = 0; k < sides; k++) { const a = k/sides*Math.PI*2, c = Math.cos(a), h = Math.sin(a)*(flat ? .3 : 1); N.push(s.x*c+u.x*h, s.y*c+u.y*h, s.z*c+u.z*h); P.push(v[i].x+(s.x*c+u.x*h)*wide, v[i].y+(s.y*c+u.y*h)*wide, v[i].z+(s.z*c+u.z*h)*wide); T.push(run) }
    if (i) for (let k = 0; k < sides; k++) { const a = (i-1)*sides+k, b = (i-1)*sides+(k+1)%sides; I.push(a, a+sides, b, b, a+sides, b+sides) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('run', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I); return {geo: g, long: run}
}
// 길을 촘촘히 나누고 건물 위로 부드럽게 띄운다
export function drape(line, height, step = .05, lift = .012) {
  const out = []; for (let i = 0; i < line.length; i++) { const [x, z] = line[i]; if (!i) { out.push([x, z]); continue } const [a, b] = line[i-1], l = Math.hypot(x-a, z-b); if (l < 1e-4) continue; for (let k = 1, m = Math.max(1, Math.round(l/step)); k <= m; k++) out.push([a+(x-a)*k/m, b+(z-b)*k/m]) }
  for (let r = 0; r < 3; r++) for (let i = 1; i < out.length-1; i++) out[i] = [(out[i-1][0]+out[i][0]*2+out[i+1][0])/4, (out[i-1][1]+out[i][1]*2+out[i+1][1])/4]
  let h = out.map(([x, z]) => height(x, z)); for (let r = 0; r < 5; r++) h = h.map((v, i) => Math.max(v, ((h[i-1] ?? v)+v*2+(h[i+1] ?? v))/4)); for (let r = 0; r < 4; r++) h = h.map((v, i) => ((h[i-1] ?? v)+v*2+(h[i+1] ?? v))/4)
  return out.map(([x, z], i) => [x, h[i]+lift, z])
}
export class Route {
  constructor(wide = .017) { this.group = new THREE.Group(); this.wide = wide; this.legs = []; this.pins = []; this.time = {value: 0}; this.night = {value: 0}; this.grow = 1 }
  leg(points) {
    const {geo, long} = ribbon(points, this.wide), u = {uHead: {value: 0}, uTime: this.time, uNight: this.night, uFade: {value: 1}}
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({uniforms: u, vertexShader: 'attribute float run;varying float vR;varying vec3 vN,vV;void main(){vR=run;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
      fragmentShader: `precision highp float;uniform float uHead,uTime,uNight,uFade;varying float vR;varying vec3 vN,vV;${gold}void main(){if(vR>uHead)discard;float f=max(0.,dot(normalize(vN),normalize(vV)));vec3 c=gold(vR,uTime*.55,uNight)*(.62+.55*f)+vec3(1.,.9,.7)*exp(-(uHead-vR)*9.)*.8;gl_FragColor=vec4(pow(clamp(c*uFade,0.,1.),vec3(1./1.9)),1.);}`})); mesh.frustumCulled = false
    this.group.add(mesh); const l = {mesh, long, u, head: 0, points}; this.legs.push(l); return l
  }
  pin(x, y, z, size = 1) {
    const g = new THREE.Group(); g.position.set(x, y, z); const mat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, uniforms: {uOn: {value: 0}, uTime: this.time}, vertexShader: `varying vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*(modelViewMatrix*vec4(0.,0.,0.,1.)+vec4(position.xy*length(modelMatrix[0].xyz)*${(.80*size).toFixed(3)},0.,0.));}`,
      fragmentShader: 'precision highp float;uniform float uOn,uTime;varying vec2 vUv;void main(){float r=length(vUv),g=exp(-r*r*90.)*1.3+exp(-r*8.)*.55;g*=smoothstep(1.,.5,r)*uOn;gl_FragColor=vec4(vec3(1.,.66,.27)*g,g);}'}), glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat); glow.renderOrder = 4; glow.frustumCulled = false; g.add(glow); this.group.add(g); const p = {g, mat, on: 0}; this.pins.push(p); return p
  }
  frame(dt, time, night) { this.time.value = time; this.night.value = night; for (const l of this.legs) l.u.uHead.value = l.head*l.long+(l.head >= 1 ? 9 : 0) }
  clear() { for (const l of this.legs) { l.mesh.geometry.dispose(); l.mesh.material.dispose() } this.group.clear(); this.legs = []; this.pins = [] }
}
