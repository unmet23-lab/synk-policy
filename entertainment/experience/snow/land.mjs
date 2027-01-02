// The mountain. Everything in it began as a photograph: the far peaks and the sky, the
// trees and rocks, the powder in the air and the grain of the snow. Only the ridge we ride
// is built, and the light on it.
export const CAMERA=`uniform vec3 eye,right,ahead;uniform vec2 tan1;uniform float mid,flip;
vec4 place(vec3 p){vec3 q=p-eye;float d=dot(q,ahead);return vec4(dot(q,right)/tan1.x,flip*(q.y/tan1.y+(1.-2.*mid)*d),d*1.0001-.6,d);}
`
export const TONE=`vec3 lin(vec3 c){return pow(max(c,0.),vec3(2.2));}
vec3 film(vec3 c){c=max(c,0.);c=c*(1.+c*.10)/(1.+c*.62);return pow(c*1.22,vec3(.4545));}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=mod(floor(p),256.),j=mod(i+1.,256.),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(vec2(j.x,i.y)),f.x),mix(hash(vec2(i.x,j.y)),hash(j),f.x),f.y);}
`
const HEAD=`#version 300 es
precision highp float;precision highp sampler2D;
`
// The ridge ahead sweeps into the picture, so the way is seen long before we are there.
export const BEND={far:60,turn:.9},bend=x=>x>0?BEND.far*(Math.sqrt(1+(x/BEND.far)**2)-1)*BEND.turn:0
const HILL=`uniform sampler2D ridge;
vec4 row(float s){float t=max(s,0.)*4.;int i=int(floor(t));return mix(texelFetch(ridge,ivec2(i&2047,i>>11),0),texelFetch(ridge,ivec2((i+1)&2047,(i+1)>>11),0),fract(t));}
float sweep(float x){return x>0.?${BEND.far.toFixed(1)}*(sqrt(1.+x*x/${(BEND.far**2).toFixed(1)})-1.)*${BEND.turn.toFixed(3)}:0.;}
// x: the way we ride, y: how steep it falls behind us, z: how wide the top is there, w: how steep it falls toward the camera
float hill(float s,float z){vec4 q=row(s);float front=max(z-.3,0.),back=max(-z-q.z,0.);
float y=q.x-front*q.w-front*front*.012-back*back*q.y/(1.+back*q.y);
float off=smoothstep(.45,2.6,abs(z-.1));y+=((noise(vec2(s*.13,z*.33+7.))-.5)*.62+(noise(vec2(s*.42+3.,z*.9))-.5)*.20)*off;return y;}
`
const SNOW_TOP=HEAD+TONE+CAMERA+HILL+`in vec2 at;uniform float base,from;out vec3 p,n;out float s;
void main(){s=base+at.x;float z=at.y,y=hill(s,z),e=.10+abs(at.x)*.012;n=vec3(hill(s-e,z)-hill(s+e,z),2.*e,hill(s,z-e)-hill(s,z+e));p=vec3(s-from,y,z);vec3 w=p;w.z-=sweep(p.x);gl_Position=place(w);p.y=y;}`
// Light in the picture: a low sun, a wide sky and the haze between.
export const LIGHT=`uniform vec3 sun,sunC,skyC,fogC;uniform float haze;
vec3 far(vec3 c,float d,vec3 v){float f=1.-exp(-d*haze);float g=pow(max(dot(v,sun),0.),6.);return mix(c,fogC+sunC*g*.16,f);}
`
const SNOW=TONE+CAMERA+LIGHT+`uniform sampler2D grain,trail;uniform float from,time,mist;in vec3 p,n;in float s;layout(location=1) out vec4 near;
void main(){vec3 w=vec3(p.x,p.y,p.z),toEye=eye-vec3(p.x,p.y,p.z);float d=length(toEye);vec3 v=toEye/d;float z=p.z;
vec4 a=texture(grain,vec2(s,z)/3.4),b=texture(grain,vec2(s*.92,z*1.1)/13.+.37),c=texture(grain,vec2(s,z)/.87+.61);
vec2 slope=(a.rg-.5)*1.15+(b.rg-.5)*.85*smoothstep(2.,14.,d)+(b.rg-.5)*.35+(c.rg-.5)*.55*smoothstep(9.,2.,d);
// The groove our own board leaves: pressed flat, one edge thrown up.
float cut=0.,rim=0.;if(s<from+.62){vec4 t=texelFetch(trail,ivec2(int(floor(s*4.))&1023,0),0);float k=t.r,q=(z-(t.g-.5)*.8);cut=k*smoothstep(.17,.11,abs(q));rim=k*(smoothstep(.10,.17,abs(q))*smoothstep(.36,.2,abs(q)));slope.y+=k*(smoothstep(.02,.15,q)*smoothstep(.24,.14,q)-smoothstep(-.02,-.15,q)*smoothstep(-.24,-.14,q))*-1.5;slope*=1.-cut*.55;}
vec3 g=normalize(n),m=normalize(g+vec3(-slope.x,0.,-slope.y)*.62);
float nl=dot(m,sun),deep=mix(.72,1.06,smoothstep(.2,.8,a.a))*(1.-cut*.20);
// Snow glows: light that enters it comes out again a little further on.
float direct=max(nl,0.)*.98+smoothstep(-.35,.5,nl)*.16;
float graze=pow(1.-max(dot(m,v),0.),4.),gloss=pow(max(dot(reflect(-sun,m),v),0.),14.)*(.10+graze*.55);
vec3 c0=vec3(.93,.95,.98)*(sunC*direct*deep+skyC*(.52+.48*m.y)*deep)+sunC*gloss*.40;
c0*=1.+(a.b-.5)*.34+(c.b-.5)*.30*smoothstep(8.,2.,d)+rim*.10;
// Single crystals that happen to face us.
vec2 cell=vec2(s,z)*95.;float h=hash(floor(cell)),t=hash(floor(cell)+17.);
float glint=step(.985,h)*pow(max(0.,1.-abs(fract(t*7.+dot(v,vec3(9.,5.,7.)))-.5)*2.),18.)*smoothstep(.5,.2,length(fract(cell)-.5))*smoothstep(7.,1.5,d);
c0+=sunC*glint*5.*smoothstep(-.1,.3,nl);
// Loose snow the wind drags along the ground.
float w1=noise(vec2(s*.55+time*7.,z*3.2+noise(vec2(s*.4+time*3.,z))*1.6)),w2=noise(vec2(s*1.7+time*13.,z*8.));float dust=smoothstep(.56,.95,w1*.72+w2*.36)*.34;
c0=mix(c0,sunC*.26+skyC*1.0,dust);
// What lies below the clouds is lost in them.
float a1=1.-smoothstep(mist,mist-15.,p.y);if(a1<.004)discard;color=vec4(film(far(c0,d,-v)),1.)*a1;near=vec4(clamp(1./d,0.,1.)*a1,0.,0.,a1);}`

