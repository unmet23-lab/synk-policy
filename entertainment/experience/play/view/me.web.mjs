// The player, in a white padded suit with 「나」 on the back. One model, any
// number of people, one draw for all of them. Shape and folds come from
// art/me_shape.py; the joints are set here from the numbers of a figure:
// [lean, crouch, left / right upper arm, forearm, thigh, shin, nod, hop, shrug, turn]
import {T} from './common.web.mjs'
import {small} from './layers.web.mjs'
const PI=Math.PI,{sin,cos,min,max,abs,sqrt,hypot}=Math
const clamp=(x,a=0,b=1)=>max(a,min(b,x)),smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},mix=(a,b,k)=>a+(b-a)*k
// Bones. The first of a pair is the one on the left of the screen.
const bones=['pelvis','torso','collar','helmet','upper0','upper1','fore0','fore1','hand0','hand1','thigh0','thigh1','shin0','shin1','boot0','boot1']
const wear={upper:'upper',fore:'fore',glove:'hand',thumb:'hand',thigh:'thigh',shin:'shin',boot:'boot'}
const N=bones.length,at=name=>bones.indexOf(name)
const U=.30,F=.255,TH=.42,SH=.385,ANKLE=.10,HIP=[.112,-.045],SHOULDER=[.236,.360]

export async function loadMe(){
  const url=name=>new URL('../assets/'+name,import.meta.url).href,s=small()?'-s':''
  const tex=async name=>{const m=await new T.TextureLoader().loadAsync(url(name));m.colorSpace=T.NoColorSpace;m.flipY=false;m.anisotropy=4;return m}
  const [buffer,normals,looks]=await Promise.all([fetch(url('me.bin')).then(r=>{if(!r.ok)throw Error('me');return r.arrayBuffer()}),tex('me-n'+s+'.webp'),tex('me-c'+s+'.webp')])
  const n=new DataView(buffer).getUint32(0,true),{parts}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)))
  let o=4+n
  const P=[],D=[],V=[],B=[],I=[]
  for(const [name,count,faces] of parts){
    const p=new Float32Array(buffer.slice(o,o+=count*12)),uv=new Float32Array(buffer.slice(o,o+=count*8)),f=new Uint16Array(buffer.slice(o,o+=faces*6));o+=(4-o%4)%4
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setIndex(new T.BufferAttribute(f,1));g.computeVertexNormals()
    const d=g.attributes.normal.array
    for(const side of wear[name]?[0,1]:[1]){
      const s=side?1:-1,base=P.length/3,bone=at(wear[name]?wear[name]+side:name),q=[0,0,0],m=[0,0,0]
      for(let i=0;i<count;i++){
        for(let k=0;k<3;k++){q[k]=p[i*3+k];m[k]=d[i*3+k]}
        if(name==='thumb'){ // it leaves the glove slanting, on the side of the body
          const c=cos(-.62),z=sin(-.62);[q[0],q[1]]=[q[0]*c-q[1]*z-.052,q[0]*z+q[1]*c-.044];q[2]+=.014;[m[0],m[1]]=[m[0]*c-m[1]*z,m[0]*z+m[1]*c]
        }
        P.push(q[0]*s,q[1],q[2]);D.push(m[0]*s,m[1],m[2]);V.push(uv[i*2],uv[i*2+1]);B.push(bone,s)
      }
      for(let i=0;i<f.length;i+=3)I.push(base+f[i],base+f[i+(s>0?1:2)],base+f[i+(s>0?2:1)])
    }
  }
  const attr=(a,k)=>new T.Float32BufferAttribute(a,k)
  return {normals,looks,attributes:{position:attr(P,3),normal:attr(D,3),uv:attr(V,2),bone:attr(B,2)},index:new T.Uint32BufferAttribute(I,1)}
}

