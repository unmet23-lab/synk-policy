import {T,World,v3,mat,flat,group,sky,light,studio,shadow,glow,shape} from './common.mjs'
import {dance} from '../logic/ensemble.mjs'
import {clamp,mix,ease,approach} from '../logic/base.mjs'
import {Teacher} from './teacher.mjs'

const backdrop=`
uniform float pulse;
uniform vec3 tint;
uniform float anchor;
void main(){
  vec2 p=(vUv-vec2(anchor,.495))*vec2(uAspect,1.);
  float t=uTime;
  float d=length(p);
  float fog=fb(p*4.+vec2(t*.06,0.));
  float rays=noise(vec2((p.x/(1.22-p.y)+.1*sin(t*.57))*7.,t*.38));
  vec3 c=vec3(.017,.013,.021)+tint*(.06+.58*exp(-d*2.26))*(.76+fog*.78);
  c+=tint*(.12*pow(rays,2.)+.06*pulse)*vUv.y;
  float sun=1.-smoothstep(.303,.305,d-.004*pulse);
  float bars=.83+.17*smoothstep(-.07,.07,sin((p.y+.45)*274.));
  c+=sun*(tint*1.02+vec3(.18,.16,.11))*(.74+p.y*.38+.44*fog)*bars;
  c+=vec3(1.,.73,.58)*.21*exp(-abs(d-.302)*18.);
  c+=tint*.34*smoothstep(.17,.87,fog)*exp(-abs(p.y+.196)*12.);
  gl_FragColor=vec4(c+dust(),1.);
}`

