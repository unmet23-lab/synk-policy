// 헤드셋이 없는 화면에서 진짜 방 노릇을 하는 거실. 블렌더에서 입체로 지어 해 질 녘과 밤의 빛을 겉면에 구워 두었다(art/house.py). 어디로 걸어가도 이음매가 벌어지지 않는다.
import * as T from '../three.module.js'
import {shared} from './fur.mjs'
import {unpack} from './unpack.mjs'
const at=f=>new URL('../assets/'+f,import.meta.url).href,get=(f,kind)=>fetch(at(f)).then(r=>{if(!r.ok)throw Error(f);return r[kind]()})
export async function makeRoom(){
  const load=f=>new T.TextureLoader().loadAsync(at(f)).then(t=>Object.assign(t,{colorSpace:T.NoColorSpace,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,anisotropy:8,flipY:false,needsUpdate:true}))
  const [data,raw,...pic]=await Promise.all([get('house.json','json'),get('house.bin','arrayBuffer'),...['house-eve','house-night','floor-eve','floor-night'].map(n=>load(n+'.webp'))]),d=unpack(raw),{lo,hi,top,window:W,lamp}=data
  const u={uDark:{value:0},uCover:{value:0}},[L,R,B,F]=data.floor
  const shader=(isFloor,eve,night)=>new T.ShaderMaterial({uniforms:{...u,uEve:{value:eve},uNight:{value:night},uTop:{value:new T.Vector2(...(isFloor?[top['floor-eve'],top['floor-night']]:[top['house-eve'],top['house-night']]))},uLo:{value:new T.Vector3(...lo)},uSpan:{value:new T.Vector3(...hi.map((v,i)=>v-lo[i]))},uEyeR:{value:eyeR}},toneMapped:false,side:T.DoubleSide,
    vertexShader:`uniform vec3 uLo,uSpan;varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vP=${isFloor?'position':'uLo+position*uSpan'};gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
    fragmentShader:shared.slice(shared.indexOf('vec3 show'))+`uniform sampler2D uEve,uNight;uniform vec2 uTop;uniform vec3 uEyeR;uniform float uDark,uCover;varying vec2 vUv;varying vec3 vP;
vec3 lit(sampler2D t,float k){return pow(texture2D(t,vUv).rgb,vec3(2.2))*k;}
void main(){vec3 eve=lit(uEve,uTop.x),night=lit(uNight,uTop.y);float q=smoothstep(0.,1.,uDark)*.35+uDark*.65,low=pow(1.-q,1.7),k=1.-low;      // 고양이에 드는 빛(light.mjs)과 같은 빠르기로 내려간다
vec3 c=eve*mix(.012,1.,low)+night*mix(0.,NIGHT,k);
${isFloor?`// 윤이 나는 마루: 창과 등이 결을 따라 길게 번져 비친다
 vec3 V=normalize(vP-uEyeR),r=vec3(V.x,-V.y,V.z);float grain=dot(eve,vec3(.33))/max(1e-4,uTop.x),fres=.035+.55*pow(1.-max(0.,-V.y),5.),soft=.10+.05*sin(vP.x*33.);
 float t=(${W.x.toFixed(2)}-vP.x)/max(1e-3,r.x);vec2 w=vec2(vP.z+r.z*t,vP.y+r.y*t);float s=.10+.16*t;float win=r.x>0.?smoothstep(${W.z[0].toFixed(2)}-s,${W.z[0].toFixed(2)}+s,w.x)*smoothstep(${W.z[1].toFixed(2)}+s,${W.z[1].toFixed(2)}-s,w.x)*smoothstep(${W.y[1].toFixed(2)}+s*1.6,${W.y[1].toFixed(2)}-s*1.6,w.y):0.;
 vec3 to=vec3(${lamp.map(v=>v.toFixed(2)).join(',')})-vP;float far=length(to);to/=far;vec3 e=to-r;float bulb=exp(-(e.x*e.x+e.z*e.z)*70.-e.y*e.y*9.)+.16*exp(-(e.x*e.x+e.z*e.z)*7.-e.y*e.y*2.2);
 c+=fres*(.55+.9*smoothstep(.1,.6,grain))*(win*vec3(.16,.24,.46)*mix(1.,.30,k)+bulb*vec3(2.6,1.35,.52)*low);`:''}
c*=1.-uCover*.985;gl_FragColor=vec4(show(c)+(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/200.,1.);}`.replace('NIGHT','1.0')})
  const group=new T.Group(),eyeR=new T.Vector3(),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(d.position,3,true));g.setAttribute('uv',new T.BufferAttribute(d.uv,2,true));g.setIndex(new T.BufferAttribute(d.index,1))
  const f=new T.BufferGeometry();f.setAttribute('position',new T.Float32BufferAttribute([L,0,F,R,0,F,R,0,B,L,0,B],3));f.setAttribute('uv',new T.Float32BufferAttribute([0,1,1,1,1,0,0,0],2));f.setIndex([0,1,2,0,2,3])
  // 고양이와 손에 가린 거실의 빛 계산을 줄인다. 깊이가 같아도 마루가 털을 덮지 않도록 한다
  const house=new T.Mesh(g,shader(false,pic[0],pic[1])),floor=new T.Mesh(f,shader(true,pic[2],pic[3]));for(const [m,o] of [[house,20],[floor,21]]){m.material.depthFunc=T.LessDepth;m.renderOrder=o;m.frustumCulled=false;group.add(m)}
  return {group,u,data,set(dark,cover,eye){u.uDark.value=dark;u.uCover.value=cover;if(eye)group.worldToLocal(eyeR.copy(eye))}}
}
