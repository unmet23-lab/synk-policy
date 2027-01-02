import{SCENE as A,COMMON as p}from"./shader.mjs";const y=`
// 필름 곡선. 골목 앱(experiences/synk-hangul)의 마지막 그림과 같은 결이다
vec3 agx(vec3 x) {
  const mat3 a = mat3(.856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859);
  const mat3 b = mat3(1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405);
  x = a * max(x, vec3(0.)); x = clamp((log2(max(x, vec3(1e-10))) + 12.47393) / 16.500009, 0., 1.); vec3 x2 = x * x, x4 = x2 * x2; x = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + .4298 * x2 + .1191 * x - .00232;
  float l = pow(max(dot(x, vec3(.2126, .7152, .0722)), 0.), 1.16); x = pow(max(x, vec3(0.)), vec3(1.16)); x = l + (x - l) * mix(1.24, 1.62, smoothstep(.10, .50, x.r - x.b)); return clamp(b * x, 0., 1.);
}
const vec3 CREAM = vec3(.86, .77, .60), NAVY = vec3(.018, .030, .088);      // 양모와 남색 실의 색(빛을 받기 전)
// 등 뒤에서 불이 비친 천. 어두워져도 갈색이 되지 않게 화면 값에서 세 노랑 사이만 오간다
vec3 lamplit(float k) { return mix(mix(vec3(.905, .560, .115), vec3(.985, .735, .270), smoothstep(.12, .55, k)), vec3(1., .880, .560), smoothstep(.55, 1., k)); }
`,G=`${A}${y}
uniform sampler2D uColor, uWarp; uniform vec3 uGlow[13]; uniform vec3 uKind;      // 색과 잔결, 천이 휜 만큼, 빛마다의 색과 세기, (색을 되돌리는 배율, 번진 빛, -)
vec3 wool(vec2 at, vec2 dx, vec2 dy) { return vec3(textureGrad(uGrain, at, dx, dy).r, textureGrad(uGrain, at.yx * .57 + .31, dx.yx * .57, dy.yx * .57).r, textureGrad(uGrain, at * .49 + vec2(.73, .12), dx * .49, dy * .49).r); }      // 올의 밝기, 그리고 가장자리를 풀 두 값. 색으로 나눠 담으면 압축이 네모난 자국을 남긴다
// 천의 한 자리에 놓인 것. x 양모가 덮은 만큼, y 양모의 도톰한 명암, z 천에 진 그늘, w 실땀(놓친 글자의 테두리)
vec4 sheet(vec2 w, float layer, float lod, vec3 fibre, out float wrong) {
  wrong = 0.; if (w.x <= 0. || w.x >= 1. || w.y <= 0. || w.y >= 1.) return vec4(0.);
  vec2 size = vec2(textureSize(uSheet, 0).xy), uv = vec2(w.x, 1. - w.y); float id = texelFetch(uSheet, ivec3(ivec2(uv * size), int(layer)), 0).g * 255.; if (id < .5) return vec4(0.);
  vec4 g = texelFetch(uGlyph, ivec2(int(id + .5) - 1, int(layer)), 0); vec2 px = 1. / size; bool small = id > 60.5;      // 뒤의 세 칸은 아래의 작은 글이다. 실로 수놓은 글이라 부풀리지 않는다
  vec2 fray = (fibre.gb - .5) * px * (small ? 0. : 5.); float l = lod + max(fine - .5, 0.), sharp = textureLod(uSheet, vec3(uv + fray, layer), l).r, soft = textureLod(uSheet, vec3(uv, layer), 3.4).r;
  float hx = textureLod(uSheet, vec3(uv + vec2(3., 0.) * px, layer), 2.6).r - textureLod(uSheet, vec3(uv - vec2(3., 0.) * px, layer), 2.6).r, hy = textureLod(uSheet, vec3(uv + vec2(0., 3.) * px, layer), 2.6).r - textureLod(uSheet, vec3(uv - vec2(0., 3.) * px, layer), 2.6).r;
  float puff = clamp(1. + (hx * .55 + hy * .80) * 1.5 - (1. - soft) * .30, .30, 1.75), fall = textureLod(uSheet, vec3(uv - vec2(3., 6.) * px, layer), 2.9).r;
  float rim = textureLod(uSheet, vec3(uv, layer), 2.0 + l).r, line = smoothstep(.14, .42, rim) * (1. - smoothstep(.56, .84, rim));
  if (g.w > 2.5) {  // 길게 부르는 글자는 누르고 있는 만큼 아래에서 양모가 차오른다. 아직 안 찬 데는 초크로 그린 밑그림이다
    float full = smoothstep(-.006, .006, uv.y - g.x - (noise(vec2(uv.x * 46., g.x * 30.)) - .5) * .020); return vec4(sharp * full, puff, fall * full * .8, line * (1. - full) * .55);
  }
  if (g.w > 1.5) {  // 놓친 글자는 테두리를 따라 도는 흰 시침실만 남는다. 획이 뻗은 쪽으로 땀을 끊는다
    vec2 t = normalize(vec2(-hy, hx) + 1e-5); t = abs(t.x) > abs(t.y) ? vec2(1., 0.) : vec2(0., 1.); float s = dot(uv * size, t) / 15.; return vec4(0., 1., 0., smoothstep(.20, .48, rim) * (1. - smoothstep(.52, .80, rim)) * step(fract(s), .60) * min(1., g.x * 1.3));
  }
  float d = g.x, thin = 1. - smoothstep(.30, .80, d), hold = d < .002 ? 0. : small ? min(1., d * 1.25) : mix(1., smoothstep(1. - d * 1.5, 1.35 - d * 1.5, fibre.g * .62 + soft * .42), thin);      // 살짝 친 글자는 양모가 성글어 천이 비친다
  wrong = g.w > .5 ? 1. : 0.; float swell = clamp((d - 1.) / .3, 0., 1.);
  return vec4(sharp * hold, small ? 1. : puff * (1. + .22 * swell), small ? 0. : fall * min(1., d * 1.5) * (.75 + .6 * swell), d < .002 && g.z > .01 ? line * min(.78, g.z * .42) : 0.);
}
/** 0보다 작은 자리를 0에서 a 사이로 접는다. 0에서 이어진다 */
float fold(float v, float a) { return v < 0. ? a - abs(mod(-v, 2. * a) - a) : v; }
vec4 page(vec2 w, float lod, vec3 fibre, out float wrong) { return w.y < hem(w.x) ? sheet(w, uRoll.y, lod, fibre, wrong) : sheet(vec2(w.x, w.y - uRoll.z), uRoll.x, lod, fibre, wrong); }
void main() {
  vec2 css = vec2(gl_FragCoord.x / uScreen.z, uScreen.y - gl_FragCoord.y / uScreen.z), ref = (css - uFit.xy) / uFit.z;
  vec3 dir = vec3(ref.x, uCam2.x * uCam.w - ref.y * uCam.z, -uCam2.x * uCam.z - ref.y * uCam.w);
  float tw = (uCam2.y + uCam.y) / dir.y; vec2 w = vec2(ref.x * tw / uCam2.z + .5, (uCam.x + dir.z * tw - GAP) / uCam2.w);
  float low = 1. - clamp(w.y, 0., 1.), inside = smoothstep(-.05, .03, w.x) * smoothstep(-.05, .03, 1. - w.x), sway = uRoll.w * low * low * smoothstep(-.10, .0, w.y) * inside * step(0., dir.y) * step(w.y, 1.); w.y += sway * .040;
  vec2 puv = (ref + vec2(0., sway * -.040 * uCam2.w * uCam2.x / (uCam2.y + uCam.y)) - uFrame.xy) / uFrame.zw;
  float tf = dir.z < 0. ? uCam.x / -dir.z : 1e6; vec2 P = vec2(ref.x * tf, dir.y * tf - uCam.y);
  vec2 raw = puv; puv.y = fold(puv.y, .018); puv.x = 1. - fold(1. - fold(puv.x, .03), .03);      // 아주 긴 창에서는 그림 위로 하늘이, 태블릿에서는 양옆으로 몇 점이 남는다. 가장자리의 양모 결을 작게 접어 잇는다
  vec4 a = texture(uPlateA, puv), b = texture(uPlateB, puv), c = texture(uPlateC, puv), d = texture(uPlateD, puv); float paper = smoothstep(.04, .94, d.g); a *= a; b *= b; c *= c; d *= d;
  vec3 light = a.r * uGlow[0] + a.g * uGlow[1] + a.b * uGlow[2] + a.a * uGlow[3] + b.r * uGlow[4] + b.g * uGlow[5] + b.b * uGlow[6] + b.a * uGlow[7] + c.r * uGlow[8] + c.g * uGlow[9] + c.b * uGlow[10] + c.a * uGlow[11] + d.r * uGlow[12];
  vec3 skin = texture(uColor, puv).rgb; skin *= skin * uKind.x; vec3 col = skin * light; light *= 1. + sway * .30 * paper;
  float dyed = 0., word = 0.; vec3 dye = vec3(0.); vec2 ax = dFdx(w) * uCam2.zw, ay = dFdy(w) * uCam2.zw;
  if (paper > .002) {
    vec2 bend = textureLod(uWarp, (clamp(w, 0., 1.) * (vec2(textureSize(uWarp, 0)) - 1.) + .5) / vec2(textureSize(uWarp, 0)), 0.).rg; w += bend; vec2 at = w * uCam2.zw; vec3 fibre = wool(at * .62, ax * .62, ay * .62); float grit = textureGrad(uGrain, at * .23 + .37, ax * .23, ay * .23).r;
    if (uSpot.w > .001) { vec2 q = (w - uSpot.xy) * uCam2.zw; float r = length(q * vec2(1., .94)) / uSpot.z; light += vec3(1., .74, .46) * (1. - smoothstep(.70, 1.22, r)) * uSpot.w * .20 * paper; }      // 노래하는 낱말에 앉는 따뜻한 빛
    col = skin * light; fine = log2(max(1., float(textureSize(uSheet, 0).x) * tw / (uCam2.z * uFit.z * uScreen.z))); float bad; vec4 k = page(w, 0., fibre, bad);
    // 앞 천의 아랫단과 그 밑의 그늘. 단은 실로 박았다
    float up = hem(w.x), cut = (w.y - up) * uCam2.w, behind = 1. - step(0., cut), open_ = step(.001, uRoll.z + uPeek), shade = open_ * behind * mix(.62 * exp(min(cut, 0.) * 15.), .55 * exp(min(cut, 0.) * 5.) + .20 * exp(min(cut, 0.) * 1.3), smoothstep(0., .22, uRoll.z));
    float lip = open_ * (1. - behind), seam = lip * (1. - smoothstep(.012, .022, abs(cut - .085))) * step(fract(at.x / .150), .60) * smoothstep(.02, .04, w.x) * smoothstep(.02, .04, 1. - w.x);
    light *= 1. - shade; col *= (1. - shade) * (1. + .30 * lip * exp(-max(cut, 0.) * 22.) - .28 * lip * smoothstep(.05, .0, cut)); col *= mix(1., .40, clamp(k.z, 0., 1.) * (1. - k.x));
    float shine = dot(light, vec3(.30, .55, .15)), nap = .70 + .62 * fibre.r; vec3 yarn = mix(CREAM, vec3(.40, .42, .47), bad) * k.y * nap;
    col = mix(col, yarn * mix(light * 1.15 + shine * .20 + .24, vec3(1.22, 1.13, .98), k.y == 1. ? .72 : .46), k.x); col = mix(col, vec3(.80, .78, .74) * (light * .9 + .06), max(k.w, seam * .9) * (1. - k.x)); word = k.x;
    // 다 부른 줄은 천 뒤에 불이 켜진다. 불빛은 아래에서 차오르고, 그 앞의 글자는 짙은 남색 그림자로 읽힌다
    float mine = uTone[int(behind > .5 && open_ > .5 ? uRoll.y : uRoll.x)], v = behind > .5 ? w.y : w.y - uRoll.z;
    if (mine > .001) { float edge = mine > .999 ? 9. : mine * 1.24 - .12; edge += (noise(vec2(w.x * 6., mine * 4.)) - .5) * .10; dyed = paper * smoothstep(-.13, .13, edge - v) * smoothstep(.45, .92, uDim.x);
      vec2 mid = (w - vec2(.5, .40)) * vec2(1.7, 1.5); float lum = max(skin.r, max(skin.g, skin.b)) / uKind.y, fold = a.g * 1.5 + a.r * .9, glow_ = (.80 - .62 * dot(mid, mid)) * (.62 + .40 * clamp(lum, .3, 1.6)) * (.74 + .62 * clamp(fold, 0., .8)) * (1. - .75 * shade) * mix(1., .72, clamp(k.z, 0., 1.)); dye = lamplit(clamp(glow_ + .10 * (grit - .5), 0., 1.));
      dye = mix(dye, mix(vec3(.065, .080, .165), vec3(.200, .215, .330), clamp((k.y - .7) * .8 + (fibre.r - .5) * .5, 0., 1.)), k.x * .97); dye = mix(dye, vec3(.62, .33, .06), max(k.w * .95, seam * .7) * (1. - k.x)); }
  }
  float burn = 0., heat = 1.; vec2 n2 = vec2((P.x / ((P.y + uCam.y) * uCam.w + uCam.x * uCam.z) - uCount.x) / uCount.z + .5, 1. - (P.y - uCount.y) / uCount.w), cx = clamp(dFdx(n2), -.1, .1), cy = clamp(dFdy(n2), -.1, .1), gx = clamp(dFdx(P), -1., 1.), gy = clamp(dFdy(P), -1., 1.);
  if (paper < .998 && tf < 1e5) {
    float bare = 1. - paper, unit = tf / (uFit.z * uScreen.z), wide = unit * length(dir) / -dir.z, half_ = uRoad.y, n = uRoad.x, inRoad = 1. - smoothstep(half_, half_ + wide, abs(P.x)), x = (P.x + half_) / (2. * half_) * n, lane = clamp(floor(x), 0., n - 1.), body = smoothstep(uDim.y - .5, uDim.y + .3, P.y) * (1. - smoothstep(uCam2.y - .25, uCam2.y - .15, P.y));
    vec3 fibre = textureGrad(uGrain, P * .62, gx * .62, gy * .62).rgb, amb = light * .8 + .05 * vec3(.55, .70, 1.); float nap = .72 + .56 * fibre.r;
    col *= mix(1., .66 + .74 * fibre.r, inRoad * bare * (1. - smoothstep(3., 9., P.y)));
    // 줄 사이의 실땀
    float line = abs(x - floor(x + .5)) * 2. * half_ / n, inner = step(.5, x) * step(x, n - .5), dash = smoothstep(0., wide * 1.2, .11 - abs(fract(P.y / .44) - .5) * .44 * .72);
    float sew = (1. - smoothstep(.013, .013 + unit * 1.2, line)) * inner * dash * body; for (int i = 0; i < 6; i++) sew = max(sew, (1. - smoothstep(.010, .010 + wide, abs(P.y - uBars[i]))) * inRoad * step(.05, P.y) * step(P.y, uCam2.y - .2) * step(fract(P.x / .20), .55) * .45);
    col = mix(col, CREAM * nap * amb, sew * bare * .55);
    // 방금 친 줄에 번지는 등불
    float hit = uLane[int(lane)], mid = 1. - 2. * abs(fract(x) - .5), pad = mid * mid * (3. - 2. * mid) * 1.25, lit = hit * inRoad * pad * (P.y > 0. ? exp(-P.y * .55) : exp(P.y * 3.2)) * .50;
    vec2 shot = uShot[int(lane)]; if (shot.y > .002) { float q = shot.x - P.y; lit += shot.y * inRoad * pad * step(0., P.y) * step(P.y, uCam2.y) * (q > 0. ? exp(-q * .62) : exp(q * 4.)) * 1.1; }
    { float q = min(lit, 1.) * bare; col = col * (1. + 9. * q) + vec3(1., .66, .30) * nap * q * q * q * .7; }      // 옅은 자리는 천이 제 남색으로 밝아지고, 짙은 자리만 노랗다. 주황을 섞으면 스러지며 갈색이 된다
    // 치는 선은 두 가닥으로 꼰 굵은 털실이다
    { float r = .062, s = P.y - (abs(P.y) < .75 ? string_(P.x, half_) : 0.), q = clamp(s / r, -1., 1.), round_ = sqrt(max(0., 1. - q * q)), core = (1. - smoothstep(r - wide * .6, r + wide * .6, abs(s))) * inRoad, twist = .5 + .5 * sin((P.x / .145 + q * .40) * 6.2832);
      col *= 1. - .60 * inRoad * exp(-pow((s + .055) / .11, 2.)) * bare; vec3 yarn = mix(vec3(.98, .84, .58), vec3(1., .68, .22), clamp(hit * 1.3, 0., 1.)) * (.34 + .66 * round_) * (.55 + .45 * smoothstep(.05, .65, twist)) * nap * (.78 + 1.0 * hit); col = mix(col, yarn * uRoad.z + col * (1. - uRoad.z), core * bare); }
    // 이어친 수는 길에 덧댄 펠트 조각이다
    if (n2.x > 0. && n2.x < 1. && n2.y > 0. && n2.y < 1.) { float num = textureGrad(uCombo, n2, cx, cy).r, under = textureLod(uCombo, n2 - vec2(.006, .020), 2.4).r; col *= 1. - .45 * under * (1. - num) * min(1., uRoad.w * 1.6); col = mix(col, CREAM * nap * (amb * .6 + .42), num * min(1., uRoad.w * 1.9)); }
    // 긴 음의 꼬리는 두 방석을 잇는 펠트 띠다. 누르고 있으면 속에서 불이 켜진다
    for (int i = 0; i < 8; i++) { vec4 q = uTail[i], b_ = uBurn[i]; if (q.y <= 0.) break; float long_ = max(q.w - q.z, .001), s = clamp((P.y - q.z) / long_, 0., 1.), lean = (b_.z - q.x) / long_ * 6. * s * (1. - s), across = (P.x - mix(q.x, b_.z, s * s * (3. - 2. * s))) * inversesqrt(1. + lean * lean) / (abs(b_.z - q.x) > .01 ? 1. - 1.9 * s * (1. - s) : 1.), r = min(q.y, long_ * .5), sd; vec2 e = abs(vec2(across, P.y - (q.z + q.w) * .5)) - vec2(q.y, long_ * .5) + r; sd = length(max(e, 0.)) + min(max(e.x, e.y), 0.) - r;
      float past = smoothstep(-wide, wide, P.y - b_.w), body_ = (1. - smoothstep(-wide, wide, sd)) * past, u = across / q.y, side = u * u, on = min(1., b_.x * 1.6), stitch = (1. - smoothstep(.055, .055 + unit / q.y * 1.2, abs(abs(u) - .72))) * step(fract(P.y / .26), .58);
      col *= 1. - .5 * past * on * bare * exp(-max(sd, 0.) * 9.) * (1. - body_); vec3 band = CREAM * nap * (1. - .55 * side * side) * (.85 - .20 * u) * (amb * .55 + .10); band = mix(band, NAVY * 2., stitch * .85); col = mix(col, band, body_ * on * bare); float l_ = b_.y * body_; if (l_ > burn) { burn = l_; heat = (.92 - .50 * side) * (.72 + .5 * fibre.r) * (1. - .7 * stitch); } }
  }
  float edge = mix(1., smoothstep(0., .16, min(raw.x, 1. - raw.x)), smoothstep(0., 60., uScreen.x * .5 / uFit.z + uFrame.x)) * mix(1., smoothstep(0., .13, 1. - raw.y), smoothstep(0., 12., (uScreen.y - uFit.y) / uFit.z - uFrame.y - uFrame.w));      // 그림이 화면보다 좁거나 낮으면 남는 자리는 어둠으로 스민다
  col *= edge * uDim.x;
  vec3 e = agx(col * 1.12); e = mix(e, dye, dyed); e = mix(e, lamplit(clamp(heat, 0., 1.)), burn * uDim.x); e += (hash(gl_FragCoord.xy + fract(uScreen.w) * 61.) - .5) / 150.;
  outColor = vec4(e, paper);
}`,L=`${p}${y}
in vec2 vAt; in vec3 vOn; in vec2 vTop; out vec4 outColor;
uniform vec4 uScreen, uFit, uFrame, uBody; uniform sampler2DArray uJelly; uniform sampler2D uLabel, uPlateD, uGrain; uniform vec4 uPick, uLight, uWord[4], uPeak, uFace, uWaist[3]; uniform vec3 uWordAt[4], uBack, uEdgeA, uEdgeB; uniform vec2 uInk; uniform float uFull;      // 뜻은 shader.mjs의 젤리와 같다
// 양 끝은 그대로 두고 가운데 토막은 늘이는 대신 거울처럼 접어 되풀이한다. 늘이면 털과 실땀이 길어진다
vec2 place(vec2 p, vec3 e) {
  float half_ = uBody.x * .5 + .245, l = p.x + half_, r = half_ - p.x, m = 2. * half_ - 1.03, own = uFull - 1.03 - 2. * e.x, x;
  if (m > .02) { if (l < .515) x = l + e.x; else if (r < .515) x = uFull - r - e.x; else { float n = max(1., 2. * floor(m / own * .5) + 1.), q = (l - .515) / m * n, f = mod(q, 2.); x = .515 + e.x + own * (f > 1. ? 2. - f : f); } } else x = l <= r ? l + e.x : uFull - r - e.x;
  return vec2((x - uFull * .5) / 2.4 + .5, (.70 - p.y * e.y - e.z) / 1.5);
}
vec4 read(vec2 p, vec2 slope, float soft) { vec2 dx = vec2(max(slope.x, soft) / 2.4, 0.), dy = vec2(0., max(slope.y, soft) / 1.5); vec4 a = textureGrad(uJelly, vec3(place(p, uEdgeA), uPick.x), dx, dy), b = textureGrad(uJelly, vec3(place(p, uEdgeB), uPick.y), dx, dy); return mix(a, b, uPick.z); }
void main() {
  float slim = 1.; int which = 0; for (int i = 0; i < 3; i++) { vec4 w = uWaist[i]; float d = max(abs(vAt.x - w.x) - w.w, 0.); slim += w.y * exp(-d * d * w.z); if (w.y > 0. && vOn.x > w.x) which = i + 1; }
  vec2 body = vec2(vAt.x, uInk.x + (vAt.y - uInk.x) * slim); vec4 seat = uWord[which]; vec3 spot = uWordAt[which]; bool long_ = uBody.w < 0.;
  vec2 slope = vec2(abs(dFdx(vAt.x)), abs(dFdy(vAt.y)) * slim), q = uFace.y > 0. ? vec2(vTop.x, vTop.y - uFace.x) / uFace.yz : (vOn.xy - vec2(spot.x, uInk.x)) / spot.yz, luv = mix(seat.xy, seat.zw, vec2(q.x, -q.y) * .5 + .5), lx = dFdx(luv), ly = dFdy(luv), tx = dFdx(vTop) * .62, ty = dFdy(vTop) * .62;
  float mid = long_ ? smoothstep(.0, .05, vOn.z) * (1. - smoothstep(.95, 1., vOn.z)) : 0.; vec4 t = read(body, slope, mid * .10); float cover = smoothstep(.10, .90, t.b), inner = max(read(body, slope, .085).a, t.a * .8), nap = mix(1., .66 + .68 * textureGrad(uGrain, vTop * .62, tx, ty).r, mid);
  vec3 e = vec3(t.rg * t.rg, inner * inner) * uPeak.xyz, on = mix(uLight.xyz, uBack, vOn.z);
  // 위에서 오는 빛은 가로등이라 따뜻하고, 뒤에서 오는 빛은 달과 천에서 돌아와 푸르다. 남색 실땀은 회색으로 담겨 있으니 어두운 데에 남색을 돌려준다
  float dark = smoothstep(.10, .34, sqrt(e.x)); vec3 hue = mix(vec3(.30, .42, .95), vec3(1., .905, .745), dark); vec3 col = hue * nap * (e.x * on.x * vec3(1.06, .97, .86) + e.y * on.y * vec3(.95, .92, .98) + e.z * uPeak.w * vec3(1., .80, .52)) * 1.62;
  float word = 0., rise = 0., run = uFace.y > 0. ? exp(-pow((vTop.y - uFace.w) * 1.1, 2.)) * cover : 0.;
  if (abs(q.x) < 1. && abs(q.y) < 1. && uInk.y > 0.) { word = smoothstep(.24, .74, textureGrad(uLabel, luv, lx, ly).r) * cover * uInk.y; rise = (textureLod(uLabel, luv + vec2(0., .0012), 1.8).r - textureLod(uLabel, luv - vec2(0., .0012), 1.8).r) * uInk.y * cover; }      // 남색 펠트를 오려 붙인 글자. 위쪽 가장자리가 빛을 받고 아래에 그늘이 진다
  float lum = max(col.r, max(col.g, col.b)); col *= 1. - clamp(-rise, 0., 1.) * .34 * (1. - word); col = mix(col, NAVY * (.24 + .50 * lum) * (1. + 2.6 * clamp(rise, 0., 1.)), word);
  float hot = e.z * on.z * .34, lamp = smoothstep(.0, .09, hot) * cover; vec3 fire = lamplit(clamp(.18 + hot * .95 * nap + e.x * on.x * .30, 0., 1.)); fire = mix(fire, vec3(1., .945, .80), run * .6); fire = mix(fire, vec3(.070, .085, .170) * (1. + 1.2 * clamp(rise, 0., 1.)), word);
  // 길에 지는 그늘. 떠오르면 옅어진다
  float down = clamp((.02 - body.y) / .34, 0., 1.), under = long_ ? 0. : textureLod(uJelly, vec3(place(vec2(body.x, body.y * 1.0 + .16), uEdgeA), uPick.x), 4.6).b * .62 * (1. - .7 * down), alpha = max(cover, under * (1. - cover)); vec3 out_ = mix(agx(col * 1.12), fire, lamp) * cover;
  if (uPick.w > .5) { vec2 css = vec2(gl_FragCoord.x / uScreen.z, uScreen.y - gl_FragCoord.y / uScreen.z), puv = ((css - uFit.xy) / uFit.z - uFrame.xy) / uFrame.zw; float hide = smoothstep(.10, .55, 1. - textureLod(uPlateD, puv, 0.).g), over = textureLod(uPlateD, puv - vec2(0., .0065), 1.8).g; out_ *= hide * (1. - .60 * over); alpha *= hide; }
  outColor = vec4(out_, alpha) * uLight.w;
}`,S=`${p}
in vec2 vAt; out vec4 outColor; uniform sampler2D uLabel, uGrain; uniform vec4 uWord, uTint; uniform float uBlur, uHollow, uFlat;
void main() {
  vec2 uv = mix(uWord.xy, uWord.zw, vec2(vAt.x, -vAt.y) * .5 + .5); float nap = texture(uGrain, uv * 9.).r, on = step(uv.y, uWord.w), c = smoothstep(.22, .78, texture(uLabel, uv).r) * on, d = (uWord.w - uWord.y) * uBlur, trail = 0., all = 0.;
  if (uHollow > 0.) { float rim = textureLod(uLabel, uv, 1.2).r * on; c = mix(c, smoothstep(.10, .40, rim) * (1. - smoothstep(.52, .86, rim)), uHollow); }
  if (uBlur > .02) { for (int i = 1; i <= 12; i++) { float q = (float(i) - .5 + hash(gl_FragCoord.xy)) / 12., k = (1. - q) * (1. - q); vec2 p = uv - vec2(0., d * q); all += k; trail += p.y > uWord.y && p.y < uWord.w ? textureLod(uLabel, p, 2.2).r * k : 0.; } trail *= .42 / all; }
  float up = (textureLod(uLabel, uv + vec2(0., .0014), 2.).r - textureLod(uLabel, uv - vec2(0., .0014), 2.).r) * on, shade = textureLod(uLabel, uv - vec2(.0004, .0016), 3.).r * on * .55 * (1. - c); vec3 body = uTint.rgb * clamp(.80 + .30 * nap + .30 * up, 0., 1.12);
  outColor = uFlat > .5 ? vec4(body * c, max(c, shade)) * uTint.a : vec4(mix(vec3(.96, .86, .66) * trail, body, c), max(max(c, trail), shade)) * uTint.a;
}`,W=`#version 300 es
in vec2 aAt; uniform vec4 uScreen, uAt, uMove, uBox; uniform float uShade; out vec2 vAt;
void main() {
  vAt = aAt * vec2(.5, -.5) + .5; vec2 p = uShade > .5 ? vec2(aAt.x * .40, aAt.y * .17 + .02) * (1. - uMove.w * .8) : vec2(mix(uBox.x, uBox.y, aAt.x * .5 + .5) * uMove.y, mix(uBox.z, uBox.w, aAt.y * .5 + .5) * uMove.z + uMove.w); if (uShade < .5) p.x += p.y * uMove.x;
  vec2 c = uAt.xy + vec2(p.x, -p.y) * uAt.z; gl_Position = vec4(c.x / uScreen.x * 2. - 1., 1. - c.y / uScreen.y * 2., 0., 1.);
}`,D=`${p}${y}
in vec2 vAt; out vec4 outColor; uniform sampler2D uColor, uLit, uMask; uniform vec3 uPose, uGlow[4]; uniform float uShade, uShow, uWho, uCount5, uDim_;
vec4 frame(float pose) { vec2 uv = (vec2(uWho, pose) + clamp(vAt, .004, .996)) / vec2(uCount5, 3.); vec3 c = texture(uColor, uv).rgb; float m = texture(uMask, uv).r; vec4 l = vec4(texture(uLit, uv * .5).r, texture(uLit, uv * .5 + vec2(.5, 0.)).r, texture(uLit, uv * .5 + vec2(0., .5)).r, texture(uLit, uv * .5 + .5).r); l *= l; return vec4(c * c * 1.9 * (l.x * uGlow[0] + l.y * uGlow[1] + l.z * uGlow[2] + l.w * uGlow[3]), m); }
void main() {
  if (uShade > .5) { vec2 p = vAt * 2. - 1.; float k = exp(-dot(p, p) * 3.2) - .04; outColor = vec4(0., 0., 0., max(k, 0.) * .72) * uShow; return; }
  vec4 a = frame(uPose.x), b = frame(uPose.y); vec4 c = mix(vec4(a.rgb * a.a, a.a), vec4(b.rgb * b.a, b.a), uPose.z); vec3 rgb = c.rgb / max(c.a, .002); outColor = vec4(agx(rgb * 1.12 * uDim_) * c.a, c.a) * uShow;
}`,q=["moon","key","up1","up2","up3","up4","box","s1","s2","w1","w2","w3","w4"],b=[.4,.56,1],g=[1,.76,.47],n=[1,.64,.3],z=[1,.7,.28],R={tall:[["mongle",-2.62,8.75,.34],["noya",2.62,8.75,.34]],wide:[["yuzu",-4.42,3.7,.4],["mongle",-3.05,3.05,.4],["solio",2.98,3.05,.38],["noya",4.06,3.95,.41],["bito",5.1,3,.4]]},f=(o,a=0,e=1)=>Math.min(e,Math.max(a,o)),C=o=>o*o*(3-2*o),m=(o,a,e)=>C(f((o-a)/(e-a))),B={name:"hangul",dir:"felt/",grain:"wool.webp",color:!0,plates:[...q,"mask"],packs:[[0,1,2,3],[4,5,6,7],[8,9,10,11],[12,13,13,13]],extra:["choir-color.webp","choir-light.webp","choir-mask.webp"],paper:{tall:[5,3.7],wide:[8.6,2.36]},sheet:{tall:[1152,852,71],wide:[2304,632,79]},letters:.74,rise:.024,most:2.7,high:820,top:414,flat:!0,fly:[.98,.9,.72],shaders:{stage:G,pad:L,fly:S},glow(o,a){const e=o.light,l=o.won??1,t=(e[2]-.62)*.35,c=e[8]+e[9],u=(r,x,d)=>r.map(s=>s*x*a[d]),i=[u(b,.62+.95*e[0],0),u(g,.3+1.05*e[1]+.1*t,1)];for(let r=0;r<4;r+=1)i.push(u(n,.16+1.05*e[3+r],2+r));return i.push(u(z,.95*e[7],6),u(n,.16+.1*t+1.15*e[8],7),u(n,.16+.1*t+1.15*e[9],8)),[m(l,.2,.42),m(l,.66,.86),m(l,.42,.66),.22+.78*m(l,.02,.2)].forEach((r,x)=>i.push(u(n,.04+r*(.92+.1*c),9+x))),new Float32Array(i.flat())},choir(o,a,e){const l=o.beat??0,t=Math.floor(l),c=l-t,u=f((o.light[8]+o.light[9])*1.4),i=o.glee??0;return R[a].map(([v,r,x,d],s)=>{const h=(t+s)%2?1:-1,k=e?0:Math.exp(-c*4.2)*Math.cos(c*9),F=e?0:u*4*c*(1-c)*((t+s)%2?.13:.07),w=e?0:u*Math.exp(-c*9)*.07+.022*k,_=(Math.floor(l/2)+s)%4===1?1:0,P=e?0:i>.5||u>.55?2:_&&i>.12?1:0;return{who:v,x:r,y:x,size:d,pose:P,lean:e?0:h*(.045+.05*u)*C(f(1-c*1.15))-h*.02,wide:1+w,tall:1-w,lift:F+(v==="solio"?.1+(e?0:.025*Math.sin(l*1.57)):0)}})},friend:(o,a)=>{const e=o.light,l=.2+.75*e[7]+.55*(e[8]+e[9])+.18*(e[3]+e[4]+e[5]+e[6]);return new Float32Array([b.map(t=>t*(.34+.55*e[0])*a[0]),g.map(t=>t*(.3+.62*e[1])*a[1]),z.map(t=>t*l*a[2]),[1,1,1].map(t=>t*.9*a[3])].flat())}};export{S as FLY_FRAG,D as FRIEND_FRAG,W as FRIEND_VERT,B as HANGUL,L as PAD_FRAG,G as STAGE_FRAG};
