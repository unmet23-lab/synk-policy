// 14 m 혹등고래. 머리는 -x, 등은 +y, 사람을 보는 쪽은 +z다. 단위는 미터.
import * as T from '../three.module.js'
import {water,waterGLSL,bodyLight} from './water.mjs'

const motion=`
uniform float uSwim,uFlex,uFold;
attribute vec4 n;
vec3 bend(vec3 p,inout vec3 m){
  float f=smoothstep(4.2,13.6,p.x),a=uSwim-p.x*.42;
  float amp=f*f*1.05,dy=amp*sin(a);
  float slope=amp*-.42*cos(a);
  p.y+=dy;
  float c=1./sqrt(1.+slope*slope),s=slope*c;
  m.xy=mat2(c,s,-s,c)*m.xy;
  return p;
}`
const vert=`
${motion}
#ifdef SKIN
attribute vec4 t;attribute vec2 uv0;
varying vec3 vT;varying vec2 vUv;
#endif
#ifdef EYE
uniform float uBlink;
uniform vec3 uCen,uAxN;
attribute vec3 q,k;attribute vec4 r;attribute vec2 ab;
varying vec2 vAb;varying float vOwn;
#endif
#ifdef LIMB
attribute vec3 k;varying vec3 vK;
#endif
attribute vec3 e;
varying float vRim;
varying vec3 vN,vP,vO;varying float vSide;
void main(){
  vec3 p=position,m=n.xyz;
  vSide=n.w;vRim=e.y;
  #ifdef EYE
  p=mix(p,q,uBlink);
  // 눈꺼풀은 눈알 겉을 타고 내려온다
  {vec3 c=uCen;c.z*=n.w;vec3 a=uAxN;a.z*=n.w;vec3 d=p-c;float l=length(d);float th=acos(clamp(dot(d/l,a),-1.,1.));
   float keep=.108*(1.+.055*exp(-pow(th/.52,4.)))+mix(.0015,.0085,clamp(k.y,0.,1.));
   p=c+d/l*max(l,keep);}
  m=normalize(mix(m,r.xyz,uBlink));vAb=ab;vOwn=r.w;
  #endif
  #ifdef LIMB
  vK=k;
  if(k.z<.5){ // 가슴지느러미는 천천히 노를 젓는다
    float w=k.x*k.x;p.y+=w*(.95*sin(uFlex)-.35);p.x+=w*.35*cos(uFlex);
    float a=-uFold*smoothstep(0.,.25,k.x),c=cos(a),s=sin(a);vec2 o=vec2(4.9,.9);   // 사람 곁에서는 몸에 붙인다
    vec2 q=vec2(p.x,p.z*n.w)-o;q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);p.x=q.x+o.x;p.z=(q.y+o.y)*n.w;
    m.z-=n.w*k.x*1.1*sin(uFlex)*m.y*.4;
  }
  #endif
  vO=p;
  p=bend(p,m);
  #ifdef SKIN
  vT=mat3(modelMatrix)*t.xyz;vUv=uv0;
  #endif
  vN=mat3(modelMatrix)*m;
  vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const frag=`
