// 무대. 보이는 사진 한 장 위에 비와 눈길과 눈 깜빡임을 얹는다. 이 파일이 없어도 쪽은 사진과 글로 그대로 읽힌다
import SHOT from './shots.mjs?v=676af95295'

const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
const FRAG = `precision highp float;
uniform sampler2D A,B,D;uniform vec2 size;uniform float k,H,T,w,rain;
uniform vec4 doll;uniform vec2 pose;uniform vec3 e1,e2,look;uniform vec2 lid;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 eye(vec2 p,vec3 e){vec2 d=p-e.xy;float R=e.z*1.38,q=R*R-d.x*d.x;if(q>0.){float l=sqrt(q);if(look.z>0.&&abs(d.y)<l){float y=d.y*(1.+9.*look.z);if(abs(y)<l){p.y=e.y+y;return p;}}}
 d=p-e.xy;return p-look.xy*e.z*smoothstep(1.5,.85,length(d)/e.z);}
float shut(vec2 p,vec3 e){vec2 d=p-e.xy;float R=e.z*1.55,r=length(d);if(look.z<=0.||e.z<=0.||r>=R)return 0.;float o=sqrt(max(0.,e.z*e.z*1.9-d.x*d.x))/(1.+9.*look.z);return smoothstep(o-.4,o+.8,abs(d.y))*(1.-smoothstep(R*.9,R,r));}
vec3 felt(sampler2D t,vec2 p,vec3 e){float R=e.z*1.55,W=0.;vec2 o=lid*e.z*1.75;vec3 s=vec3(0.);
 for(int i=0;i<16;i++){float a=float(i)*.3927;vec2 n=vec2(cos(a),sin(a))*R,q=e.xy+n,m=e.xy+n*1.14;float v=1./(dot(p-q,p-q)+1.);W+=v;s+=v*.5*(texture2D(t,q/size).rgb+texture2D(t,m/size).rgb-texture2D(t,(q+o)/size).rgb-texture2D(t,(m+o)/size).rgb);}
 return max(texture2D(t,(p+o)/size).rgb+s/W,0.);}
void main(){
 vec2 q=vec2(gl_FragCoord.x,H-gl_FragCoord.y),p=q/k;float k1=0.,k2=0.;vec2 p0=p;
 if(doll.z>0.){float h=(doll.y-p.y)/doll.z,s=(p.x-doll.x)/doll.w,m=smoothstep(2.3,1.05,abs(s))*smoothstep(1.75,1.08,h);
  if(h>0.&&m>0.){float g=1.+pose.y*m;p.x-=pose.x*h*h*m*doll.z;p.x=doll.x+(p.x-doll.x)*(1.+pose.y*.7*m*min(h*3.,1.));p.y=doll.y-(doll.y-p.y)/g;}
  if(e1.z>0.){p0=p;k1=shut(p,e1);k2=shut(p,e2);p=eye(p,e1);p=eye(p,e2);}}
 vec2 u=p/size;vec3 on=texture2D(A,u).rgb,of=texture2D(B,u).rgb;
 if(k1+k2>0.){vec3 e=k1>k2?e1:e2;float g=max(k1,k2);on=mix(on,felt(A,p0,e),g);of=mix(of,felt(B,p0,e),g);}
 on*=on;of*=of;vec3 c=of+max(on-of,0.)*w;
 if(rain>0.){vec2 r=vec2((p.x+p.y*.035)/5.5,p.y/150.);float i=floor(r.x),v=.7+hash(vec2(i,3.))*.9,y=r.y-T*v+hash(vec2(i,9.))*7.,g=floor(y);y=fract(y);
  c+=vec3(.55,.62,.72)*texture2D(D,u).b*rain*step(.72,hash(vec2(i,g)))*smoothstep(0.,.13,y)*smoothstep(.2,.13,y)*smoothstep(.5,.1,abs(fract(r.x)-.5))*.02;}
 c=sqrt(c);c+=(hash(q+fract(T)*61.)-.5)*(.012+.02*c);gl_FragColor=vec4(c,1.);}`

const spring = (o, to, dt, k, d) => { o.v += ((to - o.x) * k - o.v * d) * dt; o.x += o.v * dt }
const sp = () => ({ x: 0, v: 0 })

