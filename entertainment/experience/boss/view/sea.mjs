// 물낯. 셈한 물 높이를 그림 한 장으로 받아 그물을 들어 올리고, 잔물결은 화면 점마다 따로 새긴다.
import * as THREE from '../three.module.js'
import {shared, lit, out} from './glsl.mjs'
export function sea(water) {
  const {nx, nz, x0, x1, z0, z1} = water.sea
  const data = new Uint16Array(nx*nz*4), tex = new THREE.DataTexture(data, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType)
  tex.minFilter = tex.magFilter = THREE.LinearFilter
  const half = THREE.DataUtils.toHalfFloat
  const uniforms = {...shared, tSea: {value: tex}, uSize: {value: new THREE.Vector4(x0, z0, x1-x0, z1-z0)}, uTexel: {value: new THREE.Vector2(1/nx, 1/nz)},
    uCalm: {value: new THREE.Vector4(0, 0, 0, 0)}, uEdge: {value: 1}, uOpen: {value: 1}, uRain: {value: 0}, uFeet: {value: new THREE.Vector4(0, 0, 0, 0)}, uRipple: {value: 0}, uDetail: {value: 1}}
  const material = new THREE.ShaderMaterial({uniforms, transparent: true,
    vertexShader: `uniform sampler2D tSea;uniform vec4 uSize,uCalm;uniform vec2 uTexel;varying vec3 vP;varying vec2 vUv;varying vec4 vS;varying float vSoft;
float h(vec2 u){vec4 s=texture2D(tSea,u);return s.x;}
void main(){vec3 p=position;vUv=(p.xz-uSize.xy)/uSize.zw;vS=texture2D(tSea,vUv);
 float near=uCalm.w>0.?smoothstep(uCalm.z,uCalm.w,distance(p.xz,uCalm.xy)):1.;vSoft=near;
 float y=vS.x;p.y=mix(clamp(y,-.45,.55),y,near);vP=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `${lit}
uniform sampler2D tSea;uniform vec2 uTexel;uniform float uEdge,uOpen,uRain,uRipple,uDetail;uniform vec4 uSize,uFeet;varying vec3 vP;varying vec2 vUv;varying vec4 vS;varying float vSoft;
vec2 rings(vec2 p,float t){vec2 o=vec2(0);for(int k=0;k<2;k++){vec2 q=p*(k==0?1.:1.7)+float(k)*7.3,i=floor(q),f=fract(q)-.5;float h=hash(i+floor(t*1.3+hash(i)*9.)*.17);
  f-=(vec2(h,fract(h*17.))-.5)*.5;float a=fract(t*1.3+hash(i)*9.),l=length(f);o+=f/max(l,.02)*sin((l-a*.42)*46.)*smoothstep(.09,0.,abs(l-a*.42))*(1.-a);}return o;}
void main(){
 vec4 s=texture2D(tSea,vUv);if(s.y<.05)discard;
 vec2 e=min(vUv,1.-vUv)*uSize.zw;float rim=smoothstep(0.,uEdge,min(e.x,e.y)+noise(vP.xz*.09)*uEdge*.6-uEdge*.3);
 float away=length(vP.xz-vec2(0.,-20.));float grown=smoothstep(uOpen*235.,uOpen*235.-16.,away+noise(vP.xz*.07)*24.);
 float alpha=rim*grown;if(alpha<.01)discard;
 float dx=texture2D(tSea,vUv+vec2(uTexel.x,0)).x-texture2D(tSea,vUv-vec2(uTexel.x,0)).x,dz=texture2D(tSea,vUv+vec2(0,uTexel.y)).x-texture2D(tSea,vUv-vec2(0,uTexel.y)).x;
 vec2 g=vec2(dx,dz)*.19*mix(.25,1.,vSoft);
 float t=uTime;vec2 q=vP.xz;
 vec2 w=vec2(noise(q*.35+vec2(t*.5,0))-noise(q*.35+vec2(1.1,t*.5)),noise(q*.35+vec2(3.,-t*.45))-noise(q*.35+vec2(-t*.4,5.)))*.16;
 w+=vec2(noise(q*1.6+vec2(t,2.))-.5,noise(q*1.6+vec2(4.,-t))-.5)*.16*uDetail;
 if(uDetail>.5)w+=vec2(noise(q*6.+vec2(t*1.6,2.))-.5,noise(q*6.+vec2(4.,-t*1.7))-.5)*.10;
 if(uRain>.01)w+=rings(q*uRipple,t)*.16*uRain;
 if(uFeet.w>0.){vec2 d=q-uFeet.xy;float l=length(d);w+=d/max(l,.1)*sin(l*1.1-t*5.)*uFeet.w*exp(-l*.09)*.3;}
 vec3 n=normalize(vec3(-g.x-w.x,1.,-g.y-w.y)),v=normalize(uEye-vP);
 float f=.03+.97*pow(1.-max(0.,dot(n,v)),5.);
 vec3 c=vec3(.0025,.0045,.0055)+uSky*f*.85;
 vec3 r=reflect(-v,n);
 for(int i=0;i<${5};i++){vec3 d=uSpot[i].xyz-vP;float l=length(d);float a=max(0.,1.-l/(uSpot[i].w*1.6));c+=uGlow[i]*a*(pow(max(0.,dot(r,d/l)),60.)*2.2+pow(max(0.,dot(r,d/l)),8.)*.12);}
 c+=vec3(.03,.036,.04)*lamps(vP,n,.4);
 if(uLamp>.001){vec3 d=uLampAt-vP;float l=length(d);c+=vec3(1.,.96,.88)*uLamp*pow(max(0.,dot(r,d/l)),220.)*1.6;}
 vec2 o=q+w*6.;float l1=1.-abs(2.*noise(o*.42)-1.),l2=1.-abs(2.*noise(o*1.15+7.)-1.),l3=noise(q*5.);
 float lace=max(l1*l1,l2*l2*.85)*.8+l3*.2,cover=s.z*s.z*.62;float foam=smoothstep(1.-cover,1.35-cover,lace)*smoothstep(0.,.25,s.z);foam+=smoothstep(.5,.05,s.y)*.25*step(.05,s.x);
 vec3 white=(uSky*1.5+lamps(vP,normalize(vec3(n.x*2.,1.,n.z*2.)),.6)*.35+.012*uPower)*(.45+.55*lace);c=mix(c,white,clamp(foam,0.,.85));
 float body=clamp(.80+f*.4+foam,0.,.985);if(uFog<=0.)body*=mix(.12,1.,smoothstep(.05,2.2,s.y)); // 얕은 물 밑으로는 손님의 바닥이 비친다
 c=finish(c,vP);gl_FragColor=vec4(c,alpha*body);${out}}`
  })
  const grid = (w, d, a, b, x, z) => { const g = new THREE.PlaneGeometry(w, d, a, b); g.rotateX(-Math.PI/2); g.translate(x, 0, z); return g }
  const mesh = new THREE.Mesh(grid(x1-x0, z1-z0, 96, 122, (x0+x1)/2, (z0+z1)/2), material)
  mesh.frustumCulled = false; mesh.renderOrder = 4
  function sync() {
    const {bed, d, foam, vx, vz} = water
    for (let k = 0; k < d.length; k++) {
      const p = k*4; data[p] = half(d[k] > .02 ? bed[k]+d[k] : Math.min(bed[k], 0)); data[p+1] = half(d[k]); data[p+2] = half(foam[k]); data[p+3] = half(Math.min(30, Math.hypot(vx[k], vz[k])))
    }
    tex.needsUpdate = true
  }
  sync()
  return {mesh, uniforms, sync}
}
