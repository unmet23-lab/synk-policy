// 소리가 빛이 되는 겹. 소리가 난 자리에서 고리가 번지며 지나간 곳을 잠깐 비추고, 흔들린 물은 야광 바다처럼 빛난다.
import * as T from '../three.module.js'

export const RINGS=6
export const echoU={uRing:{value:Array.from({length:RINGS},()=>new T.Vector4(0,0,0,-1))},uRingC:{value:Array.from({length:RINGS},()=>new T.Vector4(0,0,0,0))},
  uDark:{value:0},uGlow:{value:0},uStir:{value:1},uNight:{value:0},uCityAt:{value:new T.Vector3(3.7,1.15,-3)},uCityC:{value:new T.Color(0,0,0)},uWin:{value:new T.Vector4(99,0,0,0)}}
/** water.mjs의 식 뒤에 붙인다. */
export const echoGLSL=`
#define RINGS ${RINGS}
uniform vec4 uRing[RINGS],uRingC[RINGS],uWin;uniform float uDark,uGlow,uStir,uNight;uniform vec3 uCityAt,uCityC;
const vec3 PLANKTON=vec3(.040,.30,.80);
float flash(vec2 q){ // 소리가 물을 지나는 순간에만 물이 푸르게 번쩍인다
  if(uRingC[0].w<=0.)return 0.;float s=0.,wob=(vn(q*3.1+uLevel*2.3)-.5)*.13;for(int i=0;i<RINGS;i++){vec4 k=uRingC[i];if(k.w<=0.)break;float d=length(vec2(distance(uRing[i].xz,q),uRing[i].y-uLevel)),e=uRing[i].w-d+wob;
    s+=(k.r+k.g+k.b)*.33*smoothstep(0.,.10+.05*d,e)*exp(-max(e,0.)*3.4/(1.+.12*d))/(1.+.05*d*d);}return s/(1.+.45*s);
}
float silk(vec2 q){ // 물결을 따라 흐르는 야광. 은은한 빛 위로 가는 실이 이어졌다 스러진다. 실의 번호(a, b)는 q.y를 따라 커지기만 해서, 어느 실도 제자리로 돌아와 고리로 닫히지 않는다
  q*=1.2;float u=vn(vec2(q.x*.6+uTime*.10,q.y*.7)),v=vn(vec2(q.x*.8-uTime*.08,q.y*.8+7.)),a=q.y*1.5-q.x*.3+u*1.3,b=q.y*1.9+q.x*.45+v*1.5,r=1.-abs(fract(a)*2.-1.),s=1.-abs(fract(b)*2.-1.);
  return u*v*1.2+r*r*r*smoothstep(.30,.85,vn(vec2(q.x*.5-uTime*.12,floor(a)*1.37)))*.95+s*s*s*s*smoothstep(.30,.85,vn(vec2(q.x*.65+uTime*.10,floor(b)*1.71+40.)))*.85;
}
vec3 soft(vec3 d){float m=max(d.r,max(d.g,d.b));return m>1.1?d*(1.1+(m-1.1)/(1.+.95*(m-1.1)))/m:d;}   // 소리가 겹쳐도 하얗게 타지 않는다
void echo(vec3 p,vec3 n,vec3 v,float gloss,out vec3 dif,out vec3 spe){
  dif=vec3(0);spe=vec3(0);if(uRingC[0].w<=0.)return;
  float wob=(vn(p.xz*3.1+p.y*2.3)-.5)*.13,big=(fb(p.xz*.72+vec2(p.y*.95,-p.y*.62)+uTime*.06)-.5)*.95;   // 물낯을 지나온 빛이라 앞자락이 일렁인다
  for(int i=0;i<RINGS;i++){
    vec4 k=uRingC[i];if(k.w<=0.)break;
    vec3 L=uRing[i].xyz-p;float d=length(L),q=uRing[i].w-d+wob+big*min(d*.32,1.);if(q<0.)continue;
    L/=max(d,.01);
    float f=(exp(-q*3.2)*.85+exp(-q/(k.w*(gloss>0.?1.:.62))))*smoothstep(0.,.55,q)*(.30+.70*smoothstep(.3,2.4,d))/(1.+.055*d*d);
    dif+=k.rgb*f*max((dot(n,L)+.28)/1.28,0.);
    if(gloss>0.){vec3 h=normalize(L+v);spe+=k.rgb*f*pow(max(dot(n,h),0.),mix(14.,220.,gloss*gloss))*mix(.10,1.7,gloss*gloss);}
  }
  dif=soft(dif);
}
void beams(vec3 p,float tail,out vec3 col,out vec3 dir){ // 촘촘한 겉면은 점마다 미리 셈한다: 모인 빛과, 빛이 오는 쪽(세기로 고른 평균)
  col=dir=vec3(0);if(uRingC[0].w<=0.)return;
  float wob=(vn(p.xz*3.1+p.y*2.3)-.5)*.13,big=(fb(p.xz*.72+vec2(p.y*.95,-p.y*.62)+uTime*.06)-.5)*.95;
  for(int i=0;i<RINGS;i++){vec4 k=uRingC[i];if(k.w<=0.)break;vec3 L=uRing[i].xyz-p;float d=length(L),q=uRing[i].w-d+wob+big*min(d*.32,1.);if(q<0.)continue;
    vec3 c=k.rgb*(exp(-q*3.2)*.85+exp(-q/(k.w*tail)))*smoothstep(0.,.55,q)*(.30+.70*smoothstep(.3,2.4,d))/(1.+.055*d*d);col+=c;dir+=L/max(d,.01)*(c.r+c.g+c.b);}
  dir/=max(col.r+col.g+col.b,1e-5);
}
void beamed(vec3 col,vec3 dir,vec3 n,vec3 film,vec3 v,float gloss,out vec3 dif,out vec3 spe){ // 미리 셈한 빛을 살결의 기울기대로 받는다. 번들거림은 살결을 덮은 얇은 물막(film)에서 난다
  dif=soft(col*max((dot(n,dir)+.28)/1.28,0.));vec3 h=normalize(dir/max(length(dir),.01)+v);spe=col*pow(max(dot(film,h),0.),mix(14.,220.,gloss*gloss))*mix(.10,1.7,gloss*gloss);
}
vec3 gleam(vec3 p,vec3 n){ // 물에 되비친 방의 빛. 물결에 흐트러져 보이니 고른 앞자락으로 셈한다
  vec3 c=vec3(0);for(int i=0;i<RINGS;i++){vec4 k=uRingC[i];if(k.w<=0.)break;vec3 L=uRing[i].xyz-p;float d=length(L),q=uRing[i].w-d;if(q<0.)continue;
    c+=k.rgb*(exp(-q*3.2)*.85+exp(-q/(k.w*.62)))*smoothstep(0.,.8,q)*(.30+.70*smoothstep(.3,2.4,d))/(1.+.055*d*d)*max((dot(n,L)/max(d,.01)+.28)/1.28,0.);}
  return soft(c);}
vec3 city(vec3 p,vec3 n){vec3 L=uCityAt-p;float d2=dot(L,L);return uCityC*max((dot(n,L/sqrt(d2))+.35)/1.35,0.)*.62/(1.+d2*.55);} // 창으로 드는 밤빛
vec3 nightSky(vec3 d){ // 벽 너머의 밤바다. 수평선에만 옅은 빛이 남는다
  float y=d.y;vec3 c=mix(vec3(.0035,.0060,.0125),vec3(.016,.030,.062),exp(-max(y,0.)*5.5));c+=vec3(.020,.032,.055)*exp(-abs(y)*26.);
  c+=vec3(.055,.075,.110)*pow(max(dot(d,normalize(vec3(-.42,.20,-1.))),0.),90.)*.55+vec3(.02,.03,.05)*pow(max(dot(d,normalize(vec3(-.42,.20,-1.))),0.),9.);
  if(y<0.)return mix(vec3(.036,.062,.116),vec3(.0025,.0050,.0110),smoothstep(.004,.16,-y));   // 수평선 아래의 먼 물도 하늘빛을 받는다
  return c*(.86+.28*fb(d.xz/max(d.y+.12,.05)*.8+uTime*.01));
}
float pane(vec3 p){return step(uWin.x-.12,p.x)*step(uWin.y,p.z)*step(p.z,uWin.z)*step(p.y,uWin.w);}
vec3 inDark(vec3 lit_,vec3 pic_,vec3 p,vec3 n,vec3 v,float out_,float below){ // 불 켜진 방의 색을 불 꺼진 방으로
  vec3 alb=mix(vec3(dot(pic_,vec3(.32,.52,.16))),pic_,.5),d,s;alb+=vec3(.050,.052,.056)*smoothstep(.10,.0,alb.g);echo(p,n,v,0.,d,s);
  if(below<.5&&d.g+d.b>.01)d*=.50+1.05*caustic(vec3(p.x+p.y*.35,uLevel,p.z-p.y*.28)*vec3(.50,1.,.50));   // 물낯에 되비친 빛이 벽과 천장에서 물그물로 일렁인다
  vec3 c=alb*(vec3(.0070,.0100,.0165)+city(p,n)*.75);
  c=mix(c,pic_*vec3(.16,.20,.29),out_);
  c=mix(lit_,c,uDark)+alb*d*(1.-out_)*mix(vec3(1.),vec3(.075,.195,.36),below);   // 물속의 바닥은 짙푸르게 가라앉는다
  return c+alb*PLANKTON*uGlow*(1.-out_)*mix(.42*exp(-max(p.y-uLevel,0.)*1.35),.85,below);
}
`
const pos=new T.Vector3()
export class Echo{
  constructor(){this.list=Array.from({length:RINGS},()=>({t:9,life:0}))}
  /** 소리 하나가 빛이 된다. at 난 자리, color 빛깔, power 세기, speed 번지는 빠르기(m/s), tail 남는 길이(m), life 스러지는 시간(초) */
  ring(at,{color=[.80,.93,1.],power=1,speed=6.2,tail=2.6,life=1.5}={}){
    let k=this.list.reduce((a,b)=>a.t/(a.life||.01)>b.t/(b.life||.01)?a:b);Object.assign(k,{at:pos.copy(at).clone(),color,power,speed,tail,life,t:0});return k
  }
  step(dt){
    let n=0;for(const k of this.list){k.t+=dt;if(!k.at||k.t>k.life*4.5)continue
      const c=echoU.uRingC.value[n],r=echoU.uRing.value[n++],p=k.power*Math.exp(-Math.pow(k.t/k.life,1.6));r.set(k.at.x,k.at.y,k.at.z,k.t*k.speed);c.set(k.color[0]*p,k.color[1]*p,k.color[2]*p,k.tail)}
    for(;n<RINGS;n++)echoU.uRingC.value[n].set(0,0,0,0)
  }
  clear(){for(const k of this.list)k.at=null}
}
