// 쪼개 둔 항구 전체를 한 번에 그린다. 조각의 자리와 회전은 작은 그림 한 장에 담아 꼭짓점이 읽어 간다.
// 구운 그림은 한 점이 16cm라 큰 빛과 색만 맡고, 벽돌과 골판, 창 안의 방, 젖은 바닥은 화면 점마다 새긴다.
import * as THREE from '../three.module.js'
import {shared, lit, out, eyed} from './glsl.mjs'
import {EARTH} from '../logic/ruin.mjs'
import {grit} from './grit.mjs'
const WIDE = 768, CLIP = 0x3000 // 자르는 면 하나
const LOT = [-132, -164, 264, 232] // 건물 자리를 담는 그림이 덮는 땅
// 건물이 뽑혀 나가면 드러날 자리. 빨강은 벽에서 안으로 들어온 만큼, 초록은 방이 나뉜 집인지 통으로 트인 창고인지. 땅에 닿는 기초만 본다. 차양이나 계단까지 넣으면 멀쩡한 건물 둘레에 집터가 비친다
function lots({pack}, {position, piece}) {
  const W = 512, H = 448, [X, Z, wide, deep] = LOT, M = 180/32767, IN = .45, d = new Uint8Array(W*H*4), box = new Map() // IN: 기초의 바깥 금에서 벽까지
  for (let v = 0; v < piece.length; v++) { const h = pack.home?.[piece[v]]; if (!(h > 39 && h < 84) || h === 44 || h === 49) continue; const x = position[v*4]*M, y = position[v*4+1]*M, z = position[v*4+2]*M; let b = box.get(h); if (!b || y < b[4]-.15) box.set(h, b = [x, x, z, z, y]); if (y < b[4]+.15) { b[0] = Math.min(b[0], x); b[1] = Math.max(b[1], x); b[2] = Math.min(b[2], z); b[3] = Math.max(b[3], z) } }
  for (const [h, [x0, x1, z0, z1]] of box) {
    const town = h > 59, round = h > 44 && h < 49, cx = (x0+x1)/2, cz = (z0+z1)/2
    for (let j = Math.max(0, Math.floor((z0-8-Z)/deep*H)); j < Math.min(H, (z1+8-Z)/deep*H); j++) for (let i = Math.max(0, Math.floor((x0-8-X)/wide*W)); i < Math.min(W, (x1+8-X)/wide*W); i++) {
      const x = X+(i+.5)/W*wide, z = Z+(j+.5)/H*deep, a = (round ? (x1-x0)/2-Math.hypot(x-cx, z-cz) : Math.min(x-x0, x1-x, z-z0, z1-z))-IN, v = Math.max(1, Math.min(255, Math.round(127.5+a*16))), k = (j*W+i)*4; if (v > d[k]) { d[k] = v; d[k+1] = town ? 255 : 0 }
    }
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat); Object.assign(t, {magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true}); return t
}
export function pieces(ruin, art) {
  const n = ruin.n, high = Math.max(1, Math.ceil(n*3/WIDE)), data = new Float32Array(WIDE*high*4)
  for (let i = 0; i < n; i++) data.set(ruin.pack.center.subarray(i*3, i*3+3), (i*3+2)*4)
  const tex = new THREE.DataTexture(data, WIDE, high, THREE.RGBAFormat, THREE.FloatType)
  const geo = new THREE.BufferGeometry()
  const mixed = new THREE.InterleavedBuffer(art.position, 4), turned = new THREE.InterleavedBuffer(art.normal, 4) // 자리 셋과 잘린 면(또는 방 번호) 하나, 결 셋과 재질 번호 하나
  geo.setAttribute('position', new THREE.InterleavedBufferAttribute(mixed, 3, 0, true)); geo.setAttribute('cut', new THREE.InterleavedBufferAttribute(mixed, 1, 3, true))
  geo.setAttribute('normal', new THREE.InterleavedBufferAttribute(turned, 3, 0, true)); geo.setAttribute('kind', new THREE.InterleavedBufferAttribute(turned, 1, 3, true))
  geo.setAttribute('uv', new THREE.BufferAttribute(art.uv, 2, true))
  geo.setAttribute('piece', new THREE.BufferAttribute(art.piece, 1))
  geo.setIndex(new THREE.BufferAttribute(art.index, 1))
  const sunk = {value: 0}
  const mat = new THREE.ShaderMaterial({
      uniforms: {...shared, tPose: {value: tex}, tMap: {value: art.map || null}, tGlow: {value: art.glow || null}, tGrit: {value: grit()}, tLot: {value: lots(ruin, art)}, uSink: sunk}, defines: {SHADED: 1}, extensions: {clipCullDistance: true},
      vertexShader: `${eyed}uniform sampler2D tPose; uniform float uSink; attribute float piece,cut,kind;
varying vec3 vP,vM,vRest; varying vec2 vUv; varying vec4 vQ; varying float vOn,vCut,vKind,vWarm;
#ifdef GL_ANGLE_clip_cull_distance
out highp float gl_ClipDistance[1];
#endif
vec3 turn(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
void main(){int i=int(piece+.5)*3;ivec2 a=ivec2(i%${WIDE},i/${WIDE});
 vec4 p=texelFetch(tPose,a,0),q=texelFetch(tPose,a+ivec2(1,0),0),m=texelFetch(tPose,a+ivec2(2,0),0);vec3 c=m.xyz;vWarm=m.w;
 vRest=position.xyz*180.;vCut=cut*32767.;vKind=kind*127.;vP=p.xyz+turn(q,vRest-c);vM=normal;vQ=q;vUv=uv;vOn=p.w;vP.y-=uSink;vEye=eyeAt(modelViewMatrix);
#ifdef GL_ANGLE_clip_cull_distance
 gl_ClipDistance[0]=vP.y+(uSink>.01?.2:7.);
#endif
 gl_Position=projectionMatrix*modelViewMatrix*vec4(vP,1.);}`,
      fragmentShader: `${lit}
uniform float uSink; varying vec3 vP,vM,vRest,vEye; varying vec2 vUv; varying vec4 vQ; varying float vOn,vCut,vKind,vWarm; uniform sampler2D tMap,tGlow,tGrit,tLot;
vec3 turn(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
// 유리와 물기에 비치는 둘레: 어두운 하늘, 낮게 깔린 도시의 불빛, 거인 뒤의 창
vec3 sky(vec3 r){vec3 c=uSky*(.5+.9*max(0.,r.y))+vec3(1.,.62,.32)*uPower*.085*exp(-sq((r.y-.04)*6.5));if(uMoon>0.)c+=vec3(.34,.41,.50)*uMoon*open*pow(max(0.,dot(r,normalize(uMoonAt-vP))),6.);return c;}
// 창 안의 방. w: 창 가운데에서 잰 자리(미터), d: 안으로 들어가는 눈길(옆, 위, 안쪽), h: 창의 반너비, s: 방마다 다른 수
vec3 inside(vec2 w,vec3 d,float h,float s){
 vec3 o=vec3(w,0.),b=vec3(d.x>0.?2.1:-2.1,d.y>0.?1.4:-1.7,3.2+2.2*fract(s*7.3));d=normalize(d+vec3(1e-4));vec3 t=(b-o)/d;float k=min(t.x,min(t.y,t.z));vec3 q=o+d*k,L=vec3(1.1*(fract(s*31.)-.5),1.02,1.8),e=q-L;
 float hue=fract(s*5.1);vec3 c=hue<.42?vec3(.60,.50,.38):hue<.74?vec3(.36,.43,.44):vec3(.55,.36,.27);
 if(k==t.y)c=d.y>0.?vec3(.64,.62,.57):vec3(.25,.16,.10);
 else if(k==t.z){float f=q.x-(fract(s*17.)*2.4-1.5);if(abs(f)<.65&&q.y<.45)c*=mix(.16,.62,step(.16,fract(q.y*2.3))*step(.10,fract(f*2.9+floor(q.y*2.3)*.37)));else if(abs(f-1.25)<.34&&abs(q.y-.32)<.27)c=vec3(.13,.16,.17);} // 책장과 액자
 c*=1.9/(.55+dot(e,e)*.55);c+=vec3(1.4)*exp(-dot(e,e)*14.);
 float m=fract(s*43.);if(m<.36){float z=(.55+fract(s*3.)*.9)/d.z;if(z<k){vec2 p=(o+d*z).xy-vec2((m-.18)*6.,-.12);float a=max(smoothstep(.27,.245,length((p+vec2(0.,1.06))*vec2(1.,.24))),smoothstep(.13,.112,length(p*vec2(1.12,.90))));c*=1.-.94*a;}} // 창가에 선 사람
 float edge=h-abs(w.x),cur=h*(.10+.52*fract(s*11.)),drop=1.25-w.y,shut=fract(s*23.)>.55?.25+1.5*fract(s*29.):0.;
 if(edge<cur)c=mix(c,vec3(.50,.42,.32)*(.50+.32*sin(edge*34.+sin(w.y*2.+s*60.)*.8)),.90);if(drop<shut)c=vec3(.54,.48,.38)*(.62+.10*sin(w.y*70.))*(1.-.35*smoothstep(.10,.0,shut-drop)); // 커튼과 걷다 만 가리개
 float bar=max(step(edge,.07),max(step(abs(w.x),.038),step(abs(w.y-.42),.032)));return mix(c,vec3(.018),bar);}
void main(){
#ifndef GL_ANGLE_clip_cull_distance
 if(vP.y<-7.||(uSink>.01&&vP.y<-.2))discard; // 자르는 면을 못 쓰는 기기에서만 점마다 버린다. 버리는 셰이더는 뒤에 가려질 것까지 다 칠한다
#endif
 open=veiled(vP);int K=int(vKind+.5);bool cutIn=vCut>.5&&vCut<3.;float on=vOn*uPower,ao=1.,gloss=.12,lot=0.,dim=mix(1.,open,uUnder);
 vec3 N=normalize(vM),v=normalize(vEye-vP),base,baked=vec3(0);vec4 back=vec4(-vQ.xyz,vQ.w);bool lies=abs(N.y)>.75;vec3 T=lies?vec3(1.,0.,0.):normalize(vec3(N.z,0.,-N.x)),B=cross(N,T),c;vec2 tilt=vec2(0.),q=lies?vec2(vRest.x,-vRest.z):vec2(dot(vRest,T),vRest.y);
 if(K>=8&&K<=10){ // 창: 안에는 방이 있고 유리에는 밤이 비친다
  float s=vCut-100.,id=floor(s/100.),h=mod(s,100.)*.1;vec3 e=turn(back,-v),n=turn(vQ,N);vec2 w=(vUv-.5)*8.;w.y=-w.y;float nv=max(0.,dot(n,v)),f=.045+.95*p5(1.-nv);
  vec3 lamp=K==8?vec3(1.,.67,.38)*1.15:K==9?vec3(.72,.86,1.)*.95:vec3(.010,.011,.013);c=inside(w,vec3(dot(e,T),dot(e,B),-dot(e,N)),h,fract(id*.61803)+.013)*lamp*(K==10?1.:on*(.55+.75*fract(id*.377))*mix(1.7,1.,uMoon)+.008)*(1.-f)+sky(reflect(-v,n))*f*1.6+shine(vP,reflect(-v,n),90.)*(.10+f);
  c=finish(c,vP);gl_FragColor=vec4(c,1.);${out}return;}
 vec4 g=texture2D(tGrit,q*.41),G=texture2D(tGrit,q*.047+.37);
 if(vCut>1.5&&cutIn){base=vec3(.16,.13,.115)*(.5+.8*g.w);tilt=(g.xy*2.-1.)*.5;}
 else if(cutIn){ // 건물이 갈라진 자리: 층판과 칸막이벽이 잘려 있고, 그 사이로 방이 들여다보인다. 전기가 남은 방은 불이 켜져 있다
  vec3 room=vec3(4.7,3.4,5.3),o=vRest-vec3(0.,2.6,0.),id=floor(o/room),f=o-id*room,d=turn(back,-v)+vec3(1e-4),t=(room*step(0.,d)-f)/d;float k=min(t.x,min(t.y,t.z)),s=hash(id.xz*1.7+id.y*5.3),r=g.w;vec3 p=f+d*k,L=p-room*vec3(.5,.62,.5);
  vec3 wall=s<.38?vec3(.46,.38,.27):s<.68?vec3(.24,.31,.31):vec3(.44,.24,.17);if(k==t.y)wall=d.y>0.?vec3(.46,.44,.40):vec3(.21,.13,.075);
  else{float a=k==t.x?p.z:p.x,w=fract(s*17.)*2.2+1.2;wall*=p.y<.55?.62:1.;if(abs(a-w)<.62&&p.y<2.5)wall*=abs(a-w)<.52&&p.y<2.4?.30:.55;else if(abs(a-w-1.7)<.42&&abs(p.y-1.95)<.34)wall=vec3(.10,.115,.12);} // 굽도리와 문, 액자
  wall*=.62+.70*textureLod(tGrit,(k==t.x?p.zy:k==t.y?p.xz:p.xy)*.13+s,1.5).w; // 얼룩
  float cut=max(step(f.y,.42+r*.25),step(min(f.x,f.z),.20+r*.16));base=mix(wall/(1.+k*k*.16),vec3(.30,.285,.265)*(.55+.7*r),cut);tilt=(g.xy*2.-1.)*.4*cut;
  baked=(1.-cut)*step(fract(s*7.1),.46)*wall*vec3(1.,.66,.36)*(5./(.8+dot(L,L)*.5));}
 else{
  base=texture2D(tMap,vUv).rgb;base*=base;if(vUv.y>.988)base*=mix(3.,1.,smoothstep(.04,.2,max(base.r,max(base.g,base.b))));baked=texture2D(tGlow,vUv).rgb;baked*=baked*3.2;baked/=1.+.30*max(baked.r,max(baked.g,baked.b));vec3 was=base+.003;vec2 fw=fwidth(q);float px=max(fw.x,fw.y),run=lies?.5:G.z,fine=smoothstep(.10,.012,px);
  if(K==1){ // 벽돌
   vec2 s=vec2(.30,.10),a=q/s;a.x+=.5*mod(floor(a.y),2.);vec2 f=fract(a),id=floor(a),w=fw/s,e=smoothstep(vec2(0.),vec2(.05,.15)+w,min(f,1.-f));float lod=smoothstep(.62,.2,max(w.x,w.y)),m=e.x*e.y;
   base*=.72+.56*G.w;base=mix(base,mix(vec3(dot(base,vec3(.5)))+.012,base*(.60+.74*hash(id+.5)),m),lod);tilt=lod*vec2((1.-e.x)*sign(f.x-.5),(1.-e.y)*sign(f.y-.5))*.55+(g.xy*2.-1.)*.35*fine;base*=1.-.38*smoothstep(.55,.95,run);}
  else if(K==2||K==3){ // 골판
   float s=K==2?.28:.36,a=q.x/s,lod=smoothstep(.40,.12,fw.x/s),k=sin(a*6.2832),h=smoothstep(-.5,.5,k);tilt.x=-cos(a*6.2832)*smoothstep(.8,.2,abs(k))*.85*lod;ao=mix(1.,.55+.45*h,lod);base*=mix(1.,.72+.34*h,lod)*(.80+.42*G.w);
   float ru=smoothstep(.60,.80,run*.55+g.w*.45);base=mix(base,vec3(.085,.037,.018),ru*.75);gloss=.55*(1.-ru);}
  else if(K==4){ // 콘크리트와 돌. 물이 닿는 벽 밑은 젖어 어둡고 이끼가 낀다
   base*=(.66+.66*G.w)*(.86+.28*g.w)*(1.-.45*smoothstep(.55,.95,run));tilt=(g.xy*2.-1.)*.45*fine;if(!lies&&vRest.y<2.2){float low=smoothstep(1.5,.2,vRest.y+(g.w-.5)*.9);base*=mix(vec3(1.),vec3(.30,.38,.30),low);gloss=mix(gloss,.75,low);}
   float tar=lies&&N.y>0.?smoothstep(.13,.07,was.g):0.;if(tar>0.){ // 거인이 가장 많이 내려다보는 평지붕: 이어 붙인 방수포, 덧댄 자리, 빗물이 고였다 마른 얼룩
    vec2 z=vec2(1.5,8.),s=q/z;s.y+=hash(vec2(floor(s.x),3.));vec2 f=abs(fract(s)-.5),w=fw/z,a=q/vec2(5.3,4.1),j=floor(a),o=abs(fract(a)-.5+.3*vec2(hash(j)-.5,hash(j+9.)-.5))-vec2(.10+.12*hash(j+2.),.13);float lod=smoothstep(.45,.12,w.x),seam=max(smoothstep(.45-w.x,.5,f.x),smoothstep(.49-w.y,.5,f.y)),fix=step(hash(j+4.),.34)*smoothstep(.02+px*.2,0.,max(o.x,o.y)),pud=smoothstep(.50,.60,texture2D(tGrit,q*.034+.61).w*.6+G.w*.4);
    base=mix(base,(base*1.35+.022)*mix(1.,.74+.52*hash(floor(s)+.7),lod)*(1.+.8*seam*lod)*mix(1.,hash(j+6.)<.5?.55:1.6,fix)*(1.-.45*pud),tar);gloss=mix(gloss,.25+.75*pud,tar);}}
  else if(K==5){float ru=smoothstep(.60,.80,run*.5+g.w*.32+G.w*.18);base*=(.78+.46*G.w);base=mix(base,vec3(.088,.037,.017)*(.7+.6*g.w),ru*.72);tilt=(g.xy*2.-1.)*.16*fine;gloss=.65*(1.-ru);} // 칠한 쇠
  else if(K==6||K==7){ // 부두와 길바닥: 이음 줄, 바퀴 자국, 비가 고인 자리
   float s=K==6?5.:7.;vec2 j=abs(fract(q/s)-.5)*s,l=smoothstep(vec2(.05)+fw,vec2(.0),abs(j-s*.5));float line=max(l.x,l.y)*smoothstep(.5,.1,px),pud=smoothstep(.53,.62,texture2D(tGrit,q*.021+.2).w*.62+G.w*.38)*uWet;
   base*=(.66+.66*G.w)*(.84+.32*g.w)*(1.-.55*line)*(1.-.30*uWet)*(1.-.35*pud);tilt=(g.xy*2.-1.)*.40*fine*(1.-pud);gloss=mix(.22+.4*uWet,1.,pud);
   vec4 z=texture2D(tLot,(vRest.xz-vec2(-132.,-164.))/vec2(264.,232.));float e=(z.r*255.-127.5)/16.;lot=smoothstep(-.15-px,.15,e);
   if(lot>0.){ // 건물이 뽑혀 나간 자리: 단면에 보이던 그 방들의 바닥과 벽 밑동이 드러나고, 깨진 조각이 흩어져 있다
    vec2 R=vec2(4.7,5.3),i=floor(vRest.xz/R),f=vRest.xz-i*R;float s=hash(i*1.7),k=fract(s*13.7),far=smoothstep(.9,.2,px),w=fract(s*17.)*2.2+1.2,thick=.32+px*.4,town=step(.5,z.g),pile=texture2D(tGrit,vRest.xz*.024+.13).w;
    vec3 y=k<.40?vec3(.21,.125,.066)*(.70+.60*hash(vec2(floor(f.x/.55),i.y))):k<.60?mix(vec3(.27,.27,.25),vec3(.12,.15,.145),mix(.5,mod(floor(f.x/1.18)+floor(f.y/1.33),2.),far)):k<.82?vec3(.17,.06,.048)*(.9+.2*g.w):vec3(.18,.175,.16);y=mix(vec3(.165,.158,.145)*(1.-.30*smoothstep(.55,.75,texture2D(tGrit,vRest.xz*.06).w)),y,town);
    float wall=max(smoothstep(.50+px,.50,e),town*max(smoothstep(thick+px,thick,f.x)*step(.62,abs(f.y-w)),smoothstep(thick+px,thick,f.y)*step(.62,abs(f.x-w)))),stand=smoothstep(.36,.46,G.w),near=min(e,mix(9.,min(f.x,f.y),town));
    y=mix(y,vec3(.215,.20,.178),.12+.60*smoothstep(.46,.66,pile))*(.50+.50*smoothstep(.3,1.5,near))*(.75+.5*g.w);y=mix(y,vec3(.40,.375,.33)*(.7+.5*g.w),wall*stand);tilt=(g.xy*2.-1.)*.4*fine;gloss=.12; // 바닥재 위에 앉은 먼지와 남은 벽 밑동
    for(int n=0;n<2;n++){float r=n==0?.36:.74;vec2 a=vRest.xz*r+float(n)*vec2(3.7,8.1),c=floor(a),u=fract(a)-.5;float h=hash(c+float(n)*5.),t=h*6.283,b=fract(h*29.);u-=.18*vec2(cos(h*41.),sin(h*57.));u=vec2(cos(t)*u.x-sin(t)*u.y,sin(t)*u.x+cos(t)*u.y)+(g.xy-.5)*.16;vec2 o=abs(u)-vec2(.10+.20*fract(h*7.),.07+.13*fract(h*13.));float m=max(o.x,o.y),yes=step(b,.62*smoothstep(.54,.70,pile)+.22*smoothstep(1.8,.3,near))*far;
     y*=1.-.55*yes*smoothstep(.14,0.,m);y=mix(y,(b<.10?vec3(.20,.085,.055):vec3(.27,.255,.23))*(.62+.55*fract(h*19.)+.6*u.x),yes*smoothstep(.02+px*r,0.,m));} // 무너져 내린 조각은 벽 밑과 몇 군데에 무더기로 남는다
    base=mix(base,y,lot);}}
  else if(K==12){float a=q.x/.22,f=fract(a),lod=smoothstep(.6,.2,fw.x/.22);base*=(.7+.6*hash(vec2(floor(a),2.)))*mix(1.,smoothstep(.0,.10,min(f,1.-f)),lod*.8);}
  else base*=.85+.3*g.w;
  baked*=clamp((base+.003)/was,0.,2.2)*clamp(1.+dot(tilt,vec2(.30,.70)),.35,1.7);}
 vec3 n=turn(vQ,normalize(N+T*tilt.x+B*tilt.y));float nv=max(0.,dot(n,v));
 vec3 fill=base*max(1.-vOn,step(.988,vUv.y)*(cutIn?0.:1.)*.8)*(uFog>0.?vec3(.06,.07,.085):vec3(.42,.38,.34));
 fill+=(base+.006)*vOn*(1.-smoothstep(0.,.03,max(baked.r,baked.b)))*(uFog>0.?.05:.15+.20*lot*uPower)*(.55+.45*n.y); // 짐이 치워져 드러난 자리는 새까맣게 비지 않는다
 c=base*(uSky*ao*dim*(.55+.45*n.y)+lamps(vP,n,.15)*(.4+.6*ao))+baked*on+fill*dim;
 vec3 r=reflect(-v,n);float f=(.02+.75*p5(1.-nv))*(gloss+.22*uWet);c+=ao*f*sky(r)+shine(vP,r,mix(14.,60.,gloss))*gloss*.16*(1.+uWet);
 vec3 near=vP-uLampAt;float l2=dot(near,near);c+=base*vec3(1.,.90,.76)*uLamp*2.2/(1.+l2*.012)*max(0.,.1-dot(n,near)/sqrt(l2+.01)); // 배 가까이 떨어지고 날아드는 것은 배의 불빛을 아래에서 받는다
 c+=vWarm*(base*1.3+.012+.10*pow(max(0.,1.-nv),2.5))*(uMoon>0.?vec3(.17,.215,.28):vec3(1.,.90,.74)); // 손에 잡힐 것은 손의 온기로 밝아지고, 거인이 쥔 것과 날아오는 것은 창빛에 윤곽이 선다
 c=finish(c,vP);
 gl_FragColor=vec4(c,1.);${out}}`
    })
  const top = new THREE.Group()
  // 시내, 왼쪽 부두, 오른쪽 부두, 온 항구에 걸친 바닥. 고개를 돌려 보이지 않는 쪽은 통째로 그리지 않는다
  const side = Uint8Array.from({length: n}, (_, i) => { const c = ruin.pack.center; return ruin.pack.home?.[i] === EARTH ? 3 : c[i*3+2] < -98 ? 0 : c[i*3] < 0 ? 1 : 2 }), part = [[], [], [], []]
  for (let i = 0; i < art.index.length; i += 3) part[side[art.piece[art.index[i]]]].push(art.index[i], art.index[i+1], art.index[i+2])
  part.forEach((list, k) => {
    const g = new THREE.BufferGeometry(); for (const a in geo.attributes) g.setAttribute(a, geo.attributes[a]); g.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1))
    g.boundingSphere = new THREE.Sphere(...[[new THREE.Vector3(0, 25, -128), 135], [new THREE.Vector3(-70, 20, 0), 150], [new THREE.Vector3(70, 20, 0), 150], [new THREE.Vector3(0, 0, -20), 290]][k]); const m = new THREE.Mesh(g, mat); m.renderOrder = 3; top.add(m)
    m.onBeforeRender = r => { if (r.extensions.has('WEBGL_clip_cull_distance')) r.getContext().enable(CLIP) }; m.onAfterRender = r => { if (r.extensions.has('WEBGL_clip_cull_distance')) r.getContext().disable(CLIP) }
  })
  const glows = lights(tex, art, sunk), sync = (f = 1) => { if (ruin.draw(f)) paint() }; if (glows) top.add(glows)
  function paint() { // ruin.view에 든 자세를 그대로 올린다
    for (let i = 0; i < n; i++) { const p = i*8, k = i*12; for (let j = 0; j < 8; j++) data[k+j] = ruin.view[p+j] }
    tex.needsUpdate = true
  }
  // 손에 잡힐 조각을 은은히 밝힌다. lists: 손마다의 조각들
  const hot = new Map()
  function warm(lists, dt) {
    const want = new Set(lists.flatMap(l => l || [])); for (const i of want) if (!hot.has(i)) hot.set(i, 0)
    for (const [i, was] of hot) { const v = was+((want.has(i) ? 1 : 0)-was)*(1-Math.exp(-dt*13)); if (v < .01) hot.delete(i); else hot.set(i, v); data[i*12+11] = v < .01 ? 0 : v; tex.needsUpdate = true }
  }
  // 고개를 돌려 안 보이는 덩어리는 통째로 끄되, 제자리를 떠난 조각이 눈앞에 있으면 그리지 않는 일이 없게 한다. 시내의 것도 배 곁으로 쓰러지거나 내 손에 들려 있을 수 있다. 물밑에 가라앉은 것은 세지 않는다. eye, look: 눈의 자리와 보는 쪽(항구 미터), away: 시내를 등졌는지
  const big = Float32Array.from({length: n}, (_, i) => Math.hypot(...ruin.pack.half.subarray(i*3, i*3+3)))
  function cull(eye, look, away) {
    const v = ruin.view, c = ruin.pack.center, near = [false, false, false, false]
    for (let i = 0; i < n; i++) { const p = i*8, q = i*3; if (near[side[i]] || v[p+1]+big[i] < -6 || Math.abs(v[p]-c[q])+Math.abs(v[p+1]-c[q+1])+Math.abs(v[p+2]-c[q+2]) < 1) continue; const x = v[p]-eye.x, y = v[p+1]-eye.y, z = v[p+2]-eye.z; if (x*look.x+y*look.y+z*look.z > Math.hypot(x, y, z)*.36-big[i]) near[side[i]] = true }
    near.forEach((on, k) => { const m = top.children[k]; m.frustumCulled = !on; m.visible = on || k > 0 || !away })
  }
  sync(); paint()
  return {top, paint, warm, cull, city: top.children[0], sync, geo, sink(v) { sunk.value = v }}
}
// 등마다 빗속에 번지는 빛무리와, 가로등 아래로 내려오는 빛기둥. 등이 달린 조각이 넘어지면 함께 넘어지고 꺼진다. 한 판이 두 눈의 가운데를 마주 본다. 눈마다 돌려 세우면 빛무리가 둘로 갈린다
function lights(tex, art, sunk) {
  if (!art.lamp) return null
  const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.index = base.index; geo.attributes.position = base.attributes.position; geo.instanceCount = art.lampOf.length
  geo.setAttribute('lamp', new THREE.InstancedBufferAttribute(art.lamp, 4)); geo.setAttribute('whose', new THREE.InstancedBufferAttribute(art.lampOf, 1))
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({uniforms: {...shared, tPose: {value: tex}, uSink: sunk}, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `uniform sampler2D tPose;uniform float uFog,uPower,uSink;uniform vec3 uEye;attribute vec4 lamp;attribute float whose;varying vec2 vU;varying float vA,vCone;varying vec3 vTint;
vec3 turn(vec4 q,vec3 v){vec3 t=2.*cross(q.xyz,v);return v+q.w*t+cross(q.xyz,t);}
void main(){int i=int(whose+.5)*3;ivec2 a=ivec2(i%${WIDE},i/${WIDE});vec4 p=texelFetch(tPose,a,0),q=texelFetch(tPose,a+ivec2(1,0),0);vec3 c=texelFetch(tPose,a+ivec2(2,0),0).xyz,w=p.xyz+turn(q,lamp.xyz-c);w.y-=uSink;
 float hue=floor(lamp.w*.1+.01),s=lamp.w-hue*10.,d=distance(uEye,w),up=turn(q,vec3(0.,1.,0.)).y,wet=step(.0001,uFog);vTint=hue<.5?vec3(.84,.93,1.):hue<1.5?vec3(1.,.13,.06):vec3(1.,.62,.27);vA=p.w*uPower*exp(-d*uFog*.55)*step(-1.,w.y);vCone=(hue>.5&&hue<1.5||s>.9)?0.:smoothstep(.9,.98,up)*wet*exp(-d*.006);
 vec3 f=normalize(uEye-w),r=normalize(cross(vec3(0,1,0),f)),u=cross(f,r);float big=mix(3.4,5.6,wet)*(hue>.5&&hue<1.5?.6:1.);vec2 k=position.xy;vU=k*2.;vec3 o=(r*k.x+u*k.y)*big;
 if(vCone>.01){float y=position.y>0.?1.6:-8.;o=r*k.x*8.6+vec3(0.,y,0.);vU=vec2(k.x*8.6,y);}
 gl_Position=projectionMatrix*modelViewMatrix*vec4(w+f*min(.5,d*.2)+o,1.);}`,
    // 눈에 보이는 밝기로 바로 적는다. 가운데는 하얗게 달아오르고 둘레로 갈수록 제 빛깔로 번진다
    fragmentShader: `uniform float uTime,uFog;varying vec2 vU;varying float vA,vCone;varying vec3 vTint;float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec2 u=vCone>.01?vU/2.8:vU;float d=length(u),k=max(0.,1.-d),core=exp(-d*d*(uFog>0.?150.:70.)),a=k*k*k*k*(uFog>0.?.60:.34)+k*k*.07;if(vCone>.01&&vU.y<.1){float y=-vU.y,w=.25+y*.42,e=max(0.,1.-abs(vU.x)/w);a+=vCone*e*e*(3.-2.*e)*exp(-y*.26)*.30*(.72+.5*hash(floor(vec2(vU.x*9.,y*.8+uTime*9.))))*smoothstep(8.,4.5,y);}
 vec3 c=(vTint*a+mix(vTint,vec3(1.),.6)*core)*vA;if(max(c.r,c.b)<.004)discard;gl_FragColor=vec4(c,0.);}`}))
  mesh.frustumCulled = false; mesh.renderOrder = 8; return mesh
}
