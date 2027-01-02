// How bright and how warm my room is, told from my face. The lamp at home stays the same while
// I duck and jump, so this follows slowly: a white jumper that comes into sight does not
// darken the face above it, and a face alone above the clouds does not flare up.
import {clamp} from './view.mjs'
const ramp=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)},light=c=>c[0]*.3+c[1]*.59+c[2]*.11
// Left: everything of me. Right: twelve places between the eyes and the mouth, where there is only skin.
const ASK=`uniform sampler2D small;uniform vec4 eyes,lips;uniform float fine;void main(){if(uv.x<.5){vec4 c=textureLod(small,vec2(.5),9.);color=vec4(c.rgb/max(c.a,.004),c.a);return;}
vec4 s=vec4(0.);float n=0.;for(int i=0;i<4;i++)for(int k=0;k<3;k++){float a=float(i)/3.;vec4 c=textureLod(small,mix(mix(eyes.xy,eyes.zw,a),mix(lips.xy,lips.zw,a),.25+float(k)*.25),fine);float w=step(.9,c.a);s+=vec4(c.rgb/max(c.a,.004),1.)*w;}color=vec4(s.rgb/max(s.a,1.),s.a/12.);}`

// all, skin: colours as light, {c:[r,g,b], seen:0..1}. dt: seconds since the last look.
export function learn(was,all,skin,dt){
  const y=light(all.c),near=(a,b,slow)=>a+(b-a)*(1-Math.exp(-dt/slow)),m={...was}
  if(all.seen>.02){
    // White clothes that duck out of sight are still there.
    m.all=was.all===undefined?y:near(was.all,y,y>was.all?.8:25);const t=all.c.map(v=>clamp(v/Math.max(y,.002),.3,3));m.tone=was.tone?was.tone.map((v,i)=>near(v,t[i],3)):t
  }
  // The first looks count alike, then each new one changes little.
  if(skin.seen>.6){m.n=(was.n||0)+1;m.skin=(was.skin||0)+(light(skin.c)-(was.skin||0))*Math.max(1/m.n,1-Math.exp(-dt/3))}
  return m
}
// What to do with the camera picture. gain: how much brighter it gets. night: 1 where the clothes and
// the face are both next to black. There the room itself is dark, and the mountain lights me all the more.
// pale: in the very dark a camera makes its colours up. As by moonlight, only light and shade are left then.
export function mood({all,skin,tone}){
  if(all===undefined&&skin===undefined)return {gain:2.3,night:0,pale:0,tone:[1,1,1]}
  const a=all??skin,known=skin!==undefined,night=known?ramp(a,.10,.03)*ramp(skin,.034,.012):ramp(a,.02,.006)
  // A dark face above a white shirt stays the dark face it is.
  const y=known?Math.max(skin*.4,a*.22):a;return {gain:clamp(.17/Math.max(y,.004),.5,3+9*night),night,pale:.85*night*(known?ramp(skin,.0075,.0035):ramp(a,.006,.002)),tone:tone||[1,1,1]}
}
// The face as seen from the front: how far apart the eyes are, against the way down to the mouth.
export function facing(j,wide){
  const [l,r,a,b]=[j[2],j[5],j[9],j[10]],e=[(l.x-r.x)*wide,l.y-r.y],m=[((a.x+b.x)-(l.x+r.x))*wide/2,((a.y+b.y)-(l.y+r.y))/2],d=Math.hypot(...m);return d>.004?{turned:(e[0]*m[1]-e[1]*m[0])/(d*d),d}:{turned:0,d}
}

export class Mood {
  constructor(gpu){this.gpu=gpu;this.glance=gpu.program(ASK);this.tile=gpu.texture(2,1);this.told={};this.now=mood({});this.bytes=new Uint8Array(8)}
  // small: me and nothing else, as large as `box`. t: seconds. The answer comes a few pictures later; nobody waits for it.
  ask(small,body,wide,t=performance.now()/1000){
    this.hear();if(this.wait||t-(this.asked??-9)<.12)return
    const {gpu}=this,gl=gpu.gl,[x,y,w,h]=body.box,j=body.joints,at=i=>[(j[i].x-x)/w,(j[i].y-y)/h],f=facing(j,wide)
    gpu.draw(this.glance,this.tile,{small,eyes:[...at(5),...at(2)],lips:[...at(10),...at(9)],fine:clamp(Math.log2(Math.max(1,f.d/h*small.h/4)),0,6)})
    // A new buffer each time. One that is written again makes the browser stop and wait for the chip.
    this.pack=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,this.pack);gl.bufferData(gl.PIXEL_PACK_BUFFER,8,gl.STREAM_READ);gl.readPixels(0,0,2,1,gl.RGBA,gl.UNSIGNED_BYTE,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
    this.wait=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);this.front=f.turned>.4;this.dt=clamp(t-(this.asked??t),0,1);this.asked=t
  }
  hear(){
    if(!this.wait)return;const gl=this.gpu.gl,s=gl.clientWaitSync(this.wait,0,0);if(s===gl.TIMEOUT_EXPIRED)return
    gl.deleteSync(this.wait);this.wait=null;if(s===gl.WAIT_FAILED)return gl.deleteBuffer(this.pack)
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,this.pack);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,this.bytes);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.deleteBuffer(this.pack)
    const c=[...this.bytes].map(v=>v/255),part=i=>({c:c.slice(i,i+3).map(v=>v**2.2),seen:c[i+3]}),skin=part(4);if(!this.front)skin.seen=0
    this.now=mood(this.told=learn(this.told,part(0),skin,this.dt))
  }
}
