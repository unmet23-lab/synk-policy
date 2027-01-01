// 물기둥, 물안개, 먼지, 불. 유체를 셈해 구운 넘김 그림(bake/clouds.mjs)을 판에 비춘다.
// 판 하나의 자리와 모습은 태어난 때와 나이만으로 정해진다. 그래서 시계를 거꾸로 돌리면 물보라도 연기도 제자리로 되돌아간다.
import * as THREE from '../three.module.js'
import {shared, lit, out, LIMBS} from './glsl.mjs'
import {grit} from './grit.mjs'
import {LAND} from '../logic/port.mjs'
const N = 16, FIRST = 4096, CAP = 65536, MAX = 1280, LIFE = 9.5, LATE = 4 // 한 줄에 열여섯 칸, 처음에 잡아 두는 줄과 가장 많이 적는 줄, 한 번에 그리는 판, 가장 오래 사는 판의 초, 적은 뒤 태어나기까지 가장 긴 초
const FADE = 1.1, SETTLE = [.36, .66] // 붐빌 때 오래된 판이 옅어지는 데 걸리는 항구 초, 1막의 물보라가 걷히는 때(사는 동안의 몫)
const FOOT = [.11, .17, 1.2, 3.6] // 물낯이나 부두에 닿기 전에 풀리는 높이. 서 있는 물기둥과 떠 있는 것에서 판 크기에 대한 몫, 그리고 가장 좁을 때와 넓을 때(항구 미터)
const SOFT = 2.6 // 팔과 다리의 살갗에서 이 거리(항구 미터) 안의 물보라는 옅어진다. 납작한 판이 몸을 칼로 자른 듯 지나가지 않는다
export const JET = 0, MIST = 1, DUST = 2, FIRE = 3, FLAME = 4, SPARK = 5, BIT = 6, DROP = 7
// 마디의 살갗까지. 1막에서 내려다보는 내 소맷부리는 뼈보다 훨씬 넓다
const SKIN = 'uniform float uFloor;float skin(int i,float r){return r*(uFloor<.5?1.:i%4==0?1.5:.85);}' // uFloor: 내려다보는 1막이면 1. 안개로 가리면 배로 날아가는 도중에 연기가 훌쩍 뛴다
// 그 자리의 물낯이나 부두 바닥. 물낯은 바다가 그리는 것과 같은 셈이고(sea.mjs), 부두는 실제 경계로 본다. 칸에 담아 이어 읽으면 물가의 부두가 낮아져 먼지가 바닥에 잘린다. 경계 밖으로는 비스듬히 내려가 세로로 갈라지지 않는다
const GROUND = 'uniform sampler2D tSea;uniform vec4 uSize,uCalm;uniform float uSunk;float ground(vec2 p){float s=texture2D(tSea,clamp((p-uSize.xy)/uSize.zw,0.,1.)).x,y=uCalm.w>0.?mix(clamp(s,-.45,.55),s,smoothstep(uCalm.z,uCalm.w,distance(p,uCalm.xy))):s;'+LAND.map(a => 'y=max(y,'+a.y.toFixed(1)+'-uSunk-.9*length(max(abs(p-vec2('+((a.x0+a.x1)/2).toFixed(1)+','+((a.z0+a.z1)/2).toFixed(1)+'))-vec2('+((a.x1-a.x0)/2).toFixed(1)+','+((a.z1-a.z0)/2).toFixed(1)+'),0.)));').join('')+'return y;}'
const DRAG = [0, 1.1, 1.5, 2.4, 0, 1.1, .22, .3], FALL = [0, .5, -.5, -2.2, 0, 7, 9.8, 9.8]
const HOT = [.21, .58], LOW = .4 // 불에서 난 연기(빛깔이 0보다 작은 먼지)를 비가 기우는 쪽으로 미는 바람과 떠올리는 힘. 작은 연기가 구슬처럼 끊겨 오르지 않게 크기에 비례한다. LOW는 내려다보는 1막에서 그 몫
export function puffs(map = {}) {
  // 판은 여덟모다. 칸마다 연기가 든 자리(fx-trim)에 바짝 맞춰 잘라 빈자리를 칠하지 않는다. position.x는 몇째 모서리인지
  const geo = new THREE.InstancedBufferGeometry(), trim = new THREE.DataTexture(map.trim || new Uint8Array(2048), 64, 8); trim.needsUpdate = true; geo.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({length: 24}, (_, i) => i%3 ? 0 : i/3), 3)); geo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6, 0, 6, 7])
  const now = new Float32Array(MAX*N), buf = new THREE.InstancedInterleavedBuffer(now, N); buf.setUsage(THREE.DynamicDrawUsage)
  ;['at', 'go', 'look', 'more'].forEach((k, i) => geo.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i*4))); geo.instanceCount = 0
  const uniforms = {...shared, uClock: {value: 0}, tPuff: {value: map.puff || null}, tFire: {value: map.fire || null}, tFlame: {value: map.flame || null}, tJet: {value: map.jet || null}, tTrim: {value: trim}, tGrit: {value: grit()}, uOld: {value: LIFE}, uRush: {value: 0}, uFloor: {value: 1}, tSea: {value: null}, uSize: {value: new THREE.Vector4(0, 0, 1, 1)}, uCalm: {value: new THREE.Vector4()}, uSunk: {value: 0}}, list = a => 'float['+a.length+']('+a.map(v => v.toFixed(3)).join(',')+')'
  // at 자리와 태어난 때, go 빠르기와 수명, look 종류 크기 자라는 배수 돌아선 각, more 도는 빠르기(서 있는 판은 기울기) 빛깔 짙기 씨앗
  const mat = new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `${lit}
attribute vec4 at,go,look,more;uniform float uClock,uOld,uRush;uniform sampler2D tTrim;varying vec2 vU;varying vec3 vP,vT,vL,vR,vA,vD,vB;varying vec4 vF;varying vec2 vTone;varying float vArm,vFoot;uniform vec4 uLimbA[${LIMBS}],uLimbB[${LIMBS}];
${SKIN}
${GROUND}
// 서 있는 판의 한가운데 줄과 팔다리의 뼈, 두 줄 사이의 거리
float apart(vec3 p,vec3 a,vec3 q,vec3 b){vec3 r=p-q;float A=dot(a,a),E=max(dot(b,b),.001),F=dot(b,r),C=dot(a,r),B=dot(a,b),D=A*E-B*B,s=D>.0001*A*E?clamp((B*F-C*E)/D,0.,1.):0.,t=clamp((B*s+F)/E,0.,1.);if(A>.001){s=clamp((B*t-C)/A,0.,1.);t=clamp((B*s+F)/E,0.,1.);}return length(r+a*s-b*t);}
void add(vec3 d,vec3 c,vec3 r,vec3 u,vec3 f){float x=dot(d,r),y=dot(d,u),z=dot(d,f);vT+=c*max(0.,y);vD+=c*max(0.,-y);vL+=c*max(0.,-x);vR+=c*max(0.,x);vA+=c*max(0.,z);vB+=c*max(0.,-z);}
vec2 corner(int k,int page){vec4 B=vec4(0.,1.,0.,1.),S=vec4(0.,2.,-1.,1.);if(k<=${FLAME}){int row=(k==${JET}?0:k<=${DUST}?1:k-1)*2;B=texelFetch(tTrim,ivec2(page,row),0);S=texelFetch(tTrim,ivec2(page,row+1),0)*2.-vec4(0.,0.,1.,1.);}int i=int(position.x+.5);
 return i==0?vec2(max(B.x,S.z+B.w),B.w):i==1?vec2(min(B.y,S.y-B.w),B.w):i==2?vec2(B.y,min(B.w,S.y-B.y)):i==3?vec2(B.y,max(B.z,B.y-S.w)):i==4?vec2(min(B.y,S.w+B.z),B.z):i==5?vec2(max(B.x,S.x-B.z),B.z):i==6?vec2(B.x,max(B.z,S.x-B.x)):vec2(B.x,min(B.w,B.x-S.z));}
void main(){
 float age=uClock-at.w,f01=age/go.w;if(age<0.||f01>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
 int k=int(look.x+.5);float drag[8]=${list(DRAG)},fall[8]=${list(FALL)};float w=max(drag[k],.001),e=(1.-exp(-w*age))/w;bool hot=k==${DUST}&&more.y<0.;vec3 g=hot?vec3(${HOT[0].toFixed(2)}*(.7+.6*more.w),${HOT[1].toFixed(2)},0.)*min(look.y,16.)*(uFloor<.5?1.:${LOW}):vec3(0.,-fall[k],0.);
 vec3 c=at.xyz+go.xyz*e+g*(age-e)/w,vel=go.xyz*exp(-w*age)+g*e,f=normalize(uEye-c),r,u;vec2 q;float grown=1.+look.z*(1.-exp(hot?-.45*age:-1.5*age)),size=look.y,page=k==${FLAME}?mod(age*22.+more.w*64.,64.):f01*63.;vU=corner(k,int(page));vec2 e2=vec2(vU.x-.5,.5-vU.y);
 if(k==${JET}||k==${FLAME}){ // 서 있는 판. 위에서 내려다보면 눈 쪽으로 조금 눕는다
  u=normalize(vec3(cos(look.w)*more.x,1.,sin(look.w)*more.x));float s=dot(u,f);u=normalize(mix(u,normalize(u-f*s+vec3(0.,0.,-.02)),.55*abs(s)));r=normalize(cross(u,f));q=vec2(e2.x*size*(k==${JET}?1.41:1.),(e2.y+.5)*size);
 }else if(k>=${SPARK}&&k!=${BIT}){u=normalize(vel+vec3(0.,.001,0.));r=normalize(cross(u,f));q=vec2(e2.x*size*.16,e2.y*size*(.5+length(vel)*(k==${SPARK}?.10:.05)));
 }else{vec3 ref=normalize(mix(vec3(0.,1.,0.),vec3(0.,0.,-1.),smoothstep(.75,.97,abs(f.y))));r=normalize(cross(ref,f));u=cross(f,r);float a=look.w+more.x*age,co=cos(a),si=sin(a);vec3 r2=r*co+u*si;u=u*co-r*si;r=r2;q=e2*size*grown;}
 vP=c+r*q.x+u*q.y;vTone=vec2(more.y,more.w);
 // 이 판이 스치는 몸의 마디를 모두 골라 한 수에 적어 둔다(마디마다 한 자리). 스치지 않으면 점마다 셈하지 않는다
 vArm=0.;if(k<=${FLAME}){bool stand=k==${JET}||k==${FLAME};vec3 tall=stand?u*size:vec3(0.);float reach=size*.71*(stand?1.:grown)+${SOFT.toFixed(1)};for(int i=0;i<${LIMBS};i++){vec4 A=uLimbA[i];if(A.w>0.&&apart(c,tall,A.xyz,uLimbB[i].xyz-A.xyz)-skin(i,A.w)<reach)vArm+=float(1<<i);}}
 // 아래가 물낯이나 부두에 닿을 만한 판만 점마다 높이를 읽는다
 vFoot=0.;if(k<=${FIRE}){float wide=size*(k==${JET}?1.:grown);if(k==${JET}||c.y-wide*.71<ground(c.xz)+9.)vFoot=1./clamp(wide*(k==${JET}?${FOOT[0]}:${FOOT[1]}),${FOOT[2].toFixed(1)},${FOOT[3].toFixed(1)});}
 // 이 판에 드는 빛을 위, 아래, 왼쪽, 오른쪽, 앞, 뒤로 나눠 담는다
 vT=uSky*1.5+uRoom;vD=uRoom*.35;vL=vR=uSky*.45+uRoom*.45;vA=uSky*.7+uRoom*.8+vec3(.010)*uPower;vB=vec3(0.);
 for(int i=0;i<uLit;i++){vec3 d=uSpot[i].xyz-c;float l=length(d),a=max(0.,1.-l/uSpot[i].w);vec3 g=uGlow[i]*a*a*.42;add(d/max(l,.5),g/(1.+1.1*g.r),r,u,f);}
 if(uLamp>.001){vec3 d;float a=lampOn(c,d);add(-d,vec3(1.,.97,.9)*min(a,5.)*.15,r,u,f);}
 if(uMoon>0.)add(normalize(uMoonAt-c),PANE*uMoon*(k==2?.20:.42),r,u,f);add(normalize(vec3(.2,.8,.55)),BOLT*uFlash*.7,r,u,f);
 float n=float(k),life=(k==${JET}?1.:smoothstep(0.,.07,f01))*(k==${FLAME}?smoothstep(1.,.85,f01):k==${JET}?smoothstep(1.,.94,f01):k==${FIRE}?1.:(1.-f01)*(1.-f01*.35)),near=k>=${SPARK}?1.:smoothstep(.30,1.1,distance(uEye,c)/size);if(k<=${DUST})life*=(1.-smoothstep(uOld,uOld+${FADE.toFixed(1)},age))*(uRush>0.?smoothstep(0.,uRush,age):1.); // uRush: 빨리 되감는 동안에는 물보라가 태어난 자리로 돌아가며 한 장에 꺼지지 않게, 그만큼 미리 옅어진다
 if(k<=${MIST}&&uFloor>.5)life*=1.-smoothstep(${SETTLE[0]},${SETTLE[1]},f01); // 내려다보는 1막에서는 물보라가 일찍 걷혀야 드러난 마루가 보인다
 vF=vec4(n,page,more.z*life*near,k<=${DUST}?1.:0.);gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
    fragmentShader: `${lit}
