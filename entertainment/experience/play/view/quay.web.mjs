// The harbour by moonlight: a photographed sky, a stone quay with six buildings,
// and water that shows all of it again. The water is a real mirror. Whatever
// stands above the waterline is drawn a second time into a small picture, and
// the waves bend it.
import {T} from './common.web.mjs'
import {layer,quad} from './layers.web.mjs'
import {clamp} from '../logic/base.web.mjs'

export const LINE=-1.45          // where the quay meets the water

export const night=`
uniform vec2 uMoon;uniform float uVeil;uniform vec3 uGrade;
void main(){
  vec2 p=seen();
  float top=uPlate.y*uAnchor.y,over=clamp((p.y-top*.62)/(top*.36),0.,1.);
  // Thin clouds keep drifting past a moon that stands still.
  float r=length(p-uMoon);
  vec2 g=vec2(noise(p*.33+vec2(uTime*.045,0.))-.5,noise(p*.41+vec2(5.,uTime*.03))-.5)*smoothstep(1.2,4.2,r)*smoothstep(1.5,4.,p.y);
  vec3 c=far(p+g*.7);
  c=mix(c,vec3(.020,.062,.106),over*over*(3.-2.*over)*.94);
  c*=uGrade;
  c+=vec3(.30,.42,.50)*.10*exp(-r*.30)*(1.-uVeil);
  gl_FragColor=vec4(c+dust(),1.);
}`

// A wet stone quay without an end. Each building stands in its own shadow and
// throws its light on the ground.
const stone=`
uniform sampler2D uMap;uniform float uSites[6],uLamps[6];uniform vec3 uLight;uniform vec4 uPool;uniform float uWet;
void main(){
  float y=(vP.y-(${(LINE-.12).toFixed(2)}))/2.02;
  vec3 c=texture2D(uMap,vec2(vP.x/9.3+.31,1.-clamp(y,.004,.996))).rgb;
  float top=smoothstep(-.12,.02,vP.y),warm=0.,shade=0.;
  c*=uLight;
  for(int i=0;i<6;i++){
    float d=vP.x-uSites[i];
    warm+=uLamps[i]*exp(-d*d*1.1);
    shade=max(shade,smoothstep(1.35,.75,abs(d))*smoothstep(-.02,.10,vP.y));
  }
  c=mix(c,c*vec3(1.85,1.30,.70)+vec3(.115,.064,.016)*top,clamp(warm,0.,1.)*(.30+.70*top));
  c*=1.-.66*shade;
  // The light of his eyes on the ground
  float s=(vP.x-uPool.x)/uPool.y,k=uPool.z*exp(-s*s*1.9);
  c+=vec3(1.,.62,.20)*k*(.08+c*2.4)*(.45+.55*top);
  // Water that washed over it runs down the wall.
  float run=noise(vec2(vP.x*7.,vP.y*1.1+uTime*2.6))*.6+noise(vec2(vP.x*19.,vP.y*2.+uTime*4.2))*.5;
  c=mix(c,vec3(.46,.58,.66),uWet*smoothstep(.56,.98,run+.18*noise(vec2(vP.x*41.,vP.y*3.+uTime*6.)))*(1.-top*.55)*.8);
  c*=.40+.60*smoothstep(${(LINE-.1).toFixed(2)},${(LINE+.8).toFixed(2)},vP.y);
  gl_FragColor=vec4(c+dust(),1.);
}`
export function quay(parent,shared,map,order,sites){
  const u={...shared,uMap:{value:map},uSites:{value:sites},uLamps:{value:sites.map(()=>1)},uLight:{value:new T.Vector3(.80,.89,1.02)},uPool:{value:new T.Vector4(0,1,0,0)},uWet:{value:0}}
  const node=quad(parent,layer(u,stone),order,[-40,LINE-.12,80,2.02]);node.u=u;return node
}

