// 거실만 한 고양이. 살갗 한 겹 위에 진짜 가닥이 심겨 있고, 쓰다듬은 길은 빗질 그림에 남아 털을 눕힌다.
import * as T from '../three.module.js'
import {clamp,mix} from '../logic/base.mjs'
import {KNOTS,Tail} from '../logic/tail.mjs'
import {Shape} from '../logic/shape.mjs'
import {places,scatter,scatterTail} from '../logic/scatter.mjs'
import {eyeGLSL,shared} from './fur.mjs'
import {unpack} from './unpack.mjs'
export const SIZE=2.4                 // 모형 한 단위가 몇 미터인가. 폭이 2.5미터쯤 된다
const COMB=256,BAND=64,hex=h=>new T.Color(h),V=()=>new T.Vector3(),W=()=>new T.Vector4()
export const quality={headset:{body:250000,tail:76000,near:.95,least:.055,wide:.00056},phone:{body:210000,tail:66000,near:1.3,least:.08,wide:.00060},screen:{body:780000,tail:340000,near:3.2,least:.25,wide:.00036}}
const grainGLSL=`vec3 lock=vec3(noise(rest*34.),noise(rest*34.+7.3),noise(rest*34.+19.1))-.5,fine=vec3(noise(rest*110.),noise(rest*110.+5.),noise(rest*110.+11.))-.5;`
const BALL='.0715'
const ball=/*glsl*/`
uniform int uSide;varying vec3 vP,vQ;
void main(){vec3 q=normalize(vQ),g=uSide==0?uGaze[0]:uGaze[1],r=normalize(cross(vec3(0,1,0),g)),up=cross(g,r),V=transpose(uHeadM)*(transpose(uNod)*normalize((uInv*vec4(cameraPosition,1.)).xyz-vP)),K=transpose(uHeadM)*(transpose(uNod)*uKeyDir);
 vec3 P=vec3(dot(q,r),dot(q,up),dot(q,g)),D=refract(-V,q,.72);D=vec3(dot(D,r),dot(D,up),dot(D,g));
 // 홍채는 가운데가 깊은 접시다. 눈동자는 그보다 더 깊다
 float t=max(0.,(P.z-.56)/max(.12,-D.z));vec3 h=P+D*t;float R=length(h.xy);h+=D*(.16*(1.-smoothstep(0.,.8,R)))/max(.3,-D.z);R=length(h.xy);
 float wide=smoothstep(.10,.75,uDark),a=atan(h.y,h.x),pup=length(vec2(h.x/mix(.13,.25,wide),h.y/mix(.44,.41,wide)))-1.;      // 어두워질수록 눈동자가 커지되 세로로 선 꼴은 남는다
 float ray=noise(vec3(cos(a)*7.,sin(a)*7.,R*2.5+float(uSide)*9.)),fine=noise(vec3(cos(a)*26.,sin(a)*26.,R*3.)),far=clamp(.55-dot(h.xy,vec2(dot(K,r),dot(K,up)))*.75,0.,1.);      // 빛이 든 맞은편이 환하게 고인다
 vec3 iris=mix(vec3(.30,.105,.012),vec3(1.15,.69,.13),smoothstep(.1,.95,far))*(.70+.42*ray+.24*fine);iris=mix(iris*vec3(.62,.44,.35),iris,smoothstep(0.,.42,pup));
 iris=mix(iris,vec3(.055,.018,.005),smoothstep(.62,.93,R));iris=mix(vec3(.030,.011,.004)*(1.-.75*smoothstep(-.05,-.7,pup)),iris,smoothstep(-.10,.14,pup));
 // 눈꺼풀이 드리운 그늘
 vec2 e=vec2((degrees(atan(q.x,q.z))*(uSide==0?-1.:1.)-9.5)/43.5,(degrees(asin(clamp(q.y,-1.,1.)))-3.)/41.),L=lids(clamp(e.x,-1.,1.),uLid);
 if(uLid<.45&&(e.y>L.y+.22+uLid*2.||e.y<L.x-.22-uLid*2.))discard;      // 거의 감은 눈꺼풀 밑의 눈알은 그리지 않는다. 살갗이 얇은 관자놀이로 비치지 않게
 float shade=(1.-.86*smoothstep(-.52,.04,e.y-L.y))*(1.-.60*smoothstep(-.22,.02,L.x-e.y))*(1.-.6*smoothstep(.72,1.02,abs(e.x)));
 float lit=clamp(dot(q,K)*.45+.55,0.,1.);vec3 c=iris*(uKey*lit*1.05+uSky*.75+vec3(.290,.235,.170)*uDark)*shade;
 // 겉의 젖은 빛: 창 하나와 그 되비침
 vec3 h2=reflect(-V,q),kr=normalize(cross(vec3(0,1,0),K)),ku=cross(K,kr);vec2 w=vec2(dot(h2,kr),dot(h2,ku));float win=smoothstep(.17,.09,abs(w.x))*smoothstep(.21,.12,abs(w.y))*step(0.,dot(h2,K))*(1.-.7*smoothstep(.02,.0,abs(w.x)));
 float fres=.03+.55*pow(1.-max(0.,dot(q,V)),4.),low=exp(-dot(w+vec2(.55,.75),w+vec2(.55,.75))*16.);
 c+=(uKey*win*(.50+2.0*uDark)+uKey*low*.07)*smoothstep(-.02,-.20,e.y-L.y)*smoothstep(.30,.55,dot(q,V))+(uSky*.35+uKey*.06)*fres*shade;
 gl_FragColor=vec4(show(c),1.);}`