precision highp float;
${waterGLSL}
${bodyLight}
varying float vRim;uniform vec4 uTouch;
varying vec3 vN,vP,vO;varying float vSide;
#ifdef SKIN
uniform sampler2D tSkin,tX,tY,tShade;
varying vec3 vT;varying vec2 vUv;
#endif
#ifdef EYE
uniform sampler2D tEx,tEy,tTone;uniform float uBlink;
varying vec2 vAb;varying float vOwn;
#endif
#ifdef LIMB
varying vec3 vK;
#endif
float un(float a){a=(a-.502)*2.;return sign(a)*a*a*1.2;}
void main(){
  if(vP.y>uLevel+wave(vP.xz).x)discard;   // 고래는 물속에만 있다
  vec3 v=normalize(cameraPosition-vP),nn=normalize(vN);
  float ao=1.,rough=.42,wet=1.;
  vec3 base;
  #ifdef SKIN
  vec2 s=vec2(un(texture2D(tX,vUv).r),un(texture2D(tY,vUv).r));
  base=light(texture2D(tSkin,vUv).rgb);ao=texture2D(tShade,vUv).r;
  #ifdef EYE
    vec2 e=vec2(vAb.x/.84+.5,.5-vAb.y/.70);
    vec3 tone=texture2D(tTone,e).rgb;
    vec2 es=vec2(un(texture2D(tEx,e).r),un(texture2D(tEy,e).r));
    s=mix(s,es,vOwn);
    vec3 own=vec3(.056,.066,.076)*(tone.r*1.9)+vec3(.12,.13,.13)*tone.b;
    base=mix(base,own,vOwn*.9);ao=mix(ao,tone.g,vOwn);
    // 눈꺼풀 안쪽의 젖은 테
    float rim=1.-smoothstep(.0,.055,vRim);
    base=mix(base,vec3(.055,.040,.040),rim*.85);rough=mix(rough,.34,rim);ao*=mix(1.,.55,rim);
  #endif
  vec3 tt=normalize(vT-nn*dot(vT,nn)),b=cross(tt,nn)*vSide;
  float near=1.-smoothstep(3.,14.,distance(vP,cameraPosition))*.6;
  nn=normalize(nn-(tt*s.x+b*s.y)*near*1.15);
  rough=clamp(rough+dot(base,vec3(.6)),.1,.9);
  #endif
  #ifdef LIMB
    float m=fb(vO.xz*3.1+vO.y),pale=smoothstep(.50,.66,m*.55+vK.y*.48+vK.x*.06);
    base=mix(vec3(.034,.041,.05),vec3(.30,.33,.33)*(.5+.7*m),vK.z>.5?pale*vK.y:pale);
    base*=.75+.5*vn(vO.xz*vec2(5.,21.));
    nn=normalize(nn+(vec3(vn(vO.xz*19.),vn(vO.zx*23.),m)-.5)*.16);rough=.8;wet=.55;
  #endif
  vec3 c=lit(base,nn,v,vP,ao,wet,rough);
  c+=base*vec3(.9,.42,.30)*uBeat*.55*smoothstep(3.6,.2,distance(vO,vec3(4.3,-.2,1.2)));
  c*=1.+.9*uTouch.w*exp(-dot(vP-uTouch.xyz,vP-uTouch.xyz)*26.);
  float d=depthIn(cameraPosition,vP);
  vec3 tr=through(d);
  c=c*tr+sea(-v)*(1.-tr);
  gl_FragColor=vec4(show(c)+grain(gl_FragCoord.xy),1.);
}`
// 눈알. 각막 아래 홍채가 한 겹 깊이 들어앉고, 위의 물빛이 젖은 겉에 맺힌다.
const ballVert=`
${motion}
uniform vec3 uCen,uAxN,uAxT,uAxB;
varying vec3 vN,vP,vQ,vV;varying float vSide;
void main(){
  vec3 m=n.xyz,p=uCen+uAxT*position.x+uAxB*position.y+uAxN*position.z;
  vec3 w=uAxT*m.x+uAxB*m.y+uAxN*m.z;
  vSide=n.w;p.z*=n.w;w.z*=n.w;
  p=bend(p,w);vQ=position;vN=mat3(modelMatrix)*w;
  vec4 g=modelMatrix*vec4(p,1.);vP=g.xyz;
  vec3 to=transpose(mat3(modelMatrix))*(cameraPosition-vP);to/=dot(modelMatrix[0].xyz,modelMatrix[0].xyz);to.z*=n.w;
  vV=vec3(dot(to,uAxT),dot(to,uAxB),dot(to,uAxN));
  gl_Position=projectionMatrix*viewMatrix*g;
}`
const ballFrag=`
precision highp float;
${waterGLSL}
varying vec3 vN,vP,vQ,vV;varying float vSide;
uniform vec2 uGaze;uniform float uPupil,uBlink;
void main(){
  if(vP.y>uLevel+wave(vP.xz).x)discard;
  vec3 v=normalize(cameraPosition-vP),nn=normalize(vN),q=normalize(vQ),lv=normalize(vV);
  // 바라보는 쪽
  float cx=cos(uGaze.x),sx=sin(uGaze.x),cy=cos(uGaze.y),sy=sin(uGaze.y);
  vec3 g=vec3(sx*cy,sy,cx*cy),gr=normalize(cross(vec3(0,1,0),g)),gu=cross(g,gr);
  vec3 rr=refract(-lv,q,1./1.33);
  vec3 h=q;float cap=smoothstep(.70,.80,dot(q,g));
  h=normalize(q+rr*.20*cap);           // 각막 두께만큼 어긋나 보인다
  vec2 e=vec2(dot(h,gr),dot(h,gu));float z=dot(h,g);
  float r=length(e),a=atan(e.y,e.x);
  float iris=.735;
  float fib=vn(vec2(a*13.,r*5.))*.5+vn(vec2(a*31.,r*9.+4.))*.34+vn(vec2(a*70.,r*14.))*.16;
  float ringn=vn(vec2(a*3.,1.))*.03;
  vec2 pe=vec2(e.x,e.y+.018*(1.-min(1.,e.x*e.x*7.)));  // 가로로 긴, 위가 눌린 눈동자
  float pr=length(pe/vec2(.33,.165)*mix(1.2,.85,uPupil));
  float pupil=1.-smoothstep(.86,1.04,pr+ringn*2.);
  float t=clamp((r-.18)/(iris-.18),0.,1.);
  vec3 ic=mix(vec3(.050,.026,.014),vec3(.013,.009,.008),t)*(.17+.85*fib);
  ic+=vec3(.085,.042,.018)*pow(fib,3.)*(1.-t)*.7;
  ic*=1.-.75*smoothstep(.80,1.,t);
  float crypt=smoothstep(.62,.8,vn(vec2(a*9.+2.,r*17.)));ic*=1.-.35*crypt;
  ic=mix(ic,vec3(.0012,.0016,.002),pupil);
  float veins=pow(1.-abs(vn(vec2(a*7.+vn(e*9.)*2.,r*6.))*2.-1.),9.);
  vec3 wh=mix(vec3(.115,.090,.072),vec3(.036,.025,.022),smoothstep(.74,1.,r)+vn(e*8.)*.35);
  wh=mix(wh,vec3(.24,.055,.040),veins*.5);
  float lim=smoothstep(iris-.03,iris+.05,r+ringn);
  vec3 base=mix(ic,wh*mix(.35,1.,smoothstep(iris,iris+.13,r)),lim);
  // 눈꺼풀이 드리운 그늘
  float edge=vQ.y/.108;
  float lidS=smoothstep(.62,.16,edge+uBlink*.6)*smoothstep(-.52,-.26,edge);
  float sun=max(dot(nn,uSunDir),0.);
  float inner=max(dot(normalize(vec3(e.x,-e.y,z)),normalize(vec3(.1,.55,.8))),0.); // 홍채 맞은편에 모인 빛
  float c=caustic(vP*vec3(.62,1.,.62));
  vec3 col=base*1.25*(vec3(.42,.78,.80)*(.35+.65*lidS)+vec3(1.15,1.1,.95)*(sun*(.8+c)+pow(inner,3.)*.95)*lidS)*uSun*1.55;
  // 젖은 겉: 위쪽 물낯이 창처럼 맺힌다
  vec3 R=reflect(-v,nn);
  float f=.021+.979*pow(1.-max(dot(nn,v),0.),5.);
  float win=smoothstep(.62,.80,R.y+.10*(fb(R.xz*3.2+uTime*.12)-.5));
  float bars=.45+.75*fb(R.xz*vec2(7.,4.)+vec2(uTime*.21,-uTime*.13));
  col+=(sea(R)*.7+vec3(.75,.98,1.)*win*bars*1.9)*(f*1.15+.075*win)*mix(.25,1.,lidS)*uSun*1.6;
  float hot=pow(max(dot(R,normalize(uSunDir+vec3(-.10,0.,.55))),0.),900.);
  col+=vec3(1.,1.02,.98)*hot*3.2*(1.-uBlink);
  // 물낯의 밝은 자리가 각막 위쪽에 창처럼 또렷이 맺힌다
  vec3 side=normalize(cross(vec3(0,1,0),v));float ry=dot(R,normalize(cross(v,side))),rx=dot(R,side)+.10*sin(ry*9.+uTime*.7);
  float pane=smoothstep(.20,.27,ry)*smoothstep(.56,.44,ry)*smoothstep(-.46,-.38,rx)*smoothstep(.10,.02,rx);
  col+=vec3(.70,.96,1.)*pane*(.55+.6*fb(R.xz*vec2(9.,5.)+uTime*.16))*.62*uSun*(1.-uBlink)*smoothstep(-.5,.2,dot(R,v));
  col+=vec3(.6,.85,.9)*smoothstep(.05,.0,length(vec2(rx-.36,ry+.10)))*.22*uSun*(1.-uBlink);
  // 아래 눈꺼풀에 고인 물띠
  col+=vec3(.55,.75,.78)*exp(-pow((edge+.335)/.018,2.))*.10*(1.-uBlink);
  vec3 tr=through(depthIn(cameraPosition,vP));
  col=col*tr+sea(-v)*(1.-tr);
  gl_FragColor=vec4(show(col)+grain(gl_FragCoord.xy),1.);
}`
const types={float32:Float32Array,int16:Int16Array,int8:Int8Array,uint16:Uint16Array,uint32:Uint32Array}
function unpack(buf){
  const len=new DataView(buf).getUint32(4,true)
  const head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,len))),at=8+len
  const read=([o,n,w,kind])=>({data:new types[kind](buf,at+o,n*w),n,w})
  for(const p of Object.values(head.parts))for(const k in p)p[k]=read(p[k])
  return head
}
// 반쪽을 뒤집어 붙인다. n.w가 어느 쪽인지 기억한다.
function twin(p,{mirror=true}={}){
  const g=new T.BufferGeometry(),n=p.p.n,all=mirror?2:1
  const add=(name,src,w,scale,flip)=>{
    if(!src)return
    const a=new Float32Array(n*w*all)
    for(let s=0;s<all;s++)for(let i=0;i<n;i++)for(let c=0;c<w;c++)
      a[(s*n+i)*w+c]=(c<src.w?src.data[i*src.w+c]*scale:0)*(s&&flip&&c===2?-1:1)
    g.setAttribute(name,new T.BufferAttribute(a,w));return a
  }
  add('position',p.p,3,.0005,true)
  const nn=add('n',p.n,4,1/127,true);for(let i=0;i<n*all;i++)nn[i*4+3]=i<n?1:-1
  add('t',p.t,4,1/127,true);add('uv0',p.uv,2,1);add('ab',p.ab,2,1)
  add('q',p.q,3,.0005,true);add('r',p.r,4,1,true);add('k',p.k,3,1)
  const e=new Float32Array(n*all*3)
  if(p.r&&p.k)for(let i=0;i<n*all;i++){const s=i%n,r=p.k.data[s*3+2];e[i*3+1]=Math.max(0,r)}
  else e.fill(1)
  g.setAttribute('e',new T.BufferAttribute(e,3))
  const src=p.i.data,idx=new Uint32Array(src.length*all)
  idx.set(src)
  if(mirror)for(let i=0;i<src.length;i+=3){const j=src.length+i;idx[j]=src[i]+n;idx[j+1]=src[i+2]+n;idx[j+2]=src[i+1]+n}
  g.setIndex(new T.BufferAttribute(idx,1));return g
}
async function map(file,color,aniso){
  const r=await fetch(new URL(`../assets/${file}.webp`,import.meta.url));if(!r.ok)throw Error(file)
  const img=await createImageBitmap(await r.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'})
  const t=new T.Texture(img);t.flipY=false;t.format=color?T.RGBAFormat:T.RedFormat
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=aniso;t.colorSpace=T.NoColorSpace;t.needsUpdate=true
  return t
}
export async function makeWhale({anisotropy=8}={}){
  const [buf,skin,x,y,shade,ex,ey,tone]=await Promise.all([
    fetch(new URL('../assets/whale.bin',import.meta.url)).then(r=>{if(!r.ok)throw Error('whale.bin');return r.arrayBuffer()}),
    map('skin',true,anisotropy),map('slope-x',false,anisotropy),map('slope-y',false,anisotropy),map('shade',false,4),
    map('eye-x',false,anisotropy),map('eye-y',false,anisotropy),map('eye-tone',true,anisotropy)])
  const {parts,eye}=unpack(buf)
  const u={...water,uSwim:{value:0},uFlex:{value:0},uFold:{value:.62},uTouch:{value:new T.Vector4(0,-9,0,0)},uBlink:{value:0},uGaze:{value:new T.Vector2()},uPupil:{value:.5},
    tSkin:{value:skin},tX:{value:x},tY:{value:y},tShade:{value:shade},tEx:{value:ex},tEy:{value:ey},tTone:{value:tone},
    uCen:{value:v(eye.ball)},uAxN:{value:v(eye.n)},uAxT:{value:v(eye.t)},uAxB:{value:v(eye.b)}}
  const root=new T.Group()
  const add=(geo,defines,vs=vert,fs=frag,side=T.FrontSide)=>{
    const m=new T.Mesh(geo,new T.ShaderMaterial({uniforms:u,defines,vertexShader:vs,fragmentShader:fs,side}))
    m.frustumCulled=false;root.add(m);return m
  }
  add(twin(parts.eye),{SKIN:'',EYE:''},vert,frag,T.DoubleSide)
  const b=parts.ball,ball=twin(b)
  // 눈알은 제 자리표로 만들었으니 거울 뒤집기를 셰이더에 맡긴다.
  for(const k of ['position','n']){const a=ball.getAttribute(k),w=a.itemSize;for(let i=b.p.n;i<a.count;i++)a.array[i*w+2]*=-1}
  add(ball,{},ballVert,ballFrag,T.DoubleSide)
  add(twin(parts.body),{SKIN:''})
  for(const k of ['fin','fluke'])add(twin(parts[k]),{LIMB:''},vert,frag,T.DoubleSide)
  const at=v(eye.at),cen=v(eye.ball),ax=[v(eye.t),v(eye.b),v(eye.n)],p=new T.Vector3()
  return {root,u,eyeAt:at,textures:()=>Object.values(u).map(k=>k.value).filter(t=>t?.isTexture&&t.image?.width>512&&!t.isRenderTargetTexture),
    /** 눈이 세계의 점을 따라 본다. 눈알이 돌 수 있는 만큼만 돈다. */
    look(target,dt,side=1,lead=0){
      p.copy(target);root.worldToLocal(p);p.z*=side;p.sub(cen)
      const x=Math.atan2(p.dot(ax[0]),Math.max(.05,p.dot(ax[2]))),y=Math.atan2(p.dot(ax[1]),Math.hypot(p.dot(ax[0]),p.dot(ax[2])))
      const k=1-Math.exp(-dt*5.5),g=u.uGaze.value
      g.x+=(Math.max(-.42,Math.min(.42,x+lead))-g.x)*k;g.y+=(Math.max(-.24,Math.min(.26,y))-g.y)*k
    }}
}
const v=a=>new T.Vector3(...a)
