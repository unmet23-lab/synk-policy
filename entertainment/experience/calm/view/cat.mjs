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
export const quality={headset:{body:250000,tail:42000,near:.95,least:.055,wide:.00056},phone:{body:210000,tail:36000,near:1.3,least:.08,wide:.00060},screen:{body:780000,tail:120000,near:3.2,least:.25,wide:.00036}}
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
      uAir:{value:W()},uNod:{value:new T.Matrix3()},uHeadM:{value:H},uNeck:{value:V().set(-.13,.13,.07)},uEarAt:{value:meta.ear.map(e=>V().fromArray(e.at))},uEar:{value:new T.Vector2()},
      uPress:{value:[W(),W(),W()]},uPressN:{value:[W(),W(),W()]},uGust:{value:W()},uKnot:{value:Array.from({length:KNOTS},W)},uTurn:{value:Array.from({length:KNOTS},W)},
      uInv:{value:new T.Matrix4()},uDark:{value:0},uLid:{value:0},uCream:{value:1-meta.cream/this.tail.length},uEyeAt:{value:meta.eye.at.map(e=>V().fromArray(e))},uGaze:{value:[V().set(0,0,1),V().set(0,0,1)]},
      uKeyDir:{value:V().set(.6,.6,.4)},uKey:{value:hex('#fff')},uLampAt:{value:V().set(-2,.7,-.5)},uLamp:{value:hex('#000')},uSky:{value:hex('#888')},uGround:{value:hex('#444')},uSheen:{value:hex('#B9AEDB')},uFace:{value:V()},
      uComb:{value:this.target.texture},uNear:{value:q.near},uLeast:{value:q.least},uMost:{value:1},uWide:{value:q.wide},uPix:{value:.0008},uGrey:{value:0},uFur:{value:1}
    }
    const add=(m,order)=>{m.frustumCulled=false;m.renderOrder=order;this.group.add(m);return m}
    // 살갗
    const g=new T.BufferGeometry(),set=(n,a,k,norm)=>g.setAttribute(n,new T.BufferAttribute(a,k,norm))
    set('position',d.position,3);set('aN',d.normal,4,true);set('aF',d.flow,4,true);set('aPart',d.part,4,true);set('aShade',d.shade,4,true);set('uv',d.uv,2,true);g.setIndex(new T.BufferAttribute(d.index,1))
    const skin=/*glsl*/`
varying vec3 vP,vN,vF,vRest;varying vec4 vShade;varying vec2 vUv2;varying float vS;
`,skinV=isTail=>shared+skin+(isTail?`attribute vec2 aAlong;`:`attribute vec4 aN,aF,aPart,aShade;`)+`
void main(){vec3 p,n,f;
${isTail?`tail(aAlong.x,aAlong.y,p,n,f);vRest=vec3(aAlong.x*6.,aAlong.y,1.);vShade=vec4(0.);vS=aAlong.x;vUv2=vec2(aAlong.x,fract(aAlong.y/6.2831853)*${(BAND/(COMB+BAND)).toFixed(5)});`:`p=position;n=aN.xyz;f=aF.xyz;vRest=p;body(p,n,f,aPart);vShade=aShade;vS=0.;vUv2=vec2(uv.x,mix(${(BAND/(COMB+BAND)).toFixed(5)},1.,uv.y));`}
vP=p;vN=n;vF=f;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`
    const skinF=isTail=>shared+skin+eyeGLSL+`uniform float uGrey;uniform sampler2D uComb;
void main(){vec3 N=normalize(vN),V=normalize((uInv*vec4(cameraPosition,1.)).xyz-vP),F=normalize(vF);
float ao=${isTail?`mix(.25,1.,smoothstep(-.35,.7,N.y))`:`mix(vShade.y,vShade.x,uAir.w)`};
if(uGrey>.5){float k=.25+.75*clamp(dot(N,uKeyDir)*.5+.5,0.,1.);vec3 c=vec3(.33)*k*(.3+.7*ao);${isTail?`if(vS>uCream)c*=2.;`:`vec3 q;int j;float e=eyeAt(vRest,q,j);if(abs(e)<.05)c*=.1;`}gl_FragColor=vec4(show(c),1.);return;}
float a=noise(vRest*vec3(60.)),b=noise(vRest*vec3(260.));vec3 base=vec3(.010,.0088,.026)*(.6+.5*a+.5*b);
${isTail?`float w=smoothstep(-.012,.012,vS-uCream+(b-.5)*.03);base=mix(base,vec3(.42,.35,.26)*(.6+.5*b),w);`:``}
vec3 c=light(vP,F,N,V,base,ao*ao,.2,.25);
${isTail?``:`vec3 q;int side;float e=eyeAt(vRest,q,side);
 if(e>-.09&&e<1.02){float line=smoothstep(.115,.045,abs(e)),lash=smoothstep(.10,.03,abs(e-uLid))*step(.02,uLid);
  vec3 seam=vec3(.0035,.0028,.005)*(1.-.85*uDark);c=mix(c,seam,line);
  if(e>0.&&e<uLid){vec3 g=uGaze[side],r=normalize(cross(vec3(0,1,0),g)),up=cross(g,r);float x=dot(q,r),y=dot(q,up),R=length(vec2(x,y)),wide=smoothstep(.10,.75,uDark),slit=length(vec2(x/mix(.115,.37,wide),y/mix(.60,.41,wide)))-1.;   // 어두워질수록 눈동자가 둥글게 커진다
   float ray=noise(vec3(atan(y,x)*7.,R*3.,float(side)*9.)),down=clamp(.62-.55*y+.2*x,0.,1.);
   vec3 iris=mix(vec3(.10,.035,.006),vec3(.80,.42,.05),down)*(.72+.6*ray);iris=mix(iris,vec3(.12,.04,.008),smoothstep(.72,.90,R));
   iris=mix(vec3(.012,.005,.003),iris,smoothstep(-.05,.10,slit));
   vec3 n2=normalize(uHeadM*q),h=reflect(-V,n2);float gl=pow(max(0.,dot(h,uKeyDir)),180.),dot1=.42*smoothstep(.075,.02,length(vec2(x-.15,y+.17)));
   iris*=(.16+1.1*(uKey*clamp(dot(n2,uKeyDir)*.5+.5,0.,1.)+uSky*.8))*(1.-.75*smoothstep(uLid-.42,uLid,e))+uDark*.05;
   c=iris+uKey*gl*(.9+1.6*uDark)+vec3(.80,.86,1.)*dot1*(.10+uSky*.9)*(1.-smoothstep(uLid-.16,uLid-.04,e))+uSky*.05*pow(1.-max(0.,dot(n2,V)),3.);c*=1.-.85*smoothstep(.09,.0,e);}
  c=mix(c,seam,lash*.9);}`}
gl_FragColor=vec4(show(c),1.);}`
    const mat=(vs,fs)=>new T.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:fs,toneMapped:false})
    this.skin=add(new T.Mesh(g,mat(skinV(false),skinF(false))),10)
    const tg=new T.BufferGeometry(),rows=120,cols=22,al=[],ix=[];for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){const s=i<rows-14?i/(rows-14)*.955:.955+.045*Math.sin((i-rows+14)/14*Math.PI/2);al.push(s,j/cols*Math.PI*2);if(i<rows&&j<cols){const a=i*(cols+1)+j,b=a+cols+1;ix.push(a,a+1,b,a+1,b+1,b)}}
    tg.setAttribute('aAlong',new T.Float32BufferAttribute(al,2));tg.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(al.length/2*3),3));tg.setIndex(ix)
    this.tube=add(new T.Mesh(tg,mat(skinV(true),skinF(true))),10);this.tube.material.side=T.DoubleSide
    // 가닥
    const strand=isTail=>shared+`
uniform sampler2D uComb;uniform float uNear,uLeast,uMost,uWide,uPix,uCount,uFur;
${isTail?`attribute vec4 aAlong;`:`attribute vec3 aRoot;attribute vec4 aN,aF,aPart,aShade;attribute vec2 aUv;`}
varying vec3 vC;
void main(){
 vec3 p,n,f,rest;float r1,r2,ln,ao,face=0.,cream=0.;vec2 at;
${isTail?`tail(aAlong.x,aAlong.y,p,n,f);r1=aAlong.z;r2=aAlong.w;rest=vec3(aAlong.x*3.,cos(aAlong.y)*.2,sin(aAlong.y)*.2);ln=.92;ao=mix(.22,1.,smoothstep(-.5,.6,n.y));at=vec2(aAlong.x,aAlong.y/6.2831853*${(BAND/(COMB+BAND)).toFixed(5)});cream=smoothstep(-.004,.004,aAlong.x-uCream+r1*.022+(noise(rest*22.)-.5)*.03);ln*=(1.+.35*cream)*(1.-.5*smoothstep(.95,1.,aAlong.x));`
:`p=aRoot;n=normalize(aN.xyz);f=normalize(aF.xyz);rest=p;r1=aN.w;r2=aF.w;ln=aPart.w;face=aShade.z;ao=mix(aShade.y,aShade.x,uAir.w);at=vec2(aUv.x,mix(${(BAND/(COMB+BAND)).toFixed(5)},1.,aUv.y));
 float e=aShade.w>0.?(aShade.w-.02)/.98*1.17-.12:-9.;body(p,n,f,aPart);if(e>-.095&&e<max(.095,uLid+.05))ln=0.;else if(e>0.)ln*=mix(.42,1.,smoothstep(uLid+.05,uLid+.60,e));`}
 vec3 eye=(uInv*vec4(cameraPosition,1.)).xyz,view=eye-p;float far=length(view);view/=far;
 float rank=(float(gl_InstanceID)+.5)/uCount,keep=clamp(pow(uNear/(far*${SIZE.toFixed(2)}),1.35),uLeast,uMost),grow=1.-smoothstep(keep*.86,keep,rank*.999);
 // 길이 .0205 × 최대 무늬 배율 1.445 × (방향 1 + 휨 1.29) < .071. 뿌리 띄움과 양옆 폭까지 감싼다.
 // 각 눈의 투영 행렬로 가닥 전체가 화면 밖일 때만 결, 빗질, 조명을 건너뛴다.
 mat4 clip=projectionMatrix*modelViewMatrix;vec4 root=clip*vec4(p,1.);
 mat4 plane=transpose(clip);
 float bound=.0005+.071*ln*grow*uFur+max(uWide*1.31*pow(keep,-.88),uPix*far*.50);
 vec2 margin=bound*(vec2(length(plane[0].xyz),length(plane[1].xyz))+length(plane[3].xyz));
 if(grow<=0.||ln==0.||any(greaterThan(abs(root.xy),root.ww+margin))){vC=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);return;}
 // 뭉친 결: 이웃한 가닥이 같은 쪽으로 조금씩 기운다
 vec3 lock=vec3(noise(rest*34.),noise(rest*34.+7.3),noise(rest*34.+19.1))-.5,fine=vec3(noise(rest*110.),noise(rest*110.+5.),noise(rest*110.+11.))-.5;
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
 float w0=uWide*${SIZE===2.4?'1.':'1.'}*(1.-.35*face)*(1.+.3*r1)*pow(keep,-.88);w0=max(w0,uPix*far*.50)*smoothstep(0.,.25,grow)*step(.0001,ln);
 vec3 side=normalize(cross(Tg,eye-c)+1e-6);c+=side*position.x*w0*(1.-row*row*.55);
 vec3 N=normalize(n+F*.35+side*position.x*.35+lock*.5),V2=normalize(eye-c);
 float tone=.80+.36*r2+.26*(lock.x+lock.y)+.34*fine.x;
 vec3 base=mix(vec3(.0125,.0120,.0290),vec3(.034,.033,.070),clamp(tone-.35,0.,1.))*mix(.30,1.05,row);
 base=mix(base,vec3(.80,.70,.555)*mix(.62,1.,row)*(.88+.18*r2),cream);
 vC=light(p,Tg,N,V2,base,ao*mix(.45,1.,row),row,mix(.42,1.,row)*(1.-.35*cream));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(c,1.);
}`
    const blade=new Float32Array([-1,0,0,1,0,0,-1,.5,0,1,.5,0,0,1,0]),bi=[0,1,2,1,3,2,2,3,4],fs='precision highp float;'+shared.slice(shared.indexOf('vec3 show'))+'varying vec3 vC;void main(){gl_FragColor=vec4(show(vC),1.);}'
    const make=(o,isTail)=>{
      const b=new T.InstancedBufferGeometry();b.setAttribute('position',new T.BufferAttribute(blade,3));b.setIndex(bi);const ins=(n,a,k,norm)=>b.setAttribute(n,new T.InstancedBufferAttribute(a,k,norm))
      if(isTail)ins('aAlong',o.along,4);else{ins('aRoot',o.root,3);ins('aN',o.normal,4,true);ins('aF',o.flow,4,true);ins('aPart',o.part,4,true);ins('aShade',o.shade,4,true);ins('aUv',o.uv,2,true)}
      b.instanceCount=o.count;const m=mat(isTail?this.tailV:this.bodyV,fs);m.uniforms={...u,uCount:{value:o.count}};m.side=T.DoubleSide
      const mesh=add(new T.Mesh(b,m),11);mesh.frustumCulled=true
      if(!isTail)b.boundingSphere=new T.Sphere(V().fromArray(o.mid),o.far+.09);else b.boundingSphere=new T.Sphere(V(),.3)
      return {mesh,...o,isTail}
    }
    this.bodyV=strand(false);this.tailV=strand(true)
    // 한 기기에서 되풀이할 때 바뀌지 않는 뿌리와 살갗 좌표만 남긴다. 손자국과 GPU 자원은 매번 새로 만든다.
    if(coat?.q!==q)coat={q,body:scatter(d,meta,q.body),tail:scatterTail(q.tail),skin:places(d,COMB)}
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
    this.floor=new T.Mesh(new T.PlaneGeometry(2.6,2.6).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{...u,uShade:{value:shade},uHere:{value:1}},transparent:true,depthWrite:false,premultipliedAlpha:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
      vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:shared+`uniform sampler2D uShade;uniform float uHere;varying vec3 v;void main(){vec2 q=v.xz/${FW.toFixed(2)}+.5;float s=1.;vec2 e=smoothstep(vec2(0.),vec2(.08),q)*smoothstep(vec2(1.),vec2(.92),q);s=mix(1.,texture2D(uShade,q).r,e.x*e.y);
float t=1.;for(int i=1;i<${KNOTS};i+=2){vec4 k=uKnot[i];float d=distance(v.xz,k.xz),r=k.w,h=max(0.,k.y-r);float a=r*r/(d*d+h*h*1.6+r*r*.55);t*=1.-.30*clamp(a-.10,0.,1.)*smoothstep(.45,.05,h);}
float dark=1.-pow(s,1.25)*t;dark*=uHere*.88;gl_FragColor=vec4(vec3(0.),dark);}`}))
    this.floor.position.y=.0012;this.floor.renderOrder=-20;this.group.add(this.floor)
    this.knots()
  }
  knots(){this.tail.now.forEach((p,i)=>{this.u.uKnot.value[i].set(...p,this.tail.radius[i]);this.u.uTurn.value[i].fromArray(this.tail.quat,i*4)})}
  toModel(p,o=V()){return this.group.worldToLocal(o.copy(p))}
  /** 몸의 값을 한 번에 넣는다 */
  pose({breath=0,sigh=0,time=0,lift=0,wrap=0,sway=0,nod=[0,0,0],ears=[0,0],lid=0,look=null}){
    const u=this.u;u.uAir.value.set(breath,sigh,time,Math.max(lift,wrap));u.uEar.value.set(...ears);u.uLid.value=lid
    const [a,b,c]=nod;tmp.makeRotationFromEuler(eul.set(a,b,c,'YXZ'));const H=this.headM;rot.setFromMatrix4(tmp);u.uNod.value.copy(H).multiply(rot).multiply(inv.copy(H).transpose())
    this.tail.set(lift,wrap,sway,time);this.knots()
    if(look)for(let k=0;k<2;k++){ // 눈마다 따로 손님을 본다. 큰 얼굴에서 두 눈을 나란히 두면 바깥으로 벌어져 보인다
      const e=u.uEyeAt.value[k],q=vec.copy(look).sub(u.uNeck.value).applyMatrix3(inv.copy(u.uNod.value).transpose()).add(u.uNeck.value).sub(e).applyMatrix3(inv.copy(H).transpose()).normalize()
      q.x=clamp(q.x,-.30,.30);q.y=clamp(q.y,-.16,.02);q.z=Math.max(q.z,.6);u.uGaze.value[k].copy(q.normalize())
    }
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
  thin(k){this.near=this.q.near*k;this.u.uNear.value=this.near;this.u.uMost.value=clamp(k*2.2,.22,1);this.u.uLeast.value=Math.min(this.q.least*Math.max(.4,Math.sqrt(k)),this.u.uMost.value)}
  /** 보이는 묶음과 가닥 수를 정한다. eye는 머리의 자리(세계), pix는 화소 하나의 각 */
  sort(eye,pix){
    this.group.updateMatrixWorld(true);this.u.uInv.value.copy(this.group.matrixWorld).invert();this.u.uPix.value=pix
    const e=this.toModel(eye,vec),q=this.q;let drawn=0
    for(const t of this.tufts){
      const g=t.mesh.geometry;if(t.isTail){const s=g.boundingSphere,a=Math.floor(t.from*(KNOTS-1)),b=Math.ceil(t.to*(KNOTS-1)),A=this.tail.now[a],B=this.tail.now[b],M=this.tail.now[a+b>>1];s.center.set((A[0]+B[0]+M[0])/3,(A[1]+B[1]+M[1])/3,(A[2]+B[2]+M[2])/3);s.radius=.24}
      const s=g.boundingSphere,d=s.center.distanceTo(e),close=Math.max(.02,d-s.radius)*SIZE,keep=clamp(Math.pow((this.near??q.near)/close,1.35),this.u.uLeast.value,this.u.uMost.value)
      let show=this.u.uFur.value>0
      if(show&&!t.isTail&&d>s.radius){const cos=(t.face[0]*(e.x-s.center.x)+t.face[1]*(e.y-s.center.y)+t.face[2]*(e.z-s.center.z))/d,ang=Math.acos(clamp(cos,-1,1))-Math.asin(Math.min(1,s.radius/d));if(ang>t.cone+Math.PI/2+.38)show=false}
      t.mesh.visible=show;g.instanceCount=Math.ceil(t.count*keep);if(show)drawn+=g.instanceCount
    }
    this.drawn=drawn;return drawn
  }
  dispose(){this.group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});this.target.dispose();this.spare.dispose();this.at.dispose();this.shade.dispose();this.brush.geometry.dispose();this.brush.material.dispose()}
}
const tmp=new T.Matrix4(),rot=new T.Matrix3(),inv=new T.Matrix3(),eul=new T.Euler(),vec=V()
