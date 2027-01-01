// 실제 크기의 남산. 멀리 있는 도시는 진짜 건물 31만 채를 블렌더로 구운 한 바퀴 그림이고, 해와 안개와 동네의 불빛은 여기서 섞는다.
// 자리는 미터, 원점은 전망대에 선 손님의 눈 아래 바닥, 앞(-z)이 북쪽이다. 돌려 세우는 일은 play가 한다.
import * as THREE from '../three.module.js'
import {noise, shared} from './glsl.mjs'
import {ribbon} from './route.mjs'
import {deck} from './deck.mjs'
import {topSun, topLight, KEYS} from '../logic/sky.mjs'
export const LOW = -40*Math.PI/180, HIGH = 5*Math.PI/180
const img = (url, linear = true, max = 8192) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { try { let src = i; if (i.width > max) { src = document.createElement('canvas'); src.width = max; src.height = Math.round(i.height*max/i.width); const x = src.getContext('2d'); if (!x) throw new Error('CANVAS_2D'); x.drawImage(i, 0, 0, src.width, src.height) } const t = new THREE.Texture(src); t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = linear ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = linear; t.anisotropy = 4; t.needsUpdate = true; ok(t) } catch (e) { no(e) } }; i.onerror = e => /\.avif$/i.test(url) ? img(url.replace(/\.avif$/i, '.webp'), linear, max).then(ok, no) : no(e); i.src = url })
export async function loadTop(base = 'assets/', max = 8192) { const [base_, sunA, sunB, night, far, sky, alive] = await Promise.all([img(base+'view-base.avif', true, max), img(base+'view-sun-a.avif', true, max), img(base+'view-sun-b.avif', true, max), img(base+'view-night.avif', true, max), img(base+'view-far.webp', false), img(base+'clouds.webp', true), fetch(base+'view-alive.json').then(r => r.json())]); return {base: base_, sunA, sunB, night, far, sky, alive} }
const common = `precision highp float;${noise}uniform vec3 uSunDir,uSunC,uSkyLow,uSkyHigh,uGlow,uHaze;uniform float uTime,uNight,uExpose,uHandShade;uniform vec3 uHandDir;uniform sampler2D uClouds;const float PI=3.14159265;
vec3 heaven(vec3 d){float h=max(0.,d.y),s=max(0.,dot(d,uSunDir));vec3 c=mix(uSkyLow,uSkyHigh,pow(h,.42));vec2 f=normalize(d.xz+1e-5),g=normalize(uSunDir.xz);float side=.5+.5*dot(f,g);c+=uGlow*exp(-h*5.5)*(.16+.84*pow(side,3.));c+=uSunC*(pow(s,420.)*3.+pow(s,24.)*.16+pow(s,5.)*.05);return c;}
vec3 film(vec3 c){c*=uExpose;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}`
export class Top {
  constructor(tex, city) {
    this.group = new THREE.Group(); this.city = city; const u = this.u = {uSunDir: {value: new THREE.Vector3()}, uSunC: {value: new THREE.Vector3()}, uSkyLow: {value: new THREE.Vector3()}, uSkyHigh: {value: new THREE.Vector3()}, uGlow: {value: new THREE.Vector3()}, uHaze: {value: new THREE.Vector3()}, uTime: {value: 0}, uNight: {value: 0}, uExpose: {value: 1}, uHandShade: {value: 0}, uHandDir: {value: new THREE.Vector3(0, 1, 0)}, uClouds: {value: tex.sky},
      uBase: {value: tex.base}, uSunA: {value: tex.sunA}, uSunB: {value: tex.sunB}, uLamps: {value: tex.night}, uFar: {value: tex.far}, uMixA: {value: new THREE.Vector3()}, uMixB: {value: new THREE.Vector3()}, uAmb: {value: new THREE.Vector3()}, uArea: shared.uArea, uMap: shared.uMap, uLit: {value: new Float32Array(9)}, uCity: {value: 0}, uBeat: {value: new THREE.Vector2(-1, 0)}, uEyeAt: {value: new THREE.Vector3(...tex.alive.eye)}, uCenter: {value: new THREE.Vector2(...city.head.center)}}
    this.eye = tex.alive.eye; const eyeY = this.eyeY = 1.6
    // 도시: 화소마다의 거리로 실제 자리를 되살려 안개, 동네, 손 그림자를 입힌다
    const far = 30000, band = new THREE.SphereGeometry(far, 96, 16, 0, Math.PI*2, Math.PI/2-HIGH, HIGH-LOW)
    this.ring = new THREE.Mesh(band, new THREE.ShaderMaterial({uniforms: u, side: THREE.BackSide, depthWrite: true, transparent: false, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${common}uniform sampler2D uBase,uFar,uSunA,uSunB,uLamps,uArea;uniform vec3 uMixA,uMixB,uAmb,uEyeAt;uniform vec4 uMap;uniform vec2 uCenter,uBeat;uniform float uLit[9],uCity;varying vec3 vD;
void main(){vec3 d=normalize(vD);float lon=atan(d.x,-d.z),lat=asin(d.y);vec2 uv=vec2(lon/(2.*PI)+.5,(lat-(${LOW.toFixed(6)}))/${(HIGH-LOW).toFixed(6)});vec2 dx=dFdx(uv),dy=dFdy(uv);if(abs(dx.x)>.5)dx.x=0.;if(abs(dy.x)>.5)dy.x=0.;
vec3 b=textureGrad(uBase,uv,dx,dy).rgb;float land=smoothstep(.02,.07,max(b.r,max(b.g,b.b)));vec3 air=heaven(d);if(land<.01){gl_FragColor=vec4(film(air),1.);return;}vec2 fw=textureGrad(uFar,uv,dx,dy).rg;float dist=exp(fw.r*9.6+1.6)-4.95;vec3 at=d*dist;vec2 km=uEyeAt.xy+vec2(at.x,-at.z)*.001;
vec3 a=textureGrad(uSunA,uv,dx,dy).rgb,s=textureGrad(uSunB,uv,dx,dy).rgb;float sun=dot(a,uMixA)+dot(s,uMixB);float wet=fw.g;b*=b;
float shade=1.-uHandShade*smoothstep(.93,.985,dot(normalize(at-uHandDir*9000.),-uHandDir));
vec3 c=b*uAmb+b/max(.02,dot(b,vec3(.3,.5,.2)))*pow(sun*1.9*sqrt(max(.02,dot(b,vec3(.3,.5,.2)))),2.)*uSunC*shade;
if(wet>.5){vec2 q=km*vec2(15.,26.);float n1=noise(q*3.+uTime*.15),n2=noise(q*11.-uTime*.3);vec3 n=normalize(vec3((n1-.5)*.10+(n2-.5)*.07,1.,(n2-.5)*.12));vec3 r=reflect(d,n);r.y=abs(r.y);float f=.04+.96*pow(1.-max(0.,-dot(d,n)),5.);c=heaven(r)*f+uSunC*pow(max(0.,dot(r,uSunDir)),180.)*2.6*f+c*.12;}
vec2 mp=vec2(km.x-uCenter.x,-(km.y-uCenter.y)),mu=(mp-uMap.xy)/uMap.zw;mu.y=1.-mu.y;vec4 ar=texture2D(uArea,mu);int id=int(ar.r*255./28.);float pick=0.;for(int i=0;i<9;i++)if(i==id)pick=uLit[i];pick*=ar.g*step(0.,mu.x)*step(mu.x,1.)*step(0.,mu.y)*step(mu.y,1.);
vec3 lamps=textureGrad(uLamps,uv,dx,dy).rgb;lamps*=lamps*7.;float tw=.86+.28*noise(vec2(uv.x*2600.,uv.y*330.)+floor(uTime*3.)*.17);
float spread_=clamp((uCity*1.35-dist/14000.)*5.,0.,1.);float ring=exp(-pow((dist-uBeat.x)/(260.+uBeat.x*.10),2.))*uBeat.y;
float on=mix(.16,1.,spread_)*uNight+pick*(.35+.85*uNight);c+=lamps*on*tw*(1.+1.5*pick+2.6*ring);c+=vec3(1.,.55,.2)*(ring*.10+pick*.022*uNight)*(1.-wet);
float fog=1.-exp(-dist*mix(.000050,.000034,uNight));vec3 hd=normalize(vec3(d.x,.012,d.z));float hs=max(0.,dot(hd,uSunDir));vec3 hz=heaven(hd)-uSunC*(pow(hs,420.)*3.+pow(hs,24.)*.13);c=mix(c,hz*mix(1.,.9,uNight),fog);c=mix(air,c,land);
gl_FragColor=vec4(film(c),1.);}`})); this.ring.renderOrder = -10; this.ring.frustumCulled = false
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(far*1.02, 48, 24), new THREE.ShaderMaterial({uniforms: u, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${common}varying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=heaven(d);if(d.y>.0){vec2 p=d.xz/(d.y+.16);float k=texture2D(uClouds,p*.085+uTime*.0006).r,m=texture2D(uClouds,p*.21-uTime*.0009+.3).r;float a=smoothstep(.46,.86,k*.72+m*.34)*smoothstep(.0,.13,d.y);float s=max(0.,dot(d,uSunDir));vec3 lit=mix(uSkyLow*1.05,uSunC*(.34+.9*pow(s,6.))+uGlow*.55,.62)*(1.-.35*k);c=mix(c,lit,a*.80);vec2 g=floor(d.xz/(d.y+.4)*210.);float st=step(.9975,hash(g))*smoothstep(.05,.4,d.y)*uNight*(1.-a);c+=st*vec3(.8,.9,1.)*.22*(.6+.4*sin(uTime*2.+hash(g)*60.));}
else c=heaven(vec3(d.x,0.,d.z))*mix(.10,1.,smoothstep(-.6,0.,d.y));gl_FragColor=vec4(film(c),1.);}`})); this.dome.renderOrder = -12; this.dome.frustumCulled = false
    // 해
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*(modelViewMatrix*vec4(0.,0.,0.,1.)+vec4(position.xy*6200.,0.,0.));}', fragmentShader: 'precision highp float;uniform vec3 uSunC;uniform float uNight;varying vec2 vUv;void main(){float r=length(vUv);float g=smoothstep(.135,.118,r)*1.4+exp(-r*8.)*.5;gl_FragColor=vec4(min(vec3(1.),uSunC*g*.7)*smoothstep(1.,.5,r),1.);}'})); this.disc.renderOrder = -11; this.disc.frustumCulled = false
    this.cars = this.#cars(tex.alive); this.reds = this.#reds(tex.alive); this.route = new THREE.Group(); this.group.add(this.dome, this.disc, this.ring, this.cars, this.reds, this.route); this.deck = deck({...u, uSunDir: {value: new THREE.Vector3()}}); for (const o of this.group.children) if (o !== this.disc) o.position.y = eyeY
    this.group.add(this.deck)
  }
  // 모형의 km(가운데 기준) → 이 자리의 미터
  at(x, z, h) { return new THREE.Vector3((x+this.city.head.center[0]-this.eye[0])*1000, h-this.eye[2]*1000, (z-(this.city.head.center[1]-this.eye[1]))*1000) }
  #point(p) { return [p[0]-this.eye[0]*1000, p[2]-this.eye[2]*1000, -(p[1]-this.eye[1]*1000)] }
  // 큰길을 달리는 차: 오는 쪽은 희고 가는 쪽은 붉다. 점마다 제 길 위의 자리를 스스로 셈한다
  #cars(alive) {
    const A = [], B = [], C = []; let left = 5200; const hash = n => { const s = Math.sin(n*127.1)*43758.5; return s-Math.floor(s) }; let k = 0
    for (const line of alive.cars) for (let i = 1; i < line.length && left > 0; i++) { const a = this.#point(line[i-1]), b = this.#point(line[i]), l = Math.hypot(b[0]-a[0], b[2]-a[2]), many = l/120; for (let j = 0; j < many && left > 0; j++) { if (hash(k++) > Math.min(1, many)) continue; const to = hash(k+7) > .5, off = 6*(to ? 1 : -1), nx = -(b[2]-a[2])/l*off, nz = (b[0]-a[0])/l*off, s = to ? a : b, e = to ? b : a; A.push(s[0]+nx, s[1], s[2]+nz); B.push(e[0]+nx, e[1], e[2]+nz); C.push(hash(k+3), (9+8*hash(k+5))/l, hash(k+9)); left-- } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('to', new THREE.Float32BufferAttribute(B, 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(C, 3))
    const m = new THREE.Points(g, new THREE.ShaderMaterial({uniforms: {uTime: this.u.uTime, uNight: this.u.uNight, uPx: {value: 1}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec3 to,seed;uniform float uTime,uPx,uNight;varying vec3 vC;void main(){vec3 p=mix(position,to,fract(seed.x+uTime*seed.y));vec4 q=modelViewMatrix*vec4(p,1.);float d=length(q.xyz);vec3 go=normalize((modelViewMatrix*vec4(to-position,0.)).xyz);float toMe=dot(go,normalize(-q.xyz));vC=mix(vec3(1.,.13,.05)*.6,vec3(1.,.88,.68),smoothstep(-.1,.1,toMe))*uNight*clamp(1500./d,.14,.9);gl_Position=projectionMatrix*q;gl_PointSize=clamp(5200./d,1.3,4.)*uPx;}', fragmentShader: 'precision mediump float;varying vec3 vC;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(vC*smoothstep(1.,.1,r),1.);}'})); m.frustumCulled = false; m.renderOrder = -8; return m
  }
  #reds(alive) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(alive.tall.flatMap(p => { const q = this.#point(p); return [q[0], q[1]+4, q[2]] }), 3)); g.setAttribute('seed', new THREE.Float32BufferAttribute(alive.tall.map((_, i) => (i*.618)%1), 1))
    const m = new THREE.Points(g, new THREE.ShaderMaterial({uniforms: {uTime: this.u.uTime, uNight: this.u.uNight, uPx: {value: 1}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float seed;uniform float uTime,uPx,uNight;varying float vA;void main(){vec4 q=modelViewMatrix*vec4(position,1.);vA=(.25+.75*pow(.5+.5*sin(uTime*2.4+seed*6.28),6.))*uNight;gl_Position=projectionMatrix*q;gl_PointSize=clamp(9000./length(q.xyz),2.,6.)*uPx;}', fragmentShader: 'precision mediump float;varying float vA;void main(){float r=length(gl_PointCoord*2.-1.);gl_FragColor=vec4(vec3(1.,.10,.05)*smoothstep(1.,0.,r)*vA,1.);}'})); m.frustumCulled = false; m.renderOrder = -8; return m
  }
  // 모형에서 이은 길을 진짜 크기로. 가까울수록 굵게 보이지 않게 거리에 맞춰 폭을 준다
  setRoute(legs) {
    for (const c of this.route.children) { c.geometry.dispose(); c.material.dispose() } this.route.clear(); this.legs = legs.map(points => {
      const v = points.map(([x, , z]) => { const p = this.at(x, z, 0); p.y = this.city.trueHeight(x, z)+70-this.eye[2]*1000; return p }), {geo, long} = ribbon(v.map(p => [p.x, p.y, p.z]), 1, {sides: 5}), u = {uHead: {value: 0}, uTime: this.u.uTime, uNight: this.u.uNight, uFar: {value: 1}}
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float run;varying float vR,vD;varying vec3 vN,vV;void main(){vR=run;vec4 c=modelViewMatrix*vec4(position,1.);float d=length(c.xyz);vD=d;vec3 p=position+normal*(5.+d*.0021);vN=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(p,1.);vV=normalize(-q.xyz);gl_Position=projectionMatrix*q;}',
        fragmentShader: 'precision highp float;uniform float uHead,uTime,uNight;varying float vR,vD;varying vec3 vN,vV;void main(){if(vR>uHead)discard;float f=pow(max(0.,dot(normalize(vN),normalize(vV))),1.6);float p=pow(max(0.,1.-abs(fract(vR/1500.-uTime*.22)-.5)*2.),16.);vec3 c=(vec3(1.,.60,.20)*(.85+.5*uNight)+vec3(1.,.8,.5)*(p*1.2+exp(-(uHead-vR)/260.)*1.6))*f*exp(-vD*.000035);gl_FragColor=vec4(pow(c,vec3(.8)),1.);}'})); m.frustumCulled = false; m.renderOrder = -7; this.route.add(m); return {u, long}
    })
  }
  // u: 하늘의 때(logic/sky.mjs), city: 온 도시에 불이 번진 만큼, legs: 길이 이어진 만큼
  frame(time, u, city, reveal, lit, px = 1) {
    const L = topLight(u), U = this.u, d = topSun(u); U.uTime.value = time; U.uSunDir.value.set(...d); U.uSunC.value.set(...L.sun); U.uSkyLow.value.set(...L.low); U.uSkyHigh.value.set(...L.high); U.uGlow.value.set(...L.glow); U.uAmb.value.set(...L.amb); U.uNight.value = L.night; U.uExpose.value = L.expose; U.uCity.value = city; U.uLit.value.set(lit)
    const w = [0, 0, 0, 0, 0, 0], k = Math.min(KEYS.length-1, Math.max(0, KEYS.findIndex((v, i) => u < (KEYS[i+1] ?? 99)))), f = k >= KEYS.length-1 ? 0 : Math.min(1, Math.max(0, (u-KEYS[k])/(KEYS[k+1]-KEYS[k]))), on = Math.min(1, Math.max(0, (1.02-u)/.07)); w[k] = (1-f)*on; if (k < 5) w[k+1] = f*on; U.uMixA.value.set(w[0], w[1], w[2]); U.uMixB.value.set(w[3], w[4], w[5])
    this.disc.position.set(d[0]*24000, d[1]*24000+this.eyeY, d[2]*24000); this.disc.visible = u < 1.12; this.cars.material.uniforms.uPx.value = this.reds.material.uniforms.uPx.value = px
    ;(this.legs || []).forEach((l, i) => { l.u.uHead.value = Math.min(1, Math.max(0, reveal-i))*l.long*1.02 }); return L
  }
}
