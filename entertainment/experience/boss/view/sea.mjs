// 바다. 셈한 물 높이를 그림 한 장으로 받아 그물을 들어 올리고, 잔물결과 물거품, 물에 비친 불빛은 화면 점마다 새긴다.
// 1막의 바다는 땅보다 넓게 번져 손님의 방바닥에서 얇은 물자락으로 스며 사라지고, 2막의 바다는 벽까지 닿는다.
import * as THREE from '../three.module.js'
import {shared, lit, out, eyed, LIGHTS} from './glsl.mjs'
import {ripple} from './ripple.mjs'
export function sea(water, foamMap = null, glass = null) {
  const {nx, nz, x0, x1, z0, z1} = water.sea, data = new Uint16Array(nx*nz*4), tex = new THREE.DataTexture(data, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType), white = new Uint8Array(nx*nz*4), froth = new THREE.DataTexture(white, nx, nz, THREE.RGBAFormat)
  for (const t of [tex, froth]) t.minFilter = t.magFilter = THREE.LinearFilter
  const half = THREE.DataUtils.toHalfFloat, film = new Float32Array(nx*nz), tall = new Float32Array(nx*nz), seen = new Float32Array(nx*nz), pale = new Float32Array(nx*nz) // tall: 셈한 물낯, seen과 pale: 눈에 보이는 물낯과 거품
  // uSunk: 땅이 물밑에 잠긴 깊이. 솟는 동안에는 바다가 땅 자리까지 덮고 그 위가 하얗게 끓는다
  // uShore: 물자락이 닿는 반너비, 반깊이, 모서리 둥글기, 번지는 폭. uStorm: 비바람이 치는 만큼. uOpen: 가운데서부터 차오른 만큼
  const uniforms = {...shared, tSea: {value: tex}, tFroth: {value: froth}, tFoam: {value: foamMap}, tWave: {value: ripple()}, tMirror: {value: glass?.texture || null}, uMirror: {value: glass?.at || new THREE.Matrix4()}, uGlass: {value: 0}, uTall: {value: 16},
    uSize: {value: new THREE.Vector4(x0, z0, x1-x0, z1-z0)}, uTexel: {value: new THREE.Vector2(1/nx, 1/nz)}, uCalm: {value: new THREE.Vector4(0, 0, 0, 0)}, uShore: {value: new THREE.Vector4(118, 153, 42, 15)}, uOpen: {value: 1}, uStorm: {value: 0}, uFar: {value: 1}, uSunk: {value: 0}, uPool: {value: new THREE.Vector2(0, -20)}, uFilm: {value: 0}, uWall: {value: 0}} // uPool: 물이 차오르고 빠지는 가운데, uFilm: 바닥에 얇게 남은 만큼, uWall: 차오르고 빠지는 동안 방의 벽빛을 비추는 만큼
  const material = new THREE.ShaderMaterial({uniforms, transparent: true, defines: {SHADED: 1},
    vertexShader: `${eyed}uniform sampler2D tSea;uniform vec4 uSize,uCalm;uniform float uFar;varying vec3 vP;varying vec2 vUv;varying float vSoft;
void main(){vec3 p=position;vec2 e=max(abs(p.xz)-vec2(${x1.toFixed(1)},${z1.toFixed(1)}),0.);p.xz+=sign(p.xz)*e*(uFar-1.);vUv=(p.xz-uSize.xy)/uSize.zw;
 vec2 b=min(vUv,1.-vUv);float inside=smoothstep(0.,.03,min(b.x,b.y));float y=texture2D(tSea,clamp(vUv,0.,1.)).x*inside;
 float near=uCalm.w>0.?smoothstep(uCalm.z,uCalm.w,distance(p.xz,uCalm.xy)):1.;vSoft=near;p.y=mix(clamp(y,-.45,.55),y,near);vP=p;vEye=eyeAt(modelViewMatrix);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `${lit}
uniform sampler2D tSea,tFroth,tFoam,tWave,tMirror;uniform vec2 uTexel;uniform vec4 uSize,uShore;uniform vec2 uPool;uniform float uOpen,uStorm,uGlass,uTall,uSunk,uFilm,uWall;uniform mat4 uMirror;varying vec3 vP,vEye;varying vec2 vUv;varying float vSoft;
vec2 tilt(vec2 u){return texture2D(tWave,u).xy*2.-1.;}
vec2 turn(vec2 p,float c,float s){return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
vec3 glass(vec3 p,vec3 v,vec3 n){ // 되비친 눈길이 비치는 것의 높이에 닿는 자리를 거울 그림에서 읽는다. 그래서 두 눈에 깊이가 맞는다
 vec3 r=reflect(-v,n);r.y=max(abs(r.y),.03);vec4 m=uMirror*vec4(p+r*min(uTall/r.y,90.),1.);vec2 u=m.xy/max(m.w,.001);vec2 e=min(u,1.-u);float ok=smoothstep(0.,.06,min(e.x,e.y))*step(.001,m.w);vec3 c=-log(1.-min(raw(texture2D(tMirror,clamp(u,0.,1.),.4).rgb),vec3(.985)))/uExpose;c+=max(c-.7,0.)*2.6;return mix(uSky*(.5+r.y),c,ok*uGlass);} // 등불처럼 밝은 것은 눌려 담긴 만큼 되살려 물 위에 길게 비친다
// 물이 차오르고 빠지는 동안에는 비칠 도시가 없다. 손님 방의 밝은 벽이 큰 물결의 앞면에 느리게 일렁여야 번지는 그림자가 아니라 물로 보인다
vec3 pane(vec3 r){return uRoom*(.10+.90*smoothstep(.93,.60,r.y)*smoothstep(.35,-.25,r.z));}
void main(){
 vec2 q=vP.xz,b=min(vUv,1.-vUv);float in1=step(0.,min(b.x,b.y)),t=uTime;vec4 s=mix(vec4(0.,12.,0.,0.),texture2D(tSea,clamp(vUv,0.,1.)),in1);float churn=0.;if(uSunk>.3){vec2 bend=(vec2(noise(q*.06+t*.1),noise(q.yx*.06-t*.1))-.5)*.075;float dry=(1.-smoothstep(.3,8.,textureLod(tSea,clamp(vUv+bend,0.,1.),0.).y))*in1*smoothstep(0.,.10,min(b.x,b.y));churn=(1.-uFilm)*dry*smoothstep(.3,7.,uSunk)*smoothstep(66.,34.,uSunk);}s.y=max(s.y,(uSunk-.4)*2.);if(s.y<.05)discard;open=veiled(vP);float shut=mix(1.,open,uUnder);vec2 fm=texture2D(tFroth,clamp(vUv,0.,1.)).rg*in1;
 // 물자락의 끝: 느리게 밀려왔다 물러난다. 끝에서 먼 물은 아무리 밀려도 닿지 않으니 세지 않는다
 vec2 g0=abs(q)-uShore.xy;float sd=length(max(g0,0.))+min(max(g0.x,g0.y),0.)-uShore.z;if(sd>-uShore.w*2.5-3.2)sd+=(noise(q*.045)*.65+noise(q*.13+3.)*.35)*uShore.w*1.5+sin(t*.42+noise(q*.017)*8.)*3.2;
 float lead=uOpen*245.-length(q-uPool),ragged=min(1.,uOpen*2.2);if(lead<35.*ragged+uShore.w)sd=max(sd,(noise(q*.05)*30.+noise(q*.17)*5.)*ragged-lead);float rim=smoothstep(0.,-uShore.w,sd);if(rim<.004)discard;
 float e0=texture2D(tSea,vUv+vec2(uTexel.x,0)).x,e1=texture2D(tSea,vUv-vec2(uTexel.x,0)).x,e2=texture2D(tSea,vUv+vec2(0,uTexel.y)).x,e3=texture2D(tSea,vUv-vec2(0,uTexel.y)).x;vec2 g=vec2(e0-e1,e2-e3)*.19*mix(.25,1.,vSoft)*smoothstep(0.,.03,min(b.x,b.y));
 float tide=uWall*smoothstep(.02,.2,uOpen)*(1.-uFilm);if(tide>.01){vec2 o=q-uPool;g-=o/max(length(o),1.)*tide*1.1*exp(-sq((sd+4.)/3.5));} // 번져 가는 물 끝은 도톰하게 부푼다
 float lap=(e0+e1+e2+e3)*.25-s.x,brow=smoothstep(.04,.75,-lap)*in1; // 물마루의 등줄기
 // 잔물결 네 겹. 다가간 만큼만 고운 결이 보인다
 float px=length(fwidth(q)),lively=.42+.5*uStorm;vec2 w=tilt(q*.0093+t*vec2(.0062,.0031))*.30,wide=w;w+=tilt(turn(q,.80,.60)*.027-t*vec2(.013,.006))*.34;wide=wide*1.1+w*.28;w+=tilt(turn(q,.36,-.93)*.081+t*vec2(.021,.030))*.30*smoothstep(.8,.12,px);w+=tilt(q.yx*.29-t*vec2(.05,.037))*.30*smoothstep(.13,.03,px);
 if(uStorm>.01){float beat=floor(t*14.);w+=(tilt(q*.71+vec2(hash(vec2(beat,1.)),hash(vec2(beat,2.))))*.24*smoothstep(.2,.04,px)+tilt(q*.19+vec2(hash(vec2(beat,3.)),hash(vec2(beat,4.))))*.10)*uStorm;} // 빗발에 잘게 끓는 물낯
 w*=lively;vec3 n=normalize(vec3(-g.x-w.x,1.,-g.y-w.y)),v=normalize(vEye-vP);
 // 물거품: 물마루를 따라 길게 끌린 붓결 세 방향 가운데 물마루에 맞는 것을 고른다
 float fresh=fm.x,old=fm.y,cover=0.,foam=0.,thick=0.;if(uStorm<1.&&sd>-uShore.w)cover=exp(-sq((sd+uShore.w*.16)/(uShore.w*.075)))*(.45+.55*noise(q*.08+t*.05))*(1.-uStorm)*.55;
 if(tide>.01)cover=max(cover,tide*(exp(-sq((sd+2.8)/1.9))*(.75+.25*noise(q*.21))+.42*smoothstep(-30.,-4.,sd)*noise(q*.09+3.)));
 if(max(max(fresh,old),churn)>.02){float torn=noise(q*.045+t*.03);cover+=fresh*fresh*(.24+.34*torn)+brow*fresh*.5+old*old*(.04+.24*torn);if(churn>0.)cover+=churn*(.12+.75*torn*noise(q*.13-t*.4));}cover=min(cover,.97);
 if(cover>.015){vec2 c=mix(vec2(noise(q*.023+2.)-.5,noise(q*.023+7.)-.5),g+w*.03+vec2(.004,.0017),uStorm);c/=max(length(c),1e-4);vec3 k=vec3(abs(c.y),abs(dot(c,vec2(-.866,.5))),abs(dot(c,vec2(.866,.5))));k=pow(k,vec3(7.));k/=k.x+k.y+k.z;vec2 u=q*mix(.034,.0135,uStorm)+w*.012*uStorm; // 내려다보는 1막에서는 거품도 그만큼 작은 물건이다
  vec3 f=texture2D(tFoam,u+t*vec2(.004,0.)).rgb*k.x+texture2D(tFoam,turn(u,.5,.866)+.31).rgb*k.y+texture2D(tFoam,turn(u,.5,-.866)+.63).rgb*k.z;vec3 f2=texture2D(tFoam,turn(u,.8,.6)*3.1).rgb;
  float m=f.r*.52+f.g*.14+f2.r*.20+f.b*.14;foam=smoothstep(1.02-cover*1.18,1.42-cover*.88,m+.05);if(uStorm<1.)foam=mix(pow(clamp((f.r*.55+f.g*.25+f2.b*.20-(1.-cover*.70)*.86)/.42,0.,1.),1.2),foam,uStorm);foam*=smoothstep(0.,.12,cover);thick=.30+.42*f.r+.30*f2.r+.22*f2.b*f.b;}
 foam*=1.-uFilm;
 float up=max(0.,dot(n,v)),fr=.035+.965*p5(1.-up);fr=mix(max(fr*1.25,.15),fr,uStorm); // 내려다보는 1막에서는 비치는 불빛을 조금 더 살린다
 float crest=clamp(s.x*.10+length(g)*.55,0.,1.),milk=clamp(old*.34+fresh*.22+brow*.3,0.,.8);
 vec3 quay=vec3(1.,.70,.42)*uPower*(.012+.13*exp(-max(0.,min(34.-abs(q.x),q.y+74.))*.075))*step(q.y,60.); // 물가의 가로등과 창에서 번지는 빛
 vec3 lamp=quay+lamps(vP,normalize(vec3(n.x*.6,1.,n.z*.6)),.7),c=vec3(.0028,.0062,.0076)+vec3(.026,.092,.098)*(crest*.9+.08)*(lamp*.55+(uSky*2.2+uRoom*.9)*shut);
 c=mix(c,vec3(.20,.265,.275)*((uSky*1.5+uRoom*.75)*shut+lamp*.32),milk*.42); // 부서진 공기가 섞여 뿌옇게 밝은 물
 vec3 fl=vec3(-g.x-w.x*.45,1.,-g.y-w.y*.45);c+=fr*(glass(vP,v,normalize(fl))*.5+glass(vP,v,normalize(fl*vec3(1.9,1.,1.9)))*.3+glass(vP,v,normalize(fl*vec3(.3,1.,.3)))*.2);
 c+=shine(vP,reflect(-v,n),150.)*(.25+fr*2.2)*.9;
 float gleam=0.;if(uWall>.01){vec2 k=g+wide*.55;vec3 m=pane(reflect(-v,normalize(vec3(-k.x,1.,-k.y))))*uWall*(.07+fr*.35)*vec3(.82,1.,1.02);c+=m;gleam=min(.6,max(m.r,m.b)*2.);}
 if(foam>.002)c=mix(c,((uSky*1.7+uRoom*1.25)*shut+lamps(vP,normalize(vec3(n.x*1.6,1.,n.z*1.6)),.5)*.52+quay)*thick,foam*.93);
 float body=clamp(.86+fr*.3+foam+milk*.3,0.,.992);if(uFog<=0.)body*=mix(.10,1.,smoothstep(.05,2.4,s.y))*mix(.35,1.,smoothstep(.06,.75,rim))*(1.-.66*uFilm); // 얕은 물과 물자락 밑으로는 손님의 바닥이 비친다
 c=finish(c,vP);gl_FragColor=vec4(c,clamp(max(max(rim*rim*(3.-2.*rim)*body,foam*smoothstep(0.,.10,rim)),max(gleam*smoothstep(0.,.25,rim),tide*.55*smoothstep(-.4,-4.,sd))),0.,1.)); // 막 번진 얇은 물은 마루를 적셔 어둡게 비친다
 ${out}}`
  })
  // 셈하는 바다의 그물에 바깥 물자락 세 줄을 더 두른다
  const line = (a, b, n, more) => [...more.map(m => a-m).reverse(), ...Array.from({length: n+1}, (_, i) => a+(b-a)*i/n), ...more.map(m => b+m)], X = line(x0, x1, 96, [12, 28, 52]), Z = line(z0, z1, 122, [12, 28, 52]), P = new Float32Array(X.length*Z.length*3), I = []
  Z.forEach((z, j) => X.forEach((x, i) => P.set([x, 0, z], (j*X.length+i)*3))); for (let j = 0; j < Z.length-1; j++) for (let i = 0; i < X.length-1; i++) { const a = j*X.length+i, b = a+X.length; I.push(a, b, a+1, a+1, b, b+1) }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setIndex(new THREE.BufferAttribute(new Uint16Array(I), 1))
  const mesh = new THREE.Mesh(geo, material); mesh.frustumCulled = false; mesh.renderOrder = 4
  function sync(dt = 0) { // 거품은 금세 터지지만 뿌연 자국은 오래 남아 흐른다
    const {bed, d, foam} = water, keep = Math.exp(-dt*.3); for (let k = 0; k < d.length; k++) tall[k] = d[k] > .02 ? bed[k]+d[k] : Math.min(bed[k], 0); swell(dt, foam)
    for (let k = 0; k < d.length; k++) { film[k] = Math.max(film[k]*keep, pale[k]); white[k*4] = pale[k]*255; white[k*4+1] = film[k]*255 }
    put()
  }
  // 떠 둔 물낯을 되살린다. tall에는 이미 그때의 높이가 들어 있다
  function recall(foam, dt = 1) { swell(dt, foam); for (let k = 0; k < tall.length; k++) { film[k] = pale[k]; white[k*4] = pale[k]*150; white[k*4+1] = pale[k]*255 } put() }
  // 손바닥이 물을 친 칸은 셈에서 한 번에 솟는다. 줄여 놓은 방에서는 그래도 되지만 실물 크기로 서서 보면 물벽이 난데없이 서 있다. 눈에 보이는 물은 셈한 물을 따라 차오르고 빠진다
  function swell(dt, foam) {
    const {bed} = water, f = 1-Math.exp(-dt*13), up = dt*24, down = -dt*40, g = 1-Math.exp(-dt*9)
    for (let k = 0; k < tall.length; k++) {
      const to = tall[k], from = bed[k] >= 0 && to > bed[k] ? Math.max(seen[k], bed[k]) : seen[k], go = (to-from)*f // 마른 부두에 물이 들 때는 부두 바닥에서부터 차오른다
      seen[k] = from+(go > up ? up : go < down ? down : go); pale[k] += (foam[k]-pale[k])*(foam[k] > pale[k] ? g : 1)
    }
  }
  function put() {
    const {bed} = water, n = tall.length, deep = k => bed[k] < 0 ? seen[k]-bed[k] : seen[k] > bed[k]+.02 ? seen[k]-bed[k] : 0
    for (let k = 0; k < n; k++) {
      const i = k%nx, a = seen[k], d = deep(k); let h = a // 칸마다 튀는 높이를 이웃과 섞어 물마루가 톱니로 서지 않게 한다
      if (d > .3 && i && i < nx-1 && k >= nx && k < n-nx) { let sum = 0; for (let o = 0; o < 4; o++) { const m = k+(o === 0 ? -1 : o === 1 ? 1 : o === 2 ? -nx : nx); sum += deep(m) > .3 ? seen[m] : a } h = a*.4+sum*.15 }
      data[k*4] = half(h); data[k*4+1] = half(d)
    }
    tex.needsUpdate = froth.needsUpdate = true
  }
  sync(9)
  return {mesh, uniforms, sync, recall, film, tall, seen, calm() { film.fill(0) }}
}
