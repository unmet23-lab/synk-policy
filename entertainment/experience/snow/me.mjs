// Me, on the board: the camera picture stands on the ridge. The legs step into real
// boots, the light of the place falls on the body, and the body throws its own shadow.
import {spot,clamp} from './view.mjs'
import {CAMERA} from './land.mjs'
import {Mood} from './mood.mjs'
// What `read` calls the height of a body is measured from its trunk: about nine tenths of it.
const BODY_TALL=1.55,CUFF=.30
const HEAD=`#version 300 es
precision highp float;precision highp sampler2D;
`
// `a`, `b`, `o`: where one step along, one step up and the middle of the feet are in the picture.
const LAY=HEAD+`layout(location=0) in vec2 at;uniform vec4 span;uniform vec2 a,b,o;uniform float flip;out vec2 q;
void main(){q=span.xy+at*span.zw;vec2 p=o+a*q.x+b*q.y;gl_Position=vec4(p.x*2.-1.,flip*(1.-p.y*2.),0.,1.);}`
// The shadow lies on the ground itself, so it grows as it comes toward us.
const FALL=HEAD+CAMERA+`layout(location=0) in vec2 at;uniform vec4 span;uniform vec3 foot0,along,reach;out vec2 q;void main(){q=span.xy+at*span.zw;gl_Position=place(foot0+along*q.x+reach*q.y);}`
const TONE=`vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
vec3 film(vec3 c){c=max(c,0.);c=c*(1.+c*.10)/(1.+c*.62);return pow(c*1.22,vec3(.4545));}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
`
// A small copy with every size below it: how the body curves, and how bright the room was.
const SMALL=`uniform sampler2D cut;uniform vec4 from;uniform vec2 px;void main(){vec2 p=from.xy+uv*from.zw;color=(texture(cut,p)+texture(cut,p+px)+texture(cut,p-px)+texture(cut,p+px*vec2(1.,-1.))+texture(cut,p+px*vec2(-1.,1.)))*.2;}`
// From a place on the rider (metres, feet at 0) to a place in the camera picture. The shins
// are led to where the boots stand; the further up, the less.
const BODY=`uniform sampler2D cut,small;uniform vec4 from,foot;uniform vec3 base,legs;uniform vec2 split,rise;uniform float crop;
float hold(float y){return 1.-smoothstep(.26,legs.x,y);}
vec2 seek(vec2 q){float w=hold(q.y),side=foot.z>0.?step(split.x,q.x):smoothstep(legs.y+.09,legs.z-.09,q.x),d=q.x-mix(legs.y,legs.z,step(split.x,q.x));q.x+=clamp(d,-.13,.13)*.42*foot.w*smoothstep(.47,.30,q.y);return q+vec2(mix(foot.x,foot.y,side),-mix(rise.x,rise.y,side))*w;}
vec2 room(vec2 q){return base.xy+vec2(-q.x,-q.y)*base.z*vec2(split.y,1.);}
vec4 pick(vec2 q){vec2 s=seek(q),p=room(s),r=(p-from.xy)/from.zw;if(r.x<.0||r.x>1.||r.y<0.||r.y>1.)return vec4(0.);
// Two legs pulled apart leave nothing between them.
if(foot.z>0.&&q.y<legs.x-.03&&((q.x<split.x&&s.x>split.x+.004)||(q.x>=split.x&&s.x<split.x-.004)))return vec4(0.);
return texture(cut,mix(p,r,crop));}
vec4 calm(vec2 q,float lod){vec2 p=room(seek(q)),r=(p-from.xy)/from.zw;return textureLod(small,clamp(r,0.,1.),lod);}
`
const ME=TONE+BODY+`uniform sampler2D world;uniform vec4 light1;uniform vec3 sunC,skyC,fogC;uniform float fade,time,boot,soft,flip,lit,dim;uniform vec2 screen;uniform float gain,night,pale,fine;uniform vec3 tone;in vec2 q;
// fine: how large I am drawn, next to my own size. All that is measured along my outline shrinks with me.
void main(){vec4 c=pick(q);float low=boot+mix(rise.x,rise.y,smoothstep(split.x-.06,split.x+.06,q.x));c*=boot>.01?smoothstep(low-.02,low+soft,q.y):1.;
// An arm that leaves the camera's picture fades out there.
vec2 e=room(q);c*=mix(1.,smoothstep(0.,.03,e.x)*smoothstep(0.,.03,1.-e.x)*smoothstep(0.,.03,e.y),lit);if(c.a<.004)discard;
// The outline still carries the colour of the room behind it. A little further in, it is all me.
vec2 near=vec2(.02*fine,0.),way=vec2(calm(q+near,1.).a-calm(q-near,1.).a,calm(q+near.yx,1.).a-calm(q-near.yx,1.).a);float slope=length(way);
if(slope>.04){way*=fine/slope;vec4 in0=pick(q+way*.016);float rand=1.-min(pick(q-way*.012).a,c.a);c.rgb=mix(c.rgb,in0.rgb/max(in0.a,.02)*c.a,clamp(rand,0.,1.)*smoothstep(.5,.95,in0.a)*lit*.9);}
// In such a room the camera guesses. There every point asks its neighbours too.
if(night>.01){near*=.3;vec4 m=(pick(q+near)+pick(q-near)+pick(q+near.yx)+pick(q-near.yx))*.25;c.rgb=mix(c.rgb,m.rgb/max(m.a,.02)*c.a,night*.75*lit);}
// The room's lamp is taken out: part of its colour and all of its brightness.
vec3 raw=lin(c.rgb/max(c.a,.02))*mix(vec3(1.),1./max(tone,vec3(.05)),mix(.35,.55,night))*gain;raw=min(mix(raw,dot(raw,vec3(.3,.59,.11))*vec3(1.10,1.,.88),pale),vec3(1.05));
// The outline tells how the body turns away from us.
vec2 g=vec2(0.);for(int i=0;i<3;i++){float l=1.6+float(i)*1.3,d=(.024+float(i)*.040)*fine;g+=vec2(calm(q+vec2(d,0.),l).a-calm(q-vec2(d,0.),l).a,calm(q+vec2(0.,d),l).a-calm(q-vec2(0.,d),l).a);}
g/=3.;vec3 n=normalize(vec3(-g*2.1,.55)),sun=light1.xyz;float edge=clamp(length(g)*1.5,0.,1.),facing=dot(n,sun);
// The sky from above, the snow from below, and a sun that comes around the side.
vec3 amb=skyC*(1.75+.75*n.y)+(sunC*.30+skyC*.5)*max(.35-n.y,0.)*.55+sunC*.16;
vec3 l=raw*(amb*light1.w+sunC*smoothstep(-.25,.95,facing)*1.55);
vec2 s=normalize(vec2(sun.x,max(sun.y,.10)));s*=fine;float in1=pick(q+s*.011).a,in2=pick(q+s*.026).a,in3=calm(q+s*.06,1.5).a;
float rim=clamp(1.-in1*.5-in2*.3-in3*.2,0.,1.)*smoothstep(-.1,.55,dot(normalize(n.xy+1e-4),s/fine));
l+=sunC*rim*(raw*3.4+.10);
// Air between us, and the bright world behind bleeding around the edges.
vec2 at=gl_FragCoord.xy/screen;vec3 around=lin(textureLod(world,vec2(at.x,flip>0.?1.-at.y:at.y),5.).rgb);
l=mix(l,fogC,.025);l+=around*edge*edge*.10;
// A white sleeve in the sun is nearly as bright as the snow, never brighter: every stitch
// stays, and a hand in the sun is still the colour of a hand.
float top=max(l.r,max(l.g,l.b));vec3 hot=mix(lin(film(l)),lin(film(vec3(top)))*l/max(top,1e-4),.38);top=max(hot.r,max(hot.g,hot.b));hot*=(min(top,.62)+.30*(1.-exp(-max(top-.62,0.)/.62)))/max(top,1e-4);
// Up there everything would be the same white. What is darker than its surroundings in the camera picture stays darker.
if(top>.4){vec4 wide1=calm(q,3.);float there=dot(lin(wide1.rgb/max(wide1.a,.05)),vec3(.3,.59,.11)),own=dot(lin(c.rgb/max(c.a,.02)),vec3(.3,.59,.11));hot*=mix(1.,clamp(own/max(there,.004),.45,1.12),smoothstep(.4,1.1,top)*smoothstep(.6,.95,wide1.a));}
vec3 o=mix(c.rgb/max(c.a,.02)*mix(vec3(1.),vec3(.58,.68,.86),dim),pow(hot,vec3(.4545)),lit);o+=(hash(gl_FragCoord.xy+time*71.)-.5)*.02;
color=vec4(o*c.a,c.a)*fade;}`
// The board and the boots. `cuts`: where each part of the photograph begins and where it goes.
const GEAR=TONE+`uniform sampler2D gear;uniform vec4 part;uniform float from1[6],to1[6];uniform vec4 light1;uniform vec3 sunC,skyC;uniform float fade,front;uniform vec4 lay;in vec2 q;
void main(){float x=(q.x-lay.x)/lay.z,y=1.-(q.y-lay.y)/lay.w,u=x;for(int i=0;i<5;i++)if(x>=to1[i]&&x<=to1[i+1])u=mix(from1[i],from1[i+1],(x-to1[i])/max(to1[i+1]-to1[i],1e-4));
vec4 c=texture(gear,part.xy+vec2(u,y)*part.zw);if(u<0.||u>1.||y<0.||y>1.||c.a<.01)discard;
vec3 l=lin(c.rgb)*(skyC*2.3+sunC*.85);color=vec4(film(l),1.)*c.a*fade;}`
// Long, soft and blue: the light is low, so the shadow reaches toward us.
const SHADE=BODY+`uniform float dark;uniform vec3 tint;in vec2 q;
void main(){float far=clamp(q.y/1.7,0.,1.),l=1.2+far*3.2;float a=calm(q,l).a;a=max(a,smoothstep(.55,.15,abs(q.x))*smoothstep(.12,.0,q.y)*.85);a*=1.-far*.35;color=vec4(tint*a*dark,a*dark);}`

