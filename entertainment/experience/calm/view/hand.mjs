// 헤드셋이 없는 화면에서 손님의 손. 헤드셋에서는 진짜 손이 보이므로 그리지 않는다.
import * as T from '../three.module.js'
import {shared} from './fur.mjs'
import {unpack} from './unpack.mjs'
import {bones,pose,turn} from '../logic/fingers.mjs'
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)}
export async function makeHand(light){
  const pack=unpack(await fetch(new URL('../assets/hand.bin',import.meta.url)).then(r=>r.arrayBuffer())),d=Object.fromEntries(['position','normal','uv','joints','weight','index','bind'].map(k=>[k,pack['right.'+k]])),rest=bones(d.bind)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(d.position,3));g.setAttribute('normal',new T.BufferAttribute(d.normal,3,d.normal instanceof Int8Array));g.setAttribute('joints',new T.BufferAttribute(d.joints,4));g.setAttribute('weight',new T.BufferAttribute(d.weight,4,d.weight instanceof Uint8Array));g.setIndex(new T.BufferAttribute(d.index,1))
  const B=Array.from({length:25},()=>new T.Matrix4()),u={...light,uBone:{value:B}},head=shared.slice(shared.indexOf('float hash'),shared.indexOf('vec3 spin'))+'uniform vec3 uKeyDir,uKey,uSky,uGround,uLampW,uLamp;'+shared.slice(shared.indexOf('vec3 show'))
  // 살갗: 빛이 드는 가장자리에 붉은 기가 번지고, 마디와 손끝이 조금 붉다
  const skin=`vec3 lit(vec3 n,vec3 L,vec3 I,vec3 base,float sss){float d=dot(n,L);vec3 w=vec3(.26,.12,.08)*sss;return I*base*clamp((d+w)/(1.+w),0.,1.);}`
  const mesh=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,toneMapped:false,vertexShader:`uniform mat4 uBone[25];attribute vec4 joints,weight;varying vec3 vP,vN,vR;void main(){mat4 m=uBone[int(joints.x)]*weight.x+uBone[int(joints.y)]*weight.y+uBone[int(joints.z)]*weight.z+uBone[int(joints.w)]*weight.w;vec4 p=m*vec4(position,1.);vR=position;vP=p.xyz;vN=mat3(m)*normal;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`precision highp float;${head}${skin}varying vec3 vP,vN,vR;void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vP);float a=noise(vR*620.),b=noise(vR*90.);n=normalize(n+(vec3(noise(vR.yzx*900.),noise(vR.zxy*900.),a)-.5)*.10);
vec3 base=mix(vec3(.335,.205,.145),vec3(.385,.22,.155),b)*(.93+.12*a);vec3 c=base*mix(uGround,uSky,n.y*.5+.5)*.95+lit(n,uKeyDir,uKey,base,1.);vec3 l=uLampW-vP;float d=dot(l,l);c+=lit(n,l/sqrt(d),uLamp*5.76/(.12*5.76+d),base,1.);
vec3 h=normalize(V+uKeyDir);c+=base*vec3(.05,.065,.10)+uKey*.045*pow(max(0.,dot(n,h)),22.)+uSky*.05*pow(1.-max(0.,dot(n,V)),4.);gl_FragColor=vec4(show(c),1.);}`}));mesh.frustumCulled=false;mesh.renderOrder=5
  // 소매: 손목에서 팔꿈치 쪽으로 넓어지는 니트
  const rows=26,cols=28,sp=[],si=[];for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++)sp.push(i/rows,j/cols*Math.PI*2,0);for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){const a=i*(cols+1)+j,b=a+cols+1;si.push(a,b,a+1,a+1,b,b+1)}
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(sp,3));sg.setIndex(si);const su={...light,uA:{value:new T.Vector3()},uB:{value:new T.Vector3()},uX:{value:new T.Vector3()}}
  const sleeve=new T.Mesh(sg,new T.ShaderMaterial({uniforms:su,side:T.DoubleSide,toneMapped:false,vertexShader:`uniform vec3 uA,uB,uX;varying vec3 vP,vN;varying vec2 vS;void main(){float s=position.x,a=position.y;vec3 z=normalize(uB-uA),x=normalize(uX-z*dot(uX,z)),y=cross(z,x);float f=sin(s*52.+sin(a*2.+1.)*1.6)*.0022*(1.-s)+sin(a*3.+s*9.)*.0025,r=mix(.034,.054,smoothstep(0.,.7,s))+f+.004*smoothstep(.06,.0,s)-.012*smoothstep(.02,0.,s);vec3 o=cos(a)*x*1.12+sin(a)*y*.92;vN=normalize(o-z*(.08+cos(s*52.)*.07*(1.-s)));vP=mix(uA,uB,s)+o*r;vS=vec2(s,a);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fragmentShader:`precision highp float;${head}${skin}varying vec3 vP,vN;varying vec2 vS;void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),V=normalize(cameraPosition-vP);float knit=abs(sin(vS.y*34.))*.5+.5*abs(sin(vS.x*420.+3.*abs(sin(vS.y*34.))));n=normalize(n+vec3(noise(vP*700.)-.5)*.3);vec3 base=vec3(.080,.084,.098)*(.55+.6*knit);if(!gl_FrontFacing)base*=.25;
vec3 c=base*mix(uGround,uSky,n.y*.5+.5)+lit(n,uKeyDir,uKey,base,.2);vec3 l=uLampW-vP;float d=dot(l,l);c+=lit(n,l/sqrt(d),uLamp*5.76/(.12*5.76+d),base,.2);c+=base*uSky*pow(1.-max(0.,dot(n,V)),3.)*1.2+base*vec3(.10,.13,.20)*(.35+.65*pow(1.-max(0.,dot(n,V)),2.))*uKey.b/(uKey.b+.05);gl_FragColor=vec4(show(c),1.);}`}));sleeve.frustumCulled=false;sleeve.renderOrder=5
  const group=new T.Group();group.add(mesh,sleeve);const p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(1,1,1),bind=new T.Matrix4(),joints=new Float32Array(175)
  return {group,joints,
    /** palm: 손바닥 가운데, up: 손등이 보는 쪽, ahead: 손가락이 향하는 쪽, elbow: 팔꿈치 */
    set(palm,up,ahead,elbow,curl,each){
      const y=norm(up),z=norm(ahead.map((v,i)=>-(v-y[i]*(ahead[0]*y[0]+ahead[1]*y[1]+ahead[2]*y[2])))),x=cross(y,z),wrist=palm.map((v,i)=>v+z[i]*.078-y[i]*-.004)
      pose(rest,wrist,turn(x,y,z),curl,each,joints)
      for(let i=0;i<25;i++){p.fromArray(joints,i*7);q.fromArray(joints,i*7+3);B[i].compose(p,q,s).multiply(bind.fromArray(d.bind,i*16))}
      const dir=norm(elbow.map((v,i)=>v-wrist[i]));su.uA.value.set(...wrist.map((v,i)=>v+dir[i]*.018));su.uB.value.set(...wrist.map((v,i)=>v+dir[i]*.86));su.uX.value.set(...x)
    }}
}
