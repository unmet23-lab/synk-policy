// 물 하나. 방, 고래, 물고기가 모두 이 물을 지나 보인다.
import * as T from '../three.module.js'

const spots=new Uint8Array(256*256);{let a=9;for(let i=0;i<spots.length;i++){a=(a+0x6d2b79f5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;spots[i]=(t^t>>>14)&255}}
const noise=new T.DataTexture(spots,256,256,T.RedFormat);noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true
// 잔물결의 기울기는 이웃과의 차이를 미리 재어 둔다. 한 번 읽으면 두 방향이 함께 나온다
const slopes=new Uint8Array(256*256*2);for(let y=0;y<256;y++)for(let x=0;x<256;x++){const i=y*256+x,a=spots[i];slopes[i*2]=(a-spots[y*256+(x+1)%256])/2+128;slopes[i*2+1]=(a-spots[(y+1)%256*256+x])/2+128}
const slope=new T.DataTexture(slopes,256,256,T.RGFormat);slope.wrapS=slope.wrapT=T.RepeatWrapping;slope.minFilter=slope.magFilter=T.LinearFilter;slope.needsUpdate=true
const net=new T.WebGLRenderTarget(512,512,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping})
net.texture.anisotropy=4
const flat=new T.DataTexture(new Float32Array(4),1,1,T.RGBAFormat,T.FloatType);flat.needsUpdate=true
export const water={tNoise:{value:noise},tSlope:{value:slope},tWeb:{value:net.texture},tRip:{value:flat},uRipAt:{value:new T.Vector4(0,0,0,0)},
  uTime:{value:0},uLevel:{value:-1},uWave:{value:0},uDense:{value:1},uFilm:{value:0},uTide:{value:new T.Vector2()},uLens:{value:0},
}
const waves=[[1.9,.7,1.35,.50],[-1.1,2.6,1.72,.27],[3.7,-2.9,2.35,.13],[-5.8,-3.6,3.1,.07],[8.3,6.1,4.2,.03]]
export const waterGLSL=`
uniform float uTime,uLevel,uWave,uDense,uFilm,uLens;uniform vec2 uTide;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
uniform sampler2D tNoise,tSlope,tWeb,tRip;uniform vec4 uRipAt;
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(tNoise,(i+f+.5)/256.).r;}
vec2 vg(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return (texture2D(tSlope,(i+f+.5)/256.).rg-.502)*1.2;}   // 가까운 두 점의 차이
float fb(vec2 p){return vn(p)*.54+vn(p*2.03+7.1)*.29+vn(p*4.1+3.3)*.17;}
vec3 swell(vec2 p){ // 느린 물결의 높이와 기울기
  vec3 r=vec3(0);
  ${waves.map(([a,b,w,k])=>`{float q=${a.toFixed(2)}*p.x+${b.toFixed(2)}*p.y+${w.toFixed(2)}*uTime;r+=${k.toFixed(3)}*vec3(sin(q),vec2(${a.toFixed(2)},${b.toFixed(2)})*cos(q));}`).join('\n  ')}
  return r*uWave;
}
vec3 still(vec2 p){ // 번지는 물결을 뺀 물낯
  vec3 r=swell(p);
  if(uFilm>.001)r.x+=(fb(p*1.7)-.53)*.055*uFilm; // 처음에는 마루의 낮은 자리부터 번진다
  if(uTide.x>.0001)r.x-=uTide.x*(p.y-uTide.y);  // 밀물은 안쪽 벽에서 앞으로 기울어 밀려온다
  return r;
}
vec4 stir(vec2 p){ // 번져 가는 물결: 높이, 두 방향의 기울기, 야광
  if(uRipAt.z<=0.)return vec4(0);vec2 q=(p-uRipAt.xy)*uRipAt.z+.5,z=step(abs(q-.5),vec2(.5));return texture2D(tRip,q)*z.x*z.y;
}
vec3 wave(vec2 p){return still(p)+stir(p).xyz;}
float caustic(vec3 p){
  vec2 q=p.xz-vec2(.258,-.301)*(p.y-uLevel);
  q+=(vec2(vn(q*.8+uTime*.06),vn(q*.8+9.-uTime*.05))-.5)*1.15;
  return texture2D(tWeb,q*2.15/6.2832).r*1.55+texture2D(tWeb,(q.yx*1.37+2.1)/6.2832).g*.95;
}
vec3 lensAt(vec3 a,vec3 b){return a+normalize(b-a)*min(uLens,distance(a,b)*.5);} // 렌즈 유리의 자리. 물금이 여기를 지난다
float depthIn(vec3 a,vec3 b){ // a에서 b로 가는 길 가운데 물속인 길이
  a=lensAt(a,b);float d=distance(a,b),ya=a.y-uLevel,yb=b.y-uLevel;
  if(ya<=0.&&yb<=0.)return d;
  if(ya>0.&&yb>0.)return 0.;
  return d*(ya<0.?ya/(ya-yb):yb/(yb-ya));
}
const vec3 ABSORB=vec3(.44,.082,.050);
vec3 through(float d){return exp(-d*uDense*ABSORB);}
vec3 murk(vec3 tr){return vec3(.0012,.0040,.0085)*(1.-tr);}   // 밤의 물이 깊어질수록 남는 빛
vec3 show(vec3 c){ // 밝은 끝만 둥글린다. 물이 없는 방은 사진 그대로 남는다.
  c=max(c,0.);c=mix(c,.88+.12*(1.-exp(-(c-.88)/.12)),step(.88,c));
  return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
}
vec3 light(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
float grain(vec2 p){return (hash(p+fract(uTime)*61.)-.5)/255.;}
`
// 물그림자의 그물은 한 장에 한 번만 그려 모두가 나눠 쓴다. 헤드셋이 초당 72장을 지키는 자리다.
const netScene=new T.Scene(),netCam=new T.Camera()
const netMat=new T.ShaderMaterial({uniforms:{uTime:water.uTime},depthTest:false,depthWrite:false,vertexShader:'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`precision highp float;varying vec2 vUv;uniform float uTime;
float web(vec2 p,float t){ // 물그림자의 그물. 빛줄기가 겹친 자리가 밝다.
  vec2 i=p;float c=0.;
  for(int n=0;n<4;n++){
    float k=t*(1.-.27/float(n+1));
    i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));
    c+=1./length(vec2(p.x/(sin(i.x+k)*200.),p.y/(cos(i.y+k)*200.)));
  }
  c=1.17-pow(c/4.,1.4);return pow(abs(c),8.);
}
void main(){vec2 p=vUv*6.28318-250.;gl_FragColor=vec4(min(web(p,uTime*.62),2.4)/2.5,min(web(p,uTime*.47+3.),2.)/2.5,0.,1.);}`})
{const m=new T.Mesh(new T.PlaneGeometry(2,2),netMat);m.frustumCulled=false;netScene.add(m)}
export function drawNet(renderer){
  const xr=renderer.xr.enabled,to=renderer.getRenderTarget();renderer.xr.enabled=false
  renderer.setRenderTarget(net);renderer.render(netScene,netCam);renderer.setRenderTarget(to);renderer.xr.enabled=xr
}
