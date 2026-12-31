// Noya as big as a mountain. Blender bakes the approved head with a body to
// match (art/noya.py) and here the pieces are held together: a head in five
// turns with lids of its own, a body that runs out like a hillside, a tail and
// two paws. Everything in here is measured in the model's units, and the group
// is scaled to the stage.
import {T} from './common.web.mjs'
import {layer,quad} from './layers.web.mjs'
import {noya,eyes,arms,ears} from './noya-cells.web.mjs'
import {clamp,approach,mix,ease} from '../logic/base.web.mjs'

export const CHIN=.70
// Where the ground lay under the baked paws: on the quay, and in the water in front of it.
const NECK=[0,.735],REACH=[1.25,3.8,6.4].map(x=>x/13),FLOOR=.3881,SEA=.1614,LIFT=['0','0p33','0p67','1'],OVER=['w0','w0p5','1']
const name=(place,step)=>'arm_'+['1p25','3p8','6p4'][place]+'_'+step

// Two baked pictures are read at once and blended. Each is first moved, turned
// and sized about a point of its own, so that what they share lies together.
const felt=`
uniform sampler2D uMap;uniform vec4 uCellA,uBoxA,uTurnA,uCellB,uBoxB,uTurnB,uFaceA,uFaceB,uFoot,uBack;uniform vec2 uPivot;
uniform vec2 uReach,uRoot;uniform float uMix,uAlpha,uBreath,uWind,uBend,uEyes,uRim,uHide,uEdge,uClip,uCurve,uPatch;uniform vec3 uLight,uMist,uMoonlight,uWarm,uTone;uniform vec4 uAir;
vec4 cell(vec4 c,vec4 b,vec4 turn,vec4 face,vec2 p,float soft){
  vec2 d=p-uPivot;float s=sin(turn.x),k=cos(turn.x);
  p=turn.zw+vec2(k*d.x+s*d.y,k*d.y-s*d.x)/turn.y;
  // A face slides across a turning head while the outline all but stands still.
  p+=face.zw*smoothstep(1.,.35,length((p-face.xy)/vec2(.30,.25)));
  vec2 q=(p-b.xy)/b.zw,e=step(vec2(0.),q)*step(q,vec2(1.));
  q=clamp(q,0.,1.);
  vec4 t=texture2D(uMap,vec2(c.x+q.x*c.z,c.y+(1.-q.y)*c.w),soft);
  t.a*=e.x*e.y;
  // A pair of lids is a patch on the head: its border fades out.
  t.a*=mix(1.,smoothstep(0.,.11,min(q.x,1.-q.x))*smoothstep(0.,.06,q.y)*smoothstep(1.,.80,q.y),uPatch);return t;
}
void main(){
  vec2 p=vP;
  p.y-=uBreath*clamp((p.y-.30)/.55,0.,1.);
  p.x-=uBend*pow(max(0.,(p.y-uBoxA.y)/uBoxA.w),2.2);
  vec2 g=vec2(noise(p*16.+vec2(uTime*.6,3.))-.5,noise(p*19.+vec2(9.,uTime*.45))-.5);
  p+=g*uWind;
  vec4 a=cell(uCellA,uBoxA,uTurnA,uFaceA,p,0.),b=cell(uCellB,uBoxB,uTurnB,uFaceB,p,0.);
  // The outlines change places faster than what is inside them, or both would show.
  float al=mix(a.a,b.a,smoothstep(.40,.60,uMix)),both=mix(a.a,b.a,uMix);
  if(al<.003)discard;
  vec3 c=mix(a.rgb*a.a,b.rgb*b.a,uMix)/max(both,.002);
  float dark=max(c.r,c.b);
  float amber=smoothstep(.13,.36,c.r-c.b)*smoothstep(.32,.60,c.r)*step(.01,uEyes);
  float soft=mix(cell(uCellA,uBoxA,uTurnA,uFaceA,p,4.6).a,cell(uCellB,uBoxB,uTurnB,uFaceB,p,3.4).a,uMix);
  c=mix(c,c*c*c*1.15,uCurve*smoothstep(.10,.40,dark));
  vec3 skin=c*uLight*uTone;
  // The moon stands behind him: his outline takes its light.
  skin+=uMoonlight*smoothstep(.95,.35,soft/max(al,.25))*uRim*(.45+.55*smoothstep(.5,1.2,vP.y));
  skin+=uWarm*c*smoothstep(.95,.45,vP.y);
  skin=max(skin,vec3(.026,.036,.060));
  // So large that there is air between us and him.
  skin=mix(skin,uAir.rgb,uAir.a);
  // His eyes shine by themselves.
  vec3 shine=c*vec3(1.16,1.02,.72)+vec3(.13,.055,.0)*uEyes;
  c=mix(skin,shine,amber*clamp(uEyes,0.,1.));
  c=mix(c,uMist,smoothstep(uFoot.y,uFoot.x,vP.y)*uFoot.z);
  al*=mix(1.,smoothstep(uFoot.x,mix(uFoot.x,uFoot.y,.6),vP.y),uFoot.w);
  // The shoulder of a paw was baked inside the body, where no light comes.
  al*=uAlpha*mix(1.,smoothstep(.02,.125,dark),uHide*smoothstep(.30,.20,length(vP-uPivot)));
  // A paw that reaches over the quay has its shoulder behind it.
  vec2 way=normalize(uReach-uPivot),o=vP-uPivot;float beside=way.x*o.y-way.y*o.x;
  al*=1.-smoothstep(uEdge+.012,uEdge-.012,vP.y)*smoothstep(.0,.035,max(-beside-.082,beside-.150));
  // Behind the paw the arm melts into the chest it grows out of.
  al*=1.-uHide*smoothstep(uRoot.x,uRoot.y,dot(uBack.xy-vP,uBack.zw));
  al*=smoothstep(uClip-.010,uClip+.010,vP.y);
  gl_FragColor=vec4((c+dust())*al,al);
}`
class Part {
  constructor(parent,shared,box,order,{rim=1,eyes=0,hide=0,patch=0,wind=.0016,tone=[1,1,1],foot=null,air=null,curve=0}={}){
    const v4=(...v)=>({value:new T.Vector4(...v)})
    this.u={...shared,uCellA:v4(0,0,1,1),uBoxA:v4(0,0,1,1),uTurnA:v4(0,1,0,0),uCellB:v4(0,0,1,1),uBoxB:v4(0,0,1,1),uTurnB:v4(0,1,0,0),uFaceA:v4(0,0,0,0),uFaceB:v4(0,0,0,0),
      uPivot:{value:new T.Vector2()},uReach:{value:new T.Vector2(1,1)},uRoot:{value:new T.Vector2(8,9)},uBack:v4(0,0,1,0),uEdge:{value:-9},uClip:{value:-9},uCurve:{value:curve},uPatch:{value:patch},uMix:{value:0},uAlpha:{value:1},uBend:{value:0},uEyes:{value:eyes},uRim:{value:rim},uHide:{value:hide},uWind:{value:wind},uTone:{value:new T.Vector3(...tone)}}
    if(foot)this.u.uFoot={value:new T.Vector4(...foot)}
    if(air)this.u.uAir={value:new T.Vector4(...air)}
    this.node=quad(parent,layer(this.u,felt),order,box)
  }
  // one: 'A' or 'B'. from: the point of the picture that is laid on the pivot.
  // face: where in the picture something is to be pulled into place, and how far.
  set(one,key,{turn=0,size=1,from=[0,0],face=[0,0,0,0]}={}){
    const [u,v,w,h,x,y,bw,bh]=noya[key],s=this.u
    s['uCell'+one].value.set(u,v,w,h);s['uBox'+one].value.set(x,y,bw,bh);s['uTurn'+one].value.set(turn,size,...from);s['uFace'+one].value.set(...face)
    return this
  }
  both(key,more){return this.set('A',key,more).set('B',key,more)}
}
// Two pictures of the head on the way from one to the other: turned, sized and
// moved so that the tips of the ears lie on the same two spots, and the eyes too.
const pose=key=>{const [[lx,ly],[rx,ry]]=ears[key],[[ax,ay],[bx,by]]=eyes[key];return {x:(lx+rx)/2,y:(ly+ry)/2,wide:Math.hypot(rx-lx,ry-ly),tip:Math.atan2(ry-ly,rx-lx),ex:(ax+bx)/2,ey:(ay+by)/2}}
function between(a,b,k,lean){
  const p=pose(a),q=pose(b),m={};for(const key in p)m[key]=mix(p[key],q[key],k)
  return [p,q].map(e=>{
    const size=m.wide/e.wide,tip=m.tip-e.tip,c=Math.cos(tip),n=Math.sin(tip),back=(x,y)=>[(c*x+n*y)/size,(c*y-n*x)/size]
    const [ox,oy]=back(m.x-NECK[0],m.y-NECK[1]),from=[e.x-ox,e.y-oy],[ix,iy]=back(m.ex-NECK[0],m.ey-NECK[1]),x=from[0]+ix,y=from[1]+iy
    return {turn:lean+tip,size,from,face:[x,y,e.ex-x,e.ey-y]}
  })
}
export class Noya {
  constructor(parent,shared,map,{back=2,front=24}={}){
    this.node=new T.Group();parent.add(this.node)
    const v3=(...v)=>({value:new T.Vector3(...v)})
    const s=this.s={uTime:shared.uTime,uNoise:shared.uNoise,uMap:{value:map},uBreath:{value:0},uLight:v3(1,1,1),uMoonlight:v3(.36,.50,.64),uWarm:v3(0,0,0),uAir:{value:new T.Vector4(0,0,0,0)},
      uMist:v3(.10,.19,.27),uFoot:{value:new T.Vector4(.30,.62,.9,0)}}
    this.back=back;this.front=front
    this.tail=new Part(this.node,s,[-.7,0,1.4,1.3],back,{rim:.22,tone:[.90,.94,1.04],air:[.075,.150,.215,.18],curve:.5})
    this.body=new Part(this.node,s,[-.66,.06,1.32,.9],back+1)
    this.paws=[-1,1].map(side=>{const p=new Part(this.node,s,[-.30,.02,1.10,1.16],front,{rim:.8,hide:1,foot:[-9,-8,0,0]});p.node.scale.x=side;return p})
    this.head=new Part(this.node,s,[-.46,.48,.92,.98],back+3,{eyes:1})
    this.lids=new Part(this.node,s,[-.40,.62,.80,.52],back+4,{rim:0,eyes:1,patch:1})
    this.tail.both('tail');this.body.both('body')
    this.from=this.to=2;this.k=1;this.nod=0;this.tilt=0;this.wink=2.2;this.blink=0;this.sleepy=1;this.wide=0
    this.hold=[0,1].map(()=>({on:0,x:.3,y:FLOOR,up:1,was:1,lift:1,high:0,over:false,front,at:[0,0]}));this.eyes=[[0,0],[0,0]]
  }
  // size, x and chin put him on the stage. look: where on the stage his eyes rest.
  // paws: for the left and the right {x, y, up, over, high}: where it comes down, how far it is raised,
  // and whether it reaches over the quay.
  render({x=0,chin,size,look,paws,t,dt,asleep=0,wide=0,shut=0,glow=1,still=false,swish=1,snap=false}){
    const n=this.node,s=this.s,near=(a,b,k)=>snap?b:approach(a,b,k,dt)
    n.position.set(x,chin-CHIN*size,0);n.scale.setScalar(size)
    this.sleepy=asleep
    s.uBreath.value=still?0:(asleep>.5?.0135*Math.sin(t*1.05):.0055*Math.sin(t*1.7))
    // The head turns in five steps, and falls asleep in one more picture.
    const want=clamp(Math.round((look-x)/size*6.2)+2,0,4)
    if(snap){this.from=this.to=want;this.k=1}
    if(this.k>=1&&want!==this.to){this.from=this.to;this.to+=Math.sign(want-this.to);this.k=0}
    this.k=Math.min(1,this.k+dt/(Math.abs(want-this.to)>1?.045:.085))
    const a=asleep>0?'sleep':'head_'+this.from,b='head_'+this.to,k=ease(asleep>0?1-asleep:this.k)
    this.tilt=near(this.tilt,clamp((look-x)/size*.10,-.06,.06),6)
    const sway=still?0:.010*Math.sin(t*.83),lean=-this.tilt*.55+(asleep>.5?.012*Math.sin(t*.5):sway),px=NECK[0]+this.tilt*.16,py=NECK[1]+s.uBreath.value*.9-.012*Math.abs(this.tilt/.06)
    this.head.u.uPivot.value.set(px,py);this.lids.u.uPivot.value.set(px,py)
    const [first,then]=between(a,b,k,lean)
    this.head.set('A',a,first).set('B',b,then).u.uMix.value=k
    // Blinks are quick and not on a beat.
    this.wink-=dt
    if(this.wink<0&&!asleep){this.wink=1.9+3.6*((Math.sin(t*12.9898)*43758.5453%1+1)%1);this.blink=.20}
    this.blink=Math.max(0,this.blink-dt)
    this.wide=near(this.wide,wide,16)
    const closed=Math.max(shut,wide>.5?0:clamp(Math.sin(this.blink/.20*Math.PI)*1.5),asleep>0&&asleep<1?ease(asleep*1.6):0)
    // The lids lie on whichever picture shows, exactly as they did when it was baked.
    const l=this.lids,over=k>.5||asleep>0,lid=over?this.to:this.from,at=over?then:first
    l.node.visible=asleep<1&&(closed>.02||this.wide>.02)
    if(asleep>0||closed>.02){l.set('A','low_'+lid,at).set('B','sleep_'+lid,at);l.u.uMix.value=asleep>0?1:clamp((closed-.58)*7);l.u.uAlpha.value=asleep>0?clamp(closed*7)*ease(k/.22):clamp((closed-.10)*7)}
    else{l.both('alert_'+lid,at);l.u.uMix.value=0;l.u.uAlpha.value=this.wide}
    this.head.u.uEyes.value=this.lids.u.uEyes.value=glow
    // Where the eyes are on the stage now, for the light that comes out of them.
    const e=[0,1].map(i=>[mix(eyes[a][i][0],eyes[b][i][0],k),mix(eyes[a][i][1],eyes[b][i][1],k)]),c=Math.cos(lean),q=Math.sin(lean)
    this.eyes=e.map(([ex,ey])=>{const dx=ex-NECK[0],dy=ey-NECK[1];return [x+(px+c*dx-q*dy)*size,n.position.y+(py+q*dx+c*dy)*size]})
    // The tail
    const tail=this.tail;tail.u.uBend.value=still?0:swish*(.10*Math.sin(t*.9)+.04*Math.sin(t*2.1+1))
    // The paws. A held paw waits behind the quay and follows the eye, a falling one
    // comes down on the spot. One that is not needed goes up again and sinks.
    for(const [i,part] of this.paws.entries()){
      const paw=paws?.[i],side=i?1:-1,m=this.hold[i]
      m.on=snap||paw?.quick?(paw?1:0):clamp(m.on+(paw?dt/.24:-dt/.40))
      part.node.visible=m.on>0
      if(!part.node.visible)continue
      if(paw){
        const far=clamp((paw.x-x)*side/size,-.09,.62)
        m.x=paw.quick||m.on<.3?far:near(m.x,far,15);m.lift=clamp(paw.up);m.over=!!paw.over;m.y=(paw.y-n.position.y)/size;m.high=paw.high??0;m.front=paw.front??this.front
      }
      m.up=mix(1,m.lift,ease((m.on-.55)/.45))
      const sink=.62*(1-ease(m.on/.55))
      const steps=m.over?OVER:LIFT,place=m.x<(REACH[0]+REACH[1])/2?0:m.x<(REACH[1]+REACH[2])/2?1:2
      const quick=dt>0&&Math.abs(m.up-m.was)/dt>4.5;m.was=m.up
      // What moves fast is shown one clear picture at a time, like a film.
      const f=m.up*(steps.length-1),lo=Math.min(steps.length-2,Math.floor(f)),blend=quick?Math.round(f-lo):ease(f-lo),keys=[name(place,steps[lo]),name(place,steps[lo+1])]
      const shift=m.x-REACH[place],drop=mix(m.y-(m.over?SEA:FLOOR),m.high,m.up)-sink
      const root=[arms[keys[0]][0][0]+clamp(shift*.25,-.03,.05),arms[keys[0]][0][1]-sink]
      const foot=[0,1].map(k=>mix(arms[keys[0]][1][k],arms[keys[1]][1][k],blend)+(k?drop:shift))
      part.u.uPivot.value.set(root[0],root[1])
      for(const [j,key] of keys.entries()){
        const [r,p]=arms[key],fx=p[0]-r[0],fy=p[1]-r[1],tx=foot[0]-root[0],ty=foot[1]-root[1],len=Math.hypot(fx,fy)
        // Seen from the front a paw may point straight at us: then it is moved, not turned.
        const far=clamp((len-.09)/.15),bend=(Math.atan2(ty,tx)-Math.atan2(fy,fx)+Math.PI*3)%(Math.PI*2)-Math.PI
        const turn=clamp(bend,-.6,.6)*far,grow=mix(1,clamp(Math.hypot(tx,ty)/Math.max(.02,len),.80,1.26),far),c=Math.cos(turn),q=Math.sin(turn)
        const dx=(c*fx-q*fy)*grow-tx,dy=(q*fx+c*fy)*grow-ty
        // What is left of the way is made up by sliding the whole arm.
        const back=[(c*dx+q*dy)/grow,(c*dy-q*dx)/grow]
        part.set(j?'B':'A',key,{turn,size:grow,from:[r[0]+back[0],r[1]+back[1]]})
      }
      part.u.uMix.value=blend;part.u.uReach.value.set(...foot)
      // It melts into the chest: right behind the paw when that is held in front of him,
      // only at the shoulder when he reaches out past his own side.
      const wx=foot[0]-root[0],wy=foot[1]-root[1],long=Math.hypot(wx,wy)||1,out=ease((foot[0]-.24)/.16)
      if(m.over){part.u.uRoot.value.set(-.02,.12);part.u.uBack.value.set(root[0],root[1],1,0)}
      else{part.u.uRoot.value.set(mix(Math.max(.125,long*.42),long-.045,out),mix(Math.max(.25,long+.03),long+.10,out));part.u.uBack.value.set(...foot,wx/long,wy/long)}
      part.u.uEdge.value=m.over?(-.03-n.position.y)/size:-9;part.u.uClip.value=m.over?-9:(-.24-n.position.y)/size
      part.node.renderOrder=m.up>.90?this.back+6:m.front
      m.at=[x+side*foot[0]*size,n.position.y+foot[1]*size]
    }
  }
}
