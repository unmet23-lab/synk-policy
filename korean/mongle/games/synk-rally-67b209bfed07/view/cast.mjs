import{mesh as B,program as P}from"./gl.mjs";const F=`
layout(location=0) in vec2 aP; layout(location=1) in vec4 iA; layout(location=2) in vec4 iUV; layout(location=3) in vec4 iB; layout(location=4) in vec4 iC;
// iA: 앉은 자리, 크기  iUV: 그림의 자리  iB: 네모의 반폭, 반높이, 가운데의 옆과 위  iC: 옆 기움, 눌림(굴속이면 10을 더한다), 왼쪽 등불, 오른쪽 등불
out vec2 vUV; out vec4 vC; out vec3 vP; uniform vec3 uRight, uUp;
void main() {
  vec2 q = vec2(aP.x * iB.x + iB.z, aP.y * iB.y + iB.w) * iA.w; float h = max(q.y + .1, 0.);
  float sq_ = mod(iC.y, 10.); q.y *= sq_; q.x *= 1. / sqrt(sq_); q.x += iC.x * h * (1. + h * .8);
  vec3 w = iA.xyz + uRight * q.x + uUp * q.y; vUV = mix(iUV.xy, iUV.zw, aP * .5 + .5); vC = iC; vP = w; gl_Position = uVP * vec4(w, 1.);
}`,k=`
in vec2 vUV; in vec4 vC; in vec3 vP; out vec4 o; uniform sampler2D tBase, tLight; uniform vec3 uSkyFill;
void main() {
  vec4 b = texture(tBase, vUV); if (b.a < .05) discard; vec3 I = texture(tLight, vUV).rgb; I *= I * 4.;
  vec3 L = uSkyFill * I.r + uWarm.rgb * vec3(1., 1., 1.42) * (I.g * vC.z + I.b * vC.w); vec3 c = b.rgb * L;          // 친구들에게 닿는 등불은 조금 희다. 산호색은 산호색으로, 레몬빛은 레몬빛으로 보인다
  gDeep = step(5., vC.y); vec3 k = grade(mist(c, vP, clamp((vC.z + vC.w) * .7, 0., 1.))); o = vec4(k, clamp((b.a - .10) * 1.3, 0., 1.) * melt());
}`;function L(w,b,g,m,q,n=12){const C=P(w,b,F,k,"친구"),l=new Float32Array(n*4),f=new Float32Array(n*4),y=new Float32Array(n*4),p=new Float32Array(n*4),r=B(w,{attrs:{p:{at:0,size:2,data:new Float32Array([-1,-1,1,-1,1,1,-1,1])},a:{at:1,size:4,data:l,each:1},u:{at:2,size:4,data:f,each:1},b:{at:3,size:4,data:y,each:1},c:{at:4,size:4,data:p,each:1}},index:new Uint16Array([0,1,2,0,2,3])}),d={};for(const[a,s]of Object.entries(g.modules))for(const e of s){const[,o,c]=/^([a-z]+)([\d.]+)$/.exec(e.key);((d[a]??={})[o]??=[]).push({...e,deg:+c%360})}const h=(a,s)=>{let e=null,o=999;for(const c of a){const u=Math.abs((c.deg-s+540)%360-180);u<o&&(o=u,e=c)}return[e,o]};let t=0;return{has:a=>!!d[a],begin(){t=0},add(a,s,e,o,{scale:c=1,lean:u=0,squash:U=1,left:x=0,right:z=0,deep:A=!1}={}){const v=d[a];if(!v||t>=n)return;e=(e%360+360)%360;let[i,V]=h(v[s]??[],e);(!i||V>14)&&([i]=h(v.sit??v.open??Object.values(v)[0],e)),l.set([...o,c],t*4),f.set(i.uv,t*4),y.set([i.w/2,i.h/2,i.off[0],i.off[1]+i.c[1]],t*4),p.set([u,U+(A?10:0),x,z],t*4),t++},draw(a){t&&(r.put("a",l,t*4),r.put("u",f,t*4),r.put("b",y,t*4),r.put("c",p,t*4),C.use({tBase:m,tLight:q,...a}),r.draw(t))}}}export{L as cast};
