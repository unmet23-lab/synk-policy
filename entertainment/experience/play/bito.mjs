// 앞에서 길을 보여 주는 비토. 승인된 모형을 bake/bito.py가 부품으로 내보낸 것이다.
// 입이 없으니 몸짓과 화면 눈으로 말한다. 할 일을 먼저 해 보이고, 뒤를 돌아본다.
import * as T from './three.module.js';
const PI=Math.PI,mix=(a,b,k)=>a+(b-a)*k,clip=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const TALL=1.35,DECK=.026; // 몽글의 키를 1로 지은 모형이다. 비토의 키는 1.47m가 된다
let data;
export async function loadBito(url='/art/bito.bin'){
  if(data)return;
  const b=await fetch(url).then(r=>{if(!r.ok)throw Error('bito');return r.arrayBuffer()}),n=new DataView(b).getUint32(0,true);
  const h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n)));let at=4+n;
  const take=(A,k)=>{const a=new A(b.slice(at,at+k*A.BYTES_PER_ELEMENT));at+=k*A.BYTES_PER_ELEMENT;return a};
  data=h.parts.map(([name,N,F,pivot])=>{
    const p=take(Int16Array,N*4),d=take(Int8Array,N*4),i=take(Uint16Array,F*3);at+=(4-at%4)%4;
    const pos=new Float32Array(N*3),dir=new Float32Array(N*3),look=new Float32Array(N*2);
    for(let k=0;k<N;k++){for(let q=0;q<3;q++){pos[k*3+q]=p[k*4+q]/32767*h.scale;dir[k*3+q]=d[k*4+q]/127}look[k*2]=p[k*4+3];look[k*2+1]=d[k*4+3]/127}
    return {name,pivot,pos,dir,look,index:i};
  });
}

/* 겉감: 하늘색 패딩, 흰 헬멧과 밑창, 산호색 배낭과 멜빵, 하늘이 비치는 화면, 네모 점 눈 */
function skin(eye,light){
  const m=new T.MeshStandardMaterial({roughness:.5,metalness:0,...eye&&{polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}});
  m.onBeforeCompile=s=>{
    s.uniforms.uSky={value:light};
    s.vertexShader='attribute vec2 look;varying vec2 vLook;varying vec3 vRest;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLook=look;vRest=position;');
    s.fragmentShader=`varying vec2 vLook;varying vec3 vRest;uniform float uSky;
      float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+1.),f.x),f.y),f.z);}
      uniform mat3 normalMatrix;
      float fold(vec3 p){return -abs(n3(p*vec3(34.,17.,34.))-.5)*1.3-abs(n3(p*vec3(70.,44.,70.)+4.)-.5)*.6;}
      `+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float t=floor(vLook.x+.5);
        vec3 c=t<.5?mix(vec3(.215,.462,.645),vec3(.468,.716,.855),smoothstep(.28,.74,n3(vRest*9.))):t<1.5?vec3(.880,.847,.807):t<2.5?vec3(.863,.823,.775):t<3.5?vec3(.871,.080,.042):t<4.5?vec3(.584,.042,.021):t<5.5?vec3(.397,.672,.823):t<6.5?vec3(.007,.015,.027):vec3(1.);
        diffuseColor.rgb=c*mix(.60,1.,smoothstep(0.,.9,vLook.y));`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=t<.5?.46:t<1.5?.46:t<2.5?.6:t<4.5?.42:t<5.5?.10:.24;')
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        if(t<.5){ // 바스락거리는 천의 잔 구김. 멀어지면 거둔다
          float near=1.-smoothstep(2.6,8.,length(vViewPosition));
          if(near>0.){vec2 e=vec2(.0035,0.);float k=fold(vRest);
            normal=normalize(normal-normalMatrix*(vec3(fold(vRest+e.xyy),fold(vRest+e.yxy),fold(vRest+e.yyx))-k)*near*.62);}
        }`)
      .replace('#include <opaque_fragment>',`vec3 toEye=normalize(vViewPosition);float f=1.-saturate(dot(normal,toEye));
        vec3 mirror=inverseTransformDirection(reflect(-toEye,normal),viewMatrix);
        vec3 sky=mix(vec3(.74,.82,.92),mix(vec3(.80,.89,1.),vec3(.34,.55,.86),smoothstep(.05,.8,mirror.y)),smoothstep(-.12,.10,mirror.y))*uSky;
        if(t>4.5&&t<5.5)outgoingLight=mix(outgoingLight,sky,.10+.72*pow(f,3.));
        else if(t>6.5)outgoingLight=vec3(1.);
        else outgoingLight+=sky*(t<.5?.20:t<2.5?.10:.12)*pow(f,3.)*vLook.y*vLook.y;
        #include <opaque_fragment>`);
  };
  return m;
}
function drawn(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t}

