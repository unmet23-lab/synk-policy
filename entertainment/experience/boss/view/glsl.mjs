// 모든 물건이 함께 쓰는 빛. 자리는 늘 항구 미터라 1/59로 줄여도 실물 크기로 키워도 같은 빛이 난다.
import * as THREE from '../three.module.js'
export const LIGHTS = 5, LIMBS = 8
export const shared = {
  uTime: {value: 0}, uEye: {value: new THREE.Vector3()}, uSky: {value: new THREE.Color(.05, .06, .075)},
  uFog: {value: 0}, uFogColor: {value: new THREE.Color(.012, .015, .019)}, uPower: {value: 1}, uFlash: {value: 0},
  uSpot: {value: Array.from({length: LIGHTS}, () => new THREE.Vector4(0, 0, 0, 1))}, // 자리, 닿는 거리
  uGlow: {value: Array.from({length: LIGHTS}, () => new THREE.Color(0, 0, 0))}, uLit: {value: LIGHTS}, // 켜진 불빛은 앞에서부터 이만큼
  uLampAt: {value: new THREE.Vector3()}, uLampTo: {value: new THREE.Vector3(0, 0, 1)}, uLamp: {value: 0}, uExpose: {value: 1.25},
  uMoonAt: {value: new THREE.Vector3(0, 82, 146)}, uMoon: {value: 0}, uTown: {value: 0}, uWet: {value: 0}, uRoom: {value: new THREE.Color(0, 0, 0)}, uLimbA: {value: Array.from({length: LIMBS}, () => new THREE.Vector4())}, uLimbB: {value: Array.from({length: LIMBS}, () => new THREE.Vector4())}, uBall: {value: [new THREE.Vector4(), new THREE.Vector4()]}, uSunAt: {value: new THREE.Vector3(0, 6000, 1500)}, uUnder: {value: .8} // 2막에서 하늘이 된 내 방의 창과 그 밝기, 발밑 항구에서 올라오는 불빛, 비에 젖은 만큼, 1막에서 손님의 방이 비추는 빛, 빛을 가리는 몸의 마디 여덟(두 끝과 굵기), 넷씩을 감싸는 공 둘, 그 빛이 있는 곳, 은은한 빛까지 가리는 만큼
}
// 한 장을 그리기 전에 부른다. 꺼진 불빛과 그늘이 닿지 않는 점의 셈을 건너뛰게 해 헤드셋이 장을 놓치지 않는다
export function tidy() {
  const {uGlow, uLit, uLimbA, uLimbB, uBall} = shared; let n = LIGHTS; while (n && Math.max(uGlow.value[n-1].r, uGlow.value[n-1].g, uGlow.value[n-1].b) < .002) n--; uLit.value = n
  uBall.value.forEach((ball, g) => {
    const own = [0, 1, 2, 3].map(i => [uLimbA.value[g*4+i], uLimbB.value[g*4+i]]).filter(l => l[0].w > 0), ends = own.flat(); if (!ends.length) { ball.set(0, 0, 0, 0); return }
    const c = [0, 1, 2].map(k => { const v = ends.map(e => e.getComponent(k)); return (Math.min(...v)+Math.max(...v))/2 }); ball.set(...c, Math.max(...ends.map(e => Math.hypot(e.x-c[0], e.y-c[1], e.z-c[2])+e.w)))
  })
}
// 거울이 그릴 그림. 화면에 낼 때와 똑같이 담아서 셰이더가 한 벌이면 된다. 두 벌이면 처음 비치는 순간마다 새로 짓느라 헤드셋이 얼어붙는다. 읽는 쪽은 raw로 되돌린다
export function sheet(w, h, samples = 0) {
  const t = new THREE.WebGLRenderTarget(w, h, {samples, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter})
  t.texture.colorSpace = THREE.SRGBColorSpace; t.texture.internalFormat = 'RGBA8'; t.isXRRenderTarget = true; return t
}
// 두 눈은 저마다의 자리에서 본다. uEye는 두 눈의 가운데라, 그것으로 창 안의 방이나 물에 비친 것을 새기면 헤드셋에서 납작하게 겉에 붙어 보인다. 꼭짓점에서 vEye=eyeAt(modelViewMatrix)로 적는다
export const eyed = `varying vec3 vEye;vec3 eyeAt(mat4 m){return -(m[3].xyz*mat3(m))/dot(m[0].xyz,m[0].xyz);}
`
export const lit = `
uniform float uTime,uFog,uPower,uLamp,uExpose,uFlash,uMoon,uTown,uWet; uniform vec3 uEye,uSky,uFogColor,uLampAt,uLampTo,uMoonAt,uRoom;
uniform vec4 uSpot[${LIGHTS}]; uniform vec3 uGlow[${LIGHTS}]; uniform int uLit;
const vec3 PANE=vec3(.62,.72,.85),BOLT=vec3(.62,.72,.9);
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
// 두 칸이 만나는 모서리의 값은 어느 칸에서 셈해도 같아야 무늬가 이어진다. 반올림이 생기지 않는 수(128분의 몇)만 쓴다. 셈을 다시 묶는 아이폰 쪽 칩에서 칸 경계마다 물 끝이 곧게 잘려 보였다
float knot(vec2 p){p=fract(p*vec2(.2890625,.5546875));p+=dot(p,p+45.3125);return fract(p.x*p.y);}
// 밑이 음수인 pow의 값은 정해져 있지 않다. 그 자리가 까맣게 뚫리는 그래픽카드가 있어 제곱은 곱해서 낸다
float sq(float x){return x*x;}float p5(float x){float y=x*x;return y*y*x;}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(knot(i),knot(i+vec2(1,0)),f.x),mix(knot(i+vec2(0,1)),knot(i+vec2(1,1)),f.x),f.y);}
#ifdef SHADED
uniform vec4 uLimbA[${LIMBS}],uLimbB[${LIMBS}],uBall[2];uniform vec3 uSunAt;uniform float uUnder;float open=1.;
// 몸에 가리고 남은 빛. 창은 넓은 빛이라 몸이 멀수록 그늘이 부드럽게 번지고, 바짝 다가온 손 밑은 또렷하게 어둡다
float veiled(vec3 p){vec3 l=normalize(uSunAt-p);float s=1.;for(int g=0;g<2;g++){vec4 C=uBall[g];if(C.w<=0.)continue;vec3 z=C.xyz-p;float n=dot(z,l),h=C.w*1.3+.3*max(0.,n+C.w);if(n<-C.w||dot(z,z)-n*n>h*h)continue; // 그늘이 번져도 닿지 않는 점
 for(int i=g*4;i<g*4+4;i++){vec4 A=uLimbA[i],B=uLimbB[i];if(A.w<=0.)continue;vec3 v=B.xyz-A.xyz,w=p-A.xyz;float b=dot(l,v),c=dot(v,v)+.0001,d=dot(l,w),e=dot(v,w),k=clamp((e-b*d)/max(c-b*b,.0001),0.,1.),t=max(0.,b*k-d),g=length(w+l*t-v*k),r=mix(A.w,B.w,k),o=.3*r+.30*t;s*=1.-(1.-smoothstep(max(0.,r-o),r+o,g))*min(1.,1.25*r/o)*smoothstep(0.,r*.6,t);}}return s;}
#else
const float open=1.;
#endif
// 등불이 그 자리에 닿는 만큼
float lampOn(vec3 p,out vec3 d){d=p-uLampAt;float l=length(d);d/=max(l,.01);float k=dot(d,uLampTo);return uLamp*(exp((k-1.)*640.)*1.15+.10*exp((k-1.)*70.))*(26./(1.+l*l*.0011+l*.05));}
// wrap: 그늘로 돌아가며 번지는 만큼. 살갗은 붉은빛이 더 깊이 번진다
vec3 lamps(vec3 p,vec3 n,vec3 wrap){
  vec3 c=vec3(0),d;
  for(int i=0;i<uLit;i++){d=uSpot[i].xyz-p;float l=length(d);float a=max(0.,1.-l/uSpot[i].w);
    vec3 g=uGlow[i]*a*a;c+=g/(1.+.42*g.r)*max(vec3(0.),(dot(n,d/max(l,.01))+wrap)/(1.+wrap));} // 불빛이 아무리 세도 하얗게 타지 않고 제 빛깔을 지킨다
  if(uLamp>.001){float a=lampOn(p,d);c+=vec3(1.,.97,.9)*a*max(vec3(0.),(dot(n,-d)+wrap)/(1.+wrap));}
  c+=BOLT*uFlash*max(0.,dot(n,normalize(vec3(.2,.8,.55)))+.25);
  if(uMoon>0.)c+=PANE*uMoon*open*max(vec3(0.),(dot(n,normalize(uMoonAt-p))+wrap*.5)/(1.+wrap*.5));
#ifdef TOWN
  if(uTown>0.)for(int i=0;i<2;i++){d=vec3(i==0?-64.:64.,5.,-22.)-p;float l=length(d);c+=vec3(1.,.63,.34)*uTown*uPower*max(vec3(0.),(dot(n,d/l)+wrap+.12)/(1.12+wrap))/(1.+l*l*.00042);} // 양쪽 부두의 불빛이 아래에서 비춘다. 몸과 손에만 쓴다
#endif
  return c;}
vec3 lamps(vec3 p,vec3 n,float wrap){return lamps(p,n,vec3(wrap));}
vec3 raw(vec3 c){return c*(c*(c*.305306+.682171)+.012523);}
// 번들거림. r은 되비친 방향, k가 클수록 매끈하다
vec3 shine(vec3 p,vec3 r,float k){
  vec3 c=vec3(0),d;
  for(int i=0;i<uLit;i++){d=uSpot[i].xyz-p;float l=length(d);float a=max(0.,1.-l/uSpot[i].w);c+=uGlow[i]*a*a*pow(max(0.,dot(r,d/max(l,.01))),k);}
  if(uLamp>.001){float a=lampOn(p,d);c+=vec3(1.,.97,.9)*a*pow(max(0.,dot(r,-d)),k);}
  c+=BOLT*uFlash*pow(max(0.,dot(r,normalize(vec3(.2,.8,.55)))),k);
  if(uMoon>0.)c+=PANE*uMoon*open*pow(max(0.,dot(r,normalize(uMoonAt-p))),min(k,34.));
  return c;}
// 안개는 물 위에 짙게 깔리고, 그 속에 도시의 불빛이 번진다. 거인의 다리는 흐려지고 어깨는 또렷하다
vec3 finish(vec3 c,vec3 p){float d=distance(p,uEye),low=exp(-max(p.y,0.)*.045);c=mix(uFogColor*(1.+uFlash*22.)+vec3(.024,.0145,.007)*uPower*low,c,exp(-d*uFog*(.70+.95*low)));return 1.-exp(-c*uExpose);}
`
export const out = `gl_FragColor=linearToOutputTexel(gl_FragColor);`
