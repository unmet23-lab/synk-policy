// 산만 한 친구 모루. 승인된 입체 모형에 털을 겹으로 세우고, 팔은 두 마디로 접고, 눈은 손님을 따라본다. 단위는 미터(모형 × SIZE)
import {T,model,picture,v3} from './kit.mjs'
import {SIZE,SHOULDER,NECK,STRETCH,EYES,reach,aim,glance,facing} from '../logic/giant.mjs'
const Y=new T.Vector3(0,-1,0)
// 팔과 머리가 드리우는 그늘을 알약 모양 몇 개로 셈한다. 그림자 지도 없이도 턱 밑과 품속이 어둡다
const CAPS=5
export const SKY={sun:{value:new T.Vector3(-.35,.38,-.86).normalize()},hot:{value:new T.Color(1.0,.80,.60)},cool:{value:new T.Color(.50,.64,.74)},mist:{value:new T.Color(.74,.81,.82)},sea:{value:0},time:{value:0},veil:{value:0},thick:{value:0}}
export const HAZE=`uniform vec3 uSun,uHot,uCool,uMist;uniform float uSea,uTime,uVeil,uThick;
// 안개의 빛은 보는 쪽으로만 정해진다. 다 덮이면 무엇이 뒤에 있든 같은 색이라, 그사이에 자리를 옮겨도 윤곽이 비치지 않는다
vec3 fog(vec3 v){return mix(uMist,uHot*1.05,.55*pow(max(0.,dot(v,uSun)),5.));}
vec3 haze(vec3 c,vec3 w,float far){float d=distance(w,cameraPosition);vec3 v=normalize(w-cameraPosition);float low=smoothstep(9.,-7.,w.y-uSea);float f=1.-exp(-d*(far+.030*low+uThick));vec3 m=fog(v);f=max(f,1.-smoothstep(uSea-8.,uSea-1.5,w.y));/* 구름 바다 밑은 보이지 않는다 */return mix(c,m,clamp(max(f,uVeil),0.,1.));}`
export const sky=u=>Object.assign(u,{uSun:SKY.sun,uHot:SKY.hot,uCool:SKY.cool,uMist:SKY.mist,uSea:SKY.sea,uTime:SKY.time,uVeil:SKY.veil,uThick:SKY.thick})
const OCC=`uniform vec4 uA[${CAPS}],uB[${CAPS}];
float shade(vec3 p,vec3 n){float o=1.;for(int i=0;i<${CAPS};i++){vec3 a=uA[i].xyz,ab=uB[i].xyz-a;float t=clamp(dot(p-a,ab)/max(1e-4,dot(ab,ab)),0.,1.);vec3 v=a+ab*t-p;float d=length(v),r=uA[i].w;if(r>0.)o*=1.-.72*clamp(1.-(d-r)/(r*1.5),0.,1.)*smoothstep(-.1,.7,dot(v/d,n))*step(r*1.02,d);}return o;}`
export function fur({shells=12,length=.062,scale=5.2,tint=[1,1,1],eyes=false}={}){
  const u=sky({uFur:{value:dots()},uA:{value:Array.from({length:CAPS},()=>new T.Vector4())},uB:{value:Array.from({length:CAPS},()=>new T.Vector4())},uTint:{value:new T.Vector3(...tint)},uLen:{value:length},uScale:{value:scale},uGust:{value:0},uN:{value:shells},uBrow:{value:eyes?.45:0}}),lash=eyes?`float ring(vec3 p,out vec3 to){vec3 e=vec3(sign(p.x)*${EYES.L[0].toFixed(3)},${EYES.L[1].toFixed(3)},${EYES.L[2].toFixed(3)})-p;float d=length(e);to=e/d;return smoothstep(${(EYES.r*1.5).toFixed(4)},${(EYES.r*1.02).toFixed(4)},d);}`:'float ring(vec3 p,out vec3 to){to=vec3(0.);return 0.;}'
  const m=new T.ShaderMaterial({uniforms:u,vertexShader:`uniform float uLen,uTime,uGust,uN;uniform sampler2D uFur;varying vec3 vR,vN,vW,vRN;varying float vH,vC,vE;${lash}
    // 겉겹부터 그린다. 앞에 선 털이 가린 속은 셈하지 않아 헤드셋에서 가볍다
    void main(){float shell=1.-float(gl_InstanceID)/(uN-1.);shell=max(0.,shell);vH=shell;{vec3 k=pow(abs(normal),vec3(3.));k/=k.x+k.y+k.z;vC=textureLod(uFur,position.zy*.9,2.).g*k.x+textureLod(uFur,position.xz*.9,2.).g*k.y+textureLod(uFur,position.xy*.9,2.).g*k.z;}vR=position;vRN=normal;vec3 w=(modelMatrix*vec4(position,1.)).xyz,n=normalize(mat3(modelMatrix)*normal);
      // 털은 아래로 눕고, 바람이 골짜기를 훑고 지나가면 물결처럼 눕는다
      float gust=sin(w.x*.55+w.y*.30-uTime*1.5)*.5+.5;vec3 fall=vec3(.30*gust*(.5+uGust),-.62,.10*gust);fall-=n*dot(fall,n)*.7;
      // 눈가의 털은 알 쪽으로 누워 가장자리를 덮는다
      vec3 to;vE=ring(position,to);fall=mix(fall,normalize(mat3(modelMatrix)*(to+vec3(0.,0.,1.1)))*.9,vE*.85);
      vec3 q=n*(1.-.28*shell)+fall*shell*.9;w+=q*shell*uLen*${SIZE.toFixed(1)};vW=w;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:HAZE+OCC+`uniform sampler2D uFur;uniform vec3 uTint;uniform float uScale,uBrow;/* 앞머리가 이마에 드리운 그늘 */varying vec3 vR,vN,vW,vRN;varying float vH,vC,vE;
    // 털 자리는 세 쪽에서, 뭉친 결은 가장 바른 쪽에서만 읽는다
    float pick(vec3 p,vec3 n,float s){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture2D(uFur,p.zy*s).r*w.x+texture2D(uFur,p.xz*s).r*w.y+texture2D(uFur,p.xy*s).r*w.z;}
    void main(){float c=vC,f=pick(vR+vec3(0.,vH*.02,0.),vRN,uScale)*.62+c*.56;if(vH>.01&&f<vH*.86+.06)discard;
      float o=shade(vW,vN)*mix(1.,.38+.42*vH,vE)*(1.-uBrow*smoothstep(.12,.24,vR.y)),tip=mix(.34,1.04,pow(max(0.,vH),.8));vec3 v=normalize(cameraPosition-vW);
      float sun=smoothstep(-.35,.95,dot(vN,uSun)),rim=pow(clamp(1.-dot(vN,v),0.,1.),2.5)*max(0.,.35+dot(-v,uSun));
      vec3 base=mix(vec3(.66,.60,.76),vec3(.95,.92,.95),clamp(tip*.75+c*.35,0.,1.))*uTint;
      // 구름 바다가 되쏘는 빛이 그늘진 얼굴을 아래에서 채운다
      vec3 l=uCool*(.62+.34*vN.y)*o+uHot*sun*.95*mix(.45,1.,o)+uHot*rim*1.5*vH+vec3(1.,.93,.90)*(.30+.20*vN.z-.16*vN.y)*mix(.35,1.,o);
      gl_FragColor=vec4(haze(base*l*tip,vW,.0035),1.);
      #include <colorspace_fragment>
    }`})
  m.userData.shells=shells;return m
}
// 같은 모형을 털의 겹 수만큼 그린다. 겹 수는 그릴 때마다 재질의 uN을 따른다
export const layered=(g,m)=>{const o=new T.InstancedBufferGeometry();o.index=g.index;for(const k of ['position','normal'])o.setAttribute(k,g.attributes[k]);o.instanceCount=m.uniforms.uN.value;const mesh=new T.Mesh(o,m);mesh.frustumCulled=false;mesh.onBeforeRender=()=>{o.instanceCount=m.uniforms.uN.value};return mesh}
export async function giant(scene,{shells=12}={}){
  const [g,lock,far]=await Promise.all([model('moru'),picture('lock',false),picture('valley-far')]),root=new T.Group(),coat=fur({shells}),near=fur({shells:shells+2,length:.034,scale:6.6,eyes:true}),S={calm:0,blink:0,next:3}
  root.scale.setScalar(SIZE);scene.add(root)
  const put=(k,m)=>layered(g[k],m)
  const head=new T.Group();head.position.set(...NECK);root.add(put('torso',coat),head);head.add(put('skull',near))
  const arm={};for(const s of ['L','R'])for(const k of ['up','lo']){const o=arm[k+s]=put(k+s,k==='lo'?near:coat);if(k==='lo')o.scale.y=STRETCH;root.add(o)}
  // 눈: 연보라 유리알 속에 보라 눈동자가 잠겨 있고, 겉에는 하늘과 구름 바다가 비친다. 두 눈은 저마다 제 자리에서 손님을 겨눈다
  const glass=()=>new T.ShaderMaterial({uniforms:sky({uGaze:{value:new T.Vector3(0,0,1)},uFar:{value:far}}),vertexShader:'varying vec3 vR,vN,vW,vV;void main(){vR=position;vec4 w=modelMatrix*vec4(position,1.);mat3 M=mat3(modelMatrix);vW=w.xyz;vN=normalize(M*normal);vV=transpose(M)*(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:HAZE+`uniform vec3 uGaze;uniform sampler2D uFar;varying vec3 vR,vN,vW,vV;
    // 유리에 비친 골짜기. 비친 쪽의 하늘과 산을 흐리게 읽고, 아래는 빛나는 구름 바다다
    vec3 around(vec3 r){float az=atan(r.x,-r.z)-atan(uSun.x,-uSun.z),el=asin(clamp(r.y,-1.,1.));vec2 q=vec2(az/1.5708+.5,(el+.235)/.884);vec3 c=textureLod(uFar,vec2(q.x,clamp(q.y,.004,.996)),2.).rgb;c=mix(c,vec3(.24,.46,.56),smoothstep(.80,1.35,q.y));return mix(mix(uMist*.50,uMist*1.1,smoothstep(-1.,-.05,r.y)),c,smoothstep(.12,.34,q.y));}
    float spot(vec3 r,vec3 l,float s){return smoothstep(s,s*.55,acos(clamp(dot(r,normalize(l)),-1.,1.)));}
    void main(){vec3 n=normalize(vN),v=normalize(cameraPosition-vW),r=reflect(-v,n),p=normalize(vR),d=refract(-normalize(vV),p,.74);
      // 눈동자는 겉이 아니라 알 속의 판에 있다. 굴절된 눈길이 그 판에 닿는 자리를 읽어, 두 눈으로 보면 깊이가 느껴진다
      float t=max(0.,(dot(p,uGaze)-.80)/max(.05,-dot(d,uGaze)));vec3 q=p+d*t;float a=length(q-uGaze*dot(q,uGaze)),front=smoothstep(.0,.25,dot(p,uGaze)),w=fwidth(a)+.008,pup=(1.-smoothstep(.50-w,.50+w,a))*front,core=1.-smoothstep(.17,.30,a),rim=smoothstep(.36,.50,a);
      vec3 ball=mix(vec3(.47,.38,.78),vec3(.86,.80,.99),smoothstep(-.85,.55,-vR.y)),iris=mix(vec3(.060,.022,.21),vec3(.17,.075,.44),smoothstep(-.35,.45,-dot(q,vec3(0.,1.,0.))));iris=mix(iris,vec3(.020,.006,.060),core*.92);iris*=1.-.45*rim;
      float under=mix(1.,.40,smoothstep(.10,.78,vR.y)),seat=smoothstep(-.10,.50,vR.z);/* 앞머리와 눈가 털이 드리운 그늘 */
      vec3 c=mix(ball,iris,pup)*(uCool*.80+uHot*(.30+.5*max(0.,dot(n,uSun)))+vec3(.12))*under*mix(.42,1.,seat);
      float fr=.055+.945*pow(clamp(1.-dot(n,v),0.,1.),5.);c=mix(c,around(r),min(1.,fr)*mix(.45,1.,under)*mix(.35,1.,seat));
      float win=spot(r,vec3(-.62,.62,.78),.15)+.55*spot(r,vec3(-.34,.66,.78),.075)+.35*spot(r,vec3(.62,-.10,.80),.10);c+=vec3(1.,.98,.95)*win*.95;gl_FragColor=vec4(haze(c,vW,.0035),1.);
      #include <colorspace_fragment>
    }`})
  const ball=new T.SphereGeometry(1,64,48),lidGeo=new T.SphereGeometry(1.03*EYES.r,48,20,0,Math.PI*2,0,Math.PI*.52),lids=[],eyes=[]
  for(const k of ['L','R']){const at=EYES[k],side=Math.sign(at[0]),m=glass(),e=new T.Mesh(ball,m);e.position.set(...at);e.scale.setScalar(EYES.r);head.add(e);eyes.push({at,gaze:m.uniforms.uGaze.value});const l=layered(lidGeo,near);l.position.copy(e.position);l.rotation.order='ZXY';l.rotation.z=-side*.22;/* 바깥이 처져 순한 눈 */head.add(l);lids.push(l)}
  const mane=bangs(coat,lock);head.add(mane)
  const q=new T.Quaternion(),a=new T.Vector3(),b=new T.Vector3(),caps=[...Array(CAPS)].map(()=>[new T.Vector4(),new T.Vector4()])
  const world=(p,o)=>v3(p,o).applyMatrix4(root.matrixWorld)
  return {root,head,coat,near,arm,
    // 느린 기기에서는 털의 겹을 줄인다. 털의 자리와 길이는 그대로다
    detail(k){coat.uniforms.uN.value=Math.max(7,Math.round(shells*k));near.uniforms.uN.value=Math.max(8,Math.round((shells+2)*k));mane.userData.thin(k)},
    // hands: 두 손이 갈 자리(모형 단위). look: 손님 눈의 자리(월드). lids 0~1
    update({hands,look,lids:open,time,dt,still=false,sway=0,busy=false,toward}){
      // still: 손님이 머리 위에 서 있다. 발밑이 흔들리면 멀미가 나니 숨도 고갯짓도 멈춘다
      const breath=still?0:Math.sin(time*.9);root.position.y=breath*.05;root.updateMatrixWorld(true)
      const tips={}
      for(const s of ['L','R']){const k=s==='L'?1:-1,r=reach(SHOULDER[s],[hands[s][0],hands[s][1]-breath*.05/SIZE,hands[s][2]],hands[s][1]>1.1?[k*1,.1,-.25]:[k*1,-.95,.15]);for(const [n,p,e] of [['up',SHOULDER[s],r.elbow],['lo',r.elbow,r.hand]]){const o=arm[n+s];v3(p,o.position);o.quaternion.setFromUnitVectors(Y,b.set(e[0]-p[0],e[1]-p[1],e[2]-p[2]).normalize())}
        tips[s]=r;const i=s==='L'?0:2;world(SHOULDER[s],a);caps[i][0].set(a.x,a.y,a.z,.140*SIZE);world(r.elbow,a);caps[i][1].set(a.x,a.y,a.z,0);caps[i+1][0].set(a.x,a.y,a.z,.130*SIZE);world(r.hand,a);caps[i+1][1].set(a.x,a.y,a.z,0)}
      // 고개는 손님 쪽으로 천천히 기울고, 눈은 먼저 움직인다
      a.copy(look);root.worldToLocal(a);a.sub(head.position);const yaw=Math.max(-.35,Math.min(.35,Math.atan2(a.x,a.z)*.6)),pitch=Math.max(-.30,Math.min(.35,-Math.atan2(a.y-.05,Math.hypot(a.x,a.z))*.55));
      q.setFromEuler(new T.Euler(pitch+.03*breath,yaw,.05*Math.sin(time*.37)+sway*.10));if(still)head.quaternion.identity();else head.quaternion.slerp(q,Math.min(1,dt*1.3));head.updateMatrixWorld(true)
      head.getWorldPosition(a);caps[4][0].set(a.x,a.y+.6,a.z,.40*SIZE);caps[4][1].set(a.x,a.y+.5,a.z,0)
      for(const m of [coat,near])for(let i=0;i<CAPS;i++){m.uniforms.uA.value[i].copy(caps[i][0]);m.uniforms.uB.value[i].copy(caps[i][1])}
      // 손님이 팔을 드는 동안에는 눈을 떼지 않는다. 가만히 마주 보고 있으면 수줍어서 잠깐 옆을 본다
      // 손님이 모루의 얼굴을 보고 있을 때만 마주 본 것으로 친다
      v3([0,EYES.L[1],EYES.L[2]],b).applyMatrix4(head.matrixWorld);const met=!toward||facing(look.toArray(),b.toArray(),toward.toArray());S.calm=busy||still||open<1||!met?0:S.calm+dt;const shy=glance(S.calm);a.copy(look);head.worldToLocal(a);const at=a.toArray()
      for(const e of eyes){v3(aim(e.at,at),b);if(shy){b.x+=(Math.sign(shy)*.72-b.x)*Math.abs(shy);b.y+=(-.16-b.y)*Math.abs(shy);b.normalize()}e.gaze.lerp(b,Math.min(1,dt*9)).normalize()}
      S.next-=dt;if(S.next<0){S.next=2.6+3.4*Math.abs(Math.sin(time*12.9));S.blink=1}S.blink=Math.max(0,S.blink-dt*2.6);const shut=Math.max(1-open,Math.sin(Math.PI*S.blink));for(const l of lids){l.visible=shut>.04;l.rotation.x=-1.05+shut*2.15}
      return tips}}
}
// 앞머리: 블렌더에서 구운 양털 뭉치(art/locks.py)를 넓은 띠에 입혀 굵은 물결로 겹친다. 흐르는 길은 승인된 모형(friends.py의 bangs)과 같다
function bangs(coat,map){
  const S=78,W=3,g=new T.InstancedBufferGeometry(),pos=[],ix=[];for(let i=0;i<=S;i++)for(let j=0;j<=W;j++){pos.push(j/W*2-1,i/S,0);if(i<S&&j<W){const a=i*(W+1)+j,b=a+W+1;ix.push(a,b,a+1,a+1,b,b+1)}}
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);let s=77;const r=()=>(s=(s*16807)%2147483647)/2147483647,n=()=>(r()+r()+r()-1.5)*1.2,A=[],B=[],C=[]
  // 채 수, 시작하는 자리 둘, 들림 둘, 폭, 밝기, 그림 칸. 셋째 줄까지가 겉머리, 넷째는 골을 메우는 속머리, 다섯째는 둘레로 이는 잔머리
  for(const [count,a0,a1,l0,l1,wide,lum,kind] of [[42,-.07,.20,.056,.088,1.22,1,0],[70,.12,.52,.046,.082,1.16,.96,0],[96,.42,.90,.036,.074,1.10,.91,0],[84,.02,.95,.004,.030,2.1,.60,0],[130,.0,1.0,.066,.104,1.5,1,1]])for(let k=0;k<count;k++){
    const th=6.2832*(k+.5+(r()-.5)*.8)/count,fr=.5+.5*Math.cos(th),end=(122-38*Math.pow(fr,2.2))*Math.PI/180+n()*(.055+.075*(1-fr))
    A.push(th,a0+(a1-a0)*r(),end,l0+(l1-l0)*r());B.push(wide*.049*(.92+.18*r()),3.6*Math.sin(Math.cos(th)*2.1+Math.sin(th)*1.3)+n()*.22,.0150*(.88+.30*r()),.288*(.985+.03*r()));C.push(lum+.07*(r()-.5),kind?3:Math.floor(r()*3),r()<.5?-1:1,r())
  }
  for(const [k,v] of [['aA',A],['aB',B],['aC',C]])g.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(v),4));g.instanceCount=A.length/4
  const m=new T.ShaderMaterial({side:T.DoubleSide,alphaToCoverage:true,
    // 가장자리는 여러 표본으로 부드럽게 풀고, 화면의 투명도는 건드리지 않는다
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.ZeroFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:sky({uA:coat.uniforms.uA,uB:coat.uniforms.uB,uLock:{value:map}}),vertexShader:`attribute vec4 aA,aB,aC;uniform float uTime;varying vec3 vW,vN,vT,vX;varying vec2 vU;varying vec3 vL;
    vec3 on(float q,float x,out vec3 out0){float a=aA.y+(aA.z-aA.y)*q,grow=min(1.,q*4.),wide=(.35+.75*min(1.,q/.62))*grow,psi=aB.y+6.2832*a/aB.w+.3*sin(6.2832*q+aB.y*1.7);
      float side=aB.z*wide*sin(psi)+.012*sin(uTime*.9+aA.x*3.)*q*q,lift=aA.w*(.40+.60*grow)*(1.-.22*q*q*q*q)+.100*pow(sin(clamp(a,0.,1.75)),3.)+aB.z*.45*wide*cos(psi);
      float R=max(.16,sin(a)*.400),th=aA.x+(side+x*aB.x)/R,sa=sin(a);vec3 e=vec3(sa*sin(th),cos(a),sa*cos(th)),nn=normalize(e/vec3(.400,.445,.385));out0=nn;
      vec3 p=vec3(0.,.045,0.)+e*vec3(.400,.445,.385)+nn*(lift-.016*x*x*aB.x/.049);
      // 정수리에는 정자가 서 있다. 머리채가 마루를 뚫지 않게 그 밑으로 눕힌다
      if(p.y>.490)p.y=.490+.028*(1.-exp(-(p.y-.490)/.028));
      // 눈에 닿는 머리채는 알 속으로 파고들지 않고 겉을 타고 흐른다
      vec3 c=vec3(sign(p.x)*${EYES.L[0].toFixed(3)},${EYES.L[1].toFixed(3)},${EYES.L[2].toFixed(3)}),d=p-c;float far=length(d);return far<${(EYES.r*1.07).toFixed(4)}?c+d/max(far,1e-4)*(${(EYES.r*1.07).toFixed(4)}+far*.02):p;}
    void main(){float q=position.y,x=position.x*(1.-.62*smoothstep(.70,1.,q));vec3 n0,n1;vec3 p=on(q,x,n0),t=on(min(1.,q+.012),x,n1)-on(max(0.,q-.012),x,n1),c=on(q,min(1.,x+.1),n1)-on(q,max(-1.,x-.1),n1);
      vec4 w=modelMatrix*vec4(p,1.);mat3 M=mat3(modelMatrix);vW=w.xyz;vT=normalize(M*t);vX=normalize(M*c);vN=normalize(M*n0);vU=vec2((aC.y+.5+.485*position.x*aC.z)/4.,1.-(.015+.97*q));vL=vec3(aC.x,q,position.x);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:HAZE+OCC+`uniform sampler2D uLock;varying vec3 vW,vN,vT,vX;varying vec2 vU;varying vec3 vL;void main(){vec4 k=texture2D(uLock,vU);float a=clamp((k.a-.42)/max(fwidth(k.a),.08)+.5,0.,1.);if(a<.12)discard;
      vec3 v=normalize(cameraPosition-vW),n=normalize(vN+vX*(vL.z*1.25+(k.g-.5)*.5)),h=normalize(uSun+v);float q=vL.y,t=dot(vT,h),sh=pow(max(0.,1.-t*t),18.)*k.g,back=pow(max(0.,dot(-v,uSun)),2.);
      // 뭉치 속은 연보라로 가라앉고 겉은 희다
      float in0=clamp(k.r*.62+k.b*.46,0.,1.)*mix(.55,1.,smoothstep(0.,.22,q))*(1.-.52*vL.z*vL.z);vec3 c=mix(vec3(.44,.37,.57),vec3(1.,.975,.985),smoothstep(.04,.80,in0*vL.x));
      float o=mix(.55,1.,shade(vW,n));vec3 l=uCool*(.62+.34*n.y)*o+uHot*(smoothstep(-.35,.95,dot(n,uSun))*.80+.22*sh+.50*back*in0)+vec3(1.,.93,.90)*(.32+.24*n.z-.10*n.y)*o;{vec3 m=max(l-.72,0.);l=min(l,.72)+.26*(1.-exp(-m/.26));}/* 해를 바로 받아도 가닥이 하얗게 타지 않는다 */
      gl_FragColor=vec4(haze(c*l*mix(.60,.96,in0)*mix(.80,1.,vL.x),vW,.0035),a);
      #include <colorspace_fragment>
    }`})
  // 마지막 줄이 잔머리다. 느린 기기에서는 잔머리부터 덜어 낸다
  const all=A.length/4,o=new T.Mesh(g,m);o.frustumCulled=false;o.userData.thin=k=>{g.instanceCount=Math.round(all-130*Math.min(1,(1-k)*2.8))};return o
}
// 털 자리(빨강)와 뭉친 결(초록). 이음매 없이 되풀이된다
let seedMap
export function dots(){
  if(seedMap)return seedMap
  const n=512,d=new Uint8Array(n*n*4),h=new Float32Array(n*n);let s=17;const r=()=>(s=(s*16807)%2147483647)/2147483647
  for(let k=0;k<15000;k++){const x=r()*n,y=r()*n,v=.2+.8*r(),R=2.3;for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const X=(Math.floor(x)+i+n)%n,Y=(Math.floor(y)+j+n)%n,q=v*Math.max(0,1-Math.hypot(Math.floor(x)+i-x,Math.floor(y)+j-y)/R);if(q>h[Y*n+X])h[Y*n+X]=q}}
  const G=[4,8,16,32,64].map(m=>({m,a:Float32Array.from({length:m*m},r)}))
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){let v=0,w=.5;for(const {m,a} of G){const X=x*m/n,Y=y*m/n,i=X|0,j=Y|0,f=X-i,g=Y-j,F=f*f*(3-2*f),H=g*g*(3-2*g),q=(p,o)=>a[(o%m)*m+p%m];v+=w*((q(i,j)*(1-F)+q(i+1,j)*F)*(1-H)+(q(i,j+1)*(1-F)+q(i+1,j+1)*F)*H);w*=.55}
    const i=(y*n+x)*4;d[i]=255*Math.min(1,h[y*n+x]*1.2);d[i+1]=255*Math.min(1,Math.max(0,(v-.52)*2.+.5));d[i+3]=255}
  const t=seedMap=new T.DataTexture(d,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t
}
