import * as T from '../three.module.js'
export {T}
// art/kit.py가 묶은 .bin을 부품별 모형으로 푼다
const kept=new Map(),keep=(k,f)=>{if(!kept.has(k)){const p=f();kept.set(k,p);p.catch(()=>kept.delete(k))}return kept.get(k)}
export const model=name=>keep('m:'+name,()=>readModel(name))
export const picture=(name,color=true,mip=true)=>keep('p:'+name+color+mip,()=>readPicture(name,color,mip))
async function readModel(name){
  const r=await fetch(new URL(`../assets/${name}.bin`,import.meta.url));if(!r.ok)throw Error(name+' 모형을 읽지 못했습니다')
  const b=await r.arrayBuffer(),n=new DataView(b).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n))),o={}
  for(const e of head){
    let a=4+n+e.at;const take=(K,c,s,norm)=>{const v=new K(b,a,e.v*c),l=v.byteLength;a+=l+(-l&3);return new T.BufferAttribute(v,s,norm)},g=new T.BufferGeometry()
    g.setAttribute('position',take(Float32Array,3,3));g.setAttribute('uv',take(Float32Array,2,2));g.setAttribute('normal',take(Int8Array,4,4,true));g.setAttribute('color',take(Uint8Array,4,4,true))
    g.setIndex(new T.BufferAttribute(new (e.big?Uint32Array:Uint16Array)(b,a,e.i),1));o[e.name]=g
  }
  return o
}
const loader=new T.TextureLoader()
async function readPicture(name,color=true,mip=true){
  const t=await loader.loadAsync(new URL(`../assets/${name}.webp`,import.meta.url).href)
  t.colorSpace=color?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=8;t.generateMipmaps=mip;if(!mip)t.minFilter=T.LinearFilter
  return t
}
// 모든 가상 물건이 함께 쓰는 값: 사람 모양, 몸의 깊이, 시간, 자라난 정도, 화면에 담긴 방의 넓이(1은 세로 휴대폰)
const dot4=(d,w=1,h=1,type=T.UnsignedByteType)=>{const t=new T.DataTexture(d,w,h,T.RGBAFormat,type);t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true;return t}
export const U={
  // 방의 깊이(m). 깊이를 아는 기기와 촬영에서만 채워지고, 모르면 아무것도 가리지 않는다
  place:{value:dot4(new Uint16Array([T.DataUtils.toHalfFloat(99),0,0,0]),1,1,T.HalfFloatType)},
  // 자리마다 다른 방의 빛. 등불 곁은 노랗고 창 곁은 푸르다(1이 방의 평균)
  air:{value:dot4(new Uint8Array([85,85,85,255]))},crop:{value:new T.Vector2(1,1)},
  matte:{value:null},body:{value:null},soft:{value:null},res:{value:new T.Vector2(1,1)},time:{value:0},grow:{value:0},haze:{value:new T.Color()},up:{value:new T.Vector3(0,1,0)},floor:{value:-1.4},wide:{value:1}}
export const HIDE=`
uniform sampler2D uMatte,uBody,uPlace,uAir;uniform vec2 uRes,uCropG;
vec2 seat(){return .5+(gl_FragCoord.xy/uRes-.5)*uCropG;}
vec3 air(){return texture2D(uAir,seat()).rgb*3.;}
float placed(float depth,float soft){return smoothstep(-soft,soft*.2,texture2D(uPlace,seat()).r-depth);}
float shown(float depth,float bias){vec2 s=gl_FragCoord.xy/uRes;float m=texture2D(uMatte,s).r,b=texture2D(uBody,s).r;return (1.-m*smoothstep(-.006,.014,depth-b-bias))*placed(depth,.02);}`
export const share=s=>{s.uniforms.uMatte=U.matte;s.uniforms.uBody=U.body;s.uniforms.uRes=U.res;s.uniforms.uTime=U.time;s.uniforms.uPlace=U.place;s.uniforms.uAir=U.air;s.uniforms.uCropG=U.crop}
// 몸 뒤로 부드럽게 가려지고, 아래로 갈수록 안개에 잠기는 재질
export function real(opt={},{bias=0,vertex,pars='',fragment='',color='',key='',veil=.55,cut=0}={}){
  const m=new T.MeshStandardMaterial({roughness:.9,metalness:0,...opt})
  m.blending=T.CustomBlending;m.blendSrc=T.OneFactor;m.blendDst=T.OneMinusSrcAlphaFactor;m.blendSrcAlpha=T.OneFactor;m.blendDstAlpha=T.OneMinusSrcAlphaFactor
  m.onBeforeCompile=s=>{
    share(s);s.uniforms.uHaze=U.haze;s.uniforms.uUp=U.up;s.uniforms.uFloor=U.floor;Object.assign(s.uniforms,m.userData.u??{})
    if(vertex)s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;\n'+pars+vertex.pars).replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+(vertex.normal??'')).replace('#include <begin_vertex>','#include <begin_vertex>\n'+(vertex.at??''))
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uTime;uniform vec3 uHaze,uUp;uniform float uFloor;\n'+HIDE+pars+fragment)
      .replace('#include <color_fragment>','#include <color_fragment>\n'+color)
      .replace('#include <opaque_fragment>',`
        float dep=vViewPosition.z,seen=shown(dep,${bias.toFixed(4)});
        float hgt=dot(-vViewPosition,uUp)-uFloor;vec3 near=air();outgoingLight=mix(outgoingLight*mix(vec3(1.),near,.75),uHaze*near,${veil.toFixed(2)}*smoothstep(.34,.0,hgt));
        ${cut===1?'if(diffuseColor.a<.5)discard;':cut===2?'if(diffuseColor.a>=.5||diffuseColor.a<.04)discard;seen*=diffuseColor.a*1.6;':''}
        seen*=smoothstep(-.03,.09,hgt);
        if(seen<.004)discard;
        gl_FragColor=vec4(outgoingLight*seen,seen);`).replace('#include <tonemapping_fragment>','').replace('#include <colorspace_fragment>','')
  }
  m.customProgramCacheKey=()=>key+bias+veil+cut+!!vertex+color.length+fragment.length
  return m
}
export const v3=(a,o=new T.Vector3())=>o.set(a[0],a[1],a[2])
// 위(up)와 바라보는 쪽(to)으로 방향을 만든다. 모형의 앞은 +z
const X=new T.Vector3(),Y=new T.Vector3(),Z=new T.Vector3(),M=new T.Matrix4()
export function facing(q,up,to){Y.set(...up).normalize();Z.set(...to);X.crossVectors(Y,Z);if(X.lengthSq()<1e-6)X.set(1,0,0);X.normalize();Z.crossVectors(X,Y);return q.setFromRotationMatrix(M.makeBasis(X,Y,Z))}
// 튀어 오르며 자란다
export const spring=k=>k<=0?0:k>=1?1:1-Math.exp(-6*k)*Math.cos(7.5*k)*(1-k)
