// 헤드셋이 없는 화면에서 진짜 방 노릇을 하는 거실. 사진 한 장을 벽과 마루와 가구에 도로 비추어, 그 안을 걸어 다닐 수 있게 한다.
import * as T from '../three.module.js'
import {shared} from './fur.mjs'
const at=f=>new URL('../assets/'+f,import.meta.url).href
export async function makeRoom(){
  const data=await fetch(at('room.json')).then(r=>r.json()),load=f=>new T.TextureLoader().loadAsync(at(f)).then(t=>Object.assign(t,{colorSpace:T.NoColorSpace,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,anisotropy:8,needsUpdate:true}))
  const [photo,back,bmp]=await Promise.all([load('room.webp'),load('room-back.webp'),fetch(at('depth.png')).then(r=>r.blob()).then(b=>createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'}))])
  const [W,H]=data.photo,F=data.f,[VX,VY]=data.vanish,P=data.planes,eye=data.eye,cv=new OffscreenCanvas(W,H),cx=cv.getContext('2d',{willReadFrequently:true});cx.drawImage(bmp,0,0);const px=cx.getImageData(0,0,W,H).data
  const u={uPhoto:{value:photo},uCam:{value:new T.Vector4(F/W,F/H,VX/W,VY/H)},uEyeY:{value:eye},uDark:{value:0},uCover:{value:0},uCat:{value:new T.Vector3()},uMask:{value:null}}
  const mask=new Uint8Array(W*H);for(let i=0;i<W*H;i++)mask[i]=px[i*4+2];const mt=new T.DataTexture(mask,W,H,T.RedFormat,T.UnsignedByteType);mt.minFilter=mt.magFilter=T.LinearFilter;mt.needsUpdate=true;u.uMask.value=mt
  const V=`varying vec3 vP,vN;void main(){vP=position;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
  const frag=thing=>(thing?'#define THING\n':'')+shared.slice(shared.indexOf('vec3 show'))+`uniform sampler2D uPhoto,uMask;uniform vec4 uCam;uniform float uEyeY,uDark,uCover;uniform vec3 uCat;varying vec3 vP,vN;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
void main(){vec3 p=vP;vec3 n=normalize(vN);
 float bare=0.,miss=0.;
#ifndef THING
 // 사진에 없는 발밑의 마루는 보이는 데서 되접어 온다
 if(n.y>.5&&p.y<.02&&p.z>-2.42)p.z=-2.42-abs(mod(p.z+2.42+3.1,6.2)-3.1);
 if(n.y<-.5&&p.z>-3.0)p.z=-3.0-abs(mod(p.z+3.0+2.6,5.2)-2.6);
 bare=n.x>.5?smoothstep(-5.35,-5.1,p.z):n.z<-.5?1.:0.;if(n.x>.5)p.z=min(p.z,-5.1);
#endif

 vec2 q=vec2(uCam.z+uCam.x*p.x/-p.z,uCam.w-uCam.y*(p.y-uEyeY)/-p.z);
 // 사진 옆으로 벗어난 마루는 가운데의 빈 마루를 되접어 쓴다
 vec2 q2=q;
#ifndef THING
 if(abs(n.y)>.5){float x=-.9+abs(mod(p.x+.9+3.1,6.2)-3.1);q2.x=uCam.z+uCam.x*x/-p.z;miss=max(smoothstep(.0,.015,max(-q.x+.012,q.x-.988)),n.y>.5?smoothstep(-2.50,-2.42,vP.z):0.);}
#endif
 q=clamp(q,vec2(.002),vec2(.998));q2=clamp(q2,vec2(.002),vec2(.998));
 ${thing?`float a=smoothstep(.35,.75,texture2D(uMask,q).r);if(a<.5)discard;`:''}
 vec3 c=lin(texture2D(uPhoto,vec2(q.x,1.-q.y)).rgb);float blue=smoothstep(.72,1.5,c.b/max(c.r,.004));if(miss>0.)c=mix(c,lin(textureLod(uPhoto,vec2(q2.x,1.-q2.y),0.).rgb),miss);if(bare>0.){vec3 k=vP-vec3(-3.49,1.42,-5.2);vec3 w=vec3(.27,.205,.17)*(.62+.16*vP.y)*mix(1.,.62,smoothstep(-5.3,-1.,vP.z))+vec3(.30,.16,.055)*exp(-dot(k,k)*.7);w=mix(w,vec3(.36,.31,.27)*.8,smoothstep(.085,.075,vP.y));w*=1.-.55*smoothstep(.012,.0,abs(vP.y-.082));c=mix(c,w,bare);blue=0.;}
 // 불이 내려간 방: 창밖은 남고, 안에는 창에서 든 푸른빛만 남는다
 vec3 to=vec3(3.7,1.35,-3.9)-vP,lp=vP-vec3(-3.49,1.42,-5.2);float win=(.35+.65*max(0.,dot(n,normalize(to))))/(.55+.16*dot(to,to)),g=dot(c,vec3(.3,.5,.2));
 vec3 night=mix(c,vec3(g),.55)*vec3(.055,.078,.125)*(.55+2.6*win)*(1.-.72*exp(-dot(lp,lp)*2.2))+c*vec3(.16,.24,.36)*blue*blue*.7;
 float glass=step(3.7,vP.x)*step(-4.9,vP.z)*step(.1,vP.y);night=mix(night,c*vec3(.30,.36,.46),glass*blue);
 vec3 dusk=mix(c,vec3(g),.25)*vec3(.20,.21,.26)+c*blue*blue*vec3(.12,.18,.26);
 c=uDark<.5?mix(c,dusk,smoothstep(0.,1.,uDark*2.)):mix(dusk,night,smoothstep(0.,1.,uDark*2.-1.));
 c*=1.-uCover*.985;gl_FragColor=vec4(pow(max(c,0.),vec3(1./2.2)),1.);}`
  const mat=(t,thing)=>new T.ShaderMaterial({uniforms:{...u,uPhoto:{value:t}},vertexShader:V,fragmentShader:frag(thing),toneMapped:false,side:T.DoubleSide})
  const group=new T.Group(),box=new T.BufferGeometry(),pos=[],nor=[],quad=(a,b,c,d,n)=>{const S=24,m=(x,y,t)=>x.map((v,i)=>v+(y[i]-v)*t);for(let i=0;i<S;i++)for(let j=0;j<S;j++){const k=(u,v)=>m(m(a,b,u/S),m(d,c,u/S),v/S);for(const v of [k(i,j),k(i+1,j),k(i+1,j+1),k(i,j),k(i+1,j+1),k(i,j+1)]){pos.push(...v);nor.push(...n)}}}
  const L=P.left,R=P.right,B=P.back,C=P.ceiling,Z=4.2
  quad([L,0,B],[R,0,B],[R,0,Z],[L,0,Z],[0,1,0]);quad([L,C,B],[R,C,B],[R,C,Z],[L,C,Z],[0,-1,0]);quad([L,0,B],[R,0,B],[R,C,B],[L,C,B],[0,0,1]);quad([L,0,B],[L,0,Z],[L,C,Z],[L,C,B],[1,0,0]);quad([R,0,B],[R,0,Z],[R,C,Z],[R,C,B],[-1,0,0])
  quad([L,0,Z],[R,0,Z],[R,C,Z],[L,C,Z],[0,0,-1])
  // 고양이와 손에 가린 거실의 빛 계산을 줄인다. 깊이가 같아도 마루가 털을 덮지 않도록 한다.
  box.setAttribute('position',new T.Float32BufferAttribute(pos,3));box.setAttribute('normal',new T.Float32BufferAttribute(nor,3));const walls=new T.Mesh(box,mat(back));walls.material.depthFunc=T.LessDepth;walls.renderOrder=20;walls.frustumCulled=false;group.add(walls)
  // 가구: 깊이 그림을 그물로 세운다. 가장자리는 한 칸 넓게 세우고 화소에서 도려내 계단이 지지 않는다
  const S=4,nx=Math.floor(W/S),ny=Math.floor(H/S),vp=new Float32Array((nx+1)*(ny+1)*3),z=new Float32Array((nx+1)*(ny+1)),ix=[]
  const zAt=(x,y)=>{x=Math.min(W-1,x);y=Math.min(H-1,y);const i=(y*W+x)*4;return px[i+2]>127?(px[i]*256+px[i+1])/1000:0}
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)z[j*(nx+1)+i]=zAt(i*S,j*S)
  const wide=z.slice();for(let j=1;j<ny;j++)for(let i=1;i<nx;i++){const k=j*(nx+1)+i;if(z[k])continue;let s=0,n=0;for(const o of [-1,1,-nx-1,nx+1,-nx-2,nx+2,-nx,nx])if(z[k+o]){s+=z[k+o];n++}if(n)wide[k]=s/n}
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const k=j*(nx+1)+i,d=wide[k]||1;vp[k*3]=(i*S-VX)/F*d;vp[k*3+1]=eye-(j*S-VY)/F*d;vp[k*3+2]=-d}
  const ok=(...v)=>{let a=99,b=0;for(const i of v){if(!wide[i])return false;a=Math.min(a,wide[i]);b=Math.max(b,wide[i])}return b<a*1.24}
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;if(ok(a,c,b))ix.push(a,c,b);if(ok(b,c,d))ix.push(b,c,d)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(vp,3));g.setIndex(ix);g.computeVertexNormals();const things=new T.Mesh(g,mat(photo,true));things.renderOrder=21;things.frustumCulled=false;group.add(things)
  return {group,u,data,set(dark,cover){u.uDark.value=dark;u.uCover.value=cover}}
}
