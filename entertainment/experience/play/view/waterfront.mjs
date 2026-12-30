import {T,rigid,World,v3,col,shape,group,sky,light,mat,flat,box,cylinder,sphere,batch,glow,line,studio,noiseGLSL} from './common.mjs'
import {clamp,ease,approach,random,mix} from '../logic/base.mjs'

const horizon=`
uniform float uNight,uStorm,uGlare,uHorizon,uSun;
void main(){
  vec2 p=vec2((vUv.x-.5)*uAspect,vUv.y-uHorizon);
  vec2 sun=vec2(uSun,.126-uNight*.185);
  float t=uTime*.013;
  float h=clamp(p.y*1.8,0.,1.);
  float d=length(p-sun);
  vec3 low=mix(vec3(1.,.729,.491),vec3(.94,.354,.145),uStorm);
  vec3 high=mix(vec3(.259,.36,.588),vec3(.042,.031,.097),uStorm);
  vec3 c=mix(low,high,pow(h,.79));
  c=mix(c,mix(vec3(.586,.357,.516),vec3(.027,.088,.209),sqrt(h)),uNight);
  vec2 q=p*vec2(3.4,10.)+vec2(t,0.);
  float smoke=fb(q+fb(q*.66)*1.86);
  float haze=fb(q*vec2(.8,1.75)-smoke*.68);
  vec3 color=mix(vec3(1.,.622,.512),vec3(.203,.105,.167),uStorm);
  c=mix(c,mix(color,vec3(.47,.214,.377),uNight),smoothstep(.413,.727,smoke*.5+haze*.51)*.78);
  c+=vec3(.586,.294,.117)*exp(-d*4.2)*(1.-uNight);
  c+=vec3(1.,.927,.639)*(1.-smoothstep(.071,.072,d))*smoothstep(.72,.32,haze)*(1.-uNight);
  c+=vec3(1.,.55,.31)*uGlare*pow(1.-h,3.);
  float dots=texture2D(uNoise,p*.83).b;
  c+=uNight*.71*smoothstep(.938,1.,dots)*h;
  float moon=length(p-vec2(.32,.191));
  c+=uNight*vec3(1.,.93,.74)*(1.-smoothstep(.029,.031,moon)+exp(-moon*16.)*.33);
  float hills=.039+.098*fb(vec2(p.x*6.,37.))+.032*cos(p.x*8.);
  c=mix(c,mix(vec3(.288,.222,.334),vec3(.082,.112,.216),uNight),.87*(1.-smoothstep(hills-.002,hills,p.y))*(1.-uStorm));
  float ridge=.057+.083*fb(vec2(p.x*6.9,9.13))+.026*sin(p.x*17.-3.);
  c=mix(c,mix(vec3(.238,.196,.32),vec3(.033,.065,.122),uNight),.77*(1.-smoothstep(ridge-.004,ridge,p.y))*(1.-uStorm));
  c+=uNight*(1.-uStorm)*vec3(.83,.42,.16)*pow(dots,6.)*exp(-22.*abs(p.y-.026));
  gl_FragColor=vec4(c+dust(),1.);
}`
const water=`
varying vec3 v;
uniform float uNight,uStorm,uTime,uFlow,uGlare,uSun;
uniform vec3 uImpact;
uniform vec3 uPlayer;
`+noiseGLSL+`
void main(){
  float d=length(cameraPosition-v);
  vec2 p=vec2(v.x,v.z-uFlow);
  float t=uTime;
  // Beyond the banks, the flight rises over Seoul's blocks and roads. The
  // farther shore winds into the hills instead of ending at the city mesh.
  float riverWidth=15.94+smoothstep(71.,205.,-v.z)*10.*sin(v.z*.041);
  if(uStorm<.5&&abs(v.x)>riverWidth){
    vec2 road=mat2(.977,.215,-.215,.977)*p;
    vec2 ids=floor(road*vec2(.098,.074));
    vec2 lines=abs(fract(road*vec2(.098,.074))-.5);
    float route=max(lines.x,lines.y);
    vec3 cell=texture2D(uNoise,(ids+.5)/256.).rgb;
    vec3 city=mix(vec3(.07,.08,.12),vec3(.18,.16,.23),cell.r);
    city+=vec3(.72,.39,.16)*pow(clamp(route*2.,0.,1.),26.)*(.38+cell.g);
    float specks=noise(road*1.3);
    city+=vec3(.9,.72,.54)*smoothstep(.64,.91,specks)*(.28+.72*cell.b);
    city=mix(city,vec3(.118,.108,.209),smoothstep(72.,190.,d)*.89);
    gl_FragColor=vec4(city+dust(),1.);
    return;
  }
  float depth=smoothstep(0.,uStorm>.5?51.:130.,d);
  vec2 a=p*vec2(.84,2.52);
  float m=fb(a*.43+vec2(.27*t,-.7*t));
  float edge=length(v.xz-uImpact.xy);
  float wave=sin(edge*7.-uImpact.z*18.)*exp(-abs(edge-uImpact.z*9.)*1.44)*exp(-uImpact.z);
  float n=fb(a+vec2(m*1.27+.36*t,t*.97))+.09*wave;
  float glimmer=fb(a*2.48-vec2(.32*t,.57*t));
  float field=(n-.5)*.76+(m-.5)*.51+(glimmer-.5)*.31;
  float slope=(v.x-cameraPosition.x)/max(1.,cameraPosition.z-v.z);
  vec3 base=mix(vec3(.061,.196,.266),vec3(.041,.072,.113),uStorm);
  vec3 top=mix(vec3(.563,.451,.573),vec3(.48,.19,.185),uStorm);
  vec3 c=mix(base,top,clamp((.58+field*2.26)*(.76+depth*.58),0.,1.));
  c=mix(c,vec3(.043,.073,.163)+(.24+field)*vec3(.175,.263,.498),uNight*.87);
  float dir=slope-uSun*.87;
  float beam=exp(-max(0.,abs(dir+.14*field)-.038)*(9.+8.*depth));
  float spec=smoothstep(.046,.192,field)+.21*smoothstep(-.06,.07,field);
  c+=vec3(1.,.581,.23)*beam*spec*(1.51-uNight);
  c+=vec3(.982,.531,.337)*pow(depth,.9)*(.27+.7*spec)*(1.-uNight);
  float r=fb(vec2(v.x*1.07+m*.3,p.y*.16+t*.14));
  float wall=mix(smoothstep(4.,17.,abs(v.x)),smoothstep(5.,11.,abs(v.x)),uStorm);
  c+=vec3(.963,.48,.18)*smoothstep(.58,.8,r)*spec*(.17+uNight+uStorm)*(.42+wall);
  c+=vec3(.38,.633,1.)*wall*smoothstep(.58,.81,n)*(.28+.61*uNight);
  c+=vec3(1.,.41,.13)*uGlare*exp(-edge*.21)*(n+.47);
  c+=vec3(.32,.61,.73)*max(0.,wave)*smoothstep(.39,.69,glimmer);
  // Keep the harbor lanes readable against the amber horizon.
  float shallows=smoothstep(-14.,1.8,v.z);
  c=mix(c,vec3(.016,.056,.094)+c*vec3(.32,.42,.53)+wave*vec3(.08,.16,.21),uStorm*(.55+.44*shallows));
  float tail=v.z-uPlayer.z;
  float dist=abs(v.x-uPlayer.x);
  float foam=abs(dist-max(0.,tail)*.29-m*.64);
  if(tail>0.)c+=vec3(.89,.94,1.)*exp(-foam*3.52-tail*.32)*smoothstep(.28,.66,n)*exp(-uPlayer.y*.7);
  c*=1.-.47*exp(-distance(v.xz,uPlayer.xz)*1.23)*exp(-uPlayer.y*.36);
  gl_FragColor=vec4(c+dust(),1.);
}`
const skylineVert=`
varying vec3 vW,vTint;
varying vec2 uv2w;
void main(){
  vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
  vW=w.xyz;vTint=instanceColor;
  uv2w=uv*vec2(max(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz)),length(instanceMatrix[1].xyz));
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const skylineFrag=noiseGLSL+`
uniform float uNight,uStorm,uGlare;
varying vec3 vW,vTint;
varying vec2 uv2w;
void main(){
  vec2 windows=uv2w*vec2(2.8,2.31);
  vec2 q=fract(windows);
  vec3 id=texture2D(uNoise,(floor(windows)+floor(vTint.xy*531.)+.5)/256.).rgb;
  vec3 lit=mix(vec3(.95,.595,.276),vec3(.546,.72,.91),step(.63,id.g));
  float on=step(.7,id.r+.1*sin(vW.y*.83))*smoothstep(.12,.18,q.x)*(1.-smoothstep(.61,.7,q.x))*smoothstep(.32,.37,q.y)*(1.-smoothstep(.64,.72,q.y));
  float d=distance(vW,cameraPosition);
  vec3 c=vTint*(1.-uNight*.39);
  c+=vec3(.182,.184,.211)*(.16+.28*uNight)*step(.8,fract(windows.y*.176));
  c+=lit*on*(.44+.81*uNight+.55*uStorm);
  c+=vec3(.87,.474,.23)*exp(-max(0.,vW.y)*.116)*(.13+uGlare*.58);
  c=mix(c,mix(mix(vec3(.689,.448,.5),vec3(.37,.145,.131),uStorm),vec3(.201,.154,.32),uNight),smoothstep(25.,175.,d)*.92);
  gl_FragColor=vec4(c+dust(),1.);
}`

export function boat(parent,hull,cabin,glass){
  const b=group(parent)
  const shell=new T.CylinderGeometry(.89,.617,.64,8)
  const p=shell.attributes.position
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i),x=p.getX(i)
    p.setXYZ(i,x*(z<0?1+.38*z:1),p.getY(i)+.14*z*z,z*2.21)
  }
  shell.computeVertexNormals()
  shape(b,shell,hull,0,.15,0)
  box(b,cabin,0,.54,.21,1.29,.26,2.43)
  box(b,glass,0,.787,.37,1.16,.27,1.32).rotation.x=-.15
  box(b,cabin,0,.982,.38,1.19,.09,1.35)
  for(const s of [-1,1])box(b,hull,.49*s,.804,.34,.071,.45,.17)
  cylinder(b,glass,0,1.24,.73,.018,.043,.64,7)
  sphere(b,flat(0xffe0a8),0,1.56,.73,.072)
  return rigid(b)
}
export class Waterfront extends World{
  startWater(storm){
    Object.assign(this.u,{uNight:{value:0},uStorm:{value:storm},uGlare:{value:0},uHorizon:{value:.46},uSun:{value:.214},
      uFlow:{value:0},uPlayer:{value:v3(0,8,0)},uImpact:{value:v3(0,-1,20)}})
    sky(this.scene,this.u,horizon)
    const plane=new T.PlaneGeometry(400,390,1,1)
    shape(this.scene,plane,new T.ShaderMaterial({uniforms:this.u,
      vertexShader:'varying vec3 v;void main(){vec4 wp=modelMatrix*vec4(position,1.);v=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;}',
      fragmentShader:water}),0,0,-142).rotation.x=-Math.PI/2
    studio(this.scene)
    this.scene.environmentIntensity=.81
    this.scene.fog=new T.FogExp2(storm?0xa14533:0xe6abb6,storm?.012:.0088)
    this.key=light(this.scene,0xffbb70,2.27,7,4,-12)
    this.cityMaterial=new T.ShaderMaterial({uniforms:this.u,vertexShader:skylineVert,fragmentShader:skylineFrag})
    const r=random(4831)
    const n=storm?140:330
    this.city=batch(this.scene,new T.BoxGeometry(1,1,1),this.cityMaterial,n,(o,i)=>{
      const side=i%2===0?1:-1,w=2+r()*5.36,h=2.4+r()**2*(storm?13:21)
      o.position.set(side*(storm?9+r()*41:18.8+r()*23),h*.5,storm?-13-r()*52:15-r()*172)
      o.scale.set(w,h,w*(.6+r()*.49))
      return [0x657183,0x665966,0x7b6473,0x6b7182,0x545875][i%5]
    })
    if(!storm){
      batch(this.scene,new T.BoxGeometry(1,1,1),this.cityMaterial,1050,(o,i)=>{
        const side=i%2===0?1:-1
        const x=40+r()**1.14*88,z=8-r()*182,h=1.7+r()**3*(23+.12*x)+2.2*Math.sin(x*.12+z*.13)**2
        const w=1.84+r()*4.23
        o.position.set(side*x,h*.5,z)
        o.scale.set(w,h,w*(.46+.59*r()));o.rotation.y=side*.18
        return [0x505c7b,0x665966,0x716283,0x5f6e8a,0x535571][i%5]
      })
    }
    this.city.frustumCulled=false
    this.cityZ=[]
    for(let i=0;i<n;i++)this.cityZ.push(this.city.instanceMatrix.array[i*16+14])
    this.cityGlow=flat(0xffc579)
  }
  flow(distance){
    this.u.uFlow.value=distance
    for(let i=0;i<this.cityZ.length;i++){
      this.city.instanceMatrix.array[16*i+14]=17-((17-this.cityZ[i]-distance%172+172)%172)
    }
    this.city.instanceMatrix.needsUpdate=true
  }
  placeCamera(x,y,z,tx,ty,tz){
    this.camera.position.set(x,y,z);this.camera.lookAt(tx,ty,tz)
    this.camera.updateMatrixWorld()
    this.u.uHorizon.value=this.project(tx,0,-2000).y*.5+.5
  }
}
