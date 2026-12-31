// 진짜 방 위에 물을 얹는 겹. 벽이 열리면 이 겹이 비켜서 그 너머 바다가 보인다.
// 사진과 휴대폰은 화면 한 장을 깊이대로 세우고, 헤드셋은 스캔한 방 모양 위에 같은 식을 칠한다.
import * as T from '../three.module.js'
import {MAXWALL,bent,tidy,wallsOf} from '../logic/room.mjs'
import {water,waterGLSL} from './water.mjs'

export const roomU={
  uWalls:{value:Array.from({length:MAXWALL},()=>new T.Vector3())},uCorner:{value:Array.from({length:MAXWALL},()=>new T.Vector2())},uBent:{value:0},uWallN:{value:0},uCeil:{value:2.4},
  uGate:{value:new T.Vector4(0,1,0,0)},uGateAt:{value:new T.Vector2()},uOpen:{value:0},uWet:{value:0},uWetLeft:{value:0},
  uWhaleA:{value:new T.Vector3(0,-90,0)},uWhaleB:{value:new T.Vector3(0,-90,1)},uTouch:{value:new T.Vector4(0,-9,0,0)},
}
export const roomGLSL=`
#define MAXWALL ${MAXWALL}
uniform vec3 uWalls[MAXWALL];uniform vec2 uCorner[MAXWALL];uniform float uBent;uniform int uWallN;uniform float uCeil,uOpen,uWet,uWetLeft;
uniform vec4 uGate;uniform vec2 uGateAt;uniform vec3 uWhaleA,uWhaleB;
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
float whaleNear(vec3 p){vec3 a=p-uWhaleA,b=uWhaleB-uWhaleA;float h=clamp(dot(a,b)/dot(b,b),0.,1.);return length(a-b*h)-1.55*mix(.55,1.,smoothstep(0.,.28,h));}
float opened(vec3 p){ // 벽이 얼마나 바다가 되었는가
  if(p.y<.02||uOpen+uRoof<=0.)return 0.;
  float in_=wallIn(p),top=uCeil-p.y;
  float shell=1.-smoothstep(.05,.13,min(in_,top));
  // 옆벽에 걸린 커튼처럼 고래가 지나는 자리의 물건은 비켜 준다. 낮은 소파는 몸에 정말 잠길 때만 비킨다.
  float pass=0.;
  #ifdef GIVEWAY
  if(in_<.95){float e=in_<dot(uGate.xy,p.xz)+uGate.z-.03||p.y>.95?.55:-.05;pass=smoothstep(e,e-.35,whaleNear(p))*smoothstep(.35,.8,uOpen);}
  #endif
  if(shell<=0.)return pass;
  float n=fb(p.xy*1.1+p.zx*vec2(.9,.7)+uTime*.05)*.8;
  float gate=1.-smoothstep(.10,.3,abs(dot(uGate.xy,p.xz)+uGate.z));
  float r=length(vec2(dot(p.xz-uGateAt,vec2(-uGate.y,uGate.x)),(p.y-1.3)*1.25));
  float k=gate*smoothstep(0.,.55,uOpen*4.6-r-n);
  k=max(k,smoothstep(1.5,.55,whaleNear(p)+n*.7)*smoothstep(.35,.8,uOpen)*smoothstep(-.02,.5,p.y));
  float roof=1.-smoothstep(.04,.14,top);
  k=max(k,roof*smoothstep(0.,1.5,uRoof*6.-length(p.xz-uGateAt-uGate.xy*1.9)-n*.45));
  return max(k*shell,pass)*smoothstep(.02,-.05,p.y-uLevel);
}
float edge(vec3 p){ // 물과 벽이 만나는 선. 물이 벽을 살짝 타고 오른다.
  return uLevel+wave(p.xz).x+.0045*vn(p.xz*31.+uTime*.8);
}
float puddle(vec2 p){return smoothstep(.30,.62,fb(p*1.7)*.75+vn(p*.9+4.)*.35);}
`
const shade=`
struct Wetroom{vec3 add;float dim;float under;};
// 물 밖과 물속에서 방의 겉에 더해지는 빛과 가려지는 정도
vec3 lampOn(vec3 p,vec3 n,float h){ // 물그림자
  if(uLevel<-.02)return vec3(0);
  float dep=h-p.y;vec3 a;
  if(dep>0.){
    float face=mix(.62,1.,clamp(n.y,0.,1.))*(1.-.75*clamp(-n.y,0.,1.));
    float soft=exp(-dep*.16)*mix(.25,1.,smoothstep(.0,.5,dep))*smoothstep(-.03,.05,uLevel);
    a=vec3(.50,.90,.96)*caustic(p)*face*soft;
  }else{
    // 물 위로는 물낯이 되쏜 빛이 흐리게 일렁인다
    float k=smoothstep(.0,.28,uLevel)*exp(dep*.75)*.30*(1.-.8*clamp(n.y,0.,1.));
    a=k<.004?vec3(0):vec3(.50,.66,.64)*caustic(vec3(p.x+p.y*.35,uLevel,p.z-p.y*.28)*vec3(.55,1.,.55))*k;
  }
  return a*uSun*mix(.12,1.,smoothstep(-.3,1.5,whaleNear(p+uSunDir*1.7))); // 고래 아래는 그늘진다
}
float rimLine(vec3 p,float h){return exp(-pow((p.y-h-.002)/.0042,2.));}
`
const full=`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`
/** 사진, 카메라 영상 한 장을 방으로 세운다. depth가 없으면 바닥과 벽의 계산만으로 선다. */
export function photoRoom({picture,depth=null,flip=false}){
  const u={...water,...roomU,tPic:{value:picture},tDepth:{value:depth},uCrop:{value:new T.Vector4(1,1,0,0)},uInvP:{value:new T.Matrix4()},uCam:{value:new T.Matrix4()},uPV:{value:new T.Matrix4()},uAspect:{value:1},uExpose:{value:1}}
  const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthTest:true,depthWrite:true,defines:{...(depth?{DEPTHMAP:'',GIVEWAY:''}:{}),...(flip?{FLIP:''}:{})},vertexShader:full,fragmentShader:`
precision highp float;
varying vec2 vUv;
uniform sampler2D tPic;uniform highp sampler2D tDepth;uniform mat4 uInvP,uCam,uPV;uniform vec4 uCrop;uniform float uAspect,uExpose;
${waterGLSL}
${roomGLSL}
${shade}
vec3 pic(vec2 uv){uv=clamp(uv,.001,.999);return light(texture2D(tPic,uv*uCrop.xy+uCrop.zw).rgb)*uExpose;}
vec3 place(vec2 uv,out vec3 dir){
  vec4 q=uInvP*vec4(uv*2.-1.,.5,1.);vec3 e=q.xyz/q.w;dir=mat3(uCam)*(e/-e.z);
  vec3 o=uCam[3].xyz;
  #ifdef DEPTHMAP
  vec2 at=clamp(uv,0.,1.)*uCrop.xy+uCrop.zw;return o+dir*texture2D(tDepth,vec2(at.x,1.-at.y)).r;
  #else
  return o+dir*boxHit(o,dir);
  #endif
}
void main(){
  vec3 o=uCam[3].xyz,d;vec2 uv=vUv;vec3 p=place(uv,d);vec3 rd=normalize(d);
  float h=edge(p),glass=lensAt(o,p).y;
  vec3 lens=lensAt(o,p);float under=lens.y<uLevel+wave(lens.xz).x?1.:0.;
  // 물낯에서 꺾인 빛: 위에서 내려다보면 물속의 방이 일렁인다
  float cross_=p.y<h&&under<.5?1.:0.;
  if(cross_>.5){
    float t=(glass-uLevel)/max(glass-p.y,1e-3);vec3 s=lens+(p-lens)*max(t,0.);vec3 w=wave(s.xz);
    float deep=min(h-p.y,1.);
    vec2 off=w.yz*vec2(1.,-.55)*(.05+.75*deep)*.34;
    vec3 d2;vec3 p2=place(uv+off,d2);
    if(p2.y<edge(p2)){uv+=off;p=p2;h=edge(p2);}
  }else if(under>.5)uv+=vec2(sin(vUv.y*17.+uTime*1.3),cos(vUv.x*14.+uTime*1.1))*.0011;
  // 창밖은 방의 물에 잠기지 않는다. 벽이 바다가 되면 함께 바다가 된다.
  float outside=smoothstep(-.12,-.3,wallIn(p));vec3 seen=p;if(outside>.5){p=o+rd*boxHit(o,rd);h=edge(p);}
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));if(dot(n,rd)>0.)n=-n;
  float wi=wallIn(p);
  if(p.y<.05)n=vec3(0,1,0);
  vec3 base=pic(uv);
  float below=smoothstep(.003,-.003,p.y-h);
  float day=mix(1.,.40,smoothstep(.2,2.6,uLevel))*mix(1.,.5,under*uShade);
  // 젖은 자리는 짙어지고 윤이 난다
  float band=smoothstep(.075,.0,p.y-h)*(1.-below)*step(.0,uLevel)*step(p.y,uLevel+.2);
  float wetF=uWet*uWetLeft*step(p.y,.05)*puddle(p.xz)*(1.-below);
  float wetW=uWet*smoothstep(.0,.6,p.y-h)*0.;
  base*=1.-.34*max(band,max(wetF,wetW));
  base*=1.-.10*below*smoothstep(0.,.02,uLevel);
  vec3 col=base*mix(1.,day,below)+base*lampOn(p,n,h)*mix(1.2,1.75,below)*(1.-outside);
  col*=mix(1.,.75+.25*day,1.-below);
  if(wetF>.01){ // 젖은 마루에 방이 비친다
    vec3 r=reflect(rd,normalize(vec3((vn(p.xz*9.)-.5)*.02,1.,(vn(p.zx*9.+3.)-.5)*.02)));
    vec3 q=p+r*boxHit(p+vec3(0,.01,0),r);vec4 c=uPV*vec4(q,1.);vec2 ru=c.xy/c.w*.5+.5;
    float in1=step(0.,c.w)*smoothstep(0.,.06,ru.x)*smoothstep(1.,.94,ru.x)*smoothstep(1.,.94,ru.y);
    float fr=.03+.97*pow(1.-max(-rd.y,0.),5.);
    col+=mix(vec3(.25),pic(ru),in1)*fr*wetF*1.1;
  }
  col+=vec3(.75,.88,.86)*rimLine(p,h)*(1.-smoothstep(.5,.9,n.y)*step(p.y,.05))*.42*(1.-outside)*step(.0,uLevel)*(1.-smoothstep(1.,8.,distance(o,p))*.6);
  float len=depthIn(o,p);vec3 tr=through(len);
  col=mix(col,vec3(dot(col,vec3(.3,.5,.2)))*vec3(.62,1.,1.26),.55*(1.-exp(-len*.4)));   // 노란 불빛도 깊어지면 푸르게 바랜다
  col=col*tr+sea(rd)*(1.-tr)*mix(.75,1.,under);
  // 렌즈를 지나는 물금
  float gate=o.y-uLevel;
  if(abs(gate)<.3&&uLens>0.){
    float ln=lens.y-uLevel-wave(lens.xz).x;
    float dark=exp(-pow((ln+.004)/.006,2.)),bri=exp(-pow((ln-.004)/.0022,2.));
    col=mix(col,col*.30+vec3(.004,.05,.07),dark*.85);col+=vec3(.55,.72,.72)*bri*.55;
  }
  float k=max(opened(p),outside*smoothstep(.05,.7,uOpen)*below);
  if(k>.996)discard;
  // 벽은 열리기 전에 먼저 어두워진다
  float gateW=1.-smoothstep(.10,.35,abs(dot(uGate.xy,p.xz)+uGate.z));
  float r=length(vec2(dot(p.xz-uGateAt,vec2(-uGate.y,uGate.x))*.8,p.y-1.2));
  col*=1.-.86*uShade*gateW*smoothstep(3.4,.6,r+fb(p.xy*1.3+uTime*.08)*.7)*below;
  col=mix(col,sea(rd),smoothstep(0.,.75,k)*.85);
  vec4 c=uPV*vec4(p,1.);
  gl_FragDepth=clamp(c.z/c.w*.5+.5,0.,.99999);
  gl_FragColor=vec4(show(col)+grain(gl_FragCoord.xy),1.-smoothstep(.35,1.,k));
}`})
  m.extensions={}
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),m);mesh.frustumCulled=false;mesh.renderOrder=5
  return {mesh,u,sync(camera){u.uInvP.value.copy(camera.projectionMatrixInverse);u.uCam.value.copy(camera.matrixWorld);u.uPV.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)}}
}
// ── 헤드셋: 진짜 방은 기기가 보여 주므로, 가릴 만큼과 더할 빛만 칠한다.
const shellVert=`
precision highp float;
attribute vec3 aN;varying vec3 vP,vN;varying float vU;
${waterGLSL}
void main(){vU=cameraPosition.y<uLevel+wave(cameraPosition.xz).x?1.:0.;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*aN);gl_Position=projectionMatrix*viewMatrix*w;}`
const shellFrag=pass=>`
precision highp float;
varying vec3 vP,vN;varying float vU;uniform float uThing;
${waterGLSL}
${roomGLSL}
${shade}
void main(){
  vec3 p=vP,n=normalize(vN),o=cameraPosition,rd=normalize(p-o);
  #ifdef OPEN
  float k=opened(p)*(uThing>.5?1.-smoothstep(.045,.075,wallIn(p)):1.);   // 물건은 벽에 납작하게 걸린 것만 벽과 함께 열린다
  #else
  float k=0.;
  #endif
  ${pass==='erase'?`
  if(k>.996)discard;
  gl_FragColor=vec4(0.,0.,0.,smoothstep(.35,1.,k));`:`
  if(k>.996)discard;
  float h=p.y>uLevel+.12?uLevel:edge(p),under=vU,below=smoothstep(.003,-.003,p.y-h);
  if(uLevel<-.029&&uWet<.01)discard;
  vec3 tr=through(depthIn(o,p));
  float hide=1.-dot(tr,vec3(.45,.4,.15));                       // 붉은빛이 먼저 가려진다
  float day=mix(.86,.40,smoothstep(.2,2.6,uLevel))*mix(1.,.6,under*uShade);
  float wetF=uWet>.01&&p.y<.05?uWet*uWetLeft*puddle(p.xz)*(1.-below):0.;
  float band=smoothstep(.075,0.,p.y-h)*(1.-below)*step(0.,uLevel);
  float keep=(1.-hide)*mix(1.,day,below)*(1.-max(wetF*.52,band*.3));
  vec3 glow_=lampOn(p,n,h)*tr*mix(.13,.27,below);                // 화면에 바로 더하는 빛
  vec3 add=(sea(rd)*1.35+vec3(.0,.058,.098)*uSun)*(1.-tr);
  add+=vec3(.75,.88,.86)*rimLine(p,h)*(1.-smoothstep(.5,.9,n.y)*step(p.y,.05))*.22*step(0.,uLevel);
  if(wetF>0.){float sheen=vn(p.xz*vec2(3.1,2.3)+rd.xz*2.);add+=vec3(.42,.45,.47)*wetF*(.05+.95*pow(1.-max(-rd.y,0.),4.))*(.55+.9*sheen);}
  float dark=1.,gateW=uThing>.5||uShade<.01?0.:1.-smoothstep(.10,.35,abs(dot(uGate.xy,p.xz)+uGate.z));
  if(gateW>0.){float r=length(vec2(dot(p.xz-uGateAt,vec2(-uGate.y,uGate.x))*.8,p.y-1.2));
  dark=1.-.86*uShade*gateW*smoothstep(3.4,.6,r+fb(p.xy*1.3+uTime*.08)*.7)*below;}
  keep*=dark;add*=dark;glow_*=dark;
  float q=smoothstep(0.,.75,k)*.85;keep*=1.-q;glow_*=1.-q;add=mix(add,sea(rd),q);
  float left=1.-smoothstep(.35,1.,k);
  gl_FragColor=vec4((show(add)+min(glow_,.5)+grain(gl_FragCoord.xy))*left,(1.-keep)*left);`}
}`
export function scannedRoom(){
  const group=new T.Group(),make=(thing)=>{
    const u={...water,...roomU,uThing:{value:thing?1:0}},same={uniforms:u,vertexShader:shellVert,transparent:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:thing?-1:0,polygonOffsetUnits:thing?-2:0}
    return [new T.ShaderMaterial({...same,defines:{OPEN:''},fragmentShader:shellFrag('erase'),blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcAlphaFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.SrcAlphaFactor,depthWrite:true}),
      new T.ShaderMaterial({...same,fragmentShader:shellFrag('add'),blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.ZeroFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.ZeroFactor,depthWrite:true}),
      new T.ShaderMaterial({...same,defines:{OPEN:''},fragmentShader:shellFrag('add'),blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,depthWrite:false})]
  }
  const shellM=make(false),thingM=make(true),meshes=[]
  const put=(g,mats,order)=>mats.map((m,i)=>{const x=new T.Mesh(g,m);x.frustumCulled=false;x.renderOrder=order+(i?2:0);x.userData.when=i===1?'shut':'open';group.add(x);meshes.push(x);return x})
  const clear=()=>{for(const m of meshes.splice(0)){group.remove(m);m.geometry.dispose()}}
  return {group,
    /** 벽이 닫혀 있을 때는 한 번만 칠한다. 가장 앞의 겹이 뒤를 덮는다. 열린 동안에만 비켜 줄 자리를 먼저 지운다. */
    phase(open){for(const m of meshes)m.visible=(m.userData.when==='open')===open},
    /** things: [{matrix, position:Float32Array, index}] */
    build(room){
      clear()
      const f=tidy(room.floor),H=room.height,pos=[],nor=[],idx=[]
      for(const w of wallsOf(f)){const s=pos.length/3;pos.push(w.a[0],0,w.a[1],w.b[0],0,w.b[1],w.b[0],H,w.b[1],w.a[0],H,w.a[1]);for(let i=0;i<4;i++)nor.push(w.n[0],0,w.n[1]);idx.push(s,s+1,s+2,s,s+2,s+3)}
      const tris=T.ShapeUtils.triangulateShape(f.map(p=>new T.Vector2(p[0],p[1])),[])
      for(const [y,n] of [[0,1],[H,-1]]){const s=pos.length/3;for(const [x,z] of f){pos.push(x,y,z);nor.push(0,n,0)}for(const t of tris)idx.push(...t.map(i=>i+s))}
      const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('aN',new T.Float32BufferAttribute(nor,3));g.setIndex(idx)
      put(g,shellM,5)
      for(const t of room.things||[]){
        let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(t.position,3));if(t.index)g.setIndex(Array.from(t.index))
        if(g.index)g=g.toNonIndexed();g.computeVertexNormals();g.setAttribute('aN',g.getAttribute('normal'));g.deleteAttribute('normal')
        for(const m of put(g,thingM,6)){m.matrixAutoUpdate=false;m.matrix.copy(t.matrix)}
      }
    }}
}
export function setRoom(room,gate){
  const f=tidy(room.floor),w=wallsOf(f);roomU.uBent.value=bent(f)?1:0
  roomU.uWallN.value=w.length;w.forEach((a,i)=>roomU.uWalls.value[i].set(a.n[0],a.n[1],a.d));f.forEach((p,i)=>roomU.uCorner.value[i].set(p[0],p[1]))
  roomU.uCeil.value=room.height;setGate(gate)
}
export function setGate(gate){
  roomU.uGate.value.set(gate.n[0],gate.n[1],gate.d,0);roomU.uGateAt.value.set((gate.a[0]+gate.b[0])/2,(gate.a[1]+gate.b[1])/2)
}
