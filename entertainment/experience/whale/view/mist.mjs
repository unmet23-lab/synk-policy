// 고래의 숨. 숨구멍에서 솟아 흩어지는 물안개로, 소리의 빛과 물의 야광을 받아야만 보인다.
import * as T from '../three.module.js'
import {random} from '../logic/base.mjs'
import {water,waterGLSL} from './water.mjs'
import {echoGLSL,echoU} from './echo.mjs'
const N=190
export function makeMist(){
  const g=new T.InstancedBufferGeometry(),r=random(21);g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=N
  const k=new Float32Array(N*4);for(let i=0;i<N;i++){k[i*4]=r();k[i*4+1]=r()*6.283;k[i*4+2]=r();k[i*4+3]=r()}g.setAttribute('k',new T.InstancedBufferAttribute(k,4))
  const u={...water,...echoU,uFrom:{value:new T.Vector3()},uDir:{value:new T.Vector3(0,1,0)},uAge:{value:9},uSize:{value:1}}
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor,
    vertexShader:`attribute vec4 k;varying vec2 vU;varying float vA,vS;varying vec3 vC;uniform vec3 uFrom,uDir;uniform float uAge,uSize;${waterGLSL}${echoGLSL}
void main(){float born=k.x*k.x*.55,a=uAge-born,life=mix(1.1,2.9,k.z);vA=0.;vS=k.w*17.;vU=position.xy;vC=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);
  if(a<=0.||a>life)return;
  float v=mix(3.9,1.7,k.x)*mix(.7,1.15,k.w)*uSize,run=v*(1.-exp(-a*2.6))/2.6,spread=mix(.05,.30,k.z)*(.25+run);
  vec3 s=normalize(cross(uDir,vec3(.3,.1,1.))),t=cross(uDir,s);
  vec3 p=uFrom+uDir*run+(s*cos(k.y)+t*sin(k.y))*spread+vec3(.10,.0,.06)*a*a*.5;p.y-=.16*a*a*mix(.3,1.,k.w);
  float size=mix(.05,.40,smoothstep(0.,1.2,a))*mix(.6,1.25,k.z)*uSize,q=k.y+a*(k.w-.5)*.8;vec2 o=mat2(cos(q),sin(q),-sin(q),cos(q))*position.xy*size;
  vec4 e=viewMatrix*vec4(p,1.);e.xy+=o;vA=smoothstep(0.,.05,a)*pow(1.-a/life,1.6)*smoothstep(uLevel-.05,uLevel+.15,p.y)*smoothstep(.12,.7,-e.z);gl_Position=projectionMatrix*e;
  vec3 w=normalize(cameraPosition-p),d,h;echo(p,w,w,0.,d,h);   // 빛은 한 겹에 한 번만 셈한다. 겹 안에서는 어차피 같다
  vC=show(vec3(.006,.009,.016)+city(p,w)*.8+d*.85+vec3(.105,.235,.420)*min(uGlow,1.15)*.46*exp(-max(p.y-uLevel,0.)*1.15));}`,
    fragmentShader:`precision highp float;varying vec2 vU;varying float vA,vS;varying vec3 vC;${waterGLSL}
void main(){float r=length(vU);if(r>1.||vA<=.002)discard;
  float n=fb(vU*1.5+vS+uTime*.12)*.65+vn(vU*5.5-vS+uTime*.3)*.35,b=smoothstep(1.,.1,r+(.55-n)*1.15);float a=b*b*vA*.30;
  gl_FragColor=vec4(vC*a,a);}`}))
  m.frustumCulled=false;m.renderOrder=12;m.visible=false
  return {mesh:m,u,blow(from,dir,size=1){u.uFrom.value.copy(from);u.uDir.value.copy(dir).normalize();u.uSize.value=size;u.uAge.value=0;m.visible=true},step(dt){if(!m.visible)return;u.uAge.value+=dt;if(u.uAge.value>4)m.visible=false}}
}
