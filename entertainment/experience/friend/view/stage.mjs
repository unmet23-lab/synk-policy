// 카메라 영상 한 장 위에 세계를 얹는 차례: 사람 모양 다듬기 → 몸의 깊이 → 가상 물건 → 진짜 위에 지는 그림자 → 한 장으로
import {T,U,v3} from './kit.mjs'
import {J,sub,len,mix,add,dot} from '../logic/body.mjs'
import {readLight} from '../logic/light.mjs'
const QUAD=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`
const quad=(f,u)=>new T.ShaderMaterial({vertexShader:QUAD,fragmentShader:f,uniforms:u,depthTest:false,depthWrite:false,blending:T.NoBlending})
const CAM=`uniform sampler2D uCam;uniform vec2 uCrop;vec2 cuv(vec2 v){return .5+(v-.5)*uCrop;}vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}`
export class Stage{
  // keep: 그린 그림을 남겨 둔다. 한 장씩 떠내는 촬영(art/film.mjs)에서만 쓴다. 켜 두면 장마다 한 번 더 베낀다
  constructor(canvas,{small=false,people=1,keep=false}={}){
    const BLOBS=people>1?18:10;this.people=people
    const r=this.r=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:keep})
    r.outputColorSpace=T.LinearSRGBColorSpace;r.autoClear=false;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap;this.small=small
    this.scene=new T.Scene();this.eye=new T.PerspectiveCamera();this.eye.matrixAutoUpdate=false
    this.sun=new T.DirectionalLight(0xffffff,2);this.sun.castShadow=true;const s=this.sun.shadow;s.mapSize.setScalar(small?1024:2048);Object.assign(s.camera,{left:-1.25,right:1.25,top:1.35,bottom:-1.25,near:.5,far:7});s.camera.updateProjectionMatrix();s.bias=-.0006;s.normalBias=.006;s.radius=3.2
    this.sky=new T.HemisphereLight(0xffffff,0x888888,2);this.scene.add(this.sun,this.sun.target,this.sky)
    const rt=(type,extra={})=>new T.WebGLRenderTarget(4,4,{type,depthBuffer:false,...extra}),H=T.HalfFloatType
    this.matte=rt(T.UnsignedByteType);this.depth=rt(H,{format:T.RGBAFormat,depthBuffer:true,minFilter:T.NearestFilter,magFilter:T.LinearFilter});this.world=rt(H,{depthBuffer:true,samples:4});this.shade=rt(T.UnsignedByteType,{depthBuffer:true});this.half=rt(H);this.glow=rt(H);this.softA=rt(H);this.softB=rt(H)
    this.cam=new T.Texture()
    this.mask=null;this.crop=U.crop.value;const u=this.u={uAir:U.air,uSoftBody:U.soft,uCam:{value:null},uCrop:{value:this.crop},uMask:{value:null},uMaskPx:{value:new T.Vector2(1/360,1/640)},uHas:{value:0},uMatte:{value:this.matte.texture},uBody:{value:this.depth.texture},uWorld:{value:this.world.texture},uShade:{value:this.shade.texture},uGlow:{value:this.glow.texture},
      uGrow:U.grow,uTime:U.time,uUp:U.up,uFloor:U.floor,uHaze:U.haze,uTan:{value:new T.Vector2()},uFeet:{value:new T.Vector3()},uFeet2:{value:new T.Vector3()},uSun:{value:new T.Vector3()},uShadow:{value:.5},uTint:{value:new T.Color()},uGrain:{value:.012},uPx:{value:new T.Vector2()},uSrc:{value:null},uDir:{value:new T.Vector2()},uBlob:{value:Array.from({length:BLOBS},()=>new T.Vector4(0,0,0,0))},uSoft:{value:.8},uDim:{value:0}}
    // 사람 모양: 거친 마스크를 카메라의 색 경계에 맞춰 다시 자른다
    this.pMatte=quad(CAM+`varying vec2 vUv;uniform sampler2D uMask;uniform vec2 uMaskPx;uniform float uHas;void main(){vec2 p=cuv(vUv);vec2 m=vec2(p.x,1.-p.y);vec3 c=texture2D(uCam,p).rgb;float a=0.,w=0.,raw=texture2D(uMask,m).r;
      for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){vec2 o=vec2(float(i),float(j))*1.35*uMaskPx;vec3 d=texture2D(uCam,p+vec2(o.x,-o.y)).rgb-c;float k=exp(-dot(d,d)*85.-float(i*i+j*j)*.085)+1e-4;a+=k*texture2D(uMask,m+o).r;w+=k;}
      a=smoothstep(.34,.66,a/w);float sure=smoothstep(.02,.12,raw)*(1.-smoothstep(.9,.99,raw));a=mix(step(.5,raw),a,max(sure,.0));gl_FragColor=vec4(a*uHas);}`,u)
    // 두 읽기 사이의 사람 모양: 앞뒤 두 모양을 저마다 지금 장면의 몸 자리까지 옮긴 뒤 섞는다. 그냥 섞으면 걷는 사람의 얼굴이 뒤의 소나무에 덮인다
    this.man=rt(T.UnsignedByteType);this.pMan=quad(`varying vec2 vUv;uniform sampler2D uA,uB,uSoftBody;uniform vec2 uCrop;uniform float uMix,uSame;void main(){vec4 k=texture2D(uSoftBody,(vec2(vUv.x,1.-vUv.y)-.5)/uCrop+.5);float w=1.-k.a;vec2 d=w>.002?k.gb/w*uCrop*vec2(1.,-1.):vec2(0.);
      gl_FragColor=vec4(mix(texture2D(uA,vUv-d*uMix).r,texture2D(uB,vUv+d*(1.-uMix)).r,uMix*uSame));}`,{uSame:{value:1},uA:{value:null},uB:{value:null},uMix:{value:0},uSoftBody:u.uSoftBody,uCrop:u.uCrop})
    // 진짜 위에 지는 그늘: 물건이 드리운 그림자 + 닿은 자리의 눌림
    this.pShade=quad(CAM+`varying vec2 vUv;uniform sampler2D uMatte,uBody,uSrc;uniform vec2 uTan;uniform vec3 uUp;uniform float uFloor;uniform vec4 uBlob[${BLOBS}];
      void main(){float m=texture2D(uMatte,vUv).r,b=texture2D(uBody,vUv).r;vec2 s=texture2D(uSrc,vUv).rg;vec3 ray=vec3((vUv*2.-1.)*uTan,-1.);vec3 P=ray*b;float t=uFloor/dot(ray,uUp);vec3 F=ray*(t>0.?t:60.);float o=0.,q=0.;
      for(int i=0;i<${BLOBS};i++){vec4 k=uBlob[i];if(k.w>0.){vec3 d=P-k.xyz,e=F-k.xyz;float r=k.w*k.w;o+=exp(-dot(d,d)/r*1.6);q+=exp(-dot(e,e)/r);}}
      gl_FragColor=vec4(mix(s.g,s.r,m),clamp(mix(q,o,m),0.,1.),0.,1.);}`,u)
    this.pBlur=quad(`varying vec2 vUv;uniform sampler2D uSrc;uniform vec2 uDir;void main(){vec4 c=texture2D(uSrc,vUv)*.227;c+=(texture2D(uSrc,vUv+uDir*1.385)+texture2D(uSrc,vUv-uDir*1.385))*.316;c+=(texture2D(uSrc,vUv+uDir*3.23)+texture2D(uSrc,vUv-uDir*3.23))*.0703;gl_FragColor=c;}`,{uSrc:u.uSrc,uDir:u.uDir})
    this.pOut=quad(CAM+`varying vec2 vUv;uniform sampler2D uMatte,uSoftBody,uWorld,uShade,uGlow,uAir;uniform vec2 uTan,uPx;uniform vec3 uUp,uHaze,uTint,uFeet,uFeet2;uniform float uFloor,uGrow,uTime,uShadow,uGrain,uSoft,uDim;
      float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float hi(ivec2 q){uvec2 u=uvec2(q+ivec2(32768))*uvec2(1597334677u,3812015801u);uint n=(u.x^u.y)*1597334677u;return float(n>>8)/16777215.;}
      float n2(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hi(i),hi(i+ivec2(1,0)),f.x),mix(hi(i+ivec2(0,1)),hi(i+ivec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){return n2(p)*.5+n2(p*2.1+3.)*.28+n2(p*4.3+9.)*.15+n2(p*8.7)*.07;}
      vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));}
      void main(){vec2 p=cuv(vUv);vec3 c=lin(texture2D(uCam,p).rgb);float m=texture2D(uMatte,vUv).r,b=texture2D(uSoftBody,vUv).r;vec2 s=texture2D(uShade,vUv).rg;
        float dark=1.-(1.-s.x*uShadow)*(1.-s.y*.72);c*=mix(vec3(1.),uTint,dark);
        // 아래로 갈수록 안개에 잠겨, 서 있는 사람이 멀고 큰 것으로 읽힌다
        vec3 ray=vec3((vUv*2.-1.)*uTan,-1.);float t=uFloor/dot(ray,uUp);vec3 F=ray*(t>0.?min(t,30.):30.),P=ray*b;float hb=dot(P,uUp)-uFloor;
        float wob=fbm(vUv*vec2(5.,7.)+vec2(uTime*.05,-uTime*.03));float body=smoothstep(.62,.06,hb+(wob-.5)*.42)*.80;
        float r=min(length((F-uFeet)*vec3(1.,1.,.8)),length((F-uFeet2)*vec3(1.,1.,.8)));float room=smoothstep(1.75,.25,r+(wob-.5)*1.1)*.88*step(0.,t);
        float fog=mix(room,body,m)*uGrow;c=mix(c,uHaze*1.25*texture2D(uAir,p).rgb*3.*(.90+.22*wob),fog);c*=1.-uDim*(1.-m)*.22;
        // 가상 물건은 카메라의 선명도와 결에 맞춘다
        vec4 w=texture2D(uWorld,vUv)*.40;for(int i=0;i<4;i++){vec2 o=vec2(i<2?1.:-1.,(i==0||i==3)?1.:-1.)*uPx*uSoft*.5;w+=texture2D(uWorld,vUv+o)*.15;}
        c=c*(1.-w.a)+w.rgb;c+=texture2D(uGlow,vUv).rgb*.10;
        vec3 o=srgb(clamp(c,0.,4.));o=min(o,1.);float g=h2(floor(vUv/uPx*.75)+fract(uTime*7.13)*91.)-.5;o+=g*uGrain*w.a*2.;gl_FragColor=vec4(o,1.);}`,u)
    this.flat=new T.OrthographicCamera(-1,1,1,-1,0,1);this.plane=new T.Mesh(new T.PlaneGeometry(2,2));this.plane.frustumCulled=false
    this.buildBody();this.resize()
  }
  // 몸의 덩어리: 화면에 그리지 않고 깊이와 그림자를 받는 데만 쓴다
  buildBody(){
    const D=new T.ShaderMaterial({uniforms:{uGo:{value:new T.Vector4()}},vertexShader:'uniform vec4 uGo;varying vec3 d;void main(){vec4 p=modelViewMatrix*vec4(position,1.);d=vec3(-p.z,mix(uGo.xy,uGo.zw,clamp(position.y+.5,0.,1.)));gl_Position=projectionMatrix*p;}',fragmentShader:'varying vec3 d;void main(){gl_FragColor=vec4(d,0.);}'})
    // 깊이 곁에, 앞뒤 두 읽기 사이에 그 자리가 화면에서 움직인 만큼을 함께 적는다(몸이 있는 자리는 알파가 0)
    const go=function(){D.uniforms.uGo.value.copy(this.userData.go);D.uniformsNeedUpdate=true}
    const tube=new T.CylinderGeometry(1,1,1,16,1,true),ball=new T.SphereGeometry(1,18,12);this.flesh=new T.Scene();this.catch=new T.Scene();this.catch.add(new T.AmbientLight(0xffffff,0));this.parts=[]
    const shadow=red=>{const m=new T.ShadowMaterial({opacity:1});m.color.set(red?0xff0000:0x00ff00);m.blending=T.CustomBlending;m.blendEquation=T.MaxEquation;m.blendSrc=T.SrcAlphaFactor;m.blendDst=T.OneFactor;m.depthTest=red;m.depthWrite=red;m.toneMapped=false;m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace(/gl_FragColor = vec4\( color, (.+?) \);/,'gl_FragColor=vec4(color*($1),1.);')};return m},red=shadow(true),green=shadow(false)
    const put=g=>{const a=new T.Mesh(g,D),b=new T.Mesh(g,red);a.userData.go=new T.Vector4();a.onBeforeRender=go;a.matrixAutoUpdate=b.matrixAutoUpdate=false;a.frustumCulled=b.frustumCulled=false;b.receiveShadow=true;this.flesh.add(a);this.catch.add(b);const o={a,b};this.parts.push(o);return o}
    this.crew=Array.from({length:this.people},()=>({limb:Array.from({length:10},()=>put(tube)),knob:Array.from({length:14},()=>put(ball))}));this.ground=new T.Mesh(new T.PlaneGeometry(6,6),green);this.ground.receiveShadow=true;this.ground.frustumCulled=false;this.catch.add(this.ground)
  }
  setBody(b){this.setBodies([b])}
  // 자리마다 한 사람. 빈자리는 null. from, to는 이 장면을 감싼 앞뒤 읽기의 몸들이다
  setBodies(list,from,to){
    this.crew.forEach((c,i)=>{const on=!!list[i];for(const o of [...c.limb,...c.knob])o.a.visible=o.b.visible=on;if(on)this.flesh1(c,list[i],from?.[i],to?.[i])})
    const here=list.filter(Boolean),n=here.length;if(!n)return
    const b=here[0],up=v3(b.up,new T.Vector3()),feet=here.map(b=>add(b.hips,b.up,b.floor-dot(b.hips,b.up))),mean=l=>l.reduce((s,p)=>add(s,p,1/n),[0,0,0])
    this.ground.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),up);this.clear=here.reduce((s,b)=>s+b.D/n,0)
    U.up.value.copy(up);U.floor.value=here.reduce((s,b)=>s+b.floor/n,0);const e=1.25*U.wide.value,sc=this.sun.shadow.camera;if(Math.abs(sc.right-e)>.04){Object.assign(sc,{left:-e,right:e,top:e*1.08,bottom:-e});sc.updateProjectionMatrix()}
    this.u.uFeet.value.set(...feet[0]);this.u.uFeet2.value.set(...feet[n-1]);this.ground.position.set(...mean(feet));this.sun.target.position.set(...add(mean(here.map(b=>b.neck)),b.up,-.25));this.has=true
  }
  // 몸을 이루는 마디와 덩이: [한끝, 다른 끝, 굵기], [자리, 너비, 높이, 두께, 몸을 따라 기우는지]
  bones(b){
    const a=b.at,rods=[],orbs=[],rod=(...v)=>rods.push(v),orb=(p,x,y=x,z=x,lean=false)=>orbs.push([p,x,y,z,lean])
    for(const s of ['L','R']){const A=b.arms[s].line,sh=a[J['sh'+s]],el=a[J['el'+s]],wr=a[J['wr'+s]],r1=Math.min(.10,A[9].r),r2=Math.min(.09,A[4].r);rod(sh,el,r1*.95);rod(el,wr,r2*.95);orb(sh,r1*1.12);orb(el,(r1+r2)/2);orb(wr,r2*.8);orb(b.arms[s].palm,.05,.05,.03);rod(a[J['hip'+s]],a[J['kn'+s]],.085);rod(a[J['kn'+s]],a[J['an'+s]],.065);orb(a[J['kn'+s]],.075)}
    rod(b.neck,b.ears,.06);rod(a[J.shL],a[J.shR],.075)
    const w=len(sub(a[J.shL],a[J.shR])),h=len(sub(b.neck,b.hips));orb(mix(b.hips,b.neck,.62),w*.50,h*.44,.125,true);orb(mix(b.hips,b.neck,.18),w*.44,h*.38,.125,true)
    orb(add(b.ears,b.headUp,.035),.092,Math.max(.10,this.crownFit??.125),.105,true);orb(b.hips,w*.43,.12,.12,true);while(orbs.length<14)orb(b.hips,.01)
    return {rods,orbs}
  }
  flesh1({limb,knob},b,from,to){
    const Q=new T.Quaternion(),Y=new T.Vector3(0,1,0),d=new T.Vector3(),m=new T.Matrix4(),q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(v3(b.right,new T.Vector3()),v3(b.spine,new T.Vector3()),v3(b.face,new T.Vector3())))
    const now=this.bones(b),A=from&&to?this.bones(from):null,B=A&&this.bones(to),{x:tx,y:ty}=this.u.uTan.value
    const put=(o)=>{o.a.matrix.copy(m);o.b.matrix.copy(m)},moved=(o,p,p2,r,r2)=>{const go=(p,q)=>[(q[0]/-q[2]-p[0]/-p[2])/tx/2,(q[1]/-q[2]-p[1]/-p[2])/ty/2];if(p)o.a.userData.go.set(...go(p,p2),...go(r,r2));else o.a.userData.go.set(0,0,0,0)}
    now.rods.forEach(([p,e,r],i)=>{const l=len(sub(e,p));Q.setFromUnitVectors(Y,v3(sub(e,p),d).normalize());m.compose(v3(mix(p,e,.5),new T.Vector3()),Q,new T.Vector3(r,l,r));put(limb[i]);moved(limb[i],A?.rods[i][0],B?.rods[i][0],A?.rods[i][1],B?.rods[i][1])})
    now.orbs.forEach(([p,x,y,z,lean],i)=>{m.compose(v3(p,new T.Vector3()),lean?q:Q.identity(),new T.Vector3(x,y,z));put(knob[i]);const s=A?.orbs[i][0],e=B?.orbs[i][0];moved(knob[i],s,e,s,e)})
  }
  setCamera(video,aspect,focal){const size=video.width+'x'+video.height;if(this.size!==size||!this.u.uCam.value){this.size=size;this.cam.dispose();this.cam=new T.Texture(video);this.cam.generateMipmaps=false;this.cam.minFilter=T.LinearFilter;this.cam.colorSpace=T.NoColorSpace;this.u.uCam.value=this.cam}
    this.cam.image=video;this.cam.needsUpdate=true;this.aspect=aspect;this.focal=focal;this.fit()}
  // 앞뒤로 읽은 두 사람 모양(8비트)을 k만큼 섞는다. 이미 올린 것은 다시 올리지 않는다.
  // 그사이 누가 들어오거나 나갔으면(same이 거짓) 섞지 않고 앞 모양만 옮긴다. 자세도 그때까지는 앞 장의 사람만 있다
  setMasks(a,b,k,same=true){
    a??=b;b??=a;this.u.uHas.value=b?1:0;if(!b)return
    const P=this.pair??=[{},{}],put=(m,not)=>{let s=P.find(s=>s.m===m);if(s)return s;s=P[0]===not?P[1]:P[0]
      if(s.t?.image.width!==m.w||s.t.image.height!==m.h){s.t?.dispose();s.t=new T.DataTexture(m.bits,m.w,m.h,T.RedFormat);s.t.minFilter=s.t.magFilter=T.LinearFilter;s.t.unpackAlignment=1}
      s.t.image.data=m.bits;s.t.needsUpdate=true;s.m=m;return s}
    const held=P.find(s=>s.m===b),x=put(a,held),y=put(b,x);this.u.uMaskPx.value.set(1/b.w,1/b.h);this.blend=x!==y&&k>0&&k<1
    if(!this.blend){this.u.uMask.value=(k>=1?y:x).t;return}
    if(this.man.width!==b.w||this.man.height!==b.h)this.man.setSize(b.w,b.h);const n=this.pMan.uniforms;n.uA.value=x.t;n.uB.value=y.t;n.uMix.value=k;n.uSame.value=+same;this.u.uMask.value=this.man.texture
  }
  setMask(m){this.u.uHas.value=m?1:0;this.blend=false;if(!m)return;this.u.uMask.value=this.mask;const n=m.w*m.h;if(!this.mask||this.mask.image.width!==m.w||this.mask.image.height!==m.h){this.mask?.dispose();this.mask=new T.DataTexture(new Uint8Array(n),m.w,m.h,T.RedFormat);this.mask.minFilter=this.mask.magFilter=T.LinearFilter;this.mask.unpackAlignment=1;this.u.uMask.value=this.mask;this.u.uMaskPx.value.set(1/m.w,1/m.h)}
    const o=this.mask.image.data,k=this.old?.length===n?this.old:(this.old=new Float32Array(m.data));for(let i=0;i<n;i++){k[i]+=(m.data[i]-k[i])*.72;o[i]=k[i]*255}this.mask.needsUpdate=true}
  setLight(px,w,h,mask){this.setAir(px,w,h,mask);const l=readLight(px,w,h,mask),k=this.lit?.06:1,m=(a,b)=>a.map((v,i)=>v+(b[i]-v)*k);const c=this.lit=this.lit?{dir:m(this.lit.dir,l.dir),sky:m(this.lit.sky,l.sky),ground:m(this.lit.ground,l.ground),sun:m(this.lit.sun,l.sun),level:this.lit.level+(l.level-this.lit.level)*k,contrast:this.lit.contrast+(l.contrast-this.lit.contrast)*k,noise:l.noise}:l
    this.sun.color.setRGB(...c.sun);this.sun.intensity=Math.PI*c.level*(1.15+1.2*c.contrast);this.sky.color.setRGB(...c.sky);this.sky.groundColor.setRGB(...c.ground);this.sky.intensity=Math.PI*c.level*.86;this.sun.position.copy(this.sun.target.position).add(new T.Vector3(...c.dir).multiplyScalar(3.4))
    this.u.uSun.value.set(...c.dir);U.haze.value.setRGB(...c.sky.map((v,i)=>(v*.72+c.sun[i]*.28)*c.level*1.02));this.u.uShadow.value=.44+.28*c.contrast;this.u.uTint.value.setRGB(...c.sky.map(v=>v*.10));this.u.uGrain.value=.010+c.noise}
  // 자리마다의 빛: 사람을 뺀 방을 성긴 그림으로 줄여, 등불 곁의 구름은 노랗게 창 곁은 푸르게 물들인다
  setAir(px,w,h,mask){
    const W=w>h?20:12,H=w>h?12:20,n=W*H,a=new Float32Array(n*4),L=v=>(v/255)**2.2
    for(let y=0;y<h;y+=3)for(let x=0;x<w;x+=3){if(mask&&mask.data[Math.min(mask.h-1,y*mask.h/h|0)*mask.w+Math.min(mask.w-1,x*mask.w/w|0)]>.3)continue;const i=(y*w+x)*4,o=((H-1-(y*H/h|0))*W+(x*W/w|0))*4;for(let k=0;k<3;k++)a[o+k]+=Math.min(.6,L(px[i+k]));a[o+3]++}
    let s=a;for(let r=0;r<3;r++){const t=new Float32Array(n*4);for(let y=0;y<H;y++)for(let x=0;x<W;x++)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){const X=Math.min(W-1,Math.max(0,x+i)),Y=Math.min(H-1,Math.max(0,y+j));for(let k=0;k<4;k++)t[(y*W+x)*4+k]+=s[(Y*W+X)*4+k]}s=t}
    const m=[0,0,0,0];for(let i=0;i<n;i++)for(let k=0;k<4;k++)m[k]+=s[i*4+k];const g=(m[0]+m[1]+m[2])/3/(m[3]||1)||1,tone=[0,1,2].map(k=>m[k]/(m[3]||1)/g||1)
    const now=this.airNow?.length===n*4?this.airNow:null,q=now??(this.airNow=new Float32Array(n*4));for(let i=0;i<n;i++)for(let k=0;k<3;k++){const v=Math.min(2.6,Math.max(.35,s[i*4+3]?s[i*4+k]/s[i*4+3]/g/tone[k]:1));q[i*4+k]+=(v-q[i*4+k])*(now?.08:1)}
    if(U.air.value.image.width!==W||U.air.value.image.height!==H){U.air.value.dispose();const t=U.air.value=new T.DataTexture(new Uint8Array(n*4),W,H);t.minFilter=t.magFilter=T.LinearFilter}
    const d=U.air.value.image.data;for(let i=0;i<n*4;i++)d[i]=i%4===3?255:Math.min(255,q[i]*85);U.air.value.needsUpdate=true}
  blobs(list){this.u.uBlob.value.forEach((v,i)=>{const b=list[i];b?v.set(...b.p,b.r):v.set(0,0,0,0)})}
  fit(){const a=this.W/this.H,v=this.aspect??a;a>v?this.crop.set(1,v/a):this.crop.set(a/v,1);const f=this.focal??.76,x=this.crop.x*v/2/f,y=this.crop.y/2/f,n=.05;this.u.uTan.value.set(x,y);this.eye.projectionMatrix.makePerspective(-x*n,x*n,y*n,-y*n,n,40);this.eye.projectionMatrixInverse.copy(this.eye.projectionMatrix).invert()}
  // 그리기가 버거운 기기에서 해상도와 그림자를 함께 낮춘다
  sharpen(k){if(k===(this.sharp??1))return;this.sharp=k;const s=this.sun.shadow;s.mapSize.setScalar(this.small||k<1?1024:2048);s.map?.dispose();s.map=null;this.resize()}
  resize(w=this.r.domElement.clientWidth||2,h=this.r.domElement.clientHeight||2,ratio=Math.min(devicePixelRatio||1,this.small?2:2)){this.r.setPixelRatio(1);w=Math.round(w*ratio);h=Math.round(h*ratio);const c=Math.min(1,1920/Math.max(w,h))*(this.sharp??1);w=Math.round(w*c);h=Math.round(h*c);this.W=w;this.H=h;this.r.setSize(w,h,false);const s=(t,k)=>t.setSize(Math.max(2,Math.round(w*k)),Math.max(2,Math.round(h*k)));s(this.matte,.6);s(this.depth,.4);s(this.world,1);s(this.shade,.5);s(this.half,.5);s(this.glow,.25);s(this.softA,.12);s(this.softB,.12);U.soft.value=this.softB.texture;U.res.value.set(w,h);this.u.uPx.value.set(1/w,1/h);U.matte.value=this.matte.texture;U.body.value=this.depth.texture;this.fit()}
  pass(m,to,src){if(src)this.u.uSrc.value=src;this.plane.material=m;this.r.setRenderTarget(to);this.r.render(this.plane,this.flat)}
  draw(){
    const r=this.r;if(!this.u.uCam.value)return
    const C=new T.Color();r.setRenderTarget(this.depth);r.setClearColor(C.setRGB(this.clear??3,0,0),1);r.clear();if(this.has)r.render(this.flesh,this.eye)
    // 뼈대는 옷보다 가늘어 테두리에서 깊이가 끊긴다. 부드러운 구름은 번지게 한 깊이를 본다
    let from=this.depth.texture;for(const k of [9,18]){this.u.uDir.value.set(k/this.W,0);this.pass(this.pBlur,this.softA,from);this.u.uDir.value.set(0,k/this.H);this.pass(this.pBlur,this.softB,this.softA.texture);from=this.softB.texture}
    if(this.blend)this.pass(this.pMan,this.man)
    this.pass(this.pMatte,this.matte)
    r.setRenderTarget(this.world);r.setClearColor(0,0);r.clear();r.shadowMap.autoUpdate=true;r.render(this.scene,this.eye)
    // 그림자 지도는 방금 만든 것을 그대로 다시 쓴다
    r.setRenderTarget(this.shade);r.setClearColor(0,1);r.clear()
    if(this.has){r.shadowMap.autoUpdate=false;this.catch.add(this.sun,this.sun.target);r.render(this.catch,this.eye);this.scene.add(this.sun,this.sun.target);r.shadowMap.autoUpdate=true}
    this.pass(this.pShade,this.half,this.shade.texture);this.u.uDir.value.set(1.4/this.W*2,0);this.pass(this.pBlur,this.shade,this.half.texture);this.u.uDir.value.set(0,1.4/this.H*2);this.pass(this.pBlur,this.half,this.shade.texture);this.u.uShade.value=this.half.texture
    this.u.uDir.value.set(4/this.W,0);this.pass(this.pBlur,this.glow,this.world.texture);this.u.uGlow.value=this.glow.texture
    this.pass(this.pOut,null)
  }
}
