import{mesh as W,program as L}from"./gl.mjs";const a={r:7.35,y:1.05,lx:4.9,ly:6.72,gap:9},F=`
layout(location=0) in vec3 aP; layout(location=1) in vec4 aW;   // aW: s, x, 바닥에서의 높이, 둘레를 따라 잰 길이
layout(location=2) in vec3 aN; out vec3 vP, vN; out vec4 vW;
void main() { vP = aP; vN = aN; vW = aW; gl_Position = uVP * vec4(aP, 1.); }`,E=`
in vec3 vP, vN; in vec4 vW; out vec4 o; uniform sampler2D tFelt;
#ifndef BORELAMP
#define BORELAMP vec3(1., .74, .47)
#endif
const vec3 LAMP = BORELAMP;                                     // 터널 등은 거리의 종이등보다 희다. 남빛 펠트가 남빛으로 보인다
void main() {
  float s = vW.x, a = vW.w, h = vW.z, x = vW.y; vec4 f = texture(tFelt, vec2(s, a) * .30), w = texture(tFelt, vec2(s, a) * .06 + .2); vec3 alb; vec2 tilt = vec2(0.);
  float rib = fract(s / 9. + .5) * 9. - 4.5, ring = smoothstep(.50, .40, abs(rib));
  vec2 px = vec2(fwidth(s), fwidth(a)) + 1e-4;
  if (h < 2.5) {                                                          // 아래쪽: 솜을 도톰하게 넣은 크림빛 천을 3m씩 한 장으로 대고, 둘레를 남빛 실로 한 바퀴 돌려 꿰맸다. 그 위로 산호빛 천을 길게 둘렀다. 이음매는 아치 밑에 숨는다
    float top = step(1.92, h), wide = mix(3., 9., top), u = s / wide, id = floor(u);
    vec2 at = vec2(fract(u) * wide, h - mix(.2, 1.92, top)), size = vec2(wide, mix(1.72, .58, top)), near = min(at, size - at), k = clamp(near / mix(vec2(.55, .46), vec2(.24, .20), top), 0., 1.), puff = k * (2. - k), way = sign(size * .5 - at); float in_ = min(near.x, near.y), aa = near.x < near.y ? px.x : px.y;
    tilt = way * 2. * (1. - k) * puff.yx * vec2(.34, .30);
    alb = mix(vec3(.590, .575, .565) * (.93 + .10 * hash(vec2(id, 7.))), vec3(.56, .15, .10), top) * mix(.44, 1., smoothstep(-.6 * aa, .085 + aa, in_));
    float run = (near.x < near.y ? at.y : at.x) / .21, st = smoothstep(.014 + aa, .008, abs(in_ - mix(.150, .100, top))) * smoothstep(.33, .26, abs(fract(run) - .5)) * smoothstep(.09, .02, aa);
#ifdef PLAIN
    st = 0.; tilt *= .25;          // 골목 옷(12-31): 벽은 매끈한 판
#endif
    alb = mix(alb, mix(vec3(.070, .105, .270), vec3(.66, .60, .49), top), st * .80);
  } else {                                                                // 위쪽: 솜을 넣어 길쭉한 마름모로 누빈 남빛 펠트. 땀이 눌린 데는 들어가고 가운데는 부푼다. 실도 천과 같은 남빛이라 등불에 비칠 때만 보인다
    vec2 q = vec2(s / 9. + (a - 12.4) / 4.6, s / 9. - (a - 12.4) / 4.6), e = vec2(px.x / 9. + px.y / 4.6), p = fract(q + .5) - .5, k = .5 - abs(p); float seam = min(k.x, k.y), aa = e.x;
    vec2 g = -8. * p * (1. - 4. * p.yx * p.yx); tilt = vec2((g.x + g.y) / 9., (g.x - g.y) / 4.6) * .40;
    alb = vec3(.028, .060, .205) * (.50 + .62 * smoothstep(.0, .15, seam));
    float run = (k.x < k.y ? q.y : q.x) * 12., st = smoothstep(.0055 + aa, .0025, seam) * smoothstep(.33, .26, abs(fract(run) - .5)) * smoothstep(.05, .008, aa); alb = mix(alb, vec3(.155, .205, .410), st * .85);
#ifdef PLAIN
    float joint = min(abs(fract(s / 4.5) - .5), 1.) * 4.5; tilt = vec2(0.); alb = vec3(.060, .059, .060) * mix(.45, 1., smoothstep(.02, .06 + px.x, joint));          // 골목 옷: 누빈 천 대신 이음줄만 있는 회색 콘크리트 천장
#endif
  }
  { float d = h - 2.5, cord = smoothstep(.085 + px.y, .070, abs(d)); alb = mix(alb, vec3(.62, .58, .52) * (.80 + .20 * smoothstep(.0, .2, abs(fract(s * 3.4 + d * 4.) - .5))), cord); tilt = mix(tilt, vec2(0., -d * 16.), cord); }          // 벽과 천장이 만나는 데는 꼰 끈으로 마감했다
  alb = mix(alb, vec3(.52, .49, .45), ring) * (.55 + .85 * f.r) * (.8 + .4 * w.r); tilt = mix(tilt + (f.gb - .5) * vec2(.5, -.5), vec2(-rib * 1.5, 0.), ring);
  vec2 nn = normalize(vec2(x, max(h - ${a.y}, .02))), ta = vec2(nn.y, -nn.x); vec3 L = uMoon.rgb * .012; float on = lit(s);
  for (int k = 0; k < 3; k++) {
    float i = (floor(s / ${a.gap}. + .5) + float(k) - 1.) * ${a.gap}., e = max(lit(i), .028), dz = i - s;          // 꺼진 등에도 불씨가 남는다
    for (int j = 0; j < 2; j++) { vec2 d = vec2((j == 0 ? -1. : 1.) * ${a.lx} - x, ${a.ly} - h); float r2 = dot(d, d) + dz * dz, nl = max((dot(d, -nn) - dot(d, ta) * tilt.y - dz * tilt.x) / sqrt(r2 + .2) * .8 + .26, .05); L += LAMP * uWarm.w * e * nl * 1.45 / (r2 + 1.1); }
  }
  vec3 N = normalize(vN); vec3 c = ALB(alb) * (L + beam(vP, N) * 2.4 + RED(vec3(1., .1, .05), uCar.w) * uTail.x * .02 * exp(-abs(uCar.w - s - 3.) * .3));
  gDeep = 1.; o = vec4(grade(mist(c, vP, on)), 1.); if (hash(gl_FragCoord.xy) > smoothstep(.015, .20, door())) discard;          // 굴은 어귀와 함께 나타난다
}`;function q(y,k,A=E){const N=L(y,k,F,A,"터널");let v=null,p=0,x=0,f=0;return{build(i){const r=i.zones.find(t=>t.id==="tunnel");if(v?.free(),v=null,!r||r.from<0)return;const s=[[-a.r,.2]];for(let t=0;t<=28;t++){const c=Math.PI*(1-t/28);s.push([Math.cos(c)*a.r,a.y+Math.sin(c)*a.r])}s.push([a.r,.2]);const n=s.length,m=[],b=[],g=[],M=[];x=r.from,f=Math.floor((r.to-r.from)/2);for(let t=0;t<=f;t++){const c=r.from+t*2,P=i.th[c],d=Math.cos(P),h=Math.sin(P),w=t?t===f?.46:0:-.46;let z=0;if(s.forEach(([e,o],l)=>{l&&(z+=Math.hypot(e-s[l-1][0],o-s[l-1][1])),m.push(i.px[c]+d*e+h*w,i.y[c]+o,i.pz[c]+h*e-d*w),b.push(c,e,o,z);const u=Math.hypot(e,Math.max(0,o-a.y));g.push(-d*e/u,-Math.max(0,o-a.y)/u,-h*e/u)}),t<f)for(let e=0;e<n-1;e++){const o=t*n+e,l=o+n;M.push(o,o+1,l,o+1,l+1,l)}}p=(n-1)*6,v=W(y,{attrs:{p:{at:0,size:3,data:Float32Array.from(m)},w:{at:1,size:4,data:Float32Array.from(b)},n:{at:2,size:3,data:Float32Array.from(g)}},index:Uint32Array.from(M)})},draw(i,r,s=460){if(!v)return;const n=Math.max(0,Math.floor((i-24-x)/2)),m=Math.min(f,Math.floor((i+s-x)/2));m<=n||(N.use(r),v.draw(0,n*p,(m-n)*p))}}}export{a as BORE,q as tube};
