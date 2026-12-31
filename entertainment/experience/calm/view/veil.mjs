// 진짜 방의 불을 낮추는 막. 비치는 화면 앞에 검은 막을 치되, 고양이 둘레의 마루는 덜 어둡게 남긴다.
import * as T from '../three.module.js'
// transparent로 두면 three가 고양이까지 다 그린 뒤에 얹어 고양이도 어두워진다. 섞기만 켜고 맨 먼저 그린다
export function makeVeil(){
  const u={uDark:{value:0},uCover:{value:0},uCat:{value:new T.Vector3()},uInvP:{value:new T.Matrix4()}}
  const mesh=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,transparent:false,premultipliedAlpha:true,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`varying vec3 vR;void main(){gl_Position=vec4(position.xy,1.,1.);vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.);vR=transpose(mat3(viewMatrix))*(v.xyz/v.w);}`,
    fragmentShader:`uniform float uDark,uCover;uniform vec3 uCat;varying vec3 vR;void main(){vec3 r=normalize(vR);float near=0.;if(r.y<-.02){vec3 p=cameraPosition-r*(cameraPosition.y/r.y);near=exp(-dot(p.xz-uCat.xz,p.xz-uCat.xz)*.28);}
float a=1.-pow(1.-uDark*.965,1.45);a=mix(a,a*(1.-.16*near),uDark);a=max(a,uCover);gl_FragColor=vec4(vec3(.030,.034,.062)*near*uDark*(1.-uCover)*.55,a);}`}))
  mesh.frustumCulled=false;mesh.renderOrder=-100;return {mesh,set(dark,cover,at){u.uDark.value=dark;u.uCover.value=cover;u.uCat.value.copy(at)}}
}
