// 털 가닥과 살갗이 함께 쓰는 셈. 살갗이 부풀고 눌리는 만큼 가닥의 뿌리도 똑같이 움직여야 해서 한곳에 둔다. 모두 모형 좌표다.
import {KNOTS} from '../logic/tail.mjs'
export const shared=/*glsl*/`
precision highp float;precision highp int;
uniform vec4 uAir;               // 몸의 숨, 머리의 숨, 시간, 꼬리가 풀린 정도
uniform mat3 uNod,uHeadM;uniform vec3 uNeck,uHold,uEarAt[2];uniform vec2 uEar;
uniform vec4 uPress[3],uPressN[3];   // 눌린 자리와 폭, 바깥 방향과 깊이
uniform vec4 uGust;                  // 숨이 불어오는 자리와 세기
uniform vec4 uKnot[${KNOTS}],uTurn[${KNOTS}];
uniform mat4 uInv;uniform float uDark,uLid,uCream;
uniform vec3 uKeyDir,uKey,uLampAt,uLamp,uSky,uGround,uSheen,uFace;uniform float uRim;
float hash(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 spin(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
vec3 about(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}
vec3 held(vec3 p){return uNeck+uNod*(p-uNeck)+uHold;}      // 고개를 돌리고 든다
void press(inout vec3 p){for(int i=0;i<3;i++){float d=uPressN[i].w;if(d<=0.)continue;vec3 v=p-uPress[i].xyz;p-=uPressN[i].xyz*d*exp(-dot(v,v)/(uPress[i].w*uPress[i].w));}}
void body(inout vec3 p,inout vec3 n,inout vec3 f,vec4 part){
 float h=part.x,low=smoothstep(0.,.34,p.y),k=(1.-h)*low;
 vec2 out2=p.xz-vec2(.075,-.09);
 p.y+=uAir.x*.024*k*(.35+.65*smoothstep(.05,.45,p.y));p.xz+=out2*uAir.x*.030*k;
 for(int i=0;i<2;i++){float e=i==0?part.y:part.z,a=(i==0?uEar.x:uEar.y)*smoothstep(0.,.9,e)*smoothstep(.62,.95,part.x);if(abs(a)<.0005)continue;vec3 ax=uHeadM[2];p=uEarAt[i]+about(p-uEarAt[i],ax,a);n=about(n,ax,a);f=about(f,ax,a);}
 if(h>0.){vec3 q=held(p);p=mix(p,q,h);n=normalize(mix(n,uNod*n,h));f=normalize(mix(f,uNod*f,h));}
 press(p);
}
void tail(float s,float a,out vec3 p,out vec3 n,out vec3 f){
 float x=clamp(s,0.,1.)*float(${KNOTS-1}),k=min(floor(x),float(${KNOTS-2})),t=x-k;int i=int(k);
 vec4 A=uKnot[i],B=uKnot[i+1],q=normalize(mix(uTurn[i],uTurn[i+1],t));vec3 X=spin(q,vec3(1,0,0)),Y=spin(q,vec3(0,1,0)),Z=spin(q,vec3(0,0,1));
 float cap=clamp((s-.955)/.045,0.,1.),r=mix(A.w,B.w,t),c=sqrt(max(0.,1.-cap*cap));
 n=cos(a)*X+sin(a)*Y;p=mix(A.xyz,B.xyz,t)+n*r*c;n=normalize(n*c+Z*cap);f=normalize(Z*(c+.05)-(cos(a)*X+sin(a)*Y)*cap-n*.15);      // 둥근 끝에서도 겉면을 따라 끝으로 눕는다
 p.y=max(p.y,.004);press(p);
}
// 결을 따라 흐르는 빛. T는 가닥, N은 살갗의 바깥
vec3 light(vec3 p,vec3 T,vec3 N,vec3 V,vec3 base,float ao,float t,float shine){
 vec3 c=vec3(0.);
 float up=N.y*.5+.5;c+=base*mix(uGround,uSky,up)*ao;
 for(int i=0;i<2;i++){vec3 L=uKeyDir,I=uKey;if(i==1){if(all(equal(uLamp,vec3(0.))))break;L=uLampAt-p;float d=dot(L,L);L/=sqrt(d);I=uLamp/(.12+d);}
  float tl=dot(T,L),wrap=clamp(dot(N,L)*.62+.38,0.,1.),sd=sqrt(max(0.,1.-tl*tl));vec3 H=normalize(L+V);float th=dot(T,H),s=sqrt(max(0.,1.-th*th));
  c+=I*wrap*mix(.35,1.,ao)*(base*(.30+.70*sd)+uSheen*shine*(pow(s,28.)*.045+pow(s,110.)*.075*t)*smoothstep(-.1,.4,dot(N,L)));
  // 스탠드를 옆에서 받는 가장자리는 털끝이 빛을 머금어 따뜻하게 빛난다
  if(i==1)c+=I*(base*.9+vec3(.055,.045,.042))*pow(1.-clamp(dot(N,V),0.,1.),1.7)*smoothstep(-.30,.55,dot(N,L))*mix(.3,1.,ao)*shine*uRim;
 }
 // 솜털: 비스듬히 보이는 끝에 빛이 맺힌다
 float rim=pow(1.-clamp(dot(N,V),0.,1.),2.6);c+=uSheen*rim*ao*(uSky*.17*(.35+.65*up)+uKey*.12*clamp(dot(N,uKeyDir)*.6+.4,0.,1.))*shine;
 return c;
}
vec3 show(vec3 c){c=max(c,0.);c=c*(1.+c*.18)/(1.+c*.72);return mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));}
`
/** 눈의 자리. 눈알 가운데에서 본 방향을 눈꺼풀의 판으로 편다. x는 콧등 쪽 -1에서 바깥쪽 1, y는 아래 -1에서 위 1. 눈 둘레 밖이면 y가 9다.
 *  lids는 그 x에서 아랫꺼풀과 윗꺼풀이 어디까지 왔는지 준다. 감으면 한 금으로 모이고, 뜨면 둥글게 벌어지되 윗꺼풀이 졸린 듯 조금 덮는다 */
