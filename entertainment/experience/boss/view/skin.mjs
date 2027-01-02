// 뼈로 움직이는 몸과 손. 방에서 잰 뼈 자리를 항구 미터로 옮겨 그대로 그리므로 1.7m 사람도 100m 거인도 같은 물건이다.
import * as THREE from '../three.module.js'
import {shared, lit, out, eyed} from './glsl.mjs'
import {weave} from './weave.mjs'
export async function unpack(url) {
  const raw = await (await fetch(url)).arrayBuffer(), n = new DataView(raw).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n)).trim())
  const kinds = {Float32Array, Uint32Array, Int32Array, Uint16Array, Int16Array, Uint8Array, Int8Array}, got = {}; let at = 4+n
  for (const [name, kind, len] of head) { got[name] = new kinds[kind](raw, at, len); at += Math.ceil(len*kinds[kind].BYTES_PER_ELEMENT/4)*4 }
  return got
}
const plain = (...c) => { const t = new THREE.DataTexture(new Uint8Array([...c, 255]), 1, 1); t.needsUpdate = true; return t } // 눈 둘레 그림을 끝내 못 받았을 때 쓰는 한 점. 유리 속에 주름 없는 살빛과 눈만 남는다
// data.kind가 있으면 옷 입은 몸(0 후드티 1 바지 2 살갗 3 유리 4 헤드셋 5 천 끈 6 신발 7 끈 8 끈 쇠), 없으면 맨손이다. art: 결(n)과 그늘(look) 그림, 얼굴만의 그림(faceN, face), 유리 너머 눈 둘레의 그림(eyeN, eye)
export function skin(data, count, {art = {}, left = false, ghost = false, near = false, eyes = null} = {}) {
  // 얼굴과 목의 점은 제 그림의 자리로 바꿔 끼운다(bake/face.py가 담은 점 번호, 가로, 세로). 그림과 자리 가운데 하나라도 없으면 몸 그림을 쓴다. 그래야 공개 직후 옛 파일과 새 파일이 섞여도 얼굴이 찢어지지 않는다
  const head = art.face && art.faceN && data.face; if (head) { const uv = data.uv.slice(); for (let i = 0; i < head.length; i += 3) { uv[head[i]*2] = head[i+1]; uv[head[i]*2+1] = head[i+2] } data = {...data, uv} }
  const geo = new THREE.BufferGeometry(), put = (name, size, norm) => data[name] && geo.setAttribute(name, new THREE.BufferAttribute(data[name], size, norm))
  put('position', 3); geo.setAttribute('normal', new THREE.BufferAttribute(data.normal, data.normal.length/data.position.length*3, data.normal instanceof Int8Array)); put('uv', 2, data.uv instanceof Uint16Array); put('joints', 4); put('weight', 4, data.weight instanceof Uint8Array); put('kind', 4); put('ridge', 2)
  geo.setIndex(new THREE.BufferAttribute(data.index, 1))
  const bones = Array.from({length: count}, () => new THREE.Matrix4())
  // uGloom: 어둠에 잠긴 만큼, uFill: 방의 은은한 빛, uShow: 왼쪽과 오른쪽 소매가 보이는 만큼, uCut: 소매가 덮는 맨손의 팔목을 감춘다(0이면 소매 없이 손목까지 보인다), uEyes: 유리 너머가 켜진 만큼, uGaze: 그 눈이 보는 곳(항구 자리)
  const own = {uGloom: {value: 0}, uEyes: {value: 0}, uFill: {value: new THREE.Color(0, 0, 0)}, uShow: {value: new THREE.Vector2(1, 1)}, uCut: {value: .34}, uSize: {value: 1}, uGaze: {value: new THREE.Vector3()}, tN: {value: art.n || null}, tLook: {value: art.look || null}, tWeave: {value: weave()}, ...(head ? {tFace: {value: art.face}, tFaceN: {value: art.faceN}} : {}), ...(eyes ? {uBoat: {value: new THREE.Matrix4().makeTranslation(0, 1e6, 0)}, tEye: {value: art.eye || plain(110, 128, 60)}, tEyeN: {value: art.eyeN || plain(128, 128, 166)}, ...eyes} : {})}
  const mat = new THREE.ShaderMaterial({uniforms: {...shared, ...own, uBone: {value: bones}}, side: data.kind ? THREE.DoubleSide : THREE.FrontSide, defines: {TOWN: 1, ...(data.kind ? {DRESSED: 1} : {}), ...(left ? {LEFT: 1} : {}), ...(near ? {NEAR: 1} : {}), ...(eyes ? {EYES: 1} : {}), ...(head ? {FACE: 1} : {})},
    blending: ghost ? THREE.CustomBlending : THREE.NormalBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
    vertexShader: `${eyed}uniform mat4 uBone[${count}];attribute vec4 joints,weight;varying vec3 vP,vN,vRest,vA,vB,vC;varying vec2 vUv;
#ifdef EYES
uniform mat4 uBoat;
#endif
#ifdef DRESSED
attribute vec4 kind;varying float vKind,vInner,vRim;
#else
attribute vec2 ridge;varying vec2 vRidge;
#endif
void main(){vRest=position;vec4 p=vec4(position,1.);mat4 m=uBone[int(joints.x)]*weight.x+uBone[int(joints.y)]*weight.y+uBone[int(joints.z)]*weight.z+uBone[int(joints.w)]*weight.w;mat3 r=mat3(m);
vP=(m*p).xyz;vEye=eyeAt(modelViewMatrix);
#ifdef EYES
// 배를 뜨는 팔이 뱃머리를 뚫지 않게, 뱃전 안으로 들어온 소매는 뱃머리 앞으로 밀려난다. 배 밑에 든 손목과 높이 뜬 팔은 그대로 둔다
{vec3 q=(uBoat*vec4(vP,1.)).xyz;if(abs(q.x)<2.6&&q.z<7.5)vP+=vec3(uBoat[0][2],uBoat[1][2],uBoat[2][2])*min(0.,-7.1+.92*q.x*q.x-q.z)*smoothstep(-2.4,-1.3,q.y)*smoothstep(10.,5.,q.y);}
#endif
vN=r*normal.xyz;vA=r[0];vB=r[1];vC=r[2];vUv=uv;
#ifdef DRESSED
vKind=kind.x;vInner=kind.y;vRim=kind.z;
#else
vRidge=ridge;
#endif
gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
    fragmentShader: ghost ? `${lit}
varying vec3 vP,vN;void main(){vec3 c=vec3(.9,.7,.55)*lamps(vP,normalize(vN),.1);gl_FragColor=vec4(1.-exp(-c*uExpose),.3);${out}}` : `${lit}
uniform float uEyes,uCut,uGloom;uniform vec2 uShow;uniform vec3 uFill,uGaze;uniform sampler2D tN,tLook,tWeave;varying vec3 vP,vN,vRest,vA,vB,vC,vEye;varying vec2 vUv;
#ifdef DRESSED
varying float vKind,vInner,vRim;
#else
varying vec2 vRidge;
#endif
// 가까이에서만 보이는 결을 처음 자세의 자리에 세 방향으로 입힌다
vec3 grain(vec3 q,vec3 o,float k,bool knit){vec3 w=pow(abs(o),vec3(4.));w/=w.x+w.y+w.z;vec4 a=texture2D(tWeave,q.zy*k),b=texture2D(tWeave,q.xz*k),c=texture2D(tWeave,q.xy*k);
 vec2 x=(knit?a.xy:a.zw)*2.-1.,y=(knit?b.xy:b.zw)*2.-1.,z=(knit?c.xy:c.zw)*2.-1.;return vec3(0,x.y,x.x)*w.x+vec3(y.x,0,y.y)*w.y+vec3(z.xy,0)*w.z;}
// 젖은 유리와 물기에 비치는 둘레: 어두운 천장, 창, 발밑 항구의 불빛 띠
vec3 around(vec3 r,float soft){vec3 c=uSky*(.45+.9*max(0.,r.y));c+=vec3(1.,.60,.30)*uTown*uPower*exp(-sq((r.y+.16)/(.10+soft*.2)))*(.25+1.1*sq(noise(r.xz*6.+r.y*4.)))*1.3;return c;}
#ifdef FACE
uniform sampler2D tFace,tFaceN;
// 기름기 도는 살에 맺히는 빛. 좁고 또렷한 것과 넓고 흐린 것을 겹친다. a: 거친 만큼의 제곱
float lobe(float nh,float lh,float a){float b=a*a,d=nh*nh*(b-1.)+1.;return b/(4.*d*d*max(.12,lh*lh)*(sqrt(a)+.5));}
float oily(vec3 n,vec3 v,vec3 l,float a){vec3 h=normalize(v+l);float nh=max(0.,dot(n,h)),lh=max(0.,dot(l,h));return max(0.,dot(n,l))*(lobe(nh,lh,a)*.65+lobe(nh,lh,min(1.,a*2.6))*.35);}
vec3 gloss(vec3 p,vec3 n,vec3 v,float a,float rim){vec3 c=vec3(0.),d;
 if(uLamp>.001){float k=lampOn(p,d);c+=vec3(1.,.97,.9)*k*oily(n,v,-d,a);}
 if(uMoon>0.)c+=PANE*uMoon*rim*oily(n,v,normalize(uMoonAt-p),a);
 if(uFlash>0.)c+=BOLT*uFlash*oily(n,v,normalize(vec3(.2,.8,.55)),a);
 if(uTown>0.)for(int i=0;i<2;i++){d=vec3(i==0?-64.:64.,5.,-22.)-p;float l=length(d);c+=vec3(1.,.63,.34)*uTown*uPower*1.5*oily(n,v,d/l,a*1.25)/(1.+l*l*.00042);}
 return c;}
#endif
#ifdef DRESSED
#ifdef EYES
uniform sampler2D tNear,tFar;uniform mat4 uNearAt,uFarAt;uniform vec4 uMe;uniform vec3 uWay,uFarEye;
vec3 bright(vec3 c){c=-log(1.-min(raw(c),vec3(.985)))/uExpose;return c+max(c-.7,0.)*2.2;}
// 유리에 비친 나와 항구. 되비친 눈길이 내가 선 자리에 닿는 곳을 읽으므로 두 눈에 깊이가 맞고, 내가 움직이면 유리 속의 나도 움직인다. town: 먼 도시를 얼마나 비출지. 내 배와 손에는 곱하지 않는다
vec4 seen(vec3 p,vec3 r,float town,out float mine){vec4 o=vec4(0.);mine=0.;float k=dot(r,uWay);if(uMe.w<=0.)return o;
 vec4 f=uFarAt*vec4(uFarEye+r*600.,1.);vec2 u=f.xy/max(f.w,.001),e=min(u,1.-u);if(f.w>0.){o=vec4(bright(texture2D(tFar,u).rgb)*1.7*town,1.)*smoothstep(0.,.16,min(e.x,e.y));}
 if(k>.05){vec4 m=uNearAt*vec4(p+r*dot(uMe.xyz-p,uWay)/k,1.);u=m.xy/max(m.w,.001);e=min(u,1.-u);vec4 c=texture2D(tNear,u)*smoothstep(0.,.05,min(e.x,e.y));mine=c.a;if(c.a>.002||c.r>.002)o=vec4(o.rgb*(1.-c.a)+bright(c.rgb/max(c.a,.004)*step(.004,c.a)+c.rgb*step(c.a,.004)),max(o.a,c.a));}
 return o*uMe.w;}
// 유리 너머의 얼굴. 머리의 꼴에서 빚어 구운 결과 깊이(tEyeN), 그늘과 밝기와 붉은 기(tEye)를 바깥 얼굴과 같은 살빛으로 칠하고 어두운 유리를 한 겹 씌운다(bake/eyes.py). x는 눈머리에서 바깥으로, y는 위로(m)
uniform sampler2D tEye,tEyeN;
float lidTop(float x){float t=x/.0148;return .0047-.0043*t*t+.0007*t;}
float lidLow(float x){float t=x/.0148;return -.0037+.0040*t*t+.0004*t;}
vec3 inside(vec3 q,vec3 d,vec3 lampDir,vec3 lampIn,vec3 qx,vec3 qy){const vec2 at=vec2(.096,-1.708),by=vec2(1./.192,-1./.128);
 float t=(-.093-q.z)/d.z;vec3 h=q+d*t;for(int i=0;i<3;i++){t+=(-mix(.055,.115,textureLod(tEyeN,(h.xy+at)*by,1.).b)-h.z)/d.z;h=q+d*t;} // 눈길이 살에 닿는 자리. 두 눈이 저마다 찾으므로 유리 뒤로 물러나 보인다
 vec2 p=h.xy-vec2(0.,1.6345);float x=abs(p.x)-.0315,side=p.x<0.?-1.:1.,in1=step(abs(x),.0150);
 float blink=1.-smoothstep(.9965,.9995,sin(uTime*.83)*.5+.5),lid=lidTop(x),top=mix(lidLow(x)+.0004,lid,blink),low=lidLow(x);
 vec2 w=p;float fold=lid+.0040;if(p.y<fold&&p.y>top&&abs(x)<.0158)w.y=mix(p.y,fold-(fold-p.y)*.0040/max(fold-top,.0005),smoothstep(.0158,.0125,abs(x))); // 깜박일 때는 쌍꺼풀 골 아래의 살이 눈꺼풀을 따라 늘어난다
 w=(w+vec2(0.,1.6345)+at)*by;vec2 dx=qx.xy*by,dy=qy.xy*by;vec3 K=textureGrad(tEye,w,dx,dy).rgb,o=vec3(textureGrad(tEyeN,w,dx,dy).xy*2.-1.,0.);o.z=-sqrt(max(.02,1.-dot(o.xy,o.xy)));
 // 앞에서 드는 빛: 방의 푸른 빛, 양쪽 부두의 불빛, 내 등불. 유리가 켜지는 만큼 드러난다
 vec3 n=normalize(mat3(vA,vB,vC)*o),light=uSky*1.9*(1.5+.9*n.y),beam=lampIn*(1.+10.*uEyes);for(int i=0;i<2;i++){vec3 k=vec3(i==0?-64.:64.,5.,-22.)-vP;float l=length(k);light+=vec3(1.,.63,.34)*uTown*uPower*max(vec3(0.),(dot(n,k/l)+vec3(.37,.21,.17))/vec3(1.37,1.21,1.17))/(1.+l*l*.00042);}
 float brim=smoothstep(1.655,1.695,h.y),ao=K.r*mix(.62,.34,brim);light*=vec3(.45,.43,.45)*uEyes;
 vec3 b=vec3(.47,.292,.205)*mix(vec3(1.),vec3(1.05,.64,.57),clamp(K.b*1.25,0.,.8))*K.g*2.,c=b*mix(vec3(ao),vec3(1.),vec3(.22,.06,.03)*(1.-.55*brim))*(light*(1.-.35*brim)+beam/(1.+.5*beam.r)*(.25+1.2*max(0.,dot(o,lampDir))));
 vec3 glow=vec3(.50,.60,.78)*uEyes*.135*(.35+.65*max(0.,-o.z*.9+o.y*-.25));c+=b*ao*vec3(.50,.60,.78)*uEyes*.010*exp(-x*x/3.0e-4-sq(p.y)/1.6e-4); // 켜진 유리의 옅은 빛은 눈 둘레에만 닿는다
 // 눈알: 흰자는 희지 않고, 눈꺼풀 밑은 어둡고, 물기 어린 반짝임 하나가 산다
 float open=smoothstep(-.00025,.00025,top-p.y)*smoothstep(-.00025,.00025,p.y-low)*in1;
 if(open>.001){c=mix(c,vec3(.30,.115,.090)*(glow*.55+light*.3)*(.55+.45*smoothstep(.0035,0.,top-p.y)),open); // 눈알이 닿지 않는 눈머리의 젖은 살
  vec3 e=vec3(side*.0315,1.6345,-.0815),g0=q+vec3(dot(uGaze-vP,vA),dot(uGaze-vP,vB),dot(uGaze-vP,vC))/dot(vA,vA),o=q-e;float bb=dot(o,d),z=bb*bb-dot(o,o)+1.44e-4;
  if(z>0.){vec3 m=normalize(o+d*(-bb-sqrt(z))),g=normalize(normalize(g0-e)+vec3(sin(floor(uTime*.7)*2.7)*.025,sin(floor(uTime*.9)*1.9)*.018,0.));float a=acos(clamp(dot(m,g),-1.,1.)),turn=atan(dot(m,vec3(0.,1.,0.))-g.y,dot(m,vec3(1.,0.,0.))-g.x);
   vec3 ball=vec3(.50,.465,.435)*(1.-.45*smoothstep(.006,.0145,abs(x)));ball=mix(ball,ball*vec3(1.15,.66,.60),smoothstep(-.008,-.0145,x)*.8);
   float ray=noise(vec2(turn*9.,a*14.))*.6+noise(vec2(turn*26.,a*5.))*.4;vec3 iris=mix(vec3(.030,.017,.010),vec3(.135,.070,.034),smoothstep(.46,.22,a)*(.35+.9*ray));iris*=1.-.8*smoothstep(.40,.49,a);
   ball=mix(ball,iris,smoothstep(.505,.465,a));ball=mix(ball,vec3(.003),smoothstep(.215,.185,a));
   float under=1.-.72*smoothstep(.0030,-.0002,top-p.y),n2=max(0.,-m.z*.8+.2);vec3 w=ball*under*(glow*1.1+lampIn*(.12+1.05*max(0.,dot(m,lampDir)))*n2);
   vec3 r=reflect(d,m);w+=lampIn*9.*smoothstep(.9925,.9985,dot(r,lampDir))*under+vec3(.62,.74,.92)*uEyes*.55*smoothstep(.9775,.9935,dot(r,normalize(vec3(-.24,.34,-1.))))*under;c=mix(c,w,open*smoothstep(0.,1.6e-5,z));}}
 float lash=smoothstep(.00085,.00010,abs(p.y-top+.0001))+smoothstep(.0021,.0002,p.y-top)*step(top,p.y)*smoothstep(.35,.8,noise(vec2(p.x*side*2600.-(p.y-top)*900.,3.)))*.55;c*=(1.-.93*min(1.,lash)*in1*smoothstep(.0152,.0135,abs(x)))*(1.-.45*smoothstep(.0007,.0001,abs(p.y-low))*in1);
 // 유리의 꼴을 따라 가장자리로 스러진다. 코가 지나는 아래 가운데는 그대로 이어진다
 vec2 g=vec2(atan(q.x,.02-q.z)*.1655,q.y-1.645),k=abs(g)-vec2(.0555,.0122);float edge=length(max(k,0.))+min(max(k.x,k.y),0.)-.0330,fade=mix(smoothstep(-.0015,-.0220,edge),1.,exp(-sq(g.x/.0200))*smoothstep(0.,-.02,g.y));
 return c*fade*smoothstep(1.,.58,length(vec2(h.x/.0785,(h.y-1.642)/.0640)))*smoothstep(.0004,-.0024,.0165-length(vec2(g.x/1.25,g.y+.05)));}
#endif
#endif
void main(){
#ifdef INNER
 bool front=false; // 뒷면만 그리는 재료에서는 three.js가 앞뒤를 뒤집어 놓아 gl_FrontFacing이 거꾸로 온다
#else
 bool front=gl_FrontFacing;
#endif
#ifdef NEAR
float along=dot(vec3(abs(vRest.x),vRest.yz)-vec3(.493,.994,-.1135),vec3(-.471,.784,.405)),on=vRest.x<0.?uShow.x:uShow.y,rim=smoothstep(3.,75.,vRim),show=on*rim;vec3 up=vA*(vRest.x<0.?.471:-.471)+vB*.784+vC*.405;vec3 flatN=cross(dFdx(vP),dFdy(vP));if(vInner>1.5?dot(flatN,up)*dot(flatN,vEye-vP)<0.:vInner>.5&&(along>.20||dot(vEye-vP,up)>0.))discard;bool back=!front&&dot(vEye-vP,up)>0.,plug=vInner>1.5;if(back||plug)show=rim*pow(min(1.,on/.985),8.); // 옅어진 겉 너머로 비치는 속은 훨씬 먼저 사라진다. 함께 옅어지면 겉과 속이 겹친 자리만 진하다
#ifdef FAINT
if(show>.985&&!plug||show<.01)discard;
#ifdef VEIL
if(rim<=.985||back||plug)discard;gl_FragColor=vec4(0.);return;
#endif
#else
if(show<=.985||plug)discard; // 속을 막는 천은 늘 옅은 겹이 그린다. 또렷하게 새기면 옅은 겉 너머로 그 테두리가 드러난다
#endif
// 소매는 어깨에서 잘라 낸 가장자리로 갈수록 매끈하게 옅어지고, 눈앞에 바짝 붙으면 한 짝이 통째로 옅어진다. 안감은 손 쪽에서 들여다볼 때만 보이고, 어깨의 열린 끝으로 비치는 뒷면은 겉감처럼 칠해 소매가 이어져 보인다
#endif
 vec3 qx=dFdx(vRest),qy=dFdy(vRest);float px=length(abs(qx)+abs(qy));vec3 v=normalize(vEye-vP),o=texture2D(tN,vUv).xyz*2.-1.,L=texture2D(tLook,vUv).rgb,c;
#ifdef FACE
 bool head=vKind>1.5&&vKind<2.5&&vRest.y>1.40;vec2 du=dFdx(vUv),dv=dFdy(vUv);if(head){o=textureGrad(tFaceN,vUv,du,dv).xyz*2.-1.;L=textureGrad(tFace,vUv,du,dv).rgb;} // 얼굴과 목은 제 그림을 쓴다(bake/face.py)
 float even=length(o); // 멀어져 뭉개진 결만큼 번들거림도 흐려진다
#endif
 mat3 R=mat3(vA,vB,vC);float ao=L.x,tone=L.y*2.;
#ifdef DRESSED
 int kind=int(vKind+.5);bool cloth=kind<2||kind==5||kind==7;
 if(cloth){float f=smoothstep(.0011,.00035,px);if(f>.01)o+=grain(vRest,o,83.,true)*f*.5;}
 else if(kind==2){float f=smoothstep(.0008,.0002,px);if(f>.01)o+=grain(vRest,o,120.,false)*f*(vRest.y<1.36?.42:.20*(1.-smoothstep(.60,.90,L.z))*smoothstep(1.46,1.54,vRest.y));}
 vec3 n=normalize(R*o),g=normalize(vN);n=normalize(mix(n,g,smoothstep(.2,-.2,dot(n,g))))*(front?1.:-1.); // 겹친 주름의 밑겹이 결 그림에 잘못 옮아 온 자리는 그물의 결을 쓴다. 그대로 두면 소매에 검은 쐐기가 박힌다
#ifdef FACE
 if(head&&vRest.z<-.07){vec3 w=normalize(vC);n=normalize(n-w*max(0.,dot(n,w))+v*.001);} // 콧구멍 둘레처럼 뒤를 보는 작은 면에 머리 뒤 창의 빛이 새어 들지 않게 한다. 끝의 v는 면이 딱 뒤를 볼 때 길이가 0이 되지 않게 한다
#endif
#ifdef NEAR
 if(!front&&!back)
#else
 if(!front)
#endif
 ao*=max(mix(.30,.88,smoothstep(.20,.10,distance(vec2(abs(vRest.x),vRest.y),vec2(.20,1.24)))),step(1.5,vRest.y)*smoothstep(-.03,-.095,vRest.z)); // 겨드랑이에서 접혀 드러난 속은 주름처럼 이어진다. 두건 테두리에서 비어져 나온 밑겹은 겉과 같은 밝기다. 검게 두면 얼굴 옆에 각진 조각이 박힌다
#ifdef NEAR
 bool stuffed=vInner>1.5||back;if(stuffed){float k=vInner>1.5?1.:.85;n=normalize(mix(n,normalize(up),k));tone=mix(tone,1.,k);ao=.86;} // 어깨 쪽에서 들여다보이는 소매 속은 한 장의 천처럼 고르게 칠한다. 막은 천과 뒷면의 밝기가 다르면 얼룩으로 보인다
#endif
#else
#ifdef LEFT
 o.x=-o.x;
#endif
 if(uCut>0.&&vRest.y>.0602+.0042*noise(vRest.xz*90.))discard; // 손목의 막힌 끝은 팔 살갗으로 이어진다. 그 둘레에서는 둘이 같은 자리에 있다
 float nail=texture2D(tLook,vUv).a,fine=smoothstep(.0008,.0002,px),turn=fwidth(vRidge.x),palm=vRidge.y*(1.-nail)*smoothstep(.040,-.012,vRest.y);if(fine>.01)o+=grain(vRest,o,120.,false)*fine*.42*(1.-palm*.7)*(1.-nail);
 vec3 n=normalize(R*o),g=normalize(vN);
 // 손바닥의 살결 줄. 다가가면 밭고랑처럼 드러나고 멀어지면 저절로 사라진다
 float line=palm*smoothstep(.42,.16,turn);if(line>.01){float ph=vRidge.x+.55*noise(vRest.yz*620.)+.22*noise(vRest.yz*1900.);vec3 dx=dFdx(vP),dy=dFdy(vP),r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1),unit=length(vA)*.00052;
  float w=ph*6.2832,sl=-sin(w)*(.75+.25*cos(w))*(.13+.17*noise(vRest.yz*170.+5.))*line;vec3 g=sign(det)*(dFdx(ph)*r1+dFdy(ph)*r2)/max(abs(det),1e-9)*unit;n=normalize(n-g*sl);tone*=1.-.08*line*(.5-.5*cos(w));ao*=1.-.10*line*(.5-.5*cos(w));}
#endif
 float nv=max(0.,dot(n,v));nv=min(1.,mix(nv,1.,smoothstep(.22,.7,fwidth(nv))));vec3 r=reflect(-v,n); // 한 점보다 가는 테두리는 점선으로 반짝이지 않게 재운다
 float wet=uWet*smoothstep(-.15,.75,n.y+.35*noise(vRest.xz*17.+vRest.y*9.));
#ifdef DRESSED
 vec3 base=kind==0?vec3(.128,.136,.150):kind==1?vec3(.036,.041,.055):kind==5?vec3(.062,.064,.070):kind==7?vec3(.40,.39,.37):vec3(.018);
 if(cloth){ // 천: 번지는 빛, 가장자리에 서는 보풀, 젖은 어깨의 물기
  base*=tone*(.9+.2*noise(vRest.xy*vec2(900.,240.)+vRest.z*500.));base*=1.-.52*wet;
  vec3 at=vP;
#ifdef NEAR
  if(stuffed)at+=up*.32; // 제 팔 그림자에 잠기지 않게 팔 밖에서 빛을 받는다
#endif
  vec3 light=uSky*(1.5+.9*n.y)+uFill*(.55+.45*n.y)+lamps(at,n,.16);c=base*ao*light;
  float fuzz=pow(1.-nv,3.2)*(1.-.7*wet);c+=(base*.55+.012)*fuzz*ao*(uSky*2.2+uFill*.5+PANE*uMoon*(.35+.65*max(0.,dot(-v,normalize(uMoonAt-vP))))*1.5+lamps(at,-v,1.)*.35);
  c+=wet*ao*(.012+.10*pow(1.-nv,4.))*(uSky*1.4+vec3(1.,.60,.30)*uTown*uPower*.10+shine(vP,r,9.)*.55);}
 else if(kind==2){
#else
 {
#endif
  // 살갗: 그늘의 가장자리가 붉게 번지고, 기름기와 빗물이 얇게 비친다
#ifdef DRESSED
  float nail=0.;
#endif
  float red=(L.z-.1)*1.25,lit1=1.;
#ifdef DRESSED
  red=L.z;
#endif
#ifdef DRESSED
  if(vRest.y<1.36){float w=distance(vec3(abs(vRest.x),vRest.yz),vec3(.493,.994,-.1135));ao=mix(ao*.22,max(ao,.8),smoothstep(.125,.05,w));red*=smoothstep(.12,.05,w);} // 손목은 밝고 소매 속은 어둡다
  if(vRest.y>1.36){float brim=smoothstep(1.655,1.695,vRest.y);ao*=mix(.62,.13,brim);red*=1.-brim;lit1=1.-.9*brim;} // 얼굴은 모자 그늘에 잠겨 누구인지 바로 보이지 않는다. 목도 옷깃까지 같은 그늘이다. 목 중간에서 끊으면 밝은 띠가 생긴다
#endif
  vec3 b=vec3(.47,.292,.205)*tone;b=mix(b,b*vec3(1.10,.70,.66),clamp(red,0.,1.)*.75);
#ifdef FACE
  float lip=0.,oil=0.;if(head){lip=smoothstep(.60,.90,L.z);vec3 q=vec3(abs(vRest.x),vRest.yz);
   b=mix(vec3(.47,.292,.205)*mix(vec3(1.),vec3(1.05,.64,.57),clamp(red*1.43,0.,.8)),vec3(.465,.212,.162)*lit1,lip)*tone;
   oil=exp(-dot(q-vec3(0.,1.598,-.114),q-vec3(0.,1.598,-.114))*3600.)+.55*exp(-dot(q-vec3(0.,1.531,-.095),q-vec3(0.,1.531,-.095))*3000.)+.45*exp(-dot(q-vec3(.036,1.598,-.078),q-vec3(.036,1.598,-.078))*2600.);}
#endif
  float sky=1.,rim=1.;vec3 deep=vec3(.34,.14,.09);
#ifdef FACE
  if(head){sky=1.9;rim=smoothstep(.026,.056,abs(vRest.x));deep=vec3(.25,.09,.05);} // 얼굴에는 방의 푸른 빛이 더 돌아 갈색 한 가지로 가라앉지 않는다. 뒤쪽 창의 빛은 얼굴 바깥 테두리에만 선다. 콧방울과 턱 끝에도 서면 흰 실을 두른 듯하다
#endif
  c=b*mix(vec3(ao),vec3(1.),vec3(.22,.06,.03)*lit1)*(uSky*sky*(1.5+.9*n.y)+uFill*(.55+.45*n.y)+lamps(vP,n,deep));
#ifdef FACE
  if(head){float a=mix(mix(.28,.19,min(1.,oil)),.16,lip);a=min(.6,a+(1.-min(1.,even))*1.2);c+=sqrt(ao)*mix(mix(.030,.046,min(1.,oil)),.034,lip)*tone*gloss(vP,n,v,a,rim);}
#endif
  float brink=max(0.,1.-max(nv,dot(g,v)))*rim,fr=(.028+.45*p5(brink))*sq(clamp(1.+1.4*dot(r,g),0.,1.)),slick=mix(1.,2.2,wet);c+=ao*fr*(around(r,.8)*.8*slick+uFill*.6*max(0.,r.y)+shine(vP,r,mix(14.,46.,max(nail,wet*.6)))*mix(1.5,4.2,max(nail,wet*.5))); // brink: 가장자리에 서는 빛은 손의 윤곽에만 선다. 결 그림으로 셈하면 손마디 주름과 손톱 둘레가 하얀 고리로 빛난다
  c+=vec3(.40,.24,.17)*pow(brink,3.)*ao*PANE*uMoon*.5*max(0.,dot(-v,normalize(uMoonAt-vP)));}
#ifdef DRESSED
 else if(kind==3){ // 헤드셋 유리: 창과 항구의 불빛, 내 등불이 통째로 비친다
#ifdef EYES
  // 앞 유리는 아주 조금만 배가 부른 거울이다. 가장자리로 갈수록 둥글게 휘어 창과 항구의 불빛을 끌어모은다
  {vec3 q=normalize(vec3(vRest.x*1.35+p5(vRest.x*11.)*.10,(vRest.y-1.645)*2.7+p5((vRest.y-1.645)*20.)*.10,-1.));n=normalize(R*normalize(mix(normalize(o),q,smoothstep(.72,.96,-normalize(o).z))));nv=clamp(dot(n,v),0.,1.);r=reflect(-v,n);}
#endif
  float f=.045+.95*pow(1.-nv,4.6);c=around(r,0.)*f*1.6+PANE*uMoon*f*smoothstep(.955,.975,dot(r,normalize(uMoonAt-vP)))*2.4+uFill*f*(.4+.6*max(0.,r.y));
  vec3 d;float a=lampOn(vP,d),near=max(0.,dot(r,normalize(uLampAt-vP)));
#ifdef EYES
  float town=1.-.75*min(uEyes,1.)*smoothstep(1.,.45,length(vec2(vRest.x/.078,(vRest.y-1.640)/.042))); // 눈이 켜지면 그 둘레에서는 도시의 비침을 덜어 낸다
  float mine;vec4 me=seen(vP,r,town,mine);float g=mix(.52,.85,f);c=c*(1.-.75*me.a)+me.rgb*g+vec3(1.,.96,.88)*uLamp*(pow(near,42000.)*6.+pow(near,6000.)*.16+pow(near,500.)*.035);
#else
  c+=vec3(1.,.96,.88)*uLamp*(pow(near,1400.)*9.+pow(near,70.)*.10);
#endif
c+=BOLT*uFlash*f*max(0.,r.y+.3)*1.4;
#ifdef EYES
  if(vRest.z<-.11&&(uEyes>.001||a>.01)){vec3 e=-vec3(dot(v,vA),dot(v,vB),dot(v,vC));e=normalize(e);if(e.z>.05){vec3 l=normalize(vec3(dot(uLampAt-vP,vA),dot(uLampAt-vP,vB),dot(uLampAt-vP,vC)));c+=(1.-f)*(1.-.92*mine)*inside(vRest,e,l,vec3(1.,.95,.86)*a*.022,qx,qy);}}
#endif
 }else{if(kind==4)ao*=mix(.12,1.,smoothstep(1.612,1.655,vRest.y)); // 유리와 볼 사이의 틈은 어둡다. 밝으면 눈처럼 보인다
  vec3 b=kind==6?vec3(.46,.45,.425)*tone:kind==8?vec3(.30,.29,.27):vec3(.016,.017,.019);c=b*ao*(uSky*(1.5+.9*n.y)+uFill*(.55+.45*n.y)+lamps(vP,n,.1));float fr=(kind==8?.5:.04)+.6*p5(1.-nv);c+=ao*fr*(around(r,.5)+shine(vP,r,38.)*1.8+uFill*.7*max(0.,r.y));}
#endif
 c=finish(c*(1.-uGloom),vP);
#ifdef FAINT
 gl_FragColor=vec4(c,show);
#else
 gl_FragColor=vec4(c,1.);
#endif
${out}}`})
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; if (ghost) mesh.renderOrder = -7
  if (near) { // 또렷한 소매를 먼저 그리고, 옅어지는 부분은 먼지와 비, 빛줄기까지 다 그린 뒤에 얹는다. 먼저 얹으면 소매 뒤의 것이 옅은 쪽에서만 지워지거나 덧칠된다
    // 통째로 옅어질 때는 맨 앞의 한 겹을 깊이로 먼저 새긴다(veil). 안감과 뒷면까지 겹쳐 비치면 세모꼴로 찢어져 보인다. 어깨 쪽 끝의 옅은 면은 새기지 않는다. 거의 투명한 것이 뒤를 가리면 소매 속 천의 테두리가 톱니처럼 드러난다
    const pass = (more, how) => new THREE.ShaderMaterial({uniforms: mat.uniforms, side: mat.side, defines: {...mat.defines, FAINT: 1, ...more}, transparent: true, vertexShader: mat.vertexShader, fragmentShader: mat.fragmentShader, ...how}), veil = pass({VEIL: 1}, {colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2})
    const pale = new THREE.Mesh(geo, [veil, pass({INNER: 1}, {depthWrite: false, side: THREE.BackSide}), pass({}, {depthWrite: false, side: THREE.FrontSide})]) // 속을 먼저, 겉을 나중에. 섞어 그리면 속이 겉을 덮는다
    for (const i of [0, 1, 2]) geo.addGroup(0, Infinity, i); pale.frustumCulled = false; const thin = on => on > .01 && on <= .985
    pale.onBeforeRender = (r, sc, c, g, m, part) => { const on = mat.uniforms.uShow.value; part.count = thin(on.x) || thin(on.y) ? Infinity : part.materialIndex ? data.edge : 3 } // 소매가 또렷하면 어깨 쪽 옅은 테두리만 그린다. 깊이 겹은 셰이더만 데워 둔다
    pale.renderOrder = 11.5; mesh.renderOrder = 8.5; mesh.add(pale)
  }
  const q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), bind = new THREE.Matrix4()
  // poses: 25×7 배열 하나이거나 뼈마다 7개짜리 배열의 목록. to: 방 → 항구
  function set(poses, to) {
    for (let i = 0; i < count; i++) {
      const a = Array.isArray(poses) ? poses[i] : poses, o = Array.isArray(poses) ? 0 : i*7
      p.set(a[o], a[o+1], a[o+2]); q.set(a[o+3], a[o+4], a[o+5], a[o+6]); s.setScalar(own.uSize.value)
      bones[i].compose(p, q, s).multiply(bind.fromArray(data.bind, i*16)).premultiply(to)
    }
  }
  return {mesh, set, uniforms: mat.uniforms}
}
// 온몸에서 두 팔의 소매만 떼어 낸다.
export function sleeves(d, only = [3, 4, 5, 6, 11, 12, 15, 16, 17, 18, 23, 24, 25, 26]) {
  const of = v => { let k = 0; for (let j = 1; j < 4; j++) if (d.weight[v*4+j] > d.weight[v*4+k]) k = j; return d.joints[v*4+k] }, index = []
  for (let i = 0; i < d.index.length; i += 3) if ([0, 1, 2].every(k => only.includes(of(d.index[i+k])))) index.push(d.index[i], d.index[i+1], d.index[i+2])
  // 어깨 쪽에서 잘라 낸 가장자리까지의 거리(mm). 그 둘레에서 옅어져 찢어진 천처럼 보이지 않는다
  const P = d.position, spot = i => [0, 1, 2].map(a => Math.round(P[i*3+a]*2e4)).join(), sides = new Map(), up = i => (Math.abs(P[i*3])-.493)*-.471+(P[i*3+1]-.994)*.784+(P[i*3+2]+.1135)*.405
  for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) { const a = index[i+k], b = index[i+(k+1)%3], name = [spot(a), spot(b)].sort().join('|'); sides.set(name, sides.has(name) ? null : a) }
  const rim = [...sides.values()].filter(a => a !== null && up(a) > .2), kind = d.kind.slice()
  for (const i of new Set(index)) kind[i*4+2] = Math.min(255, 1000*Math.min(...rim.map(r => Math.hypot(P[i*3]-P[r*3], P[i*3+1]-P[r*3+1], P[i*3+2]-P[r*3+2]))))
  // 쓰는 꼭짓점만 추리고, 소매 속을 막는 천을 팔꿈치 위와 손목에 한 장씩 덧댄다. 벽에서 조금 들여야 팔을 굽혀도 겉을 뚫지 않는다. 팔 위에서 곧장 내려다보면 소맷부리 구멍으로 제 손이 비친다
  const used = [...new Set(index)], slot = new Map(used.map((v, i) => [v, i])), tri = [], many = P.length/3, step = d.normal.length/many, add = [], cloth = used.filter(i => !d.kind[i*4] && !d.kind[i*4+1])
  for (const side of [-1, 1]) for (const [O, U, high] of [[[.493, .994, -.1135], [-.471, .784, .405], .08], [[.368, 1.202, -.006], [-.643, .766, .021], .07]]) {
    const arm = cloth.filter(i => P[i*3]*side > 0), ring = [], flat = arm.reduce((a, i) => { const v = d.normal[i*step]*side*U[0]+d.normal[i*step+1]*U[1]+d.normal[i*step+2]*U[2]; return v > a[0] ? [v, i] : a }, [-1e9, arm[0]])[1]
    const A = new THREE.Vector3(...U), B = new THREE.Vector3(0, 0, 1).cross(A).normalize(), C = A.clone().cross(B), p = new THREE.Vector3()
    for (const i of arm) { p.set(Math.abs(P[i*3])-O[0], P[i*3+1]-O[1], P[i*3+2]-O[2]); const far = Math.abs(p.dot(A)-high), n = Math.floor((Math.atan2(p.dot(C), p.dot(B))/Math.PI+1)*9.999); if (far < .03 && Math.hypot(p.dot(B), p.dot(C)) < .14 && (!ring[n] || far < ring[n][0])) ring[n] = [far, i] }
    const loop = ring.filter(Boolean).map(r => r[1]), at = used.length+add.length, mid = [0, 1, 2].map(a => loop.reduce((s, i) => s+P[i*3+a], 0)/loop.length)
    add.push({p: mid, like: loop[0], flat}, ...loop.map(i => ({p: mid.map((m, a) => P[i*3+a]+(m-P[i*3+a])*.08), like: i, flat}))); loop.forEach((_, k) => tri.push(at, at+1+k, at+1+(k+1)%loop.length))
  }
  // 막는 천, 늘 옅은 어깨 쪽 테두리, 나머지의 차례로 둔다. 옅어질 때 겉이 막는 천 위에 얹히고, 또렷할 때는 앞의 둘(edge)만 옅은 겹으로 그린다
  const seam = i => [0, 1, 2].some(k => kind[index[i+k]*4+2] < 76), put = want => { for (let i = 0; i < index.length; i += 3) if (seam(i) === want) for (const k of [0, 1, 2]) tri.push(slot.get(index[i+k])) }
  put(true); const edge = tri.length; put(false)
  const pick = (a, n, own) => { const o = new a.constructor((used.length+add.length)*n); used.forEach((v, i) => { for (let k = 0; k < n; k++) o[i*n+k] = a[v*n+k] }); add.forEach((v, i) => { for (let k = 0; k < n; k++) o[(used.length+i)*n+k] = own(v, k) }); return o }
  return {...d, edge, index: new Uint32Array(tri), position: pick(P, 3, (v, k) => v.p[k]), normal: pick(d.normal, step, (v, k) => d.normal[v.flat*step+k]), uv: pick(d.uv, 2, (v, k) => d.uv[v.flat*2+k]), joints: pick(d.joints, 4, (v, k) => d.joints[v.like*4+k]), weight: pick(d.weight, 4, (v, k) => d.weight[v.like*4+k]), kind: pick(kind, 4, (v, k) => [0, 2, 255, 0][k])}
}
export const oneHand = (pack, side) => Object.fromEntries(['position', 'normal', 'uv', 'joints', 'weight', 'ridge', 'index', 'bind'].map(k => [k, pack[side+'.'+k]]))
