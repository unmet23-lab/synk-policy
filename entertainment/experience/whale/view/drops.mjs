// 들어 올린 꼬리에서 흘러내리고, 내리친 자리에서 튀어 오르는 물. 떨어지는 빠르기만큼 길게 보인다.
import * as T from '../three.module.js'
import {random} from '../logic/base.mjs'
import {water,waterGLSL} from './water.mjs'
import {echoGLSL,echoU} from './echo.mjs'
const N=420
/** land(x,z): 물방울이 물낯에 닿은 자리 */
export function makeDrops(land){
  const g=new T.InstancedBufferGeometry(),r=random(33),p=new Float32Array(N*4),v=new Float32Array(N*4),at=new T.InstancedBufferAttribute(p,4),go=new T.InstancedBufferAttribute(v,4)
  g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.setAttribute('at',at.setUsage(T.DynamicDrawUsage));g.setAttribute('go',go.setUsage(T.DynamicDrawUsage));g.instanceCount=0
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{...water,...echoU},transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,
    vertexShader:`attribute vec4 at,go;varying vec2 vU;varying float vA;varying vec3 vC;${waterGLSL}${echoGLSL}
void main(){vU=position.xy;vec3 e=(viewMatrix*vec4(at.xyz,1.)).xyz,a=(viewMatrix*vec4(go.xyz,0.)).xyz*.011;   // 눈에 남는 만큼 늘어진다
  float l=length(a),w=max(at.w,-e.z*.0007);vec3 d=l>1e-5?a/l:vec3(0.,1.,0.),s=normalize(cross(e,d));   // 멀어서 너무 가늘면 굵기 대신 옅어진다
  vA=at.w/w*go.w*smoothstep(.15,.6,-e.z);e+=d*position.y*(l+w)+s*position.x*w;gl_Position=projectionMatrix*vec4(e,1.);
  vec3 q=normalize(cameraPosition-at.xyz),f,h;echo(at.xyz,q,q,0.,f,h);
  vC=show(vec3(.012,.018,.030)+city(at.xyz,q)*1.4+f*1.1+PLANKTON*uGlow*1.1*exp(-max(at.y-uLevel,0.)*.7));}`,
    fragmentShader:`precision highp float;varying vec2 vU;varying float vA;varying vec3 vC;
void main(){float a=smoothstep(1.,.25,abs(vU.x))*smoothstep(1.,.35,abs(vU.y))*vA*.8;gl_FragColor=vec4(vC*a,a);}`}))
  m.frustumCulled=false;m.renderOrder=11;m.visible=false
  let n=0,due=0;const add=(q,a,b,c,w)=>{if(n>=N)return;p.set([q.x,q.y,q.z,w],n*4);v.set([a,b,c,.55+.45*r()],n*4);n++}
  return {mesh:m,get count(){return n},clear(){n=0;due=0;m.visible=false},
    /** 가장자리 rim(-1~1)을 따라 흘러내린다. rate는 1초에 떨어지는 수 */
    run(rim,rate,vel,dt){due=Math.min(due+rate*dt,12);while(due>=1){due--;const q=rim(r()*2-1);q.y-=.01;add(q,vel.x*.5+(r()-.5)*.14,vel.y*.5-.15*r(),vel.z*.5+(r()-.5)*.14,.0018+.0036*r()**2)}},
    /** 납작한 것이 물낯을 때리면 둘레에서 비스듬히 튀어 오른다 */
    burst(rim,mid,k=1){for(let i=0;i<90*k;i++){const q=rim(r()*2-1),a=r()*6.283,o=.2+.9*r(),up=r()**1.5;q.y=mid.y;add(q,(q.x-mid.x)*1.7+Math.cos(a)*o,.9+3.2*up,(q.z-mid.z)*1.7+Math.sin(a)*o,.0024+.0066*r()**2.4)}},
    step(dt,level){
      for(let i=0;i<n;){const j=i*4,f=1-.35*dt;v[j+1]-=9.8*dt;v[j]*=f;v[j+2]*=f;for(let k=0;k<3;k++)p[j+k]+=v[j+k]*dt
        if(p[j+1]<level&&v[j+1]<0){if(r()<.2)land?.(p[j],p[j+2]);n--;p.copyWithin(j,n*4,n*4+4);v.copyWithin(j,n*4,n*4+4)}else i++}
      g.instanceCount=n;m.visible=n>0;at.needsUpdate=go.needsUpdate=true}}
}
