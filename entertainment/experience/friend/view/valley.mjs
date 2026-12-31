// 헤드셋판의 골짜기: 먼 산 그림을 두른 하늘, 구름 바다, 솟은 봉우리와 소나무, 정자, 그리고 손님 발밑의 털
import {T,model,picture} from './kit.mjs'
import {SKY,HAZE,sky,dots} from './giant.mjs'
export function heaven(scene,map){
  map.wrapS=T.MirroredRepeatWrapping;map.anisotropy=8
  const m=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:sky({uMap:{value:map}}),vertexShader:'varying vec3 d;void main(){d=position;vec4 p=viewMatrix*vec4(position+cameraPosition,1.);gl_Position=projectionMatrix*p;gl_Position.z=gl_Position.w*.99999;}',
    // 그림의 해가 해가 뜨는 쪽에 오게 두른다. 위는 하늘빛, 아래는 안개로 이어진다
    fragmentShader:HAZE+`uniform sampler2D uMap;varying vec3 d;void main(){vec3 v=normalize(d);float az=atan(v.x,-v.z)-atan(uSun.x,-uSun.z),el=asin(v.y);vec2 q=vec2(az/1.5708+.5,(el+.235)/.884);
      vec2 dx=dFdx(q),dy=dFdy(q);if(abs(dx.x)>.5)dx.x=dy.y;if(abs(dy.x)>.5)dy.x=dx.y;vec3 c=textureGrad(uMap,vec2(q.x,clamp(q.y,.004,.996)),dx,dy).rgb;
      c=mix(c,vec3(.20,.42,.52),smoothstep(.80,1.25,q.y));c=mix(uMist,c,smoothstep(.17,.275,q.y));c=mix(c,fog(v),max(uVeil,1.-exp(-uThick*60.)));gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`})
  const o=new T.Mesh(new T.SphereGeometry(20,48,32),m);o.frustumCulled=false;o.renderOrder=5;/* 앞에 선 것이 다 그려진 뒤 빈 자리만 칠한다 */scene.add(o);return o
}
const LIT=`vec3 lit(vec3 c,vec3 n,float back){float s=max(0.,dot(n,uSun));return c*(uCool*(.55+.45*n.y)+uHot*(s*1.25+back)+uMist*.18*max(0.,-n.y));}`
// grain: 사람 크기로 다가서는 나무와 돌에는 잔결을 더한다
export function solid(map,normal,far=.0035,grain=0){
  return new T.ShaderMaterial({uniforms:sky({uMap:{value:map},uNor:{value:normal},uFur:{value:dots()},uGrain:{value:grain}}),vertexShader:'varying vec3 vW,vN,vR;varying vec2 q;void main(){q=uv;vR=position;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:HAZE+LIT+`uniform sampler2D uMap,uNor,uFur;uniform float uGrain;varying vec3 vW,vN,vR;varying vec2 q;void main(){vec3 n=normalize(vN),x=dFdx(vW),y=dFdy(vW);vec2 a=dFdx(q),b=dFdy(q);vec3 t=normalize(x*b.y-y*a.y+1e-6),u=normalize(cross(n,t)),k=texture2D(uNor,q).xyz*2.-1.;n=normalize(t*k.x+u*k.y+n*k.z);vec3 c=texture2D(uMap,q).rgb*1.25;if(uGrain>0.){vec3 p=vR*uGrain;vec2 a=abs(n.y)>.6?p.xz*vec2(.35,5.):vec2((p.x+p.z)*4.,p.y*.4);float f=texture2D(uFur,a).g,h=texture2D(uFur,a*3.1).g,line=abs(n.y)>.6?smoothstep(.0,.035,abs(fract(p.z*2.6)-.5)):1.;c*=(.62+.44*f+.30*h)*mix(.35,1.,line);}gl_FragColor=vec4(haze(lit(c,n,.04),vW,${far}),1.);
      #include <colorspace_fragment>
    }`})
}
const needles=map=>new T.ShaderMaterial({side:T.DoubleSide,uniforms:sky({uMap:{value:map}}),vertexShader:'attribute vec4 color;varying vec3 vW,vN;varying vec2 q;varying vec3 k;uniform float uTime;void main(){q=uv;k=color.rgb;vec3 p=position;p+=vec3(1.,.4,.7)*sin(uTime*1.4+position.x*7.+position.z*5.)*.006*color.b;vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader:HAZE+LIT+`uniform sampler2D uMap;varying vec3 vW,vN,k;varying vec2 q;void main(){vec4 t=texture2D(uMap,q);if(t.a<.36)discard;vec3 v=normalize(vW-cameraPosition);gl_FragColor=vec4(haze(lit(t.rgb*mix(.16,.95,k.x*k.x)*mix(vec3(.70,.86,.78),vec3(1.10,.98,.72),k.y),normalize(vN),.55*pow(max(0.,dot(v,uSun)),3.)),vW,.0035),1.);
    #include <colorspace_fragment>
  }`})
export async function valley(scene){
  const [far,cloud,needle,rocks,pa,pb,pav,...tx]=await Promise.all([picture('valley-far'),picture('cloud',false),picture('needle'),model('rocks'),model('pineA'),model('pineB'),model('pavilion'),...['rock-ledge','rock-peak','rock-crag','pineA','pineB','pavilion'].flatMap(n=>[picture(n+'-c'),picture(n+'-n',false)])])
  heaven(scene,far);const stone=['ledge','peak','crag'].reduce((o,k,i)=>(o[k]=solid(tx[i*2],tx[i*2+1]),o),{}),leaf=needles(needle),bark=[solid(tx[6],tx[7]),solid(tx[8],tx[9])]
  const rock=(k,s)=>{const m=new T.Mesh(rocks[k],stone[k]);m.scale.setScalar(s);return m},pine=(i,s)=>{const o=new T.Group(),g=i?pb:pa;o.add(new T.Mesh(g.trunk,bark[i]),new T.Mesh(g.leaf,leaf));o.scale.setScalar(s);return o},hut=new T.Mesh(pav.pavilion,solid(tx[10],tx[11],.0035,1.6))
  // 봉우리: 가까이 몇, 멀리 여럿. 손님의 앞은 친구에게 비워 준다
  const peaks=new T.Group();scene.add(peaks);[[-26,-20,'peak',17,.4],[30,-26,'crag',15,1.9],[-46,8,'crag',22,3.],[44,14,'peak',24,5.1],[-20,38,'crag',13,2.2],[26,44,'peak',18,.9],[-70,-52,'peak',38,2.7],[78,-60,'peak',42,4.4],[-96,36,'peak',46,1.1],[104,30,'crag',44,3.6],[4,86,'peak',40,5.6],[-58,90,'crag',38,.2]].forEach(([x,z,k,s,r],i)=>{
    const m=rock(k,s);m.position.set(x,-s*.12,z);m.rotation.y=r;peaks.add(m);for(const [a,h,z0] of [[r,.86,.30],[r+2.3,.70,.20]]){const t=pine((i+(a>r?1:0))%2,s*z0);t.position.set(x+Math.cos(a)*s*.13,s*(k==='peak'?h-.12:h-.36),z+Math.sin(a)*s*.13);t.rotation.y=a*3;peaks.add(t)}})
  const sea=ocean(scene,cloud,380,peaks.children.filter(o=>o.isMesh).flatMap(o=>[0,1,2].map(()=>[o.position.x,o.position.z,o.scale.x])));return {peaks,sea,rock,pine,hut}
}
// 구름 바다: 큰 덩이가 천천히 흐르고, 손님 가까이 오면 옅어져 얼굴에 판이 닿지 않는다
function ocean(scene,map,N=380,spots=[]){
  const g=new T.InstancedBufferGeometry(),p=new T.PlaneGeometry(1,1);g.index=p.index;g.setAttribute('position',p.attributes.position);g.setAttribute('uv',p.attributes.uv)
  const at=new Float32Array(N*4),way=new Float32Array(N*4);let s=5;const r=()=>(s=(s*16807)%2147483647)/2147483647
  const list=Array.from({length:N},(_,i)=>{const d=i<60?3+14*r():i<170?12+42*Math.sqrt(r()):40+180*Math.sqrt(r()),a=r()*6.283,near=spots[i-170];return near?{x:near[0]+(r()-.5)*near[2],z:near[1]+near[2]*.45,d:Math.hypot(near[0],near[1])}:{x:Math.cos(a)*d,z:Math.sin(a)*d,d}}).sort((a,b)=>b.d-a.d)
  list.forEach((o,i)=>{const z=8+o.d*.19*(.7+.6*r());at.set([o.x,-1.4-z*.10+r()*z*.16,o.z,z],i*4);way.set([(r()-.5)*.5,i%6,.62+.3*r(),r()<.5?-1:1],i*4)})
  g.setAttribute('at',new T.InstancedBufferAttribute(at,4));g.setAttribute('way',new T.InstancedBufferAttribute(way,4));g.instanceCount=N
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:sky({uMap:{value:map}}),
    vertexShader:'attribute vec4 at,way;uniform float uTime,uSea;varying vec2 q;varying vec3 vW;varying float a;varying vec3 vX;void main(){vec3 c=vec3(at.x+sin(uTime*.02+at.z)*3.,at.y+uSea+sin(uTime*.13+at.x)*.35,at.z),f=c-cameraPosition;f.y*=.25;f=normalize(f);vec3 x=normalize(cross(f,vec3(0,1,0))),y=cross(x,f);vX=x;float s=sin(way.x),k=cos(way.x);vec2 p=vec2(position.x*k-position.y*s,position.x*s+position.y*k);vec3 w=c+(x*p.x*way.w*2.1+y*p.y)*at.w;vW=w;float n=floor(way.y+.5);q=(uv*.985+.0075+vec2(mod(n,3.),1.-floor(n/3.)))/vec2(3.,2.);float d=distance(w,cameraPosition);a=way.z*smoothstep(3.,11.,d);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader:HAZE+`uniform sampler2D uMap;varying vec2 q;varying vec3 vW,vX;varying float a;void main(){vec4 t=texture2D(uMap,q);/* 눈높이의 가까운 구름은 그리지 않는다. 친구 얼굴을 칼로 자른 듯 가른다 */float o=t.a*a*mix(1.-smoothstep(-5.,-1.,vW.y-cameraPosition.y),1.,smoothstep(20.,38.,distance(vW,cameraPosition)));if(o<.004)discard;float e=dot(uSun,vX);vec3 k=vec3(max(0.,-e),uSun.y+.35,max(0.,e));float l=dot(t.rgb,k)/(k.x+k.y+k.z);vec3 v=normalize(vW-cameraPosition);vec3 c=uCool*vec3(.88,.96,1.06)*(.40+.42*t.g)+uMist*.12+uHot*(1.10*pow(l,1.3)+.75*pow(max(0.,dot(v,uSun)),4.)*(1.-t.a*.6));float d=distance(vW,cameraPosition);c=mix(c,fog(v),max(1.-exp(-d*(.0065+uThick)),uVeil));gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      gl_FragColor=vec4(gl_FragColor.rgb*o,o);}`})
  const o=new T.Mesh(g,m);o.frustumCulled=false;o.renderOrder=6;scene.add(o)
  // 바다 밑: 덩이 사이로 내려다보이는 안개
  const deep=new T.Mesh(new T.CircleGeometry(240,48).rotateX(-Math.PI/2),new T.ShaderMaterial({depthWrite:false,uniforms:sky({}),vertexShader:'varying vec3 vW;uniform float uSea;void main(){vec3 w=position+vec3(0.,uSea-8.,0.);vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',fragmentShader:HAZE+`varying vec3 vW;void main(){gl_FragColor=vec4(mix(uMist*vec3(.80,.86,.92),fog(normalize(vW-cameraPosition)),max(1.-exp(-distance(vW,cameraPosition)*(.017+uThick)),uVeil)),1.);
    #include <colorspace_fragment>
  }`}));deep.frustumCulled=false;deep.renderOrder=5.5;/* 하늘 다음, 구름 앞. 깊이를 남기면 구름이 이 판에 일자로 잘린다 */scene.add(deep);return o
}
// 손님 발밑의 털: 한 올씩 선 결. 손과 바람이 지나가면 눕는다
export function meadow(parent,N=5200,R=2.6,bend=2.1){
  const S=5,g=new T.InstancedBufferGeometry(),pos=[],ix=[];for(let i=0;i<=S;i++){const y=i/S;pos.push(-1,y,0,1,y,0);if(i<S)ix.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2)}
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setIndex(ix);const a=new Float32Array(N*4),b=new Float32Array(N*4);let s=9;const r=()=>(s=(s*16807)%2147483647)/2147483647
  for(let i=0;i<N;i++){const d=R*Math.sqrt(r()),t=r()*6.283,c=Math.floor(i/7);a.set([Math.cos(t)*d,Math.sin(t)*d,.42+.36*r()*(1-.45*d/R),r()*6.283],i*4);b.set([Math.sin(c*12.9)*.5,Math.cos(c*7.3)*.5,.006+.007*r(),.72+.28*r()],i*4)}
  g.setAttribute('at',new T.InstancedBufferAttribute(a,4));g.setAttribute('way',new T.InstancedBufferAttribute(b,4));g.instanceCount=N
  const hand={value:[new T.Vector4(0,-9,0,0),new T.Vector4(0,-9,0,0)]},m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:sky({uHand:hand}),vertexShader:`attribute vec4 at,way;uniform float uTime;uniform vec4 uHand[2];varying vec3 vW,vN;varying float y,k;
    void main(){y=position.y;k=way.w;vec3 o=vec3(at.x,-dot(at.xy,at.xy)/${(bend*2).toFixed(2)},at.y);float gust=sin(at.x*1.3+at.y*.9-uTime*1.6)*.5+.5;vec2 lean=way.xy*.55+vec2(.42,.10)*gust+vec2(sin(uTime*2.3+at.w*4.),cos(uTime*1.9+at.w*3.))*.05;vec3 mid=o+vec3(0.,at.z*.6,0.);
      for(int i=0;i<2;i++){vec3 h=mid-uHand[i].xyz;float d=length(h);lean+=normalize(h.xz+1e-3)*1.5*smoothstep(.34,.06,d);}
      float l=length(lean);lean*=min(1.,1.25/max(l,1e-3));float c=y*y;vec3 p=o+vec3(lean.x*c,y*(1.-.34*dot(lean,lean)*y*.6),lean.y*c)*at.z;vec4 w=modelMatrix*vec4(p,1.);vec3 v=normalize(cameraPosition-w.xyz),up=normalize(vec3(lean.x*y*2.,1.,lean.y*y*2.)),side=normalize(cross(up,v));w.xyz+=side*position.x*way.z*(1.-.86*y*y);vW=w.xyz;vN=normalize(v+up*.4);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:HAZE+`varying vec3 vW,vN;varying float y,k;void main(){vec3 v=normalize(vW-cameraPosition);float t=mix(.20,1.05,pow(max(0.,y),.75));vec3 c=mix(vec3(.60,.53,.72),vec3(.97,.94,.97),y)*k*(uCool*.95+uHot*(.55+1.5*y*pow(max(0.,dot(v,uSun)),3.)))*t;gl_FragColor=vec4(haze(c,vW,.0035),1.);
      #include <colorspace_fragment>
    }`})
  const o=new T.Mesh(g,m);o.frustumCulled=false;parent.add(o);return {o,hand:hand.value}
}