/* 비토의 보드: 짧고 통통하다. 바닥에는 몇 번째 실험인지 적어 둔다 */
function board(){
  const o=new T.Group(),R=56,C=6,L=.60,half=z=>{const a=Math.abs(z),w=.150+.022*Math.min(1,a/.4)**2;return a<.40?w:w*Math.sqrt(Math.max(0,1-((a-.40)/.201)**2))},rise=z=>.004+Math.max(0,Math.abs(z)-.40)**2*2.2;
  const side=(up,flip)=>{
    const p=[],uv=[],idx=[];
    for(let j=0;j<=R;j++){const z=L*Math.sin((j/R-.5)*PI),h=half(z);for(let i=0;i<=C;i++){const x=(i/C*2-1)*h;p.push(x,rise(z)+up,z);uv.push(x/.36+.5,.5-z/(L*2.02));if(i&&j){const a=j*(C+1)+i,q=[a-C-2,a-C-1,a-1,a-C-1,a,a-1];idx.push(...flip?q.reverse():q)}}}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g;
  };
  const wall=()=>{
    const p=[],idx=[];let n=0;
    for(const e of [-1,1])for(let j=0;j<=R;j++){const z=L*Math.sin((j/R-.5)*PI),x=half(z)*e;p.push(x,rise(z),z,x,rise(z)+DECK-.008,z);if(j){const q=[n-2,n-1,n,n-1,n+1,n];idx.push(...e<0?q.reverse():q)}n+=2}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
  };
  const top=drawn(256,860,(c,w,h)=>{c.fillStyle='#f4f1ec';c.fillRect(0,0,w,h)}),base=drawn(256,860,(c,w,h)=>{c.fillStyle='#f0503a';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.translate(w,0);c.scale(-1,1);c.textAlign='center';c.textBaseline='middle';c.font='800 210px Suit, sans-serif';[...'비토'].forEach((t,i)=>c.fillText(t,w/2,h/2+(i-.5)*220))});
  const add=(g,m)=>{const x=new T.Mesh(g,m);x.castShadow=true;o.add(x)};
  add(side(DECK-.008,true),new T.MeshStandardMaterial({map:top,roughness:.4}));add(side(0,false),new T.MeshStandardMaterial({map:base,roughness:.42}));add(wall(),new T.MeshStandardMaterial({color:0xf0503a,roughness:.4,side:T.DoubleSide}));
  return o;
}
/* 깃발: 새로 밟은 자리마다 하나씩 꽂는다 */
export function flag(text){
  const o=new T.Group(),pole=new T.Mesh(new T.CylinderGeometry(.012,.016,1.05,8),new T.MeshStandardMaterial({color:0xefeae4,roughness:.5}));pole.position.y=.52;
  const g=new T.PlaneGeometry(.52,.32,10,1);g.translate(.27,.88,0);
  const cloth=new T.Mesh(g,new T.MeshStandardMaterial({map:drawn(416,256,(c,w,h)=>{c.fillStyle='#f0503a';c.fillRect(0,0,w,h);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='800 108px Suit, sans-serif';c.letterSpacing='-0.05em';c.fillText(text,w/2,h*.53,w*.86)}),roughness:.75,side:T.DoubleSide}));cloth.material.emissiveMap=cloth.material.map;cloth.material.emissive.set(0xffffff);cloth.material.emissiveIntensity=.34;
  const rest=g.attributes.position.array.slice();o.add(pole,cloth);o.traverse(m=>m.castShadow=true);
  return {o,step(time){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=rest[i*3]-.01;p.setZ(i,Math.sin(time*.006-x*9)*.05*x/.5)}p.needsUpdate=true;g.computeVertexNormals()}};
}

