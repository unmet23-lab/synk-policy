// 모든 물건이 함께 쓰는 빛. 자리는 늘 항구 미터라 1/59로 줄여도 실물 크기로 키워도 같은 빛이 난다.
import * as THREE from '../three.module.js'
export const LIGHTS = 5
export const shared = {
  uTime: {value: 0}, uEye: {value: new THREE.Vector3()}, uSky: {value: new THREE.Color(.05, .06, .075)},
  uFog: {value: 0}, uFogColor: {value: new THREE.Color(.012, .015, .019)}, uPower: {value: 1}, uFlash: {value: 0},
  uSpot: {value: Array.from({length: LIGHTS}, () => new THREE.Vector4(0, 0, 0, 1))}, // 자리, 닿는 거리
  uGlow: {value: Array.from({length: LIGHTS}, () => new THREE.Color(0, 0, 0))},
  uLampAt: {value: new THREE.Vector3()}, uLampTo: {value: new THREE.Vector3(0, 0, 1)}, uLamp: {value: 0}, uExpose: {value: 1.25}
}
export const lit = `
uniform float uTime,uFog,uPower,uLamp,uExpose,uFlash; uniform vec3 uEye,uSky,uFogColor,uLampAt,uLampTo;
uniform vec4 uSpot[${LIGHTS}]; uniform vec3 uGlow[${LIGHTS}];
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 lamps(vec3 p,vec3 n,float wrap){
  vec3 c=vec3(0);
  for(int i=0;i<${LIGHTS};i++){vec3 d=uSpot[i].xyz-p;float l=length(d);float a=max(0.,1.-l/uSpot[i].w);
    c+=uGlow[i]*a*a*max(0.,(dot(n,d/max(l,.01))+wrap)/(1.+wrap));}
  if(uLamp>.001){vec3 d=p-uLampAt;float l=length(d);d/=max(l,.01);float k=dot(d,uLampTo);
    float cone=smoothstep(.9945,.9985,k)+.12*smoothstep(.96,1.,k);
    c+=vec3(1.,.97,.9)*uLamp*cone*max(0.,(dot(n,-d)+wrap)/(1.+wrap))*(26./(1.+l*l*.0011+l*.05));}
  c+=vec3(.62,.72,.9)*uFlash*max(0.,dot(n,normalize(vec3(.2,.8,.55)))+.25);
  return c;}
vec3 finish(vec3 c,vec3 p){float d=distance(p,uEye);c=mix(uFogColor*(1.+uFlash*22.),c,exp(-d*uFog));return 1.-exp(-c*uExpose);}
`
export const out = `gl_FragColor=linearToOutputTexel(gl_FragColor);`
