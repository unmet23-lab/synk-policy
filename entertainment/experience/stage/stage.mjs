// Draws the room and everybody in it. The room, the people and their shadows are
// camera pictures; only the light is ours. It falls from above, one lamp for each.
import {Sign} from './sign.mjs'

const TONE=`vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}vec3 out3(vec3 c){c=c/(1.+c*.12);return pow(max(c,0.),vec3(.4545));}
float grain(vec2 p,float t){return fract(sin(dot(p,vec2(12.9898,78.233))+t*43.17)*43758.5453)-.5;}
// In a dark room our lamps have to do all the work. fore and back: what the person and the room look like on average.
float lift(sampler2D f,sampler2D b){vec4 p=textureLod(f,vec2(.5),9.),r=textureLod(b,vec2(.5),9.);if(p.a+r.a<.004)return 1.;vec3 w=vec3(.299,.587,.114);return clamp(.07/max(max(dot(lin(p.rgb/max(p.a,.004)),w),dot(lin(r.rgb/max(r.a,.004)),w)),.004),1.,3.2);}`
// q: a place in the mirrored picture. Past its edges the empty room goes on, softer
// and darker, so a tall screen never shows where the camera's sight ends. The floor
// goes on along the lines that lead to the horizon (`far0`); of the walls and the ceiling
// only the last strip goes on, or a lamp up there would hang twice.
const ROOM=TONE+`uniform sampler2D cam,plate,reach,gain,fore,back;uniform float top,dark,wide,time,base,far0;uniform vec4 win;uniform vec4 spots[10];uniform float glow[10];
float strip(float r,float n){return n*(1.-exp(-r/n));}
void main(){vec2 q=win.xy+uv*win.zw,over=max(-q,0.)+max(q-1.,0.),m=vec2(q.x<0.?strip(-q.x,.05):q.x>1.?1.-strip(q.x-1.,.05):q.x,q.y<0.?strip(-q.y,.03):q.y>1.?1.-strip(q.y-1.,.07):q.y);if(q.y>1.)m.x=.5+(m.x-.5)*(1.-far0)/(q.y-far0);vec2 p=vec2(1.-m.x,clamp(m.y,0.,1.)),at=vec2(1.-q.x,q.y);float far=max(over.x*wide,over.y);
// How far inside the picture this spot is, measured only from edges that can be seen. There
// a shoe or a head that the camera cut off melts into the room instead of ending in a line.
vec2 lo=mix(vec2(9.),q,step(win.xy,vec2(-.004))),hi=mix(vec2(9.),1.-q,step(vec2(1.004),win.xy+win.zw));float rim=min(min(lo.x,hi.x)*wide,min(lo.y,hi.y)),in1=smoothstep(.004,.055,rim);
vec4 g=textureLod(gain,vec2(.5),top),r=texture(plate,p);vec3 k=g.a>.02?g.rgb/g.a*2.:vec3(1.),c=vec3(0.);
if(in1<1.){vec4 s=vec4(0.),z=vec4(0.);float size=.002+far*(q.y>1.?.11:.34);for(int i=0;i<14;i++){float n=float(i)+.5,t=n*2.39996;vec4 v=texture(plate,clamp(p+vec2(cos(t)/wide,sin(t))*size*sqrt(n/14.),0.,1.));s+=vec4(v.rgb,1.)*v.a;}
// Where nobody has stepped aside yet, the colours seen around that spot stand in.
for(int n=2;n<7;n++){z+=textureLod(back,p,float(n));if(z.a>.3)break;}
c=clamp(mix(z.rgb/max(z.a,.01),s.rgb/max(s.a,.01)*k,smoothstep(0.,5.,s.a)),0.,1.);}
if(in1>0.)c=mix(c,mix(texture(cam,p).rgb,clamp(r.rgb*k,0.,1.),smoothstep(.01,.1,texture(reach,p).g)*smoothstep(.15,.6,r.a)),in1);
float l=0.,beam=0.;for(int i=0;i<10;i++){if(glow[i]<=0.)continue;vec4 s=spots[i];vec2 d=(at-s.xy)*vec2(wide,1.);
l+=glow[i]*exp(-(d.x*d.x+d.y*d.y*8.5)/(s.z*s.z));
float up=clamp((s.y-at.y)/max(s.y+.25,.1),0.,1.),half1=mix(s.z*1.05,s.z*.34,up);
beam+=glow[i]*step(at.y,s.y+.02)*exp(-d.x*d.x/(half1*half1))*mix(.25,1.,up);}
// Ten lamps on one floor would burn it white.
l=1.15*(1.-exp(-l/1.15));beam=1.5*(1.-exp(-beam/1.5));
vec2 e=smoothstep(vec2(-.03),vec2(.17),uv)*smoothstep(vec2(-.03),vec2(.17),1.-uv);
float end=smoothstep(.46,0.,far),edge=mix(1.,e.x*e.y,dark)*mix(end,end*end,dark);
vec3 a=lin(c)*mix(1.,base,dark)*edge+lin(c)*lift(fore,back)*l*vec3(1.6,1.55,1.46)*dark*mix(edge,1.,.35)*end;
a+=beam*dark*vec3(.030,.030,.032)*mix(edge,1.,.5)*end;
color=vec4(out3(a)+grain(gl_FragCoord.xy,time)*.022,1.);}`