const spring=(k,d)=>{let x=null,s=0;return {to(goal,dt){if(x===null){x=goal;return x}const n=Math.max(1,Math.ceil(dt/.01)),h=dt/n;for(let i=0;i<n;i++){s+=((goal-x)*k-s*d)*h;x+=s*h}return x},set(g){x=g;s=0},keep(){const a=x,b=s;return ()=>{x=a;s=b}}}};
/** 앞(-z)이 PI, 뒤(+z)가 0인 각. 비토는 왼발을 앞에 두고 오른쪽을 보고 선다. */
export const AHEAD=PI,BACK=0;
/** sky: 화면과 가장자리에 비치는 하늘의 밝기. 눈밭이 1이고, 어두운 무대에서는 낮춘다. */
export function bito({sky=1}={}){
  const all=new T.Group(),body=new T.Group(),deck=new T.Group(),fig=new T.Group(),part={},eyes={};
  all.add(body);body.add(deck,fig);deck.add(board());fig.scale.setScalar(TALL);
  const plain=skin(false,sky),lit=skin(true,sky);
  for(const {name,pivot,pos,dir,look,index} of data){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(dir,3));g.setAttribute('look',new T.BufferAttribute(look,2));g.setIndex(new T.BufferAttribute(index,1));
    const eye=name.startsWith('eye:'),m=new T.Mesh(g,eye?lit:plain);m.castShadow=!eye;m.receiveShadow=!eye;
    if(eye){eyes[name.slice(4)]=m;m.visible=false}else{const o=new T.Group();o.add(m);o.position.set(...pivot);o.userData.at=pivot;part[name]=o}
  }
  // 다리는 엉덩이에, 팔과 머리는 가슴에 매인다
  const {hip,chest,head,armL,armR,bootL,bootR}=part;fig.add(bootL,bootR,hip);hip.add(chest);chest.add(head,armL,armR);for(const e of Object.values(eyes))head.add(e);
  const from=(o,p)=>o.position.set(...o.userData.at.map((v,i)=>v-p.userData.at[i]));from(chest,hip);from(head,chest);from(armL,chest);from(armR,chest);
  const rest=new Map(Object.values(part).map(o=>[o,o.position.clone()]));
  const low=spring(210,17),tilt=spring(200,20),turn=spring(70,13),yaw=spring(95,15),up=[spring(120,12),spring(120,12)],fore=[spring(120,13),spring(120,13)],soft=spring(260,15);
  let eye='ready',blink=2,mood='';
  /** p: edge, tuck, air, vy, impact, grab, turning, wobble, idle. look: 머리가 보는 각, face: 몸이 보는 각, arms: [왼팔, 오른팔] 0 내림 1 옆 2 위, eye */
  function pose(p,dt,time){
    const deep=Math.abs(p.edge||0),breath=Math.sin(time*.0021),e=tilt.to((p.edge||0)+Math.sin(time*.027)*(p.wobble||0)*.5,dt);
    const want=p.air?(p.vy>1.2?-.22:p.vy<-3?-.05:.30)+(p.grab||0)*.7:.10+deep*.26+(p.tuck||0)*.92+(p.impact||0)*.75;
    const c=clip(low.to(want,dt),-.3,1.25),q=soft.to(p.air&&p.vy>1.2?1.10:1-.10*clip(c),dt); // 굽히면 납작해지고 솟으면 길어진다
    const face=turn.to(p.face??2.0-e*.16,dt),gaze=yaw.to(clip((p.look??AHEAD)-face,-2.3,2.3),dt);
    deck.rotation.z=-e*.24;fig.rotation.y=face;fig.position.y=DECK;
    // 신은 보드에 붙고, 몸은 그 사이에서 오르내린다
    for(const [o,s] of [[bootL,1],[bootR,-1]]){o.position.copy(rest.get(o));o.position.x+=s*.045;o.rotation.set(0,s*.24,0)}
    const roll=e*.24;fig.rotation.z=0;fig.position.x=0;deck.position.y=0;
    fig.quaternion.setFromAxisAngle(Z,-roll).multiply(Q.setFromAxisAngle(Y,face));
    const twist=gaze*.24;
    hip.position.copy(rest.get(hip));hip.position.y-=.075*clip(c)-.02*Math.min(0,c)*-1;hip.position.z-=.05*clip(c);hip.scale.set(1/Math.sqrt(q)*(1+.05*clip(c)),q,1/Math.sqrt(q)*(1+.05*clip(c)));
    hip.rotation.set(.10*clip(c),twist*.4,0);
    chest.position.copy(rest.get(chest));chest.position.y-=.038*clip(c)-breath*.0022;chest.rotation.set(.06+.40*clip(c)+(p.idle?0:.05),twist,-e*.10+Math.sin(time*.031)*(p.wobble||0)*.16);
    head.position.copy(rest.get(head));head.position.y-=.030*clip(c)-breath*.0030;
    const nod=(p.nod||0),yawHead=gaze-twist*1.4;
    head.rotation.order='YXZ';head.rotation.set(-.30*clip(c)+nod-(p.air?clip(p.vy*.02,-.10,.10):0),yawHead,(p.cock||0)+e*.12+Math.sin(time*.034)*(p.wobble||0)*.14);
    // 팔: 내리면 옆구리, 뜨면 벌어지고, 신나면 위로
    const arms=p.arms||(p.air?[1.25+clip(-p.vy*.05,-.2,.35),1.25+clip(-p.vy*.05,-.2,.35)]:[.42+deep*.42+(p.tuck||0)*.35+(p.wobble||0)*.8,.42+deep*.42+(p.tuck||0)*.35+(p.wobble||0)*.8]);
    for(const [i,o,s] of [[0,armL,1],[1,armR,-1]]){
      let a=arms[i],f=p.fore?.[i]??((p.tuck||0)*-.75*(p.air?0:1)+(p.idle?0:.12));
      if(p.grab&&s<0){a=mix(a,.30,p.grab);f=mix(f,1.0,p.grab)}
      const w=up[i].to(a,dt)+(p.idle?breath*.02:0),z=fore[i].to(f,dt);
      o.position.copy(rest.get(o));o.position.y+=.030*clip(w-1);o.rotation.set(-z,0,s*(w*1.30+.14)+(p.wave&&s===(p.wave>0?1:-1)?Math.sin(time*.013)*.34:0));
    }
    // 눈: 가끔 깜박이고, 시키는 대로 바뀐다
    blink-=dt;if(blink<-.12)blink=1.8+Math.random()*3.4;
    mood=p.eye||'ready';const shown=blink<0&&!['joy','wink','sleep'].includes(mood)?'sleep':mood;
    if(shown!==eye||!eyes[shown].visible){eyes[eye].visible=false;eyes[eye=shown].visible=true}
  }
  const v=new T.Vector3();
  const all_=[low,tilt,turn,yaw,soft,...up,...fore];
  return {all,body,deck,pose,
    /** 다음 자세로 곧장 선다. 사진을 찍을 때 쓴다. */
    snap(){for(const s of all_)s.set(null)},
    /** 지금 움직임을 적어 둔다. 돌려준 함수를 부르면 하던 움직임으로 이어진다. */
    keep(){const back=all_.map(s=>s.keep()),b=blink;return ()=>{back.forEach(f=>f());blink=b}},
    fresh(){for(const s of all_)s.set(0);soft.set(1);turn.set(2);yaw.set(1.1)},
    /** 말을 띄울 자리: 머리 위 */
    top:()=>head.localToWorld(v.set(0,.56,0))};
}
const Y=new T.Vector3(0,1,0),Z=new T.Vector3(0,0,1),Q=new T.Quaternion();
