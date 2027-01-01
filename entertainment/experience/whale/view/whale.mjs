// 혹등고래 두 마리. 같은 모형으로 4.2m 새끼와 14m 어미를 세운다. 머리는 -x, 등은 +y, 사람을 보는 옆구리는 +z다. 단위는 미터.
// 고래는 불이 꺼진 동안에만 있다. 몸에 닿는 빛은 지나가는 소리, 물의 야광, 벽 너머의 달빛, 제 심장뿐이다.
import * as T from '../three.module.js'
import {curl,FRONT,PIVOT,REAR,SIZE} from '../logic/body.mjs'
import {water,waterGLSL} from './water.mjs'
import {echoGLSL,echoU} from './echo.mjs'
import {roomU} from './room.mjs'

const f1=v=>v.toFixed(4)
const spine=`
attribute vec4 at4,nor;
uniform vec2 uHead,uTail;uniform vec3 uCen;uniform float uMir,uSwim,uFlex,uFold;
float sc(float a){return abs(a)<.02?1.-a*a/6.:sin(a)/a;}
void curl(inout float x,inout float h,inout float mx,inout float mh,float front,float rear){ // 등뼈를 앞뒤로 따로 굽힌다
  float s=${f1(PIVOT)}-x,dir=1.,L=${f1(FRONT)},th=front;if(s<0.){s=-s;dir=-1.;L=${f1(REAR)};th=rear;}
  float a=min(s,L),q=th*a/L,rest=max(s-L,0.),c=cos(q),n=sin(q);
  float f=a*sc(q)+rest*cos(th),y=a*(q*.5)*sc(q*.5)*sc(q*.5)+rest*sin(th);
  x=${f1(PIVOT)}-dir*(f-h*n);h=y+h*c;
  float mf=-mx*dir,g=mf*c-mh*n;mh=mf*n+mh*c;mx=-g*dir;
}
vec3 young(vec3 p,float side){ // 코는 짧고 배는 통통하고 눈은 크다
  #ifdef GROWN
  return p;
  #else
  vec3 cen=vec3(uCen.xy,uCen.z*side),d=p-cen;float q=length(d)/.22;p=cen+d*(1.+.81/(1.+q*q*q));      // 눈을 1.7배로 키우고 밀려난 살은 넓게 편다. 좁은 띠에 몰면 살결이 눌려 눈 둘레에 둥근 테가 보인다
  float k=smoothstep(1.4,4.6,p.x)*(1.-smoothstep(6.,10.5,p.x));p.y*=1.+.05*k;p.z*=1.+.08*k;
  p.x=p.x<3.?3.-(3.-p.x)*.86:p.x<4.?p.x:4.+(p.x-4.)*.8;return p;
  #endif
}
vec3 bend(vec3 p,inout vec3 m){
  float f=smoothstep(4.2,13.6,p.x),a=uSwim-p.x*.42,amp=f*f*1.05,slope=amp*-.42*cos(a);
  p.y+=amp*sin(a);float c=1./sqrt(1.+slope*slope),s=slope*c;m.xy=mat2(c,s,-s,c)*m.xy;
  curl(p.x,p.y,m.x,m.y,uHead.x,uTail.x);curl(p.x,p.z,m.x,m.z,uHead.y,uTail.y);return p;
}
vec4 stand(vec3 p,out vec3 at){ // 물속에 잠긴 몸은 물결에 꺾여 일렁이고, 비침을 그릴 때는 그 자리의 물낯 아래로 뒤집힌다
  vec4 w=modelMatrix*vec4(p,1.);at=w.xyz;float dep=uLevel-w.y;
  if(uMir>.5)w.y=2.*(uLevel+wave(w.xz).x*exp(min(dep,0.)*4.))-w.y;else if(dep>0.&&cameraPosition.y>uLevel){vec3 s=mix(w.xyz,cameraPosition,dep/max(cameraPosition.y-w.y,.01));vec2 k=BENDS(s.xz).yz;w.xz-=k*min(dep,.5)*.32;}
  return projectionMatrix*viewMatrix*w;
}`
const vert=`${waterGLSL}${echoGLSL}${spine}
#ifdef SKIN
attribute vec4 tan4;attribute vec2 uv2;varying vec3 vT;varying vec2 vUv;
#endif
#ifdef EYE
uniform float uBlink;uniform vec3 uAxN;attribute vec4 q4,r4;attribute vec2 ab;varying vec2 vAb;varying float vOwn;
#endif
#if defined(LIMB)||defined(EYE)
attribute vec4 k4;
#endif
#ifdef LIMB
varying vec3 vK;
#endif
varying float vRim,vSide;varying vec3 vN,vP,vO,vL,vBc,vBd;
void main(){
  vec3 p=at4.xyz*${f1(.0005*32767)},m=nor.xyz;vSide=sign(at4.w);vRim=1.;
  #ifdef EYE
  vec3 k=k4.xyz*KK;vRim=max(k.z,0.);p=mix(p,q4.xyz*${f1(.0005*32767)},uBlink);
  // 눈꺼풀은 눈알 겉을 타고 내려온다
  {vec3 c=uCen;c.z*=vSide;vec3 a=uAxN;a.z*=vSide;vec3 d=p-c;float l=length(d);float th=acos(clamp(dot(d/l,a),-1.,1.));
   float keep=.108*(1.+.055*exp(-pow(th/.52,4.)))+mix(.0015,.0085,clamp(k.y,0.,1.));p=c+d/l*max(l,keep);}
  m=normalize(mix(m,r4.xyz,uBlink));vAb=ab*ABK;vOwn=r4.w;
  #endif
  #ifdef LIMB
  vec3 k=k4.xyz*KK;vK=k;vO=p;   // 살결은 젓기 전의 자리에 붙어 있다
  if(k.z<.5){ // 가슴지느러미는 천천히 노를 젓고, 사람 곁에서는 몸에 붙인다
    float w=k.x*k.x;p.y+=w*(.95*sin(uFlex)-.35);p.x+=w*.35*cos(uFlex);
    float a=-uFold*smoothstep(0.,.25,k.x),c=cos(a),s=sin(a);vec2 o=vec2(4.9,.9),q=vec2(p.x,p.z*vSide)-o;q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);p.x=q.x+o.x;p.z=(q.y+o.y)*vSide;
    m.z-=vSide*k.x*1.1*sin(uFlex)*m.y*.4;
  }
  #endif
  #ifndef LIMB
  vO=p;
  #endif
  p=bend(young(p,vSide),m);
  #ifdef SKIN
  vT=mat3(modelMatrix)*tan4.xyz;vUv=uv2;
  #endif
  vN=mat3(modelMatrix)*m;gl_Position=stand(p,vP);vec3 cam=cameraPosition;if(uMir>.5)cam.y=2.*uLevel-cam.y;vL=transpose(mat3(modelMatrix))*(cam-vP);beams(vP,1.,vBc,vBd);
}`
const night=`${waterGLSL}${echoGLSL}
uniform float uMir,uSeen,uPulse,uDeep;uniform vec4 uTouch,uGate;
vec3 camAt;
float above(vec3 p){float h=p.y-uLevel;return abs(h)<.24?h-wave(p.xz).x:h;}   // 물낯에서 잰 높이. 물결은 그 가까이에서만 셈한다
vec3 nightLit(vec3 base,vec3 n,vec3 v,vec3 p,float ao,float rough,float dry,vec3 bc,vec3 bd){
  vec3 d,s,film=normalize(mix(normalize(vN),n,FILM));beamed(bc,bd,n,film,v,mix(.25,.80,1.-rough)*mix(.35,1.,dry),d,s);d*=1.-.85*uDeep;s*=1.-uDeep;
  float nv=max(dot(film,v),0.),f=.03+.97*pow(1.-nv,4.);      // 비치는 것은 모두 살결을 고르게 덮은 물막에서 난다. 깊은 주름이 제각기 비추면 은박지처럼 부스러진다
  vec3 c=(base*(vec3(.010,.016,.028)*ao+city(p,n)*.9)+uCityC*f*max(dot(n,normalize(uCityAt-p))+.25,0.)*.05*dry)*uSeen;
  c+=base*d*mix(.6,1.,ao)*1.25+s*mix(.25,1.,ao)*mix(.35,.9,dry);
  #ifdef GROWN
  if(uNight>0.)c+=nightSky(reflect(-v,film))*f*2.2*dry*mix(.4,1.,ao)*uSeen;   // 젖은 등에 밤하늘이 비친다
  #endif
  return c+PLANKTON*uGlow*(base*(1.15-.75*n.y)*ao*2.3+f*.10)*mix(1.,exp(-max(p.y-uLevel,0.)*2.2),dry);
}
float lump(vec3 o,vec3 d,vec3 c,float s){vec3 w=c-o;w-=d*max(dot(w,d),0.);return exp(-dot(w,w)/(s*s));}   // 살 속에 있는 덩어리를 눈에서 뻗은 줄이 얼마나 지나는가
vec3 flesh(vec3 o,vec3 to,vec3 base,float nv,float ao){ // 심장이 뛰면 살 너머로 비친다. 겉에 그린 그림이 아니라 몸속 제자리에 있어, 고개를 움직이면 살보다 깊이 있는 것이 보인다
  if(uPulse<.004)return vec3(0);
  vec3 d=-normalize(to),h=vec3(5.35,.16,.42*sign(o.z)),w=h-o;w-=d*max(dot(w,d),0.);float k=1.45*(1.-.12*uPulse);     // 쿵 하는 순간 오므라든다
  float in_=lump(o,d,h+vec3(.05,-.10,0.)*k,.50*k)+.72*lump(o,d,h+vec3(-.19,-.46,0.)*k,.33*k)+.62*lump(o,d,h+vec3(.36,.36,0.)*k,.30*k)+.52*lump(o,d,h+vec3(-.24,.38,0.)*k,.27*k)+.34*lump(o,d,h+vec3(.10,.78,0.)*k,.20*k)+.26*lump(o,d,h+vec3(.44,.88,0.)*k,.19*k);
  float r2=dot(w,w),haze=fb(o.xy*1.3+o.z)*.5+.75,I=in_*.62*haze+exp(-r2*.42)*.30*haze+exp(-r2*.10)*.085;
  vec3 c=mix(vec3(.60,.030,.045),vec3(1.,.15,.085),smoothstep(.03,.42,I));c=mix(c,vec3(1.,.43,.25),smoothstep(.42,1.10,I))*I*1.25;   // 가운데는 살굿빛으로 타고, 멀어지며 검붉게 잠긴다
  return c*uPulse*mix(.65,1.,ao)*(.50+.50*nv)*(.74+min(base.g,.5)*.8);
}`
const frag=`precision highp float;
varying float vRim,vSide;varying vec3 vN,vP,vO,vL,vBc,vBd;
${night}
uniform sampler2D tSkin,tX,tY,tShade;
#ifdef SKIN
varying vec3 vT;varying vec2 vUv;
#endif
#ifdef EYE
uniform sampler2D tEx,tEy,tTone;varying vec2 vAb;varying float vOwn;
#endif
#ifdef LIMB
varying vec3 vK;
#endif
float un(float a){a=(a-.502)*2.;return sign(a)*a*a*1.2;}
void main(){
  camAt=cameraPosition;if(uMir>.5)camAt.y=2.*uLevel-camAt.y;
  float h=above(vP),dry=smoothstep(-.003,.003,h);if(uMir>.5&&h<0.)discard;
  vec3 v=normalize(camAt-vP),nn=normalize(vN),base;float ao=1.,rough=.42;
  #ifdef SKIN
  float far=distance(vP,camAt);vec2 s=vec2(un(texture2D(tX,vUv).r),un(texture2D(tY,vUv).r));base=light(texture2D(tSkin,vUv).rgb);ao=texture2D(tShade,vUv).r;
  #ifdef EYE
    vec2 e=vec2(vAb.x/.84+.5,.5-vAb.y/.70);vec3 tone=texture2D(tTone,e).rgb;
    s=mix(s,vec2(un(texture2D(tEx,e).r),un(texture2D(tEy,e).r)),vOwn);
    vec3 own=vec3(.056,.066,.076)*(tone.r*1.9)+vec3(.12,.13,.13)*tone.b;
    base=mix(base,mix(own*.86,base,.25),vOwn*.92*smoothstep(.92,.26,length(vec2(vAb.x/.42,vAb.y/.35))));ao=mix(ao,mix(1.,tone.g,.55),vOwn);   // 눈가의 색은 둘레로 천천히 번진다
    float rim=1.-smoothstep(.0,.055,vRim);base=mix(base,vec3(.055,.040,.040),rim*.85);rough=mix(rough,.34,rim);ao*=mix(1.,.55,rim);   // 눈꺼풀 안쪽의 젖은 테
  #endif
  vec3 tt=normalize(vT-nn*dot(vT,nn)),b=cross(tt,nn)*vSide;
  nn=normalize(nn-(tt*s.x+b*s.y)*(FINE-smoothstep(3.,14.,far)*.6)*1.15);rough=clamp(rough+dot(base,vec3(.6)),.1,.9);
  #endif
  #ifdef LIMB
    float m=fb(vO.xz*3.1+vO.y),pale=smoothstep(.50,.66,m*.55+vK.y*.48+vK.x*.06);
    #ifdef GROWN
    if(vK.z<.5)pale=max(pale,smoothstep(.16,.40,vK.x+m*.22-.05)*.86);   // 어미의 긴 가슴지느러미는 날개처럼 하얗다
    #endif
    base=mix(vec3(.034,.041,.05),vec3(.30,.33,.33)*(.5+.7*m),vK.z>.5?pale*vK.y:pale);
    // 지느러미도 등의 살결을 빌려 입는다. 끝에서 거울처럼 되돌아 이음매가 없다
    vec2 q=vec2(.40,.045)+vec2(.30,.265)*abs(fract(vO.xz*vec2(.22,.42)+.2)*2.-1.),sl=vec2(un(texture2D(tX,q).r),un(texture2D(tY,q).r));base*=mix(1.,light(texture2D(tSkin,q).rgb).g*18.,.75)*mix(.7,1.,texture2D(tShade,q).r);
    vec3 dx=dFdx(vP),dy=dFdy(vP);vec2 ux=dFdx(vO.xz),uy=dFdy(vO.xz);vec3 t1=dx*uy.y-dy*ux.y,t2=dy*ux.x-dx*uy.x;nn=normalize(nn-(t1*sl.x+t2*sl.y)*sign(ux.x*uy.y-ux.y*uy.x)*inversesqrt(max(max(dot(t1,t1),dot(t2,t2)),1e-20))*FINE);rough=.72;
  #endif
  #ifdef EYE
  #ifdef GROWN
  rough=mix(rough,max(rough,.80),vOwn);
  #endif
  rough=mix(rough,max(rough,.86*smoothstep(.055,.10,length(vAb))),vOwn);   // 눈가의 주름이 은박지처럼 번들거리지 않게. 눈 조각의 가장자리에서는 몸과 같아져야 둥근 선이 남지 않는다
  #endif
  #ifdef GROWN
  base*=mix(1.38,1.,uDeep);      // 거실로 들어온 어미는 결이 읽힐 만큼 밝히고, 발밑을 지날 때는 어둠에 묻는다
  #else
  base=mix(vec3(dot(base,vec3(.34))),base,.75)*1.55+vec3(.020,.024,.028);   // 어린 살갗은 옅은 잿빛이고 흉터가 적다
  #endif
  vec3 c=nightLit(base,nn,v,vP,ao,clamp(rough-.10,0.,1.),dry,vBc,vBd);
  if(uGlow>.002&&h<.20&&h>-.02){float lick=vn(vP.xz*.014/LAP+uTime*.30)*.7+vn(vP.xz*.034/LAP-uTime*.4)*.3;
    c+=PLANKTON*uGlow*exp(-pow(max(h,0.)/(LAP*(.9+4.2*lick*lick)),1.6))*dry*(.10+.95*smoothstep(.18,.80,lick))*.62;}   // 물이 닿는 자리는 핥듯이 두꺼워졌다 가늘어진다
  #ifdef GROWN
  if(uDeep>0.){ // 어두운 등은 어둠보다 검고, 물을 가르는 둘레와 앞에서 뒤로 쓸려 가는 실 같은 빛, 하얀 지느러미로 크기를 안다
    float nv=max(dot(normalize(vN),v),0.),a=atan(vO.z,vO.y+.3),f1=vn(vec2(vO.x*.30-uTime*1.1,a*17.)),f2=vn(vec2(vO.x*.62-uTime*2.0,a*39.)),flow=smoothstep(.52,.95,f1*.62+f2*.46),nose=exp(-max(vO.x,0.)*.42);
    #ifdef LIMB
    float own=4.2;
    #else
    float own=1.5;flow*=smoothstep(.40,.66,fb(vO.xz*vec2(.35,1.1)+uTime*.1));
    #endif
    c*=1.-.82*uDeep;c+=PLANKTON*uDeep*(pow(1.-nv,2.7)*(.62+1.0*flow)+flow*(.10+.34*nose)+base*own*ao)+vec3(.20,.46,.72)*uDeep*(pow(1.-nv,6.)*(.30+.6*flow)+base*base*own*.55);
  }
  #endif
  if(uTouch.w>.004){vec3 q=vP-uTouch.xyz;float r=dot(q,q),s=silk(vec2(q.x+q.z*.6,q.y-uTime*.05)*2.6+3.);c+=(base*vec3(.40,.85,1.30)*.55*exp(-r*30.)+PLANKTON*(.10+1.15*s*s)*exp(-r*13.))*uTouch.w;}   // 손이 닿은 자리에서 푸른 결이 살갗을 따라 번진다
  vec3 tr=through(depthIn(camAt,vP));c=c*tr+flesh(vO,vL,base,max(dot(nn,v),0.),ao)*pow(tr,vec3(.22,.35,.35))+murk(tr);   // 심장의 빛은 물속에서도 붉게 남는다
  if(uNight>0.&&h<0.){ // 벽 너머의 물속에 있는 몸은 마루 끝에 가려진다. 배가 자로 자른 듯 끊기지 않게, 그 언저리는 밤바다로 잠기듯 스러진다
    float a=dot(uGate.xy,camAt.xz)+uGate.z,b=dot(uGate.xy,vP.xz)+uGate.z;
    if(a>0.&&b<0.)c=mix(c,nightSky(-v)+PLANKTON*uGlow*.17,(1.-smoothstep(0.,.42,mix(camAt.y,vP.y,a/(a-b))))*smoothstep(0.,.45,-b)*(1.-uDeep));
  }
  gl_FragColor=vec4(show(c)+grain(gl_FragCoord.xy),1.);
}`
// 눈알. 각막 아래 홍채가 한 겹 깊이 들어앉고, 소리가 지나가면 눈 안쪽이 푸르게 되비친다.
const ballVert=`${waterGLSL}${spine}
uniform vec3 uAxN,uAxT,uAxB;varying vec3 vN,vP,vQ,vV;
void main(){
  vec3 a=at4.xyz*${f1(.0005*32767)},m=nor.xyz,p=uCen+uAxT*a.x+uAxB*a.y+uAxN*a.z,w=uAxT*m.x+uAxB*m.y+uAxN*m.z;float side=sign(at4.w);
  p.z*=side;w.z*=side;p=bend(young(p,side),w);vQ=a;vN=mat3(modelMatrix)*w;gl_Position=stand(p,vP);
  vec3 to=transpose(mat3(modelMatrix))*(cameraPosition-vP);to/=dot(modelMatrix[0].xyz,modelMatrix[0].xyz);to.z*=side;vV=vec3(dot(to,uAxT),dot(to,uAxB),dot(to,uAxN));
}`
const ballFrag=`precision highp float;
varying vec3 vN,vP,vQ,vV;uniform vec2 uGaze;uniform float uPupil,uBlink;
${night}
void main(){
  camAt=cameraPosition;if(uMir>.5)camAt.y=2.*uLevel-camAt.y;if(uMir>.5&&above(vP)<0.)discard;
  vec3 v=normalize(camAt-vP),nn=normalize(vN),q=normalize(vQ),lv=normalize(vV);
  float cx=cos(uGaze.x),sx=sin(uGaze.x),cy=cos(uGaze.y),sy=sin(uGaze.y);
  vec3 g=vec3(sx*cy,sy,cx*cy),gr=normalize(cross(vec3(0,1,0),g)),gu=cross(g,gr);          // 바라보는 쪽
  vec3 k=normalize(q+refract(-lv,q,1./1.33)*.20*smoothstep(.70,.80,dot(q,g)));            // 각막 두께만큼 어긋나 보인다
  vec2 e=vec2(dot(k,gr),dot(k,gu));float r=length(e),a=atan(e.y,e.x),iris=.735;
  float fib=vn(vec2(a*13.,r*5.))*.5+vn(vec2(a*31.,r*9.+4.))*.34+vn(vec2(a*70.,r*14.))*.16,ringn=vn(vec2(a*3.,1.))*.03;
  vec2 pe=vec2(e.x,e.y+.018*(1.-min(1.,e.x*e.x*7.)));                                       // 가로로 긴, 위가 눌린 눈동자
  float pr=length(pe/vec2(.33,.165)*mix(1.2,.85,uPupil)),pupil=1.-smoothstep(.86,1.04,pr+ringn*2.),t=clamp((r-.18)/(iris-.18),0.,1.);
  vec3 ic=mix(vec3(.085,.046,.022),vec3(.013,.009,.008),t)*(.17+.85*fib);ic+=vec3(.085,.042,.018)*pow(fib,3.)*(1.-t)*.7;ic*=1.-.75*smoothstep(.80,1.,t);
  ic*=1.-.35*smoothstep(.62,.8,vn(vec2(a*9.+2.,r*17.)));ic=mix(ic,vec3(.0012,.0016,.002),pupil);
  float veins=pow(1.-abs(vn(vec2(a*7.+vn(e*9.)*2.,r*6.))*2.-1.),9.);
  vec3 wh=mix(vec3(.115,.090,.072),vec3(.036,.025,.022),smoothstep(.74,1.,r)+vn(e*8.)*.35);wh=mix(wh,vec3(.24,.055,.040),veins*.5);
  float lim=smoothstep(iris-.03,iris+.05,r+ringn);vec3 base=mix(ic,wh*mix(.35,1.,smoothstep(iris,iris+.13,r)),lim);
  float edge=vQ.y/.108,lidS=smoothstep(.62,.16,edge+uBlink*.6)*smoothstep(-.52,-.26,edge),wake=1.-max(uBlink,0.);        // 눈꺼풀이 드리운 그늘
  vec3 R=reflect(-v,nn);float f=.021+.979*pow(1.-max(dot(nn,v),0.),5.);
  vec3 d,s,d1,s1;echo(vP,nn,v,.92,d,s);echo(vP,v,v,.5,d1,s1);
  vec3 c=base*(vec3(.02,.03,.05)+city(vP,nn)*1.4+d*2.2+PLANKTON*uGlow*1.5)*lidS+s*.9*(1.-uBlink);
  float back=pow(max(dot(v,nn),0.),3.),core=exp(-pr*pr*2.6);      // 밤눈은 보는 쪽에서 온 빛만 되비친다. 눈동자 깊은 데서 번져 나와 가장자리로 스러진다
  c+=(vec3(.07,.50,.62)*(.06+core)+vec3(.42,.52,.50)*core*core)*min(s1*2.2,vec3(1.2))*pupil*(.25+.75*back)*.95*wake+vec3(.05,.13,.15)*d1*(1.-lim)*(1.-pupil)*(.3+fib)*.8*wake;
  float ux=dot(R,normalize(cross(vec3(0,1,0),v))),uy=R.y,lamp=max(max(uCityC.b*2.2,uGlow*.8),uPulse*.4);
  c+=vec3(.30,.44,.72)*smoothstep(.09,.23,ux)*smoothstep(.52,.37,ux)*smoothstep(.05,.21,uy+ux*.10)*smoothstep(.56,.38,uy+ux*.10)*(1.-.60*smoothstep(.034,.010,abs(ux-.30-uy*.05)))*.46*min(lamp,1.)*wake;   // 빛은 젖은 눈 위에서 번진다
  c+=vec3(.10,.42,.95)*uGlow*smoothstep(-.18,-.62,uy)*(f*2.+.16)*(.6+.8*fb(R.xz*5.+uTime*.3))*wake;
  c+=vec3(1.,.42,.20)*uPulse*(.10*lidS*(1.-lim)*(.4+fib)+f*.35)*wake;                      // 제 심장의 빛도 눈에 어린다
  vec3 tr=through(depthIn(camAt,vP));
  gl_FragColor=vec4(show(c*tr+murk(tr))+grain(gl_FragCoord.xy),1.);
}`
const types={float32:Float32Array,int16:Int16Array,int8:Int8Array,uint16:Uint16Array}
function unpack(buf){
  const len=new DataView(buf).getUint32(4,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,len))),at=8+len
  const read=([o,n,w,kind,scale])=>({a:new types[kind](buf,at+o,n*w),n,w,scale}),walk=o=>{for(const k in o)Array.isArray(o[k])?o[k]=read(o[k]):walk(o[k]);return o}
  walk(head.parts);return head
}
/** 반쪽을 뒤집어 붙인다. at4.w가 어느 쪽인지 기억한다. 값은 구운 그대로 정수로 올려 보낸다. */
function both(src,to,flip,fill){
  const {a,n,w}=src,o=new a.constructor(n*to*2),full=a instanceof Int16Array?32767:127
  for(let s=0;s<2;s++)for(let i=0;i<n;i++)for(let c=0;c<to;c++)o[(s*n+i)*to+c]=c<w&&!(fill&&c===3)?a[i*w+c]*(s&&flip&&c===2?-1:1):fill&&c===3?(s?-full:full):0
  return new T.BufferAttribute(o,to,true)
}
const pair=(src,n)=>{const m=src.a.length,o=new Uint32Array(m*2);o.set(src.a);for(let i=0;i<m;i+=3){o[m+i]=src.a[i]+n;o[m+i+1]=src.a[i+2]+n;o[m+i+2]=src.a[i+1]+n}return new T.BufferAttribute(o,1)}
/** 촘촘함마다 점은 함께 쓰고 세모만 바꾼다. */
function levels(attrs,sets){return Object.fromEntries(Object.entries(sets).map(([k,index])=>{const g=new T.BufferGeometry();for(const n in attrs)g.setAttribute(n,attrs[n]);g.setIndex(index);return [k,g]}))}
async function map(file,color,aniso){
  const r=await fetch(new URL(`../assets/${file}.webp`,import.meta.url));if(!r.ok)throw Error(file)
  const t=new T.Texture(await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}));t.flipY=false;t.format=color?T.RGBAFormat:T.RedFormat
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=aniso;t.colorSpace=T.NoColorSpace;t.needsUpdate=true;return t
}
let kept=null
/** 모형과 그림. 어미와 새끼가 함께 쓴다. */
const whaleParts=(anisotropy=8)=>kept??=load(anisotropy).catch(e=>{kept=null;throw e})
/** 제목이 떠 있는 동안 미리 받는다. 제목의 글씨가 먼저다. 못 받았으면 고래를 부를 때 다시 받는다. */
export const ahead=anisotropy=>Promise.resolve(globalThis.document?.fonts?.ready).then(()=>whaleParts(anisotropy)).catch(()=>{})
async function load(anisotropy){
  const [buf,skin,x,y,shade,ex,ey,tone]=await Promise.all([fetch(new URL('../assets/whale.bin',import.meta.url)).then(r=>{if(!r.ok)throw Error('whale.bin');return r.arrayBuffer()}),
    map('skin',true,anisotropy),map('slope-x',false,anisotropy),map('slope-y',false,anisotropy),map('shade',false,4),map('eye-x',false,anisotropy),map('eye-y',false,anisotropy),map('eye-tone',true,anisotropy)])
  const {parts:P,eye}=unpack(buf),B=P.body,E=P.eye,n=B.uv.n,m=E.uv.n,shared={tan4:both(B.t,4,true),uv2:both(B.uv,2)},lids={tan4:both(E.t,4,true),uv2:both(E.uv,2),ab:both(E.ab,2),k4:both(E.k,4)}
  const bi={full:pair(B.i,n),mid:pair(B.mid,n),low:pair(B.low,n)},ei={full:pair(E.i,m),low:pair(E.low,m)};ei.mid=ei.full
  const geo={};for(const who of ['calf','mom']){const {body:b,eye:e}=P[who]
    geo[who]={body:levels({at4:both(b.p,4,true,true),nor:both(b.n,4,true),...shared},bi),eye:levels({at4:both(e.p,4,true,true),nor:both(e.n,4,true),q4:both(e.q,4,true),r4:both(e.r,4,true),...lids},ei)}}
  for(const k of ['ball','fin','fluke']){const q=P[k],i={full:pair(q.i,q.p.n),low:pair(q.low,q.p.n)};i.mid=q.mid?pair(q.mid,q.p.n):i.full;geo[k]=levels({at4:both(q.p,4,k!=='ball',true),nor:both(q.n,4,k!=='ball'),...(q.k?{k4:both(q.k,4)}:{})},i)}
  const K=s=>f1(s.scale*32767);return {geo,eye,skin,x,y,shade,ex,ey,tone,defs:{eye:{KK:K(E.k),ABK:K(E.ab)},fin:{KK:K(P.fin.k)},fluke:{KK:K(P.fluke.k)}}}
}
const vec=a=>new T.Vector3(...a)
/** 고래 한 마리. grown이면 14m 어미다. fine이면 물속의 몸이 잔물결에도 일렁인다. */
export async function makeWhale({grown=false,anisotropy=8,layer=1,fine=false,mir={value:0}}={}){
  const {geo,eye,skin,x,y,shade,ex,ey,tone,defs}=await whaleParts(anisotropy),mine=geo[grown?'mom':'calf']
  const u={...water,...echoU,uGate:roomU.uGate,uSwim:{value:0},uFlex:{value:0},uFold:{value:.5},uTouch:{value:new T.Vector4(0,-9,0,0)},uBlink:{value:0},uGaze:{value:new T.Vector2()},uPupil:{value:1},uHead:{value:new T.Vector2()},uTail:{value:new T.Vector2()},uMir:mir,uSeen:{value:0},uPulse:{value:0},uDeep:{value:0},
    tSkin:{value:skin},tX:{value:x},tY:{value:y},tShade:{value:shade},tEx:{value:ex},tEy:{value:ey},tTone:{value:tone},uCen:{value:vec(eye.ball)},uAxN:{value:vec(eye.n)},uAxT:{value:vec(eye.t)},uAxB:{value:vec(eye.b)}}
  const root=new T.Group(),meshes=[],own={BENDS:fine?'wave':'swell',...(grown?{GROWN:'',FINE:'1.05',FILM:'.24',LAP:'.02'}:{FINE:'.85',FILM:'.42',LAP:'.006'})};let size=grown?1:SIZE
  const add=(g,defines,vs=vert,fs=frag)=>{const m=new T.Mesh(g.full,new T.ShaderMaterial({uniforms:u,defines:{...own,...defines},vertexShader:vs,fragmentShader:fs,side:T.DoubleSide}));m.frustumCulled=false;m.layers.enable(layer);m.userData.g=g;root.add(m);meshes.push(m)}
  add(mine.eye,{SKIN:'',EYE:'',...defs.eye});add(geo.ball,{},ballVert,ballFrag);add(mine.body,{SKIN:''});add(geo.fin,{LIMB:'',...defs.fin});add(geo.fluke,{LIMB:'',...defs.fluke})
  const cen=vec(eye.ball),axis=[vec(eye.t),vec(eye.b),vec(eye.n)],p=new T.Vector3(),q=new T.Vector3(),c=new T.Vector3(),d=new T.Vector3(),e=new T.Euler(0,0,0,'YXZ'),dirs=axis.map(()=>new T.Vector3());root.scale.setScalar(size)
  const H=u.uHead.value,L=u.uTail.value
  const spot=(x,y,z)=>{const a=curl(x,y,H.x,L.x),b=curl(a.x,z,H.y,L.y);return root.localToWorld(q.set(b.x,a.h,b.h))}   // 몸의 한 점(어른 치수) → 세계
  const turn=(v,side,o)=>{ // 눈의 축도 등뼈를 따라 돈다
    let x=v.x,y=v.y,z=v.z*side;const f=-x;let g=f*Math.cos(H.x)-y*Math.sin(H.x);y=f*Math.sin(H.x)+y*Math.cos(H.x);x=-g;const k=-x;g=k*Math.cos(H.y)-z*Math.sin(H.y);z=k*Math.sin(H.y)+z*Math.cos(H.y);x=-g;return o.set(x,y,z).applyQuaternion(root.quaternion)}
  const api={root,u,side:1,textures:[skin,x,y,shade,ex,ey,tone],
    size(s){size=s;root.scale.setScalar(s)},
    /** 얼마나 촘촘히 그릴지: full, mid, low */
    detail(k){for(const m of meshes)m.geometry=m.userData.g[k]},
    /** o: 가슴 자리(x,y,z), 바라보는 쪽 yaw, 기울기 roll과 pitch, 등뼈 head·tail [위, 사람 쪽] */
    set(o){
      e.set(o.roll||0,o.yaw||0,-(o.pitch||0));root.quaternion.setFromEuler(e);H.set(...(o.head||[0,0]));L.set(...(o.tail||[0,0]))
      p.set(PIVOT,0,0).multiplyScalar(size).applyQuaternion(root.quaternion);root.position.set(o.x-p.x,o.y-p.y,o.z-p.z);root.updateMatrixWorld()
    },
    /** 몸의 한 점. z는 사람을 보는 쪽이 +다. */
    spot:(x,y,z)=>spot(x,y,z*api.side).clone(),
    /** 눈이 세계의 점을 따라 본다. 두 눈은 따로 셈하지 않고 사람을 보는 쪽 눈에 맞춘다. */
    look(target,dt,lead=0){
      c.copy(spot(cen.x,cen.y,cen.z*api.side));d.subVectors(target,c);axis.forEach((a,i)=>turn(a,api.side,dirs[i]));const z=Math.max(.05,d.dot(dirs[2])),gx=Math.atan2(d.dot(dirs[0]),z),gy=Math.atan2(d.dot(dirs[1]),Math.hypot(d.dot(dirs[0]),z)),k=1-Math.exp(-dt*8),g=u.uGaze.value
      g.x+=(Math.max(-.46,Math.min(.46,gx+lead))-g.x)*k;g.y+=(Math.max(-.26,Math.min(.30,gy))-g.y)*k
    },
    /** 손이 살갗에서 얼마나 떨어져 있는가. 등뼈의 토막마다 굵기가 다른 통으로 보고 잰다. 눈 둘레와 지느러미는 넉넉히 본다. out을 주면 그 자리의 살갗이 향한 쪽을 적어 준다. 토막의 이음매에서 꺾이지 않게 이웃을 섞는다. */
    gap(at,out=null){
      let best=9;const k=size*(grown?1:1.08);out?.set(0,0,0);root.worldToLocal(p.copy(at));if(p.x<-3||p.x>17)return 9
      for(const [x,ry,rz,y0] of trunk){const a=curl(grown?x:x<3?3-(3-x)*.86:x<4?x:4+(x-4)*.8,y0,H.x,L.x),b=curl(a.x,0,H.y,L.y),f=rz/ry,x1=p.x-b.x,y1=(p.y-a.h)*f,z1=p.z-b.h,r=Math.hypot(x1,y1,z1),m=(r-rz)*k;if(m<best)best=m;if(out&&m<1){const e=Math.exp(-m*30)/(r||1);out.x+=x1*e;out.y+=y1*f*e;out.z+=z1*e}}
      out?.normalize().applyQuaternion(root.quaternion);return best
    }}
  return api
}
// 몸통의 토막: [코에서 잰 자리, 위아래 반지름, 옆 반지름, 가운데의 높이]
const trunk=[[.7,.62,.78,-.05],[1.4,.95,1.12,-.10],[2.2,1.18,1.30,-.12],[3.0,1.30,1.42,-.10],[3.8,1.40,1.50,-.08],[4.8,1.48,1.58,-.05],[5.8,1.46,1.58,0],[6.8,1.36,1.42,.05],[7.8,1.18,1.22,.08],[8.8,.96,1.0,.10],[9.8,.72,.74,.10],[10.8,.50,.50,.08],[11.8,.34,.36,.05]]
