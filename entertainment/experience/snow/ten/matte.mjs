// Cuts the real person out of the camera picture, on the device.
// The pose network gives a soft outline. The camera stands still, so every spot
// the person has stepped away from is remembered as the empty room, and comparing
// with that room gives back the fingers, the hair and the shadow on the floor.
const lum='float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}'
// A graphics chip cuts off what does not fit into half a float. Thirty times a second that loss adds up
// until the whole room has turned dark. So it is rounded before it is written.
const fit='vec4 fit(vec4 v){vec4 u=exp2(floor(log2(max(v,vec4(1e-4))))-10.);return floor(v/u+.5)*u;}'
const calm='uniform sampler2D quiet;float calm(float top){vec4 q=textureLod(quiet,vec2(.5),top);return q.a>.04?clamp(q.r/q.a*.24,.016,.08):.05;}'
// A shadow follows the person. Clearly darker than remembered, and above all close to the feet, is not the room, and is hardly
// learned. i: the camera, in the light the room is remembered in.
const pace=lum+calm+`uniform float ground;uniform vec4 feet;
float pace(vec3 i,vec4 p,float dim){float near=smoothstep(feet.z*1.6,feet.z*.5,distance((uv-feet.xy)*vec2(feet.w,1.),vec2(0.)));return lum(i)<lum(p.rgb)-dim&&p.a>.2?mix(1.,mix(.35,.03,near),ground):1.;}`

// The network is unsure about shoes, fingers and raised sleeves, but its joints are not: each of
// them, and the head, adds a short thick stroke, and the comparison below trims it to shape.
const HOLD=`uniform sampler2D mask,old;uniform float fresh,wide;uniform vec4 ends[9];uniform float thick[9];
// Not every phone can smooth between the network's own numbers, so it is done here.
float soft(vec2 at){vec2 n=vec2(textureSize(mask,0)),p=at*n-.5,f=fract(p);ivec2 a=ivec2(floor(p)),e=ivec2(n)-1;
float r=texelFetch(mask,clamp(a,ivec2(0),e),0).r,s=texelFetch(mask,clamp(a+ivec2(1,0),ivec2(0),e),0).r,t=texelFetch(mask,clamp(a+ivec2(0,1),ivec2(0),e),0).r,u=texelFetch(mask,clamp(a+1,ivec2(0),e),0).r;
return mix(mix(r,s,f.x),mix(t,u,f.x),f.y);}
// g: what the network saw by itself. b, a: the way from a stroke to just past its rim.
void main(){float own=soft(uv),m=own;vec2 o=texture(old,uv).rg,past=vec2(0.);
for(int i=0;i<9;i++){if(thick[i]<=0.)continue;vec2 k=vec2(wide,1.),a=ends[i].xy*k,b=ends[i].zw*k,p=uv*k,v=b-a;float t=clamp(dot(p-a,v)/max(dot(v,v),1e-6),0.,1.),far=distance(p,a+v*t);if(far>=thick[i])continue;
// A sleeve, or the top of a head, that the network does see needs no help.
float help=i<4?1.:1.-smoothstep(.25,.7,soft((i<8?a+v*t:b+v*1.24)/k)),add=.62*help*(1.-smoothstep(thick[i]*.55,thick[i],far));
if(add>m){m=add;past=(p-a-v*t)/max(far,1e-4)*(thick[i]*1.3-far)/k;}}
vec2 w=smoothstep(vec2(.05),vec2(.45),abs(vec2(m,own)-o))*.65+.35;
color=vec4(mix(o,vec2(m,own),max(w,fresh)),past*3.+.5);}`

// r: smallest outline value close by, g: largest in a wider circle. Two passes, one for each
// direction. Both circles are measured on the body: an arm far away is thin, and it must
// not vanish from its own inside.
const REACH=`uniform sampler2D seg;uniform vec2 tight,loose;uniform float first;
void main(){vec3 r=vec3(1.,0.,0.);for(int i=-4;i<=4;i++){vec4 n=texture(seg,uv+tight*float(i)),s=texture(seg,uv+loose*float(i));r=vec3(min(r.x,n.r),max(r.y,first>.5?s.r:s.g),max(r.z,(first>.5?s.r:s.b)*(1.-abs(float(i))*.2)));}color=vec4(r,1.);}`

