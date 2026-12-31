import{dress as e}from"../../view/light.mjs";const a=[.991,.631,.02],l=[.82,.658,.383],t=e({ink:`#define NOIR
#define BORELAMP vec3(.991, .631, .020)
#define ALB(c) vec3(dot(c, vec3(.32, .56, .12)))
#define RED(c, s) mix(vec3(.40), vec3(.991, .631, .020), clamp(lit(s), 0., 1.))
#define SHINE(c) shine(c)`,grade:`vec3 grade(vec3 c) {
  c = max(c, 0.) * 1.10;
  float l = dot(c, vec3(.2126, .7152, .0722)), y = max(c.r - c.b, 0.) * .6832, all = max(l, y), k = smoothstep(.25, .85, y / max(all, 1e-5));          // k: 노란 불의 몫. 전조등이나 달빛에 살짝 도는 온기는 흑백으로 둔다
  float t = (all * (2.51 * all + .03)) / (all * (2.43 * all + .59) + .14), v = pow(clamp(t, 0., 1.), 1. / 2.2);
  vec3 lamp = mix(vec3(1., .819, .154), vec3(1., .955, .74), smoothstep(1.4, 6., all));          // 등의 한가운데만 흰빛으로 탄다
  c = v * mix(vec3(1.), lamp, k * smoothstep(.10, .46, v));          // 어두운 노랑은 흙빛으로 탁해지니, 빛이 스러지는 데서는 회색으로 빠진다
  return c + (hash(gl_FragCoord.xy + fract(uEye.w) * 61.) - .5) / 110.;          // 고운 필름의 알갱이
}
/** 등 둘레의 빛무리. 겹쳐 더해도 레몬빛으로 튀지 않게, 밝아질수록 같은 노랑에서 흰빛으로만 간다 */
vec3 shine(vec3 c) { float a = max(c.r, 0.), k = clamp((c.r - c.b) / max(c.r, 1e-4) * 1.02, 0., 1.); return (1. - exp(-a * 1.25)) * mix(vec3(1.), mix(vec3(1., .819, .154), vec3(1., .965, .78), smoothstep(.75, 1.9, a)), k); }`});export{a as GOLD,t as HEAD,l as WASH};
