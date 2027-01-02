// My room as a stage set: the back wall and the floor are the camera's own picture,
// stood up in the snow. The wall falls away behind me, and the mountain was there all along.
import {CAMERA,TONE} from './land.mjs'
const TOP=`#version 300 es
precision highp float;
`+CAMERA+`layout(location=0) in vec2 at;uniform vec4 wall;uniform vec2 shape;uniform float part;uniform vec3 gone;out vec3 p0;
// wall: left, right, how far behind the feet, how high. shape: how far it has fallen, where the floor ends in front.
void main(){p0=part>.5?vec3(mix(wall.x,wall.y,at.x),at.y*wall.w,wall.z):vec3(mix(wall.x,wall.y,at.x),0.,mix(wall.z-.03,shape.y,at.y));
vec3 p=part>.5?vec3(p0.x,p0.y*cos(shape.x),wall.z-p0.y*sin(shape.x)):p0;gl_Position=place(p-gone);}`
const BODY=TONE+`uniform sampler2D room;uniform vec4 win;uniform vec3 eye0;uniform vec2 tan0;uniform float mid0,part,time,fade,dim;uniform vec2 shape;uniform vec3 snow;uniform vec4 wall,soles[2];uniform vec3 press;in vec3 p0;
void main(){float d=eye0.z-p0.z;vec2 u=vec2(.5+(p0.x-eye0.x)/d/tan0.x*.5,mid0-(p0.y-eye0.y)/d/tan0.y*.5),q=win.xy+u*win.zw,w=fwidth(q)*1.3;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)discard;
vec3 c=texture(room,vec2(1.-q.x,q.y)).rgb;float a=1.,under=0.;
// A clean edge once the wall has let go.
if(shape.x>.001){vec2 o=clamp(q/w,0.,1.)*clamp((1.-q)/w,0.,1.);a=o.x*(part>.5?o.y:1.);}
if(part<.5){
// Snow comes up through the floor, first around the feet.
float n=noise(p0.xz*2.1)*.62+noise(p0.xz*6.3)*.28+noise(p0.xz*19.)*.10,r=distance(p0.xz,snow.xy)+(n-.5)*1.1,R=snow.z-.62;a*=smoothstep(R-.10,R+.06,r);
// The room goes dark and cold, and what comes up is bright.
c*=mix(vec3(1.),vec3(.40,.50,.68),dim);float rim=smoothstep(R+.75,R+.02,r)*smoothstep(0.,.3,snow.z);c=mix(c,vec3(.86,.92,1.)*(.70+.40*n),rim*rim*.9);
// Where my feet stand they press a little shade into it. press: how much, the picture's width for its height, how far.
if(press.x>.01){vec2 k=vec2(press.y,1.),f=vec2(1.-q.x,q.y)*k;for(int i=0;i<2;i++){vec2 h=soles[i].xy*k,t=soles[i].zw*k-h;under=max(under,smoothstep(press.z,0.,length((f-h-t*clamp(dot(f-h,t)/max(dot(t,t),1e-6),0.,1.))*vec2(1.,1.8))));}under*=under*press.x*.7*(1.-a*(1.-rim));}
}else{
// It drifts against the foot of the wall.
float come=smoothstep(0.,1.3,snow.z-.62-distance(p0.xz,snow.xy)),pile=(.04+noise(vec2(p0.x*1.1+3.,2.))*.20+noise(vec2(p0.x*4.3,7.))*.05)*come;a*=mix(1.,smoothstep(pile-.012,pile+.02,p0.y),step(.01,come));
float n=noise(p0.xy*2.4)*.6+noise(p0.xy*7.)*.4;c*=mix(vec3(1.),vec3(.40,.50,.68),dim*(1.-.5*smoothstep(0.,.5,shape.x)));
// Lying in the snow it is soon covered.
c*=mix(1.,.55,smoothstep(.1,1.2,shape.x));a*=1.-smoothstep(.55,.95,n*.5+smoothstep(1.35,1.57,shape.x)*.75)*step(1.2,shape.x);
}
color=vec4(mix(c*a,vec3(.40,.48,.62),under),mix(a,1.,under))*fade;}`
// Behind me nobody has ever seen the wall. What stands left and right of me on the same
// height goes on behind my back: walls, skirting boards and floors run sideways.
// What is remembered may be a little lighter or darker than the camera is right now (`gain`). The room must not change as it lets go.
const NOW=`uniform sampler2D plate,gain;vec4 now(vec2 at){vec4 p=texture(plate,at),g=textureLod(gain,vec2(.5),6.);return vec4(clamp(p.rgb*(g.a>.02?g.rgb/g.a*2.:vec3(1.)),0.,1.),p.a);}`
const SOFT=NOW+`void main(){vec4 p=now(uv);float k=smoothstep(.08,.3,p.a);color=vec4(p.rgb*k,k);}`
const FILL=NOW+`uniform sampler2D soft;
// The first spot on that side that has been seen for long enough, read a little softly and then found exactly:
// a speckled edge, or what a coarse step leaves over, would come back as a comb all along the wall.
float seen(float x){return textureLod(soft,vec2(x,uv.y),2.2).a;}
vec4 side(float d){float a=uv.x;for(int i=1;i<56;i++){float x=uv.x+d*float(i)*.0125;if(x<0.||x>1.)break;if(seen(x)>.9){
for(int n=0;n<6;n++){float m=(a+x)*.5;if(seen(m)>.9)x=m;else a=m;}
vec4 c=textureLod(soft,vec2(clamp(x+d*.015,.004,.996),uv.y),2.2);if(c.a>.5)return vec4(c.rgb/c.a,abs(x-uv.x)/.0125+.5);x=uv.x+d*float(i)*.0125;}a=x;}return vec4(0.);}
// Somebody who steps aside bit by bit leaves an edge at every stop. Seen from a little further off they are one soft one.
void main(){vec4 p=now(uv),z=vec4(0.);float w=1.,k=smoothstep(.5,.95,textureLod(soft,uv,2.).a)*smoothstep(.02,.06,p.a);if(k>.99){color=vec4(p.rgb,1.);return;}
for(int i=0;i<8;i++){vec4 s=textureLod(soft,uv,float(i)+.5);z+=s*w;if(z.a>.7)break;w*=1.5;}vec3 c=z.rgb/max(z.a,.01);
vec4 l=side(-1.),r=side(1.);if(l.a>0.&&r.a>0.)c=mix(l.rgb,r.rgb,smoothstep(0.,1.,l.a/(l.a+r.a)));else if(l.a+r.a>0.)c=l.rgb+r.rgb;
color=vec4(mix(c,p.rgb,k),1.);}`