const SIDE=`uniform sampler2D cam,reach;uniform float person;
void main(){vec2 r=texture(reach,uv).rg;float w=person>.5?smoothstep(.8,.96,r.x):1.-smoothstep(.02,.1,r.y);color=vec4(texture(cam,uv).rgb*w,w);}`

// How much lighter the camera is now than the room was. A spot counts for as much as is learned from it: then whatever
// some of them gain the others lose, and the room as a whole stays as light as it was.
const GAIN=pace+fit+`uniform sampler2D cam,plate,reach,gain;uniform float top;
void main(){vec3 i=texture(cam,uv).rgb;vec4 p=texture(plate,uv),g=textureLod(gain,vec2(.5),0.);float w=(1.-smoothstep(.02,.08,texture(reach,uv).g))*step(.5,p.a)*step(.06,min(p.r,min(p.g,p.b)))*step(max(i.r,max(i.g,i.b)),.96);
if(g.a>.02)w*=pace(i/max(g.rgb/g.a*2.,.3),p,min(calm(top)*1.5,.045));color=fit(vec4(clamp(i/max(p.rgb,.02)*.5,0.,1.)*w,w));}`
const MEAN=fit+`uniform sampler2D look;
void main(){vec4 s=vec4(0.);for(int y=0;y<32;y++)for(int x=0;x<32;x++)s+=textureLod(look,(vec2(x,y)+.5)/32.,0.);color=fit(s/1024.);}`

const ROOM=pace+fit+`uniform sampler2D cam,plate,reach,gain;uniform float top,still;
void main(){vec3 i=texture(cam,uv).rgb;vec4 p=texture(plate,uv),g=textureLod(gain,vec2(.5),top);vec3 k=g.a>.02?g.rgb/g.a*2.:vec3(1.);
// What is remembered is only ever compared with the camera, so the smallest mistake in that adds up and after a minute
// the wall is white. Before the two are far apart, all of it moves over to how light the camera is now.
vec3 move=g.a>.1&&any(greaterThan(abs(k-1.),vec3(.06)))?k:vec3(1.);p.rgb*=move;
i*=move/max(k,.3);float far=1.-smoothstep(.01,.05,texture(reach,uv).g);
// A spot seen for the first time takes the whole colour, however little it counts yet.
// Close to the camera there is no floor and no shadow on it, but a chair that moves along: it is learnt at once.
float seen=p.a*20.,w=far*still,rate=max(w/max(seen+w,1e-4),mix(.25,.05,ground)*w);
color=fit(vec4(mix(p.rgb,i,rate*pace(i,p,min(calm(top)*1.5,.045))),min(1.,p.a+w*.05)));}`

// How much the empty room itself flickers in this camera. What differs by less than that says nothing.
const QUIET=`uniform sampler2D cam,plate,reach,gain;uniform float top;uniform vec2 px;
void main(){vec4 g=textureLod(gain,vec2(.5),top);vec3 k=g.a>.02?g.rgb/g.a*2.:vec3(1.),e=vec3(0.);float w=1.-smoothstep(.01,.04,texture(reach,uv).g);
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 at=uv+vec2(x,y)*px;vec4 p=texture(plate,at);w*=step(.5,p.a);e+=(texture(cam,at).rgb-clamp(p.rgb*k,0.,1.))*(x==0&&y==0?2.:1.);}
color=vec4(min(length(e)*.8,1.)*w,0.,0.,w);}`

// How much of what the outline is unsure about looks like somebody and not like the room, block by block.
// g, b: by how much the whole block is lighter and redder than the room was. Noise cancels out there.
const CLOTH=lum+calm+`uniform sampler2D cam,plate,seg,gain;uniform float top;uniform vec2 px;
void main(){vec4 g=textureLod(gain,vec2(.5),top);vec3 k=g.a>.02?g.rgb/g.a*2.:vec3(1.);float sum=0.,n=0.,least=calm(top);vec2 off=vec2(0.);
for(int i=0;i<4;i++){vec2 at=uv+(vec2(i&1,i>>1)*2.-1.)*px;vec4 p=texture(plate,at);vec3 e=texture(cam,at).rgb-clamp(p.rgb*k,0.,1.);float w=smoothstep(.35,.55,texture(seg,at).r)*smoothstep(.12,.5,p.a);sum+=smoothstep(least*1.6,least*4.2,length(e))*w;off+=vec2(lum(e),e.r-e.b)*w;n+=w;}
color=vec4(sum,clamp(off*2.+n*.5,0.,n),n)*.25;}`

