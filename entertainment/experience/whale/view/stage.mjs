// 무대에 놓이는 것들: 벽 너머의 밤바다, 물낯 둘, 눈앞을 덮는 숨, 진짜 손이 비치는 자리, 허공에 뜨는 한 줄.
// 방의 겉은 room.mjs가, 고래는 whale.mjs가 그린다.
import * as T from '../three.module.js'
import {water,waterGLSL} from './water.mjs'
import {roomGLSL,roomU} from './room.mjs'
import {echoGLSL,echoU} from './echo.mjs'
import {parts} from './line.mjs'

const over={transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor}
/** 벽이 녹고 마루가 비칠 때 그 너머에 있는 밤하늘과 깊은 물 */
export function dome(){
  const m=new T.Mesh(new T.SphereGeometry(60,40,28),new T.ShaderMaterial({uniforms:{...water,...echoU,...roomU},side:T.BackSide,depthWrite:false,
    vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.999999;}',
    fragmentShader:`precision highp float;varying vec3 vD;${waterGLSL}${echoGLSL}${roomGLSL}
void main(){vec3 d=normalize(vD);if(!beyond(cameraPosition,d))discard;vec3 c=nightSky(d);
  if(d.y<-.12){vec2 q=d.xz/-d.y*2.2;c+=PLANKTON*.055*silk(q*.8)*smoothstep(-.12,-.5,d.y)*(.4+uGlow);}   // 발밑의 깊은 물에도 야광이 흐른다
  if(uNight>0.&&d.y<-.01){vec3 o=cameraPosition;vec2 q=o.xz+d.xz*max(o.y-uLevel,0.)/-d.y;c+=PLANKTON*uGlow*.24*exp(min(gateIn(vec3(q.x,0.,q.y)),0.)*.8)*(.5+1.1*silk(q*.9));}   // 방 안의 빛이 열린 벽 밖의 물까지 번져 나가다 잦아든다
  if(uDeep>0.&&d.y<-.03){ // 어미가 가른 물이 몸의 둘레와 지나온 길에서 빛난다
    vec3 o=cameraPosition;vec2 q=o.xz+d.xz*(o.y+2.5)/-d.y,a=uMomA.xz,e=normalize(uMomB.xz-a),r=q-a;float s=dot(r,e),w=dot(r,vec2(-e.y,e.x)),wide=1.5+1.1*exp(-pow((s-4.6)*.5,2.))+.10*max(s,0.);
    float g=smoothstep(-1.4,1.2,s)*exp(-max(s-10.,0.)*.13)*exp(-w*w/(wide*wide)),line=silk(vec2(s*.22-uTime*.25,w*1.25));
    c+=PLANKTON*uDeep*g*(.16+.75*line)+vec3(.12,.30,.55)*uDeep*g*line*line*.35;}
  gl_FragColor=vec4(show(c)+grain(gl_FragCoord.xy),1.);}`}))
  m.renderOrder=3;m.frustumCulled=false;return m
}
const none=new T.DataTexture(new Uint8Array(4),1,1);none.needsUpdate=true
export const mirror={tMir:{value:none},uMirAt:{value:new T.Vector2(1,1)}}
/** 물낯. photo가 있으면 되비치는 방을 사진에서 읽고, 없으면 소리에 드러난 만큼만 비춘다. wide는 벽 너머로 이어지는 바다다. */
export function surface({photo=null,wide=false}={}){
  const seg=wide?90:110,m=new T.Mesh(new T.PlaneGeometry(1,1,seg,seg).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:{...water,...roomU,...(photo?.u||{}),...mirror,...echoU},side:T.DoubleSide,...over,defines:{...(photo?{PIC:''}:{}),...(wide?{WIDE:''}:{})},
    vertexShader:`varying vec3 vP,vW,vR;varying float vF;${waterGLSL}${echoGLSL}${roomGLSL}
void main(){vec4 w=modelMatrix*vec4(position,1.);vec2 q=w.xz;vW=still(q);vec3 s=vW+stir(q).xyz;w.y=uLevel+s.x;
  #ifdef WIDE
  w.y-=.022*smoothstep(-.8,-.1,gateIn(w.xyz));   // 방 안의 물낯 끝자락 밑으로 살짝 들어가, 둘 사이로 틈이 비치지 않는다
  #endif
  vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;vF=0.;vR=vec3(0);
  #if !defined(WIDE)&&!defined(PIC)
  // 방 안의 물낯은 촘촘해서, 느린 물결과 소리의 번쩍임과 되비친 방의 빛을 점마다 셈해 둔다
  vF=flash(q);vec3 r=reflect(normalize(vP-cameraPosition),normalize(vec3(-s.y,1.,-s.z)));r.y=abs(r.y);vec3 h=vP+r*boxHit(vP+vec3(0.,.002,0.),r);vR=gleam(h,h.y<uCeil-.03?normalize(vec3(-r.x,.0,-r.z)):vec3(0.,-1.,0.));
  #endif
}`,
    fragmentShader:`precision highp float;varying vec3 vP,vW,vR;varying float vF;uniform sampler2D tMir;uniform vec2 uMirAt;${waterGLSL}${echoGLSL}${roomGLSL}
#ifdef PIC
uniform sampler2D tPic;uniform mat4 uPV;uniform vec4 uCrop;
#endif
void main(){
  #ifdef WIDE
  if(gateIn(vP)>0.||!beyond(cameraPosition,vP-cameraPosition))discard;
  #else
  if(wallIn(vP)<-.01)discard;
  #endif
  vec3 o=lensAt(cameraPosition,vP),v=normalize(o-vP);float dist=distance(o,vP);if(distance(cameraPosition,vP)<uLens)discard;
  vec2 q=vP.xz;vec4 rp=stir(q);
  #ifdef WIDE
  vec3 w=still(q)+rp.xyz;
  #else
  vec3 w=vW+rp.xyz;
  #endif
  #if defined(WIDE)||defined(PIC)
  float fs=flash(q);
  #else
  float fs=vF;
  #endif
  float t=uTime,thin=smoothstep(-.004,.006,vP.y),g=rp.w*uStir;   // 흔들린 물은 야광으로 빛난다
  vec2 f=vg(q*13.+t*1.1)*.14+vg(q*31.-t*1.7)*.05;
  f*=smoothstep(0.,.03,uWave)*exp(-dist*.16);vec3 n=normalize(vec3(-w.y-f.x,1.,-w.z-f.y));
  if(o.y<vP.y){ // 물속에서 올려다본 물낯
    float nv=max(dot(-n,v),0.),sk=silk(q*2.2+w.yz*2.);vec3 c=PLANKTON*(uGlow*.35*sk+g*(.4+.5*sk)+fs*.25)+vec3(.010,.020,.040)*smoothstep(.6,.75,nv);vec3 tr=through(dist);
    float a=mix(.88,.10,smoothstep(.60,.72,nv));gl_FragColor=vec4(show(c*tr+murk(tr))*a,a);return;}
  float nv=max(dot(n,v),0.),F=.02+.98*pow(1.-nv,5.);vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 c;
  #ifdef WIDE
    c=nightSky(r);
  #else
    vec3 h=vP+r*boxHit(vP+vec3(0.,.002,0.),r),hn=h.y<uCeil-.03?normalize(vec3(-r.x,.0,-r.z)):vec3(0.,-1.,0.);
    #ifdef PIC
      vec4 s=uPV*vec4(h,1.);vec2 uv=s.xy/max(s.w,.01)*.5+.5,e=clamp(uv,.02,.98);float in1=step(.05,s.w)*exp(-dot(uv-e,uv-e)*30.);
      c=mix(vec3(.16,.17,.165),light(texture2D(tPic,e*uCrop.xy+uCrop.zw).rgb),in1);c=inDark(c,c,h,hn,-r,pane(h),0.);
    #else
      c=vec3(.27,.29,.32)*(vec3(.0070,.0100,.0165)+city(h,hn)*.75+vR+PLANKTON*uGlow*.42*exp(-max(h.y-uLevel,0.)*1.35))*uDark;
    #endif
    c=mix(c,nightSky(r),opened(h));
  #endif
  vec4 mir=texture2D(tMir,gl_FragCoord.xy*uMirAt+vec2(n.x,-n.z*.6)*.16);c=mix(c,light(mir.rgb/max(mir.a,.01)),mir.a*.5);
  c=c*1.12+vec3(1.,.96,.9)*pow(max(dot(r,normalize(vec3(.62,.42,-.35))),0.),160.)*.063;F=min(1.,F*1.25+.02)*thin;
  float sk=silk(q*3.4+w.yz*1.2),nv1=max(v.y,.12);
  vec3 gl=PLANKTON*(g*(.30+.45*sk)+fs*(.07+.15*sk)/(.5+nv1)+uGlow*.035*sk*sk)+vec3(.24,.56,1.)*g*g*(.07+.20*sk);
  if(uTide.x>.0001){float dp=max(vP.y,0.);gl+=(PLANKTON*(exp(-dp/.030)*.42+exp(-dp/.009)*.55)+vec3(.10,.26,.44)*exp(-dp/.0055)*.55)*(.35+1.1*sk);}   // 밀려드는 물의 얇은 앞자락이 가늘게 빛난다
  gl_FragColor=vec4(show(c)*F+show(gl*uDark*thin)*(1.-.45*F),F);
}`}))
  m.renderOrder=wide?4:10;m.frustumCulled=false;m.visible=false;return m
}
/** 코앞에서 뿜은 숨이 눈앞을 뿌옇게 덮었다 걷힌다. 머리를 두른 공의 안쪽에 그려, 고개를 돌리면 안개도 그 자리에 있다. */
export function breath(){
  const u={...water,...echoU,uFog:{value:0},uCap:{value:0}},m=new T.Mesh(new T.SphereGeometry(.9,24,16),new T.ShaderMaterial({uniforms:u,...over,depthTest:false,side:T.BackSide,vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
    fragmentShader:`precision highp float;varying vec3 vD;uniform float uFog;${waterGLSL}${echoGLSL}
void main(){vec3 d=normalize(vD);vec2 q=vec2(atan(d.x,-d.z)*1.35,d.y*1.9);float n=fb(q*1.6+vec2(0.,-uTime*.10))*.6+fb(q*4.3+5.)*.4,r=length(vec2(q.x*.62,q.y*.8));
  float a=smoothstep(1.05-uFog*1.25,1.75-uFog*.85,n+r*.42)*min(1.,uFog*1.6)*smoothstep(2.6,1.7,abs(atan(d.x,-d.z)));vec3 f=vec3(0.);for(int i=0;i<RINGS;i++){if(uRingC[i].w<=0.)break;f+=uRingC[i].rgb*exp(-uRing[i].w*.35);}
  gl_FragColor=vec4((mix(vec3(.13,.21,.30),vec3(.26,.36,.46),n)*(1.+min(f,vec3(1.))*.35))*a*.80,a*.80);}`}))
  m.frustumCulled=false;m.renderOrder=60;m.visible=false;return {mesh:m,u}
}
/** 진짜 손. 손이 있는 자리만 어둠을 걷어, 방의 불빛만큼 어둑하게 보이다가 소리가 지나가면 밝아진다. 토막이 겹쳐도 두 번 걷히지 않게 작은 값만 남긴다. */
export function hands(){
  const g=new T.Group(),mat=new T.ShaderMaterial({uniforms:{...water,...echoU},transparent:true,depthWrite:false,blending:T.CustomBlending,blendEquation:T.MinEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    vertexShader:'varying vec3 vP,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*(normal/vec3(dot(modelMatrix[0].xyz,modelMatrix[0].xyz),dot(modelMatrix[1].xyz,modelMatrix[1].xyz),dot(modelMatrix[2].xyz,modelMatrix[2].xyz)));gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`precision highp float;varying vec3 vP,vN;${waterGLSL}${echoGLSL}
void main(){vec3 v=normalize(cameraPosition-vP),n=normalize(vN),d,s;float m=smoothstep(.05,.62,dot(n,v)),u=smoothstep(.004,-.004,vP.y-uLevel);
  echo(vP,n,v,0.,d,s);vec3 tr=through(depthIn(cameraPosition,vP));
  float keep=(.24+.70*(1.-exp(-dot(d,vec3(.32,.42,.26))*1.9))+.10*uGlow)*mix(1.,dot(tr,vec3(.3,.4,.3))*.8,u);keep=mix(1.,min(keep,.96),uDark);m*=mix(1.,.62,u);
  gl_FragColor=vec4(vec3(1.-m),1.-m*keep);}`})
  const rod=new T.CapsuleGeometry(1,1,4,12),up=new T.Vector3(0,1,0),d=new T.Vector3(),pool=[];let n=0
  return {group:g,begin(){n=0},
    rod(a,b,r){let m=pool[n];if(!m){m=new T.Mesh(rod,mat);m.renderOrder=50;m.frustumCulled=false;pool.push(m);g.add(m)}n++;m.visible=true;r*=1.22   // 가장자리가 풀리는 만큼 조금 넉넉히 두른다
      d.subVectors(b,a);const l=Math.max(d.length(),.001);m.position.addVectors(a,b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(up,d.divideScalar(l));m.scale.set(r,l*.62+r*.4,r)},
    end(){for(let i=n;i<pool.length;i++)pool[i].visible=false}}
}
/** 허공에 뜨는 한 줄. 고개를 돌리면 천천히 따라온다. */
export function caption({far=1.6,up=.28,width=1.5}={}){
  const c=document.createElement('canvas');c.width=2048;c.height=384;const x=c.getContext('2d'),t=new T.CanvasTexture(c);t.colorSpace=T.NoColorSpace;t.anisotropy=4
  const u={tText:{value:t},uA:{value:0}},m=new T.Mesh(new T.PlaneGeometry(width,width*c.height/c.width),new T.ShaderMaterial({uniforms:u,...over,depthTest:false,vertexShader:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'precision highp float;varying vec2 vU;uniform sampler2D tText;uniform float uA;void main(){vec4 c=texture2D(tText,vU);gl_FragColor=vec4(c.rgb*c.a,c.a)*uA;}'}))
  m.renderOrder=70;m.frustumCulled=false;m.visible=false;let now='',next='',yaw=null,turning=false
  const draw=s=>{ // 긴 말은 두 줄로 나누고, 밝은 벽 앞에서도 읽히게 글자 둘레를 옅게 어둡힌다
    const F=92,font=k=>x.font=`600 ${k}px SUIT, sans-serif`,wide=q=>x.measureText(q).width;font(F);let rows=[s];const w=s.split(' '),two=parts(s)
    if(wide(s)>1240&&two.length===2)rows=two;else if(wide(s)>1240&&w.length>1){let best=1e9;for(let i=1;i<w.length;i++){const a=w.slice(0,i).join(' '),b=w.slice(i).join(' '),m=Math.max(wide(a),wide(b));if(m<best){best=m;rows=[a,b]}}}
    const k=Math.min(1,1900/Math.max(...rows.map(wide)));font(F*k);x.clearRect(0,0,c.width,c.height);x.textAlign='center';x.textBaseline='middle';x.fillStyle='#fff'
    for(const [blur,a] of [[70,.55],[26,.55],[8,.35]]){x.shadowColor=`rgba(8,12,18,${a})`;x.shadowBlur=blur;rows.forEach((q,i)=>x.fillText(q,c.width/2,c.height/2+(i-(rows.length-1)/2)*F*k*1.36))}t.needsUpdate=true}
  return {mesh:m,say(s){next=s||''},
    step(dt,head,fwd){
      const a=u.uA;if(next!==now){a.value=Math.max(0,a.value-dt/.35);if(a.value<=0){now=next;if(now)draw(now)}}else if(now)a.value=Math.min(.95,a.value+dt/.7)
      m.visible=a.value>.004;const to=Math.atan2(fwd.x,-fwd.z);yaw??=to;let d=Math.atan2(Math.sin(to-yaw),Math.cos(to-yaw));if(Math.abs(d)>.42)turning=true;if(Math.abs(d)<.03)turning=false;if(turning)yaw+=d*(1-Math.exp(-dt*3.2))
      m.position.set(head.x+Math.sin(yaw)*far,head.y+up,head.z-Math.cos(yaw)*far);m.rotation.set(Math.atan2(up,far),-yaw,0,'YXZ')
    }}
}