// One photograph of cloud laid out again and again, every row shifted. r: how bright, g: how thick.
const SHEET=`uniform sampler2D air;uniform vec4 bits[4];
vec2 sheet(vec2 p,float n,float soft){float row=floor(p.y);p.x+=row*.618+n*.37;int k=int(mod(row+n+floor(p.x),4.));vec4 r=k==0?bits[0]:k==1?bits[1]:k==2?bits[2]:bits[3];vec2 f=fract(p),b=smoothstep(vec2(0.),vec2(.08,.22),f)*smoothstep(vec2(0.),vec2(.08,.22),1.-f),c=textureLod(air,r.xy+f*r.zw,soft).rg;return vec2(c.r,c.g*b.x*b.y);}
`
const SKY=TONE+CAMERA+LIGHT+SHEET+`uniform sampler2D photo,photo2;uniform vec3 map,map2;uniform float time,swap,shine,from;layout(location=1) out vec4 near;
// Below the photograph lies the valley, full of the same air.
vec3 peek(sampler2D p,vec3 m,vec2 t){vec2 q=vec2(m.x+t.x*m.z,m.y-t.y*m.z*1.7778);q.y=max(q.y,.004-q.y);return mix(lin(texture(p,clamp(q,.002,.998)).rgb),fogC*.92,smoothstep(.86,1.03,q.y));}
void main(){vec2 t=vec2((uv.x*2.-1.)*tan1.x,(mid-uv.y)*2.*tan1.y);
// One light becomes another from the top of the sky down, the way night falls.
vec3 c=peek(photo,map,t);if(swap>.002)c=mix(c,peek(photo2,map2,t),smoothstep(0.,.4,swap*1.4-uv.y));vec3 v=normalize(ahead+right*t.x+vec3(0.,t.y,0.));
// Down there the clouds lie side by side and pass below us, and between them one sees deeper ones.
vec3 m=mix(map,map2,swap);float low=smoothstep(.88,1.06,m.y-t.y*m.z*1.7778);if(low>.01&&v.y<-.05){float d=31./-v.y;vec2 q=(eye.xz+vec2(from,0.)+v.xz*d),a=sheet(q/vec2(52.,27.)+.15,2.,2.4),b=sheet(q/vec2(37.,19.)+vec2(.4,.8),3.,2.4);
float th=1.-(1.-a.g)*(1.-b.g),br=(a.r*a.g+b.r*b.g*(1.-a.g))/max(th,.05);c=mix(c,lin(film(far((sunC*(.05+.24*br*br)+skyC*(.80+.34*br)),d*.40,v)))*.95,th*low*.9);
d=16./-v.y;q=(eye.xz+vec2(from,0.)+v.xz*d);a=sheet(q/vec2(34.,17.)+.3,0.,1.5);b=sheet(q/vec2(25.,12.)+vec2(.7,.55),1.,1.5);
th=1.-(1.-a.g)*(1.-b.g);br=(a.r*a.g+b.r*b.g*(1.-a.g))/max(th,.05);c=mix(c,lin(film(far((sunC*(.12+.40*br*br)+skyC*(1.05+.35*br)),d*.42,v))),th*low*.92);}
float g=max(dot(v,sun),0.);c+=sunC*(pow(g,40.)*.22+pow(g,7.)*.055)*shine;
color=vec4(pow(c,vec3(.4545)),1.);near=vec4(0.,0.,0.,1.);}`

