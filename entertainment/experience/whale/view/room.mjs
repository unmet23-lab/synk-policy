// 방의 겉. 불이 꺼지면 방을 어둠으로 덮고, 소리가 지나간 곳만 걷어 낸다. 벽이 녹고 마루가 비치면 이 겹이 비켜서 그 너머 바다가 보인다.
// 사진과 휴대폰은 화면 한 장을 깊이대로 세우고, 헤드셋은 스캔한 방 모양 위에 같은 식을 칠한다.
import * as T from '../three.module.js'
import {MAXWALL,bent,tidy,wallsOf} from '../logic/room.mjs'
import {water,waterGLSL} from './water.mjs'
import {echoGLSL,echoU} from './echo.mjs'

export const roomU={
  uWalls:{value:Array.from({length:MAXWALL},()=>new T.Vector3())},uCorner:{value:Array.from({length:MAXWALL},()=>new T.Vector2())},uBent:{value:0},uWallN:{value:0},uCeil:{value:2.4},
  uGate:{value:new T.Vector4(0,1,0,0)},uGateAt:{value:new T.Vector2()},uWet:{value:0},uMe:{value:new T.Vector2()},uDeep:{value:0},uMomA:{value:new T.Vector3(0,-9,0)},uMomB:{value:new T.Vector3(0,-9,9)},
}
export const roomGLSL=`
#define MAXWALL ${MAXWALL}
uniform vec3 uWalls[MAXWALL],uMomA,uMomB;uniform vec2 uCorner[MAXWALL],uGateAt,uMe;uniform float uBent,uCeil,uWet,uDeep;uniform int uWallN;uniform vec4 uGate;
float wallIn(vec3 p){float m=99.,s=-1.;
  if(uBent>.5){ // 꺾인 방은 벽을 길이대로 잰다
    for(int i=0;i<MAXWALL;i++){if(i>=uWallN)break;vec2 a=uCorner[i],b=uCorner[i+1<uWallN?i+1:0],e=b-a,q=p.xz-a;vec2 c=q-e*clamp(dot(q,e)/dot(e,e),0.,1.);m=min(m,dot(c,c));
      if((b.y>p.z)!=(a.y>p.z)&&p.x<(a.x-b.x)*(p.z-b.y)/(a.y-b.y)+b.x)s=-s;}
    return s*sqrt(m);
  }
  for(int i=0;i<MAXWALL;i++){if(i>=uWallN)break;m=min(m,dot(uWalls[i].xy,p.xz)+uWalls[i].z);}return m;}
float boxHit(vec3 o,vec3 d){ // 방 안에서 그쪽으로 가면 어디에 닿는가
  float t=99.;
  for(int i=0;i<MAXWALL;i++){if(i>=uWallN)break;float s=dot(uWalls[i].xy,d.xz);if(s<-1e-4){float q=-(dot(uWalls[i].xy,o.xz)+uWalls[i].z)/s;if(q>0.&&uBent>.5){vec2 a=uCorner[i],e=uCorner[i+1<uWallN?i+1:0]-a;float k=dot(o.xz+d.xz*q-a,e)/dot(e,e);if(k<0.||k>1.)q=0.;}if(q>0.)t=min(t,q);}}
  if(d.y<-1e-4)t=min(t,-o.y/d.y);if(d.y>1e-4)t=min(t,(uCeil-o.y)/d.y);
  return max(t,0.);
}
vec3 inward(vec3 r,float y){return normalize(mix(vec3(-r.x,0.,-r.z)/max(length(r.xz),.01),vec3(0.,-1.,0.),smoothstep(uCeil-1.1,uCeil-.03,y)));}   // r로 가서 닿은 높이 y의 겉이 보는 쪽. 벽과 천장을 둥글게 잇는다. 뚝 끊기면 물에 비친 경계가 물결에 부서져 얼룩덜룩한 점으로 흩어진다
vec3 wallDir(vec3 p){float m=99.;vec2 n=vec2(0.,1.);for(int i=0;i<MAXWALL;i++){if(i>=uWallN)break;float d=abs(dot(uWalls[i].xy,p.xz)+uWalls[i].z);if(d<m){m=d;n=uWalls[i].xy;}}return vec3(n.x,0.,n.y);}   // 가장 가까운 벽이 보는 쪽
float gateIn(vec3 p){return dot(uGate.xy,p.xz)+uGate.z;}
float melt(vec3 p){ // 벽이 물낯에서부터 젖어 올라가며 비친다. 가장자리는 밤물결처럼 느리게 너울거린다
  float s=dot(p.xz-uGateAt,vec2(-uGate.y,uGate.x)),y=max(p.y-uLevel,0.);
  return smoothstep(0.,1.15,uNight*5.0-y*1.75-abs(s)*.10-vn(vec2(s*.62+2.,uTime*.10))*1.05-vn(vec2(s*1.7+9.,uTime*.34))*.26-vn(vec2(s*4.3,uTime*.7+p.y*1.3))*.07);
}
float frame(vec3 p){return (1.-smoothstep(.10,.3,gateIn(p)))*smoothstep(uCeil-.004,uCeil-.022,p.y);}
float glassy(vec2 q){ // 마루가 물처럼 비치는 자리. 밑을 지나는 어미의 둘레로 번졌다가 지나가면 아문다. 발 둘레는 옅게 남긴다
  if(uDeep<=0.)return 0.;vec2 a=uMomA.xz,b=uMomB.xz-a,c=q-a;float h=clamp(dot(c,b)/max(dot(b,b),.01),0.,1.),d=length(c-b*h);
  return smoothstep(0.,1.5,uDeep*7.2-d*1.05-fb(q*.8+uTime*.05)*1.9-vn(q*3.3-uTime*.13)*.4)*mix(1.,.62,smoothstep(.62,.25,length(q-uMe)));
}
float opened(vec3 p){ // 방이 얼마나 바다가 되었는가
  if(p.y<.03)return glassy(p.xz);
  if(uNight<=0.)return 0.;
  return min(wallIn(p),uCeil-p.y)>.13?0.:melt(p)*frame(p);
}
float skyIn(vec3 h){return uNight<=0.?0.:melt(h)*smoothstep(.75,0.,gateIn(h))*smoothstep(uCeil,uCeil-.85,h.y);}   // 물에 비친 열린 벽. 천장과 옆벽으로 넓게 번지게 잇는다. 뚝 끊기면 물결에 부서진 경계가 검은 얼룩으로 떠다닌다
bool beyond(vec3 o,vec3 d){ // 이 방향으로 보면 열린 벽이나 비친 마루 너머가 보일 수 있는가. 곁의 벽도 앞자락 한 뼘이 함께 열리니, 그 앞에서 방 안을 지나는 줄만 센다
  if(uNight>0.){float s=dot(uGate.xy,d.xz),e=gateIn(o)-.32;if(e<=0.)return true;if(s<0.){vec3 g=o-d*(e/s);if(g.y>-.1&&g.y<uCeil+.1&&wallIn(g)>-.05)return true;}}
  return uDeep>0.&&d.y<0.;
}
float edge(vec3 p){return uLevel+wave(p.xz).x+.0045*vn(p.xz*31.+uTime*.8);}   // 물과 벽이 만나는 선. 물이 벽을 살짝 타고 오른다
float puddle(vec2 p){return smoothstep(.30,.62,fb(p*1.7)*.75+vn(p*.9+4.)*.35);}
vec3 shore(vec3 p,float k){ // 젖어 녹는 가장자리에 바깥의 달빛이 어린다
  if(uNight<=0.||uNight>=1.||p.y<uLevel-.04)return vec3(0);
  float m=melt(p),s=dot(p.xz-uGateAt,vec2(-uGate.y,uGate.x));
  return vec3(.020,.040,.070)*smoothstep(.0,.30,m)*smoothstep(.85,.30,m)*frame(p)*step(wallIn(p),.13)*smoothstep(uLevel-.03,uLevel+.03,p.y)*(.45+1.1*caustic(vec3(s*.8,uLevel,p.y*.8+uTime*.10)));
}
`
const full=`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
/** 사진, 카메라 영상 한 장을 방으로 세운다. depth가 없으면 바닥과 벽의 계산만으로 선다. */
export function photoRoom({picture,depth=null,matte=null}){
  const u={...water,...roomU,...echoU,tPic:{value:picture},tDepth:{value:depth},tCut:{value:matte},uCrop:{value:new T.Vector4(1,1,0,0)},uInvP:{value:new T.Matrix4()},uCam:{value:new T.Matrix4()},uPV:{value:new T.Matrix4()},uNow:{value:new T.Matrix4()},uShy:{value:new T.Vector4()},uShove:{value:0}}
  const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:true,depthWrite:true,defines:{...(depth?{DEPTHMAP:''}:{}),...(matte?{CUT:''}:{})},vertexShader:full,fragmentShader:`
