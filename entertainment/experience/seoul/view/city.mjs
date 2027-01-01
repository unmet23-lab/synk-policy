// 바닥에서 솟는 하얀 종이 서울. 땅은 등고선대로 자른 켜, 건물은 진짜 바닥 모양과 높이다. 짓는 법은 bake/city.py에 있다.
import * as THREE from '../three.module.js'
import {shared, lit} from './glsl.mjs'
import {gunzip} from '../logic/gunzip.mjs'
export const load = (url, linear = true, max = 4096) => new Promise((ok, no) => new THREE.TextureLoader().load(url, t => { try { if (t.image.width > max) { const c = document.createElement('canvas'), i = t.image; c.width = max; c.height = Math.round(i.height*max/i.width); const x = c.getContext('2d'); if (!x) throw new Error('CANVAS_2D'); x.drawImage(i, 0, 0, c.width, c.height); t.image = c; t.needsUpdate = true } t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; if (!linear) { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false } else { t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter } ok(t) } catch (e) { no(e) } }, undefined, e => /\.avif$/i.test(url) ? load(url.replace(/\.avif$/i, '.webp'), linear, max).then(ok, no) : no(e)))
const makeCanvas = (w, h) => typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), {width: w, height: h})
const decodeImage = async url => { if (typeof createImageBitmap === 'function') { const blob = await (await fetch(url)).blob(); try { return await createImageBitmap(blob, {colorSpaceConversion: 'none', premultiplyAlpha: 'none'}) } catch { try { return await createImageBitmap(blob) } catch {} } } return await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url }) }
const pixels = async url => { const b = await decodeImage(url), w = b.width || b.naturalWidth, h = b.height || b.naturalHeight, c = makeCanvas(w, h), x = c.getContext('2d', {willReadFrequently: true}) || c.getContext('2d'); if (!x) { b.close?.(); throw new Error('CANVAS_2D') } x.drawImage(b, 0, 0); b.close?.(); return x.getImageData(0, 0, w, h) }
const unzip = async r => typeof DecompressionStream === 'function' ? new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : gunzip(new Uint8Array(await r.arrayBuffer()))
export async function loadCity(base = 'assets/', max = 4096) {
  const [head, blob, top, area, high] = await Promise.all([fetch(base+'city.json').then(r => r.json()), fetch(base+'city.bin.gz').then(unzip), load(base+'city-top.webp', true, max), load(base+'city-area.png', false), pixels(base+'city-high.png')])
  const n = head.points, m = head.corners, tall = new Float32Array(high.width*high.height), base2 = new Float32Array(tall.length), half = new Uint16Array(tall.length)
  for (let i = 0, k = 0; i < tall.length; i++, k += 4) { tall[i] = (high.data[k]*256+high.data[k+1])/65535*head.most; base2[i] = high.data[k+2]/255*head.most }
  for (let y = 0; y < high.height; y++) for (let x = 0; x < high.width; x++) half[(high.height-1-y)*high.width+x] = THREE.DataUtils.toHalfFloat(tall[y*high.width+x])
  const highTex = new THREE.DataTexture(half, high.width, high.height, THREE.RedFormat, THREE.HalfFloatType); highTex.minFilter = highTex.magFilter = THREE.LinearFilter; highTex.needsUpdate = true
  shared.uTop.value = top; shared.uArea.value = area; shared.uHigh.value = highTex; shared.uMap.value.set(...head.map)
  let at = 0; const cut = (K, len) => { const a = new K(blob, at, len); at += len*K.BYTES_PER_ELEMENT; return a }
  const index = cut(Uint32Array, m), geo = new THREE.BufferGeometry(); geo.setIndex(new THREE.BufferAttribute(index, 1))
  geo.setAttribute('position', new THREE.BufferAttribute(cut(Int16Array, n*4), 4, true)); geo.setAttribute('anchor', new THREE.BufferAttribute(cut(Int16Array, n*2), 2, true)); geo.setAttribute('face', new THREE.BufferAttribute(cut(Int8Array, n*4), 4, true)); geo.setAttribute('info', new THREE.BufferAttribute(cut(Uint8Array, n*4), 4, false))
  const [mx, mz, mw, mh] = head.map, W = high.width, H = high.height
  const read = (arr, x, z) => { const u = Math.min(W-1.001, Math.max(0, (x-mx)/mw*W-.5)), v = Math.min(H-1.001, Math.max(0, (z-mz)/mh*H-.5)), i = u|0, j = v|0, f = u-i, g = v-j, k = j*W+i; return (arr[k]*(1-f)+arr[k+1]*f)*(1-g)+(arr[k+W]*(1-f)+arr[k+W+1]*f)*g }
  return {head, geo, tall: (x, z) => read(tall, x, z), ground: (x, z) => read(base2, x, z), trueHeight: (x, z) => 14+Math.max(0, read(base2, x, z)*1000-14)/2.35, km: (lon, lat) => [(lon-head.origin[0])*head.origin[2]-head.center[0], -((lat-head.origin[1])*head.origin[3]-head.center[1])]}
}
export function cityMesh(city) {
  const {head, geo} = city, [sx, sy] = head.scale, near = head.marks.namsan, group = new THREE.Group()
  // 남산이 먼저 솟고 물결이 바깥으로 번진다. 땅은 제 자리마다, 건물은 한 덩어리로 조금 늦게 올라온다
  const rise = `uniform float uWave;float up(vec2 a,float late){float d=length((a-vec2(${near[0]},${near[2]}))*vec2(.86,1.));float t=clamp((uWave-d*.27-late)/1.15,0.,1.);t=1.-pow(1.-t,3.);return t+sin(t*9.4248)*.045*(1.-t);}`
  const mat = new THREE.ShaderMaterial({uniforms: shared, vertexShader: `precision highp float;${rise}attribute vec2 anchor;attribute vec4 face,info;varying vec3 vP,vN;varying vec4 vI;varying float vH,vUp;
void main(){vec3 p=position.xyz*vec3(${sx},${sy},${sx});vec2 a=anchor*${sx};float kind=floor(info.x+.5),h=info.y*.004;bool land=kind<1.5;
float edge=smoothstep(1.,.80,length(a/vec2(${head.radius.join()})));float g=land?0.:kind>5.5&&kind<7.5?p.y-h:p.y-h;float r=up(a,land?0.:.42+info.w*.0011),s=up(a,0.);
float low=.014;if(land)p.y=mix(min(p.y,low),p.y,edge)*s;else{g=mix(min(g,low),g,edge)*s;p.y=g+(position.y*${sy}-max(position.y*${sy}-h,-9.)>0.?h:0.)*r;}
vUp=uWave-length((p.xz-vec2(${near[0]},${near[2]}))*vec2(.86,1.))*.27;vP=p;vN=face.xyz;vI=vec4(kind,h,info.z/255.,info.w/255.);vH=h;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `${lit}varying vec3 vP,vN;varying vec4 vI;varying float vH,vUp;
void main(){if(vUp<noise(vP.xz*2.6)*.16+noise(vP.xz*17.)*.03)discard;vec3 n=normalize(vN);float kind=floor(vI.x+.5);bool side=abs(n.y)<.5,land=kind<1.5,build=!land;vec2 uv=mapUv(vP.xz);vec4 top=texture2D(uTop,uv);
float sun=sunny(vP+n*vec3(.006,0.,.006),.006),nl=max(0.,dot(n,uSunDir));
float fibre=noise(vP.xz*260.+vP.y*300.)*.5+noise(vP.xz*vec2(900.,240.)+vP.y*700.)*.5;
float ao=side?mix(.50,.95,smoothstep(0.,build?.055:.012,vH)):top.r;if(!side&&build)ao=max(ao,.72);
vec3 paper=vec3(.93,.915,.89)*(.94+.09*fibre)*(build?.95+.10*vI.z:1.);
vec3 c=paper*(uSun*nl*sun+(uSky*(.62+.38*n.y)+uGround*max(0.,.45-.45*n.y))*ao);
float pick=chosen(uv),night=uNight;
if(!side)c*=mix(1.,.55+.55*top.r,.85*(1.-uNight));if(!side){vec3 lane=mix(vec3(1.,.36,.08),vec3(1.,.66,.32),top.g*top.g)*top.g*top.g*(.7+.6*noise(vP.xz*30.));c+=lane*night*(land||kind>5.5?1.25:.2)*(1.+1.6*pick);}
else if(build){vec2 t=normalize(vec2(-n.z,n.x)+1e-5);vec2 q=vec2(dot(vP.xz,t)*88.,vP.y*118.);vec2 id=floor(q),f=fract(q);float w=max(fwidth(q.x),fwidth(q.y)),far=smoothstep(.35,1.1,w);
 float on=step(.56-.22*pick,hash(id+floor(vI.w*255.)*.37));float pane=smoothstep(.16,.24,f.x)*smoothstep(.84,.76,f.x)*smoothstep(.2,.3,f.y)*smoothstep(.86,.76,f.y);
 vec3 tint=mix(vec3(1.,.50,.18),vec3(1.,.80,.55),hash(id.yx+vI.w*91.));float lamp=mix(on*pane*3.2,.30+.55*hash(floor(vI.wz*255.)),far);if(kind>7.5)lamp*=.9;c+=tint*lamp*night*(.62+1.1*pick)*(.55+.45*smoothstep(0.,.02,vH));
 c+=vec3(1.,.62,.30)*top.g*night*.55*exp(-vH*42.);}
c+=vec3(1.,.70,.36)*pick*(1.-night)*.10;
gl_FragColor=vec4(film(c),1.);}`})
  for (const [start, count, x0, y0, z0, x1, y1, z1] of head.parts) { const g = new THREE.BufferGeometry(); g.index = geo.index; g.attributes = geo.attributes; g.setDrawRange(start, count); g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, y1+.1, z1)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); group.add(new THREE.Mesh(g, mat)) }
  // 한강: 동쪽에서 들어와 서쪽으로 흘러 나간다. 낮에는 하늘을, 밤에는 강가의 불빛을 길게 비춘다
  const [mx, mz, mw, mh] = head.map, water = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh, 1, 1).rotateX(-Math.PI/2).translate(mx+mw/2, .0045, mz+mh/2), new THREE.ShaderMaterial({uniforms: {...shared, uEyeKm: {value: new THREE.Vector3()}}, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${lit}uniform vec3 uEyeKm;varying vec3 vP;void main(){float e=length(vP.xz/vec2(${head.radius.join()}));vec2 uv=mapUv(vP.xz);vec4 t=texture2D(uTop,uv);float run=smoothstep(0.,.8,uFlow*25.-(11.-vP.x)-noise(vP.xz*3.)*1.2);float a=smoothstep(.99,.93,e)*run;if(a<.004||t.b<.3)discard;
vec3 v=normalize(uEyeKm-vP);vec2 q=vP.xz*vec2(16.,30.)+uTime*vec2(-.32,.05);vec3 n=normalize(vec3((noise(q)-.5)*.22+(noise(q*2.7+9.)-.5)*.12,1.,(noise(q+31.)-.5)*.28));
float f=.07+.93*pow(1.-max(0.,dot(n,v)),3.);vec3 deep=mix(vec3(.085,.165,.21),vec3(.012,.018,.030),uNight);float s=sunny(vP,.01);
vec3 c=deep*(uSky*.9+uSun*uSunDir.y*.6*s)+mix(vec3(.55,.66,.76),vec3(1.05,1.05,1.02),noise(vP.xz*vec2(.8,2.2)+n.xz*3.))*uSky*f*2.2;vec3 r=reflect(-v,n);c+=uSun*s*(pow(max(0.,dot(r,uSunDir)),220.)*9.+pow(max(0.,dot(r,uSunDir)),14.)*.55);
vec2 along=normalize(vP.xz-uEyeKm.xz);float g=0.;for(int i=1;i<=9;i++){float d=float(i)*.085;vec4 k=textureLod(uTop,mapUv(vP.xz+along*d+n.xz*.55*d),2.5);g+=k.g*(1.-k.b)*exp(-d*4.2)*.8;}
vec2 cross_=vec2(-along.y,along.x);float streak=noise(vec2(dot(vP.xz,cross_)*46.,dot(vP.xz,along)*5.+uTime*.12));c+=vec3(1.,.50,.19)*g*(.10+.95*streak*streak)*uNight;gl_FragColor=vec4(film(c)*a,a);}`})); water.renderOrder = 1; water.frustumCulled = false; group.add(water)
  // 진짜 마루에 떨어지는 그림자와 새어 나온 빛
  const wide = new THREE.Mesh(new THREE.PlaneGeometry(mw*1.5, mh*1.5).rotateX(-Math.PI/2).translate(mx+mw/2, .0015, mz+mh/2), new THREE.ShaderMaterial({uniforms: shared, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `${lit}varying vec3 vP;void main(){float e=length(vP.xz/vec2(${head.radius.join()}));vec2 u=mapUv(vP.xz);float in_=smoothstep(0.,.02,u.x)*smoothstep(1.,.98,u.x)*smoothstep(0.,.02,u.y)*smoothstep(1.,.98,u.y);float up=clamp((uWave-length(vP.xz-vec2(${near[0]},${near[2]}))*.25)/.9,0.,1.);
float shade=(1.-sunny(vec3(vP.x,.002,vP.z),.012))*in_*.42*clamp(length(uSun)*.8,0.,1.);float touch=.42*smoothstep(1.13,.985,e);float a=max(shade,touch)*up;vec3 warm=vec3(1.,.60,.28)*uNight*.10*smoothstep(1.32,.98,e)*up;gl_FragColor=vec4(warm,a);}`})); wide.renderOrder = -5; wide.frustumCulled = false; group.add(wide)
  return {group, mat, water, wide}
}
