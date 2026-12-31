const _={gap:18,side:6.9,reach:5.3,high:5.2},A=({ink:e,grade:c})=>`
${e}
// 한 장 내내 같은 값 한 묶음(frame이 채운다). 유니폼 버퍼로 묶으면 가상 아이폰의 그림 장치가 넘겨받다가 죽어, 셰이더마다 줄 하나로 받는다
uniform vec4 uFrame[14];
#define uVP mat4(uFrame[0], uFrame[1], uFrame[2], uFrame[3])
#define uEye uFrame[4]    // 눈의 자리, w 시각
#define uCar uFrame[5]    // 차의 자리, w 길에서 간 거리
#define uFwd uFrame[6]    // 차가 보는 쪽, w 전조등 세기
#define uSize uFrame[7]   // 화면 폭과 높이(화소), 비침 그림의 폭과 높이
#define uAir uFrame[8]    // x 켜진 길의 안개 거리, y 꺼진 길의 안개 거리, z 젖은 정도, w 터널 안인 정도
#define uLow uFrame[9]    // 지평선의 하늘빛
#define uHigh uFrame[10]  // 꼭대기의 하늘빛
#define uMoon uFrame[11]  // 달빛, w 세기
#define uWarm uFrame[12]  // 등불의 빛, w 세기
#define uTail uFrame[13]  // 뒷불의 세기, 가속의 세기, 터널이 시작하는 자리와 끝나는 자리
uniform sampler2D uLit;

// 기본 smoothstep은 앞뒤를 뒤집어 쓰면 규격상 값이 정해지지 않는다. 뒤집어도 늘 같은 셈으로 바꿔 둔다
float ease_(float a, float b, float x) { x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
#define smoothstep ease_
float lit(float s) { return texture(uLit, vec2((s * .5 + .5) / 4096., .5)).r * 1.25; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float sq(float x) { return x * x; }
float within(float s) { return smoothstep(uTail.z - 2., uTail.z + 6., s) * smoothstep(uTail.w + 2., uTail.w - 6., s); }

/** 하늘. 낮은 띠는 안개와 같은 빛이라, 멀어진 길이 하늘로 녹아든다. */
vec3 skyAt(vec3 d) {
  float e = max(d.y, 0.);
  vec3 c = mix(uLow.rgb, uHigh.rgb, 1. - exp(-pow(e * 2.6, 1.25)));
  return c;
}

#ifdef FRAG
float gDeep = 0., gFog = 0.;          // 터널 속에 있는 겉이면 1, 안개에 묻힌 정도
/** 터널 어귀가 밤안개 밖으로 드러난 정도. 굴속의 어둠은 어귀가 보일 때만 보인다 */
float door() { float d = max(uTail.z - uCar.w + 8., 0.), c = 1. - exp(-sq(d / uAir.x)); return 1. - mix(max(smoothstep(uAir.y * .42, uAir.y, d), c), c, clamp(lit(uTail.z + 1.), 0., 1.)); }
/** 안개에 다 묻힌 물건은 녹아 없어진다. 그래야 멀리 도시의 불빛을 오려 낸 종이처럼 가리지 않는다 */
float melt() { return 1. - smoothstep(.80, .985, gFog); }
/** 밤안개. 불이 꺼진 데는 가까이서부터 덮이고, 켜진 데는 멀리까지 걷힌다. */
vec3 mist(vec3 c, vec3 world, float on) {
  vec3 to = world - uEye.xyz; float d = length(to);
  float dark = smoothstep(uAir.y * .42, uAir.y, d), clear = 1. - exp(-sq(d / uAir.x));
  float m = mix(max(dark, clear), clear, clamp(on, 0., 1.));
  vec3 air = skyAt(vec3(0., max(to.y, 0.) / d * .4, 0.)) + uWarm.rgb * .035 * on * clear; air = mix(air, vec3(.0020, .0026, .0052) + uWarm.rgb * .05 * on * clear, gDeep * door());
  gFog = m * (1. - uAir.w * .85); return mix(c, air, gFog);
}
/** 전조등. 앞으로 벌어지는 두 갈래 빛이고 30미터쯤에서 사라진다. n은 겉의 방향 */
vec3 beam(vec3 world, vec3 n) {
  vec3 v = world - uCar.xyz; vec2 f = uFwd.xz, r = vec2(-f.y, f.x);
  float z = dot(v.xz, f) - 1.6, x = dot(v.xz, r); if (z < .0) return vec3(0.);
  float w = .75 + z * .34, a = exp(-sq((x - .55) / w)) + exp(-sq((x + .55) / w));
  float up = exp(-sq(max(v.y - .9 - z * .02, 0.) / (.55 + z * .11)));
  float fall = smoothstep(0., 3.2, z) * (1. - smoothstep(13., 33., z)) / (1. + sq(z / 15.));
  vec3 l = normalize(vec3(-f.x, .16, -f.y)); float nl = clamp(dot(n, l) * .75 + .3, 0., 1.);
  return vec3(1., .86, .66) * a * up * fall * nl * uFwd.w;
}
${c}
#endif
`,y=A({ink:`#define ALB(c) (c)
#define RED(c, s) (c)
#define SHINE(c) (c)`,grade:`vec3 grade(vec3 c) {
  c = max(c, 0.) * 1.06;
  c = (c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14);          // 필름의 어깨
  float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.10);
  c = mix(c, vec3(l) * vec3(.97, 1., 1.05), .86 * smoothstep(.10, .48, (c.b - max(c.r, c.g)) / max(c.b, .001)) * smoothstep(.42, .10, l));          // 밤은 남색이 아니라 까망이다(12-31 새 겉). 어두운 파랑만 색을 뺀다
  c = pow(clamp(c, 0., 1.), vec3(1. / 2.2));
  return c + (hash(gl_FragCoord.xy + fract(uEye.w) * 61.) - .5) / 200.;
}`}),F=56;let v=0;function M(e){const c=new Float32Array(F),t=e.frame={data:c.slice(),n:++v},o={vp:0,eye:16,car:20,fwd:24,size:28,air:32,low:36,high:40,moon:44,warm:48,tail:52};return{set(r,i){c.set(i,o[r])},get:(r,i=4)=>c.subarray(o[r],o[r]+i),send(){t.data.set(c),t.n=++v}}}function z(e){const t=new Float32Array(4096),o=new Float32Array(4096),r=new Uint8Array(4096*4),i=e.createTexture();let m=0,n=0;e.bindTexture(e.TEXTURE_2D,i),e.pixelStorei(e.UNPACK_ALIGNMENT,1),e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,4096,1,0,e.RGBA,e.UNSIGNED_BYTE,r);for(const[x,s]of[[e.TEXTURE_MIN_FILTER,e.LINEAR],[e.TEXTURE_MAG_FILTER,e.LINEAR],[e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE],[e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE]])e.texParameteri(e.TEXTURE_2D,x,s);return{tex:i,now:t,clear(){t.fill(0),o.fill(0),r.fill(0),m=2,n=0},update(x,s,h,T=0,w=0){const u=Math.max(0,Math.floor(s/2)-60),d=Math.min(4096,x.length,u+260);let l=!1;for(let a=u;a<d;a++){const E=x[a]-t[a];Math.abs(E)<.002&&Math.abs(o[a])<.02||(o[a]+=(E*150-o[a]*13)*h,t[a]=Math.max(0,t[a]+o[a]*h),l=!0)}if(l)for(let a=Math.max(5,u);a<d-5;a++)r[a*4]=Math.min(255,Math.round((t[a-5]+2*t[a-3]+3*t[a-1]+3*t[a]+3*t[a+1]+2*t[a+3]+t[a+5])/15/1.25*255));const f=Math.floor((s-1.1)/2),p=Math.max(0,Math.min(65535,Math.round((T/16+.5)*65536)));(n>f+2||n<f-40)&&(n=f-1);for(let a=Math.max(0,Math.min(n,f));a<=Math.min(4095,f+1);a++)r[a*4+1]=p>>8,r[a*4+3]=p&255,r[a*4+2]=Math.round(Math.min(1,w)*255);n=f+1,l=!0,(l||m)&&(m=Math.max(0,m-1),e.bindTexture(e.TEXTURE_2D,i),e.pixelStorei(e.UNPACK_ALIGNMENT,1),e.pixelStorei(e.UNPACK_FLIP_Y_WEBGL,!1),m?e.texSubImage2D(e.TEXTURE_2D,0,0,0,4096,1,e.RGBA,e.UNSIGNED_BYTE,r):e.texSubImage2D(e.TEXTURE_2D,0,u,0,d-u,1,e.RGBA,e.UNSIGNED_BYTE,r,u*4))}}}export{y as HEAD,_ as LAMP,A as dress,M as frame,z as litLine};
