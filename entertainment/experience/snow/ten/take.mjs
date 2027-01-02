// A few seconds of the cut-out person, kept in graphics memory and nowhere else.
// Brightness and outline at full size, colour at a quarter: the eye cannot tell,
// and ten people fit into a phone.
const FROM='uniform sampler2D cut;uniform vec4 from;uniform vec2 px;vec4 pick(){vec2 p=from.xy+uv*from.zw;return .25*(texture(cut,p+px*vec2(.35,.35))+texture(cut,p+px*vec2(-.35,.35))+texture(cut,p+px*vec2(.35,-.35))+texture(cut,p-px*vec2(.35,.35)));}'
const LIGHT=FROM+'void main(){vec4 c=pick();color=vec4(dot(c.rgb,vec3(.299,.587,.114)),c.a,0.,1.);}'
const TINT=FROM+'void main(){vec4 c=pick();float y=dot(c.rgb,vec3(.299,.587,.114));color=vec4((c.b-y)*.564+.5,(c.r-y)*.713+.5,0.,1.);}'
// Every graphics chip takes this many pictures in one stack.
const STACK=256,SPARE=3

export class Take {
  static programs(gpu){return gpu.take??={light:gpu.program(LIGHT),tint:gpu.program(TINT)}}
  // long: how many seconds have to fit in. fps: how many pictures there is room for in each of them.
  constructor(gpu,{w=256,h=512,long=2,fps=24}={}){
    this.gpu=gpu;this.w=w;this.h=h;this.fps=fps;this.size=Math.ceil(long*fps)+SPARE;this.list=[];this.head=0;this.stacks=[];this.credit=SPARE-.5
  }
  // The stack a picture goes to. It is made when the first one comes.
  stack(i){return this.stacks[i]??={ya:this.gpu.texture(this.w,this.h,{format:'RG8',layers:Math.min(STACK,this.size-i*STACK)}),cc:this.gpu.texture(this.w>>1,this.h>>1,{format:'RG8',layers:Math.min(STACK,this.size-i*STACK)})}}
  // body: what `read` gave for this very picture. beat: when it was danced. t: the same in seconds.
  // Cameras run at all speeds. Pictures are taken as evenly as there is room for them, so that
  // the first one is still there when the last one comes. Gives back what was kept, or nothing.
  offer(cut,body,beat,t,more){
    this.credit=Math.min(SPARE-.5,this.credit+Math.max(0,t-(this.then??t))*this.fps);this.then=Math.max(t,this.then??t)
    if(this.credit<1||beat<this.list[this.list.length-1]?.beat)return null
    this.credit--;return this.keep(cut,body,beat,more)
  }
  keep(cut,body,beat,more){
    const p=Take.programs(this.gpu),slot=this.head++%this.size,layer=slot%STACK,{ya,cc}=this.stack(Math.floor(slot/STACK)),px=[1/this.w*body.box[2],1/this.h*body.box[3]]
    this.gpu.draw(p.light,[ya,layer],{cut,from:body.box,px});this.gpu.draw(p.tint,[cc,layer],{cut,from:body.box,px:[px[0]*2,px[1]*2]})
    const f={ya,cc,layer,beat,box:body.box,x:body.x,y:body.y,eye:body.eye,chin:body.chin,tall:body.tall,full:body.full,top:body.top,whole:body.whole,torn:body.torn,fog:body.fog,near:body.near,base:body.base,...more}
    this.list.push(f);if(this.list.length>this.size)this.list.shift();return f
  }
  // The picture danced closest to this beat, if there is one no further than `far` from it.
  at(beat,far=Infinity){
    const l=this.list;if(!l.length)return null
    let a=0,b=l.length-1;while(a<b){const m=(a+b)>>1;if(l[m].beat<beat)a=m+1;else b=m}
    const f=a&&Math.abs(l[a-1].beat-beat)<=Math.abs(l[a].beat-beat)?l[a-1]:l[a];return Math.abs(f.beat-beat)<=far?f:null
  }
  // For how many of the beats up to `end` somebody was to be seen. A slow phone looks less
  // often, but it sees them for just as long.
  seen(end,gap=.8){const l=this.list;return l.reduce((sum,f,i)=>sum+Math.max(0,Math.min(gap,(l[i+1]?.beat??end)-f.beat)),0)}
}