precision highp float;
varying vec2 vUv;
uniform sampler2D tPic,tCut;uniform highp sampler2D tDepth;uniform mat4 uInvP,uCam,uPV,uNow;uniform vec4 uCrop,uShy;uniform float uShove;
${waterGLSL}${echoGLSL}${roomGLSL}
vec2 in_(vec2 q){q=abs(q);return clamp(q,.001,.999);}   // 고개를 숙여 사진 밖의 마루를 보면 사진의 마루를 뒤집어 잇는다
vec3 pic(vec2 q){return light(texture2D(tPic,in_(q)*uCrop.xy+uCrop.zw).rgb);}
vec3 place(vec2 uv,out vec3 dir,out vec2 at){ // 화면의 한 점 → 방의 자리와 사진에서의 자리
  vec4 q=uInvP*vec4(uv*2.-1.,.5,1.);vec3 e=q.xyz/q.w;dir=mat3(uCam)*(e/-e.z);
  vec3 o=uCam[3].xyz;vec4 c=uPV*vec4(o+dir*2.,1.);at=c.w>.001?c.xy/c.w*.5+.5:vec2(.5,-1.);
  #ifdef DEPTHMAP
  if(at.y>.0&&at.y<1.&&at.x>0.&&at.x<1.){vec2 k=at*uCrop.xy+uCrop.zw;vec3 b=vec3(0.,0.,-1.);return o+dir*texture2D(tDepth,vec2(k.x,1.-k.y)).r/max(dot(dir,b),.01);}
  #endif
  return o+dir*boxHit(o,dir);
}
void main(){
  vec3 o=uCam[3].xyz,d;vec2 uv;vec3 p=place(vUv,d,uv);vec3 rd=normalize(d);float h=edge(p);
  if(p.y<h&&o.y>uLevel){ // 물낯에서 꺾인 빛: 위에서 내려다보면 물속의 방이 일렁인다
    float t=(o.y-uLevel)/max(o.y-p.y,1e-3);vec3 w=wave((o+(p-o)*max(t,0.)).xz);
    vec2 off=w.yz*vec2(1.,-.55)*(.05+.75*min(h-p.y,1.))*.34;vec3 d2;vec2 u2;vec3 p2=place(vUv+off,d2,u2);
    if(p2.y<edge(p2)){uv=u2;p=p2;h=edge(p2);}
  }
  // 창밖은 방의 물에 잠기지 않는다. 깊이를 잘못 읽은 하늘 조각까지 창밖으로 묶는다
  float outside=smoothstep(-.12,-.3,wallIn(p));
  {vec3 g=o+rd*((uWin.x-o.x)/max(rd.x,.02)),b0=pic(uv);outside=max(outside,step(.02,rd.x)*step(uWin.y,g.z)*step(g.z,uWin.z)*step(.1,g.y)*step(g.y,uWin.w+.15)*smoothstep(1.7,2.2,b0.b/max(b0.r,.004)));}
  if(outside>.5){p=o+rd*boxHit(o,rd);h=edge(p);}
  float wi=wallIn(p);vec3 n=p.y<.03?vec3(0.,1.,0.):p.y>uCeil-.012?vec3(0.,-1.,0.):wi>.05?-rd:wallDir(p);   // 커튼과 화분은 깊이 사진에서 얻은 결이 거칠어, 빛이 얼룩지지 않게 고르게 받는다
  #ifndef DEPTHMAP
if(p.y>.03){n=vec3(0.,-exp((p.y-uCeil)*1.7),0.);for(int i=0;i<MAXWALL;i++){if(i>=uWallN)break;n+=vec3(uWalls[i].x,0.,uWalls[i].y)*exp(-abs(dot(uWalls[i].xy,p.xz)+uWalls[i].z)*1.7);}n=normalize(n);}   // 휴대폰은 진짜 벽과 천장이 어디서 만나는지 모른다. 어림한 모서리가 줄로 드러나지 않게 둥글게 잇는다
  #endif
  float below=smoothstep(.003,-.003,p.y-h);
  float band=smoothstep(.075,.0,p.y-h)*(1.-below)*step(.0,uLevel)*step(p.y,uLevel+.2),wet=uWet*step(p.y,.05)*puddle(p.xz)*(1.-below);
  // 벽이 열린 자리. 사진에서 오려 둔 물건은 남기고 그 뒤의 벽만 바다로 바꾼다
  float k=0.;vec3 raw=pic(uv);
  if(uNight>0.&&outside<.5){
    #ifdef CUT
    float s=dot(uGate.xy,d.xz);vec3 g=o+d*(-gateIn(o)/min(s,-1e-4));
    if(s<0.&&g.y>0.&&wallIn(g)>-.02&&(p.y>.03||g.y>.0)){vec4 c=texture2D(tCut,in_(uv)*uCrop.xy+uCrop.zw);k=melt(g)*frame(g)*(1.-c.a);raw=mix(raw,light(c.rgb),smoothstep(0.,.4,k/(1.001-c.a))*step(.004,c.a)*step(c.a,.996));}
    #else
    if(p.y>=.03)k=opened(p);
    #endif
  }
  vec3 base=raw*(1.-.34*max(band,wet))*(1.-.10*below*smoothstep(0.,.02,uLevel));   // 젖은 자리는 짙어지고 윤이 난다
  vec3 col=inDark(base,base,p,n,-rd,outside,below);
  if(wet>.01){ // 젖은 마루에 방이 비친다
    vec3 r=reflect(rd,normalize(vec3((vn(p.xz*9.)-.5)*.02,1.,(vn(p.zx*9.+3.)-.5)*.02)));
    vec3 q=p+r*boxHit(p+vec3(0,.01,0),r);vec4 c=uPV*vec4(q,1.);vec2 ru=c.xy/c.w*.5+.5;
    float in1=step(0.,c.w)*smoothstep(0.,.06,ru.x)*smoothstep(1.,.94,ru.x)*smoothstep(1.,.94,ru.y);
    col+=mix(vec3(.25),pic(ru),in1)*(.03+.97*pow(1.-max(-rd.y,0.),5.))*wet*1.1;
  }
  float len=depthIn(o,p);vec3 tr=through(len);
  col=mix(col,vec3(dot(col,vec3(.3,.5,.2)))*vec3(.62,1.,1.26),.55*(1.-exp(-len*.4)))*tr+PLANKTON*uGlow*(1.-tr)*.12;   // 노란 불빛도 깊어지면 푸르게 바랜다
  k=max(k,p.y<.03?glassy(p.xz):0.);
  if(k>.996)discard;
  col=mix(col,vec3(.0025,.0070,.0165),smoothstep(0.,.75,k)*.85)+shore(p,k)*uDark;
  vec4 c=uNow*vec4(p+rd*uShove*step(uShy.x,p.x)*step(p.x,uShy.y)*step(uShy.z,p.z)*step(p.z,uShy.z+.62)*step(uv.x*uCrop.x+uCrop.z,uShy.w),1.);   // 어미의 머리가 들어오면 벽 앞의 화분은 그 뒤로 밀려난다. 커튼에 걸친 잎 끝은 그대로 둔다
  gl_FragDepth=clamp(c.z/c.w*.5+.5,0.,.99999);
  gl_FragColor=vec4(show(col)+grain(gl_FragCoord.xy),1.-smoothstep(.35,1.,k));
}`})
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),m);mesh.frustumCulled=false;mesh.renderOrder=5
  return {mesh,u,
    /** shot은 사진을 찍은 카메라다. 없으면 지금 보는 카메라가 곧 찍는 카메라다. */
    sync(camera,shot=camera){u.uInvP.value.copy(camera.projectionMatrixInverse);u.uCam.value.copy(camera.matrixWorld);u.uNow.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);u.uPV.value.multiplyMatrices(shot.projectionMatrix,shot.matrixWorldInverse)}}
}
// ── 헤드셋: 진짜 방은 기기가 보여 준다. 여기서는 얼마나 가릴지(알파)와 더할 빛(색)만 칠한다.
const shellVert=`
precision highp float;
attribute vec4 aN,aC;varying vec3 vP,vN,vD;varying float vH,vCut;uniform float uThing;${waterGLSL}${echoGLSL}${roomGLSL}
void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*aN.xyz;vCut=aC.w;vH=aN.w>.5&&gateIn((modelMatrix*vec4(aC.xyz,1.)).xyz)<1.?1.:0.;gl_Position=projectionMatrix*viewMatrix*w;
  #ifdef BARE
  vD=vec3(0);
  #else
  vec3 n=normalize(vN),c,d;if(dot(n,vP-cameraPosition)>0.)n=-n;beams(vP,.62,c,d);float k=dot(n,d);vD=soft(c*max(uThing>.5?k*.42+.58:(k+.28)/1.28,.07));   // 스캔한 물건은 면이 거칠어, 각진 티가 나지 않게 고르게 받는다. 소리의 빛은 촘촘히 나눈 겉면의 점마다 셈한다. 등진 면에도 방에서 되튄 빛이 조금 든다
  #endif
}`
const shellFrag=pass=>`
precision highp float;
varying vec3 vP,vN,vD;varying float vH,vCut;uniform float uThing;
${waterGLSL}${echoGLSL}${roomGLSL}
void main(){
  vec3 p=vP,n=normalize(vN),o=cameraPosition,rd=normalize(p-o);if(dot(n,rd)>0.)n=-n;
  if(vCut>.5&&(p.y<.05||p.y>uCeil-.15||wallIn(p)<.14))discard;   // 방 전체를 한 덩어리로 스캔한 것에서 벽과 마루를 반듯하게 잘라 낸다
  #ifdef OPEN
  // 물건은 벽에 납작하게 걸린 것과 마루에서 떨어져 떠 있는 것만 벽과 함께 열린다
  float k=0.;if(uThing<.5)k=opened(p);else if(uNight>0.&&(vH>.5?melt(p):opened(p)*step(wallIn(p),.06))>.5)discard;   // 반쯤 비치게 두면 그 뒤의 겹이 빠져 불 켜진 방이 새어 보인다
  #else
  float k=0.;
  #endif
  if(k>.996)discard;
  ${pass==='erase'?'gl_FragColor=vec4(0.,0.,0.,smoothstep(.35,1.,k));':`
  if(uDark<.002){ // 불 켜진 방은 진짜 방 그대로다. 끝난 뒤 마루에 젖은 자국만 남았다가 마른다
    float wet=uThing<.5&&p.y<.05?uWet*puddle(p.xz):0.;if(wet<.004)discard;
    gl_FragColor=vec4(vec3(.42,.45,.47)*wet*(.03+.50*pow(1.-max(-rd.y,0.),4.))*(.55+.9*vn(p.xz*vec2(3.1,2.3)+rd.xz*2.)),wet*.40);return;}
  float h=abs(p.y-uLevel)>.12?uLevel:edge(p),below=smoothstep(.003,-.003,p.y-h);
  vec3 tr=through(depthIn(o,p)),d=vD;
  if(below<.5&&d.g+d.b>.01)d*=.50+1.05*caustic(vec3(p.x+p.y*.35,uLevel,p.z-p.y*.28)*vec3(.50,1.,.50));   // 물낯에 되비친 빛이 벽과 천장에서 물그물로 일렁인다
  // 소리가 닿은 만큼 어둠이 걷혀 진짜 방이 드러난다. 발밑과 곁은 넘어지지 않게 늘 어렴풋이 보인다
  float seen=.94*(1.-exp(-dot(d,vec3(.32,.42,.26))*1.7)),me=.085*smoothstep(1.2,.45,length(p.xz-uMe));
  float keep=(max(seen,me)+.004)*mix(1.,dot(tr,vec3(.30,.40,.30))*.62,below);
  float tex=.72+.56*fb(vec2(dot(p.xz,vec2(.8,.6)),p.y+dot(p.xz,vec2(-.6,.8)))*1.9);
  vec3 alb=vec3(.27,.29,.32)*tex,add=alb*d*mix(vec3(.42),vec3(.075,.195,.36),below);          // 방이 정말 캄캄해도 고리는 보인다
  add+=alb*(PLANKTON*uGlow*mix(.42*exp(-max(p.y-uLevel,0.)*1.35),.85,below)+city(p,n)*.35);
  add=add*tr+PLANKTON*uGlow*(1.-tr)*.12;
  float q=smoothstep(0.,.75,k)*.85,left=1.-smoothstep(.35,1.,k);
  keep*=1.-q;add=mix(add,vec3(.0025,.0070,.0165),q)+shore(p,k);
  gl_FragColor=vec4((show(add)+grain(gl_FragCoord.xy))*left*uDark,(1.-keep)*left*uDark);`}
}`
export function scannedRoom(){
  const group=new T.Group(),make=thing=>{
    const u={...water,...roomU,...echoU,uThing:{value:thing?1:0}},same={uniforms:u,vertexShader:shellVert,transparent:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:thing?-1:0,polygonOffsetUnits:thing?-2:0}
    return [new T.ShaderMaterial({...same,defines:{OPEN:'',BARE:''},fragmentShader:shellFrag('erase'),blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.SrcAlphaFactor,depthWrite:true}),
      new T.ShaderMaterial({...same,fragmentShader:shellFrag('add'),blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.ZeroFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.ZeroFactor,depthWrite:true}),
      new T.ShaderMaterial({...same,defines:{OPEN:''},fragmentShader:shellFrag('add'),blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,depthWrite:false})]
  }
  const shellM=make(false),thingM=make(true),meshes=[]
  const put=(g,mats,order)=>mats.map((m,i)=>{const x=new T.Mesh(g,m);x.frustumCulled=false;x.renderOrder=order+(i?2:0);x.userData.when=i===1?'shut':'open';group.add(x);meshes.push(x);return x})
  /** 긴 모서리부터 반으로 나눠 far보다 짧게 한다. 이웃한 세모도 같은 자리에서 나뉘어 틈이 생기지 않는다. */
  const fine=(g,far)=>{const P=g.getAttribute('position').array,N=g.getAttribute('aN').array,C=g.getAttribute('aC')?.array||new Float32Array(N.length),pos=[],nor=[],mid=[],todo=[];if(P.length>54e3)return g;for(let i=0;i<P.length;i+=9)todo.push([...P.slice(i,i+9),...N.slice(i/3*4,i/3*4+4),...C.slice(i/3*4,i/3*4+4),0])
    while(todo.length){const t=todo.pop(),l=(a,b)=>(t[a]-t[b])**2+(t[a+1]-t[b+1])**2+(t[a+2]-t[b+2])**2,e=[l(0,3),l(3,6),l(6,0)],k=e.indexOf(Math.max(...e));if(e[k]<far*far||t[17]>13){pos.push(...t.slice(0,9));for(let i=0;i<3;i++){nor.push(...t.slice(9,13));mid.push(...t.slice(13,17))}continue}
      const a=k*3,b=(k*3+3)%9,c=(k*3+6)%9,m=[0,1,2].map(i=>(t[a+i]+t[b+i])/2),A=t.slice(a,a+3),B=t.slice(b,b+3),D=t.slice(c,c+3),n=t.slice(9,17);todo.push([...A,...m,...D,...n,t[17]+1],[...m,...B,...D,...n,t[17]+1])}
    const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(pos,3));o.setAttribute('aN',new T.Float32BufferAttribute(nor,4));o.setAttribute('aC',new T.Float32BufferAttribute(mid,4));return o}
  /** 겉면의 방향에, 벽과 함께 사라져도 되는 조각인지를 함께 적는다. 마루에서 떨어져 높이 떠 있거나(벽 선반, 스탠드의 갓) 막대처럼 가는 것이다. aC는 그 조각의 한가운데다. */
  const mark=(g,matrix,cut)=>{const P=g.getAttribute('position').array,N=g.getAttribute('normal').array,n=P.length/3,id=new Map(),up=[],low=[],sum=[],wide=[],at=new Int32Array(n),o=new Float32Array(n*4),mid=new Float32Array(n*4),v=new T.Vector3(),find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i}
    for(let i=0;i<n;i++){v.fromArray(P,i*3).applyMatrix4(matrix);const k=((Math.round(v.x*40)+2048)*4096+Math.round(v.y*40)+2048)*4096+Math.round(v.z*40)+2048;let j=id.get(k);if(j===undefined){j=up.length;id.set(k,j);up.push(j);low.push(v.y);sum.push([0,0,0,0]);wide.push([v.x,v.x,v.z,v.z])}at[i]=j}
    for(let i=0;i<n;i+=3)for(const b of [at[i+1],at[i+2]]){const x=find(at[i]),y=find(b);if(x!==y){up[y]=x;low[x]=Math.min(low[x],low[y]);const p=wide[x],q=wide[y];wide[x]=[Math.min(p[0],q[0]),Math.max(p[1],q[1]),Math.min(p[2],q[2]),Math.max(p[3],q[3])]}}
    for(let i=0;i<n;i++){const k=at[i]=find(at[i]),s=sum[k];for(let c=0;c<3;c++)s[c]+=P[i*3+c];s[3]++}
    for(let i=0;i<n;i++){const k=at[i],s=sum[k];o.set(N.subarray(i*3,i*3+3),i*4);o[i*4+3]=low[k]>.95||Math.max(wide[k][1]-wide[k][0],wide[k][3]-wide[k][2])<.16?1:0;for(let c=0;c<3;c++)mid[i*4+c]=s[c]/s[3];mid[i*4+3]=cut?1:0}
    g.setAttribute('aN',new T.BufferAttribute(o,4));g.setAttribute('aC',new T.BufferAttribute(mid,4));g.deleteAttribute('normal');return g}
  const clear=()=>{for(const m of meshes.splice(0)){group.remove(m);m.geometry.dispose()}}
  return {group,
    /** 방이 닫혀 있을 때는 한 번만 칠한다. 가장 앞의 겹이 뒤를 덮는다. 열린 동안에만 비켜 줄 자리를 먼저 지운다. */
    phase(open){for(const m of meshes)m.visible=(m.userData.when==='open')===open},
    /** things: [{matrix, position, index, cut}]. cut이면 벽과 마루까지 한 덩어리로 스캔한 것이다. */
    build(room){
      clear()
      const f=tidy(room.floor),H=room.height,pos=[],nor=[],idx=[]
      for(const w of wallsOf(f)){const s=pos.length/3;pos.push(w.a[0],0,w.a[1],w.b[0],0,w.b[1],w.b[0],H,w.b[1],w.a[0],H,w.a[1]);for(let i=0;i<4;i++)nor.push(w.n[0],0,w.n[1],0);idx.push(s,s+1,s+2,s,s+2,s+3)}
      const tris=T.ShapeUtils.triangulateShape(f.map(p=>new T.Vector2(p[0],p[1])),[])
      for(const [y,n] of [[0,1],[H,-1]]){const s=pos.length/3;for(const [x,z] of f){pos.push(x,y,z);nor.push(0,n,0,0)}for(const t of tris)idx.push(...t.map(i=>i+s))}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('aN',new T.Float32BufferAttribute(nor,4));g.setIndex(idx)
      put(fine(g.toNonIndexed(),.19),shellM,5)
      for(const t of room.things||[]){
        let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(t.position,3));if(t.index)g.setIndex(Array.from(t.index))
        if(g.index)g=g.toNonIndexed();g.computeVertexNormals()
        for(const m of put(fine(mark(g,t.matrix,t.cut),.30),thingM,6)){m.matrixAutoUpdate=false;m.matrix.copy(t.matrix)}
      }
    }}
}
/** 무대 좌표의 방을 셰이더에 적는다. gate는 녹아 열릴 벽이다. */
export function setRoom(room,gate){
  const f=tidy(room.floor),w=wallsOf(f);roomU.uBent.value=bent(f)?1:0
  roomU.uWallN.value=w.length;w.forEach((a,i)=>roomU.uWalls.value[i].set(a.n[0],a.n[1],a.d));f.forEach((p,i)=>roomU.uCorner.value[i].set(p[0],p[1]))
  roomU.uCeil.value=room.height;roomU.uGate.value.set(gate.n[0],gate.n[1],gate.d,0);roomU.uGateAt.value.set((gate.a[0]+gate.b[0])/2,(gate.a[1]+gate.b[1])/2)
}