// One building, whole and in ruins. Lit windows stay lit in the dark.
const house=`
uniform sampler2D uMap;uniform vec4 uCell;uniform vec3 uLight;uniform float uAim,uFlick,uDust;
void main(){
  vec2 q=vP,e=step(vec2(0.),q)*step(q,vec2(1.));
  vec4 t=texture2D(uMap,vec2(uCell.x+clamp(q.x,0.,1.)*uCell.z,uCell.y+(1.-clamp(q.y,0.,1.))*uCell.w));
  float a=t.a*e.x*e.y,lamp=smoothstep(.86,.98,t.r)*smoothstep(.12,.34,t.r-t.b)*smoothstep(.55,.72,t.g);
  vec3 c=t.rgb*uLight*(.62+.38*smoothstep(.0,.5,q.y));
  // His eyes rest on it: it turns amber.
  c=mix(c,t.rgb*vec3(1.52,1.02,.44)+vec3(.15,.078,.010),uAim*(.55+.45*q.y));
  c=mix(c,t.rgb*vec3(1.12,.98,.74)+vec3(.10,.05,.0),lamp*uFlick);
  c=mix(c,vec3(.36,.41,.47),uDust*(1.-.5*q.y));
  gl_FragColor=vec4((c+dust())*a,a);
}`
export class House {
  constructor(parent,shared,map,cells,key,order,x,wide){
    this.whole=cells[key];this.ruin=cells[key+'_'];this.x=x;this.wide=wide
    this.high=wide/this.whole[4]
    this.u={...shared,uMap:{value:map},uCell:{value:new T.Vector4()},uLight:{value:new T.Vector3(.60,.71,.90)},uAim:{value:0},uFlick:{value:1},uDust:{value:0}}
    this.node=quad(parent,layer(this.u,house),order,[0,0,1,1])
    this.wreck=wide*Math.min(1.5,this.ruin[2]/this.whole[2])
  }
  // k: 0 whole, up to .5 it is being pressed flat, from there on a ruin that settles.
  render(k,aim,flick){
    const down=k>=.5,[u,v,w,h,aspect]=down?this.ruin:this.whole,n=this.node
    this.u.uCell.value.set(u,v,w,h)
    const wide=down?this.wreck:this.wide*(1+.18*k),press=down?1+.16*Math.sin(clamp((k-.5)*2)*Math.PI):1-1.24*k
    n.scale.set(wide,(down?this.wreck:this.wide)/aspect*press,1)
    n.position.set(this.x-wide/2,-.04,0)
    this.u.uAim.value=aim;this.u.uFlick.value=flick;this.u.uDust.value=down?.55*(1-clamp((k-.5)*2)):k*.5
  }
}

// Two soft beams come out of his eyes and end where the next blow falls.
const beam=`
uniform vec4 uFrom,uTo;uniform vec2 uWide;uniform float uPower;
float ray(vec2 a,vec2 b){
  vec2 d=b-a;float l=length(d),t=dot(vP-a,d)/(l*l),s=abs(d.x*(vP.y-a.y)-d.y*(vP.x-a.x))/l;
  float r=mix(uWide.x,uWide.y,clamp(t,0.,1.));
  return smoothstep(r,r*.12,s)*smoothstep(.02,.20,t)*smoothstep(1.04,.72,t)*mix(1.,.5,t);
}
void main(){
  float a=ray(uFrom.xy,uTo.xy)+ray(uFrom.zw,uTo.zw);
  a*=uPower*(.55+.75*noise(vP*vec2(.7,.9)+vec2(uTime*.35,uTime*-.22)));
  a=clamp(a,0.,.8);
  if(a<.002)discard;
  gl_FragColor=vec4(vec3(1.,.69,.28)*a,a*.5);
}`
export function beams(parent,shared,order){
  const v=()=>({value:new T.Vector4()}),u={...shared,uFrom:v(),uTo:v(),uWide:{value:new T.Vector2(.16,1)},uPower:{value:0}}
  const node=quad(parent,layer(u,beam),order,[-14,-16,28,44]);node.u=u;return node
}