const rig=`
attribute vec2 bone;attribute vec4 who;
uniform sampler2D uBones;
varying vec2 vCloth;varying mat3 vSpin;varying vec4 vWho;varying vec3 vPlace;varying float vSide;varying vec3 vHead;
mat3 meSpin;vec3 mePut;
void meRig(){
  int b=int(bone.x)*3,r=int(who.x);
  vec4 x=texelFetch(uBones,ivec2(b,r),0),y=texelFetch(uBones,ivec2(b+1,r),0),z=texelFetch(uBones,ivec2(b+2,r),0);
  meSpin=transpose(mat3(x.xyz,y.xyz,z.xyz));mePut=vec3(x.w,y.w,z.w);
}`
const patch=(s,u,cloth)=>{
  Object.assign(s.uniforms,u)
  s.vertexShader=rig+'\n'+s.vertexShader
    .replace('#include <beginnormal_vertex>','meRig();vec3 objectNormal=normalize(meSpin*normal);')
    .replace('#include <begin_vertex>',(cloth?'':'meRig();')+'vec3 transformed=meSpin*position+mePut;vCloth=uv;vWho=who;vSide=bone.y;vHead=position;vPlace=(modelMatrix*vec4(transformed,1.)).xyz;'+(cloth?'vSpin=normalMatrix*meSpin;':'vSpin=meSpin;'))
}
// The cloth, the helmet and the glass. uGlass gives what the visor faces.
export const glassGLSL={room:'vec3 glass(vec3 d){return vec3(.5);}'}
export function cloth(u,{glass,mirror=false}){
  const m=new T.MeshStandardMaterial({roughness:.5,metalness:0})
  m.onBeforeCompile=s=>{
    patch(s,u,true)
    s.fragmentShader=`varying vec2 vCloth;varying mat3 vSpin;varying vec4 vWho;varying vec3 vPlace;varying float vSide;varying vec3 vHead;
      uniform sampler2D uFold,uLook;uniform vec3 uRim,uShade;uniform float uSheen,uGain;
      ${mirror?'uniform vec4 uMirror;uniform vec3 uEye;':''}
      float meKind,meCoral,meDark;
      ${glass}
      `+s.fragmentShader
      .replace('#include <color_fragment>',`
        ${mirror?'{float k=(uMirror.z-uEye.z)/(vPlace.z-uEye.z);vec2 q=mix(uEye.xy,vPlace.xy,k);if(abs(q.x)>uMirror.x||q.y>uMirror.y||q.y<uMirror.w)discard;}':''}
        vec3 look=texture2D(uLook,vCloth).rgb;meDark=look.r*1.2;meCoral=smoothstep(.35,.65,look.g);meKind=look.b;
        // The glass is cut by its own outline, not by the picture, so its edge stays clean at any size.
        float shell=smoothstep(.2,.4,meKind),oval=pow(pow(abs(vHead.x/.158),2.5)+pow(abs((vHead.y-.190)/.124),2.5),.4),fine=max(fwidth(oval),.004);
        float pane=step(.45,meKind)*step(.02,vHead.z)*smoothstep(.985+fine,.985-fine,oval);
        vec3 c=mix(vec3(.755,.752,.742),vec3(.80,.795,.78),shell);
        c=mix(c,vec3(.80,.078,.040),meCoral);c=mix(c,vec3(.010,.012,.016),pane);
        float deep=mix(meDark,1.,.15);
        diffuseColor.rgb=c*mix(uShade,vec3(1.),clamp(deep*deep,0.,1.15))*vWho.y;`)
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(mix(.44,.28,shell),.07,pane);')
      .replace('#include <normal_fragment_maps>',`vec3 fold=texture2D(uFold,vCloth).xyz*2.-1.;fold.x*=vSide;
        // Glass and shell are smooth: their own round shape bends the light, folds only touch the rim.
        vec3 orb=normalize(vec3(vHead.x/.0365,(vHead.y-.190)/.0361,vHead.z/.0380));orb.x*=vSide;
        fold=mix(fold,orb,max(pane,shell*smoothstep(1.12,1.24,oval+step(vHead.z,0.))));
        normal=normalize(vSpin*fold);`)
      .replace('#include <opaque_fragment>',`
        vec3 toEye=normalize(vViewPosition);float edge=1.-saturate(dot(normal,toEye));
        vec3 worldN=inverseTransformDirection(normal,viewMatrix),away=inverseTransformDirection(reflect(-toEye,normal),viewMatrix);
        outgoingLight+=uRim*uSheen*pow(edge,3.2)*meDark*(1.-pane)*vWho.y*(.55+.45*worldN.y);
        if(shell>.1)outgoingLight+=glass(away)*(pane*(.30+.70*pow(edge,2.4))+(1.-pane)*shell*(.035+.30*pow(edge,4.)))*vWho.y;
        outgoingLight*=uGain;
        ${mirror?'outgoingLight=outgoingLight*vec3(.60,.64,.60)+vec3(.012,.014,.012);':''}
        // A soft shoulder keeps the folds in the brightest white.
        outgoingLight=mix(outgoingLight,1.-exp(-(outgoingLight-.55)/.45)*.45,step(.55,outgoingLight));
        #include <opaque_fragment>`)
  }
  m.customProgramCacheKey=()=>'me'+mirror+glass.length
  return m
}

