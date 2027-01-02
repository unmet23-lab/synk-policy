import{VERT_FULL as m}from"./gl.mjs";const l=`#version 300 es
precision highp float; precision highp sampler3D;
`,g=`${l}in vec2 uv; out vec4 o; uniform sampler2D uS; uniform vec2 uPx; uniform float uFirst;
vec3 s(vec2 d){ vec3 c = min(texture(uS, uv + d*uPx).rgb, vec3(24.)); return uFirst > .5 ? c/(1. + max(c.r, max(c.g, c.b))*.12) : c; }
void main(){ o = vec4(s(vec2(0.))*.25 + (s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.)))*.1875, 1.); }`,T=`${l}in vec2 uv; out vec4 o; uniform sampler2D uS, uB; uniform vec2 uPx; uniform float uW;
vec3 s(vec2 d){ return texture(uS, uv + d*uPx).rgb; }
void main(){ vec3 c = s(vec2(0.))*.25 + (s(vec2(-1.,0.)) + s(vec2(1.,0.)) + s(vec2(0.,-1.)) + s(vec2(0.,1.)))*.125 + (s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.)))*.0625; o = vec4(mix(texture(uB, uv).rgb, c, uW), 1.); }`,b=`${l}in vec2 uv; out vec4 o; uniform sampler2D uS, uG, uQ, uQQ; uniform sampler3D uLut; uniform float uGlow, uEv, uN, uT, uVig, uDim; uniform vec2 uRes, uPx; uniform vec4 uAA, uAB; uniform vec3 uNear;
// 냄비와 그릇 안에서만 가장자리를 다듬는다. 결을 따라 양쪽을 섞어 재료와 국물 사이의 톱니를 지운다
vec3 s(vec2 d){ vec3 c = texture(uS, uv + d*uPx).rgb; return c/(1. + max(c.r, max(c.g, c.b))); }
float lu(vec3 c){ return sqrt(dot(c, vec3(.30, .59, .11))); }
bool in_(vec4 e){ vec2 q = (uv - e.xy)/max(e.zw, vec2(1e-5)); return e.z > 0. && dot(q, q) < 1.; }
vec3 fine(){
  vec3 m = s(vec2(0.)); if (!in_(uAA) && !in_(uAB)) return m;
  float M = lu(m), a = lu(s(vec2(-1., 1.))), b = lu(s(vec2(1., 1.))), c = lu(s(vec2(-1., -1.))), d = lu(s(vec2(1., -1.))), lo = min(M, min(min(a, b), min(c, d))), hi = max(M, max(max(a, b), max(c, d))); if (hi - lo < max(.030, hi*.10)) return m;
  vec2 r = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); r = clamp(r/(min(abs(r.x), abs(r.y)) + max((a + b + c + d)*.03, .008)), -6., 6.);
  vec3 A = .5*(s(r*(1./3. - .5)) + s(r*(2./3. - .5))), B = A*.5 + .25*(s(r*-.5) + s(r*.5)); float k = lu(B); return k < lo || k > hi ? A : B;
}
// 앞에 놓인 것이 사진처럼 흐려진다. 크게 흐릴수록 더 작은 그림에서 읽어, 겹선과 잔점 없이 매끈하다
vec3 soft(float r){ float q = smoothstep(1.5, 4.5, r), qq = smoothstep(4., 8.5, r); vec3 a = vec3(0.); for (int i = 0; i < 26; i++){ float f = sqrt((float(i) + .5)/26.)*r, t = float(i)*2.39996; vec2 u = uv + vec2(cos(t), sin(t))*f*uPx; vec3 c = vec3(0.); if (q < 1.) c = min(texture(uS, u).rgb, vec3(9.))*(1. - q); if (q > 0.){ vec3 e = mix(texture(uQ, u).rgb, texture(uQQ, u).rgb, qq); c += min(e/max(1. - .12*max(e.r, max(e.g, e.b)), .1), vec3(9.))*q; } a += c; } return a/26.; }
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uT)*43758.5453); }
void main(){
  float nr = uNear.x > 0. ? uNear.x*uRes.y*(1. - smoothstep(uNear.z, uNear.y, uv.y)) : 0.; vec3 c; if (nr > .7) c = soft(nr); else { c = fine(); c /= max(1. - max(c.r, max(c.g, c.b)), 1e-3); }
  c = mix(c, texture(uG, uv).rgb, uGlow); vec2 q = (uv - .5)*vec2(min(uRes.x/uRes.y, 1.), 1.); c *= 1. - uVig*smoothstep(.10, .62, dot(q, q)*1.6); c *= uEv*mix(uDim, 1., smoothstep(1.4, 4., max(c.r, max(c.g, c.b))));          // 어두워져도 알전구 같은 빛은 빛으로 남는다
  vec3 l = clamp((log2(max(c, vec3(1e-6))) + 11.)/15.5, 0., 1.); vec3 r = texture(uLut, l*(uN - 1.)/uN + .5/uN).rgb;
  float d = h(gl_FragCoord.xy) + h(gl_FragCoord.xy + 71.7) - 1.; o = vec4(r + d/255., 1.);
}`;class p{constructor(t){this.G=t,this.down=t.program(m,g),this.up=t.program(m,T),this.out=t.program(m,b),this.levels=[]}tone(t){const{gl:e}=this.G,u=Math.round(Math.cbrt(t.length/3));this.n=u,this.lut={tex:e.createTexture(),w:u,h:u};const c=()=>{e.bindTexture(e.TEXTURE_3D,this.lut.tex),e.pixelStorei(e.UNPACK_ALIGNMENT,1),e.texImage3D(e.TEXTURE_3D,0,e.RGB8,u,u,u,0,e.RGB,e.UNSIGNED_BYTE,t),e.pixelStorei(e.UNPACK_ALIGNMENT,4)};c();for(const[i,o]of[[e.TEXTURE_MIN_FILTER,e.LINEAR],[e.TEXTURE_MAG_FILTER,e.LINEAR],[e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE],[e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE],[e.TEXTURE_WRAP_R,e.CLAMP_TO_EDGE]])e.texParameteri(e.TEXTURE_3D,i,o);if(this.G.hold(this.lut,c,u-1).dark)throw new Error("색 표가 비었다")}size(t,e){const{G:u}=this;for(const o of this.levels)u.freeTarget(o.a),u.freeTarget(o.b);this.levels=[];let c=t>>1,i=e>>1;for(let o=0;o<6&&Math.min(c,i)>8;o++)c=Math.max(2,c>>1),i=Math.max(2,i>>1),this.levels.push({a:u.target(c,i),b:u.target(c,i)})}run(t,{glow:e=.05,ev:u=1,vig:c=.35,dim:i=1,t:o=0,to:f=null,edge:x=[],near:h=null}={}){const{G:v,levels:s}=this,{gl:n}=v;n.disable(n.BLEND),n.disable(n.DEPTH_TEST);let r=t;s.forEach((a,E)=>{v.to(a.a),v.blit(this.down,{uS:r,uPx:[1/r.w,1/r.h],uFirst:E?0:1}),r=a.a});for(let a=s.length-2;a>=0;a--)v.to(s[a].b),v.blit(this.up,{uS:r,uB:s[a].a,uPx:[1/r.w,1/r.h],uW:.62}),r=s[a].b;v.to(f),v.blit(this.out,{uS:t,uG:r,uQ:s[0]?.a??r,uQQ:s[1]?.a??s[0]?.a??r,uLut:this.lut,uGlow:s.length?e:0,uEv:u,uN:this.n,uT:o*13.7%10,uVig:c,uDim:i,uRes:[n.drawingBufferWidth,n.drawingBufferHeight],uPx:[1/t.w,1/t.h],uAA:x[0]??[0,0,0,0],uAB:x[1]??[0,0,0,0],uNear:h??[0,0,0]})}}export{p as Post};