// A wall of water, made of one photographed wave laid side by side twice over.
// uShape: how many waves to a unit, where its middle is, how wide, how local.
const surge=`
uniform sampler2D uMap;uniform vec4 uCell,uShape;uniform float uAlpha,uSpill;uniform vec3 uLight;
// Every second wave is turned round, and the detail is chosen by hand: across the
// fold the picture would jump to its smallest copy.
vec4 wave(float x,float y,vec2 d){
  float k=abs(fract(x*.5)*2.-1.);
  return textureGrad(uMap,vec2(uCell.x+(.13+.74*k)*uCell.z,uCell.y+(1.-clamp(y,.02,.985))*uCell.w),vec2(d.x*.74*uCell.z,0.),vec2(0.,d.y*uCell.w));
}
void main(){
  float x=vP.x*uShape.x,crest=.94+.11*sin(x*1.7+uTime*2.1)+.07*sin(x*3.9-uTime*3.1)+.24*(noise(vec2(x*2.1,uTime*1.4))-.5);
  // Not the third power of a distance: that alone kept the compiler busy for half a second.
  float d=(vP.x-uShape.y)/uShape.z;d*=d;float edge=exp(-d*(.35+.65*d));
  crest*=mix(1.,edge,uShape.w);
  float y=vP.y/max(.04,crest);
  vec2 d2=vec2(length(vec2(dFdx(x),dFdy(x))),length(vec2(dFdx(vP.y),dFdy(vP.y)))/max(.3,crest));
  vec4 a=wave(x*.86+uTime*.10,y,d2),b=wave(x*.61+.4-uTime*.07,min(1.,y*1.12),d2);
  float foam=clamp(max(a.a*(.55+.45*a.r),b.a*.86),0.,1.),body=smoothstep(.98,.60,y+.22*(noise(vec2(x*5.,y*4.-uTime*2.))-.5));
  vec3 deep=mix(vec3(.016,.055,.084),vec3(.080,.205,.268),smoothstep(0.,.9,y));
  vec3 c=mix(deep,vec3(.68,.80,.88),foam*(.30+.70*smoothstep(.15,.85,y)))*uLight;
  float k=max(body*.96,foam*smoothstep(1.,.93,y))*uAlpha*mix(1.,smoothstep(0.,.18,vP.y),uSpill)*mix(1.,smoothstep(.02,.20,edge),uShape.w)*step(y,1.);
  gl_FragColor=vec4((c+dust())*k,k);
}`
export function wall(parent,shared,map,cell,order){
  const u={...shared,uMap:{value:map},uCell:{value:new T.Vector4(...cell)},uShape:{value:new T.Vector4(.28,0,9,0)},uAlpha:{value:1},uSpill:{value:0},uLight:{value:new T.Vector3(1,1,1)}}
  const node=quad(parent,layer(u,surge),order,[-16,0,32,1.35]);node.u=u;return node
}