let kept=null,coat=null
const fetchCat=()=>kept??=Promise.all([fetch(new URL('../assets/cat.bin',import.meta.url)).then(r=>{if(!r.ok)throw Error('cat');return r.arrayBuffer()}),fetch(new URL('../assets/cat.json',import.meta.url)).then(r=>r.json())]).then(([b,meta])=>({d:unpack(b),meta})).catch(e=>{kept=null;throw e})

export const warm=()=>fetchCat()
export async function makeCat(kind='screen'){
  const {d,meta}=await fetchCat();return new Cat(d,meta,quality[kind],kind)
}
class Cat{
  constructor(d,meta,q,kind){
    this.meta=meta;this.q=q;this.tail=new Tail(meta.tail);this.shape=new Shape(meta,this.tail);this.group=new T.Group();this.group.scale.setScalar(SIZE);this.size=SIZE
    const [X,Y,Z]=meta.head.axes,H=new T.Matrix3().set(X[0],Y[0],Z[0],X[1],Y[1],Z[1],X[2],Y[2],Z[2]);this.headM=H
    this.target=new T.WebGLRenderTarget(COMB,COMB+BAND,{type:T.HalfFloatType,depthBuffer:false,generateMipmaps:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter});this.spare=this.target.clone()
    const u=this.u={
      uAir:{value:W()},uNod:{value:new T.Matrix3()},uHeadM:{value:H},uNeck:{value:V().set(-.13,.13,.07)},uHold:{value:V()},uEarAt:{value:meta.ear.map(e=>V().fromArray(e.at))},uEar:{value:new T.Vector2()},
      uPress:{value:[W(),W(),W()]},uPressN:{value:[W(),W(),W()]},uGust:{value:W()},uKnot:{value:Array.from({length:KNOTS},W)},uTurn:{value:Array.from({length:KNOTS},W)},
      uInv:{value:new T.Matrix4()},uDark:{value:0},uLid:{value:0},uCream:{value:1-meta.cream/this.tail.length},uEyeAt:{value:meta.eye.at.map(e=>V().fromArray(e))},uGaze:{value:[V().set(0,0,1),V().set(0,0,1)]},
      uKeyDir:{value:V().set(.6,.6,.4)},uKey:{value:hex('#fff')},uLampAt:{value:V().set(-2,.7,-.5)},uLamp:{value:hex('#000')},uSky:{value:hex('#888')},uGround:{value:hex('#444')},uRim:{value:3.2},uSheen:{value:hex('#B9AEDB')},uFace:{value:V()},
      uComb:{value:this.target.texture},uNear:{value:q.near},uLeast:{value:q.least},uMost:{value:1},uSlim:{value:1},uWide:{value:q.wide},uPix:{value:.0008},uGrey:{value:0},uFur:{value:1}
    }
    const add=(m,order)=>{m.frustumCulled=false;m.renderOrder=order;this.group.add(m);return m}
    // 살갗
    const g=new T.BufferGeometry(),set=(n,a,k,norm)=>g.setAttribute(n,new T.BufferAttribute(a,k,norm))
    set('position',d.position,3);set('aN',d.normal,4,true);set('aF',d.flow,4,true);set('aPart',d.part,4,true);set('aShade',d.shade,4,true);set('uv',d.uv,2,true);g.setIndex(new T.BufferAttribute(d.index,1))
    const skin=/*glsl*/`
varying vec3 vP,vN,vF,vRest;varying vec4 vShade;varying vec2 vUv2;varying float vS;
`,skinV=isTail=>shared+skin+(isTail?'':eyeGLSL)+(isTail?`attribute vec2 aAlong;`:`attribute vec4 aN,aF,aPart,aShade;`)+`
void main(){vec3 p,n,f;
${isTail?`tail(aAlong.x,aAlong.y,p,n,f);vRest=vec3(aAlong.x*6.,aAlong.y,1.);vShade=vec4(0.);vS=aAlong.x;vUv2=vec2(aAlong.x,fract(aAlong.y/6.2831853)*${(BAND/(COMB+BAND)).toFixed(5)});`:`p=position;n=aN.xyz;f=aF.xyz;vRest=p;vec3 q0;int s0;vec2 e0=dot(p-uEyeAt[0],p-uEyeAt[0])<.02||dot(p-uEyeAt[1],p-uEyeAt[1])<.02?eyeAt(p,q0,s0):vec2(9.);body(p,n,f,aPart);p+=n*max(0.,plump(e0,uLid)*.8-.0040);vShade=aShade;      // 살갗의 세모는 커서 마루가 뭉툭하다. 털뿌리보다 조금 낮게 두어야 털을 덮지 않는다
 vS=0.;vUv2=vec2(uv.x,mix(${(BAND/(COMB+BAND)).toFixed(5)},1.,uv.y));`}
vP=p;vN=n;vF=f;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`
    const skinF=isTail=>shared+skin+eyeGLSL+`uniform float uGrey;uniform sampler2D uComb;
void main(){${isTail?``:`if(!gl_FrontFacing){gl_FragColor=vec4(show(vec3(.0010,.0008,.0013)),1.);return;}`}vec3 N=normalize(vN),V=normalize((uInv*vec4(cameraPosition,1.)).xyz-vP),F=normalize(vF);
${isTail?``:`vec3 q;int side;vec2 e=eyeAt(vRest,q,side);if(uLid>.01&&e.y<8.&&abs(e.x)<1.){vec2 L=lids(e.x,uLid);if(e.y>L.x&&e.y<L.y)discard;}`}      // 뜬 눈의 자리는 비우고 그 안의 눈알을 보인다
float ao=${isTail?`mix(.25,1.,smoothstep(-.35,.7,N.y))`:`mix(vShade.y,vShade.x,uAir.w)`};
if(uGrey>.5){float k=.25+.75*clamp(dot(N,uKeyDir)*.5+.5,0.,1.);vec3 c=vec3(.33)*k*(.3+.7*ao);${isTail?`if(vS>uCream)c*=2.;`:`if(e.y<8.&&abs(e.x)<1.&&abs(e.y-lids(e.x,uLid).x)<.05)c*=.1;`}gl_FragColor=vec4(show(c),1.);return;}
float a=noise(vRest*vec3(60.)),b=noise(vRest*vec3(260.));vec3 base=vec3(.010,.0088,.026)*(.6+.5*a+.5*b);
${isTail?`float w=smoothstep(-.012,.012,vS-uCream+(b-.5)*.03);base=mix(base,vec3(.42,.35,.26)*(.6+.5*b),w);`:``}
vec3 c=light(vP,F,N,V,base,${isTail?`ao*mix(ao,1.15,w)`:`ao*ao`},.2,.25);
${isTail?``:`if(e.y<8.&&abs(e.x)<1.06){vec2 L=lids(e.x,uLid);float d=min(abs(e.y-L.x),abs(e.y-L.y)),in1=smoothstep(1.06,.96,abs(e.x));c=mix(c,vec3(.0035,.0028,.005)*(1.-.85*uDark),smoothstep(.095,.040,d)*in1);}`}
gl_FragColor=vec4(show(c),1.);}`
    const mat=(vs,fs)=>new T.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,toneMapped:false})
    this.skin=add(new T.Mesh(g,mat(skinV(false),skinF(false))),10);this.skin.material.side=T.DoubleSide
    const tg=new T.BufferGeometry(),rows=120,cols=22,al=[],ix=[];for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const s=i<rows-14?i/(rows-14)*.955:.955+.045*Math.sin((i-rows+14)/14*Math.PI/2);al.push(s,j/cols*Math.PI*2);if(i<rows&&j<cols){const a=i*(cols+1)+j,b=a+cols+1;ix.push(a,a+1,b,a+1,b+1,b)}}
    tg.setAttribute('aAlong',new T.Float32BufferAttribute(al,2));tg.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(al.length/2*3),3));tg.setIndex(ix)
    this.tube=add(new T.Mesh(tg,mat(skinV(true),skinF(true))),10);this.tube.material.side=T.DoubleSide
    // 눈알: 젖은 유리알. 겉에서 꺾인 눈길이 안쪽에 오목하게 앉은 홍채에 닿는다
    this.balls=[0,1].map(k=>{const b=add(new T.Mesh(new T.SphereGeometry(1,64,40),new T.ShaderMaterial({uniforms:{...u,uSide:{value:k}},toneMapped:false,vertexShader:shared+eyeGLSL+`uniform int uSide;varying vec3 vP,vQ;void main(){vec3 at=uSide==0?uEyeAt[0]:uEyeAt[1],p=at+uHeadM*position*${BALL};vQ=position;p=held(p);vP=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,fragmentShader:shared+eyeGLSL+ball})),9);b.visible=false;return b})
    // 가닥
    const strand=isTail=>shared+(isTail?'':eyeGLSL)+`
#ifdef BAKED_GRAIN
uniform int uStart;uniform sampler2D uLock,uFine;
#endif
uniform sampler2D uComb;uniform float uNear,uLeast,uMost,uSlim,uWide,uPix,uCount,uFur;
${isTail?`attribute vec4 aAlong;`:`attribute vec3 aRoot;attribute vec4 aN,aF,aPart,aShade;attribute vec2 aUv;`}
varying vec3 vC;
void main(){
 vec3 p,n,f,rest;float r1,r2,ln,ao,face=0.,cream=0.;vec2 at;
${isTail?`tail(aAlong.x,aAlong.y,p,n,f);r1=aAlong.z;r2=aAlong.w;rest=vec3(aAlong.x*3.,cos(aAlong.y)*.2,sin(aAlong.y)*.2);ln=.92;ao=mix(.22,1.,smoothstep(-.5,.6,n.y));at=vec2(aAlong.x,aAlong.y/6.2831853*${(BAND/(COMB+BAND)).toFixed(5)});cream=smoothstep(-.004,.004,aAlong.x-uCream+r1*.022+(noise(rest*22.)-.5)*.03);ln*=(1.+.35*cream)*(1.-.50*smoothstep(.972,1.,aAlong.x));`
:`p=aRoot;n=normalize(aN.xyz);f=normalize(aF.xyz);rest=p;r1=aN.w;r2=aF.w;ln=aPart.w;face=aShade.z;ao=mix(aShade.y,aShade.x,uAir.w);at=vec2(aUv.x,mix(${(BAND/(COMB+BAND)).toFixed(5)},1.,aUv.y));
 body(p,n,f,aPart);if(aShade.w>.5){vec3 q;int side;vec2 e=eyeAt(aRoot,q,side);if(e.y<8.&&abs(e.x)<1.5){vec2 L=lids(clamp(e.x,-1.,1.),uLid);float out2=length(vec2(max(0.,abs(e.x)-.97)*1.1,max(0.,max(L.x-e.y,e.y-L.y))));p+=n*plump(e,uLid);ln*=out2<.04?0.:mix(.30,1.,smoothstep(.04,.60,out2));}}`}
 vec3 eye=(uInv*vec4(cameraPosition,1.)).xyz,view=eye-p;float far=length(view);view/=far;
 float rank=(float(gl_InstanceID)+.5)/uCount,keep=clamp(pow(uNear/(far*${SIZE.toFixed(2)}),1.35),uLeast,uMost)${isTail?`*uSlim`:``},grow=1.-smoothstep(keep*.86,keep,rank*.999);
 // 길이 .0205 × 최대 무늬 배율 1.445 × (방향 1 + 휨 1.29) < .071. 뿌리 띄움과 양옆 폭까지 감싼다.
 // 각 눈의 투영 행렬로 가닥 전체가 화면 밖일 때만 결, 빗질, 조명을 건너뛴다.
 mat4 clip=projectionMatrix*modelViewMatrix;vec4 root=clip*vec4(p,1.);
 mat4 plane=transpose(clip);
 float bound=.0005+.071*ln*grow*uFur+max(uWide*1.31*pow(keep,-.88),uPix*far*.50);
 vec2 margin=bound*(vec2(length(plane[0].xyz),length(plane[1].xyz))+length(plane[3].xyz));
 if(grow<=0.||ln==0.||any(greaterThan(abs(root.xy),root.ww+margin))){vC=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);return;}
 // 뭉친 결: 이웃한 가닥이 같은 쪽으로 조금씩 기운다
 #ifdef BAKED_GRAIN
 int id=gl_InstanceID+uStart;ivec2 qGrain=ivec2(id%2048,id/2048);
 vec3 lock=texelFetch(uLock,qGrain,0).xyz,fine=texelFetch(uFine,qGrain,0).xyz;
#else
 ${grainGLSL}
#endif
 vec4 comb=texture2D(uComb,at);
 ${isTail?`vec3 around=cross(f,n);vec3 way=comb.x*f+comb.y*around;`:`vec3 way=comb.xyz;`}
 way-=n*dot(way,n);float laid=min(1.,length(way));
 vec3 F=normalize(f*(1.-laid*.92)+way*1.25+(lock*.50+fine*.40)*(1.-.6*laid));
 float up=mix(.52,.20,laid)*(1.-.45*face)+r1*.13+lock.y*.25;up*=1.-.75*clamp(comb.w,0.,1.);
 if(uGust.w>0.){vec3 w=p-uGust.xyz;float d=length(w);w/=d;float g=uGust.w*exp(-d*d*42.)*(.65+.35*sin(d*60.-uAir.z*9.+lock.x*4.));F=normalize(F+(w-n*dot(w,n))*g*2.6);up*=1.-.7*g;}
 F-=n*dot(F,n);F=normalize(F);
 float L=.0205*ln*(1.+.32*r2+.25*lock.z)*grow*uFur,row=position.y;
 vec3 d0=normalize(F+n*max(.06,up)),bend=(F*.55-n*(.42*up+.10)+vec3(0.,-.07,0.)+fine*.28)*L;
 vec3 c=p+n*.0004+d0*L*row+bend*row*row,Tg=normalize(d0*L+2.*bend*row+1e-6*f);
 float w0=uWide*${SIZE===2.4?'1.':'1.'}*(1.-.35*face)*(1.+.3*r1)*pow(keep,-.88)*(1.-.42*cream);w0=max(w0,uPix*far*mix(.50,.42,cream))*smoothstep(0.,.25,grow)*step(.0001,ln);
 vec3 side=normalize(cross(Tg,eye-c)+1e-6);c+=side*position.x*w0*(1.-row*row*.55);
 vec3 N=normalize(n+F*.35+side*position.x*.35+lock*.5),V2=normalize(eye-c);
 float tone=.80+.36*r2+.26*(lock.x+lock.y)+.34*fine.x;
 vec3 base=mix(vec3(.0125,.0120,.0290),vec3(.034,.033,.070),clamp(tone-.35,0.,1.))*mix(.30,1.05,row);
 base=mix(base,vec3(.80,.70,.555)*mix(.50,1.,row)*(.86+.12*r2+.22*(lock.x+lock.y)),cream);
 vC=light(p,Tg,N,V2,base,ao*mix(.45,1.,row),row,mix(.42,1.,row)*(1.-.35*cream));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(c,1.);
}`
    const blade=new Float32Array([-1,0,0,1,0,0,-1,.5,0,1,.5,0,0,1,0]),bi=[0,1,2,1,3,2,2,3,4],fs='precision highp float;'+shared.slice(shared.indexOf('vec3 show'))+'varying vec3 vC;void main(){gl_FragColor=vec4(show(vC),1.);}'
    const make=(o,isTail)=>{
      const b=new T.InstancedBufferGeometry();b.setAttribute('position',new T.BufferAttribute(blade,3));b.setIndex(bi);const ins=(n,a,k,norm)=>b.setAttribute(n,new T.InstancedBufferAttribute(a,k,norm))
      if(isTail)ins('aAlong',o.along,4);else{ins('aRoot',o.root,3);ins('aN',o.normal,4,true);ins('aF',o.flow,4,true);ins('aPart',o.part,4,true);ins('aShade',o.shade,4,true);ins('aUv',o.uv,2,true)}
      b.instanceCount=o.count;const m=mat(isTail?this.tailV:this.bodyV,fs);m.uniforms={...u,uCount:{value:o.count}};m.side=T.DoubleSide
      let head=0;if(!isTail){for(let i=0;i<o.part.length;i+=4)head+=o.part[i];head/=o.part.length/4*255}
      const mesh=add(new T.Mesh(b,m),11);mesh.frustumCulled=true
      if(!isTail)b.boundingSphere=new T.Sphere(V().fromArray(o.mid),o.far+.09);else b.boundingSphere=new T.Sphere(V(),.3)
      return {mesh,...o,isTail,head}
    }
    this.bodyV=strand(false);this.tailV=strand(true)
    // 한 기기에서 되풀이할 때 바뀌지 않는 뿌리와 살갗 좌표만 남긴다. 손자국과 GPU 자원은 매번 새로 만든다.
    if(coat?.q!==q)coat={q,body:scatter(d,meta,q.body),tail:scatterTail(q.tail,1-meta.cream/this.tail.length),skin:places(d,COMB)}
    this.tufts=[...coat.body.map(o=>make(o,false)),...coat.tail.map(o=>make(o,true))]
    // 빗질 그림: 손이 지난 토막을 붓질하고, 천천히 되돌린다
    const at=new T.DataTexture(coat.skin,COMB,COMB,T.RGBAFormat,T.FloatType);at.minFilter=at.magFilter=T.NearestFilter;at.needsUpdate=true;this.at=at
    this.brush=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{...u,uWas:{value:null},uAt:{value:at},uFrom:{value:[W(),W(),W(),W()]},uTo:{value:[W(),W(),W(),W()]},uBack:{value:new T.Vector2(1,1)}},depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:shared+`uniform sampler2D uWas,uAt;uniform vec4 uFrom[4],uTo[4];uniform vec2 uBack;varying vec2 v;
void main(){vec4 c=texture2D(uWas,v);c.xyz*=uBack.x;c.w*=uBack.y;if(uFrom[0].w<=0.&&uFrom[1].w<=0.&&uFrom[2].w<=0.&&uFrom[3].w<=0.){gl_FragColor=c;return;}float line=${(BAND/(COMB+BAND)).toFixed(5)};vec3 p,n,f;bool t=v.y<line;
if(t)tail(v.x,v.y/line*6.2831853,p,n,f);else{vec4 q=texture2D(uAt,vec2(v.x,(v.y-line)/(1.-line)));if(q.w<.5){gl_FragColor=vec4(0.);return;}p=q.xyz;}
for(int i=0;i<4;i++){float r=uFrom[i].w;if(r<=0.)continue;vec3 a=uFrom[i].xyz,b=uTo[i].xyz-a;float l=length(b),k=l>1e-5?clamp(dot(p-a,b)/(l*l),0.,1.):0.,d=distance(p,a+b*k),w=smoothstep(r,r*.35,d);
 c.w=max(c.w,w*uTo[i].w);if(l>.0004){vec3 way=b/l;if(t)way=vec3(dot(way,f),dot(way,cross(f,n)),0.);c.xyz=mix(c.xyz,way,w*min(1.,l/(r*.45)));}}
gl_FragColor=c;}`}));this.brush.frustumCulled=false
    this.stage=new T.Scene();this.stage.add(this.brush);this.flat=new T.Camera()
    // 바닥: 몸이 누른 그늘은 구워 두었고, 꼬리의 그늘은 마디에서 잰다
    const [FG,FW]=meta.floor,shade=new T.DataTexture(d.floor,FG,FG,T.RedFormat,T.UnsignedByteType);shade.minFilter=shade.magFilter=T.LinearFilter;shade.needsUpdate=true;this.shade=shade
    this.floor=new T.Mesh(new T.PlaneGeometry(2.6,2.6).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{...u,uShade:{value:shade},uHere:{value:1},uWarm:{value:0},uGloss:{value:kind==='screen'?1:0}},transparent:true,depthWrite:false,premultipliedAlpha:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
      vertexShader:'varying vec3 v,vE;void main(){v=position;vE=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:shared+`uniform sampler2D uShade;uniform float uHere,uWarm,uGloss;varying vec3 v,vE;
// 윤이 나는 마루에 비친 몸. 겉모양을 덩어리 몇 개로 보고, 멀리 비칠수록 흐리게 번진다
float blob(vec3 o,vec3 d,vec3 r,float s0){o/=r;d/=r;float t=-dot(o,d)/dot(d,d);if(t<=0.)return 0.;float s=s0+.55*t;return smoothstep(1.+s,1.-s,length(o+d*t));}
void main(){vec2 q=v.xz/${FW.toFixed(2)}+.5;float s=1.;vec2 e=smoothstep(vec2(0.),vec2(.08),q)*smoothstep(vec2(1.),vec2(.92),q);s=mix(1.,texture2D(uShade,q).r,e.x*e.y);
float t=1.;for(int i=1;i<${KNOTS};i+=2){vec4 k=uKnot[i];float d=distance(v.xz,k.xz),r=k.w,h=max(0.,k.y-r);float a=r*r/(d*d+h*h*1.6+r*r*.55);t*=1.-.30*clamp(a-.10,0.,1.)*smoothstep(.45,.05,h);}
float dark=1.-pow(s,1.25)*t;dark*=uHere*.88;
// 떠난 자리에는 그늘 대신 품의 온기만 옅게 남는다
vec3 warm=vec3(0.);if(uWarm>0.){float h=0.;for(int i=0;i<9;i++){vec2 o=vec2(float(i%3)-1.,float(i/3)-1.)*.042;h+=1.-texture2D(uShade,q+o).r;}h*=e.x*e.y/9.;warm=vec3(.016,.0075,.003)*h*h*uWarm;}
vec4 o=vec4(show(warm)*step(.0001,uWarm),dark);
if(uGloss*uHere>0.){vec3 V=normalize(v-vE),r=vec3(V.x,-V.y,V.z);float f=(.17+.70*pow(1.-max(0.,-V.y),4.))*uGloss*uHere,b=0.,w=0.;
 ${[...meta.lumps.map(l=>[l.at,l.r]),[meta.head.at,meta.skull]].map(([a,r])=>`b=max(b,blob(v-vec3(${a.map(x=>x.toFixed(3))}),r,vec3(${r.map(x=>x.toFixed(3))}),.14));`).join('')}
 for(int i=1;i<${KNOTS};i+=2){vec4 k=uKnot[i];float h=blob(v-k.xyz,r,vec3(k.w*1.1),.62);if(float(i)>float(${KNOTS})*${(1-meta.cream/this.tail.length).toFixed(3)})w=1.-(1.-w)*(1.-h*.62);else b=max(b,h);}
 vec3 c=uSky*.9+uKey*.16+uLamp*.10;c=mix(c*vec3(.055,.048,.105),c*vec3(.62,.56,.50),w);float a=f*max(b,w);o=vec4(mix(o.rgb,show(c),a),o.a+(1.-o.a)*a);}
gl_FragColor=o;}`}))
    this.floor.position.y=.0012;this.floor.renderOrder=-20;this.group.add(this.floor)
    this.knots()
  }
  knots(){this.tail.now.forEach((p,i)=>{this.u.uKnot.value[i].set(...p,this.tail.radius[i]);this.u.uTurn.value[i].fromArray(this.tail.quat,i*4)})}
  toModel(p,o=V()){return this.group.worldToLocal(o.copy(p))}
  /** 몸의 값을 한 번에 넣는다 */
  pose({breath=0,sigh=0,time=0,rise=0,lift=0,wrap=0,sway=0,nod=[0,0,0],ears=[0,0],lid=0,look=null}){
    const u=this.u;u.uAir.value.set(breath,sigh,time,Math.max(lift,wrap));u.uEar.value.set(...ears);u.uLid.value=lid;for(const b of this.balls)b.visible=lid>.01&&this.skin.visible
    this.turn(nod,rise,sigh);this.tail.set(lift,wrap,sway,time);this.knots()
    if(look)for(let k=0;k<2;k++){ // 눈마다 따로 손님을 본다. 큰 얼굴에서 두 눈을 나란히 두면 바깥으로 벌어져 보인다
      const e=u.uEyeAt.value[k],q=vec.copy(look).sub(u.uNeck.value).sub(u.uHold.value).applyMatrix3(inv.copy(u.uNod.value).transpose()).add(u.uNeck.value).sub(e).applyMatrix3(inv.copy(this.headM).transpose()).normalize()
      q.x=clamp(q.x,-.42,.42);q.y=clamp(q.y,-.26,.16);q.z=Math.max(q.z,.6);u.uGaze.value[k].copy(q.normalize())
    }
  }
  /** 고개만 돌리고 든다. rise는 든 정도, nod는 끄덕임, 돌아봄, 갸웃 */
  turn(nod,rise=0,sigh=0){
    const u=this.u;const [a,b,c]=nod;tmp.makeRotationFromEuler(eul.set(a,b,c,'YXZ'));const H=this.headM;rot.setFromMatrix4(tmp);u.uNod.value.copy(H).multiply(rot).multiply(inv.copy(H).transpose())
    // 목이 아니라 머리 가운데를 축으로 돌아본다. 목을 축으로 돌면 얼굴이 손님에게 밀려든다
    vec.fromArray(this.meta.head.at).sub(u.uNeck.value);vec2.copy(vec).applyMatrix3(u.uNod.value);u.uHold.value.copy(vec).sub(vec2).multiplyScalar(.8*rise);u.uHold.value.y+=.0085*sigh+.055*rise;u.uHold.value.z+=.03*rise;this.shape.turn=rise>.001?{m:u.uNod.value.elements.slice(),neck:u.uNeck.value.toArray(),hold:u.uHold.value.toArray()}:null
  }
  /** 손이나 머리가 누른 자리. [{at,normal,depth,wide}] 모두 모형 좌표 */
  press(list){for(let i=0;i<3;i++){const h=list[i],a=this.u.uPress.value[i],n=this.u.uPressN.value[i];if(!h){n.w=0;continue}a.set(h.at[0],h.at[1],h.at[2],h.wide);n.set(h.normal[0],h.normal[1],h.normal[2],h.depth)}}
  /** 손이 지난 길. [{from,to,wide,weight}] */
  comb(renderer,list,dt){
    // 첫 손길 전에는 빈 그림 한 장이면 된다. 손을 뗀 뒤에는 결이 계속 풀려야 한다.
    if(list.length)this.brushed=true
    else if(this.combReady&&!this.brushed)return
    const b=this.brush.material.uniforms;for(let i=0;i<4;i++){const s=list[i];if(!s){b.uFrom.value[i].w=0;continue}b.uFrom.value[i].set(...s.from,s.wide);b.uTo.value[i].set(...s.to,s.weight??1)}
    b.uBack.value.set(Math.exp(-dt/38),Math.exp(-dt/.5));b.uWas.value=this.target.texture
    const was=renderer.getRenderTarget(),xr=renderer.xr.enabled;renderer.xr.enabled=false;renderer.setRenderTarget(this.spare);renderer.render(this.stage,this.flat);renderer.setRenderTarget(was);renderer.xr.enabled=xr
    ;[this.target,this.spare]=[this.spare,this.target];this.u.uComb.value=this.target.texture;this.combReady=true
  }
  /** 기기가 힘에 부치면 가닥을 덜 그리고 그만큼 굵게 한다. 그리는 수와 굵기가 같은 값을 봐야 성겨 보이지 않는다 */
  /** 기기가 버거우면 가닥을 줄인다. 촘촘한 꼬리는 그만큼 더 덜어 낸다 */
  thin(k){this.near=this.q.near*k;this.u.uSlim.value=.45+.55*k;this.u.uNear.value=this.near;this.u.uMost.value=clamp(k*2.2,.22,1);this.u.uLeast.value=Math.min(this.q.least*Math.max(.4,Math.sqrt(k)),this.u.uMost.value)}
  /** 보이는 묶음과 가닥 수를 정한다. eye는 머리의 자리(세계), pix는 화소 하나의 각 */
  sort(eye,pix){
    this.group.updateMatrixWorld(true);this.u.uInv.value.copy(this.group.matrixWorld).invert();this.u.uPix.value=pix
    const e=this.toModel(eye,vec),q=this.q;let drawn=0
    for(const t of this.tufts){
      const g=t.mesh.geometry;if(t.isTail){const s=g.boundingSphere,a=Math.floor(t.from*(KNOTS-1)),b=Math.ceil(t.to*(KNOTS-1)),A=this.tail.now[a],B=this.tail.now[b],M=this.tail.now[a+b>>1];s.center.set((A[0]+B[0]+M[0])/3,(A[1]+B[1]+M[1])/3,(A[2]+B[2]+M[2])/3);s.radius=.24}
      const s=g.boundingSphere;let face=t.face;if(t.head>.02){ // 돌린 고개를 따라 묶음의 자리와 앞도 돈다
        const turned=vec2.fromArray(t.mid).sub(this.u.uNeck.value).applyMatrix3(this.u.uNod.value).add(this.u.uNeck.value).add(this.u.uHold.value);s.center.fromArray(t.mid).lerp(turned,t.head);s.radius=t.far+.09+.10*(1-Math.abs(2*t.head-1))*this.u.uHold.value.length()/.1;face=vec3.fromArray(t.face).applyMatrix3(this.u.uNod.value).lerp(vec4.fromArray(t.face),1-t.head).toArray()}
      const d=s.center.distanceTo(e),close=Math.max(.02,d-s.radius)*SIZE,keep=clamp(Math.pow((this.near??q.near)/close,1.35),this.u.uLeast.value,this.u.uMost.value)*(t.isTail?this.u.uSlim.value:1)
      let show=this.u.uFur.value>0
      if(show&&!t.isTail&&d>s.radius){const cos=(face[0]*(e.x-s.center.x)+face[1]*(e.y-s.center.y)+face[2]*(e.z-s.center.z))/d,ang=Math.acos(clamp(cos,-1,1))-Math.asin(Math.min(1,s.radius/d));if(ang>t.cone+Math.PI/2+.38)show=false}
      t.mesh.visible=show;g.instanceCount=Math.ceil(t.count*keep);if(show)drawn+=g.instanceCount
    }
    this.drawn=drawn;return drawn
  }
  // 뿌리에 고정된 무늬 여섯 값만 한 번 계산한다. 결의 방향, 빗질, 바람, 빛은 매 장 다시 그린다.
  bakeGrain(gpu){
    this.grain?.dispose();this.grain=null
    for(const {mesh:{material:m}} of this.tufts)if(m.defines.BAKED_GRAIN){
      delete m.defines.BAKED_GRAIN;delete m.uniforms.uLock;delete m.uniforms.uFine;delete m.uniforms.uStart;m.needsUpdate=true
    }
    const gl=gpu.getContext?.()
    if(this.q!==quality.screen||!gl?.getExtension?.('EXT_color_buffer_float'))return
    const height=Math.ceil(this.tufts.reduce((n,t)=>n+t.count,0)/2048),scene=new T.Scene(),was=gpu.getRenderTarget()
    const rt=new T.WebGLRenderTarget(2048,height,{count:2,type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false})
    try{
      gpu.setRenderTarget(rt)
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return
      let start=0
      for(const t of this.tufts){
        const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(t.along||t.root,t.isTail?4:3))
        const mat=new T.ShaderMaterial({uniforms:{uStart:{value:start}},depthTest:false,depthWrite:false,
          vertexShader:shared+`uniform int uStart;varying vec3 l,f;void main(){
            int i=gl_VertexID+uStart;vec3 rest=${t.isTail?'vec3(position.x*3.,cos(position.y)*.2,sin(position.y)*.2)':'position'};
            ${grainGLSL}
            l=lock;f=fine;gl_PointSize=1.;gl_Position=vec4((vec2(i%2048,i/2048)+.5)*2./vec2(2048.,${height}.0)-1.,0.,1.);
          }`,fragmentShader:`layout(location=1) out highp vec4 other;varying vec3 l,f;void main(){gl_FragColor=vec4(l,1.);other=vec4(f,1.);}`})
        const points=new T.Points(g,mat);points.frustumCulled=false;scene.add(points);start+=t.count
      }
      gpu.render(scene,new T.Camera())
      for(const [i,t] of this.tufts.entries()){
        const m=t.mesh.material
        Object.assign(m.uniforms,{uStart:scene.children[i].material.uniforms.uStart,uLock:{value:rt.textures[0]},uFine:{value:rt.textures[1]}})
        m.defines.BAKED_GRAIN=1;m.needsUpdate=true
      }
      this.grain=rt
    }catch(e){console.warn(e)}finally{
      gpu.setRenderTarget(was);if(!this.grain)rt.dispose()
      for(const o of scene.children){o.geometry.dispose();o.material.dispose()}
    }
  }
  dispose(){this.grain?.dispose();this.group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});this.target.dispose();this.spare.dispose();this.at.dispose();this.shade.dispose();this.brush.geometry.dispose();this.brush.material.dispose()}
}
const tmp=new T.Matrix4(),rot=new T.Matrix3(),inv=new T.Matrix3(),eul=new T.Euler(),vec=V(),vec2=V(),vec3=V(),vec4=V()
