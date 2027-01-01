// 배, 헬리콥터, 방처럼 통째로 움직이는 물건. 자리는 uAt(물건 → 항구 미터) 하나로 정한다.
import * as THREE from '../three.module.js'
import {shared, lit, out, eyed} from './glsl.mjs'
import {grit} from './grit.mjs'
import {ripple} from './ripple.mjs'
export function thing(geo, {map = null, glow = null, tint = [.3, .3, .3], look = 'plain', side = THREE.FrontSide, top = 3.2} = {}) {
  const at = new THREE.Matrix4(), own = {uAt: {value: at}, tMap: {value: map}, tGlow: {value: glow}, uTint: {value: new THREE.Color(...tint)}, uOn: {value: 1}, uShow: {value: 1}, ...(look === 'boat' ? {tGrit: {value: grit()}, tWave: {value: ripple()}, uStand: {value: 1}} : {})} // uStand: 갑판 한가운데 작은 내가 서 있다. 그 발밑이 그늘진다
 
  const looks = {
    plain: `c=base*(uSky*ao*(.6+.4*n.y)+lamps(vP,n,.15))+baked*uOn;vec3 r=reflect(-v,n);c+=uSky*pow(max(0.,r.y),4.)*.5*ao*(1.-abs(dot(n,v)));`,
    // 손님이 딛고 선 배. 널과 메운 틈, 빗물 고인 자리, 녹과 물기를 화면 점마다 새기고 조타실 창 안에는 방이 보인다
    boat: `vec3 R0=vRest,N=normalize(vM),T=abs(N.y)>.75?vec3(1.,0.,0.):normalize(vec3(N.z,0.,-N.x)),B=cross(N,T);open=veiled(vP);bool deck=abs(R0.y)<.014&&N.y>.9;vec2 tl=vec2(0.),q=abs(N.y)>.75?vec2(R0.x,-R0.z):vec2(dot(R0,T),R0.y);float px=length(fwidth(R0)),pud=0.,gloss=.35,rain=uWet;vec3 was=base+.003;
 vec3 e=normalize(transpose(mat3(uAt))*(-v));bool fw=abs(R0.z-2.565)<.012&&abs(R0.y-1.62)<.325&&abs(R0.x)<1.31,sw=abs(abs(R0.x)-1.475)<.02&&abs(R0.y-1.62)<.31&&min(abs(R0.z-3.4),abs(R0.z-4.6))<.425;
 if((fw&&e.z>0.)||(sw&&e.x*R0.x<0.)){c=cabin(R0,e)*(.25+.75*uOn)+sky(reflect(-v,n))*(.05+.9*p5(1.-max(0.,dot(n,v))));}
 else{
 if(deck){float a=R0.x/.142,id=floor(a),f=fract(a),w=fwidth(a),z=R0.z/2.7+hash(vec2(id,3.)),iz=floor(z),fz=fract(z);vec4 g=texture2D(tGrit,vec2(R0.x*2.2+id*.37,R0.z*.17+iz*.31)),h=texture2D(tGrit,R0.xz*1.9);
  float seam=max(1.-smoothstep(.035,.06+w,min(f,1.-f)),1.-smoothstep(.0012,.0025+fwidth(z),min(fz,1.-fz)))*smoothstep(.7,.2,w);pud=smoothstep(.50,.66,texture2D(tGrit,R0.xz*.21+.11).w*.8+h.w*.2)*rain;
  base*=(.70+.55*hash(vec2(id,iz)))*(.35+1.25*g.z)*(.80+.4*h.w);base=mix(base,vec3(.010,.009,.008),seam*.9);base*=(1.-.42*rain)*(1.-.35*pud);
  tl=vec2((f<.5?-1.:1.)*smoothstep(.17,.03,min(f,1.-f))*.34,0.)+vec2((g.z-.5)*.5,0.)+(h.xy*2.-1.)*.22*smoothstep(.01,.002,px);tl*=1.-pud*.93;gloss=mix(.30,1.,pud);
  if(rain>0.){float beat=floor(uTime*15.);vec2 o=vec2(hash(vec2(beat,1.)),hash(vec2(beat,2.)));tl+=(texture2D(tWave,R0.xz*.45+o).xy*2.-1.)*(.02+.075*pud)*smoothstep(.022,.004,px);}base*=1.-.74*uStand*exp(-dot(R0.xz,R0.xz)*7.);}
 else{vec4 g=texture2D(tGrit,q*.9),h=texture2D(tGrit,q*.21+.4);float run=abs(N.y)>.75?.5:h.z,ru=smoothstep(.62,.80,run*.5+g.w*.3+h.w*.2);base*=(.72+.56*h.w)*(.86+.28*g.w);base=mix(base,vec3(.10,.042,.02)*(.6+.8*g.w),ru*.62);tl=(g.xy*2.-1.)*.20*smoothstep(.02,.004,px);gloss=.55*(1.-ru)*(.5+.5*rain);}
 baked*=clamp((base+.003)/was,0.,2.2)*clamp(1.+dot(tl,vec2(.2,.6)),.4,1.7);
 n=normalize(mat3(uAt)*(N+T*tl.x+B*tl.y));float nv=max(0.,dot(n,v)),f=(.022+.90*p5(1.-nv))*gloss*(.35+.9*rain);vec3 r=reflect(-v,n);
 c=base*(uSky*(.6+.4*n.y)+uRoom*.5*(.6+.4*n.y)+lamps(vP,n,.15))+baked*uOn+f*sky(r)+shine(vP,r,mix(22.,160.,pud))*gloss*(.10+.22*rain);}`,
    // 2막에서 하늘이 된 내 방: 창 쪽만 밝고 나머지는 안개 속의 산맥이다
    sky: `vec3 m=normalize(uMoonAt-vP);float d=distance(vP,uMoonAt);c=base*(uSky*1.3*(.62+.38*n.y)+vec3(.62,.72,.85)*max(0.,dot(n,m))*(2600./(500.+d*d))+vec3(.5,.6,.75)*uFlash*max(0.,dot(n,m))*.7)+baked;`,
    // 창을 찾지 못한 방의 네모난 달
    moon: `vec2 g=abs(fract(vUv*vec2(2.,2.)+.5)-.5);c=vec3(.62,.72,.85)*(.55+.45*vUv.y)*step(.022,min(g.x,g.y*.9));`,
    // 시험용 방에서만 쓴다. 헤드셋에서는 진짜 방이 보인다
    room: `c=baked*uOn+base*lamps(vP,n,.25)*.16*step(uOn,.99);`
  }
  const mat = new THREE.ShaderMaterial({uniforms: {...shared, ...own}, side, defines: {...(look === 'boat' ? {BOAT: 1, SHADED: 1} : {}), ...(map ? {MAPPED: 1} : {}), ...(glow ? {GLOW: top.toFixed(1)} : {}), ...(geo.attributes.color ? {TINTED: 1} : {})},
    vertexShader: `${eyed}uniform mat4 uAt;varying vec3 vP,vN;varying vec2 vUv;
#ifdef BOAT
varying vec3 vRest,vM;
#endif
#ifdef TINTED
attribute vec4 color;varying vec4 vC;
#endif
void main(){vec4 p=uAt*vec4(position,1.);vP=p.xyz;vN=mat3(uAt)*normal;vUv=uv;vEye=eyeAt(modelViewMatrix);
#ifdef BOAT
vRest=position;vM=normal;
#endif
#ifdef TINTED
vC=color;
#endif
gl_Position=projectionMatrix*modelViewMatrix*p;}`,
    fragmentShader: `${lit}
uniform vec3 uTint;uniform float uOn,uShow;uniform sampler2D tMap,tGlow;varying vec3 vP,vN,vEye;varying vec2 vUv;
#ifdef BOAT
uniform mat4 uAt;uniform float uStand;uniform sampler2D tGrit,tWave;varying vec3 vRest,vM;
vec3 sky(vec3 r){vec3 c=uSky*(.5+.9*max(0.,r.y))+vec3(1.,.62,.32)*uPower*uTown*.10*exp(-sq((r.y-.04)*6.5));if(uMoon>0.)c+=vec3(.40,.48,.58)*uMoon*open*p5(max(0.,dot(r,normalize(uMoonAt-vP))));return c;}
// 조타실 안: 벽과 천장, 등 하나, 키와 계기판
vec3 cabin(vec3 o,vec3 d){d+=vec3(1e-4);vec3 b=vec3(d.x>0.?1.36:-1.36,d.y>0.?2.18:.05,d.z>0.?5.85:2.62),t=(b-o)/d;t=mix(t,vec3(9.),lessThan(t,vec3(.02)));float k=min(t.x,min(t.y,t.z));vec3 q=o+d*k,L=vec3(-.35,2.0,4.1),c=k==t.y?(d.y>0.?vec3(.62,.60,.55):vec3(.20,.12,.07)):vec3(.40,.25,.14)*(.8+.2*step(.06,fract(q.y*3.1)));
 if(k==t.z&&d.z>0.){vec2 p=q.xy-vec2(.55,.95);if(abs(p.x)<.36&&abs(p.y)<.86)c=vec3(.10,.17,.24);else if(abs(q.x+.6)<.42&&abs(q.y-1.5)<.28)c=vec3(.52,.48,.36);}
 c*=1.5/(.35+dot(q-L,q-L)*.55);c+=vec3(1.5)*exp(-dot(q-L,q-L)*26.);
 float z=(3.05-o.z)/d.z;if(z>.02&&z<k){vec2 p=(o+d*z).xy;if(p.y<1.18&&abs(p.x)<1.2){c=vec3(.10,.065,.04)*(p.y>1.13?3.:1.);vec2 s=vec2(mod(p.x+.2,.4)-.2,p.y-1.02);if(p.y<1.13&&max(abs(s.x)*.7,abs(s.y))<.055)c=vec3(.35,.8,.55)*.7;}}
 float y=(3.32-o.z)/d.z;if(y>.02&&y<k){vec2 p=(o+d*y).xy-vec2(0.,1.28);float r=length(p),a=atan(p.y,p.x);if(abs(r-.27)<.022||(r<.27&&abs(sin(a*3.))*r<.016)||r<.05)c=vec3(.055,.032,.018);}
 return c*vec3(1.,.74,.46);}
#endif
#ifdef TINTED
varying vec4 vC;
#endif
void main(){vec3 n=normalize(vN),v=normalize(vEye-vP),base=uTint,baked=vec3(0),c;float ao=1.;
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
${looks[look]}c=finish(c,vP)*uShow;gl_FragColor=vec4(c,1.);${out}}`})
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