// Water. d is how far a point lies on our side of the waterline, D how far below
// the horizon. That gives its place on a real sea, seen by an eye HIGH metres above
// it through a lens as long as LENS. The slopes of the waves come from a computed
// sea (art/scenery.py waves) and decide everything: what a spot mirrors, how much
// of it, and whether it catches the moon.
const HIGH=7.5,LENS=28
const sea=`
uniform sampler2D uMirror,uWaves;uniform vec4 uFrame,uPool[2],uHit[3],uBoat,uMoon;uniform float uRow,uFlat,uRough,uFar,uTall;
vec3 swell(vec2 p){return (texture2D(uWaves,p).rgb-.5)/vec3(.13,.13,.16);}
void main(){
  float d=${LINE.toFixed(2)}-vP.y,D=max(.5,uMoon.w-vP.y),t=uTime;
  vec2 g=vec2(vP.x*${HIGH.toFixed(1)}/D,${(HIGH*LENS).toFixed(1)}/D);
  vec3 a=swell(vec2(g.x*.94+g.y*.34,g.y*.94-g.x*.34)/27.+vec2(t*.006,-t*.034));
  vec3 b=swell(vec2(g.x*.86-g.y*.51,g.y*.86+g.x*.51)/9.3+vec2(-t*.021,-t*.060)+.37);
  vec3 e=swell(g/71.+vec2(.2,-t*.014));
  // Close to the wall the water lies in its lee.
  float lee=uRough*mix(.42,1.,smoothstep(0.,2.4,d)),far=smoothstep(34.,78.,g.y);
  vec2 s=(a.xy*.040+b.xy*.042+e.xy*.016)*lee;
  // Right in front of us there are ripples on the waves.
  s+=swell(vec2(g.x*.98+g.y*.17,g.y*.98-g.x*.17)/3.4+vec2(t*.05,-t*.11)).xy*.034*smoothstep(6.,11.,D)*uRough;
  float n=(a.z*.55+b.z*.30+e.z*.35)*.25;
  // The mirror. A slope toward us shows what stands higher up.
  float reach=${(LENS*1.25).toFixed(1)}*clamp(1.-(uMoon.w-(${LINE.toFixed(2)}))/D,0.,1.);
  vec2 at=vec2((vP.x+s.x*(D+d*uFlat)*1.1-uFrame.x)/uFrame.z+.5,(d*uFlat+s.y*reach)/uFrame.w);
  // Five looks, each one as blurred as the step to the next is long.
  float smear=(.05+.016*reach)*uRough/uFrame.w,soft=clamp(log2(smear*uTall)-.4,0.,4.);
  vec3 r=vec3(0.);
  for(int i=0;i<5;i++)r+=textureLod(uMirror,clamp(at+vec2(0.,(float(i)-2.)*smear),vec2(.002),vec2(.998)),soft).rgb;
  r=mix(r/5.,vec3(.022,.062,.092),smoothstep(.70,.97,at.y));
  // Looking along the water it mirrors, looking down into it is dark.
  float up=clamp(D/${LENS.toFixed(1)}+s.y*1.5,0.,1.),k=clamp(.15+1.25*pow(1.-up,5.),0.,.95);
  vec3 c=mix(vec3(.006,.026,.043)+vec3(.006,.026,.036)*smoothstep(-.6,.9,n),r*vec3(.90,.97,1.03),k);
  // The moon's road is made of the slopes that happen to face it.
  vec2 need=s-vec2((vP.x-uMoon.x)/(uMoon.z+D),(uMoon.z-D)/${(LENS*2).toFixed(1)});
  float wide=mix(.00052,.0030,far),spark=exp(-dot(need,need)/(2.*wide));
  // It ends where only a freak wave would still be steep enough.
  c+=vec3(.62,.77,.88)*spark*uMoon.y*mix(1.,.34,far)*smoothstep(-.02,.35,d)*smoothstep(uMoon.z+7.,uMoon.z+1.5,D);
  // Where he looks the water glows. Its edge is the edge of the blow.
  for(int i=0;i<2;i++){
    vec4 w=uPool[i];
    vec2 q=(vP.xy-vec2(w.x,uRow))/vec2(w.y,w.y*.40+.30);q+=s*vec2(1.2,2.2);
    float l=length(q),z=w.z*smoothstep(1.05,mix(.30,.84,w.w),l),lit=smoothstep(-.10,.13,s.y+.35*s.x);
    c=mix(c,vec3(1.,.56,.13)*(.16+.92*lit*lit)+r*.30,z*(.42+.50*lit));
    c+=vec3(1.,.68,.26)*z*(.05+.16*w.w)*exp(-l*l*2.4);
  }
  // Foam: along the wall, around the hull, and torn patches where something struck.
  float lace=noise(g*vec2(2.1,1.0)+vec2(t*.2,-t*.5)+s*9.)*.6+noise(g*vec2(5.3,2.6)-vec2(t*.3,t*.9))*.5;
  float white=smoothstep(.10+.16*lace,.0,d)*smoothstep(.40,.86,lace)*.6;
  for(int i=0;i<3;i++){
    vec4 h=uHit[i];
    vec2 q=(vP.xy-h.xy)/vec2(h.w*(1.+h.z*.55),h.w*(.40+h.z*.20));
    white=max(white,smoothstep(1.05,.2,length(q+s*3.))*smoothstep(.36+h.z*.14,.78,lace+.34*exp(-h.z*1.7))*exp(-h.z*.85)*step(h.z,3.4));
  }
  vec2 q=(vP.xy-uBoat.xy)/vec2(1.45,.42);
  float hull=length(q+s*2.);
  c*=1.-.55*smoothstep(1.2,.3,hull)*uBoat.w;
  white=max(white,smoothstep(1.35,.7,hull)*smoothstep(.50,.80,lace+.2*min(1.,abs(uBoat.z)*.12))*uBoat.w*.8);
  c=mix(c,vec3(.62,.75,.83),clamp(white,0.,1.)*.86);
  c*=mix(1.,.62,smoothstep(uFar*.6,uFar*1.8,d));
  gl_FragColor=vec4(c+dust(),smoothstep(-.015,.03,d+s.y*.4));
}`
export class Water {
  // sky: the photograph, which has to be told what the mirror sees. uMoon: where
  // it stands, how bright, how high above the horizon, and where the horizon is.
  constructor(parent,shared,order,{sky,hidden,fine,waves}){
    this.sky=sky;this.hidden=hidden
    this.rt=new T.WebGLRenderTarget(fine?760:420,fine?440:420,{depthBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
    this.eye=new T.OrthographicCamera(-1,1,1,-1,.1,110)
    const v4=(...v)=>new T.Vector4(...v)
    const u=this.u={...shared,uMirror:{value:this.rt.texture},uWaves:{value:waves},uFrame:{value:v4(0,0,20,6)},uPool:{value:[v4(0,1,0,0),v4(0,1,0,0)]},uHit:{value:[v4(0,0,9,1),v4(0,0,9,1),v4(0,0,9,1)]},
      uBoat:{value:v4(0,-4,0,0)},uMoon:{value:v4(0,1,7,1.2)},uRow:{value:-3.6},uFlat:{value:1.7},uRough:{value:1},uFar:{value:5},uTall:{value:this.rt.height}}
    this.node=quad(parent,layer(u,sea),order,[-40,-44,80,44+LINE+.05])
    this.node.onBeforeRender=(r,scene)=>this.reflect(r,scene)
    this.view=[0,20,6,0,0]
  }
  // x: the middle of the lens, wide: how much it sees, high: how much of the
  // world above the waterline the water shows.
  frame(x,wide,high,lookX=x,lookY=0){this.view=[x,wide,high,lookX,lookY];this.u.uFrame.value.set(x,LINE,wide,high)}
  reflect(r,scene){
    if(this.busy)return
    this.busy=true
    const [x,wide,high,lookX,lookY]=this.view,{sky,eye}=this,v=sky.u.uView.value,l=sky.u.uLook.value,keep=[v.x,v.y,l.x,l.y],now=r.getRenderTarget()
    eye.left=-wide/2;eye.right=wide/2;eye.bottom=0;eye.top=high;eye.position.set(x,LINE,26);eye.updateProjectionMatrix();eye.updateMatrixWorld()
    v.set(wide,high);l.set(lookX,lookY+LINE+high/2)
    const shown=this.hidden.filter(n=>n.visible)
    for(const n of shown)n.visible=false
    r.setRenderTarget(this.rt);r.render(scene,eye);r.setRenderTarget(now)
    for(const n of shown)n.visible=true
    v.set(keep[0],keep[1]);l.set(keep[2],keep[3])
    this.busy=false
  }
  // Something struck the water here.
  hit(x,y,size){const h=this.u.uHit.value;h.unshift(h.pop());h[0].set(x,y,0,size)}
  step(dt){for(const h of this.u.uHit.value)h.z=Math.min(9,h.z+dt)}
  destroy(){this.rt.dispose()}
}
