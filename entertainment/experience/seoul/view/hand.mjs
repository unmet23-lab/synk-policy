// 손. PC에서는 살갗으로, 증강현실에서는 진짜 손이 보이게 비운 자리로, 남산의 하늘에서는 도시보다 큰 손으로 같은 모형을 쓴다.
import * as THREE from '../three.module.js'
import {noise} from './glsl.mjs'
import {bones} from '../logic/fingers.mjs'
export async function unpack(url) {
  const raw = await (await fetch(url)).arrayBuffer(), n = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n)).trim())
  const kinds = {Float32Array, Uint32Array, Int32Array, Uint16Array, Int16Array, Uint8Array, Int8Array}, got = {}; let at = 4+n
  for (const [name, kind, len] of head) { got[name] = new kinds[kind](raw, at, len); at += Math.ceil(len*kinds[kind].BYTES_PER_ELEMENT/4)*4 }
  return got
}
// 큰 손은 가까이서 보므로 면을 두 번 더 나누고 부드럽게 편다
function fine(d, times) {
  const key = new Map(), weld = new Int32Array(d.position.length/3); let P = [], J = [], W = []
  for (let i = 0; i < weld.length; i++) { const k = [0, 1, 2].map(c => Math.round(d.position[i*3+c]*2e5)).join(); if (!key.has(k)) { key.set(k, P.length); P.push([...d.position.subarray(i*3, i*3+3)]); const w = new Map(); for (let c = 0; c < 4; c++) if (d.weight[i*4+c]) w.set(d.joints[i*4+c], d.weight[i*4+c]); W.push(w) } weld[i] = key.get(k) }
  let F = []; for (let i = 0; i < d.index.length; i += 3) { const f = [weld[d.index[i]], weld[d.index[i+1]], weld[d.index[i+2]]]; if (f[0] !== f[1] && f[1] !== f[2] && f[0] !== f[2]) F.push(f) }
  const blend = l => { const w = new Map(); for (const [i, k] of l) for (const [j, v] of W[i]) w.set(j, (w.get(j) || 0)+v*k); return w }
  for (let t = 0; t < times; t++) {
    const E = new Map(), ring = P.map(() => new Set()), n = P.length, rim = P.map(() => []), odd = (a, b, c) => { const k = a < b ? a*1e6+b : b*1e6+a; let e = E.get(k); if (!e) E.set(k, e = {a, b, c: [], i: 0}); e.c.push(c); return e }
    for (const [a, b, c] of F) { odd(a, b, c); odd(b, c, a); odd(c, a, b); ring[a].add(b).add(c); ring[b].add(a).add(c); ring[c].add(a).add(b) }
    for (const e of E.values()) if (e.c.length < 2) { rim[e.a].push(e.b); rim[e.b].push(e.a) }
    const Q = P.map((p, i) => { const r = rim[i].length ? rim[i] : [...ring[i]], b = rim[i].length ? .125 : r.length === 3 ? 3/16 : 3/(8*r.length), o = p.map(v => v*(1-b*r.length)); for (const j of r) for (let c = 0; c < 3; c++) o[c] += P[j][c]*b; return o }), W2 = W.slice()
    for (const e of E.values()) { e.i = Q.length; Q.push([0, 1, 2].map(c => e.c.length < 2 ? (P[e.a][c]+P[e.b][c])/2 : (P[e.a][c]+P[e.b][c])*.375+(P[e.c[0]][c]+P[e.c[1]][c])*.125)); W2.push(blend([[e.a, .5], [e.b, .5]])) }
    const at = (a, b) => E.get(a < b ? a*1e6+b : b*1e6+a).i, G = []; for (const [a, b, c] of F) { const x = at(a, b), y = at(b, c), z = at(c, a); G.push([a, x, z], [x, b, y], [z, y, c], [x, y, z]) } P = Q; W = W2; F = G
  }
  const position = new Float32Array(P.flat()), joints = new Uint8Array(P.length*4), weight = new Float32Array(P.length*4); W.forEach((w, i) => { const l = [...w].sort((a, b) => b[1]-a[1]).slice(0, 4), s = l.reduce((a, b) => a+b[1], 0); l.forEach(([j, v], c) => { joints[i*4+c] = j; weight[i*4+c] = v/s }) })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(position, 3)); g.setIndex(F.flat()); g.computeVertexNormals(); return {position, normal: g.attributes.normal.array, joints, weight, index: new Uint32Array(F.flat()), bind: d.bind}
}
// 점마다 [손가락 0~4, 손가락을 따라 0~1, 손바닥 쪽 -1 손등 쪽 1, 손목에서 얼마나]: 지문, 마디 주름, 손톱의 자리를 정한다
function chart(d) {
  const m = new THREE.Matrix4(), at = [], up = []; for (let j = 0; j < 25; j++) { m.fromArray(d.bind, j*16).invert(); at.push(new THREE.Vector3().setFromMatrixPosition(m)); up.push(new THREE.Vector3(0, 1, 0).transformDirection(m)) }
  const n = d.position.length/3, out = new Float32Array(n*4), side = new Float32Array(n*3), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3()
  for (let i = 0; i < n; i++) {
    let k = 0; for (let c = 1; c < 4; c++) if (d.weight[i*4+c] > d.weight[i*4+k]) k = c; const j = d.joints[i*4+k], f = j < 1 ? -1 : j < 5 ? 0 : 1+Math.floor((j-5)/5); v.fromArray(d.position, i*3); q.fromArray(d.normal, i*3); const back = q.dot(up[j]); out[i*4+2] = back; out[i*4] = f; out[i*4+3] = v.distanceTo(at[0])
    if (f < 0) continue; const root = f ? 5+(f-1)*5 : 1, tip = f ? root+4 : 4, last = f ? root+3 : 3; a.copy(at[tip]).sub(at[last]); const l = a.length(); a.divideScalar(l); b.copy(v).sub(at[last]); const t = b.dot(a)/l; out[i*4+1] = t; const x = b.clone().addScaledVector(a, -t*l), s = new THREE.Vector3().crossVectors(a, up[last]).normalize(); side.set([x.dot(s)*1000, t*l*1000, x.dot(up[last])*1000], i*3)
  }
  return {chart: out, side}
}
// 손목에서 팔 쪽으로 이어지는 먹빛 소매. 주름은 모양으로, 올은 셈으로 만든다
function cuff(u, wrist, melt) {
  const P = [], C = [], I = [], R = 72, L = 56; for (let i = 0; i <= L; i++) for (let k = 0; k <= R; k++) { const f = i < 3 ? 0 : (i-3)/(L-3), a = k/R*Math.PI*2, z = .012+f*.36, open = i < 3 ? [.80, .97, 1.03][i] : 1, r = (1+.62*f)*open, fold = (Math.sin(z*190+Math.sin(a*2+1)*1.6)*.030+Math.sin(z*96-a*1.0)*.045)*Math.min(1, f*9)*(1-.35*f)+Math.sin(a*3+z*20)*.02; P.push(Math.cos(a)*.0365*(r+fold), Math.sin(a)*.0265*(r+fold)-.003, z+(i === 0 ? .006 : 0)); C.push(a, f, i < 3 ? 0 : 1) }
  for (let i = 0; i < L; i++) for (let k = 0; k < R; k++) { const a = i*(R+1)+k, b = a+R+1; I.push(a, a+1, b, a+1, b+1, b) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('cloth', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals()
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: {...u, uWrist: wrist}, side: THREE.DoubleSide, transparent: melt, vertexShader: 'uniform mat4 uWrist;attribute vec3 cloth;varying vec3 vC,vN,vView,vP;void main(){vC=cloth;vec4 p=uWrist*vec4(position,1.);vP=p.xyz;vN=normalize(mat3(uWrist)*normal);vec4 q=modelViewMatrix*p;vView=(vec4(-q.xyz,0.)*viewMatrix).xyz;gl_Position=projectionMatrix*q;}',
    fragmentShader: `precision highp float;${noise}uniform vec3 uSun,uSunDir,uSky,uGround,uBeadC;uniform vec4 uBead,uFog;varying vec3 vC,vN,vView,vP;void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),v=normalize(vView);vec2 q=vec2(vC.x*46.,vC.y*300.);float px=fwidth(q.y);float knit=mix(.5,.5+.5*sin(q.y+sin(q.x*2.)*1.4)*sin(q.x*2.),smoothstep(3.,.6,px));float fuzz=noise(q*2.3)*.5+noise(q*.7)*.5;vec3 base=vec3(.034,.035,.038)*(.55+.55*knit+.5*fuzz);float nl=dot(n,uSunDir);vec3 c=base*(uSun*max(0.,nl)*1.2+uSky*(.62+.38*n.y)*1.3+uGround*(.5-.5*n.y));c+=(uSky*.05+uSun*.05*max(0.,nl+.4))*pow(1.-abs(dot(n,v)),2.6);
if(uBead.w>0.){vec3 d=uBead.xyz-vP;float l=length(d);c+=uBeadC*base*max(0.,dot(n,d/l)+.2)*3./(1.+pow(l/uBead.w,2.));}if(!gl_FrontFacing)c*=.25;float f=clamp(uFog.a*(1.+vC.y*2.2),0.,1.);c=mix(c,uFog.rgb,f);c=c*(2.51*c*.6+.03)/(c*.6*(2.43*c*.6+.59)+.14)*.6;gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),${melt ? '1.-smoothstep(.25,.95,vC.y)' : '1.'});}`})); m.renderOrder = melt ? -5 : 0; m.frustumCulled = false; return m
}
export class Hand {
  constructor(pack, name, look = 'flesh') {
    let d = Object.fromEntries(['position', 'normal', 'joints', 'weight', 'index', 'bind'].map(k => [k, pack[name+'.'+k]])); if (look === 'giant') d = fine(d, 2); else if (look === 'flesh') d = fine(d, 1)
    const geo = this.geo = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['joints', 4], ['weight', 4]]) geo.setAttribute(k, new THREE.BufferAttribute(d[k], n)); geo.setIndex(new THREE.BufferAttribute(d.index, 1)); if (look !== 'ghost') { const c = chart(d); geo.setAttribute('chart', new THREE.BufferAttribute(c.chart, 4)); geo.setAttribute('pad', new THREE.BufferAttribute(c.side, 3)) }
    this.rest = bones(d.bind); this.bind = d.bind; this.mats = Array.from({length: 25}, () => new THREE.Matrix4()); this.look = look
    const u = this.u = {uBone: {value: this.mats}, uSun: {value: new THREE.Vector3(1, .9, .8)}, uSunDir: {value: new THREE.Vector3(.4, .8, .4)}, uSky: {value: new THREE.Vector3(.4, .42, .46)}, uGround: {value: new THREE.Vector3(.2, .17, .14)}, uBead: {value: new THREE.Vector4(0, 0, 0, 0)}, uBeadC: {value: new THREE.Vector3(1, .5, .2)}, uFog: {value: new THREE.Vector4(0, 0, 0, 0)}, uFade: {value: new THREE.Vector2(-.02, -.01)}, uShow: {value: 1}, uSize: {value: 1}}
    const ghost = look === 'ghost'
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({uniforms: u, transparent: false, blending: ghost ? THREE.CustomBlending : THREE.NormalBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, vertexShader: `uniform mat4 uBone[25];attribute vec4 joints,weight;${ghost ? '' : 'attribute vec4 chart;attribute vec3 pad;varying vec4 vC;varying vec3 vPad;'}varying vec3 vP,vN,vRest,vView;
void main(){mat4 m=uBone[int(joints.x)]*weight.x+uBone[int(joints.y)]*weight.y+uBone[int(joints.z)]*weight.z+uBone[int(joints.w)]*weight.w;vec4 p=m*vec4(position,1.);vP=p.xyz;vN=mat3(m)*normal;vRest=position;${ghost ? '' : 'vC=chart;vPad=pad;'}vec4 q=modelViewMatrix*p;vView=(vec4(-q.xyz,0.)*viewMatrix).xyz;gl_Position=projectionMatrix*q;}`,
      fragmentShader: ghost ? 'precision highp float;varying vec3 vP;void main(){gl_FragColor=vec4(0.);}' : `precision highp float;${noise}uniform vec3 uSun,uSunDir,uSky,uGround,uBeadC;uniform vec4 uBead,uFog;uniform vec2 uFade;uniform float uShow,uSize;varying vec4 vC;varying vec3 vPad,vP,vN,vRest,vView;
float ridge(vec3 q){return noise(q.xy*vec2(1.,1.)+q.z*.7);}
void main(){float w=smoothstep(uFade.x,uFade.y,vC.w)*uShow;if(w<hash(gl_FragCoord.xy*.731+vRest.xy)*.98+.01)discard;
vec3 n=normalize(vN),v=normalize(vView);float back=vC.z,t=vC.y;bool finger=vC.x>-.5;
vec3 r=vRest*1000.;float pore=noise(r.xy*2.2+r.z*1.7)*.5+noise(r.zx*4.7+r.y*3.1)*.5,mottle=noise(r.xz*.10+r.y*.13);
float fp=0.,crease=0.,nail=0.;float px=max(fwidth(vPad.x)+fwidth(vPad.y),.0001);
if(finger){vec2 q=vPad.xy-vec2(0.,9.);float a=length(q*vec2(1.,.72)+vec2(sin(q.y*.35)*.9,0.));fp=sin(a*12.5+noise(q*.5)*4.)*smoothstep(.1,-.5,back)*smoothstep(-.05,.35,t)*smoothstep(.40,.12,px);
 float f0=exp(-pow((t+.02)*9.,2.));crease=(smoothstep(.45,.85,noise(vec2(vPad.x*.35,t*46.)))*.55+.45)*f0*(back>0.?.9:1.1);
 vec2 nq=vec2(vPad.x/6.3,(vPad.y-14.)/8.2);float nn=pow(abs(nq.x),3.2)+pow(abs(nq.y),2.6);nail=smoothstep(1.,.86,nn)*smoothstep(.15,.45,back);}
crease+=smoothstep(.62,.80,noise(r.xz*vec2(.16,.055)+r.y*.05))*smoothstep(-.2,-.75,back)*.35;
vec3 e1=dFdx(vP),e2=dFdy(vP);float hgt=(fp*.055+pore*.07-crease*.30)*.001*uSize;vec2 dh=vec2(dFdx(hgt),dFdy(hgt));vec3 c1=cross(e2,n),c2=cross(n,e1);float det=dot(e1,c1);if(abs(det)>1e-14)n=normalize(abs(det)*n-sign(det)*(dh.x*c1+dh.y*c2)*smoothstep(1.5,.2,px));
vec3 base=mix(vec3(.62,.375,.265),vec3(.70,.44,.32),mottle)*(.94+.10*pore);base=mix(base,vec3(.72,.36,.27),smoothstep(.4,1.,t)*.45*step(-.5,vC.x)+smoothstep(-.3,-.9,back)*.22);base*=1.-crease*.34;base*=1.+fp*.035;base=mix(base,vec3(.80,.52,.43),nail);
float nl=dot(n,uSunDir),wrap=max(0.,(nl+.32)/1.32);vec3 c=base*(uSun*mix(vec3(max(0.,nl)),vec3(wrap,wrap*.62,wrap*.42),.42)+uSky*(.62+.38*n.y)+uGround*(.5-.5*n.y));
vec3 h=normalize(uSunDir+v);float gloss=mix(.05,.30,nail)*(.75+.5*pore);c+=uSun*pow(max(0.,dot(n,h)),mix(26.,120.,nail))*gloss*step(0.,nl);float fr=pow(1.-max(0.,dot(n,v)),4.);c+=uSky*fr*.30;
c+=uSun*vec3(1.,.26,.10)*pow(max(0.,dot(-v,uSunDir)),3.)*fr*1.5; // 해를 등진 손가락 가장자리가 붉게 비친다
if(uBead.w>0.){vec3 d=uBead.xyz-vP;float l=length(d);d/=l;float k=1./(1.+pow(l/uBead.w,2.)*1.);c+=uBeadC*base*(max(0.,dot(n,d))*2.6+.55*max(0.,.6+dot(n,d)))*k+uBeadC*vec3(1.,.16,.05)*pow(k,2.2)*.9;}
c=mix(c,uFog.rgb,uFog.a);
c=c*(2.51*c*.6+.03)/(c*.6*(2.43*c*.6+.59)+.14)*.6;gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);}`}))
    this.mesh.frustumCulled = false; if (ghost) this.mesh.renderOrder = -30; else this.mesh.add(this.sleeve = cuff(u, this.wrist = {value: new THREE.Matrix4()}, look === 'giant'))
  }
  // joints: 25×7. to: 방 → 이 손이 놓인 자리의 행렬(없으면 그대로)
  set(joints, to, elbow) { const q = this.q ??= new THREE.Quaternion(), p = this.p ??= new THREE.Vector3(), s = this.s ??= new THREE.Vector3(1, 1, 1), b = this.b ??= new THREE.Matrix4(); for (let i = 0; i < 25; i++) { const o = i*7; p.set(joints[o], joints[o+1], joints[o+2]); q.set(joints[o+3], joints[o+4], joints[o+5], joints[o+6]); this.mats[i].compose(p, q, s).multiply(b.fromArray(this.bind, i*16)); if (to) this.mats[i].premultiply(to) }
    if (this.wrist) { // 소매는 손목에서 팔꿈치 쪽으로 뻗는다
      p.set(joints[0], joints[1], joints[2]); q.set(joints[3], joints[4], joints[5], joints[6]); if (elbow) { const z = this.z ??= new THREE.Vector3(), y = this.y ??= new THREE.Vector3(), x = this.x ??= new THREE.Vector3(), e = this.e ??= new THREE.Vector3(); z.set(0, 0, 1).applyQuaternion(q); e.set(...elbow).sub(p).normalize(); z.multiplyScalar(.55).add(e).normalize(); y.set(0, 1, 0).applyQuaternion(q); x.crossVectors(y, z).normalize(); y.crossVectors(z, x); q.setFromRotationMatrix(b.makeBasis(x, y, z)) } this.wrist.value.compose(p, q, s); if (to) this.wrist.value.premultiply(to)
    }
  }
}
