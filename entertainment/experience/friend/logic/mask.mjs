// 사람 모양을 읽는다. 원래 판(16비트 한 칸)은 기기에 따라 읽기가 거부되므로, 어느 기기나 읽히는 8비트 판에 옮겨 그린 뒤 읽는다.
// 읽는 도구가 둘이면 그림판도 둘이다. 그림판마다 하나씩 만들어 두고 다시 쓴다
const kept=new WeakMap()
const VS=`#version 300 es
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}`
const FS=`#version 300 es
precision highp float;uniform highp sampler2D t;uniform vec2 s;out vec4 o;void main(){vec2 z=vec2(textureSize(t,0)),p=gl_FragCoord.xy/s*z-.5;ivec2 i=ivec2(floor(p)),m=ivec2(z)-1;vec2 f=fract(p);
#define g(a,b) texelFetch(t,clamp(i+ivec2(a,b),ivec2(0),m),0).r
o=vec4(mix(mix(g(0,0),g(1,0),f.x),mix(g(0,1),g(1,1),f.x),f.y));}`
export function readMask(mask,long=400){
  const gl=mask.hasWebGLTexture?.()&&mask.canvas?.getContext('webgl2')
  if(!gl)return {data:Float32Array.from(mask.getAsFloat32Array()),w:mask.width,h:mask.height}
  const tex=mask.getAsWebGLTexture(),k=Math.min(1,long/Math.max(mask.width,mask.height)),w=Math.round(mask.width*k),h=Math.round(mask.height*k)
  const P=n=>gl.getParameter(n),was={pr:P(gl.CURRENT_PROGRAM),fb:P(gl.FRAMEBUFFER_BINDING),va:P(gl.VERTEX_ARRAY_BINDING),vp:P(gl.VIEWPORT),ac:P(gl.ACTIVE_TEXTURE),caps:[gl.BLEND,gl.DEPTH_TEST,gl.SCISSOR_TEST,gl.CULL_FACE,gl.STENCIL_TEST].filter(c=>gl.isEnabled(c))}
  let own=kept.get(gl)
  if(!own){
    const pr=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);gl.attachShader(pr,o)}gl.linkProgram(pr)
    if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error('사람 모양을 읽는 프로그램: '+gl.getProgramInfoLog(pr))
    own={pr,va:gl.createVertexArray(),fb:gl.createFramebuffer(),to:gl.createTexture(),w:0,h:0,u:[gl.getUniformLocation(pr,'t'),gl.getUniformLocation(pr,'s')]};kept.set(gl,own)
  }
  gl.activeTexture(gl.TEXTURE0);const tx=P(gl.TEXTURE_BINDING_2D)
  if(own.w!==w||own.h!==h){own.w=w;own.h=h;own.px=new Uint8Array(w*h*4);gl.bindTexture(gl.TEXTURE_2D,own.to);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);gl.bindFramebuffer(gl.FRAMEBUFFER,own.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,own.to,0)}
  was.caps.forEach(c=>gl.disable(c));gl.bindFramebuffer(gl.FRAMEBUFFER,own.fb);gl.viewport(0,0,w,h);gl.useProgram(own.pr);gl.bindVertexArray(own.va);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(own.u[0],0);gl.uniform2f(own.u[1],w,h)
  gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,own.px)
  gl.bindTexture(gl.TEXTURE_2D,tx);gl.activeTexture(was.ac);gl.useProgram(was.pr);gl.bindVertexArray(was.va);gl.bindFramebuffer(gl.FRAMEBUFFER,was.fb);gl.viewport(...was.vp);was.caps.forEach(c=>gl.enable(c))
  const data=new Float32Array(w*h);for(let i=0;i<data.length;i++)data[i]=own.px[i*4]/255
  return {data,w,h}
}
