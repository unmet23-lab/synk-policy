// Moru as big as a hill. Blender bakes the approved model with giant arms
// (art/moru.py) and here the pieces are held together: a body in four bows, an
// arm at thirteen heights that turns a little between two of them, and eyes
// that follow whoever is climbing.
import {T} from './common.web.mjs'
import {layer,quad} from './layers.web.mjs'
import {moru} from './moru-cells.web.mjs'
import {clamp,approach,mix} from '../logic/base.web.mjs'

export const FEET=-.75
const HANDS=12,SHOULDER=[2.08,2.578],EYES=[0,4.15]
const reach=h=>{
  const dx=5.55-SHOULDER[0],dy=1.12+4.03*h-.894-SHOULDER[1]
  return [Math.atan2(dy,dx),Math.hypot(dx,dy)]
}
const baked=Array.from({length:HANDS+1},(_,k)=>reach(k/HANDS))
const pad=n=>String(n).padStart(2,'0')

// Two baked pictures are read at once and blended, so nothing pops. The fur
// leans in the wind, the edges take the light of the sun behind them, and the
// chest breathes. All of it is measured in stage units.
const fur=`
uniform sampler2D uMap;uniform vec4 uCellA,uBoxA,uCellB,uBoxB;uniform vec2 uTurnA,uTurnB,uPivot,uSun;
uniform float uMix,uAlpha,uBreath,uShake,uWind,uEdge,uSunny,uSide;uniform vec3 uGold,uLight,uMist,uSpot;uniform vec2 uFoot,uSeam;
vec4 cell(vec4 c,vec4 b,vec2 turn,vec2 p,float soft){
  vec2 d=p-uPivot;float s=sin(turn.x),k=cos(turn.x);
  p=uPivot+vec2(k*d.x+s*d.y,k*d.y-s*d.x)/turn.y;
  vec2 q=(p-b.xy)/b.zw,e=step(vec2(0.),q)*step(q,vec2(1.));
  q=clamp(q,0.,1.);
  vec4 t=texture2D(uMap,vec2(c.x+q.x*c.z,c.y+(1.-q.y)*c.w),soft);
  t.a*=e.x*e.y;return t;
}
void main(){
  vec2 p=vP;
  float inside=smoothstep(6.4,2.,abs(p.x));
  p.y-=uBreath*inside*clamp((p.y+.75)/7.,0.,1.);
  p.x+=uShake*sin(p.y*2.4+uTime*34.)*.05;
  // Two slow gusts and one quick shiver, stronger where the hair is long.
  vec2 g=vec2(noise(p*1.1+vec2(uTime*.55*uSide,3.))-.5,noise(p*1.4+vec2(9.,uTime*.4))-.5);
  g+=.4*(vec2(noise(p*3.6+uTime*1.3),noise(p*3.6-uTime*1.1+7.))-.5);
  p+=g*uWind;
  vec4 a=cell(uCellA,uBoxA,uTurnA,p,0.),b=cell(uCellB,uBoxB,uTurnB,p,0.);
  float al=mix(a.a,b.a,uMix);
  if(al<.003)discard;
  vec3 c=mix(a.rgb*a.a,b.rgb*b.a,uMix)/al;
  // Where the soft outline falls away, the sun shows through the tips.
  float soft=mix(cell(uCellA,uBoxA,uTurnA,p,4.4).a,cell(uCellB,uBoxB,uTurnB,p,4.4).a,uMix);
  float rim=smoothstep(.96,.42,soft)*uEdge*smoothstep(uSeam.x,uSeam.y,vP.x);   // no sun in the seam where arm and body meet
  float near=exp(-.075*dot(p-uSun,p-uSun));
  c=mix(c,c*c*(3.-2.*c),.22)*uLight;
  c+=uGold*(rim*(.16+.62*near)+.10*near*(1.-uEdge*.4))*uSunny;
  // Where he is to be climbed next, morning light lands on the fur.
  vec2 w=(vP-uSpot.xy)*vec2(.62,.8);float pool=uSpot.z*exp(-dot(w,w)*1.5);
  c=mix(c,c*vec3(1.16,.93,.52)+vec3(.10,.05,0.),pool);
  c=mix(c,uMist,smoothstep(uFoot.y,uFoot.x,vP.y)*.8);
  if(uEdge<.5){vec2 q=(vP-uBoxA.xy)/uBoxA.zw;al*=smoothstep(0.,.09,q.x)*smoothstep(1.,.91,q.x)*smoothstep(0.,.13,q.y)*smoothstep(1.,.82,q.y);}
  al*=uAlpha;
  gl_FragColor=vec4((c+dust())*al,al);
}`
class Part {
  constructor(parent,shared,box,order,{edge=1,side=1,seam=[-99,-98]}={}){
    const v4=()=>({value:new T.Vector4(0,0,1,1)})
    this.u={...shared,uCellA:v4(),uBoxA:v4(),uCellB:v4(),uBoxB:v4(),uTurnA:{value:new T.Vector2(0,1)},uTurnB:{value:new T.Vector2(0,1)},
      uMix:{value:0},uAlpha:{value:1},uEdge:{value:edge},uSide:{value:side},uSun:{value:new T.Vector2()},uSpot:{value:new T.Vector3(0,0,0)},uSeam:{value:new T.Vector2(...seam)}}
    this.node=quad(parent,layer(this.u,fur),order,box);this.node.scale.x=side
  }
  show(a,b,k,turnA,turnB){
    const put=(cell,box,name)=>{const [u,v,w,h,x,y,bw,bh]=moru[name];cell.value.set(u,v,w,h);box.value.set(x,y,bw,bh)}
    const u=this.u
    put(u.uCellA,u.uBoxA,a);put(u.uCellB,u.uBoxB,b);u.uMix.value=k
    u.uTurnA.value.set(...(turnA??[0,1]));u.uTurnB.value.set(...(turnB??[0,1]))
  }
}
export class Moru {
  constructor(parent,shared,map,order=10){
    this.node=new T.Group();parent.add(this.node)
    const s=this.s={uTime:shared.uTime,uNoise:shared.uNoise,uMap:{value:map},uPivot:{value:new T.Vector2(...SHOULDER)},uBreath:{value:0},uShake:{value:0},
      uWind:{value:.075},uSunny:{value:1},uGold:{value:new T.Vector3(1,.80,.50)},uLight:{value:new T.Vector3(1,1,1)},uMist:{value:new T.Vector3(.84,.885,.90)},uFoot:{value:new T.Vector2(-1.4,.5)}}
    this.body=new Part(this.node,s,[-5,-1.5,10,9.6],order)
    this.eyes=new Part(this.node,s,[-2,-1.9,4,6.9],order+1,{edge:0})
    this.arms=[-1,1].map(side=>new Part(this.node,s,[.4,-1.6,6.9,8.9],order+2,{side,seam:[2.3,3.4]}))
    this.look=[0,0];this.row=1;this.blink=0;this.wink=2.4
  }
  // look: where the friend is, in stage units. wide: he holds his eyes open. shut: he laughs them shut.
  render({left,right,bow=0,look,t,dt,shake=0,wide=false,shut=false,still=false,sun=[0,5],sunny=1}){
    const s=this.s
    s.uBreath.value=still?0:.075*Math.sin(t*1.25);s.uShake.value=still?0:shake;s.uSunny.value=sunny;s.uWind.value=still?0:.075
    for(const p of [this.body,this.eyes])p.u.uSun.value.set(...sun)
    this.arms.forEach((p,i)=>p.u.uSun.value.set((i?1:-1)*sun[0],sun[1]))
    const b=clamp(bow)*3,k=Math.min(2,Math.floor(b))
    this.body.show('base_'+k,'base_'+(k+1),b-k)
    for(const [i,part] of this.arms.entries()){
      const h=clamp(i?right:left),at=h*HANDS,near=Math.round(at),own=reach(h)
      const turn=n=>[own[0]-baked[n][0],own[1]/baked[n][1]]
      if(bow>.02&&bow<.98)part.show('arm_'+pad(near),'arm_'+pad(near+HANDS+1),clamp(bow*1.6-.3),turn(near),turn(near))
      else{
        const lo=Math.min(HANDS-1,Math.floor(at)),set=bow>.5?HANDS+1:0
        const f=clamp((at-lo-.3)/.4)
        part.show('arm_'+pad(lo+set),'arm_'+pad(lo+1+set),f,turn(lo),turn(lo+1))
      }
    }
    // Blinks are quick and not on a beat. Nobody blinks while a friend falls.
    this.wink-=dt
    if(this.wink<0){this.wink=1.6+3.4*((Math.sin(t*12.9898)*43758.5453%1+1)%1);this.blink=.17}
    this.blink=Math.max(0,this.blink-dt)
    const closed=shut?1:wide?0:clamp(Math.sin(this.blink/.17*Math.PI)*1.5)
    const low=bow>.97,open=bow<.03||low
    this.eyes.node.visible=open
    if(!open)return
    const yaw=clamp((look[0]-EYES[0])*8.5,-40,40),up=low?0:(look[1]-EYES[1])*7
    this.look[0]=approach(this.look[0],yaw,still?60:13,dt)
    if(up>13&&this.row!==2)this.row=2;else if(up<-9&&this.row!==0)this.row=0
    else if(this.row===2&&up<8||this.row===0&&up>-4)this.row=1
    const steps=[-40,-27,-14,0,14,27,40],i=Math.max(0,Math.min(5,steps.findIndex(v=>v>this.look[0])-1+(this.look[0]>=40?7:0)))
    const f=clamp((this.look[0]-steps[i])/(steps[i+1]-steps[i])),from=low?22:this.row*7,lid='eyes_'+(low?29:21)
    if(closed>.02)this.eyes.show('eyes_'+pad(from+i+(f>.5?1:0)),lid,closed)
    else this.eyes.show('eyes_'+pad(from+i),'eyes_'+pad(from+i+1),clamp((f-.25)*2))
  }
}
