import{easel as H,mesh as M,program as _,texture as q}from"../../view/gl.mjs";import{STREET as L}from"../../view/car.mjs";const P=[.66,.47,.38],N=[0,.66,.16],F=t=>t.map(u=>u.toFixed(3)).join(", "),b=`
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; out vec3 vP, vN, vL;
uniform mat4 uAt; uniform vec4 uSoft_; uniform float uFlip;   // uSoft_: 옆으로 쏠림, 앞뒤로 끄덕임, 눌림, 바닥 높이
void main() {
  vec3 H = vec3(${F(P)}), p = aP * H, n = normalize(aN / H); float h = p.y / (H.y * 2.); p.xz *= 1.05 - .11 * h; vL = p;          // 제 무게로 아래가 조금 더 퍼진다
  float sq = uSoft_.z, k = h * (.35 + .75 * h); p.y *= 1. + sq; p.xz *= 1. - sq * .55 * (1. - .4 * h); p.x += uSoft_.x * k; p.z += uSoft_.y * k + .07 * h; p.y -= uSoft_.x * aP.x * .30 * h;          // 바닥은 자리에 붙어 있고 위로 갈수록 늦게 따라온다. 쏠린 쪽은 눌리고 반대쪽은 늘어난다
  n = normalize(n + vec3(-uSoft_.x * .6 * n.y, uSoft_.x * .3 * h, -uSoft_.y * .6 * n.y)); vec4 w = uAt * vec4(p + vec3(${F(N)}), 1.); vP = w.xyz; vN = mat3(uAt) * n; if (uFlip > .5) w.y = uSoft_.w * 2. - w.y; gl_Position = uVP * w;
}`,T=`
in vec3 vP, vN, vL; out vec4 o; uniform sampler2D tWord; uniform mat4 uAt; uniform vec3 uWord; uniform float uFill, uFlip;   // uWord: 글자가 차지할 폭과 높이(미터), 보이는 정도  uFill: 노랑이 켜진 정도
${L}
const vec3 H = vec3(${F(P)});
/** 몸을 둥근 상자로 보고, p에서 d 쪽으로 겉까지 남은 길이 */
float leave(vec3 p, vec3 d) { vec3 a = (p - vec3(0., H.y, 0.)) / (H * 1.06), b = d / (H * 1.06); a *= min(1., .985 / length(a)); float A = dot(b, b), B = dot(a, b); return (-B + sqrt(max(B * B - A * (dot(a, a) - 1.), 0.))) / A; }
void main() {
  mat3 B = mat3(uAt); vec3 N = normalize(vN), V = normalize(uEye.xyz - vP); { float e = dot(N, V); if (e < .05) N = normalize(N + V * (.05 - e)); } vec3 R = reflect(-V, N), T = refract(-V, N, 1. / 1.34); float nv = clamp(dot(N, V), 0., 1.), F = .038 + .962 * pow(1. - nv, 5.);
  vec3 dl = normalize(transpose(B) * T), mid = vec3(0., H.y * 1.02, 0.); float far = leave(vL, dl), h = vL.y / (H.y * 2.); vec3 out_ = vL + dl * far, nl = normalize(transpose(B) * N);
  // 불이 꺼진 젤리: 달과 가로등을 머금은 젖빛. 위에서 든 빛이 속에서 모여 아래쪽이 환하고, 얇은 가장자리로는 뒤의 밤이 비친다
  vec3 A = around(vP, normalize(mix(N, vec3(0., 1., 0.), .45))); float thick = 1. - exp(-far * 2.6), pool = exp(-dot((out_ - vec3(0., .20, -.10)) / vec3(.52, .24, .40), (out_ - vec3(0., .20, -.10)) / vec3(.52, .24, .40)));
  A = A / (1. + max(max(A.r, A.g), A.b) * .55); vec3 c = A * (.09 + .20 * thick * thick) * mix(.60, 1., smoothstep(-.6, .7, nl.y)) + A * pool * .40 + street(vP, normalize(T + vec3(0., .12, 0.)), .55) * .30 * (1. - thick * .6);
  // 켜진 젤리: 가운데에 불씨가 있고 둘레로 갈수록 꿀처럼 짙다. 불씨는 살 속에 있어 눈이 움직이면 따라 움직인다
  float rise = smoothstep(uFill * 1.62 - .10, uFill * 1.62 - .62, h - .02 + .05 * sin(vL.x * 4. + uEye.w * 1.3)) * smoothstep(0., .10, uFill); vec3 g = vec3(0.);
  if (rise > 0.) { vec3 m = mid - vL; float t = clamp(dot(m, dl), 0., far); vec3 q = (m - dl * t) / vec3(.60, .40, .36); float core = exp(-dot(q, q) * 1.15), edge = pow(1. - nv, 1.7), low = exp(-sq((h - .20) / .22)) * (1. - edge); float k = clamp(.34 + .62 * core + .16 * low - .34 * edge, 0., 1.); g = k < .55 ? mix(vec3(.93, .60, .010), vec3(.996, .816, .153), k / .55) : mix(vec3(.996, .816, .153), vec3(1., .93, .58), (k - .55) / .45); }
  // 글자: 살 속에 잠긴 까만 잉크. 눈길이 겉에서 한 번 꺾여 들어간 자리에서 만난다
  float ink = 0.; { vec3 P0 = vec3(0., H.y * 1.30, H.z * .42), n = vec3(0., .26, .966), u = vec3(0., .966, -.26); float dn = dot(dl, n), t = dn < -.08 ? dot(P0 - vL, n) / dn : -1.; if (t > -.14 && t < 1.4) { vec3 q = vL + dl * max(t, 0.) - P0; vec2 z = vec2(q.x / uWord.x + .5, dot(q, u) / uWord.y + .5); if (all(greaterThan(z, vec2(0.))) && all(lessThan(z, vec2(1.)))) ink = texture(tWord, z).r * uWord.z; } }
  if (uFlip > .5) { o = vec4(vec3(.991, .631, .020) * rise * .7, 1.); return; }
  // 겉의 윤: 지나가는 가로등과 달이 맺힌다
  vec3 gloss = street(vP, R, .02) * (F * 1.5 + .05); { float w = max(dot(R, normalize(vec3(-.30, .92, .24))), 0.); gloss += vec3(uMoon.w * 1.5) * smoothstep(.955, .985, w) * .55 + vec3(uMoon.w) * pow(w, 9.) * .10; }
  gDeep = within(uHere.w); vec3 seen = grade(mist(c * (1. - ink * .97) + gloss, vP, lit(uHere.w)));
  if (rise > 0.) { vec3 s = gloss / (gloss + .55); g = mix(g, vec3(.035), ink); seen = mix(seen, 1. - (1. - g) * (1. - s * vec3(1., .97, .86)), rise); }
  o = vec4(seen, 1.);
}`;function k(t=15,u=3.1){const p=[],h=[],g=[],y=f=>Math.sign(f)*Math.abs(f)**(2/u);for(const[f,m,w,c]of[[0,1,2,1],[0,1,2,-1],[1,2,0,1],[1,2,0,-1],[2,0,1,1],[2,0,1,-1]]){const z=p.length/3;for(let e=0;e<=t;e++)for(let o=0;o<=t;o++){const l=Math.tan((o/t*2-1)*Math.PI/4),a=Math.tan((e/t*2-1)*Math.PI/4),i=[];i[f]=l,i[m]=a,i[w]=c;const s=Math.hypot(...i),n=i.map(r=>y(r/s)),v=n.map(r=>Math.sign(r)*Math.abs(r)**(u-1)),d=Math.hypot(...v);p.push(n[0],n[1]+1,n[2]),h.push(...v.map(r=>r/d))}for(let e=0;e<t;e++)for(let o=0;o<t;o++){const l=z+e*(t+1)+o;g.push(l,l+1,l+t+2,l,l+t+2,l+t+1)}}return{P:Float32Array.from(p),N:Float32Array.from(h),I:Uint16Array.from(g)}}const x=512,S=256;function V(t,u){const p=_(t,u,b,T,"젤리"),h=e=>M(t,{attrs:{p:{at:0,size:3,data:e.P},n:{at:1,size:3,data:e.N}},index:e.I}),g=h(k()),y=k(6),f=h(y);let m=null,w=null,c=[""];const z=e=>{const o=e.split(" ");if(o.length<2||e.length<6)return[e];let l=[e],a=99;for(let i=1;i<o.length;i++){const s=o.slice(0,i).join(" "),n=o.slice(i).join(" "),v=Math.abs(s.length-n.length);v<a&&(a=v,l=[s,n])}return l};return{HALF:P,BASE:N,cost:y.I.length/3,write(e,o="sans-serif"){if(w===e+o)return;w=e+o,c=z(e);const l=H(x,S),a=l.getContext("2d",{willReadFrequently:!0});a.fillStyle="#000",a.fillRect(0,0,x,S),a.fillStyle="#fff",a.textAlign="center",a.textBaseline="middle";const i=r=>{a.font=`800 ${r}px ${o}`;try{a.letterSpacing=`${-.035*r}px`}catch{}return Math.max(...c.map(A=>a.measureText(A).width))},s=c.length>1?116:150,n=/[가-힣]/.test(e)?x-12:x*.84,v=i(s),d=Math.min(s,s*n/Math.max(v,1));i(d),c.forEach((r,A)=>a.fillText(r,x/2,S/2+(A-(c.length-1)/2)*d*1.1+d*.05)),m&&t.deleteTexture(m),m=q(t,l,{wrap:"clamp",aniso:8})},get lines(){return c},draw(e){p.use({uAt:e.at,uHere:e.here,uGo:e.go,uStop:0,uSoft_:[e.lean,e.nod,e.squash,e.ground],uFill:e.fill,uFlip:e.how??0,uWord:[1.12,.56,e.word],tWord:m,uLit:e.lit}),(e.small?f:g).draw()}}}export{k as body,V as jelly};
