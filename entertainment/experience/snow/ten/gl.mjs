// The few WebGL2 pieces every pass here needs. The pose network draws in the same
// context, so nothing may be assumed about its state: each pass sets all it uses.
const corner=`#version 300 es
in vec2 at;out vec2 uv;uniform vec4 box;uniform vec2 turn;
void main(){vec2 p=box.xy+at*box.zw;uv=mix(at,p,turn.x);gl_Position=vec4(p*2.-1.,0.,1.);if(turn.y<0.)gl_Position.y*=-1.;}`
const POINT='uniform sampler2D pic;void main(){color=texture(pic,uv);}'

// How long the chip itself is at work on one of our pictures, in ms. It also works for other programs,
// and while it does our picture waits: so the quickest pictures count at once, the slow ones only if they keep coming.
// Not every browser tells. Then it stays Infinity.
export class Clock {
  constructor(gl){this.gl=gl;this.how=gl.getExtension('EXT_disjoint_timer_query_webgl2');this.ms=Infinity}
  begin(){
    const {gl,how,asked}=this;if(!how)return
    if(asked){
      if(!gl.getQueryParameter(asked,gl.QUERY_RESULT_AVAILABLE))return
      const ms=gl.getQueryParameter(asked,gl.QUERY_RESULT)/1e6;if(ms>0&&!gl.getParameter(how.GPU_DISJOINT_EXT))this.ms=Math.min(ms,this.ms*1.04+.04)
      gl.deleteQuery(asked)
    }
    gl.beginQuery(how.TIME_ELAPSED_EXT,this.asked=gl.createQuery());this.on=true
  }
  end(){if(this.on){this.on=false;this.gl.endQuery(this.how.TIME_ELAPSED_EXT)}}
}