const NONE=[0,0,0,0,0,0,0,0]
export class Room {
  constructor(gpu,w,h){this.gpu=gpu;this.body=gpu.program(BODY,TOP);this.soft=gpu.program(SOFT);this.fill=gpu.program(FILL);this.small=gpu.texture(256,256,{mips:true});this.empty=gpu.texture(w,h);this.behind=1.75}
  // Keeps the room as it is without me.
  keep({plate,gain}){const seen={plate:plate.now,gain};this.gpu.draw(this.soft,this.small,seen);this.gpu.mips(this.small);this.gpu.draw(this.fill,this.empty,{...seen,soft:this.small})}
  // view0: the camera that sees the room exactly as the mirror does. win: which part of the
  // mirrored picture that is. fallen: 0 stands, 1 lies. snow: how far it has spread, in metres.
  // soles: from heel to toe, for both feet, in parts of the picture; press: how much they show in the snow.
  draw(to,{view,view0,win,picture,fallen=0,snow=0,gone=[0,0,0],feet=[0,0],fade=1,dim=0,time=0,soles=null,press=0,wide=1,tall=.8}){
    const {gpu}=this,gl=gpu.gl,e=view0.eye,d=e[2]+this.behind,u=q=>e[0]+((q-win[0])/win[2]*2-1)*view0.tan1[0]*d,top=e[1]+(view0.mid+win[1]/win[3])*2*view0.tan1[1]*d
    const front=e[2]-e[1]/Math.max(.05,((1-win[1])/win[3]-view0.mid)*2*view0.tan1[1])*.94,wall=[u(0),u(1),-this.behind,Math.max(.5,top)],shape=[fallen*Math.PI/2,front]
    if(to){gl.bindFramebuffer(gl.FRAMEBUFFER,gpu.frame);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,to.id,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,null,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0]);gl.viewport(0,0,to.w,to.h)}
    else{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,gpu.canvas.width,gpu.canvas.height)}
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    for(const part of [0,1]){
      const n=gpu.set(this.body,{eye:view.eye,right:view.right,ahead:view.ahead,tan1:view.tan1,mid:view.mid,flip:to?-1:1,room:picture,win,eye0:e,tan0:view0.tan1,mid0:view0.mid,part,time:time%97,fade,dim,shape,snow:[feet[0],feet[1],snow],wall,gone,soles:soles||NONE,press:[soles?press:0,wide,tall*.075]})
      gl.bindVertexArray(gpu.vao);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.bindVertexArray(null);gpu.rest(n)
    }
    gl.disable(gl.BLEND)
  }
}
