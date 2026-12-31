// Two places for one dance: the practice room with its long mirror, and the
// arena. Each is a photograph laid over real floors and walls, so the camera
// can move, the floor can reflect whoever dances and the light sticks can wave.
import {T,noiseGLSL} from './common.web.mjs'
import {picture,small} from './layers.web.mjs'

// The lens both photographs were taken with, in their own pixels.
const LENS='const float FL=1136.;const vec2 VP=vec2(836.,503.);const vec2 SZ=vec2(1672.,941.);'
// Room: a wall-to-wall mirror 10.8 m wide, 3.41 m high. Arena: where the stage ends.
export const ROOM={eye:[0,.855,5.84],wall:-4.49,half:5.40,top:3.41},ARENA={eye:[0,1.10,5.84],edge:-7.45}
const CROP=[.24,.52] // what a phone keeps of the width, as cut in art/stage_pack.py

const shared=`
${LENS}
uniform sampler2D uPlate;uniform vec2 uCrop;
vec3 plate(vec2 px,float bias){
  vec2 q=px/SZ;q.x=(q.x-uCrop.x)/uCrop.y;q=1.-abs(1.-mod(q,2.));
  return texture2D(uPlate,q,bias).rgb;
}
vec3 plateAt(vec2 px,float lod){vec2 q=px/SZ;q.x=(q.x-uCrop.x)/uCrop.y;q=1.-abs(1.-mod(q,2.));return textureLod(uPlate,q,lod).rgb;}
vec2 shot(vec3 p,vec3 c){vec3 d=p-c;return VP+FL*vec2(d.x,-d.y)/max(.05,-d.z);}
`
export const glass={
  // What he faces in the room: four tall windows with curtains, a pale ceiling, the wooden floor.
  room:`vec3 glass(vec3 d){
    float az=atan(d.x,max(.10,d.z)),el=asin(clamp(d.y,-1.,1.)),k=az*1.9,n=abs(fract(k)-.5)*2.;
    float win=(1.-smoothstep(.56,.66,n))*smoothstep(-.16,-.10,el)*(1.-smoothstep(.40,.46,el))*(1.-smoothstep(1.02,1.10,abs(az)));
    vec3 c=mix(vec3(.17,.115,.07),vec3(.20,.185,.17),smoothstep(-.34,-.24,el));c=mix(c,vec3(.30,.28,.26),smoothstep(.62,.70,el));
    float fold=.90+.10*sin(k*74.);return mix(c,vec3(1.05,1.16,1.26)*fold,win)*1.25;}`,
  arena:`${shared}uniform vec3 uTint;uniform float uPower;vec3 glass(vec3 d){
    float az=atan(d.x,max(.12,d.z)),el=asin(clamp(d.y,-1.,1.));
    vec3 c=plateAt(vec2(836.+az*620.,470.-el*560.),1.6);
    return (pow(c,vec3(1.8))*mix(vec3(1.),uTint,.55)*2.3+uTint*.03)*uPower;}`
}
const vertex='varying vec3 vRay;varying vec2 vUv;uniform mat4 uLens,uTurn;void main(){vUv=uv;vec4 p=uLens*vec4(position.xy,1.,1.);vRay=mat3(uTurn)*(p.xyz/p.w);gl_Position=vec4(position.xy,1.,1.);}'
const common=`varying vec3 vRay;varying vec2 vUv;uniform vec3 uEye,uShot;uniform float uTime,uBeat,uPower,uAspect;
uniform sampler2D uMirrored;uniform mat4 uMirrorLens;uniform vec2 uTexel;
${shared}${noiseGLSL}
// Who dances on this floor, seen in it. The polish smears it along the line of sight.
vec4 below(vec3 p,float spread){
  vec4 q=uMirrorLens*vec4(p,1.);vec2 r=q.xy/q.w;vec4 s=vec4(0.);float w=0.;
  float j=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)*.55;
  r.x+=uTexel.x*3.*(noise(p.xz*vec2(7.,40.))-.5);
  for(int i=-3;i<=3;i++){float k=(float(i)+j)/3.;float a=exp(-k*k*1.6);s+=a*textureLod(uMirrored,r+vec2(0.,k*spread),1.6);w+=a;}
  return s/w;
}
vec3 shown(vec3 c){return pow(max(c,vec3(0.)),vec3(.4545));}
`
const roomFragment=common+`
uniform vec4 uRoom;uniform float uDim;
void main(){
  vec3 d=normalize(vRay),e=uEye;
  float tf=d.y<0.?-e.y/d.y:1e5,tc=d.y>0.?(uRoom.z-e.y)/d.y:1e5,tb=d.z<0.?(uRoom.x-e.z)/d.z:1e5,ts=(sign(d.x)*uRoom.y-e.x)/d.x;
  ts=ts>0.?ts:1e5;float t=min(min(tf,tc),min(tb,ts));vec3 p=e+d*t;
  vec3 m=p;m.z=m.z>3.2?6.4-m.z:m.z; // the floor in front of the photographer continues
  vec2 px=shot(m,uShot);px.y=px.y<0.?-px.y*.25:px.y;vec3 c=plate(px,0.);
  float l=dot(c,vec3(.3,.59,.11));
  // Late afternoon: the lamps are off, the light comes from the windows alone.
  c=mix(vec3(l),c,.92);c=pow(c,vec3(1.07))*1.04;
  if(t==tf){
    float up=max(.0,-d.y),f=.05+.62*pow(1.-up,3.);
    vec4 s=below(p,.020);vec3 r=shown(s.rgb/max(.001,s.a));
    c=mix(c,mix(c*.80,r*.82+c*.10,.55),s.a*f*1.25);
  }
  vec2 v=vUv-.5;c*=uDim*(1.-.50*dot(v,v)*1.5);
  gl_FragColor=vec4(c*uPower+dust(),1.);
}`
const arenaFragment=common+`
uniform vec3 uTint,uPool[10];uniform float uEdge,uCalm;
vec3 sea(vec2 px,float bias){
  // Every light stick sways with its neighbours, and a colour runs through the stands.
  float ph=1.3*sin(px.x*.021+1.7*sin(px.y*.047))+.7*sin(px.x*.0083-px.y*.031),sw=sin(uBeat*PI2+ph+px.x*.0021);
  vec2 q=px+vec2(sw*2.9,abs(sw)*-1.3)*smoothstep(600.,560.,px.y);
  vec3 c=plate(q,bias),low=plateAt(q,4.);float dots=max(0.,dot(c-low,vec3(.333)));
  float far=smoothstep(600.,585.,px.y),wave=.5+.5*sin(px.x*.0062-uBeat*PI2*.5+sin(px.y*.012)*1.2);wave=wave*wave*(3.-2.*wave);
  vec3 stick=mix(vec3(1.,.985,.95),uTint*1.25+.05,wave*(1.-uCalm*.7));
  return (low*mix(vec3(.62,.70,.86),uTint,.14)*.80+stick*dots*(1.75+1.0*wave)*far+c*(1.-far)*.9);
}
void main(){
  vec3 d=normalize(vRay),e=uEye;
  float tb=(uEdge-e.z)/min(-.001,d.z),tf=d.y<0.?-e.y/d.y:1e5;vec3 c;
  if(tf<tb){
    vec3 p=e+d*tf;float up=-d.y,f=.035+.80*pow(1.-up,4.);
    // The stands hang upside down in the wet black floor, drawn long.
    float k=(uEdge-p.z)/min(-.02,d.z);vec3 h=vec3(p.x+d.x*k,-d.y*k,uEdge);vec3 r=vec3(0.);
    float rough=noise(p.xz*vec2(3.,30.)),j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
    // Out of focus, so four soft looks are enough and nobody sees them sway.
    for(int i=0;i<4;i++){float a=(float(i)+j)/4.;vec2 px=shot(vec3(h.x+(rough-.5)*.10,h.y*(.55+.95*a)+.05,h.z),uShot);px.y=min(px.y,592.);
      vec3 s=plateAt(px,2.8),low=plateAt(px,5.5);float dots=max(0.,dot(s-low,vec3(.333))),wave=.5+.5*sin(px.x*.0062-uBeat*PI2*.5);r+=low*mix(vec3(.62,.70,.86),uTint,.14)*.80+mix(vec3(1.,.985,.95),uTint*1.25+.05,wave*wave)*dots*2.4;}
    r*=.25;c=vec3(.012,.014,.020)+r*f*1.25*(.75+.5*rough);
    float lit=0.;for(int i=0;i<10;i++){vec2 q=p.xz-uPool[i].xy;float n=1.+dot(q,q)*.62;lit+=uPool[i].z/(n*n);}
    c+=mix(vec3(.80,.86,1.),uTint,.22)*(lit*(.105+.06*rough));
    vec4 s=below(p,.034);c=mix(c,shown(s.rgb/max(.001,s.a))*.92,clamp(s.a*(.10+f*1.05),0.,.8));
    c+=vec3(.80,.88,1.)*.55*exp(-max(0.,p.z-uEdge)*5.);
  }else{
    vec3 p=e+d*tb;vec2 px=shot(p,uShot);px.y=min(px.y,596.);c=sea(px,0.);
  }
  vec2 v=vUv-.5;c*=1.-.42*dot(v,v);
  gl_FragColor=vec4(c*uPower+dust(),1.);
}`