export class Gpu {
  constructor(canvas){
    const gl=canvas.getContext('webgl2',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:false,powerPreference:'high-performance',desynchronized:false})
    if(!gl)throw Error('webgl2')
    this.gl=gl;this.canvas=canvas
    // Only `resize` changes the screen. The pose library would set it to the size of the
    // camera picture on every frame, which empties the mirror and builds it anew.
    const real=k=>Object.getOwnPropertyDescriptor(Object.getPrototypeOf(canvas),k),was={width:real('width'),height:real('height')}
    for(const k in was)Object.defineProperty(canvas,k,{configurable:true,get:()=>was[k].get.call(canvas),set(){}})
    this.resize=(w,h)=>{if(canvas.width!==w)was.width.set.call(canvas,w);if(canvas.height!==h)was.height.set.call(canvas,h)}
    this.quad=gl.createBuffer();this.vao=gl.createVertexArray()
    gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.quad)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([0,0,1,0,0,1,1,1]),gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindVertexArray(null)
    this.frame=gl.createFramebuffer();this.made=[];this.clock=new Clock(gl)
    this.exact=gl.createSampler();for(const k of ['MIN','MAG'])gl.samplerParameteri(this.exact,gl[`TEXTURE_${k}_FILTER`],gl.NEAREST)
    this.program(POINT)
  }
  // Compiled once for each text, however many rounds are danced.
  program(body,top=corner){const key=top+body;return (this.known??=new Map()).get(key)||(this.known.set(key,this.compile(body,top)),this.known.get(key))}
  // The chip's compiler works on many of them at the same time, as long as nobody asks how it went. `found` asks.
  compile(body,top=corner){
    const gl=this.gl,p=gl.createProgram(),parts=[[gl.VERTEX_SHADER,top],[gl.FRAGMENT_SHADER,`#version 300 es
precision highp float;precision highp sampler2D;precision highp sampler2DArray;in vec2 uv;layout(location=0) out vec4 color;
`+body]].map(([kind,text])=>{const s=gl.createShader(kind);gl.shaderSource(s,text);gl.compileShader(s);gl.attachShader(p,s);return s})
    gl.bindAttribLocation(p,0,'at');gl.linkProgram(p)
    const ask=()=>{
      if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw Error([...parts.map(s=>gl.getShaderInfoLog(s)),gl.getProgramInfoLog(p)].filter(Boolean).join(' ')+body.slice(0,120))
      const found={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)
      for(let i=0;i<n;i++){const u=gl.getActiveUniform(p,i),name=u.name.replace(/\[0\]$/,'');found[name]={at:gl.getUniformLocation(p,u.name),type:u.type,size:u.size}}
      return found
    }
    let found;return {p,get found(){return found??=ask()}}
  }
  // Waits for the compiler without holding up the page: the moving picture on the first screen goes on.
  async ready(){
    const gl=this.gl,x=gl.getExtension('KHR_parallel_shader_compile'),all=[...this.known?.values()||[]]
    for(let n=0;x&&n<2000&&!gl.isContextLost()&&!all.every(q=>gl.getProgramParameter(q.p,x.COMPLETION_STATUS_KHR));n++)await new Promise(r=>setTimeout(r,10))
    for(const q of all)q.found
  }
  // own: whoever asked for it lets go of it with `drop`, not the end of a round. tile: it goes on and on past its edges.
  texture(w,h,{format='RGBA8',layers=0,mips=false,near=false,own=false,tile=false}={}){
    const gl=this.gl,id=gl.createTexture(),kind=layers?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D,levels=mips?Math.floor(Math.log2(Math.max(w,h)))+1:1
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(kind,id)
    if(layers)gl.texStorage3D(kind,levels,gl[format],w,h,layers);else gl.texStorage2D(kind,levels,gl[format],w,h)
    const smooth=near?gl.NEAREST:gl.LINEAR
    gl.texParameteri(kind,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:smooth);gl.texParameteri(kind,gl.TEXTURE_MAG_FILTER,smooth)
    const past=tile?gl.REPEAT:gl.CLAMP_TO_EDGE;gl.texParameteri(kind,gl.TEXTURE_WRAP_S,past);gl.texParameteri(kind,gl.TEXTURE_WRAP_T,past)
    const t={id,kind,w,h,layers,mips};if(!own)this.made.push(t);return t
  }
  // A pair that is read from one side while the other is written.
  pair(w,h,how){const a=this.texture(w,h,how),b=this.texture(w,h,how);return {get now(){return a.on?a:b},get next(){return a.on?b:a},turn(){a.on=!a.on},w,h}}
  // source: a picture, or plain numbers, one for each point.
  upload(t,source){
    const gl=this.gl;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(t.kind,t.id)
    const plain=ArrayBuffer.isView(source)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,plain?1:4)
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0)
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null)
    if(plain)gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,t.w,t.h,gl.RED,gl.UNSIGNED_BYTE,source);else gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,source)
    if(!t.mips)this.pin(t)
  }
  // An iPhone loses a picture that was brought to its chip and not drawn before the page takes a breath.
  // One point of it, drawn at once, keeps it there. Smaller copies of it (`mips`) do the same.
  pin(t){this.draw(this.program(POINT),this.point??=this.texture(1,1,{own:true}),{pic:t})}
  mips(t){const gl=this.gl;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(t.kind,t.id);gl.generateMipmap(t.kind)}
  // Draws one rectangle. `to` is a texture, [texture, layer], a list of textures, or null for the screen.
  // Every picture in memory keeps its first row at the top, as the camera gives it.
  // `same`: the box also says which part of the source is read.
  draw(prog,to,values={},{box=[0,0,1,1],same=false,over=false,clear=false,view}={}){
    const gl=this.gl,many=Array.isArray(to)&&typeof to[1]!=='number'?to:null,t=many?many[0]:Array.isArray(to)?to[0]:to
    if(t){
      gl.bindFramebuffer(gl.FRAMEBUFFER,this.frame)
      if(many){many.forEach((x,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,x.id,0));gl.drawBuffers(many.map((_,i)=>gl.COLOR_ATTACHMENT0+i))}
      else{
        if(Array.isArray(to))gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t.id,0,to[1])
        else gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.id,0)
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,null,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0])
      }
      gl.viewport(0,0,t.w,t.h)
    }else{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(...(view||[0,0,this.canvas.width,this.canvas.height]))}
    gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.colorMask(true,true,true,true)
    if(clear){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}
    if(over){gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)}else gl.disable(gl.BLEND)
    const unit=this.set(prog,{box,turn:[same?1:0,t?1:-1],...values})
    gl.bindVertexArray(this.vao);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.bindVertexArray(null)
    // The pose network shares this context and would blend its own numbers together.
    if(over)gl.disable(gl.BLEND)
    this.rest(unit)
  }
  // Hands every value to a program. Gives back how many textures it used.
  set(prog,all){
    const gl=this.gl;gl.useProgram(prog.p);let unit=0
    for(const name in all){
      const u=prog.found[name],v=all[name];if(!u||v===undefined)continue
      // {raw}: somebody else's texture, read number by number.
      if(v?.id||v?.raw){
        gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(v.kind||gl.TEXTURE_2D,v.id||v.raw);gl.bindSampler(unit,v.raw?this.exact:null);gl.uniform1i(u.at,unit++)
      }else if(typeof v==='number')u.type===gl.INT?gl.uniform1i(u.at,v):gl.uniform1f(u.at,v)
      else if(u.type===gl.FLOAT)gl.uniform1fv(u.at,v)
      else if(u.type===gl.FLOAT_VEC2)gl.uniform2fv(u.at,v)
      else if(u.type===gl.FLOAT_VEC3)gl.uniform3fv(u.at,v)
      else gl.uniform4fv(u.at,v)
    }
    return unit
  }
  rest(unit){const gl=this.gl;for(let i=0;i<unit;i++)gl.bindSampler(i,null);gl.activeTexture(gl.TEXTURE0)}
  drop(t){this.gl.deleteTexture(t.id)}
  // What has been made up to now stays for every round.
  keep(){this.made=[]}
  free(){for(const t of this.made)this.gl.deleteTexture(t.id);this.made=[]}
}
