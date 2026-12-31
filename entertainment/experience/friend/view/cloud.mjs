// 다리 앞과 뒤로 나뉘어 흐르는 구름 바다. 덩이마다 진짜 깊이가 있어 다리와 바닥과 봉우리에 부드럽게 파묻힌다
import {T,U,picture,HIDE} from './kit.mjs'
import {add,mul,dot} from '../logic/body.mjs'
const MAX=250
export async function clouds(scene){
  const map=await picture('cloud',false);map.premultiplyAlpha=false
  const g=new T.InstancedBufferGeometry(),b=new T.PlaneGeometry(1,1);g.index=b.index;g.setAttribute('position',b.attributes.position);g.setAttribute('uv',b.attributes.uv)
  const A=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4),B=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4);g.setAttribute('at',A);g.setAttribute('way',B)
  const sun={value:new T.Vector3()},hot={value:new T.Color()},cool={value:new T.Color()}
  // 정강이 아래는 뒤쪽 구름까지 비쳐, 다리가 잘리지 않고 구름에 풀린다
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{uMap:{value:map},uMatte:U.matte,uBody:U.soft,uRes:U.res,uUp:U.up,uFloor:U.floor,uSun:sun,uHot:hot,uCool:cool,uTime:U.time,uPlace:U.place,uAir:U.air,uCropG:U.crop},
    vertexShader:'attribute vec4 at,way;uniform vec3 uUp;varying vec2 q;varying float d,a,hgt;uniform float uFloor;void main(){vec2 c=position.xy;float s=sin(way.x),k=cos(way.x);c=vec2(c.x*k-c.y*s,c.x*s+c.y*k);c.x*=way.w;vec3 up=normalize(uUp-vec3(0,0,uUp.z)),x=normalize(cross(up,vec3(0,0,1)));vec3 p=at.xyz+(x*c.x*1.5+up*c.y)*at.w;float f=floor(way.y+.5);q=(uv*.985+.0075+vec2(mod(f,3.),1.-floor(f/3.)))/vec2(3.,2.);a=way.z;hgt=dot(p,uUp)-uFloor;d=-p.z;gl_Position=projectionMatrix*vec4(p,1.);}',
    fragmentShader:HIDE+'uniform sampler2D uMap;uniform vec3 uSun,uHot,uCool;varying vec2 q;varying float d,a,hgt;void main(){vec4 t=texture2D(uMap,q);vec2 s=gl_FragCoord.xy/uRes;float m=texture2D(uMatte,s).r,b=texture2D(uBody,s).r;float seen=1.-m*smoothstep(-.10,.07,d-b)*smoothstep(.06,.46,hgt);float o=t.a*a*seen*smoothstep(-.08,.10,hgt)*placed(d,.16);vec3 k=vec3(max(0.,-uSun.x),max(0.,uSun.y)+.35,max(0.,uSun.x));float l=dot(t.rgb,k)/(k.x+k.y+k.z);vec3 c=uCool*vec3(.80,.90,1.04)*(.66+.34*t.g)+uHot*1.12*pow(l,1.35);c*=mix(vec3(1.),air(),.9);gl_FragColor=vec4(c*o,o);}'})
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=6;scene.add(mesh)
  let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647
  const puffs=Array.from({length:210},(_,i)=>{const near=i<36||i>=112&&i<130,r=near?.12+.42*rnd():.35+1.35*Math.sqrt(rnd());return {a:rnd()*6.283,r,y:near?.05+.36*rnd()*rnd():.01+.20*rnd()*rnd(),z:(near?.24:.40)*(.7+.7*rnd()),k:i%6,f:rnd()<.5?-1:1,o:near?.62:.72,w:rnd()*6.283,v:.6+.8*rnd()}})
  return {puff:puffs,
    update(b,grow,t,lit,mist=[]){
      if(!b||grow<=0){g.instanceCount=0;return}
      const foot=b.foot??add(b.hips,b.up,b.floor-dot(b.hips,b.up)),fwd=[0,0,1],T0=t/1000,list=[],W=U.wide.value,count=Math.min(puffs.length,Math.round(112*W))
      for(const p of puffs.slice(0,count)){
        // 왼쪽에서 오른쪽으로 천천히 흐르며, 다리 둘레에서 한 번 감돈다
        const span=2.6*W,x=((Math.cos(p.a)*p.r*W+T0*.034*p.v+span*50)%span+span*1.5)%span-span/2,z=Math.sin(p.a)*p.r*(Math.sin(p.a)>0?.72:.95+(W-1)*.18)+Math.sin(T0*.11*p.v+p.w)*.06,edge=Math.max(0,1-Math.abs(x)/(span/2))
        const k=Math.min(1,Math.max(0,(grow-p.r*.13)*3.2)),pos=add(add(add(foot,[1,0,0],x),fwd,z),b.up,p.y*k+Math.sin(T0*.23*p.v+p.w)*.022);list.push([pos,p.z*(.5+.5*k)*(1+(W-1)*.22),Math.sin(T0*.05+p.w)*.10,p.k,p.o*k*Math.min(1,edge*3.2),p.f])
      }
      for(const q of mist)list.push([q.p,q.s,q.r??0,q.k??0,q.o,1])
      list.sort((a,c)=>a[0][2]-c[0][2]);const n=Math.min(MAX,list.length)
      for(let i=0;i<n;i++){const [p,z,r,k,o,f]=list[i];A.setXYZW(i,p[0],p[1],p[2],z*1.55);B.setXYZW(i,r,k,o,f)}
      A.needsUpdate=B.needsUpdate=true;g.instanceCount=n
      // 어두운 방에서도 구름은 흰 것으로 읽혀야 한다
      if(lit){sun.value.set(...lit.dir);const l=lit.level**.62,w=v=>1+(v-1)*.45;hot.value.setRGB(...lit.sun.map(v=>w(v)*l*1.08));cool.value.setRGB(...lit.sky.map(v=>w(v)*l*.54))}
    }}
}