uniform sampler2D tPuff,tFire,tFlame,tJet,tGrit;varying vec2 vU;varying vec3 vP,vT,vL,vR,vA,vD,vB;varying vec4 vF;varying vec2 vTone;varying float vArm,vFoot;uniform vec4 uLimbA[${LIMBS}],uLimbB[${LIMBS}];
${SKIN}
${GROUND}
float off(int i){vec4 A=uLimbA[i];vec3 v=uLimbB[i].xyz-A.xyz,w=vP-A.xyz;return length(w-v*clamp(dot(w,v)/max(dot(v,v),.001),0.,1.))-skin(i,A.w);}
vec4 page(sampler2D t,float i,vec2 u,bool loop){float a=floor(i),b=loop?mod(a+1.,64.):min(a+1.,63.);vec2 s=clamp(u,.006,.994);return mix(texture2D(t,(vec2(mod(a,8.),floor(a/8.))+s)/8.),texture2D(t,(vec2(mod(b,8.),floor(b/8.))+s)/8.),fract(i));}
// 화면의 밝기 곡선으로 먼저 바꾼 뒤에 짙기를 곱한다. 거꾸로 하면 얇은 물안개가 겹칠수록 하얗게 탄다
vec4 thin(vec3 c,float a){return vec4(linearToOutputTexel(vec4(c,1.)).rgb*a,a);}
vec3 heat(float h){return vec3(pow(h,1.7)*2.3,pow(h,2.9)*1.05,pow(h,5.5)*.36);}
void main(){int k=int(vF.x+.5);vec3 c;float a;
 if(k==${SPARK}){float d=1.-abs(vU.x*2.-1.);a=d*d*sin(vU.y*3.14159)*vF.z;if(a<.01)discard;gl_FragColor=vec4((1.-exp(-vec3(5.,2.3,.7)*a*uExpose)),a*.2);${out}return;}
 if(k==${DROP}){float d=1.-abs(vU.x*2.-1.);a=d*sin(vU.y*3.14159)*vF.z*.7;if(a<.01)discard;c=finish((vT+vA+vL+vR)*.55+vB*1.2,vP);gl_FragColor=thin(c,a);return;}
 if(k==${BIT}){vec2 q=vU*2.-1.;float e=max(abs(q.x*(1.+.5*vTone.y)+q.y*.35),abs(q.y)*(1.3-.4*vTone.y));if(e>.72)discard;c=finish(mix(vec3(.30,.285,.26),vec3(.26,.13,.10),vTone.x)*(vT*.6+vA+(vL+vR)*.4),vP);gl_FragColor=vec4(c,1.);${out}return;}
 float z=vF.z;int arms=int(vArm+.5);if(arms>0){float d=${SOFT.toFixed(1)};for(int i=0;i<${LIMBS};i++)if((arms>>i&1)==1)d=min(d,off(i));z*=smoothstep(0.,${SOFT.toFixed(1)},d);}
 if(vFoot>0.){float h=(vP.y-ground(vP.xz))*vFoot,x=vU.x*2.-1.;if(h<4.)z*=smoothstep(.1,1.,h+(texture2D(tGrit,vP.xz*.045+vTone.y*vec2(3.1,7.3)).w-.5)*1.5-(k==${JET}?2.4*x*x:0.));} // 밑동은 둥글고 들쭉날쭉하게 풀린다. 높이로만 지우면 일자로 잘린 자국이 남는다
 vec4 t=k==${JET}?page(tJet,vF.y,vU,false):k==${FIRE}?page(tFire,vF.y,vU,false):k==${FLAME}?page(tFlame,vF.y,vU,true):page(tPuff,vF.y,vU,false);
 bool hot=k==${FIRE}||k==${FLAME};a=t.a*z;
 if(k==${MIST}||k==${DUST}){float old=smoothstep(.10,.70,vF.y/63.),n=texture2D(tGrit,vU*.9+vTone.y*vec2(7.3,3.1)-vec2(0.,old*.2)).w;a*=mix(1.,smoothstep(-.1,1.,1.-length(vU-.5)/.30+(n-.5)*1.0),old);} // 늙은 연기는 덩어리째 옅어지지 않고 가장자리부터 성기게 풀린다
 if(k==${JET})a*=smoothstep(1.,.84,vU.y);if(a<.004&&!hot)discard;
 vec3 l=vT*t.r+vL*t.g+vR*(hot?t.g:t.b)+vD*(t.g+(hot?t.g:t.b))*.5*(1.-.5*t.r)+vA*(.25+.75*dot(t.rgb,vec3(.4,.3,.3)))+vB*pow(1.-t.a,1.6)*1.5;
 vec3 tint=k==${JET}?vec3(.90,.95,1.):k==${MIST}?vec3(.74,.79,.85):hot?vec3(.15,.14,.135):vTone.x<0.?vec3(.12,.115,.11):mix(vec3(.40,.375,.34),vec3(.41,.285,.225),vTone.x);
 c=finish(tint*l,vP);a*=exp(-distance(vP,uEye)*uFog*.5);if(!hot){gl_FragColor=thin(c,a);return;}
 vec3 e=1.-exp(-heat(t.b)*z*(k==${FLAME}?1.25:1.35)*uExpose);float q=clamp(max(a,max(e.r,e.g)),.002,1.);gl_FragColor=vec4(thin((c*a+e)/q,q).rgb,a*.8);}`})
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 8
  let log = new Float32Array(FIRST*N), n = 0, last = 0; const long = []; let clock = 0, old = LIFE, was = 0, spread = 0, room = 60
  const R = Math.random, turn = () => R()*6.2832, near = []
  function emit(kind, x, y, z, vx, vy, vz, life, size, {grow = 0, spin = turn(), turn: t = 0, tone = 0, alpha = 1, wait = 0} = {}) {
    const row = [x, y, z, clock+wait, vx, vy, vz, life, kind, size, grow, spin, t, tone, alpha, R()]
    if (life > LIFE) { long.push(row); if (long.length > 48) long.shift(); return }
    // 되감기가 1막의 첫 물보라까지 거슬러 가므로 앞의 것을 덮어쓰지 않고 자리를 늘린다
    if (n*N >= log.length) { if (n < CAP) { const more = new Float32Array(log.length*2); more.set(log); log = more } else { log.copyWithin(0, n*N/2); n /= 2; last = Math.max(0, last-n) } }
    log.set(row, n++*N)
  }
  const api = {mesh, uniforms, over(sea) { for (const k of ['tSea', 'uSize', 'uCalm', 'uSunk']) uniforms[k] = sea[k] }, get log() { return log.subarray(0, n*N) }, emit,
    // 물에 무엇이 떨어지거나 손바닥이 닿은 자리에 솟는 물기둥의 왕관. r은 둘레, high는 높이(m)
    crown(x, z, r, high, {count = 14, y = 0, mist = 5, drops = 16, free = () => true} = {}) {
      const off = turn()
      for (let i = 0; i < count; i++) { const a = off+(i+R()*.6)/count*6.2832, h = high*(.62+R()*.62), d = r*(.78+R()*.3), px = x+Math.cos(a)*d, pz = z+Math.sin(a)*d; if (free(px, pz)) emit(JET, px, y-.10*h, pz, 0, 0, 0, 1.72*Math.sqrt(h/9.8)*1.35, h*1.12, {spin: a, turn: .18+R()*.32, alpha: .95, wait: R()*.16}) }
      for (let i = 0; i < mist; i++) { const a = turn(), d = r*Math.sqrt(R()), s = r*(.55+R()*.5); emit(MIST, x+Math.cos(a)*d, y+s*.34+high*R()*.35, z+Math.sin(a)*d, Math.cos(a)*r*.22, 1.5+R()*2, Math.sin(a)*r*.22, 3.4+R()*2, s*1.5, {grow: 1.1, turn: (R()-.5)*.25, alpha: .42, wait: .25+R()*.5}) }
      for (let i = 0; i < drops; i++) { const a = turn(), v = Math.sqrt(high*19.6)*(.55+R()*.6); emit(DROP, x+Math.cos(a)*r*.8, y+.3, z+Math.sin(a)*r*.8, Math.cos(a)*v*.38, v, Math.sin(a)*v*.38, 1.3+R()*.9, .5+high*.035*R(), {alpha: .8, wait: R()*.1}) }
    },
    splash(x, z, size, speed, free) { const h = Math.min(26, 3+size*.9+speed*.42); api.crown(x, z, size*.42, h, {free, count: 4+Math.min(4, size*.4 | 0), mist: 1+(size > 6), drops: 5}) },
    // 부서진 자리의 먼지와 파편. low면 땅을 훑으며 밀려 나간다. 높은 데서 부서지면 셋에 하나는 벽을 타고 쏟아져 내려 길바닥에 퍼진다
    dust(x, y, z, force, {tone = R()*.9, count = 3, low = false, bits = 4} = {}) {
      for (let i = 0; i < count; i++) {
        const a = turn(), k = .5+R()*R()*1.15, s = (3.6+force*5.5*(.6+R()*.8))*k, down = !low && y > 9 && i%3 === 2, flat = low || down, v = (3+force*9)*(1.45-k*.5)*(.55+R()*.9)*(flat ? 1.5 : .7), off = s*(flat ? .3 : .55)
        emit(DUST, x+Math.cos(a)*off, flat ? s*.32 : y+(R()-.6)*s*1.1, z+Math.sin(a)*off, Math.cos(a)*v, flat ? .5 : (R()-.25)*v*.7, Math.sin(a)*v, 3.2+force*2.4+R()*2, s*1.4, {grow: 1.1+R()*1.1, turn: (R()-.5)*.4, tone, alpha: (.62+force*.22)*(down ? .8 : 1), wait: down ? Math.sqrt(y*.16)*(.7+R()*.5) : R()*R()*.35})
      }
      for (let i = 0; i < bits; i++) { const a = turn(), v = 4+force*12*R(); emit(BIT, x, y, z, Math.cos(a)*v, 3+R()*8*(.5+force), Math.sin(a)*v, 1.5+R()*1.1, .22+R()*R()*.9, {turn: (R()-.5)*16, tone, alpha: 1}) }
    },
    sparks(x, y, z, count, v = 13) { for (let i = 0; i < count; i++) { const a = turn(), u = R(); emit(SPARK, x, y, z, Math.cos(a)*v*(1-u*.5), v*(u*1.1-.1), Math.sin(a)*v*(1-u*.5), .5+R()*.9, .55+R()*.6, {alpha: 1}) } },
    boom(x, y, z, size) {
      for (let i = 0; i < 6; i++) { const a = turn(), d = i ? size*.34 : 0; emit(FIRE, x+Math.cos(a)*d, y+(i ? R()*size*.45 : size*.2), z+Math.sin(a)*d, Math.cos(a)*size*.35, size*(.25+R()*.3), Math.sin(a)*size*.35, 1.9+R()*.8, size*(1.2+R()*.5), {grow: .5, turn: (R()-.5)*.5, alpha: 1, wait: i*.05}) }
      for (let i = 0; i < 7; i++) { const a = turn(); emit(DUST, x+Math.cos(a)*size*.3, y+size*(.4+R()*.5), z+Math.sin(a)*size*.3, Math.cos(a)*size*.18, size*(.35+R()*.25), Math.sin(a)*size*.18, 5.5+R()*3, size*.95, {grow: 1.5, turn: (R()-.5)*.25, tone: -1, alpha: .8, wait: .35+R()*.7}) }
      api.sparks(x, y+size*.2, z, 26, size*1.5); api.dust(x, y, z, .9, {count: 5, low: true, bits: 12})
    },
    flame(x, y, z, size, life) { for (const [dx, dz, s] of [[0, 0, 1], [.32, .2, .72], [-.3, .26, .62]]) emit(FLAME, x+dx*size, y-.05*size, z+dz*size, 0, 0, 0, life, size*s, {spin: 0, alpha: 1}) },
    smoke(x, y, z, size) { emit(DUST, x+(R()-.5)*size*.4, y, z+(R()-.5)*size*.4, .8+R()*.6, size*.42+1.5, (R()-.5)*.8, 7.4+R()*1.8, size*(.8+R()*.4), {grow: 2.1, turn: (R()-.5)*.2, tone: -1, alpha: .62}) },
    get clock() { return clock }, tick(t) { clock = t },
    // 화면을 덮어도 되는 넓이의 합. 장을 놓치면 줄인다(logic/pace.mjs)
    get spread() { return spread }, set room(v) { room = v },
    // 시계가 t일 때 살아 있는 판만 골라 먼 것부터 놓는다. 겹쳐 그리는 넓이가 몫을 넘으면 오래된 먼지부터 서서히 옅어진다. 수로 자르면 멀쩡한 물보라가 툭 꺼진다. share: 내려다보는 1막에서는 먼지가 빨리 걷혀야 부서진 것과 드러난 마루가 보인다
    show(t = clock, eye = shared.uEye.value, gaze = null, share = 1) {
      uniforms.uClock.value = t; uniforms.uFloor.value = share < 1 ? 1 : 0; near.length = 0; spread = 0; let full = LIFE; const most = room*share; const add = (a, i) => {
        const age = t-a[i+3]; if (age < 0 || age >= a[i+7]) return; const k = a[i+8], w = Math.max(DRAG[k], .001), e = (1-Math.exp(-w*age))/w, hot = k === DUST && a[i+13] < 0 ? Math.min(a[i+9], 16)*(share < 1 ? LOW : 1)*(age-e)/w : 0, x = a[i]+a[i+4]*e+hot*HOT[0]*(.7+.6*a[i+15])-eye.x, y = a[i+1]+a[i+5]*e+(hot ? hot*HOT[1] : -FALL[k]*(age-e)/w)-eye.y, z = a[i+2]+a[i+6]*e-eye.z, d = Math.hypot(x, y, z)
        if (k < SPARK) { const s = a[i+9]*(1+a[i+10]*(1-Math.exp((hot ? -.45 : -1.5)*age))); if (!gaze || x*gaze.x+y*gaze.y+z*gaze.z > -s*.6) { spread += Math.min(4, s*s/(d*d+1)); if (spread > most && full === LIFE) full = age } if (k <= DUST && age > old+FADE || k <= MIST && share < 1 && age > a[i+7]*SETTLE[1]) return }
        if (near.length < MAX) near.push([a, i, d])
      }
      for (const a of long) add(a, 0)
      while (last < n && log[last*N+3] < t+LATE+2) last++; while (last > 0 && log[last*N-N+3] > t+LATE+2) last-- // 되감는 동안 뒤에 남은 것은 훑지 않는다
      for (let j = last-1; j >= 0; j--) { if (log[j*N+3] < t-LIFE-LATE) break; add(log, j*N) }
      const run = Math.min(.25, Math.abs(t-was)); was = t; old = Math.max(.8, old+Math.max(-run*3.4, Math.min(run*1.2, full-old))); uniforms.uOld.value = old
      near.sort((a, b) => b[2]-a[2]); near.forEach(([a, i], k) => { for (let j = 0; j < N; j++) now[k*N+j] = a[i+j] })
      geo.instanceCount = near.length; buf.clearUpdateRanges(); if (near.length) { buf.addUpdateRange(0, near.length*N); buf.needsUpdate = true }
    },
    clear() { n = last = 0; long.length = 0; geo.instanceCount = 0; old = LIFE }}
  return api
}
