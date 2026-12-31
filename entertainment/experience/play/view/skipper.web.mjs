// Him, riding his stone away from us. The person comes from me.mjs; the wet stone,
// the balance and the way he takes each bounce are made here.
import {T,group,noiseGLSL} from './common.web.mjs'
import {clamp,ease,mix} from '../logic/base.web.mjs'
import {airGLSL} from './hangang.web.mjs'
import {People,cloth} from './me.web.mjs'

// A wet black river pebble, flat enough to fly and wide enough to stand on. Its
// grain is a photograph; the sky and the low sun lie on the water that covers it.
function pebble(shared,map,ghost){
  const geo=new T.IcosahedronGeometry(1,15),p=geo.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),lump=1+.055*Math.sin(x*2.1+z*1.3+.6)+.040*Math.sin(z*3.1-x*1.9+.8)+.010*Math.sin(x*6+y*4+z*5)
    p.setXYZ(i,x*lump*.90,Math.sign(y)*Math.pow(Math.abs(y),.86)*(y>0?.165:.20)*(1+.08*Math.sin(x*2.1+1)+.05*Math.sin(z*2.7)),z*lump*.71)
  }
  geo.computeVertexNormals()
  const m=new T.ShaderMaterial({uniforms:{...shared,uGrain:{value:map}},transparent:ghost,depthWrite:!ghost,premultipliedAlpha:true,
    vertexShader:'varying vec3 vW,vN,vQ;void main(){vQ=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:ghost?'varying vec3 vW,vN,vQ;void main(){if(vW.y<0.)discard;float e=pow(1.-abs(dot(normalize(vN),normalize(cameraPosition-vW))),1.5),a=.16+.42*e;gl_FragColor=vec4(vec3(.90,.96,1.)*a,a);}'
    :'varying vec3 vW,vN,vQ;uniform sampler2D uGrain;uniform float uTime,uLinear;'+noiseGLSL+airGLSL+`
    float tone(vec2 q){return dot(texture2D(uGrain,q).rgb,vec3(.5,.3,.2));}
    void main(){
      if(vW.y<0.)discard;
      vec3 V=normalize(cameraPosition-vW),n=normalize(vN);
      vec2 q=vQ.xz*vec2(.46,-.46)+.5+vQ.y*vec2(.0,.42);
      vec3 stone=texture2D(uGrain,q,-.6).rgb;
      float l=tone(q),dx=tone(q+vec2(.0035,0.))-l,dy=tone(q+vec2(0.,.0035))-l;
      // Water lies on it in a skin of uneven depth: smooth where deep, grain where thin.
      float skin=fb(vQ.xz*2.3+3.),thin=smoothstep(.62,.36,skin);
      vec3 bump=vec3(dx,0.,-dy)*(.35+1.1*thin)+vec3(fb(vQ.xz*3.4+9.)-fb(vQ.xz*3.4+vec2(9.16,9.)),0.,fb(vQ.xz*3.4+9.)-fb(vQ.xz*3.4+vec2(9.,9.16)))*.55;
      n=normalize(n-bump);
      // His weight: the two soft shadows under his boots.
      vec2 f=vec2(abs(vQ.x)-.21,vQ.z+.03)*vec2(1.,.62);float under=exp(-dot(f,f)*52.)*step(0.,vQ.y);
      vec3 R=reflect(-V,n);
      vec3 env=textureLod(uSky,skyAt(vec3(R.x,max(R.y,.015),-abs(R.z)-.05)),4.5).rgb;
      env=mix(vec3(.09,.17,.25),env,smoothstep(-.10,.14,R.y));
      float fre=.05+.80*pow(1.-max(dot(n,V),0.),3.6);
      vec3 c=stone*stone*(1.35+1.10*max(n.y,0.)+.9*max(dot(n,uSun),0.))*mix(1.,1.5,thin)+stone*.10;
      c=mix(c,env*.92,fre*(1.-.35*thin));
      float s=max(dot(R,uSun),0.);
      c+=vec3(1.,.80,.50)*(pow(s,420.)*1.8+pow(s,60.)*.34+pow(s,10.)*.10)*(1.-.45*thin);
      // The rim that dips in the river is darker and has the river in it.
      c=mix(c,c*vec3(.55,.66,.74),smoothstep(.02,-.10,vQ.y)*.7);
      c*=(1.-.70*under)*uGrade;
      gl_FragColor=vec4(uLinear>.5?pow(max(c,0.),vec3(2.2)):c,1.);
    }`})
  return new T.Mesh(geo,m)
}
const visor=`uniform sampler2D uSky;uniform vec4 uPlate;
vec3 glass(vec3 d){
  vec2 q=uPlate.xy+vec2(d.x,-abs(d.y))/max(abs(d.z),.05)/uPlate.zw;
  vec3 c=textureLod(uSky,vec2(1.-abs(1.-mod(q.x,2.)),clamp(q.y,.002,.99)),3.).rgb;
  return mix(vec3(.012,.035,.055),c*c*(d.z>0.?.55:1.),smoothstep(-.06,.06,d.y));
}`

