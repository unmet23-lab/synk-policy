import {T,World,v3,sky,noiseGLSL,shape,group,flat,glow,batch} from './common.web.mjs'
import {random,approach,clamp,mix,ease} from '../logic/base.web.mjs'

const ocean=`
uniform float uRise;
uniform vec2 uHand;
uniform float uWake;
uniform float uSong,uHeart,uSwell;
float starlight(vec2 p,float k){
  vec2 id=floor(p);vec2 sub=fract(p)-.5;
  vec4 hash=texture2D(uNoise,(id+.5)/256.);
  float gain=smoothstep(.938,1.,hash.r);
  vec2 d=sub-(hash.gb-.5)*.87;
  return gain*exp(-dot(d,d)*k)*(.73+.27*sin(2.*uTime+hash.a*34.));
}
void main(){
  vec2 uv=vUv;
  float t=uTime*.115;
  vec2 p=(uv-.5)*vec2(uAspect,1.);
  float y=1.-uv.y;
  float sun=.25+.06*sin(t*.36);
  vec2 beam=vec2((p.x-sun)/(y+.58),y);
  float haze=fb(vec2(p.x*2.+t,p.y*3.-t*.3));
  vec2 ray=vec2(beam.x*29.+t*2.,t+beam.y*.6);
  float g=fb(ray)*.62+.24*noise(ray*vec2(3.28,.51)-t)+.14*noise(ray*vec2(7.48,.42));
  float glow=exp(-1.8*length(vec2((p.x-sun)*1.13,y+.01)));
  float rays=pow(g,2.)*glow*(.32+.68*haze);
  float w=(1./(.14+y));
  vec2 rip=vec2((p.x-sun)*w*8.5,w*8.4);
  float wave=fb(rip+vec2(t,t*1.52)+haze*.61);
  float ripples=pow(max(0.,1.-abs(wave-.52)*3.),5.)+smoothstep(.42,.75,wave);
  vec3 color=mix(vec3(.003,.036,.076),vec3(.024,.296,.412),pow(uv.y,1.78));
  color+=vec3(.034,.28,.32)*glow+vec3(.46,.99,1.04)*rays;
  color+=vec3(.78,.95,.95)*pow(glow,5.)*(.34+wave*.85);
  color+=vec3(.37,.72,.7)*ripples*(.19+.86*glow)*exp(-17.*y);
  color+=vec3(.01,.05,.05)*(haze-.46);
  float hand=length((uv-uHand)*vec2(uAspect,1.));
  color+=vec3(.1,.57,.64)*exp(-hand*9.)*uWake*(.4+.6*haze);
  color+=vec3(.024,.061,.049)*uSong*glow;
  color+=vec3(.026,.106,.108)*uHeart*exp(-2.6*length(p));
  // Stars and their reflection come into focus as we pass through the surface.
  if(uRise>.01){
    float level=.31;
    vec2 top=vec2(p.x,abs(uv.y-level));
    float mist=fb(top*vec2(4.,8.)+vec2(-t*.32,22.));
    float path=exp(-abs(top.x+.78*top.y-.24)*5.);
    vec3 night=mix(vec3(.126,.24,.34),vec3(.01,.023,.091),smoothstep(0.,.57,top.y));
    night+=vec3(.24,.18,.18)*exp(-top.y*15.);
    night+=vec3(.19,.23,.32)*path*pow(mist,1.86);
    night+=vec3(.09,.29,.28)*exp(-abs(top.y-.41-.091*sin(p.x*5.+t)-.32*(mist-.5))*14.)*mist;
    float star=starlight(top*79.,132.)+.58*starlight(top*162.,53.);
    night+=vec3(.94,.94,1.)*star*1.35;
    float moon=length(top-vec2(.12,.35));
    float shine=max(0.,uSwell);
    night+=vec3(.13,.34,.41)*shine*exp(-moon*6.);
    night+=vec3(.062,.122,.141)*shine*exp(-abs(moon-.071-.134*shine)*41.);
    night+=vec3(.88,.89,.78)*(1.-smoothstep(.037,.038,moon)+.38*exp(-moon*10.));
    if(uv.y<level){
      vec2 q=vec2(p.x*8.,13.)/(top.y+.09);
      float swell=fb(q*.36+vec2(t,4.*t));
      night=vec3(.008,.045,.084)+vec3(.12,.27,.32)*smoothstep(.36,.75,swell);
      night+=vec3(.68,.72,.68)*exp(-abs(p.x-.12+swell*.12-.06)*(16.-shine*9.))*smoothstep(.45,.68,swell);
      night+=vec3(.014,.089,.098)*shine;
    }
    float seam=1.-uRise*1.64+.27+.11*(haze-.5)+.021*sin(p.x*11.+t*5.);
    color=mix(color,night,smoothstep(seam-.14,seam+.18,uv.y));
    color+=vec3(.33,.49,.49)*ripples*exp(-36.*abs(uv.y-seam));
  }
  color*=1.-.3*smoothstep(.3,1.,length(uv-.5)*1.51);
  gl_FragColor=vec4(color+dust(),1.);
}`
const whaleVert=`
attribute vec3 mask;
varying vec3 vN,vP,vObj,vMask;
uniform float uTime,uNear,uRise,uMotion;
void main(){
  vec3 p=position,n=normal;
  vMask=mask;
  float part=mask.y, phase=mask.z;
  float t=uMotion;
  float f=smoothstep(-1.7,5.2,p.x);
  float a=t-p.x*.57;
  p.y+=sin(a)*(.09+f*.82);
  p.z+=cos(t*.44+p.x*.72)*f*.23;
  float tilt=f*.45*cos(a)-.12*sin(a);
  if(abs(part-1.)<.3){
    float flex=sin(t*.72+phase*1.9)*.49;
    p.y+=flex*phase;
    n.z-=flex*phase*.46*sign(p.z)*n.y;
  }
  if(abs(part-2.)<.3){
    p.y+=phase*.33*cos(a-.49);
    n.z-=phase*.23*cos(a-.49)*sign(p.z)*n.y;
  }
  if(part>=2.9){
    float lid=1.-.953*pow(max(0.,sin(uTime*.81)),90.);
    p.y=-.056+(p.y+.056)*lid;
  }
  n.xy=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt))*n.xy;
  vN=normalize(mat3(modelMatrix)*n);
  vec4 wp=modelMatrix*vec4(p,1.);
  vP=wp.xyz;vObj=position;
  gl_Position=projectionMatrix*viewMatrix*wp;
}`
const whaleFrag=noiseGLSL+`
varying vec3 vN,vP,vObj,vMask;
uniform float uTime,uNear,uRise,uSong,uSea,uHeart;
void main(){
  vec3 eye=normalize(cameraPosition-vP);
  vec2 uv=vec2(vObj.x+.41*vObj.z,vObj.y+vObj.z*.59);
  float m=fb(uv*4.6);
  float mottling=fb(uv*21.+m*1.82);
  float pore=noise(uv*232.);
  vec3 n=normalize(vN+(vec3(pore,mottling,noise(uv*107.+77.))-.5)*.074);
  vec3 lamp=normalize(vec3(.32,.93,.35));
  float top=clamp(dot(n,lamp),0.,1.);
  float rim=pow(clamp(1.-dot(eye,n),0.,1.),3.);
  float refl=pow(clamp(dot(reflect(-lamp,n),eye),0.,1.),23.);
  vec2 q=vP.xz*1.67+vP.y*.77+vec2(.08,-.13)*uTime;
  float caust=fb(q*2.+fb(q*.95+uTime*.21)*2.1);
  float streak=pow(max(0.,1.-abs(caust-.49)*5.4),4.);
  float freckle=smoothstep(.72,.84,mottling+.16*pore)*smoothstep(.33,.8,m);
  float shade=(vMask.x*1.16+freckle*.24)*(.54+m*.5+mottling*.27+(pore-.5)*.1);
  vec3 skin=mix(vec3(.22,.39,.5),vec3(.64,.87,.88),smoothstep(.29,.7,shade))*shade;
  vec3 c=skin*(.38+.85*top+top*.54*streak)+vec3(.015,.12,.16)*top;
  c+=vec3(.63,.94,.94)*(refl*(.29+.42*streak)+rim*(.13+.42*top));
  c+=vec3(.06,.105,.108)*streak*top;
  c+=uHeart*vec3(.14,.088,.041)*exp(-abs(vObj.x+1.75)*.86)*(.46+streak);
  if(vMask.y>2.8){
    c=vec3(.002,.013,.027)+refl*.43;
    if(vMask.y>3.8)c=vec3(.32,.21,.094)*(.59+top+.84*mottling+.35*pore);
    c+=vec3(.37,.61,.68)*smoothstep(.12,.61,n.y)*(.45+.45*noise(uv*17.)+.22*top);
    if(vMask.y>4.8)c=vec3(.79,.95,.93);
  }
  float d=distance(vP,cameraPosition);
  float fog=.06+.67*(1.-exp(-max(0.,d-1.)*.053));
  c=mix(c,vec3(.018,.237,.324)+vec3(.01,.09,.09)*n.y,fog);
  c=mix(c,c*vec3(.3,.39,.56)+vec3(.07,.076,.068)*rim,uRise);
  if(uRise>.69){
    float bubbles=fb(vP.xz*4.+vec2(0.,uTime*.7));
    float level=mix(-9.,uSea,smoothstep(.69,1.,uRise))+.11*sin(uTime*1.68+vP.x)+.15*bubbles;
    float water=vP.y-level;
    if(water<0.)discard;
    c+=vec3(.44,.67,.83)*pow(1.-smoothstep(0.,.38,water),2.)*bubbles;
  }
  gl_FragColor=vec4(c+dust(),1.);
}`
let body
async function geometry(){
  const buf=await (body??=fetch(new URL('../assets/humpback.bin',import.meta.url)).then(r=>{if(!r.ok)throw Error('humpback');return r.arrayBuffer()}).catch(e=>{body=null;throw e}))
  const [count,indices]=new Uint32Array(buf,0,2)
  const g=new T.BufferGeometry(),p=[],n=[],a=[]
  const b=new Int8Array(buf,8),u=new Uint8Array(buf,8),s=new Int16Array(buf,8)
  for(let i=0;i<count;i++){
    const k=i*12
    p.push(s[i*6]/4096,s[i*6+1]/4096,s[i*6+2]/4096)
    n.push(b[k+6]/127,b[k+7]/127,b[k+8]/127)
    a.push(u[k+9]/255,u[k+10],u[k+11]/255)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(n,3))
  g.setAttribute('mask',new T.Float32BufferAttribute(a,3))
  g.setIndex(new T.BufferAttribute(new Uint16Array(buf,8+count*12,indices),1))
  return g
}
function shoal(parent,count){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([-.68,0,0,0,.16,0,.44,0,0,0,-.16,0,.66,.19,0,.66,-.19,0,0,0,.16,0,0,-.16],3))
  g.setIndex([0,1,6,1,2,6,2,3,6,3,0,6,1,0,7,2,1,7,3,2,7,0,3,7,2,4,5])
  g.computeVertexNormals()
  const m=new T.MeshPhongMaterial({color:0x97b6bc,side:T.DoubleSide,shininess:42,specular:0xd3ffff})
  const fish=new T.InstancedMesh(g,m,count);parent.add(fish);fish.frustumCulled=false
  return fish
}
export class Ocean extends World {
  async init(){
    Object.assign(this.u,{uSea:{value:-2},uMotion:{value:0},uSwell:{value:0},uHeart:{value:0},uRise:{value:0},uNear:{value:0},uSong:{value:0},uWake:{value:0},uHand:{value:new T.Vector2(.5,.5)}})
    sky(this.scene,this.u,ocean)
    this.whale=shape(this.scene,await geometry(),new T.ShaderMaterial({uniforms:this.u,vertexShader:whaleVert,fragmentShader:whaleFrag}))
    this.whale.frustumCulled=false
    const key=new T.DirectionalLight(0xc1ffff,3.6);key.position.set(-6,8,3);this.scene.add(key,new T.HemisphereLight(0xafffff,0x034064,.92))
    this.fish=shoal(this.scene,368);this.unit=new T.Object3D()
    const r=random(30)
    this.school=Array.from({length:this.fish.count},(_,i)=>({x:r(),v:r(),z:r(),a:r()*6.28,k:r(),dx:0,dy:0}))
    this.dust=batch(this.scene,new T.PlaneGeometry(.022,.022),flat(0xc2f9ff,{opacity:.38,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),
      580,a=>{a.position.set((r()-.5)*29,(r()-.5)*16,-4-r()*17);a.scale.setScalar(.28+r()**4*1.25)})
    this.hand=glow(this.scene,this.glowMap,0x76f4ff,v3(),.77,.55)
    const mist=new T.BufferGeometry(),pts=[],timeBias=[]
    for(let i=0;i<370;i++){
      pts.push(r()-.5,r(),r()-.5)
      timeBias.push(r())
    }
    mist.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    mist.setAttribute('offset',new T.Float32BufferAttribute(timeBias,1))
    this.plume=new T.Points(mist,new T.ShaderMaterial({
      uniforms:{phase:{value:0}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      vertexShader:`
        uniform float phase;
        attribute float offset;
        varying float alpha;
        void main(){
          float age=clamp(1.42*phase-.38*offset,0.,1.);
          float range=2.82*age*age+.32*age;
          vec3 d=vec3(position.x*range+age*age*1.08,age*(2.83+3.61*position.y)-3.72*age*age,position.z*range*.42);
          vec4 eye=modelViewMatrix*vec4(d,1.);
          gl_Position=projectionMatrix*eye;
          gl_PointSize=clamp((14.+offset*19.)*(1.+age*6.)/(-eye.z),1.,22.);
          alpha=.38*smoothstep(0.,.12,age)*(1.-smoothstep(.16,.88,age));
        }`,
      fragmentShader:'varying float alpha; void main(){gl_FragColor=vec4(.67,.91,1.,alpha*pow(max(0.,1.-2.*length(gl_PointCoord-.5)),2.));}'
    }))
    this.plume.frustumCulled=false
    this.whale.add(this.plume)
    this.hx=.5;this.hy=.5;this.gather=0
  }
  render(g,{t,dt,aspect,home,x=.5,y=.5,reduced}){
    const time=t*(reduced?.36:1)
    this.frame(time,aspect)
    const {rise,near}=g
    const focus=near*(1-ease(rise/.87))
    // Only the shoal is close enough to see until the call crosses the water.
    const arrive=home||rise>0||g.stage==='sky'?1:g.stage==='meet'?ease(g.age/5.34):g.departure||0
    this.u.uMotion.value+=dt*(1.25-.44*focus-.46*rise)*(reduced?.35:1)
    this.u.uHeart.value=reduced?0:g.pulse||0
    this.u.uSwell.value=g.swell||0
    this.plume.visible=rise>.94&&g.plume>0
    this.plume.position.set(-1.93,.678,0)
    this.plume.material.uniforms.phase.value=1-(g.plume||0)
    const reach=g.open*(1-rise)
    this.hx=approach(this.hx,x,7,dt);this.hy=approach(this.hy,y,7,dt)
    this.u.uRise.value=rise;this.u.uNear.value=focus;this.u.uHand.value.set(this.hx,1-this.hy)
    this.u.uWake.value=clamp(g.wake+reach*.6)
    this.u.uSong.value=clamp(1-(g.t-g.lastCall)/9)
    const a=aspect,p=a<1
    const distance=clamp(18/(a+.14),12.3,29)
    const far=home?distance:distance*1.1
    const scale=1+.038*Math.sin(time*.49)+(g.swell||0)*.024
    const camZ=mix(mix(far,p?4.58:3.54,focus),distance*1.22,rise)
    this.u.uSea.value=-.1574*camZ-.16;this.camera.position.set(0,0,camZ)
    this.whale.position.set(mix(mix(home?(p?.48:1.18):.2,2.02,focus),.07,rise)+.14*Math.sin(.42*time)+(.5-this.hx)*.33,
      mix(mix((home?.092:.022)*far,.06,focus),-.1574*camZ-.09+.13*Math.sin(time*.47)+(g.swell||0)*.21,rise)+.125*Math.cos(.63*time)+(.5-this.hy)*.23,0)
    this.whale.visible=home||arrive>0
    const distanceLeft=1-arrive
    this.whale.position.x+=distanceLeft*far*(reduced?.18:.32+.39*a)
    this.whale.position.z=-distanceLeft*far*1.29
    this.whale.position.y-=distanceLeft*far*.062
    this.whale.scale.setScalar(scale)
    this.whale.rotation.set(mix(.06,-.05,focus)+.075*Math.sin(time*.58),mix(.16,.045,focus)+.13*Math.sin(time*.35),mix(-.06,-.005,focus)-.22*Math.sin(rise*3.14159)-.09*rise+.046*Math.cos(time*.5))
    this.dust.position.y=.56*Math.sin(time*.17)
    this.dust.rotation.z=time*.013
    this.dust.material.opacity=.37*(1-rise)
    const eyeZ=camZ*.58,w=eyeZ*.828
    this.hand.position.set((this.hx-.5)*w*a,(.5-this.hy)*w,camZ-eyeZ)
    this.hand.material.opacity=(.46*g.wake+reach*.24)*(1-rise)
    this.fish.visible=rise<.94
    this.gather=approach(this.gather,home?0:ease(g.still/3.36)*(1-g.wake)*(1-reach)*(1-focus),g.wake>.26?7:1.53,dt)
    const u=this.unit
    for(let i=0;i<this.school.length;i++){
      const f=this.school[i],band=i%3
      const farFish=band===1
      const dist=farFish?camZ*(1.51+f.z):camZ*(.52+.25*f.z)
      const h=dist*.828
      const px=((f.x-time*(.024+.012*band)+100)%1)*1.44-.72
      const py=(farFish?.25:band===2?-.18:-.29)+.085*Math.sin(px*7+time*.32+band)+.11*Math.sin(f.a)+.06*(f.v-.5)
      const dx=(px+.5-this.hx)*a,dy=py-.5+this.hy
      const effect=clamp(1-Math.hypot(dx,dy)/.31)*g.wake
      const join=this.gather*(farFish||i%4===0?.11:1)*(.78+.22*f.v)
      const angle=f.a+time*(.64+f.z*.33),radius=(.09+f.k*.145)*Math.min(a*1.05,1)
      const shoalX=clamp((this.hx-.5)*a,-a*.26,a*.26)+Math.cos(angle)*radius*1.4
      const shoalY=clamp(.5-this.hy,-.17,.2)+Math.sin(angle)*radius*.73
      f.dx=approach(f.dx,dx*effect*4.6,7,dt)
      f.dy=approach(f.dy,dy*effect*4.6,7,dt)
      const swimX=mix(px*a,shoalX,join)+f.dx,swimY=mix(py,shoalY,join)+f.dy
      u.position.set(swimX*h,(swimY+Math.sign(py)*(reach*.145+focus*.22))*h,camZ-dist)
      // Interpolate tangents as vectors to avoid a full spin when crossing ±pi.
      const angleZ=Math.atan2(mix(Math.sin(-.34*Math.cos(px*7+time*.32+band)-f.dy*2),-Math.cos(angle)*.73,join),
        mix(Math.cos(-.34*Math.cos(px*7+time*.32+band)-f.dy*2),Math.sin(angle)*1.4,join))
      u.rotation.set(.24*Math.sin(f.a+time*3),.44*Math.sin(time*5+f.a),angleZ)
      u.scale.setScalar(h*(.006+.022*f.k**3)*(farFish?.63:1)*(1+join*.56)*(1-rise))
      u.updateMatrix();this.fish.setMatrixAt(i,u.matrix)
    }
    this.fish.instanceMatrix.needsUpdate=true
  }
}