// Tapered, turned profiles meet at the joints and share the same instanced material.
const profiles={
  body:[[.001,0],[.126,.04],[.161,.13],[.124,.38],[.152,.64],[.198,.82],[.181,.9],[.083,.985],[.002,1]],
  head:[[.003,0],[.064,.047],[.109,.23],[.133,.55],[.12,.78],[.082,.934],[.001,1]],
  thigh:[[.003,0],[.098,.065],[.119,.27],[.088,.6],[.069,.9],[.055,.99],[.001,1]],
  leg:[[.054,0],[.068,.07],[.078,.27],[.064,.49],[.04,.85],[.033,1]],
  arm:[[.002,0],[.066,.065],[.077,.23],[.058,.62],[.046,.96],[.002,1]],
  wrist:[[.041,0],[.054,.11],[.052,.36],[.033,.76],[.029,1]]
}
function lathe(data){
  const c=new T.SplineCurve(data.map(q=>new T.Vector2(...q)))
  return new T.LatheGeometry(c.getPoints(22),16)
}
const up=v3(0,1,0)
const paint=[0xeeece6,0xff562b,0xe3dbd1,0xff8c52,0xeadecd,0xff7549,0xffd4b1,0xeb5526,0xecf1fc,0xf85d2c]
export class Stage extends World {
  async init(){
    studio(this.scene)
    this.u.loft={value:0};this.u.pulse={value:0};this.u.tint={value:v3(1,.167,.046)};this.u.anchor={value:.5}
    sky(this.scene,this.u,backdrop)
    this.sun=light(this.scene,0xff8647,4.5,1,6,-6)
    this.scene.environmentIntensity=1.85
    const floor=shape(this.scene,new T.PlaneGeometry(150,48),new T.ShaderMaterial({
      uniforms:this.u,transparent:true,depthWrite:false,vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader:`varying vec3 p;uniform vec3 tint;uniform float pulse,uTime,loft;uniform sampler2D uNoise;
        void main(){
          float d=abs(p.x*.19+.014*sin(p.z*10.));
          float glint=texture2D(uNoise,p.xz*vec2(.06,.9)).g;
          vec3 c=vec3(.018,.018,.028)+tint*(.088+.31*exp(-d*1.4))*(.94+.19*glint);
          c+=vec3(.92,.56,.41)*exp(-max(0.,p.z+11.)*.3)*(.96+.45*glint);
          c+=vec3(.21,.18,.184)*(.86+.32*glint)*smoothstep(.976,1.,cos(2.*p.x))*.3;
          float arc=length(p.xz+vec2(0.,1.));
          float beam=exp(-abs(arc-4.8)*34.)+.23*exp(-abs(arc-5.12)*14.);
          float ripple=1.-smoothstep(.02,.08,abs(fract((arc-uTime*2.)*.5)-.5));
          c+=loft*vec3(.85,.65,.5)*(.55*beam+.054*ripple*pulse);
          float back=mix(1.,smoothstep(-13.,-7.5,p.z),loft);
          gl_FragColor=vec4(c,.79*back);
        }`}))
    floor.renderOrder=-5;floor.position.set(0,-.013,11);floor.rotation.x=-Math.PI/2
    this.units=[]
    this.bodies={}
    const suit=mat(0xffffff,.215,.65)
    const mirrored=flat(0x915b4c,{side:T.DoubleSide})
    for(const id of [...Object.keys(profiles),'joint']){
      const geom=id==='joint'?new T.SphereGeometry(1,14,10):lathe(profiles[id])
      const a=new T.InstancedMesh(geom,suit,140)
      const b=new T.InstancedMesh(geom,mirrored,140)
      a.frustumCulled=b.frustumCulled=false
      this.scene.add(a,b);this.bodies[id]={a,b,n:0}
    }
    this.obj=new T.Object3D();this.reflect=new T.Matrix4().makeScale(1,-.67,1)
    this.relative=new T.Matrix4();this.m=new T.Matrix4()
    this.people=Array.from({length:10},()=>({
      x:0,z:-5,s:0,y:0,base:shadow(this.scene,this.glowMap,0,.007,0,2.4,1.3),
      l:glow(this.scene,this.glowMap,0xff804d,v3(),.61),r:glow(this.scene,this.glowMap,0xffd2a6,v3(),.62)
    }))
    // The stage still works if the teacher cannot make it.
    const teacher=new Teacher()
    this.teacher=await teacher.init(this.scene,this.glowMap).then(()=>teacher,()=>null)
  }
  piece(type,p,q,sx=1,sz=sx,sy=sx){
    const o=this.obj,b=this.bodies[type],i=b.n++
    if(q){
      o.position.copy(p)
      const delta=v3().subVectors(q,p)
      o.scale.set(sx,delta.length(),sz);o.quaternion.setFromUnitVectors(up,delta.normalize())
    }else{o.position.copy(p);o.quaternion.identity();o.scale.set(sx,sy,sz)}
    o.updateMatrix()
    this.m.multiplyMatrices(this.relative,o.matrix)
    b.a.setMatrixAt(i,this.m);b.b.setMatrixAt(i,this.m.premultiply(this.reflect))
    b.a.setColorAt(i,this.ink);b.b.setColorAt(i,this.ink)
  }
  body(f,person,active,bright){
    const [lean,squat,la,ra,lf,rf,lt,rt,ls,rs,nod,hop]=f
    const legs=[0,1].map(i=>.965-squat*.038-.426*Math.cos((i?rt:lt)*Math.PI)-.45*Math.cos((i?rs:ls)*Math.PI))
    const balance=clamp(Math.min(...legs)-.073,-.02,.26)
    const hips=v3(lean*.109,.965-squat*.283+hop-balance,0)
    const bottom=hips.clone().add(v3(0,-.106,0))
    const collar=hips.clone().add(v3(lean*.29,.57-.047*lean**2,.18*squat))
    const skull=collar.clone().add(v3(nod*.12,.085,0))
    this.piece('body',bottom,collar,1,.773)
    this.piece('joint',collar.clone().lerp(skull,.6),null,.068,.069,.135)
    this.piece('head',skull,skull.clone().add(v3(.103*nod,.33,.013)),.926,1.03)
    for(let i=0;i<2;i++){
      const sign=i===0?-1:1,aa=Math.PI*(i===0?la:ra),fa=Math.PI*(i===0?lf:rf)
      const shoulder=collar.clone().add(v3(sign*.201,-.093-lean*sign*.068,0))
      const elbow=shoulder.clone().add(v3(sign*.349*Math.sin(aa),-.349*Math.cos(aa),.016+Math.sin(aa)*.06))
      const wrist=elbow.clone().add(v3(sign*.32*Math.sin(fa),-.32*Math.cos(fa),.084+Math.abs(aa-fa)*.034))
      this.piece('joint',shoulder,null,.079)
      this.piece('arm',shoulder,elbow)
      this.piece('joint',elbow,null,.045)
      this.piece('wrist',elbow,wrist)
      const hand=wrist.clone().lerp(elbow,-.15)
      this.piece('joint',hand,null,.053,.044,.068)
      const spark=i===0?person.l:person.r
      spark.position.copy(hand).applyMatrix4(this.relative)
      spark.material.opacity=active?.57+.39*bright:.028+.15*bright
      const thigh=(i===0?lt:rt)*Math.PI,shin=(i===0?ls:rs)*Math.PI
      const hip=hips.clone().add(v3(sign*.097,0,0))
      const knee=hip.clone().add(v3(sign*.397*Math.sin(thigh),-.426*Math.cos(thigh)+squat*.105,.257*squat+.03))
      const foot=knee.clone().add(v3(sign*.39*Math.sin(shin),-.45*Math.cos(shin)+squat*.14,-.22*squat))
      foot.y=clamp(foot.y,.073+hop,knee.y+.21)
      if(squat<.1&&foot.y<.192)foot.y=.078+hop
      this.piece('thigh',hip,knee,1,.95)
      this.piece('joint',knee,null,.069)
      this.piece('leg',knee,foot)
      this.piece('joint',foot.clone().add(v3(sign*.018,-.022,.063)),null,.057,.14,.049)
    }
  }
  render(g,{t,dt,aspect,home,reduced,film}){
    const time=home?t*(reduced?.4:1):g.t
    this.frame(time,aspect)
    const portrait=aspect<.94,show=home||g.stage==='show'
    const pulse=this.u.pulse.value=Math.pow(.5+.5*Math.cos(time*4*Math.PI),3)
    const formation=home||!show?0:g.formation
    const palette=[[1,.177,.056],[.107,.302,.64],[.69,.48,.25]][formation]
    this.u.tint.value.lerp(v3(...palette),1-Math.exp(-5*dt))
    this.u.anchor.value=home&&!portrait?.664:.5
    // A high angle opens a second row and keeps the far side of the
    // circle visible on a phone. During retakes the soloist always leads.
    const level=formation===0?0:formation===1?(portrait?.8:.57):1
    this.loft=approach(this.loft||0,level,5,dt)
    const lift=this.u.loft.value=this.loft
    const dist=portrait?Math.max(9.2,6.34/aspect)-lift*1.1:Math.max(7.65,10.9/aspect)
    const sway=reduced?0:Math.sin(time*.53)*(portrait?.23:.46)
    this.camera.position.set(sway,1.26+lift*(portrait?9.4:5.36)+(reduced?0:.109*Math.cos(time)),dist)
    this.camera.lookAt(0,home?(portrait?-.47:.87):1.08,-lift*(portrait?1.4:.69))
    if(show&&!reduced)this.camera.zoom=1+.022*pulse
    else this.camera.zoom=1
    this.camera.updateProjectionMatrix()
    this.sun.intensity=3.1+pulse*2.43
    this.teacher?.render(g,{t:time,dt,home,portrait,film,dist,wide:Math.tan(Math.PI/8)*aspect})
    for(const b of Object.values(this.bodies))b.n=0
    for(let i=0;i<10;i++){
      const f=home?dance(time-.187*i,i):g.read(i),p=this.people[i]
      const active=!show&&i===g.slot
      const j=home?i:active||show&&i===g.slot?0:i+1-(i>g.slot?1:0),s=j%2?1:-1,b=Math.ceil(j/2)
      const center=home&&!portrait?1.31:0
      let x=s*b*(portrait?.578:1.031),z=1.24-b*1.44,sz=(1.26-.042*b)*(portrait?1.13:1)
      if(j===9&&!home){x=0;z=-6.45}
      if(formation===1){
        if(portrait){
          // 1 / 2 / 3 / 4, from the soloist to the last row.
          const row=j<1?0:j<3?1:j<6?2:3
          x=(j-row*(row+1)*.5-row*.5)*1.63
          z=2.1-row*2.68;sz=1.14
        }else{
          x=(i%5-2)*(i<5?1.49:1.82)
          z=i<5?1.43:-1.76;sz=1.16
        }
      }else if(formation===2){
        const a=(i/10)*Math.PI*2+(reduced?0:time*.48)
        x=(portrait?1.87:3.14)*Math.sin(a)
        z=(portrait?3.93:2.65)*Math.cos(a)-(portrait?1.47:.92)
        sz=portrait?1.13:1.02
      }
      if(!f){p.base.visible=p.l.visible=p.r.visible=false;continue}
      p.base.visible=p.l.visible=p.r.visible=true
      const k=p.s===0?1:1-Math.exp(-7*dt)
      p.x=mix(p.x,center+x,k);p.z=mix(p.z,z,k);p.s=mix(p.s,sz,k)
      p.base.position.set(p.x,0,p.z)
      this.ink=new T.Color(active||j===0?0xfff6e8:paint[i])
      if(!active&&!show)this.ink.multiplyScalar(.58)
      this.relative.compose(v3(p.x,0,p.z),new T.Quaternion().setFromAxisAngle(up,-x*.068+f[0]*.34),v3(p.s,p.s,p.s))
      this.body(f,p,active,pulse)
    }
    for(const {a,b,n} of Object.values(this.bodies)){
      a.count=b.count=n
      for(const mesh of [a,b]){
        mesh.instanceMatrix.needsUpdate=true
        if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
      }
    }
  }
}