export class Rider {
  constructor(parent,shared,art,grain,{ghost=false}={}){
    this.node=group(parent);this.tilt=group(this.node);this.ghost=ghost
    this.stone=pebble(shared,grain,ghost);this.stone.position.y=-.148;this.tilt.add(this.stone)
    this.me=new People(art,1);const u=this.me.u
    u.uShade.value.set(.34,.40,.52);u.uRim.value.set(1,.80,.52);u.uSheen.value=ghost?0:.85
    const own={...u,uSky:shared.uSky,uPlate:shared.uPlate}
    if(ghost){
      // Drawn once unseen, so that he does not show through himself.
      const first=cloth(own,{glass:visor}),then=cloth(own,{glass:visor})
      first.colorWrite=false;then.transparent=true;then.opacity=.34;then.depthWrite=false
      this.me.mesh(this.tilt,first,false).renderOrder=37;this.me.mesh(this.tilt,then,false).renderOrder=39;this.stone.renderOrder=38
    }else this.me.mesh(this.tilt,cloth(own,{glass:visor}),false)
    this.kick=0;this.was=0
  }
  // x, y, z: the top of the stone. lean -1..1, crouch 0..1, spin 0..1 of a somersault,
  // rise -1..1: how fast he goes up or down, win and fall 0..1.
  render({x,y,z=0,lean=0,crouch=0,rise=0,spin=0,fall=0,win=0,size=1,calm=0,look=0,t}){
    const a=-Math.PI*2*spin,tuck=Math.sin(Math.PI*clamp(spin)),e=1-calm
    this.node.position.set(x,y,z);this.node.scale.setScalar(size)
    // Over the top he turns about his own middle, not about his feet.
    this.tilt.position.set(0,.92-.92*Math.cos(a),-.92*Math.sin(a));this.tilt.rotation.set(a+(rise*.10-.02)*e,0,-.22*lean)
    const w=Math.sin(t*2.3),v=Math.sin(t*1.7+1),pump=Math.sin(t*7.5)*win
    // Arms: 0 hangs, .5 points out, 1 points up. He faces away, so the first one is on our right.
    let up=[.30,.34],fore=[.35,.41],low=clamp(crouch)
    const open=.10*clamp(rise)+.05*low*e
    up=up.map((q,i)=>q+(i?1:-1)*.19*lean+open+.018*(i?w:v)-.10*calm)
    fore=fore.map((q,i)=>q+(i?1:-1)*.24*lean+open*1.3+.030*(i?v:w)-.12*calm)
    const to=(b,c,k)=>{up=up.map((q,i)=>mix(q,b[i],k));fore=fore.map((q,i)=>mix(q,c[i],k))}
    to([.20,.20],[.62,.62],tuck);to([.10+.01*v,.10+.01*w],[-.10,-.10],fall);to([.88,.93],[.95+.05*pump,.99+.05*pump],win)
    low=mix(mix(mix(low,.88,tuck),.90+.03*Math.sin(t*2.2),fall),.12+.06*pump,win)
    const wide=mix(.135,.10,calm),bend=low*.40
    this.me.begin()
    this.me.add([-lean*.55,low,...up,...fore,wide+bend,wide+bend,wide*.8+bend*.68,wide*.8+bend*.68,-lean*.12+.55*fall,0,.10+.25*fall,0],
      {face:Math.PI-.10*lean,look:-look-.30*lean,nodding:.05+.42*fall+.35*tuck-.22*win,breath:Math.sin(t*2)*(1+fall)})
    this.me.end()
  }
  dispose(){this.me.dispose()}
}
