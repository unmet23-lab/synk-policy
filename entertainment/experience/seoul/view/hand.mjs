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
// 손목에서 팔 쪽으로 이어지는 먹빛 소매. 주름은 모양으로, 올은 셈으로 만든다
function cuff(u, wrist, melt) {
  const P = [], C = [], I = [], R = 72, L = 56; for (let i = 0; i <= L; i++) for (let k = 0; k <= R; k++) { const f = i < 3 ? 0 : (i-3)/(L-3), a = k/R*Math.PI*2, z = .012+f*.36, open = i < 3 ? [.80, .97, 1.03][i] : 1, r = (1+.62*f)*open, fold = (Math.sin(z*190+Math.sin(a*2+1)*1.6)*.030+Math.sin(z*96-a*1.0)*.045)*Math.min(1, f*9)*(1-.35*f)+Math.sin(a*3+z*20)*.02; P.push(Math.cos(a)*.0365*(r+fold), Math.sin(a)*.0265*(r+fold)-.003, z+(i === 0 ? .006 : 0)); C.push(a, f, i < 3 ? 0 : 1) }
  for (let i = 0; i < L; i++) for (let k = 0; k < R; k++) { const a = i*(R+1)+k, b = a+R+1; I.push(a, a+1, b, a+1, b+1, b) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('cloth', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals()
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: {...u, uWrist: wrist}, side: THREE.DoubleSide, transparent: melt, vertexShader: 'uniform mat4 uWrist;attribute vec3 cloth;varying vec3 vC,vN,vView,vP;void main(){vC=cloth;vec4 p=uWrist*vec4(position,1.);vP=p.xyz;vN=normalize(mat3(uWrist)*normal);vec4 q=modelViewMatrix*p;vView=(vec4(-q.xyz,0.)*viewMatrix).xyz;gl_Position=projectionMatrix*q;}',
    fragmentShader: `precision highp float;${noise}uniform vec3 uSun,uSunDir,uSky,uGround,uBeadC;uniform vec4 uBead,uFog;varying vec3 vC,vN,vView,vP;void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),v=normalize(vView);vec2 q=vec2(vC.x*46.,vC.y*300.);float px=fwidth(q.y);float knit=mix(.5,.5+.5*sin(q.y+sin(q.x*2.)*1.4)*sin(q.x*2.),smoothstep(3.,.6,px));float fuzz=noise(q*2.3)*.5+noise(q*.7)*.5;vec3 base=vec3(.034,.035,.038)*(.55+.55*knit+.5*fuzz);float nl=dot(n,uSunDir);vec3 c=base*(uSun*max(0.,nl)*1.2+uSky*(.62+.38*n.y)*1.3+uGround*(.5-.5*n.y));c+=(uSky*.05+uSun*.05*max(0.,nl+.4))*pow(1.-abs(dot(n,v)),2.6);
if(uBead.w>0.){vec3 d=uBead.xyz-vP;float l=length(d);c+=uBeadC*base*max(0.,dot(n,d/l)+.2)*3./(1.+pow(l/uBead.w,2.));}if(!gl_FrontFacing)c*=.25;float f=clamp(uFog.a*(1.+vC.y*2.2),0.,1.);c=mix(c,uFog.rgb,f);c=c*(2.51*c*.6+.03)/(c*.6*(2.43*c*.6+.59)+.14)*.6;gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),${melt ? '1.-smoothstep(.25,.95,vC.y)' : '1.'});}`})); m.renderOrder = melt ? -5 : 0; m.frustumCulled = false; return m
}
// 살결 그림 셋. 결(tN), 그늘과 살빛과 붉은 기(tLook), 손톱 자리(tNail). 만드는 곳은 exp-boss/bake/palm.py
export async function loadSkin(base) {
  const [n, look, nail] = await Promise.all(['hand-n.jpg', 'hand-look.webp', 'hand-look-a.webp'].map(f => new THREE.TextureLoader().loadAsync(base+f))); for (const t of [n, look, nail]) { t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = 4 } return {n, look, nail}
}
// 하늘의 큰 손은 손가락 끝 윤곽이 각져 보이므로, 모서리마다 가운데 점을 하나 더 넣고 두 끝의 결을 따라 부풀린다
function smooth(d) {
  const n = d.position.length/3, mid = new Map(), E = [], I = [], at = (a, b) => { const k = a < b ? a*65536+b : b*65536+a; let i = mid.get(k); if (i === undefined) { mid.set(k, i = n+E.length); E.push([a, b]) } return i }
  for (let i = 0; i < d.index.length; i += 3) { const [a, b, c] = d.index.subarray(i, i+3), x = at(a, b), y = at(b, c), z = at(c, a); I.push(a, x, z, x, b, y, z, y, c, x, y, z) }
  const more = (k, size) => { const o = new d[k].constructor((n+E.length)*size); o.set(d[k]); E.forEach(([a, b], e) => { for (let c = 0; c < size; c++) o[(n+e)*size+c] = (d[k][a*size+c]+d[k][b*size+c])/2 }); return o }
  const out = {...d, index: new Uint32Array(I), position: more('position', 3), normal: more('normal', 4), uv: more('uv', 2), ridge: more('ridge', 2), joints: new Uint8Array((n+E.length)*4), weight: new Uint8Array((n+E.length)*4)}; out.joints.set(d.joints); out.weight.set(d.weight)
  E.forEach(([a, b], e) => {
    const o = (n+e)*3, p = out.position.slice(o, o+3); for (const v of [a, b]) { const m = [0, 1, 2].map(c => d.normal[v*4+c]), l = Math.hypot(...m) || 1, off = m.reduce((t, x, c) => t+(p[c]-d.position[v*3+c])*x/l, 0); for (let c = 0; c < 3; c++) out.position[o+c] -= off*m[c]/l*.375 }
    const w = new Map(); for (const v of [a, b]) for (let c = 0; c < 4; c++) if (d.weight[v*4+c]) w.set(d.joints[v*4+c], (w.get(d.joints[v*4+c]) || 0)+d.weight[v*4+c]); const top = [...w].sort((x, y) => y[1]-x[1] || x[0]-y[0]).slice(0, 4), sum = top.reduce((t, x) => t+x[1], 0); let left = 255; top.forEach(([j, x], c) => { const g = Math.min(left, Math.round(x/sum*255)); out.joints[(n+e)*4+c] = j; out.weight[(n+e)*4+c] = g; left -= g }); out.weight[(n+e)*4] += left
  }); return out
}
export class Hand {
  constructor(pack, name, look = 'flesh', art = {}) {
    let d = Object.fromEntries(['position', 'normal', 'uv', 'joints', 'weight', 'ridge', 'index', 'bind'].map(k => [k, pack[name+'.'+k]])); if (look === 'giant') d = smooth(d); const geo = this.geo = new THREE.BufferGeometry()
    for (const [k, n, unit] of [['position', 3], ['normal', 4, true], ['uv', 2, true], ['joints', 4], ['weight', 4, true], ['ridge', 2]]) if (look !== 'ghost' || !['normal', 'uv', 'ridge'].includes(k)) geo.setAttribute(k, new THREE.BufferAttribute(d[k], n, !!unit)); geo.setIndex(new THREE.BufferAttribute(d.index, 1))
    this.rest = bones(d.bind); this.bind = d.bind; this.mats = Array.from({length: 25}, () => new THREE.Matrix4()); this.look = look
    const u = this.u = {uBone: {value: this.mats}, uSun: {value: new THREE.Vector3(1, .9, .8)}, uSunDir: {value: new THREE.Vector3(.4, .8, .4)}, uSky: {value: new THREE.Vector3(.4, .42, .46)}, uGround: {value: new THREE.Vector3(.2, .17, .14)}, uBead: {value: new THREE.Vector4(0, 0, 0, 0)}, uBeadC: {value: new THREE.Vector3(1, .5, .2)}, uFog: {value: new THREE.Vector4(0, 0, 0, 0)}, uFade: {value: new THREE.Vector2(-.02, -.01)}, uShow: {value: 1}, uSize: {value: 1}, uDeep: {value: look === 'giant' ? .36 : .55}, tN: {value: art.n || null}, tLook: {value: art.look || null}, tNail: {value: art.nail || null}, uRoot: {value: new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().fromArray(d.bind).invert())}}
    const ghost = look === 'ghost'
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({uniforms: u, transparent: false, defines: name === 'left' ? {LEFT: 1} : {}, blending: ghost ? THREE.CustomBlending : THREE.NormalBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, vertexShader: `uniform mat4 uBone[25];attribute vec4 joints,weight;${ghost ? '' : 'attribute vec2 ridge;varying vec2 vUv,vRidge;varying vec3 vN,vRest,vView,vA,vB,vC;'}varying vec3 vP;
void main(){mat4 m=uBone[int(joints.x)]*weight.x+uBone[int(joints.y)]*weight.y+uBone[int(joints.z)]*weight.z+uBone[int(joints.w)]*weight.w;vec4 p=m*vec4(position,1.);vP=p.xyz;vec4 q=modelViewMatrix*p;${ghost ? '' : 'mat3 r=mat3(m);vN=r*normal.xyz;vA=r[0];vB=r[1];vC=r[2];vRest=position;vUv=uv;vRidge=ridge;vView=(vec4(-q.xyz,0.)*viewMatrix).xyz;'}gl_Position=projectionMatrix*q;}`,
      fragmentShader: ghost ? 'precision highp float;varying vec3 vP;void main(){gl_FragColor=vec4(0.);}' : `precision highp float;${noise}uniform vec3 uSun,uSunDir,uSky,uGround,uBeadC,uRoot;uniform vec4 uBead,uFog;uniform vec2 uFade;uniform float uShow,uSize,uDeep;uniform sampler2D tN,tLook,tNail;varying vec2 vUv,vRidge;varying vec3 vP,vN,vRest,vView,vA,vB,vC;
void main(){float w=smoothstep(uFade.x,uFade.y,distance(vRest,uRoot))*uShow;if(w<hash(gl_FragCoord.xy*.731+vRest.xy)*.98+.01)discard;
vec3 o=texture2D(tN,vUv).xyz*2.-1.,L=texture2D(tLook,vUv).rgb,g=normalize(vN),v=normalize(vView);
#ifdef LEFT
o.x=-o.x;
#endif
float nail=texture2D(tNail,vUv).r,ao=L.x,tone=L.y*2.,red=clamp((L.z-.1)*1.25,0.,1.),palm=vRidge.y*(1.-nail),turn=fwidth(vRidge.x);vec3 n=normalize(mix(g,normalize(mat3(vA,vB,vC)*o),uDeep)),dx=dFdx(vP),dy=dFdy(vP);
// uDeep: 낮게 드는 해와 아래서 비추는 도시 불빛이 힘줄과 마디를 깊게 파므로 결을 덜어 쓴다
// 다가가면 드러나는 것: 살갗의 잔결과 손바닥의 살결 줄
vec3 r=vRest*1000.;float px=max(length(fwidth(r)),.0001),pore=noise(r.xy*2.2+r.z*1.7)*.5+noise(r.zx*4.7+r.y*3.1)*.5,near=smoothstep(1.2,.2,px),line=palm*smoothstep(.42,.16,turn),ph=(vRidge.x+.55*noise(vRest.yz*620.)+.22*noise(vRest.yz*1900.))*6.2832;
{vec3 c1=cross(dy,n),c2=cross(n,dx);float det=dot(dx,c1),hgt=(pore*.07*(1.-nail)*near+cos(ph)*.022*line)*.001*uSize;vec2 dh=vec2(dFdx(hgt),dFdy(hgt));if(abs(det)>1e-14)n=normalize(abs(det)*n-sign(det)*(dh.x*c1+dh.y*c2));}
vec3 base=vec3(.66,.405,.290)*tone*(.95+.10*pore);base=mix(base,base*vec3(1.10,.70,.66),red*.75);base=mix(base,base*vec3(1.10,1.14,1.20),nail);base*=1.-.06*line*(.5-.5*cos(ph));
float nl=dot(n,uSunDir),wrap=max(0.,(nl+.32)/1.32);vec3 lit=uSun*mix(vec3(max(0.,nl)),vec3(wrap,wrap*.62,wrap*.42),.42),c=base*(lit*mix(vec3(ao),vec3(1.),vec3(.55,.38,.32))+(uSky*(.62+.38*n.y)+uGround*(.5-.5*n.y))*mix(vec3(ao),vec3(1.),vec3(.22,.06,.03)));
vec3 h=normalize(uSunDir+v);float gloss=mix(.06,.30,nail)*(.75+.5*pore)*ao;c+=uSun*pow(max(0.,dot(n,h)),mix(26.,120.,nail))*gloss*step(0.,nl);float fr=pow(1.-max(0.,max(dot(n,v),dot(g,v))),4.);c+=uSky*fr*.30*ao;
c+=uSun*vec3(1.,.26,.10)*pow(max(0.,dot(-v,uSunDir)),3.)*fr*1.5; // 해를 등진 손가락 가장자리가 붉게 비친다
if(uBead.w>0.){vec3 d=uBead.xyz-vP;float l=length(d);d/=l;float k=1./(1.+pow(l/uBead.w,2.)*1.);c+=uBeadC*base*(max(0.,dot(n,d))*2.6+.55*max(0.,.6+dot(n,d)))*k*mix(ao,1.,.4)+uBeadC*vec3(1.,.16,.05)*pow(k,2.2)*.9;}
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
