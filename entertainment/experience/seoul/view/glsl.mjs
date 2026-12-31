// 여러 물건이 함께 쓰는 빛. 자리는 모두 모형의 km, 해와 하늘은 logic/day.mjs가 시각마다 정한다.
import * as THREE from '../three.module.js'
export const shared = {
  uTime: {value: 0}, uSunDir: {value: new THREE.Vector3(.3, .8, .4).normalize()}, uSun: {value: new THREE.Vector3(1, 1, 1)}, uSky: {value: new THREE.Vector3(.4, .45, .5)}, uGround: {value: new THREE.Vector3(.2, .18, .16)}, uNight: {value: 0},
  uShade: {value: null}, uTop: {value: null}, uHigh: {value: null}, uArea: {value: null}, uMap: {value: new THREE.Vector4()}, uLit: {value: new Float32Array(9)}, uWave: {value: 99}, uFlow: {value: 0}, uExpose: {value: 1}
}
export const noise = `float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}`
export const lit = `precision highp float;uniform float uTime,uNight,uWave,uFlow,uExpose;uniform vec3 uSunDir,uSun,uSky,uGround;uniform sampler2D uShade,uTop,uArea;uniform vec4 uMap;uniform float uLit[9];
${noise}
vec2 mapUv(vec2 p){vec2 q=(p-uMap.xy)/uMap.zw;return vec2(q.x,1.-q.y);}
float sunny(vec3 p,float soft){float s=texture2D(uShade,mapUv(p.xz)).r;return smoothstep(-soft,soft,p.y-s);}
float chosen(vec2 uv){vec4 a=texture2D(uArea,uv);int k=int(a.r*255./28.);float w=0.;for(int i=0;i<9;i++)if(i==k)w=uLit[i];return w*a.g;}
vec3 film(vec3 c){c*=uExpose;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}`