/** 그림판을 못 쓰는 기기면 null. scene은 { photo, shot, wide(), level, dim }이고 level을 0에서 1까지 바꾸면 불이 켜진다 */
export function stage() {
  const canvas = document.createElement('canvas'); canvas.className = 'live'; canvas.setAttribute('aria-hidden', 'true')
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true })
  if (!gl) return null
  const U = {}, held = new Map(), lean = sp(), squash = sp(), lx = sp(), ly = sp(), to = { lean: 0, x: 0, y: 0 }
  let ok = false, now = null, doing = '', tex = null, frame = null, want = 0, drawn = 0, last = 0, lit = -1, busy = 0, blinkAt = 0, blinkEnd = 0, fixed = false, seen = 0, slow = 0, tired = false

  function init() {
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s }
    const p = gl.createProgram(); gl.attachShader(p, make(gl.VERTEX_SHADER, VERT)); gl.attachShader(p, make(gl.FRAGMENT_SHADER, FRAG)); gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p)
    ok = !!gl.getProgramParameter(p, gl.LINK_STATUS); if (!ok) return
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    for (const n of ['A', 'B', 'D', 'size', 'k', 'H', 'T', 'w', 'rain', 'doll', 'pose', 'e1', 'e2', 'look', 'lid']) U[n] = gl.getUniformLocation(p, n)
    ;['A', 'B', 'D'].forEach((n, i) => gl.uniform1i(U[n], i))
  }
  init()
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ok = false; held.clear(); away() })
  canvas.addEventListener('webglcontextrestored', () => { init(); if (now) show(now) })

  // 창의 꼴(w 넓은 화면, m 좁은 화면)이 바뀌면 브라우저가 사진을 새로 받아 갈아 끼운다. 두 사진이 모두 지금 꼴의 것일 때만 그 꼴을 준다
  const pair = scene => ['.on img', '.off img'].map(q => scene.photo.querySelector(q)), from = scene => pair(scene).map(i => i.currentSrc || i.src).join()
  const shape = scene => { const k = scene.wide() ? 'w' : 'm'; return pair(scene).every(i => i.complete && i.naturalWidth && (i.currentSrc || i.src).includes(`_${k}_o`)) ? k : '' }
  function up(img) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
    for (const [a, b] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, a, b)
    return t
  }
  // 요즘 본 두 장면만 그림판에 둔다. 작은 기기에서 메모리가 넘치지 않게
  async function load(scene, k) {
    const key = from(scene), all = pair(scene), rainy = scene.photo.dataset[k === 'w' ? 'rainW' : 'rainM']
    if (!held.has(key)) {
      if (rainy) { const drop = new Image(); await new Promise((yes, no) => { drop.onload = yes; drop.onerror = no; drop.src = rainy }); all.push(drop) }
      if (!ok || from(scene) !== key) throw new Error('기다리는 사이 그림판이나 사진이 바뀌었어요')
      if (!held.has(key)) held.set(key, { list: all.map(up), wide: all[0].naturalWidth })
    }
    const t = held.get(key); held.delete(key); held.set(key, t)
    for (const [old, v] of held) { if (held.size <= 2) break; v.list.forEach(x => gl.deleteTexture(x)); held.delete(old) }
    return t
  }

  function size() {
    const box = now.photo, r = Math.min(devicePixelRatio || 1, 2), w = Math.min(Math.round(box.clientWidth * r), tex.wide), h = Math.round(w * box.clientHeight / box.clientWidth)
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h) }
  }
  function paint(t) {
    const f = frame, T = t / 1000
    tex.list.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x) })
    gl.uniform2f(U.size, f.size[0], f.size[1]); gl.uniform1f(U.k, canvas.width / f.size[0]); gl.uniform1f(U.H, canvas.height); gl.uniform1f(U.T, T % 3600)
    // 사는 자리(dawn)의 벽과 그림판이 없는 사진은 내려온 만큼 고르게 밝아진다. 위의 식은 빛을 제곱해서 섞어 먼저 밝아지니, 한 번 더 곱해 빠르기를 맞춘다. 어긋나면 사진이 폭을 못 채우는 창의 왼쪽에 어두운 띠가 선다
    const dawn = now.shot === 'dawn'
    gl.uniform1f(U.w, now.level * (dawn ? now.level : now.dim ?? 1)); gl.uniform1f(U.rain, tex.list[2] ? (dawn ? 1 - now.level : 1) : 0)
    const d = f.doll, e = f.eyes; gl.uniform4f(U.doll, ...(d || [0, 0, 0, 1])); gl.uniform2f(U.pose, lean.x, squash.x + Math.sin(T * 1.9) * .006)
    gl.uniform3f(U.e1, ...(e ? e.slice(0, 3) : [0, 0, 0])); gl.uniform3f(U.e2, ...(e ? e.slice(3) : [0, 0, 0])); gl.uniform2f(U.lid, ...(f.lid || [0, 2.1]))
    gl.uniform3f(U.look, lx.x, ly.x, t < blinkEnd ? 1 - Math.abs((blinkEnd - t) / 80 - 1) : 0); gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  function tick(t) {
    want = 0; if (!now || !tex || !ok) return
    // 화면이 계속 끊기는 기기에서는 그림판을 걷고 사진만 남긴다. 다른 창을 보다 온 긴 틈은 세지 않는다
    const gap = seen ? t - seen : 0; seen = t; slow = gap > 90 && gap < 1000 ? slow + 1 : Math.max(0, slow - .25)
    if (slow > 14) { tired = true; return hide() }
    want = requestAnimationFrame(tick)
    if (now.level !== lit) { lit = now.level; busy = t + 200 }
    if (t - drawn < (t < busy ? 14 : 31)) return
    const dt = Math.min(.05, (t - last) / 1000 || .016); last = drawn = t
    for (let i = 0; i < 4; i++) { const h = dt / 4; spring(lean, to.lean, h, 90, 9); spring(squash, 0, h, 230, 11); spring(lx, to.x, h, 120, 18); spring(ly, to.y, h, 120, 18) }
    if (t > blinkAt) { blinkEnd = t + 160; blinkAt = t + 2600 + Math.random() * 3800 }
    if (Math.abs(lx.v) + Math.abs(ly.v) + Math.abs(squash.v) > .02 || t < blinkEnd) busy = t + 120
    size(); paint(t)
  }

  /** 이 장면에 그림판을 얹는다. 이미 얹었거나 얹는 중이면 그대로 둔다. 창의 꼴이 바뀌었으면 새 사진이 올 때까지 걷어 사진만 보인다 */
  const heard = new Set()
  async function show(scene) {
    if (tired) return
    if (!heard.has(scene)) { heard.add(scene); pair(scene).forEach(i => i.addEventListener('load', () => { if (now === scene) show(scene) })) }
    const k = shape(scene), job = k && from(scene); if (now === scene && doing === job) return
    away(); now = scene; doing = job; if (!k || !ok) return
    try {
      const t = await load(scene, k); if (doing !== job || !ok) return
      tex = t; frame = SHOT[scene.shot][k]; lit = -1; seen = 0; size(); paint(performance.now()); scene.photo.append(canvas); want ||= requestAnimationFrame(tick)
    } catch { /* 사진만으로 보인다 */ }
  }
  function away() { doing = ''; tex = null; if (want) cancelAnimationFrame(want); want = 0; canvas.remove() }
  function hide() { away(); now = null }

  // 눈은 손끝을 조금 따라간다
  const follow = e => {
    if (!now || !frame?.eyes || fixed) return
    const r = now.photo.getBoundingClientRect(), s = r.width / frame.size[0], f = frame.eyes, x = (e.clientX - r.left) / s - (f[0] + f[3]) / 2, y = (e.clientY - r.top) / s - f[1], d = Math.hypot(x, y) || 1, k = Math.min(1, d / 260) * .3
    to.x = x / d * k; to.y = y / d * k * .8
  }
  addEventListener('pointermove', follow, { passive: true }); addEventListener('pointerdown', follow, { passive: true })
  return {
    show, hide,
    look(x, y) { fixed = x !== null && x !== undefined; to.x = x || 0; to.y = y || 0 }, pop(v = .9) { squash.v += v }, lean(v) { to.lean = v }, blink() { blinkAt = 0 },
  }
}