// Trees, rocks, clouds: photographs that always face the camera.
const CARD_TOP=HEAD+CAMERA+`layout(location=0) in vec2 at;layout(location=1) in vec4 where;layout(location=2) in vec4 part;layout(location=3) in vec4 how;uniform vec2 roll;out vec2 uv,e;out vec4 k;out vec3 w;
// roll: how far a card is turned around its middle, as (cosine, sine).
void main(){e=at;vec2 q=vec2((at.x-.5)*how.x,.5-at.y)*where.w;q=vec2(q.x*roll.x-q.y*roll.y,q.x*roll.y+q.y*roll.x);w=vec3(where.x,where.y+where.w*.5+q.y,where.z)+right*q.x;uv=part.xy+vec2(at.x,at.y)*part.zw;k=how;gl_Position=place(w);}`
const CARD=TONE+CAMERA+LIGHT+`uniform sampler2D cut;uniform float mist;in vec4 k;in vec3 w;layout(location=1) out vec4 near;
void main(){vec4 c=texture(cut,uv);c.a*=1.-smoothstep(mist,mist-11.,w.y);if(c.a<.01)discard;vec3 q=w-eye;float d=length(q);
vec3 l=lin(c.rgb)*(sunC*.36+skyC*.95)*k.y;color=vec4(film(far(l,d*k.z,q/d)),1.)*c.a;near=vec4(clamp(1./d,0.,1.)*c.a,0.,0.,c.a);}`
const PUFF=TONE+CAMERA+LIGHT+`uniform sampler2D air;uniform vec4 keep;in vec4 k;in vec3 w;in vec2 e;layout(location=1) out vec4 near;
// A cloud lies wide and thins out as a whole. Powder is as high as it is wide, ends softly
// all around and comes apart where it is thin and dark. Where its grains fly alone, each of
// them stays solid and shrinks away: half-clear ones would look like drops of water.
void main(){bool cloud=k.x>2.2;vec2 c=texture(air,uv).rg,m=cloud?vec2(.05,.09):vec2(.2),b=smoothstep(vec2(0.),m,e)*smoothstep(vec2(0.),m,1.-e);
vec3 q=w-eye;float d=length(q),t=b.x*b.y*k.w;
// What floats nearer to the camera hides whatever lies behind it on the same line of sight. I stand at z = 0.
if(k.z>.2&&q.z<-.05){vec2 f=eye.xy-q.xy*(eye.z/q.z);t*=smoothstep(0.,.3,max(abs(f.x-keep.x)-keep.y,max(keep.z-f.y,f.y-keep.w)));}float a=c.g*t;if(!cloud){float cut=(1.-t)*.5,lod=log2(float(textureSize(air,0).x)/256.);vec2 s=textureLod(air,uv,lod).rg;
float body=s.g*(.35+.65*smoothstep(.55,.95,s.r)),thin=c.g*smoothstep(cut*1.5-.25,cut*1.5+.35,body)*min(1.,t*1.5);a=mix(smoothstep(cut,cut+.5,c.g)*smoothstep(0.,.22,t),thin,smoothstep(.12,.45,textureLod(air,uv,lod+1.).g));}c.g*=b.x*b.y;if(a<.004)discard;
vec3 l=(sunC*(.12+.40*c.r*c.r)+skyC*(1.05+.35*c.r))*k.y;l+=sunC*pow(max(dot(q/d,sun),0.),5.)*.5*(1.-c.g*.6);color=vec4(film(far(l,d*k.z,q/d)),1.)*a;near=vec4(clamp(1./d,0.,1.)*a,0.,0.,a);}`

