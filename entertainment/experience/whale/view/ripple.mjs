// 진짜로 번지는 물결. 목소리, 고래의 몸, 떨어지는 물방울이 물낯을 밀면 벽에 부딪혀 돌아온다.
import * as T from '../three.module.js'
import {water} from './water.mjs'

const MAX=12,STEP=1/120,SPEED=2.1
const vert='varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}'
/** box: 방의 [왼, 오른, 안쪽, 앞쪽] */
export function makeRipple(box){
  const size=Math.max(box[1]-box[0],box[3]-box[2]),cx=(box[0]+box[1])/2,cz=(box[2]+box[3])/2,N=Math.min(256,Math.floor(size*.62/(SPEED*STEP)))   // 칸의 크기를 지켜야 작은 방에서도 물결이 터지지 않는다
  const make=()=>new T.WebGLRenderTarget(N,N,{type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,wrapS:T.ClampToEdgeWrapping,wrapT:T.ClampToEdgeWrapping})
  let a=make(),b=make(),left=0;const drops=Array.from({length:MAX},()=>new T.Vector4(0,0,1,0)),queue=[]
  const u={tWas:{value:null},uK:{value:(SPEED*STEP*N/size)**2},uDrop:{value:drops},uSize:{value:size},uAt:{value:new T.Vector2(cx,cz)},uHalf:{value:new T.Vector2((box[1]-box[0])/2,(box[3]-box[2])/2)},uCap:{value:new T.Vector4()},uCapV:{value:new T.Vector4()}}
  const m=new T.ShaderMaterial({uniforms:u,vertexShader:vert,depthTest:false,depthWrite:false,fragmentShader:`precision highp float;varying vec2 vUv;uniform sampler2D tWas;uniform float uK,uSize;uniform vec4 uDrop[${MAX}],uCap,uCapV;uniform vec2 uAt,uHalf;
void main(){vec2 e=vec2(1./${N}.,0.),p=(vUv-.5)*uSize;vec2 lim=uHalf/uSize;
  // 벽 너머는 벽에 붙은 값으로 읽어 물결이 되튄다
  #define AT(q) texture2D(tWas,clamp(q,.5-lim+e.x*.5,.5+lim-e.x*.5))
  vec4 was=AT(vUv);vec2 c=was.rg;float s=AT(vUv+e.xy).r+AT(vUv-e.xy).r+AT(vUv+e.yx).r+AT(vUv-e.yx).r;
  float h=c.r+(c.r-c.g)*.9965+uK*(s-4.*c.r);h*=.9992;
  for(int i=0;i<${MAX};i++){vec4 d=uDrop[i];if(d.w==0.)continue;float r=length(p+uAt-d.xy)/d.z;h+=d.w*exp(-r*r)*(1.-r*r*.9);}
  // 고래의 등이 지나가며 물을 민다
  if(uCapV.w>0.){vec2 a=uCap.xy,ab=uCap.zw-a,q=p+uAt-a;float k=clamp(dot(q,ab)/max(dot(ab,ab),1e-4),0.,1.);vec2 off=q-ab*k;float r=length(off)/uCapV.z;
    h+=uCapV.w*exp(-r*r)*dot(off/max(length(off),.05),uCapV.xy)*.5;}
  h=clamp(h,-.16,.16);float g=smoothstep(.0005,.0050,abs(h-c.r))*smoothstep(.0020,.0150,abs(h));   // 흔들린 만큼 빛나고 천천히 스러진다
  gl_FragColor=vec4(h,c.r,max(was.b*.977,g*.85),1.);}`})
  const scene=new T.Scene(),cam=new T.Camera(),mesh=new T.Mesh(new T.PlaneGeometry(2,2),m);mesh.frustumCulled=false;scene.add(mesh)
  // 물낯을 읽는 쪽이 이웃을 네 번씩 뒤지지 않게, 높이와 기울기와 야광을 한 칸에 모아 둔다
  const out=make(),pack=new T.Mesh(mesh.geometry,new T.ShaderMaterial({uniforms:{tWas:u.tWas},vertexShader:vert,depthTest:false,depthWrite:false,fragmentShader:`precision highp float;varying vec2 vUv;uniform sampler2D tWas;
void main(){vec2 e=vec2(1./${N}.,0.);float a=texture2D(tWas,vUv-e.xy).r,b=texture2D(tWas,vUv+e.xy).r,c=texture2D(tWas,vUv-e.yx).r,d=texture2D(tWas,vUv+e.yx).r,k=${(N/size/2).toFixed(5)};gl_FragColor=vec4((a+b+c+d)*.25,(b-a)*k,(d-c)*k,texture2D(tWas,vUv).b);}`})),last=new T.Scene();pack.frustumCulled=false;last.add(pack)
  water.uRipAt.value.set(cx,cz,1/size,1/N)
  return {
    /** 물낯 한 자리를 누른다. 단위는 미터 */
    drop(x,z,r=.12,h=.02){if(queue.length<90)queue.push([x,z,r,h])},
    /** 움직이는 몸통: 머리와 꼬리 자리, 속도(x,z), 굵기, 세기 */
    body(a2,b2,vx,vz,r,k){u.uCap.value.set(a2.x,a2.z,b2.x,b2.z);u.uCapV.value.set(vx,vz,r,k)},
    step(renderer,dt){
      left=Math.min(left+dt,.05);const xr=renderer.xr.enabled,to=renderer.getRenderTarget();renderer.xr.enabled=false
      while(left>=STEP){left-=STEP
        for(const d of drops){const q=queue.shift();if(q)d.set(...q);else d.w=0}
        u.tWas.value=a.texture;renderer.setRenderTarget(b);renderer.render(scene,cam);[a,b]=[b,a]}
      u.tWas.value=a.texture;renderer.setRenderTarget(out);renderer.render(last,cam);renderer.setRenderTarget(to);renderer.xr.enabled=xr;water.tRip.value=out.texture
    },
    dispose(){a.dispose();b.dispose();out.dispose();m.dispose();pack.material.dispose()}}
}