const CUT=lum+calm+`uniform sampler2D cam,seg,reach,fore,back,plate,gain,cloth;uniform float top,ground,block;uniform vec2 px;uniform vec4 feet,core[2],ends[9];uniform vec2 held;uniform float shadow,thick[9];
// The closest colour of that side, and how much it can be trusted: far away it is somebody's trousers.
vec4 near(sampler2D t,vec2 at){vec4 s=vec4(0.);float w=1.,l=0.;for(;l<6.;l++){vec4 c=textureLod(t,at,l+.5);s+=c*w;if(s.a>.35)break;w*=1.6;}return s.a>.004?vec4(s.rgb/s.a,clamp(1.2-l*.3,0.,1.)):vec4(0.);}
// x: whether a colour is more like the person right there (1), or more like what is behind them (0).
// y: 0 where nobody is near enough to compare with. z, w: how far it is from every colour of theirs, and of what is behind.
vec4 whose(vec3 i){float f=9.,b=.25;vec2 k=vec2(1./feet.w,1.)*feet.z;
for(int n=0;n<8;n++){float t=float(n)*.7854;vec2 d=vec2(cos(t),sin(t))*k;
vec4 q=textureLod(fore,uv+d*.022,1.);if(q.a>.5)f=min(f,distance(i,q.rgb/q.a));q=textureLod(fore,uv+d*.05,2.);if(q.a>.5)f=min(f,distance(i,q.rgb/q.a));q=textureLod(fore,uv+d*.1,3.);if(q.a>.3)f=min(f,distance(i,q.rgb/q.a));
q=textureLod(back,uv+d*.045,1.);if(q.a>.5)b=min(b,distance(i,q.rgb/q.a));q=textureLod(back,uv+d*.08,2.);if(q.a>.5)b=min(b,distance(i,q.rgb/q.a));}
return vec4(b/(f+b+.02),step(f,8.),f,b);}
// The closest spot of a line, and how far it is, where the picture is as wide as it looks.
vec3 line(vec4 l){vec2 k=vec2(feet.w,1.),a=l.xy*k,b=l.zw*k-a,at=uv*k,p=a+b*clamp(dot(at-a,b)/max(dot(b,b),1e-6),0.,1.);return vec3(p/k,distance(at,p));}
// 0 down the trunk and up the head, where there is only body, 1 well away from both.
float away(){return smoothstep(held.x,held.x*1.5,line(core[0]).z)*smoothstep(held.y,held.y*1.5,line(core[1]).z);}
// Around an arm (x) or a head (y) the joints know of and the outline has missed: as wide as a loose sleeve, or as hair.
float gap(vec2 at,float lo,float hi){return 1.-smoothstep(lo,hi,textureLod(seg,at,0.).g);}
vec2 missed(){float m=0.;for(int n=2;n<8;n++){if(thick[n]<=0.)continue;vec3 p=line(ends[n]);float d=p.z/thick[n];if(d<2.6)m=max(m,(1.-smoothstep(1.9,2.6,d))*gap(p.xy,.6,.95));}
vec3 p=line(ends[8]);float d=p.z/max(thick[8],1e-4);return vec2(m,d<1.75?(1.-smoothstep(1.45,1.75,d))*gap(mix(p.xy,uv,min(1.,.75/max(d,1e-4))),.25,.7):0.);}
// How far a colour is from the floor's, where a darker floor is still the floor.
float apart(vec3 c,vec3 w,float foot){return distance(c,w*mix(1.,clamp(dot(c,w)/max(dot(w,w),1e-3),.3,1.),foot));}
void main(){vec3 i=texture(cam,uv).rgb;vec4 kept=texture(seg,uv);float s=kept.r;vec3 r=texture(reach,uv).rgb;
vec4 p=texture(plate,uv),g=textureLod(gain,vec2(.5),top);vec3 k=g.a>.02?g.rgb/g.a*2.:vec3(1.);
vec4 f=near(fore,uv),b=near(back,uv);float know=smoothstep(.12,.5,p.a);
vec3 room=clamp(p.rgb*k,0.,1.),B=mix(b.a>0.?b.rgb:room,room,know),F=f.a>0.?f.rgb:i;
float soft=smoothstep(.3,.7,s);
// Where between the two colours does this pixel sit?
vec3 d=F-B;float dd=dot(d,d),mixed=clamp(dot(i-B,d)/max(dd,1e-4),0.,1.);
float a=mix(soft,mixed,smoothstep(.004,.03,dd)*(know>.5?.75:.5)*f.a*max(b.a,know));
// The strokes only guess. While the room behind them is unknown, whatever has the colour of
// the wall just past their rim is that wall, unless it is as dark as hair. Around the feet it may be
// that colour in the shade.
float guess=smoothstep(.06,.25,s-kept.g)*(1.-know);
if(guess>.01){vec2 o=(kept.ba-.5)/3.,k2=vec2(feet.w,1.),q=vec2(-o.y,o.x*feet.w*feet.w)/k2.x*.45,back2=normalize(o*k2+1e-5)/k2*feet.z*.018;
vec3 w0=texture(cam,uv+o).rgb,w1=texture(cam,uv+o*1.2+q).rgb,w2=texture(cam,uv+o*1.2-q).rgb,who=dot(f.rgb,vec3(1.))>0.?f.rgb:i;float real=1.,foot=smoothstep(feet.y-feet.z*.5,feet.y-feet.z*.3,uv.y);
// It also has to be more like the person than like the wall, and to hang together with the head:
// a lamp on the ceiling is neither.
for(int n=0;n<3;n++){vec2 at=uv-back2*float(n);vec3 c=(texture(cam,at).rgb*2.+texture(cam,at+px*1.5).rgb+texture(cam,at-px*1.5).rgb+texture(cam,at+px*vec2(1.5,-1.5)).rgb+texture(cam,at+px*vec2(-1.5,1.5)).rgb)/6.;
float off=min(apart(c,w0,foot),min(apart(c,w1,foot),apart(c,w2,foot)));real=min(real,max(smoothstep(.05,.14,off)*smoothstep(.12,.35,off/(off+distance(c,who)+.01)),(1.-smoothstep(.1,.2,lum(c)))*(1.-foot)));}
a=mix(a,real,guess);}
// With the empty room known, anything that is not that room, or that room in shade, is the person.
// Only spots that have been seen are compared: the unseen ones are still black.
vec3 e=vec3(0.);float kk=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y)*px;vec4 q=texture(plate,uv+o);float w=(x==0&&y==0?2.:1.)*smoothstep(.02,.1,q.a);e+=(texture(cam,uv+o).rgb-clamp(q.rgb*k,0.,1.))*w;kk+=w;}
e/=max(kk,1e-3);vec3 near3=clamp(room+e,0.,1.);float shade=clamp(dot(near3,room)/max(dot(room,room),1e-3),.3,1.);
float other=length(near3-room*shade),any=length(e);
float low=ground*smoothstep(feet.y-feet.z*.55,feet.y-feet.z*.2,uv.y);
// Around somebody the wall is a little darker than it was, so out there it takes a clear difference.
float least=calm(top),noise=max(.05,least),here=mix(noise,least,smoothstep(.44,.6,s)),differs=smoothstep(here*1.6,here*4.2,mix(any,other,low));
// Close to the camera somebody sits on something, and it moves along with them: it is not the room any more.
// There, whatever the outline is unsure about also has to have the colours of the person next to it.
float may=smoothstep(.02,.3,max(s,r.y*.6)),ours=1.,close=1.-ground;
if(close>0.){float rim=smoothstep(.5,.85,r.z),own=smoothstep(.1,.3,s),sure=smoothstep(.5,.75,s),gone=0.;vec2 part=sure<1.?missed():vec2(0.);
// An arm the joints guess a little beside itself must not hold on to the chair there, nor a head to the wall above it.
if(max(max(rim,own),part.x+part.y)>.01&&sure<1.){vec4 mine=whose(i);gone=max(part.x*(1.-smoothstep(.2,.35,mine.z)*mine.y),part.y*smoothstep(.04,.1,mine.w));
float like=max(max(1.-mine.y,smoothstep(.3,.5,mine.x)),gone);
rim*=smoothstep(.45,.65,mine.x)*mine.y;own*=max(sure,like);ours=mix(1.,max(smoothstep(.7,.9,s),like),close*away());}
may=mix(may,max(max(own,rim),may*gone),close);}
float byRoom=mix(max(differs*may,soft*smoothstep(.55,.95,s)),soft,low*.35);
// A white sleeve in front of a white wall has spots that look just like the wall. If the
// outline allows for it and most of what is around is cloth, they are cloth too.
vec4 near4=textureLod(cloth,uv,block);vec2 o4=feet.z*.0045*vec2(1./feet.w,1.);float hold=min(s,min(min(texture(seg,uv+o4).r,texture(seg,uv-o4).r),min(texture(seg,uv+o4*vec2(1.,-1.)).r,texture(seg,uv+o4*vec2(-1.,1.)).r)));
byRoom=max(byRoom,smoothstep(.4,.7,near4.r/max(near4.a,.02))*smoothstep(.02,.1,near4.a)*smoothstep(.44,.58,hold));
a=mix(a,byRoom,know)*ours;
// Deep inside and far outside, the outline is already certain.
a=mix(a,1.,max(smoothstep(.72,.96,r.x),smoothstep(.86,.985,s)));a*=smoothstep(.01,.09,r.y);
// But it takes a sunny patch of floor, or a cushion, for a hand. Where a whole block of it is just the
// room that was there before, point by point and taken together, only what differs stays. Not around the
// trunk and the head, and not where the room is next to black or burnt out by the sun: there a sleeve
// can look just like what is behind it.
vec2 all4=(near4.gb/max(near4.a,.02)-.5)*.5;float fair=lum(room);
float same=smoothstep(.5,.2,near4.r/max(near4.a,.02))*smoothstep(1.,.5,length(all4)/least)*smoothstep(.1,.3,near4.a)*smoothstep(.8,.95,p.a)*smoothstep(6.,14.,fair/least)*smoothstep(.96,.9,fair);
if(same>.01)same*=away();
a=mix(a,min(a,differs),same);
a=smoothstep(.06,.94,a);
vec3 c=a>.985?i:clamp(i-(1.-a)*B,0.,a);
// Along the rim the wall still shines through the hair. There the colour comes from the person next to it.
c=mix(c,F*a,smoothstep(.97,.55,a)*f.a*.85);
// The real shadow, kept as black that thins out. It goes wherever this picture goes.
float dark=know*low*(1.-a)*smoothstep(.05,.13,lum(room))*smoothstep(.985,.80,shade)*(1.-smoothstep(noise*2.5,noise*6.,other));
float reachDown=smoothstep(feet.z*.85,feet.z*.4,distance((uv-feet.xy)*vec2(feet.w,1.),vec2(0.)));
color=vec4(c,a+dark*(1.-shade)*reachDown*shadow);}`