// A picture that was kept, given back its colours.
const BACK=`uniform sampler2DArray ya,cc;uniform float layer;void main(){vec2 a=texture(ya,vec3(uv,layer)).rg,c=texture(cc,vec3(uv,layer)).rg-.5;color=vec4(clamp(vec3(a.r+1.402*c.g,a.r-.344*c.r-.714*c.g,a.r+1.772*c.r),0.,a.g),a.g);}`

export class Me {
  constructor(gpu,art){
    this.gpu=gpu;this.art=art;this.mood=new Mood(gpu);this.back=gpu.program(BACK);this.small=gpu.texture(256,384,{mips:true})
    this.make=gpu.program(SMALL);this.me=gpu.program(ME,LAY);this.gear=gpu.program(GEAR,LAY);this.shade=gpu.program(SHADE,FALL)
  }
  // `cut`: the outlined camera picture. body: what was read in it. size: its width / height.
  recall(frame,wide){
    const {ya,cc,layer}=frame;this.old??=this.gpu.texture(ya.w,ya.h);this.gpu.draw(this.back,this.old,{ya,cc,layer});this.take(this.old,frame,wide,1)
  }
  take(cut,body,wide,crop=0){this.crop=crop;this.tall=(body.base||body).tall;this.cut=cut;this.body=body;this.wide=wide;this.gpu.draw(this.make,this.small,{cut,from:crop?[0,0,1,1]:body.box,px:crop?[1/512,1/768]:[body.box[2]/512,body.box[3]/768]});this.gpu.mips(this.small);if(!crop)this.mood.ask(this.small,body,wide)}
  // Where the feet are and where the boots will be, in metres from the middle of the board.
  stance(){
    const b=this.body,k=BODY_TALL/this.tall,mid=b.x
    // Where the shin is at the height of the cuff. Bent far, it leans over the foot.
    const cuff=(knee,foot)=>{const p=b.joints[knee],a=b.joints[foot],up=Math.max(.12,(a.y-p.y)*k),t=clamp((CUFF-.09)/up,0,.8);return -(a.x+(p.x-a.x)*t-mid)*this.wide*k}
    let l=cuff(26,28),r=cuff(25,27);if(l>r)[l,r]=[r,l];const gap=r-l,want=clamp(gap,.38,.60),c=(l+r)/2,hip=(b.y-(b.joints[23].y+b.joints[24].y)/2)*k
    return {l,r,c,want,left:c-want/2,right:c+want/2,crotch:clamp(hip-.05,.42,.84)}
  }
  // rider: {at:[x,y,z] of the middle of the board, turn: how far the whole rider is tipped, hop}
  lay(view,rider){
    const o=spot(view,rider.at),size=1/(2*o[2]*view.tan1[1]),c=Math.cos(rider.turn||0),s=Math.sin(rider.turn||0),w=size/view.aspect
    // One metre along the board and one metre up the body, in parts of the picture.
    const pivot=rider.pivot||0,a=[w*c,-size*s],b=[-w*s,-size*c]
    return {o:[o[0]+w*s*pivot,o[1]-size*pivot+size*c*pivot],a,b,size}
  }
  values(st,tilt=0,booted=1){
    const b=this.body,k=this.tall/BODY_TALL
    return {cut:this.cut,small:this.small,from:b.box,base:[b.x,b.y,k],split:[st.c,1/this.wide],foot:booted?[st.l-st.left,st.r-st.right,st.want-(st.r-st.l)>.02?1:0,1]:[0,0,0,0],legs:[st.crotch,st.left,st.right],crop:this.crop,rise:[-tilt*st.want/2,tilt*st.want/2]}
  }
  // lit: 0 is the light of the room, 1 the light of the mountain. booted: standing on the board.
  draw({view,rider,look,world,to=null,time=0,shadow=1,fade=1,lit=1,dim=0,booted=1,cut=0,soft=.13,fill=1,screen}){
    const {gpu,art,body:b}=this,gl=gpu.gl;if(!b)return
    const st=this.stance(),L=this.lay(view,rider),flip=to?-1:1,k=this.tall/BODY_TALL,wide=this.wide,[bx,by,bw,bh]=b.box
    const span=[-(bx+bw-b.x)*wide/k-.35,(b.y-by-bh)/k-.05,bw*wide/k+.7,bh/k+.1],sunAt=[look.sun[0]*view.right[0]+look.sun[2]*view.right[2],look.sun[1],-(look.sun[0]*view.ahead[0]+look.sun[2]*view.ahead[2])]
    const c=Math.cos(rider.turn||0),s=Math.sin(rider.turn||0),light1=[sunAt[0]*c+sunAt[1]*s,-sunAt[0]*s+sunAt[1]*c,sunAt[2],(look.fill??1.1)*fill],light={light1,sunC:look.sunC,skyC:look.skyC,fogC:look.fogC},tilt=rider.tilt||0,body=this.values(st,tilt*booted,booted)
    gl.enable(gl.BLEND)
    // The shadow lies on the snow, away from the sun.
    if(shadow>.01){
      const h=Math.hypot(look.sun[0],look.sun[2]),run=Math.min(3.2,h/Math.max(.05,look.sun[1])),[sx,sz]=[look.sun[0]/h,look.sun[2]/h],[gx,gz]=rider.ground||[0,0],f=[rider.at[0],rider.floor??rider.at[1],rider.at[2]]
      this.paint(this.shade,to,{...body,eye:view.eye,right:view.right,ahead:view.ahead,tan1:view.tan1,mid:view.mid,span:[span[0],0,span[2],Math.max(.2,span[1]+span[3])],foot0:f,along:[1,gx,0],reach:[-sx*run,-(sx*gx+sz*gz)*run,-sz*run],flip,dark:shadow,tint:look.shade||[.05,.08,.17],rise:[0,0]})
    }
    const gear=art.at.gear,name=rider.base?'base':'flat',G=gear[name],long=1.44,high=long/G.wide,bt=G.boots,mid=[(bt[0]+bt[1])/2,(bt[2]+bt[3])/2],half=(bt[1]-bt[0])/2
    const p=x=>(x+long/2)/long,L1=p(st.left-st.c),R1=p(st.right-st.c),from1=[0,bt[0],bt[1],bt[2],bt[3],1],to1=[0,L1-half,L1+half,R1-half,R1+half,1],deck=high*(1-G.deck)
    const lay=[st.c-long/2,-deck-.004,long,high],A=[L.a[0]+L.b[0]*tilt,L.a[1]+L.b[1]*tilt],O=[L.o[0]-L.b[0]*tilt*st.c,L.o[1]-L.b[1]*tilt*st.c]
    this.paint(this.me,to,{...body,...light,span,a:L.a,b:L.b,o:L.o,flip,world,fade,time:time%7,boot:booted?.27:cut,soft:booted?.03:soft,lit,dim,screen,fine:clamp((b.base||b).tall/this.tall,.1),...(b.mood||this.mood.now)})
    if(booted)this.paint(this.gear,to,{gear:art.gear,part:gear.at[name],from1,to1,...light,lay,span:lay,a:A,b:L.b,o:O,flip,fade})
    gl.disable(gl.BLEND);return {st,L}
  }
  paint(program,to,values){
    const {gpu}=this,gl=gpu.gl
    if(to){gl.bindFramebuffer(gl.FRAMEBUFFER,gpu.frame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,to.id,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,null,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0]);gl.viewport(0,0,to.w,to.h)}
    else{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,gpu.canvas.width,gpu.canvas.height)}
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    const n=gpu.set(program,values);gl.bindVertexArray(gpu.vao);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.bindVertexArray(null);gpu.rest(n)
  }
}
