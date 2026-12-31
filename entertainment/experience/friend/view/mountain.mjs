// 친구의 몸에 붙는 산: 어깨의 바위와 소나무, 머리 위 정자, 팔의 돌길, 발밑의 봉우리, 소매의 폭포
import {T,U,model,picture,real,share,v3,facing,spring,HIDE} from './kit.mjs'
import {onArm,add,sub,mul,mix,unit,dot,cross,len,J} from '../logic/body.mjs'
import {RULE,deck} from '../logic/climb.mjs'
const set=(o,p,up,to,s)=>{v3(p,o.position);facing(o.quaternion,up,to);o.scale.setScalar(Math.max(1e-4,s));o.visible=s>.002}
const shadow=o=>{o.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;m.frustumCulled=false}});return o}
export async function mountain(scene){
  const [rocks,pa,pb,pav,needle,...tx]=await Promise.all([model('rocks'),model('pineA'),model('pineB'),model('pavilion'),picture('needle'),
    ...['rock-ledge','rock-peak','rock-crag','pineA','pineB','pavilion'].flatMap(n=>[picture(n+'-c'),picture(n+'-n',false)])])
  const mat=(i,o={},x)=>real({map:tx[i*2],normalMap:tx[i*2+1],...o},x)
  const stone={ledge:mat(0,{roughness:.95}),peak:mat(1,{roughness:.95}),crag:mat(2,{roughness:.95})}
  needle.anisotropy=4
  // 솔잎: 앞뒤 구분 없이 덩어리의 결로 빛을 받고, 바람에 끝이 흔들리고, 해를 등지면 속까지 비친다
  // 진한 속은 깊이까지 쓰고, 성긴 끝은 한 번 더 부드럽게 얹어 바늘 끝이 깨지지 않게 한다
  const leaves=cut=>{const leaf=real({map:needle,transparent:cut===2,depthWrite:cut!==2,side:T.DoubleSide,roughness:.62},{key:'leaf',cut,
    vertex:{pars:'attribute vec4 color;varying vec2 vShade;',normal:'',at:'vShade=color.rg;float sw=sin(uTime*1.7+position.x*7.+position.z*5.)*.006*color.b;transformed+=vec3(sw,sw*.4,sw*.7);'},
    fragment:'varying vec2 vShade;',color:'diffuseColor.rgb*=mix(.16,.92,vShade.x*vShade.x)*mix(vec3(.70,.86,.78),vec3(1.10,.98,.72),vShade.y);'})
  const before=leaf.onBeforeCompile;leaf.onBeforeCompile=s=>{before(s);s.fragmentShader=s.fragmentShader.replace('float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;','float faceDirection=1.;').replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);nonPerturbedNormal=normal;')};return leaf},leaf=leaves(1),wisp=leaves(2)
  const thin=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:needle,alphaTest:.4,side:T.DoubleSide})
  const pine=(g,i)=>{const o=new T.Group(),a=new T.Mesh(g.trunk,mat(i)),b=new T.Mesh(g.leaf,leaf),c=new T.Mesh(g.leaf,wisp);shadow(o.add(a,b,c));b.customDepthMaterial=thin;c.castShadow=false;c.renderOrder=2;return o}
  const rock=(k,s)=>{const m=shadow(new T.Mesh(rocks[k],stone[k]));m.userData.s=s;return m}
  const P={L:pine(pa,3),R:pine(pb,4),L2:pine(pb,4),head:pine(pb,4)},K={L:rock('ledge',.105),R:rock('ledge',.115),head:rock('ledge',.105)}
  const hut=shadow(new T.Mesh(pav.pavilion,mat(5,{roughness:.8})))
  const step=[];for(const s of ['L','R'])for(const [u,k,z,t] of [[.90,'crag',.040,1],[.76,'ledge',.034,-1],[.60,'crag',.026,1],[.33,'ledge',.024,-1],[.20,'crag',.018,1]])step.push({s,u,z,t,m:rock(k,z)})
  const far=[[-.60,-.42,'peak',.27,.1],[.62,-.55,'peak',.34,1.7],[-.95,-.10,'crag',.20,.6],[.98,-.16,'crag',.22,2.6],[.34,-1.15,'peak',.40,4.],[-.30,-1.25,'crag',.36,3.1],[-.36,.40,'crag',.105,5.],[.42,.34,'crag',.12,2.],[-1.25,-.75,'peak',.46,2.2],[1.38,-.62,'peak',.52,.9],[-1.75,-.15,'peak',.40,5.1],[1.85,-.05,'crag',.34,3.7],[1.02,.42,'crag',.20,.4],[-1.10,.48,'crag',.22,4.4]].map(([x,z,k,s,r],i)=>{const m=rock(k,s),t=i%3===2||i>5&&i<8||i>11?null:pine(i%2?pa:pb,i%2?3:4);if(t)scene.add(t);return {x,z,s,r,m,t,k}})
  const bush=[['L',.71,.085],['R',.80,.105],['R',.55,.075],['L',.54,.07],['R',.27,.05]].map(([s,u,z],i)=>({s,u,z,m:pine(i%2?pa:pb,i%2?3:4)}));scene.add(...bush.map(q=>q.m))
  scene.add(...Object.values(P),...Object.values(K),hut,...step.map(q=>q.m),...far.map(q=>q.m))
  // 소매의 폭포: 팔이 움직이면 이미 떨어진 물은 제자리에서 마저 떨어진다
  const N=44,fall={}
  const water=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{uTime:U.time,uMatte:U.matte,uBody:U.body,uRes:U.res,uHaze:U.haze,uPlace:U.place,uAir:U.air,uCropG:U.crop},
    vertexShader:'attribute float along,thin;varying vec2 q;varying float d,k;void main(){k=thin;q=vec2(uv.x,along);vec4 p=modelViewMatrix*vec4(position,1.);d=-p.z;gl_Position=projectionMatrix*p;}',
    fragmentShader:HIDE+`uniform float uTime;uniform vec3 uHaze;varying vec2 q;varying float d,k;
      // 정수로 섞는다. sin으로 섞으면 칩마다 이웃 칸 값이 어긋나 물결이 가로로 끊긴다
      float h(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);return float((q.x^q.y)*1597334673u)*2.3283064e-10;}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){float x=q.x*2.-1.,y=q.y,t=sqrt(y+.05)*3.6-uTime*1.35;
        x+=(n(vec2(t*.9,2.))-.5)*.30*y;float w=n(vec2(x*2.6+3.,t*.55))-.5;
        float a1=n(vec2(x*7.+w*2.,t*1.5)),a2=n(vec2(x*19.+w*3.,t*3.1+7.)),a3=n(vec2(x*46.,t*7.5+3.)),clot=n(vec2(x*2.2+9.,t*2.6));
        float s=a1*.42+a2*.36+a3*.22,edge=1.-smoothstep(.30+.45*n(vec2(t*1.4,5.+sign(x)*3.)),1.,abs(x));
        // 위는 얇은 막, 아래로 갈수록 가닥과 물방울로 풀린다
        float strand=smoothstep(.34+.12*y,.74,s+.22*(clot-.5)),film=mix(.34,.06,smoothstep(0.,.5,y));
        float a=edge*mix(film,.86,strand)*smoothstep(0.,.05,y)*(1.-smoothstep(.80,1.,y+.16*(s-.5)))*mix(.0,1.,smoothstep(.15,.75,k));a*=shown(d,.075);
        vec3 c=uHaze*mix(vec3(1.),air(),.6)*mix(vec3(.60,.68,.76),vec3(1.16),smoothstep(.30,.95,strand*.75+a3*.35));gl_FragColor=vec4(c*a,a);}`})
  for(const s of ['L','R']){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(N*6),3));const uv=[],al=[],ix=[];for(let i=0;i<N;i++){uv.push(0,0,1,0);al.push(i/(N-1),i/(N-1));if(i<N-1)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
    g.setAttribute('uv',new T.BufferAttribute(new Float32Array(uv),2));g.setAttribute('along',new T.BufferAttribute(new Float32Array(al),1));g.setAttribute('thin',new T.BufferAttribute(new Float32Array(N*2).fill(1),1));g.setIndex(ix);const m=new T.Mesh(g,water);m.frustumCulled=false;m.renderOrder=5;scene.add(m);fall[s]={m,past:[],foot:null}}
  const G=2.3,V0=.35
  function pour(b,s,t,k){
    const f=fall[s],q=onArm(b.arms[s],(RULE.stream[0]+RULE.stream[1])/2),front=unit(add([0,0,1],b.up,-.1)),lip=add(add(q.c,front,q.r*1.02),b.up,-q.r*.1)
    const was=f.past[Math.min(2,f.past.length-1)],raw=was&&t>was.t?mul(sub(lip,was.lip),1000/(t-was.t)):[0,0,0],v=mix(f.past[0]?.v??[0,0,0],sub(raw,mul(b.up,dot(raw,b.up))),.45);f.past.unshift({t,lip,v,h:dot(lip,b.up)});while(f.past.length>120)f.past.pop()
    const pos=f.m.geometry.attributes.position,wide=.034*k,LEN=Math.max(.2,dot(lip,b.up)-b.floor-.24),thin=f.m.geometry.attributes.thin;f.m.visible=k>.02&&b.arms[s].vis>.35
    const top=dot(lip,b.up);let last=q.p,slip=0,at=0;for(let i=0;i<N;i++){
      let p,dir;const a=i/(N-1)
      if(i<6){const e=i/5;p=add(mix(q.p,lip,e),add(front,b.up,.8),q.r*.40*Math.sin(e*Math.PI));dir=q.dir}
      else{
        // 이 높이를 지나는 물이 언제 소매를 떠났는지 찾는다. 떠난 물은 팔의 빠르기를 조금 지닌 채 떨어진다
        const y=(i-5)/(N-6)*LEN*k,want=top-y,H=o=>{const e=(t-o.t)/1000;return o.h-(V0+.5*G*e)*e};let j=at;while(j<f.past.length-1&&H(f.past[j])>want)j++;at=Math.max(0,j-1)
        const o=f.past[j],n=f.past[at],hn=H(n),e=n===o?0:Math.min(1,Math.max(0,(hn-want)/Math.max(1e-4,hn-H(o)))),go=o=>add(o.lip,o.v,Math.min(.5,(t-o.t)/1000)*.38),l=mix(go(n),go(o),e);p=add(add(l,b.up,want-dot(l,b.up)),front,.018*Math.sqrt(y));dir=q.dir
        const s=len(sub(p,add(last,b.up,dot(sub(p,last),b.up))));slip+=(Math.min(1,s/.045)-slip)*.35}
      last=p;thin.setX(i*2,1-slip);thin.setX(i*2+1,1-slip)
      const flat=unit(add(mul(b.right,Math.sign(dot(dir,b.right))||1),front,.12)),w=wide*(.80+a*1.15);pos.setXYZ(i*2,...add(p,flat,-w));pos.setXYZ(i*2+1,...add(p,flat,w));if(i===N-1)f.foot=p
    }
    pos.needsUpdate=thin.needsUpdate=true
  }
  const blobs=[]
  return {fall,hut,blobs,
    // feet: 두 사람의 발치. 다리에 가린 봉우리는 조각나 보이므로 그 자리에서는 가라앉는다
    // at: 먼 봉우리를 둘 발치. 두 사람이면 가운데에 한 벌만 세우고, 다른 한 벌은 null로 감춘다
    update(b,grow,t,at=add(b.hips,b.up,b.floor-dot(b.hips,b.up)),feet=[]){
      blobs.length=0;const g=(a,z=.45)=>spring((grow-a)/z),flat=v=>unit(sub(v,mul(b.up,dot(v,b.up)))),fwd=flat(b.face)
      for(const [s,k] of [['L',1],['R',-1]]){
        const q=onArm(b.arms[s],.99),n=unit(add(add(b.up,q.n,.25),b.right,k*.10)),at=add(add(q.p,b.right,-k*.030),n,-.012);set(K[s],at,n,unit(add(fwd,b.right,k*.6)),K[s].userData.s*g(.16));blobs.push({p:at,r:.085*g(.16)})
        set(P[s],add(add(add(at,n,.020),b.right,k*.030),fwd,-.055),unit(add(b.up,b.right,k*.30)),fwd,(s==='L'?.34:.33)*g(.26,.55));pour(b,s,t,g(.50,.4))
      }
      const q=onArm(b.arms.L,.84);set(P.L2,add(add(q.p,[0,0,-1],.02),q.n,-.008),unit(add(b.up,q.n,.5)),b.right,.15*g(.36));P.L2.visible&&=dot(q.n,b.up)>.35
      for(const o of bush){const q=onArm(b.arms[o.s],o.u);set(o.m,add(add(q.p,[0,0,-1],.018),q.n,-.006),unit(add(b.up,q.n,.9)),[Math.sin(o.u*40),0,Math.cos(o.u*40)],o.z*g(.30+(1-o.u)*.3));o.m.visible&&=b.arms[o.s].vis>.35&&dot(q.n,b.up)>.2}
      for(const o of step){const q=onArm(b.arms[o.s],o.u);set(o.m,add(add(q.p,[0,0,1],o.t*.020),q.n,-o.z*.28),q.n,unit(add(q.dir,[0,0,1],o.t)),o.z*g(.20+(1-o.u)*.35));o.m.visible&&=b.arms[o.s].vis>.35;if(o.m.visible&&blobs.length<7&&o.u>.5)blobs.push({p:q.p,r:o.z*1.1})}
      const top=add(b.crown,b.headUp,-.022),hu=unit(add(b.headUp,b.up,.35)),hf=unit(add(flat(sub([0,0,0],b.crown)),b.right,-.16));set(K.head,top,hu,hf,K.head.userData.s*g(.40));set(hut,add(top,hu,.020),hu,hf,.225*g(.50));set(P.head,add(add(top,b.right,.085),hu,-.012),unit(add(hu,b.right,.35)),hf,.155*g(.56));blobs.push({p:top,r:.10*g(.40)})
      const foot=at,side=flat([1,0,0]),back=flat([0,0,-1])
      const W=U.wide.value;for(const [i,o] of far.entries()){if(!foot||i>7&&W<1.35){o.m.visible=false;if(o.t)o.t.visible=false;continue}const p=add(add(foot,side,o.x*(i>7?1:1+(W-1)*.25)),back,-o.z),clear=feet.reduce((m,q)=>Math.min(m,Math.max(0,Math.min(1,(Math.abs(dot(sub(p,q),side))-.20)/.16))),1),k=g(.34+i*.025,.42)*clear,h=o.k==='peak'?.55:.35;set(o.m,add(p,b.up,o.s*(h*k-.55)),b.up,[Math.cos(o.r),0,Math.sin(o.r)],o.s*k);if(o.t)set(o.t,add(add(p,b.up,o.s*(h*k+(o.k==='peak'?.34:.10))),b.right,o.s*.10),b.up,[Math.sin(o.r),0,Math.cos(o.r)],o.s*.50*g(.52+i*.03,.4)*clear)}
      // 몽글이 들어설 바닥
      this.floor=deck(b);this.hu=hu;return blobs
    },
    hide(){for(const o of [...Object.values(P),...Object.values(K),hut,...bush.map(q=>q.m),...step.map(q=>q.m),...far.flatMap(q=>q.t?[q.m,q.t]:[q.m]),fall.L.m,fall.R.m])o.visible=false}
  }
}