const FIGURE=TONE+`uniform sampler2D fore,back;uniform float dark,key,flash,fade,time;uniform vec2 span,unit;uniform vec4 open,torn;
void main(){vec2 p=vec2(1.-uv.x,uv.y);vec4 c=pick(p);if(c.a<.003)discard;
// Shade without a body in it thins out before the picture of it ends.
float hold=smoothstep(.0,.05,max(c.r,max(c.g,c.b))),brim=min(min(mix(1.,smoothstep(0.,.16,p.x),open.x),mix(1.,smoothstep(0.,.16,1.-p.x),open.z)),mix(1.,smoothstep(0.,.05,1.-p.y),open.w));
c.a*=mix(brim,1.,max(hold,smoothstep(.75,.95,c.a)));
// Where the camera's sight cut the body off, it melts into the dark.
c*=mix(1.,smoothstep(0.,.14,p.x),torn.x)*mix(1.,smoothstep(0.,.08,p.y),torn.y)*mix(1.,smoothstep(0.,.14,1.-p.x),torn.z)*mix(1.,smoothstep(0.,.03+.13*torn.w,1.-p.y),smoothstep(0.,.15,torn.w));
if(c.a<.003)discard;
// The outline still carries the wall behind it, and on a dark stage that shows as a bright
// thread. The colour out there comes from a little further in.
vec4 side=vec4(pick(p+unit*vec2(.006,0.)).a,pick(p-unit*vec2(.006,0.)).a,pick(p+unit*vec2(0.,.006)).a,pick(p-unit*vec2(0.,.006)).a);vec2 way=side.xz-side.yw;float slope=length(way);
if(slope>.1){vec4 in0=pick(p+unit*way/slope*.008);float rand=1.-min(min(min(side.x,side.y),min(side.z,side.w)),c.a);c.rgb=mix(c.rgb,in0.rgb/max(in0.a,.02)*c.a,smoothstep(.1,.7,rand)*smoothstep(.5,.95,in0.a)*smoothstep(0.,.4,dark));}
float t=clamp((uv.y-span.x)/max(span.y-span.x,.01),0.,1.);
vec3 raw=lin(c.rgb/max(c.a,.02))*mix(1.,lift(fore,back),dark);float fall=mix(1.42,.52,smoothstep(0.,.95,t));
// The lamp is overhead: hair, shoulders and raised arms catch it, and it wraps softly.
float cover=(pick(p-unit*vec2(0.,.010)).a+pick(p-unit*vec2(.010,.022)).a+pick(p-unit*vec2(-.010,.022)).a+pick(p-unit*vec2(0.,.045)).a)*.25;
float catch1=clamp(1.-cover,0.,1.)*smoothstep(.9,.1,t);
vec3 lit=raw*mix(1.,key*fall*(1.+catch1*.42),dark)*mix(vec3(1.),vec3(1.05,1.02,.97),dark);
lit+=flash*raw*1.9;
color=vec4((out3(lit)+grain(gl_FragCoord.xy,time)*.022)*c.a,c.a)*fade;}`
// Behind a desk nobody has legs in the picture. There the stage has dry ice on it: everybody
// rises out of their own bank of fog, and the ones in front stand in front of it.
const MIST=`float h(vec2 p,float n){p=mod(p,n);return fract(sin(dot(p,vec2(127.1,311.7))+n*7.13)*43758.5453);}
float v(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i,n),h(i+vec2(1.,0.),n),f.x),mix(h(i+vec2(0.,1.),n),h(i+1.,n),f.x),f.y);}
float cloud(vec2 p,float n){float s=0.,w=.5;for(int i=0;i<5;i++){s+=v(p,n)*w;n*=2.;w*=.52;}return s;}
void main(){color=vec4(cloud(uv,3.),cloud(uv+.37,5.),0.,1.);}`
const FOG=TONE+`uniform sampler2D mist;uniform vec4 at,view;uniform float cut,rise,size,time,much,key,seed,flash;
// at: middle and half width of the bank on the screen, then the screen's shape. cut: where the body in it ends.
// rise: how far above that the fog reaches, size: how large its billows are. at.w: how far it reaches beside the body,
// where there is no chin to stay under. Without that, whoever bends low would sit on a ruler.
void main(){vec2 q=view.xy+uv*view.zw,p=vec2(q.x*at.z,q.y)/size;float t=time;
vec2 warp=(texture(mist,p*.11+vec2(t*.004,seed)).rg-.5)*.9;
vec2 at1=p*vec2(.16,.24)+warp*.35+vec2(t*.011+seed,t*.006);float a=texture(mist,at1).r,b=texture(mist,p*vec2(.33,.46)-warp*.3-vec2(t*.017,seed)).g,n=a*.62+b*.38;
float high=mix(rise,max(rise,at.w),smoothstep(.25,.7,abs(q.x-at.x)/at.y));
float top=smoothstep(cut-high,cut-high*.06,q.y+(n-.5)*high*1.85),side=smoothstep(1.,.45,abs(q.x-at.x)/at.y+(b-.5)*.5);
float thick=clamp(top*side*(.62+n*.85)*mix(1.,.80,smoothstep(cut,cut+size*.9,q.y)),0.,1.)*much;
// Light comes from above: what has more fog over it is darker. Only the large billows count, or it looks like cloth.
float big=texture(mist,at1,2.4).r,over=texture(mist,at1-vec2(0.,.05),2.4).r;if(thick<.004)discard;float lit=clamp(.68+(big-over)*2.6+(big-.5)*.5+(n-.5)*.14,.3,1.2)*mix(1.,.55,smoothstep(cut,cut+size*1.6,q.y));
vec3 c=vec3(.86,.90,.97)*(.030+.20*key*mix(.55,1.,side)+flash*.5)*lit;
color=vec4((out3(c)+grain(gl_FragCoord.xy,time)*.022)*thick,thick);}`
const KEPT=`uniform sampler2DArray ya,cc;uniform float layer;
vec4 pick(vec2 p){vec2 a=texture(ya,vec3(p,layer)).rg,c=texture(cc,vec3(p,layer)).rg-.5;return vec4(max(vec3(a.r+1.402*c.g,a.r-.344*c.r-.714*c.g,a.r+1.772*c.r),0.),a.g);}
`
const LIVE=`uniform sampler2D cut;uniform vec4 from;vec4 pick(vec2 p){return texture(cut,from.xy+p*from.zw);}
`
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))