// The world rushes past while the camera travels with the rider. Whatever is near
// smears along its own path, exactly as far as a shutter would let it.
const SMEAR=TONE+`uniform sampler2D world,near,wide;uniform vec3 drift;uniform vec2 tan1;uniform float mid,time,glow;uniform vec3 sunC;uniform vec2 sunAt;
vec2 path(vec2 at,float e){vec2 t=vec2((at.x*2.-1.)*tan1.x,(mid-at.y)*2.*tan1.y);vec2 m=(drift.xy-t*drift.z)*e;return vec2(m.x/tan1.x,-m.y/tan1.y)*.5;}
void main(){float e0=texture(near,uv).r,e=e0;for(int i=1;i<4;i++){float o=float(i*i)*.011;e=max(e,max(texture(near,uv+vec2(o,0.)).r,texture(near,uv-vec2(o,0.)).r));}
vec2 v=path(uv,e);float l=length(v);v*=min(1.,.16/max(l,1e-5));vec3 c0=texture(world,uv).rgb,c=c0;
// Where a tree ends, a point holds half tree and half sky. What shows behind it is the farthest
// of its neighbours: its own colour would stay behind as a hairline around the smeared tree.
// What hardly smears, like a cloud far away, keeps the edge it has.
// A look taken inside a branch has to name how coarse a picture it wants. Left to itself, the chip
// of a phone asks neighbours that never came in here, and dotted lines run along every edge.
if(l>.0012){float mine=l*e0/e,rough=log2(max(length(v*vec2(textureSize(world,0)))*.42/14.,1.));if(mine>.004){vec2 px=3./vec2(textureSize(near,0));vec3 own=c0;float back=e0;for(int i=0;i<4;i++){vec2 at=uv+px*(i<2?vec2(i*2-1,0):vec2(0,i*2-5));float n=texture(near,at).r;if(n<back){back=n;c0=textureLod(world,at,0.).rgb;}}c0=mix(own,c0,smoothstep(.004,.012,mine));}
float j=hash(gl_FragCoord.xy+time*61.)-.5;c=vec3(0.);for(int i=0;i<14;i++){float t=(float(i)+.5+j)/14.-.5;vec2 at=clamp(uv+v*t,.001,.999);float n=max(texture(near,at).r,e0),r=smoothstep(abs(t)*e*.9,abs(t)*e*1.1+.0005,n+.0004);c+=mix(c0,textureLod(world,at,rough).rgb,r);}c/=14.;}
vec3 b=textureLod(wide,uv,4.).rgb*.45+textureLod(wide,uv,5.5).rgb*.35+textureLod(wide,uv,7.).rgb*.2;c=1.-(1.-c)*(1.-max(b-.62,0.)*glow);
vec2 q=(uv-sunAt);c+=sunC*.035*exp(-dot(q,q)*2.2);
color=vec4(c,1.);}`