const M3=()=>[1,0,0,0,1,0,0,0,1]
const mul=(a,b)=>[a[0]*b[0]+a[1]*b[3]+a[2]*b[6],a[0]*b[1]+a[1]*b[4]+a[2]*b[7],a[0]*b[2]+a[1]*b[5]+a[2]*b[8],
  a[3]*b[0]+a[4]*b[3]+a[5]*b[6],a[3]*b[1]+a[4]*b[4]+a[5]*b[7],a[3]*b[2]+a[4]*b[5]+a[5]*b[8],
  a[6]*b[0]+a[7]*b[3]+a[8]*b[6],a[6]*b[1]+a[7]*b[4]+a[8]*b[7],a[6]*b[2]+a[7]*b[5]+a[8]*b[8]]
const rx=a=>{const c=cos(a),s=sin(a);return [1,0,0,0,c,-s,0,s,c]},ry=a=>{const c=cos(a),s=sin(a);return [c,0,s,0,1,0,-s,0,c]},rz=a=>{const c=cos(a),s=sin(a);return [c,-s,0,s,c,0,0,0,1]}
const go=(m,x,y,z)=>[m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z]
const unit=(x,y,z)=>{const l=hypot(x,y,z)||1;return [x/l,y/l,z/l]}
// Points a limb, which hangs down at rest, along d. twist turns it about itself.
const limb=(d,twist=0)=>mul(mul(rz(Math.atan2(d[0],-d[1])),rx(-Math.asin(clamp(d[2],-1,1)))),ry(twist))

