// 손가락만 한 몽글. 승인된 모형 위에 털을 열네 겹으로 세우고, 걸음과 매달림과 떨어짐에 따라 몸 전체가 늘었다 줄었다 한다
import {T,U,model,real,v3,facing} from './kit.mjs'
import {add,mul,sub,unit,mix,dot} from '../logic/body.mjs'
import {RULE} from '../logic/climb.mjs'
const SHELL=14
const BEND=`uniform vec4 uPose,uGait;
vec3 bend(vec3 p){float y=clamp(p.y,0.,1.1),k=1.-smoothstep(0.,.55,y);float a=atan(p.x,p.z);p.xz*=1.+k*(uGait.y*sin(uGait.x-p.z*5.)+.035*sin(a*4.5+uGait.z)*uGait.w);p.y+=k*.05*uGait.w*sin(a*3.-uGait.z)*step(.02,length(p.xz));p.y*=uPose.x;p.xz*=inversesqrt(max(.3,uPose.x));p.x+=uPose.y*y*y;p.z+=uPose.z*y*y;return p;}
`
export async function mongle(scene){
  const g=await model('mongle'),u={uPose:{value:new T.Vector4(1,0,0,0)},uGait:{value:new T.Vector4(0,0,0,0)},uFur:{value:dots()}},root=new T.Group();root.visible=false;scene.add(root)
  const NOISE=`uniform sampler2D uFur;varying vec3 vRest;varying float vH;
    float fur(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;return texture2D(uFur,p.zy*3.4).r*w.x+texture2D(uFur,p.xz*3.4).r*w.y+texture2D(uFur,p.xy*3.4).r*w.z;}
    float lump(vec3 p){vec3 w=vec3(.33);return texture2D(uFur,p.zy*.23).g*w.x+texture2D(uFur,p.xz*.23+.3).g*w.y+texture2D(uFur,p.xy*.23+.6).g*w.z;}`
  const wool=real({roughness:1},{key:'wool',bias:.028,
    vertex:{pars:BEND+'attribute float shell;varying vec3 vRest;varying float vH;varying vec3 vN0;',at:'vRest=position;vN0=normal;vH=shell;vec3 grow=normalize(normal+vec3(0.,-.55,0.)*shell+.35*sin(position.yzx*9.));transformed=bend(position+grow*shell*.062);'},
    fragment:NOISE+'varying vec3 vN0;',
    color:`float f=fur(vRest,vN0);if(vH>.01&&f<vH*.92+.04)discard;float l=lump(vRest);vec3 deep=vec3(.665,.111,.066),mid=vec3(.784,.168,.107),pale=vec3(.863,.262,.174);diffuseColor.rgb=mix(mix(deep,mid,smoothstep(.25,.5,l)),pale,smoothstep(.5,.78,l))*mix(.40,1.02,sqrt(vH))*mix(.58,1.10,smoothstep(-.75,.80,vN0.y))*mix(.66,1.,smoothstep(.02,.34,vRest.y));`})
  wool.userData.u=u
  const plain=(o,key)=>{const m=real(o,{key,bias:.030,vertex:{pars:BEND,at:'transformed=bend(position*1.0);'}});m.userData.u=u;return m}
  const skin=new T.InstancedBufferGeometry();skin.index=g.skin.index;for(const k of ['position','normal','uv'])skin.setAttribute(k,g.skin.attributes[k]);skin.setAttribute('shell',new T.InstancedBufferAttribute(new Float32Array(SHELL).map((_,i)=>i/(SHELL-1)),1));skin.instanceCount=SHELL
  const body=new T.Mesh(skin,wool),cast=new T.Mesh(g.skin,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})),line=new T.Mesh(g.stitch,plain({color:'#F3E6CF',roughness:.8},'thread'))
  // 실땀은 털 위로 올라와 있어야 보인다
  line.scale.set(1.045,1,1.045)
  const bead=new T.MeshStandardMaterial(),eyes={open:new T.Mesh(g.open,plain({color:'#0B0B0C',roughness:.12},'bead')),joy:new T.Mesh(g.joy,plain({color:'#2B2422',roughness:.95},'joy')),sleep:new T.Mesh(g.sleep,plain({color:'#2B2422',roughness:.95},'joy'))}
  // 눈에 맺히는 창빛 하나
  const glint=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.92,depthTest:true}),spark=[-1,1].map(s=>{const m=new T.Mesh(new T.CircleGeometry(.0135,14),glint);m.position.set(s*.172-.018,.672,.448);return m})
  body.frustumCulled=cast.frustumCulled=false;cast.castShadow=true;body.receiveShadow=true;const all=[body,cast,line,...Object.values(eyes),...spark];for(const m of all)m.frustumCulled=false;for(const k of ['open','joy','sleep']){eyes[k].scale.set(1.02,1,1.05)}
  root.add(...all);const S={q:new T.Quaternion(),walk:0,sq:1,vsq:0,lean:0,face:[0,0,1],blink:0,land:0,first:true}
  function show(k){for(const n in eyes)eyes[n].visible=n===k;for(const m of spark)m.visible=k==='open'}
  return {root,state:S,
    kick(v){S.vsq+=v},
    update(c,b,grow,dt,t,ground){
      if(!b||!c.p||grow<.55){root.visible=false;return}
      root.visible=true;const speed=Math.abs(c.v??0),st=c.state,walk=st==='arm'&&!c.air&&!c.slide&&!c.hang
      if(walk)S.walk+=dt*speed*58
      // 몸은 용수철: 뛰면 길어지고 닿으면 눌린다
      const want=st==='sleep'?.80+.03*Math.sin(t*.0022):st==='leap'||st==='bridge'||st==='fall'?1.20:c.hang?1.26:c.slide?.90:walk?1+.10*Math.sin(S.walk*2):1+.018*Math.sin(t*.004)
      for(let i=0,n=Math.max(1,Math.ceil(dt/.02)),h=dt/n;i<n;i++){S.vsq+=((want-S.sq)*210-S.vsq*17)*h;S.sq=Math.min(1.5,Math.max(.55,S.sq+S.vsq*h))}
      // 어디를 보나: 걸을 때는 가는 쪽, 쉴 때는 친구 얼굴, 그 사이사이 우리 쪽
      const up=unit(mix(c.n??b.up,b.up,.25)),cam=unit(mul(c.p,-1)),eye=unit(sub(add(b.ears,b.headUp,.03),c.p));let to
      if(st==='shoulder')to=unit(add(cam,eye,.55+.35*Math.sin(t*.0011)));else if(st==='head'||st==='summit')to=unit(add(cam,c.way??cam,.35*Math.sin(t*.0014)));else if(st==='sleep')to=cam;else to=unit(add(cam,c.way,c.slide||c.hang?.35:1.05))
      S.face=S.first?to:unit(mix(S.face,to,Math.min(1,dt*6)));const q=facing(new T.Quaternion(),c.state==='fall'?unit(add(up,b.right,.35*Math.sin(t*.012))):up,S.face);S.first?S.q.copy(q):S.q.slerp(q,Math.min(1,dt*12));S.first=false
      let p=c.p;if(st==='head'&&ground)p=ground;if(c.hang)p=add(p,b.up,-RULE.size*.62)
      if(st==='lost')p=add(p,b.up,-.12*c.t)
      v3(add(p,cam,.022),root.position);root.quaternion.copy(S.q);const pop=Math.min(1,(grow-.55)/.2),k=RULE.size*pop*(st==='lost'?Math.max(.01,1-c.t):1);root.scale.setScalar(k)
      S.lean+=((walk?.10:c.slide?-.16:0)-S.lean)*Math.min(1,dt*8);u.uPose.value.set(S.sq,0,S.lean,0);u.uGait.value.set(S.walk,walk?.13:.02,t*.006,c.air||c.hang||c.slide?1.6:.5)
      S.blink=(t%3700)<110?1:0;show(st==='sleep'?'sleep':st==='summit'||(st==='head'&&c.t<1.6)||(st==='arm'&&c.t<.8&&c.dir<0)?'joy':S.blink?'sleep':'open')
    }}
}
// 털 자리(빨강)와 뭉친 결(초록)
function dots(){
  const n=256,d=new Uint8Array(n*n*4),h=new Float32Array(n*n);let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647
  for(let k=0;k<5200;k++){const x=r()*n,y=r()*n,v=.25+.75*r(),R=1.9;for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++){const X=(Math.floor(x)+i+n)%n,Y=(Math.floor(y)+j+n)%n,q=v*Math.max(0,1-Math.hypot(Math.floor(x)+i-x,Math.floor(y)+j-y)/R);if(q>h[Y*n+X])h[Y*n+X]=q}}
  const G=[8,16,32,64].map(m=>({m,a:Float32Array.from({length:m*m},r)})),noise=(x,y)=>{let v=0,w=.5;for(const {m,a} of G){const X=x*m/n,Y=y*m/n,i=X|0,j=Y|0,f=X-i,g=Y-j,F=f*f*(3-2*f),H=g*g*(3-2*g),q=(p,o)=>a[(o%m)*m+p%m];v+=w*((q(i,j)*(1-F)+q(i+1,j)*F)*(1-H)+(q(i,j+1)*(1-F)+q(i+1,j+1)*F)*H);w*=.5}return v}
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){const i=(y*n+x)*4;d[i]=255*Math.min(1,h[y*n+x]*1.25);d[i+1]=255*Math.min(1,Math.max(0,(noise(x,y)-.47)*1.7+.5));d[i+3]=255}
  const t=new T.DataTexture(d,n,n);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}