// The inside of a snow cloud, streaming past: the same photographs, tiled with every row
// shifted, on three depths. The thicker it gets, the brighter.
const VEIL=TONE+SHEET+`uniform float much,time,wide;uniform vec3 sunC,skyC;
void main(){vec2 p=vec2((uv.x-.5)*wide,uv.y);float open=1.,l=0.;
for(int i=0;i<3;i++){float n=float(i),h=1.55-n*.45;for(int j=0;j<2;j++){float m=float(j);vec2 c=sheet(vec2(p.x/(4.9*h)+time*(1.15-n*.32)+m*.5,(p.y+n*.23)/h+m*.5),n*2.+m,2.2-n*.6);float a=c.g*(.62+n*.1);l+=open*a*c.r;open*=1.-a;}}
// Where no cloud happens to be, it is as bright as the clouds around it, not a dark hole.
float full=1.-open;l=(l+.08*.66)/(full+.08);float a=clamp(much*1.25+(full-.55)*much*(1.-much)*3.4,0.,1.);
vec3 c=film((skyC*1.6+sunC*.52)*(.45+l*.95));color=vec4(mix(c,vec3(.80,.87,.96)*(.80+l*.27),much*much*.72),1.)*a;}`

const LINES=(()=>{const a=[];for(let x=-14;x<30;x+=.25)a.push(x);for(let x=30;x<60;x+=.5)a.push(x);for(let x=60;x<120;x+=1)a.push(x);for(let x=120;x<=420;x+=4)a.push(x);return a})()
const SIDES=[-70,-48,-34,-25,-18.5,-14,-11,-9,-7.5,-6.4,-5.5,-4.8,-4.2,-3.7,-3.2,-2.8,-2.4,-2,-1.7,-1.4,-1.1,-.85,-.6,-.4,-.2,0,.2,.4,.6,.85,1.1,1.4,1.7,2,2.3,2.6,3,3.4,3.8,4.3,5,6,8]
const CARDS=400,OPEN=[0,-99,0,0]

// A very wide screen sees a little less of the photograph's height, never past its sides.
const fit=([x,y,k],v)=>{const z=Math.min(k,.497/v.tan1[0]),r=z*v.tan1[0];return [Math.min(1-r-.002,Math.max(r+.002,x)),y,z]}