export class People {
  /** art: what loadMe gave. count: how many at most. materials: {main, mirror?} made with cloth(). */
  constructor(art,count){
    this.data=new Float32Array(N*3*4*count);this.map=new T.DataTexture(this.data,N*3,count,T.RGBAFormat,T.FloatType)
    this.map.magFilter=this.map.minFilter=T.NearestFilter;this.map.needsUpdate=true
    this.u={uBones:{value:this.map},uFold:{value:art.normals},uLook:{value:art.looks},uRim:{value:new T.Vector3(1,1,1)},uShade:{value:new T.Vector3(.2,.2,.24)},uSheen:{value:.3},uGain:{value:1}}
    this.who=new T.InstancedBufferAttribute(new Float32Array(count*4),4);this.count=count;this.joints=[]
    const g=this.geometry=new T.InstancedBufferGeometry();for(const [k,a] of Object.entries(art.attributes))g.setAttribute(k,a)
    g.setIndex(art.index);g.setAttribute('who',this.who);g.instanceCount=0
    this.depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});this.depth.onBeforeCompile=s=>patch(s,this.u,false);this.depth.customProgramCacheKey=()=>'me-depth'
  }
  mesh(parent,material,shadow=true){
    const m=new T.Mesh(this.geometry,material);m.frustumCulled=false;m.castShadow=m.receiveShadow=shadow;m.customDepthMaterial=this.depth;parent.add(m);return m
  }
  begin(){this.n=0}
  end(){this.geometry.instanceCount=this.n;this.map.needsUpdate=true;this.who.needsUpdate=true}
  /** One person. light dims him, face turns him, look turns only the head, flip (in turns) and roll tumble him about his middle. Gives where hands, feet and head are. */
  add(f,{x=0,y=0,z=0,size=1,face=0,light=1,look=0,nodding=0,breath=0,flip=0,roll=0}={}){
    const row=this.n++,[lean,squat,la,ra,lf,rf,lt,rt,ls,rs,nod,hop,shrug=0,turn=0]=f
    this.who.setXYZW(row,row,light,size,0)
    const world=mul(ry(face+turn*PI*2),[size,0,0,0,size,0,0,0,size]),out={hands:[],feet:[]}
    const tip=flip||roll?mul(rx(flip*PI*2),rz(roll)):null,tumbled=tip?mul(world,tip):world
    const place=p=>{if(tip){p=go(tip,p[0],p[1]-.86,p[2]);p[1]+=.86}const q=go(world,...p);return [q[0]+x,q[1]+y,q[2]+z]}
    const put=(name,r,p)=>{const m=mul(tumbled,r),q=place(p),i=(row*N+at(name))*12,d=this.data
      d[i]=m[0];d[i+1]=m[1];d[i+2]=m[2];d[i+3]=q[0];d[i+4]=m[3];d[i+5]=m[4];d[i+6]=m[5];d[i+7]=q[1];d[i+8]=m[6];d[i+9]=m[7];d[i+10]=m[8];d[i+11]=q[2]}
    // Where the feet stand. A crouch does not slide them, it only opens the knees.
    const legs=[0,1].map(i=>{
      const a=clamp((i?rt:lt)-squat*.42,-.12,.5)*PI,b=clamp((i?rs:ls)-squat*.28,-.18,.5)*PI
      return {s:i?1:-1,x:HIP[0]+.60*(TH*sin(a)+SH*sin(b))+squat*.075,up:TH*(1-cos(a))+SH*(1-cos(b))}
    })
    const floor=min(legs[0].up,legs[1].up);for(const l of legs)l.up=max(0,l.up-floor-.012)*1.1
    const shift=lean*.115+(min(.3,legs[0].up)-min(.3,legs[1].up))*.55
    let high=9
    for(const l of legs){const dx=l.s*l.x-(shift+l.s*HIP[0]);l.dx=dx;high=min(high,sqrt(max(.2,.797**2-dx*dx))+l.up*.92)}
    const hips=[shift,ANKLE+high-squat*.35-.004+hop-HIP[1]+breath*.003,-squat*.10],hipR=mul(mul(ry(lean*.10),rx(squat*.14)),rz(-lean*.10+(legs[0].up-legs[1].up)*.35))
    put('pelvis',hipR,hips)
    const bend=squat*.40+.035,body=mul(mul(ry(lean*.16+(la-ra)*.12),rz(-lean*.40)),rx(bend)),up=(v,p)=>{const q=go(body,...p);return [v[0]+q[0],v[1]+q[1],v[2]+q[2]]}
    const chest=up(go(hipR,0,.02,0).map((v,i)=>v+hips[i]),[0,.128,0])
    put('torso',body,chest)
    const neck=up(chest,[0,.498,-.012]),half=mul(mul(ry(lean*.12+look*.4),rz(-lean*.30-nod*.10)),rx(bend*.7))
    put('collar',half,neck)
    const headR=mul(mul(ry(look+lean*.10+nod*.22),rz(-lean*.17-nod*.34)),rx(bend*.18-.03+nodding))
    put('helmet',headR,up(chest,[0,.505,-.006]))
    out.head=place(up(chest,[0,.93,0]));out.chest=place(up(chest,[0,.22,.1]))
    for(let i=0;i<2;i++){
      const s=i?1:-1;let a=i?ra:la,b=i?rf:lf
      const hang=1-smooth(.16,.50,a);a=max(.085,a-.075*hang);b-=.06*hang
      const raise=smooth(.36,.98,a),sh=up(chest,[s*(SHOULDER[0]-raise*.030),SHOULDER[1]+raise*.050+shrug*.055,.004+raise*.01])
      const u=unit(s*sin(a*PI),-cos(a*PI),b<0?-.10:.06+.13*sin(a*PI)*sin(a*PI)),e=sh.map((v,k)=>v+u[k]*U)
      const w=unit(s*sin(b*PI),-cos(b*PI),b<0?.16:.10+.40*hang),wrist=e.map((v,k)=>v+w[k]*F)
      const palm=PI*smooth(.30,.78,b)*s
      put('upper'+i,limb(u),sh);put('fore'+i,limb(w),e);put('hand'+i,limb(unit(w[0],w[1],w[2]-.10*hang),palm*-1),wrist)
      out.hands.push(place(wrist.map((v,k)=>v+w[k]*.09)))
      const l=legs[i],hip=go(hipR,s*HIP[0],HIP[1],0).map((v,k)=>v+hips[k]),air=smooth(.01,.10,hop)
      const ank=[s*l.x,ANKLE+l.up+hop+air*.02,l.up*.30-.01+squat*.02-air*.03]
      let d=ank.map((v,k)=>v-hip[k]),len=hypot(...d);const top=TH+SH-.003;if(len>top){const k=top/len;d=d.map(v=>v*k);for(let j=0;j<3;j++)ank[j]=hip[j]+d[j];len=top}
      const dir=d.map(v=>v/len),along=(TH*TH-SH*SH+len*len)/(2*len),off=sqrt(max(0,TH*TH-along*along))
      let pole=[s*(.20+squat*.95+l.up*.4),0,1];const k=pole[0]*dir[0]+pole[2]*dir[2];pole=unit(pole[0]-k*dir[0],-k*dir[1],pole[2]-k*dir[2])
      const knee=hip.map((v,j)=>v+dir[j]*along+pole[j]*off),open=s*(.16+squat*.42)
      put('thigh'+i,limb(unit(...knee.map((v,j)=>v-hip[j])),open*.6),hip);put('shin'+i,limb(unit(...ank.map((v,j)=>v-knee[j])),open),knee)
      put('boot'+i,mul(mul(ry(open+s*.06),rx(.95*smooth(0,.25,l.up)+.55*air)),rz(0)),ank)
      out.feet.push(place([ank[0],ank[1]-ANKLE,ank[2]+.04]))
    }
    out.lift=hop;this.joints[row]=out;return out
  }
  dispose(){this.map.dispose();this.geometry.dispose();this.depth.dispose()}
}
