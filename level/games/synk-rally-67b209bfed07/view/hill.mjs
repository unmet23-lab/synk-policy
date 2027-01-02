import{mesh as _,program as k}from"./gl.mjs";const w=(o,c,r)=>(r=Math.min(1,Math.max(0,(r-o)/(c-o))),r*r*(3-2*r));function O(o,c){const r=17.5*Math.exp(-((o-5)**2)/980)+3.4*Math.exp(-((o+17)**2)/70)-1.6*Math.exp(-((o-21)**2)/50),d=8.7*(1-w(8.3,10.4,Math.abs(o)));return d+(r-d)*(1-Math.exp(-Math.max(0,c)/7.5))*w(62,40,Math.abs(o))}const V=`
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aW; out vec3 vP, vN, vW;   // aW: 옆, 깊이, 높이
void main() { vP = aP; vN = aN; vW = aW; gl_Position = uVP * vec4(aP, 1.); }`,j=`
in vec3 vP, vN, vW; out vec4 o; uniform sampler2D tFelt; uniform float uAt, uSeen, uSoft;
/** a만큼만 비친다. 한 점을 여러 조각으로 나눠 찍는 화면(uSoft)이면 조각의 수로 옅게 하고, 아니면 점을 흩는다 */
float veil(float a) { float g = hash(gl_FragCoord.xy); if (uSoft < .5) { if (g > a) discard; return 1.; } if (a < .002) discard; return a > .998 ? 1. : a + (g - .5) * .24; }
void main() {
  vec3 shape = uLow.rgb * mix(1., .36, smoothstep(1., 13., vW.z));          // 안개 위로 솟은 산 그림자. 밑동은 안개와 같은 빛이다
  if (vW.y < 0.) { o = vec4(grade(shape), veil(uSeen * (1. - smoothstep(.015, .20, door())))); return; }          // 굴속이 드러나기 전에 어귀를 막아 둔 그림자. 이것이 없으면 산에 뚫린 구멍으로 먼 도시의 불빛이 보인다
  vec4 f = texture(tFelt, vW.xy * .17 + vW.z * vec2(.06, .13)), w = texture(tFelt, vW.xz * .029 + .4); vec3 N = normalize(vN + vec3(f.g - .5, 0., f.b - .5) * .8);
  float t = vW.z / 2.5 + (w.r - .5) * 1.1 + sin(vW.x * .31) * .16, k = fract(t), i = floor(t), e = fwidth(t) + 1e-4;
  vec3 alb = mix(vec3(.030, .072, .046), vec3(.062, .108, .050), hash1(i + 3.)) * (.40 + 1.15 * f.r) * mix(.42, 1., smoothstep(0., .34, k)) * (1. + .5 * smoothstep(.86, 1., k));          // 윗단이 아랫단에 그늘을 드리우고, 천의 끝은 도톰하다
  float run = (vW.x + vW.y * .6) * 1.15 + i * .37, st = smoothstep(.055 + e, .028, abs(k - .82)) * smoothstep(.34, .27, abs(fract(run) - .5)) * smoothstep(.22, .06, e);
#ifdef PLAIN
  st = 0.;
#endif
  alb = mix(alb, vec3(.42, .43, .33), st * .75);
  float on = lit(uAt - 6.); vec3 L = uMoon.rgb * uMoon.w * (.30 + .85 * max(dot(N, vec3(-.36, .82, .44)), 0.));
  for (int j = 0; j < 2; j++) { vec3 d = vec3((j == 0 ? -5.8 : 5.8) - vW.x, 6.4 - vW.z, -5.5 - vW.y); L += uWarm.rgb * uWarm.w * on * 2.1 * max(dot(N, normalize(vec3(d.x, d.y, -d.z))) * .7 + .3, 0.) / (6. + dot(d, d) * .62); }          // 어귀 앞의 등불이 비탈을 물들인다
  vec3 c = mist(ALB(alb) * L, vP, on); float gone = smoothstep(.80, .985, gFog);          // 불이 꺼진 길에서도 산은 그림자로 남아, 어귀가 갑자기 튀어나오지 않는다
  o = vec4(grade(mix(c, shape, gone)), veil(mix(1., uSeen, gone)));
}`;function q(o,c){const r=k(o,c,V,j,"산"),d=o.getParameter(o.SAMPLES)>1?1:0;let m=null,e=0,i=0;return{build(a){const l=a.zones.find(t=>t.id==="tunnel");if(m?.free(),m=null,!l||l.from<0)return;for(e=l.from,i=e;i>0&&i>e-235&&Math.abs(a.th[i-1]-a.th[e])<.12;)i--;const A=a.th[e],h=Math.cos(A),u=Math.sin(A),E=[.7,1.6,2.8,4.4,6.6,9.6,13.6,19,27,38],f=[];for(let t=-62;t<=62;t+=Math.abs(t)<13?2:4)f.push(t);const M=[],W=[],g=[],b=[],p=(t,s)=>O(t,s-.7);E.forEach((t,s)=>f.forEach((n,x)=>{const P=p(n,t),z=(p(n+.6,t)-p(n-.6,t))/1.2,S=(p(n,t+.4)-p(n,t-.4))/.8,y=Math.hypot(z,1,S),L=-z/y,F=1/y,N=-S/y;if(M.push(a.px[e]+h*n+u*t,a.y[e]+P,a.pz[e]+u*n-h*t),W.push(h*L+u*N,F,u*L-h*N),g.push(n,t,P),x&&s){const v=s*f.length+x;b.push(v-f.length-1,v-f.length,v,v-f.length-1,v,v-1)}}));{const t=M.length/3;for(const[s,n]of[[-9,-1],[9,-1],[9,9],[-9,9]])M.push(a.px[e]+h*s+u*1.5,a.y[e]+n,a.pz[e]+u*s-h*1.5),W.push(0,1,0),g.push(s,-1,n);b.push(t,t+1,t+2,t,t+2,t+3)}m=_(o,{attrs:{p:{at:0,size:3,data:Float32Array.from(M)},n:{at:1,size:3,data:Float32Array.from(W)},w:{at:2,size:3,data:Float32Array.from(g)}},index:Uint16Array.from(b)})},draw(a,l){m&&(a<e-235||a>e+6||(r.use({...l,uAt:e,uSoft:d,uSeen:Math.max(0,Math.min(1,(a-i-6)/40))}),o.enable(o.SAMPLE_ALPHA_TO_COVERAGE),m.draw(),o.disable(o.SAMPLE_ALPHA_TO_COVERAGE)))}}}export{q as hill,O as mound};