export class Stage {
  constructor(gpu,matte){
    this.gpu=gpu;this.matte=matte;this.room=gpu.program(ROOM);this.kept=gpu.program(KEPT+FIGURE);this.live=gpu.program(LIVE+FIGURE);this.fog=gpu.program(FOG)
    this.mist=gpu.texture(256,256,{mips:true,tile:true});gpu.draw(gpu.program(MIST),this.mist);gpu.mips(this.mist)
    this.win=null;this.base=.16;this.horizon=.42;this.heads=null;this.sign=new Sign(gpu)
  }
  // The closest view that holds `need` ([left, top, right, bottom] in the mirrored
  // picture). It never shows less than a full screen and never more than the picture.
  view(need,size){
    const c=size||this.gpu.canvas,ratio=c.width/c.height/(this.matte.w/this.matte.h),full=ratio<1?[ratio,1]:[1,1/ratio],most=1/Math.min(...full)
    const grow=clamp(Math.max((need[2]-need[0])/full[0],(need[3]-need[1])/full[1]),1,most),w=full[0]*grow,h=full[1]*grow
    const at=(a,b,s,rest)=>s>=1?(1-s)*rest:clamp((a+b-s)/2,0,1-s)
    return [at(need[0],need[2],w,.5),at(need[1],need[3],h,.6),w,h]
  }
  // Moves there like a camera on rails. `dt` is in seconds; a new screen shape cuts.
  move(want,dt){
    const now=this.win,k=1-Math.exp(-dt/.85)
    if(!now||Math.abs(now[2]/now[3]-want[2]/want[3])>.01)this.win=[...want];else this.win=now.map((v,i)=>v+(want[i]-v)*k)
  }
  spot(box){const [x,y,w,h]=this.win;return [(1-box[0]-box[2]-x)/w,(box[1]-y)/h,box[2]/w,box[3]/h]}
  // The fog around one body that ends at `cut`. For the person in front it only lies along the lower edge.
  bank(to,p,cut,shape,dark,time){
    const [x,,w,h]=this.win,l=p.lamp||p,size=l.tall*.15/h,half=p.live?1.2:l.tall*.30/this.wide/w,mid=p.live?.5:(1-l.x-x)/w,end=p.live?Math.max(1.02,Math.min(cut,1.02)):cut
    // Never over a face: the fog stays under the chin, however low somebody bends. But a copy whose chin was out of the
    // camera's sight ends in a straight line across the mouth, and the fog goes over that. Never as far as the eyes.
    const f=p.frame,put=y=>(p.y+(y-f.y)*p.tall/f.tall-this.win[1])/h,chin=put(f.chin),eye=put(f.eye),missed=(end-eye)*(.2+clamp((chin-end)/(chin-eye),0,.4))
    const free=p.live?0:size*.62,rise=clamp(Math.max((end-chin)*.8,p.live?0:missed),.01,size*.62)
    const box=[Math.max(0,mid-half),clamp(end-Math.max(rise,free)*2.1,0,1),0,0];box[2]=Math.min(1,mid+half)-box[0];box[3]=1-box[1];if(box[2]<=0||box[3]<=0)return
    this.gpu.draw(this.fog,to,{mist:this.mist,at:[mid,half,shape,free],view:box,cut:end,rise,size,time,much:p.haze*dark*(p.fade??1)*(p.live?.85:1),key:Math.min(1,p.key??1),seed:(p.part||0)*.37,flash:p.flash||0},{box,over:true})
  }
  // people: back to front, each with a `frame` and where it stands now. {live:true}: the frame is on the camera right now.
  draw({dark=0,time=0,people=[],to=null}){
    const {gpu,matte:m}=this,wide=this.wide=m.w/m.h,spots=new Float32Array(40),glow=new Float32Array(10)
    this.win??=this.view([.5,.5,.5,.5],to&&{width:to.w,height:to.h})
    people.slice(0,10).forEach((p,i)=>{const l=p.lamp||p;spots.set([l.x,l.y,l.tall*.36,0],i*4);glow[i]=(p.key??1)*(p.fade??1)*.62})
    gpu.draw(this.room,to,{cam:m.cam,plate:m.plate.now,reach:m.reach,gain:m.gain,fore:m.fore,back:m.back,top:6,dark,wide,time:time%7,base:this.base,far0:this.horizon,win:this.win,spots,glow})
    const c=to||gpu.canvas,cw=to?to.w:c.width,ch=to?to.h:c.height,head=Math.min(1,...people.map(p=>{const l=p.lamp||p,f=p.frame;return (l.y-l.tall*(f.full||f.tall*1.12)/f.tall-this.win[1])/this.win[3]}))
    this.heads=this.heads===null||head===1?head:this.heads+(head-this.heads)*.08;this.sign.draw(to,cw/ch,ch>cw,this.heads)
    for(const p of people){
      const f=p.frame,s=p.tall/f.tall,[bx,by,bw,bh]=f.box,view=this.spot([p.x+(bx-f.x)*s,p.y+(by-f.y)*s,bw*s,bh*s]),[l,t,w,h]=view
      if(l>1||l+w<0||t>1||t+h<0)continue
      const open=[bx>.004?1:0,by>.004?1:0,bx+bw<.996?1:0,by+bh<.996?1:1-(f.torn??(f.whole?0:1))]
      // A torn side matters only while it is in sight.
      const torn=[l+w<.997?1-open[0]:0,t>.003?1-open[1]:0,l>.003?1-open[2]:0,t+h<.997?1-open[3]:0]
      const shared={fore:m.fore,back:m.back,dark,key:p.key??1,flash:p.flash||0,fade:p.fade??1,time:time%7,span:[(f.top-by)/bh,(f.y-by)/bh],unit:[f.tall/wide/bw,f.tall/bh],open,torn}
      if(p.live)gpu.draw(this.live,to,{...shared,cut:m.cut,from:f.box},{box:view,over:true})
      else gpu.draw(this.kept,to,{...shared,ya:f.ya,cc:f.cc,layer:f.layer},{box:view,over:true})
      if(p.haze>.01)this.bank(to,p,t+h,cw/ch,dark,time)
    }
    this.sign.draw(to,cw/ch,ch>cw,this.heads,true)
  }
}