export class Hall {
  power={value:1};beat={value:0};tint={value:new T.Vector3(1,.35,.25)};calm={value:0};dim={value:.97};on=''
  async init(scene){
    const s=small(),[room,arena]=await Promise.all(['room','arena'].map(n=>picture(n+(s?'-s':'')+'.webp')))
    this.crop={value:new T.Vector2(...s?CROP:[0,1])};this.plates={room,arena}
    this.lens={value:new T.Matrix4()};this.turn={value:new T.Matrix4()};this.eye={value:new T.Vector3()}
    this.mirrorLens={value:new T.Matrix4()};this.texel={value:new T.Vector2(.002,.002)}
    this.film=new T.WebGLRenderTarget(16,16,{type:T.HalfFloatType,depthBuffer:true,samples:0,generateMipmaps:true});this.film.texture.minFilter=T.LinearMipmapLinearFilter;this.film.texture.magFilter=T.LinearFilter
    this.pools=Array.from({length:10},()=>new T.Vector3())
    const u={uLens:this.lens,uTurn:this.turn,uEye:this.eye,uTime:{value:0},uBeat:this.beat,uPower:this.power,uAspect:{value:1},uCrop:this.crop,uNoise:{value:null},uMirrored:{value:this.film.texture},uMirrorLens:this.mirrorLens,uTexel:this.texel}
    this.u=u
    const make=(fragmentShader,more)=>new T.ShaderMaterial({uniforms:{...u,...more},vertexShader:vertex,fragmentShader:fragmentShader.replaceAll('PI2','6.28318'),depthTest:false,depthWrite:false})
    this.faces={
      room:make(roomFragment,{uPlate:{value:room},uShot:{value:new T.Vector3(...ROOM.eye)},uRoom:{value:new T.Vector4(ROOM.wall,ROOM.half,ROOM.top,0)},uDim:this.dim}),
      arena:make(arenaFragment,{uPlate:{value:arena},uShot:this.arenaEye={value:new T.Vector3(...ARENA.eye)},uTint:this.tint,uPool:{value:this.pools},uEdge:{value:ARENA.edge},uCalm:this.calm})
    }
    const back=this.back=new T.Mesh(new T.PlaneGeometry(2,2),this.faces.room);back.renderOrder=-999;back.frustumCulled=false;scene.add(back)
    back.onBeforeRender=(r,sc,camera)=>this.reflect(r,sc,camera)
    this.below=new T.PerspectiveCamera();this.below.layers.set(1)
    // Light. The same lamps serve both places, only set differently.
    const lamp=(x,y,z)=>{const l=new T.DirectionalLight(0xffffff,1);l.position.set(x,y,z);l.layers.enable(1);scene.add(l,l.target);return l}
    this.hemi=new T.HemisphereLight(0xffffff,0xffffff,1);this.hemi.layers.enable(1);scene.add(this.hemi)
    this.key=lamp(0,6,6);this.left=lamp(-5,6,-6);this.right=lamp(5,6,-6);this.wash=lamp(-6,1.4,1)
    const c=this.key.shadow.camera;this.key.castShadow=true;this.key.shadow.mapSize.setScalar(s?1024:2048);Object.assign(c,{left:-6.5,right:6.5,top:6,bottom:-6,near:.5,far:26});this.key.shadow.bias=-.0006;this.key.shadow.normalBias=.022;this.key.shadow.radius=5
    const ground=this.ground=new T.Mesh(new T.PlaneGeometry(26,20),new T.ShadowMaterial({opacity:.4,color:0x120c0a}));ground.rotation.x=-Math.PI/2;ground.position.set(0,.002,-2);ground.receiveShadow=true;scene.add(ground)
    this.beams=beams(scene,this)
  }
  // For whoever stands here: what the glass of a helmet looks back at.
  glass(name){return {uPlate:{value:this.plates[name]},uCrop:this.crop,uTint:this.tint,uPower:this.power}}
  set(place){
    this.on=place;const room=place==='room';this.back.material=this.faces[place];this.beams.visible=!room
    this.key.position.set(...room?[-3.4,6.2,5.2]:[1.6,8,-6.4]);this.key.target.position.set(0,0,room?0:-1)
    this.ground.material.opacity=room?.34:.66
  }
  light({hit=0,power=1,flash=0}){
    this.power.value=Math.min(1.35,power)*(1+flash*.16);const t=this.tint.value,p=power*(1+flash*.45)
    if(this.on==='room'){
      this.hemi.color.setRGB(.98,.97,1);this.hemi.groundColor.setRGB(.66,.50,.38);this.hemi.intensity=1.62*p
      this.key.color.setRGB(1,.975,.94);this.key.intensity=2.05*p
      this.left.color.setRGB(.93,.96,1);this.left.intensity=.50*p;this.right.color.copy(this.left.color);this.right.intensity=.62*p;this.wash.color.setRGB(1,.90,.80);this.wash.intensity=.42*p
    }else{
      this.hemi.color.setRGB(.62,.70,.90);this.hemi.groundColor.setRGB(.30,.33,.42);this.hemi.intensity=.80*p
      this.key.color.setRGB(.93,.96,1);this.key.intensity=(3.4+1.5*hit)*p
      this.left.color.setRGB(.75+.25*t.x,.80+.2*t.y,.9+.1*t.z);this.left.intensity=(3.2+1.6*hit)*p;this.right.color.copy(this.left.color);this.right.intensity=(3.2+1.6*hit)*p
      this.wash.color.setRGB(t.x,t.y,t.z);this.wash.position.set(-7,2.2,.5);this.wash.intensity=(2.0+.7*hit)*p
    }
  }
  frame(camera,{t,beat,aspect,noise}){
    this.arenaEye.value.z=aspect<.94?8.3:ARENA.eye[2]
    this.u.uTime.value=t;this.u.uAspect.value=aspect;this.u.uNoise.value=noise;this.beat.value=beat
    camera.updateMatrixWorld();this.lens.value.copy(camera.projectionMatrixInverse);this.turn.value.copy(camera.matrixWorld);this.eye.value.setFromMatrixPosition(camera.matrixWorld)
    this.beams.step(t,beat)
  }
  // The same people seen from under the floor, small: the polish blurs them anyway.
  reflect(r,scene,camera){
    if(this.busy)return
    const b=this.below,size=r.getDrawingBufferSize(new T.Vector2()),was=r.getRenderTarget()
    const w=Math.max(16,Math.round(Math.min(880,size.x/(small()?3:2)))),h=Math.max(16,Math.round(w*size.y/size.x));if(this.film.width!==w||this.film.height!==h)this.film.setSize(w,h)
    this.texel.value.set(1/w,1/h)
    const eye=new T.Vector3().setFromMatrixPosition(camera.matrixWorld),ahead=new T.Vector3(0,0,-1).applyMatrix4(new T.Matrix4().extractRotation(camera.matrixWorld)),up=new T.Vector3(0,1,0).applyMatrix4(new T.Matrix4().extractRotation(camera.matrixWorld))
    b.position.set(eye.x,-eye.y,eye.z);b.up.set(up.x,-up.y,up.z).negate();b.lookAt(eye.x+ahead.x,-eye.y-ahead.y,eye.z+ahead.z)
    b.projectionMatrix.copy(camera.projectionMatrix);b.projectionMatrixInverse.copy(camera.projectionMatrixInverse);b.updateMatrixWorld()
    this.mirrorLens.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(b.projectionMatrix).multiply(b.matrixWorldInverse)
    const auto=r.shadowMap.autoUpdate,color=r.getClearColor(new T.Color()),alpha=r.getClearAlpha()
    this.busy=true;r.shadowMap.autoUpdate=false;r.setRenderTarget(this.film);r.setClearColor(0,0);r.clear();r.render(scene,b)
    r.setRenderTarget(was);r.setClearColor(color,alpha);r.shadowMap.autoUpdate=auto;this.busy=false
  }
  destroy(){this.film.dispose();for(const m of Object.values(this.faces))m.dispose();for(const p of Object.values(this.plates))p.dispose();this.key.shadow.map?.dispose()}
}