export class Land {
  constructor(gpu,art){
    this.gpu=gpu;this.art=art;const gl=gpu.gl;this.bits=[0,1,2,4].flatMap(i=>art.at.air['cloud'+i].slice(0,4))
    this.sky=gpu.program(SKY);this.snow=gpu.program(SNOW,SNOW_TOP);this.card=gpu.program(CARD,CARD_TOP);this.puff=gpu.program(PUFF,CARD_TOP);this.smear=gpu.program(SMEAR);this.veil=gpu.program(VEIL)
    const vao=()=>{const v=gl.createVertexArray();gl.bindVertexArray(v);return v},buffer=(kind,data,use)=>{const b=gl.createBuffer();gl.bindBuffer(kind,b);gl.bufferData(kind,data,use??gl.STATIC_DRAW);return b}
    // The snow: a net of lines across the ridge, far ones first.
    const W=SIDES.length,net=new Float32Array(LINES.length*W*2),index=[];LINES.forEach((x,i)=>SIDES.forEach((z,j)=>net.set([x,z],(i*W+j)*2)))
    for(let i=0;i<LINES.length-1;i++)for(let j=0;j<W-1;j++){const a=i*W+j;index.push(a,a+W,a+1,a+1,a+W,a+W+1)}
    this.net={v:vao(),n:index.length};buffer(gl.ARRAY_BUFFER,net);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(index));gl.bindVertexArray(null)
    this.flock={v:vao(),data:new Float32Array(CARDS*12)};gl.bindBuffer(gl.ARRAY_BUFFER,gpu.quad)
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);this.flock.b=buffer(gl.ARRAY_BUFFER,this.flock.data,gl.DYNAMIC_DRAW)
    for(let i=1;i<4;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,(i-1)*16);gl.vertexAttribDivisor(i,1)}
    gl.bindVertexArray(null)
    this.ridge=gpu.texture(2048,4,{format:'RGBA32F',near:true});this.trail=gpu.texture(1024,1,{near:true});this.marks=new Uint8Array(4096)
  }
  // One number for every quarter metre of the way, four of them each time.
  shape(rows){const gl=this.gpu.gl;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.ridge.id);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,2048,4,gl.RGBA,gl.FLOAT,rows);this.gpu.pin(this.ridge)}
  size(w,h){
    const gpu=this.gpu,gl=gpu.gl;if(this.w===w&&this.h===h)return
    for(const t of [this.world,this.near])if(t){gl.deleteTexture(t.id);gpu.made.splice(gpu.made.indexOf(t),1)}
    for(const r of this.raw||[])gl.deleteRenderbuffer(r)
    this.w=w;this.h=h;this.world=gpu.texture(w,h,{mips:true});this.near=gpu.texture(w,h)
    this.many??=gl.createFramebuffer();this.one??=gl.createFramebuffer();const n=Math.min(4,gl.getParameter(gl.MAX_SAMPLES))
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.many);this.raw=[[gl.RGBA8,gl.COLOR_ATTACHMENT0],[gl.RGBA8,gl.COLOR_ATTACHMENT1],[gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT]].map(([kind,at])=>{const r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,kind,w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,at,gl.RENDERBUFFER,r);return r})
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
  // look: the light of this place. cards: what stands here, far ones first.
  // mist: everything lower than this sinks into the clouds.
  draw({view,look,from,time=0,cards=[],puffs=[],drift=[0,0,0],mist=-1e4}){
    const {gpu,art}=this,gl=gpu.gl,{w,h}=this
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.many);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);gl.viewport(0,0,w,h)
    gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.disable(gl.BLEND);gl.colorMask(true,true,true,true);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT)
    const cam={eye:view.eye,right:view.right,ahead:view.ahead,tan1:view.tan1,mid:view.mid,flip:-1,roll:[1,0]},light={sun:look.sun,sunC:look.sunC,skyC:look.skyC,fogC:look.fogC,haze:look.haze}
    gl.depthMask(false);gl.disable(gl.DEPTH_TEST);let n=gpu.set(this.sky,{...cam,...light,photo:art[look.photo],map:fit(look.map,view),photo2:art[look.photo2||look.photo],map2:fit(look.map2||look.map,view),swap:look.swap||0,shine:look.shine??1,time,from,air:art.air,bits:this.bits,box:[0,0,1,1],turn:[0,1]});gl.bindVertexArray(gpu.vao);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gpu.rest(n)
    gl.depthMask(true);gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    const base=Math.floor(from/4)*4;n=gpu.set(this.snow,{...cam,...light,ridge:this.ridge,grain:art.grain,trail:this.trail,base,from,time,mist});gl.bindVertexArray(this.net.v);gl.drawElements(gl.TRIANGLES,this.net.n,gl.UNSIGNED_SHORT,0);gpu.rest(n)
    gl.depthMask(false)
    this.stand(this.card,{...cam,...light,cut:art.cut,mist},cards);this.stand(this.puff,{...cam,...light,air:art.air,keep:OPEN},puffs)
    gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true)
    // Four looks at every point become one.
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,this.many);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,this.one)
    for(const [i,t] of [this.world,this.near].entries()){gl.readBuffer(gl.COLOR_ATTACHMENT0+i);gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.id,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0]);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST)}
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);gpu.mips(this.world)
    this.last={view,look,drift,time}
  }
  // list: [x, y, z, height, part of the picture (4), width for its height, light, haze, thickness]
  stand(program,values,list){
    if(!list.length)return;const {gpu}=this,gl=gpu.gl,count=Math.min(CARDS,list.length);for(let i=0;i<count;i++)this.flock.data.set(list[i],i*12)
    const n=gpu.set(program,values);gl.bindVertexArray(this.flock.v);gl.bindBuffer(gl.ARRAY_BUFFER,this.flock.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.flock.data.subarray(0,count*12));gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);gl.bindVertexArray(null);gpu.rest(n)
  }
  // Powder between the rider and the camera, and all the flakes. Goes straight onto the picture, but
  // not over `keep`. Smeared with the world, so small a thing as a flake would only keep its edge, a ring.
  // What is mine, like the cloud I ride or the snow on my head, has a haze below .2 and stays.
  // flakes: they only ever add light. A dark one on a white letter would look like a hole.
  front(to,{view,look,turn=0,keep=OPEN},puffs,flakes=[]){
    if(!puffs.length&&!flakes.length)return;const {gpu}=this,gl=gpu.gl
    if(to){gl.bindFramebuffer(gl.FRAMEBUFFER,gpu.frame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,to.id,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,null,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0]);gl.viewport(0,0,to.w,to.h)}
    else{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,gpu.canvas.width,gpu.canvas.height)}
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    const how={eye:view.eye,right:view.right,ahead:view.ahead,tan1:view.tan1,mid:view.mid,flip:to?-1:1,roll:[Math.cos(turn),Math.sin(turn)],sun:look.sun,sunC:look.sunC,skyC:look.skyC,fogC:look.fogC,haze:look.haze,air:this.art.air,keep}
    this.stand(this.puff,how,puffs);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_COLOR);this.stand(this.puff,how,flakes);gl.disable(gl.BLEND)
  }
  cloud(to,look,much,time){if(much>.004)this.gpu.draw(this.veil,to,{air:this.art.air,bits:this.bits,much,time:time%97,wide:(to?to.w/to.h:this.gpu.canvas.width/this.gpu.canvas.height),sunC:look.sunC,skyC:look.skyC},{over:true})}
  // Remembers where the board pressed the snow down. Four marks on every metre.
  mark(a,b,deep){
    const gl=this.gpu.gl;for(let i=Math.floor(a*4);i<=Math.floor(b*4);i++)this.marks.set([deep*255,128,0,255],(i&1023)*4)
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.trail.id);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,1024,1,gl.RGBA,gl.UNSIGNED_BYTE,this.marks)
  }
  // Puts the world on the screen, smeared by speed.
  show(to=null,view){
    const {view:v,look,drift,time}=this.last,sun=look.sun,d=sun[0]*v.ahead[0]+sun[2]*v.ahead[2],x=sun[0]*v.right[0]+sun[2]*v.right[2]
    this.gpu.draw(this.smear,to,{world:this.world,near:this.near,wide:this.world,drift,tan1:v.tan1,mid:v.mid,time:time%7,glow:look.glow??1.2,sunC:look.sunC,sunAt:[.5+x/Math.max(d,.05)/v.tan1[0]/2,v.mid-sun[1]/Math.max(d,.05)/v.tan1[1]/2]},{view})
  }
  free(){const gl=this.gpu.gl;for(const r of this.raw||[])gl.deleteRenderbuffer(r);gl.deleteFramebuffer(this.many);gl.deleteFramebuffer(this.one)}
}