export const eyeGLSL=/*glsl*/`
uniform vec3 uEyeAt[2];uniform vec3 uGaze[2];
vec2 eyeAt(vec3 p,out vec3 d,out int side){
 side=dot(p-uEyeAt[0],p-uEyeAt[0])<dot(p-uEyeAt[1],p-uEyeAt[1])?0:1;vec3 q=(p-uEyeAt[side])*uHeadM;d=normalize(q);if(d.z<.05||dot(q,q)>.0156)return vec2(9.);
 return vec2((degrees(atan(d.x,d.z))*(side==0?-1.:1.)-9.5)/43.5,(degrees(asin(clamp(d.y,-1.,1.)))-3.)/41.);
}
vec2 lids(float x,float open){
 float o=clamp(open,0.,1.),k=smoothstep(0.,.45,o),ring=sqrt(max(0.,1.-x*x)),shut=-.76+.41*x*x-.17*x,low=mix(shut,-ring,k);
 // 감은 금은 아래로 처진 활이고, 조금만 떠도 위로 둥근 활이 된다. 끝까지 떠도 도톰한 윗꺼풀이 졸린 듯 눈을 반 가까이 덮는다(정본의 첫 표정)
 float line=mix(-.76,.30,o)+mix(.41,-.11,k)*x*x-mix(.17,.07,k)*x,h=ring-line;return vec2(low,max(low,mix(line,ring-.5*(h+sqrt(h*h+.022)),k)));
}
// 뜬 눈의 윗꺼풀은 접혀 도톰해진다. 아랫꺼풀도 조금 부푼다
float plump(vec2 e,float open){if(e.y>8.||open<.01)return 0.;vec2 L=lids(clamp(e.x,-1.,1.),open);float s=smoothstep(1.35,.7,e.x)*smoothstep(-1.05,-.15,e.x)*smoothstep(0.,.5,open),a=e.y-L.y,b=L.x-e.y;return s*(.0115*smoothstep(-.12,.05,a)*smoothstep(1.05,.18,a)+.0032*smoothstep(-.12,.06,b)*smoothstep(.45,.10,b));}`
/** 가닥을 뿌릴 때 눈 둘레의 가닥인지 한 번만 가린다 */
export function nearEye(p,meta){
  return meta.eye.at.some(e=>{const d=[p[0]-e[0],p[1]-e[1],p[2]-e[2]],l=Math.hypot(...d),[X,Y,Z]=meta.head.axes,dot=a=>(d[0]*a[0]+d[1]*a[1]+d[2]*a[2])/l;return l<.125&&dot(Z)>.05&&Math.abs(dot(Y))<.985})
}