// Fingers and hair flicker one frame at a time. Neighbours that agree settle it.
const CALM=`uniform sampler2D cut;uniform vec2 px;
void main(){vec4 c=texture(cut,uv);float a=0.,n=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float w=x==0&&y==0?1.6:1.;a+=texture(cut,uv+vec2(x,y)*px).a*w;n+=w;}
a/=n;float t=mix(c.a,a,.6);t=c.a>.99&&a>.93?1.:t;color=vec4(c.rgb*(c.a>.004?min(1.,t/c.a):0.),t);}`

export class Matte {
  constructor(gpu,w,h){
    // shadow: whether the real shadow on the floor comes along with the person.
    this.gpu=gpu;this.w=w;this.h=h;this.shadow=1
    const half=[w>>1,h>>1],small=[w>>2,h>>2],fine=!!(gpu.gl.getExtension('EXT_color_buffer_float')||gpu.gl.getExtension('EXT_color_buffer_half_float'))
    // The newest camera picture waits beside the last one until the body in it has been found.
    this.cams=gpu.pair(w,h);this.seg=gpu.pair(...half)
    this.reachA=gpu.texture(...small);this.reach=gpu.texture(...small)
    this.fore=gpu.texture(...small,{mips:true});this.back=gpu.texture(...small,{mips:true})
    this.look=gpu.texture(64,64,{format:fine?'RGBA16F':'RGBA8'});this.gain=gpu.texture(1,1,{format:fine?'RGBA16F':'RGBA8'});this.quiet=gpu.texture(64,64,{mips:true});this.cloth=gpu.texture(...small,{mips:true});this.plate=gpu.pair(w,h,{format:fine?'RGBA16F':'RGBA8'})
    this.rough=gpu.texture(w,h);this.cut=gpu.texture(w,h)
    this.p=Object.fromEntries(Object.entries({HOLD,REACH,SIDE,GAIN,MEAN,QUIET,ROOM,CLOTH,CUT,CALM}).map(([k,v])=>[k,gpu.program(v)]))
    this.count=0
  }
  get cam(){return this.cams.now}
  // Called while the network's own texture is still valid.
  outline(mask,ends=[],thick=[]){
    const e=new Float32Array(36),k=new Float32Array(9)
    ends.slice(0,9).forEach((v,i)=>{e.set(v,i*4);k[i]=thick[i]||0});this.limbs={ends:e,thick:k}
    this.gpu.draw(this.p.HOLD,this.seg.next,{mask:{raw:mask},old:this.seg.now,fresh:this.count?0:1,wide:this.w/this.h,...this.limbs});this.seg.turn()
  }
  // feet: [x, y of the lowest foot, body height, picture width / height], all in parts of the picture.
  // around: the part of the picture that holds the person, so nothing is spent on the rest.
  // ground: how much of the floor under the feet is in the picture at all.
  // core, held: two lines, down the trunk and up the head, and how far around them there is only body.
  run(feet,around=[0,0,1,1],still=1,ground=1,core=[0,0,0,0,0,0,0,0],held=[1,1]){
    const {gpu,p}=this,top=6
    const [,,tall,wide]=feet,tight=tall*.0032,loose=Math.max(.003,tall*.0088)
    gpu.draw(p.REACH,this.reachA,{seg:this.seg.now,tight:[tight/wide,0],loose:[loose/wide,0],first:1})
    gpu.draw(p.REACH,this.reach,{seg:this.reachA,tight:[0,tight],loose:[0,loose],first:0})
    for(const [t,person] of [[this.fore,1],[this.back,0]]){gpu.draw(p.SIDE,t,{cam:this.cam,reach:this.reach,person});gpu.mips(t)}
    const light=()=>{gpu.draw(p.GAIN,this.look,{cam:this.cam,plate:this.plate.now,reach:this.reach,gain:this.gain,quiet:this.quiet,top,ground,feet});gpu.draw(p.MEAN,this.gain,{look:this.look})};light()
    const known={cam:this.cam,reach:this.reach,plate:this.plate.now,gain:this.gain,top,feet}
    const px=[1/this.w,1/this.h]
    gpu.draw(p.QUIET,this.quiet,{...known,px});gpu.mips(this.quiet)
    gpu.draw(p.CLOTH,this.cloth,{...known,seg:this.seg.now,quiet:this.quiet,px});gpu.mips(this.cloth)
    gpu.draw(p.CUT,this.rough,{...known,seg:this.seg.now,fore:this.fore,back:this.back,cloth:this.cloth,quiet:this.quiet,block:Math.max(0,Math.log2(tall*this.h/200)),ground,core,held,...this.limbs,shadow:this.shadow,px},{box:around,same:true,clear:true})
    gpu.draw(p.CALM,this.cut,{cut:this.rough,px},{box:around,same:true,clear:true})
    gpu.draw(p.ROOM,this.plate.next,{...known,quiet:this.quiet,still,ground});this.plate.turn();light();this.count++
  }
}
