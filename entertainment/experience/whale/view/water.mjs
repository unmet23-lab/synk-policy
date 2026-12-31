// 물 하나. 방, 고래, 물고기가 모두 이 물을 지나 보인다.
import * as T from '../three.module.js'

const spots=new Uint8Array(256*256);{let a=9;for(let i=0;i<spots.length;i++){a=(a+0x6d2b79f5)>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;spots[i]=(t^t>>>14)&255}}
const noise=new T.DataTexture(spots,256,256,T.RedFormat);noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true
const net=new T.WebGLRenderTarget(512,512,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping})
net.texture.anisotropy=4
export const water={tNoise:{value:noise},tWeb:{value:net.texture},
  uTime:{value:0},uLevel:{value:-1},uWave:{value:0},uSun:{value:1},uLamp:{value:1},uRoof:{value:0},uDense:{value:1},
  uSunDir:{value:new T.Vector3(.24,.93,-.28).normalize()},uBeat:{value:0},uShade:{value:0},uFilm:{value:0},uLens:{value:0},
}
// 물결은 셰이더와 소리가 같은 식을 쓴다.
export const waves=[[1.9,.7,1.35,.50],[-1.1,2.6,1.72,.27],[3.7,-2.9,2.35,.13],[-5.8,-3.6,3.1,.07],[8.3,6.1,4.2,.03]]
export function waveAt(x,z,t,size){
  let y=0;for(const [a,b,w,k] of waves)y+=k*Math.sin(a*x+b*z+w*t)
  return y*size
}
export const waterGLSL=`
uniform float uTime,uLevel,uWave,uSun,uLamp,uRoof,uDense,uBeat,uShade;
uniform vec3 uSunDir;uniform float uFilm,uLens;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
uniform sampler2D tNoise,tWeb;
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(tNoise,(i+f+.5)/256.).r;}
float fb(vec2 p){return vn(p)*.54+vn(p*2.03+7.1)*.29+vn(p*4.1+3.3)*.17;}
vec3 wave(vec2 p){ // 높이와 기울기
  vec3 r=vec3(0);
  ${waves.map(([a,b,w,k])=>`{float q=${a.toFixed(2)}*p.x+${b.toFixed(2)}*p.y+${w.toFixed(2)}*uTime;r+=${k.toFixed(3)}*vec3(sin(q),vec2(${a.toFixed(2)},${b.toFixed(2)})*cos(q));}`).join('\n  ')}
  r*=uWave;
  if(uFilm>.001)r.x+=(fb(p*1.7)-.53)*.055*uFilm; // 처음에는 마루의 낮은 자리부터 번진다
  return r;
}
float caustic(vec3 p){
  vec2 q=p.xz-uSunDir.xz/uSunDir.y*(p.y-uLevel);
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
vec3 sea(vec3 d){ // 물속에서 그쪽을 볼 때 물 자체의 빛
  float up=d.y,s=max(dot(d,uSunDir),0.);
  vec3 c=mix(vec3(.0012,.0075,.020),vec3(.0055,.058,.108),smoothstep(-.85,.30,up));
  c=mix(c,vec3(.030,.235,.325),smoothstep(.10,1.,up)*.85);
  c+=vec3(.085,.42,.47)*(pow(s,4.)*.30+pow(s,30.)*.75);
  return c*uSun*(1.-.55*uShade*smoothstep(.6,-.3,up));
}
const vec3 ABSORB=vec3(.44,.082,.050);
vec3 through(float d){return exp(-d*uDense*ABSORB);}
vec3 show(vec3 c){ // 밝은 끝만 둥글린다. 물이 없는 방은 사진 그대로 남는다.
  c=max(c,0.);c=mix(c,.88+.12*(1.-exp(-(c-.88)/.12)),step(.88,c));
  return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
}
vec3 light(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
float grain(vec2 p){return (hash(p+fract(uTime)*61.)-.5)/255.;}
`
// 위에서 내려오는 빛, 물이 되비추는 빛, 젖은 살갗
export const bodyLight=`
vec3 lit(vec3 base,vec3 n,vec3 v,vec3 p,float ao,float wet,float rough){
  float up=n.y*.5+.5;
  float sun=max(dot(n,uSunDir),0.);
  float wrap=max((dot(n,uSunDir)+.45)/1.45,0.);
  float c=caustic(p*vec3(.62,1.,.62));
  float gate=smoothstep(-.1,.5,n.y+.2);
  vec3 amb=mix(vec3(.010,.055,.095),vec3(.17,.62,.82),up*up)*.95+vec3(.055,.125,.145)*max(dot(n,v),0.);
  vec3 key=vec3(.95,1.12,1.06)*(wrap*.85+sun*c*4.2*gate);
  vec3 col=base*(amb*ao+key*mix(1.,ao,.75))*uSun*2.1;
  vec3 h=normalize(v+uSunDir);
  float f=.02+.98*pow(1.-max(dot(n,v),0.),5.);
  float g=1.-rough;
  float sp=pow(max(dot(n,h),0.),mix(18.,240.,g*g))*mix(.35,2.6,g*g);
  vec3 r=reflect(-v,n);
  col+=(sp*(.5+c*1.2)*vec3(.75,1.,.98)*.32+sea(r)*mix(.25,1.4,g)*(f*.8+.03))*wet*ao*uSun;
  return col;
}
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