// Moving heads over the back of the stage. They hang above the picture.
function beams(scene,hall){
  const N=10,at=[],id=[],index=[]
  for(let i=0;i<N;i++){for(let j=0;j<4;j++){at.push(j&1?1:-1,j&2?1:0,0);id.push(i)}index.push(i*4,i*4+1,i*4+2,i*4+2,i*4+1,i*4+3)}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(at,3));g.setAttribute('unit',new T.Float32BufferAttribute(id,1));g.setIndex(index)
  const aim=Array.from({length:N},()=>new T.Vector4()),u={uAim:{value:aim},uTint:hall.tint,uPower:hall.power,uTime:{value:0}}
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`attribute float unit;uniform vec4 uAim[10];varying vec3 vP;varying float vI,vU;void main(){
      vec4 a=uAim[int(unit)];float x=(unit-4.5)*1.78;vec3 o=vec3(x,7.6,-7.0-.03*x*x),d=normalize(vec3(sin(a.x),-cos(a.x),a.y));
      vec3 c=o+d*position.y*15.;vec3 s=normalize(cross(d,cameraPosition-c));float w=.08+position.y*1.60;c+=s*position.x*w;vP=vec3(position.x*w,position.y,w);vI=a.z;vU=unit;gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);}`,
    fragmentShader:`varying vec3 vP;varying float vI,vU;uniform vec3 uTint;uniform float uPower,uTime;void main(){
      float x=abs(vP.x/vP.z),core=exp(-x*x*5.)*.62+exp(-x*x*22.)*.38;
      float smoke=.74+.26*sin(vP.y*9.+vU*2.1-uTime*.7)*sin(vP.y*21.-uTime*1.1+vU);
      float a=core*(1.-smoothstep(.9,1.,x))*smoothstep(0.,.03,vP.y)*(.34*pow(1.-vP.y,1.8)+.34*exp(-vP.y*13.))*smoke*vI*uPower;
      gl_FragColor=vec4(mix(vec3(.82,.90,1.),uTint,.34+.3*vP.y)*a,1.);}`}))
  m.frustumCulled=false;m.renderOrder=-5;scene.add(m)
  m.step=(t,beat)=>{
    u.uTime.value=t;const bar=Math.floor(beat/8),kick=Math.pow(.5+.5*Math.cos(beat*Math.PI*2),3)
    aim.forEach((a,i)=>{const s=i<5?-1:1,k=i<5?4-i:i-5,mode=((bar%4)+4)%4
      const want=mode===0?-s*(.10+.13*k):mode===1?-s*(.62-.10*k):mode===2?.42*Math.sin(beat*Math.PI/4+i*.42):-s*(.34+.20*Math.sin(beat*Math.PI/4+k*.5))
      const pitch=mode===2?.30:.16+.12*Math.sin(t*.4+i)
      a.x+=(want-a.x)*.055;a.y+=(pitch-a.y)*.05;a.z=.72+.55*kick*((i+Math.floor(beat))%2?1:.35)
    })
  }
  return m
}
