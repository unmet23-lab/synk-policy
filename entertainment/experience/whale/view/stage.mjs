// 무대 하나. 바다, 고래, 물고기, 물낯, 빛을 세우고 진행 값대로 움직인다. 헤드셋, 휴대폰, 영상이 함께 쓴다.
import * as T from '../three.module.js'
import {clamp,mix,near,random,smooth} from '../logic/base.mjs'
import {gateOf,insideOf,swim,tidy,wallsOf} from '../logic/room.mjs'
import {water,waterGLSL,waveAt} from './water.mjs'
import {roomU,roomGLSL,setGate,setRoom} from './room.mjs'
import {makeWhale} from './whale.mjs'

const add={transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor}
function dome(){
  const m=new T.Mesh(new T.SphereGeometry(60,40,28),new T.ShaderMaterial({uniforms:water,side:T.BackSide,depthWrite:false,   // 가장 먼 곳에 두고 고래 다음에 그려, 고래가 가린 자리는 셈하지 않는다
    vertexShader:'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.999999;}',
    fragmentShader:`precision highp float;varying vec3 vD;${waterGLSL}
void main(){vec3 d=normalize(vD);vec3 c=sea(d);
  if(d.y>.04){vec2 q=d.xz/d.y;float far=exp(-length(q)*.42);
    float w=texture2D(tWeb,(q*1.9+uTime*.05)/6.2832).g*2.5;float swell=fb(q*1.3+uTime*.16);
    float win=smoothstep(1.35,.75,length(q)+(swell-.5)*.7);
    c+=vec3(.30,.80,.80)*(min(w,2.)*.34+swell*.22)*far*uSun*(.35+.65*win);
    c+=vec3(.62,.95,.92)*win*(.18+.5*pow(swell,2.))*uSun*mix(.35,1.3,uRoof);}
  // 바깥 바다에 비껴드는 빛줄기
  float a=dot(d.xz,normalize(vec2(.8,.6)))/max(.25,1.05-d.y);
  float ray=pow(fb(vec2(a*5.+uTime*.05,uTime*.07)),3.)*smoothstep(-.6,.5,d.y);
  c+=vec3(.07,.36,.42)*ray*1.0*uSun*(1.-.6*uShade);
  gl_FragColor=vec4(show(c)+grain(gl_FragCoord.xy),1.);}`}))
  m.renderOrder=3;m.frustumCulled=false;return m
}
function surface(photo){
  const u={...water,...roomU,...(photo?.u||{})}
  const m=new T.Mesh(new T.PlaneGeometry(1,1,110,110).rotateX(-Math.PI/2),new T.ShaderMaterial({uniforms:u,side:T.DoubleSide,...add,defines:photo?{PIC:''}:{},
    vertexShader:`varying vec3 vP;${waterGLSL}
void main(){vec4 w=modelMatrix*vec4(position,1.);w.y=uLevel+wave(w.xz).x;vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`precision highp float;varying vec3 vP;${waterGLSL}${roomGLSL}
#ifdef PIC
uniform sampler2D tPic;uniform mat4 uPV;uniform vec4 uCrop;uniform float uExpose;
#endif
void main(){
  if(wallIn(vP)<-.01||distance(cameraPosition,vP)<uLens)discard;
  vec3 o=lensAt(cameraPosition,vP),v=normalize(o-vP);float dist=distance(o,vP);
  vec3 w=wave(vP.xz);
  float t=uTime;vec2 q=vP.xz;
  vec2 f=vec2(vn(q*13.+t*1.1)-vn(q*13.+vec2(.6,0.)+t*1.1),vn(q*13.+t*1.1)-vn(q*13.+vec2(0.,.6)+t*1.1))*.14
        +vec2(vn(q*31.-t*1.7)-vn(q*31.+vec2(.6,0.)-t*1.7),vn(q*31.-t*1.7)-vn(q*31.+vec2(0.,.6)-t*1.7))*.05;
  f*=smoothstep(0.,.03,uWave)*exp(-dist*.16)*(cameraPosition.y>vP.y?1.:.3);
  vec3 n=normalize(vec3(-w.y-f.x,1.,-w.z-f.y));
  float up=o.y>vP.y?1.:0.;
  float thin=smoothstep(-.004,.006,vP.y);
  if(up>.5){
    float nv=max(dot(n,v),0.),F=.02+.98*pow(1.-nv,5.);
    vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 c;
    #ifdef PIC
      vec3 h=vP+r*boxHit(vP+vec3(0.,.002,0.),r);vec4 s=uPV*vec4(h,1.);vec2 uv=s.xy/max(s.w,.01)*.5+.5;
      vec2 e=clamp(uv,.02,.98);float in1=step(.05,s.w)*exp(-dot(uv-e,uv-e)*30.);
      c=mix(vec3(.16,.17,.165),light(texture2D(tPic,e*uCrop.xy+uCrop.zw).rgb)*uExpose,in1);
    #else
      c=vec3(.42,.48,.50)*(.55+.6*fb(r.xz*3.));
    #endif
    float sp=pow(max(dot(r,normalize(vec3(.62,.42,-.35))),0.),160.)*.9;
    c=c*1.12+vec3(1.,.96,.9)*sp;
    #ifdef PIC
    F=min(1.,F*1.25+.02)*thin;
    #else
    F=min(1.,F*1.7+.035)*thin;
    #endif
    gl_FragColor=vec4(show(c)*F,F);
  }else{
    float nv=max(dot(-n,v),0.);
    float win=smoothstep(.60,.72,nv);                    // 이보다 비껴 보면 물낯은 거울이다
    vec3 c=sea(reflect(-v,-n))*1.5+vec3(.24,.62,.62)*caustic(vP)*.24*uSun;
    float rim=smoothstep(.56,.65,nv)*(1.-smoothstep(.68,.80,nv));
    c+=vec3(.42,.72,.70)*rim*.4*uSun;
    float len=dist;vec3 tr=through(len);c=c*tr+sea(-v)*(1.-tr);
    float a=mix(.94,.12,win);
    gl_FragColor=vec4(show(c)*a,a);
  }
}`}))
  m.renderOrder=10;m.frustumCulled=false;return m
}
function shafts(){
  const n=22,g=new T.InstancedBufferGeometry(),r=random(9);g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,1,0,-.5,1,0],3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=n
  const a=[];for(let i=0;i<n;i++)a.push(r()*2-1,r()*2-1,.16+r()*.42,r()*9)
  g.setAttribute('a',new T.InstancedBufferAttribute(new Float32Array(a),4))
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{...water,uAt:roomU.uGateAt,uGate:roomU.uGate,uOpen:roomU.uOpen,uCenter:{value:new T.Vector2()}},...add,side:T.DoubleSide,
    vertexShader:`attribute vec4 a;varying vec2 vU;varying float vA;varying vec3 vP;uniform vec2 uCenter,uAt;uniform vec4 uGate;uniform float uOpen;${waterGLSL}
void main(){vec2 out_=-uGate.xy;float outside=step(7.,a.w);
  vec2 c=mix(uCenter+a.xy*vec2(1.7,1.9),uAt+out_*(2.+3.*abs(a.y))+vec2(-uGate.y,uGate.x)*a.x*4.5,outside);
  vec3 top=vec3(c.x,3.4,c.y)+uSunDir*1.2,dir=-uSunDir;vec3 p=top+dir*position.y*5.2;
  vec3 side=normalize(cross(dir,cameraPosition-p));p+=side*position.x*a.z*(1.+position.y*.9)*1.6;
  vU=vec2(position.x,position.y);vP=p;vA=mix(smoothstep(.1,.9,uRoof),smoothstep(.4,1.,uOpen)*.7,outside)*(.35+.65*pow(vn(vec2(a.w*7.,uTime*.22)),1.5));
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader:`precision highp float;varying vec2 vU;varying float vA;varying vec3 vP;${waterGLSL}
void main(){float e=1.-abs(vU.x)*2.;e=e*e*(3.-2.*e);float s=.6+.4*vn(vec2(vU.x*9.,uTime*.3));
  float f=e*s*vA*smoothstep(0.,.12,vU.y)*pow(1.-vU.y,1.4)*smoothstep(.25,1.3,distance(vP,cameraPosition));
  gl_FragColor=vec4(vec3(.26,.66,.70)*f*.42*uSun,0.);}`}))
  m.renderOrder=11;m.frustumCulled=false;return m
}
function motes(count=420){
  const r=random(5),g=new T.BufferGeometry(),p=[],k=[];for(let i=0;i<count;i++){p.push(r(),r(),r());k.push(r())}
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('k',new T.Float32BufferAttribute(k,1))
  const m=new T.Points(g,new T.ShaderMaterial({uniforms:{...water,uPx:{value:900}},...add,
    vertexShader:`attribute float k;varying float vA;uniform float uPx;${waterGLSL}
void main(){vec3 s=vec3(5.4,3.,5.4);vec3 c=cameraPosition;vec3 p=position*s+vec3(sin(uTime*.13+k*40.)*.2,uTime*(.012+.03*k),cos(uTime*.11+k*70.)*.2);
  p=c+mod(p-c+s*.5,s)-s*.5;vec4 e=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;
  float d=-e.z;gl_PointSize=clamp(uPx*(.0016+.0034*k*k)/max(d,.15),1.,9.);
  vA=(.18+.6*k*k)*smoothstep(.2,.7,d)*smoothstep(3.4,1.4,d)*step(p.y,uLevel-.03)*step(.02,p.y);}`,
    fragmentShader:'precision highp float;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=vA*pow(max(0.,1.-d),1.5);gl_FragColor=vec4(vec3(.62,.86,.84)*a*.5,0.);}'}))
  m.renderOrder=12;m.frustumCulled=false;return m
}
// ── 물고기. 몸통은 고리 열두 줄로 빚고, 비늘과 줄무늬는 셰이더가 그린다.
function fishBody(){
  const rings=13,seg=10,p=[],u=[],i=[]
  const h=[.03,.115,.17,.205,.222,.222,.21,.185,.152,.115,.078,.05,.045],w=[.02,.05,.072,.084,.088,.086,.08,.07,.056,.04,.026,.016,.012]
  for(let a=0;a<rings;a++)for(let b=0;b<seg;b++){const t=b/seg*Math.PI*2,x=-.5+a/(rings-1)*.80;p.push(x,Math.cos(t)*h[a]*(Math.cos(t)>0?1.04:.96),Math.sin(t)*w[a]);u.push(x,0)}
  for(let a=0;a<rings-1;a++)for(let b=0;b<seg;b++){const c=a*seg+b,d=a*seg+(b+1)%seg;i.push(c,d,c+seg,d,d+seg,c+seg)}
  const fan=(pts,k)=>{const s=p.length/3;for(const [x,y,z=0] of pts){p.push(x,y,z);u.push(x,k)}for(let q=1;q<pts.length-1;q++)i.push(s,s+q,s+q+1)}
  fan([[.29,0],[.36,.10],[.50,.215],[.47,.10],[.435,0]],1);fan([[.29,0],[.435,0],[.47,-.10],[.50,-.215],[.36,-.10]],1)
  fan([[-.20,.19],[-.10,.285],[.04,.30],[.17,.235],[.24,.10],[.0,.17]],1);fan([[.0,-.17],[.05,-.265],[.17,-.20],[.24,-.09]],1)
  fan([[-.17,-.03,.075],[-.03,-.02,.14],[-.02,-.10,.13],[-.10,-.10,.10]],1);fan([[-.17,-.03,-.075],[-.03,-.02,-.14],[-.02,-.10,-.13],[-.10,-.10,-.10]],1)
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('u2',new T.Float32BufferAttribute(u,2));g.setIndex(i);g.computeVertexNormals();return g
}
function shoal(count){
  const g=fishBody(),k=new Float32Array(count*3),r=random(77)
  for(let i=0;i<count;i++){k[i*3]=r()*9;k[i*3+1]=i===0||i%7===3?1:0;k[i*3+2]=r()}
  g.setAttribute('k',new T.InstancedBufferAttribute(k,3))
  const m=new T.InstancedMesh(g,new T.ShaderMaterial({uniforms:water,side:T.DoubleSide,
    vertexShader:`attribute vec3 k;attribute vec2 u2;varying vec3 vN,vP,vO,vK;varying float vF;${waterGLSL}
void main(){vec3 p=position;vO=p;vK=k;vF=u2.y;float a=uTime*(9.+k.z*4.)+k.x-p.x*5.;float s=smoothstep(-.35,.5,p.x);p.z+=sin(a)*s*s*.13;
  vec3 n=normal;n.x-=n.z*cos(a)*s*.5;vec4 w=modelMatrix*instanceMatrix*vec4(p,1.);vP=w.xyz;vN=mat3(modelMatrix)*mat3(instanceMatrix)*n;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`precision highp float;varying vec3 vN,vP,vO,vK;varying float vF;${waterGLSL}
void main(){if(vP.y>uLevel+wave(vP.xz).x)discard;
  vec3 v=normalize(cameraPosition-vP),n=normalize(vN);if(dot(n,v)<0.)n=-n;
  float back=smoothstep(-.12,.17,vO.y);
  vec3 a=mix(vec3(.62,.70,.70),vec3(.035,.10,.17),back);           // 은빛 배, 푸른 등
  a=mix(a,vec3(.05,.22,.34),exp(-pow((vO.y-.05)/.035,2.))*.7);
  a=mix(a,vec3(.55,.42,.10),smoothstep(.20,.42,vO.x+vO.y*.4)*.8);
  vec3 b=mix(vec3(.66,.25,.10),vec3(.40,.095,.040),back);             // 소파 뒤에서 내다보는 한 마리
  b=mix(b,vec3(.80,.46,.30),smoothstep(-.02,-.14,vO.y));
  vec3 c=mix(a,b,vK.y);
  float sc=vn(vec2(vO.x*46.+vO.y*22.,vO.y*52.-vO.x*18.));c*=.82+.36*sc;
  if(vF>.5){c=mix(c*.75,c*1.1,.5+.5*sin(atan(vO.y,vO.x-.2)*42.));}
  float e=length((vO.xy-vec2(-.375,.045))*vec2(1.,1.));if(vF<.5){c=mix(c,c*.6+vec3(.16,.14,.09),smoothstep(.034,.030,e));c=mix(c,vec3(.004),smoothstep(.023,.019,e));}
  c*=1.-.28*smoothstep(.02,.0,abs(vO.x+.26-vO.y*vO.y*1.6))*step(vF,.5);
  float q=caustic(vP*vec3(.8,1.,.8));
  float up=n.y*.5+.5;vec3 h=normalize(v+uSunDir);
  vec3 col=c*(mix(vec3(.06,.20,.24),vec3(.55,.95,1.),up)+vec3(1.,1.05,.95)*max(dot(n,uSunDir),0.)*(.7+q*1.4))*uSun*1.25;
  col+=vec3(.75,1.,1.)*pow(max(dot(n,h),0.),38.)*(.35+q)*.55*(.5+sc)*(1.-vF*.8);
  vec3 tr=through(depthIn(cameraPosition,vP));col=col*tr+sea(-v)*(1.-tr);
  gl_FragColor=vec4(show(col)+grain(gl_FragCoord.xy),1.);}`}),count)
  m.frustumCulled=false;return m
}
/** 뻗은 손과 팔이 고래보다 앞에 보이게, 손 자리를 비워 진짜 손이 드러나게 한다. */
export function handHoles(){
  const g=new T.Group(),mat=new T.ShaderMaterial({uniforms:water,blending:T.NoBlending,
    vertexShader:'varying vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:`precision highp float;varying vec3 vP;${waterGLSL}void main(){float u=smoothstep(.003,-.003,vP.y-uLevel);vec3 tr=through(depthIn(cameraPosition,vP));gl_FragColor=vec4(show(vec3(.10,.30,.30)*caustic(vP)*.25*u+sea(normalize(vP-cameraPosition))*(1.-tr)),1.-dot(tr,vec3(.34,.33,.33))+.10*u);}`})
  const rod=new T.CapsuleGeometry(1,1,4,10),up=new T.Vector3(0,1,0),d=new T.Vector3(),pool=[]
  return {group:g,begin(){this.n=0},
    rod(a,b,r){let m=pool[this.n];if(!m){m=new T.Mesh(rod,mat);m.renderOrder=-5;m.frustumCulled=false;pool.push(m);g.add(m)}this.n++;m.visible=true
      d.subVectors(b,a);const l=Math.max(d.length(),.001);m.position.addVectors(a,b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(up,d.divideScalar(l));m.scale.set(r,l/(1+0*r)*.62+r*.4,r)},
    end(){for(let i=this.n;i<pool.length;i++)pool[i].visible=false}}
}
export async function makeStage({photo=null,scanned=null,anisotropy=8}={}){
  const scene=new T.Scene(),whale=await makeWhale({anisotropy}),sky=dome(),top=surface(photo),rays=shafts(),dust=motes(),COUNT=30,fish=shoal(COUNT)
  scene.add(sky,whale.root,fish,top,rays,dust);if(photo)scene.add(photo.mesh);if(scanned)scene.add(scanned.group)
  const r=random(3),slots=Array.from({length:COUNT},()=>({a:r()*6.28,b:r(),c:r(),d:r(),s:.060+.075*r()*r(),p:new T.Vector3(),v:new T.Vector3(1,0,0),on:0}))
  const o=new T.Object3D(),look=new T.Vector3(),to=new T.Vector3(),m4=new T.Matrix4(),q=new T.Quaternion(),X=new T.Vector3(-1,0,0),e0=new T.Vector3(),fwd=new T.Vector3()
  let warmed=null,room=null,gate=null,side=1,hide=null,box=null,time=0,peek=0,first=true,anchor=[0,0],face=null,eyeY=1.5
  const stage={scene,whale,photo,
    get gate(){return gate},get face(){return face},get side(){return side},
    setRoom(next,{at=[0,.4],gaze=[0,-1]}={}){
      room=next;const floor=tidy(room.floor);gate=gateOf(floor,at,gaze);setRoom(room,gate);anchor=at;face=gate.n
      const xs=floor.map(p=>p[0]),zs=floor.map(p=>p[1]);box=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]
      top.position.set((box[0]+box[1])/2,0,(box[2]+box[3])/2);top.scale.set(box[1]-box[0]+.1,1,box[3]-box[2]+.1)
      rays.material.uniforms.uCenter.value.set(top.position.x,top.position.z)
      // 몸통이 길게 뻗을 자리가 넓은 쪽으로 꼬리를 둔다
      side=room.side||1;hide=room.hide||hideOf(room,at,gate);first=true;return gate
    },
    /** 벽이 어두워지기 직전에 한 번. 지금 보고 있는 쪽 벽으로 고래가 온다. */
    aim({at,gaze}){gate=gateOf(tidy(room.floor),at,gaze)||gate;anchor=at;face=[-gaze[0],-gaze[1]];setGate(gate);first=true;return gate},
    dispose(){const kept=new Set(Object.values(water).map(u=>u.value));scene.traverse(m=>{m.geometry?.dispose();const l=m.material;if(l){for(const u of Object.values(l.uniforms||{}))if(u.value?.isTexture&&!kept.has(u.value))u.value.dispose();l.dispose()}})},
    /** 고래와 바다의 그림을 한 장에 하나씩 미리 올리고, 끝으로 아주 작게 한 번 그려 둔다. 벽이 열리는 순간에 멎지 않는다. */
    warm(renderer){
      if(warmed===true)return
      warmed??=[...new Set(whale.textures())];const t=warmed.shift();if(t){renderer.initTexture?.(t);return}
      warmed=true
      const small=new T.WebGLRenderTarget(4,4),cam=new T.PerspectiveCamera(90,1,.05,90),xr=renderer.xr.enabled,to=renderer.getRenderTarget(),was=[]
      scene.traverse(m=>{was.push([m,m.visible,m.frustumCulled]);m.visible=true;m.frustumCulled=false})
      cam.position.set(0,1.2,0);renderer.xr.enabled=false;renderer.setRenderTarget(small);renderer.render(scene,cam);renderer.setRenderTarget(to);renderer.xr.enabled=xr
      for(const [m,v,f] of was){m.visible=v;m.frustumCulled=f}small.dispose()
    },
    peek(){peek=time},
    /** head: 눈의 자리, state: 이야기 값 */
    update(state,{dt,head,time:t,gate:g2}){
      time=t;first=first||dt>1
      const w=water;w.uTime.value=t%900+7;w.uLevel.value=state.level;w.uWave.value=state.wave;w.uFilm.value=1-smooth(.0,.07,state.level)
      w.uShade.value=state.shade;w.uRoof.value=state.roof;w.uBeat.value=state.beat;w.uSun.value=mix(.82,1.25,state.roof)*(1+.05*state.beat)
      roomU.uOpen.value=state.open;roomU.uWet.value=state.wet;roomU.uWetLeft.value=state.wetLeft
      sky.visible=state.open>0||state.roof>0;scanned?.phase(sky.visible);whale.root.visible=state.open>0&&state.level>.05
      top.visible=state.level>-.03&&state.level<room.height+.04;rays.visible=sky.visible;dust.visible=state.level>.4
      if(whale.root.visible){
        // 고래는 물에 떠 있다. 내 눈높이를 천천히 따라오고, 손을 뻗어 멈춘 동안에는 그 자리에 있다.
        eyeY=first||state.pace===undefined?head.y:near(eyeY,head.y,.45*smooth(.3,1,state.pace),dt)
        const pose=swim(state,{at:anchor,eye:eyeY,gate:{n:face},side}),R=whale.root
        const yaw=Math.atan2(pose.dir[1],-pose.dir[0]),bob=Math.sin(t*.42)*.035
        R.rotation.set(Math.sin(t*.31)*.018*side,yaw,Math.sin(t*.27)*.014,'YXZ')
        to.copy(whale.eyeAt);to.z*=side;to.applyEuler(R.rotation)
        R.position.set(pose.eye[0]-to.x,pose.eye[1]+bob-to.y,pose.eye[2]-to.z);R.updateMatrixWorld()
        const u=whale.u;u.uSwim.value+=dt*(.5+1.5*state.gone+.5*(1-state.come));u.uFlex.value+=dt*.42;u.uFold.value=.62
        u.uBlink.value=clamp(state.blink);u.uPupil.value=near(u.uPupil.value,state.roof>.3?0:.8,.8,dt)
        const wander=Math.sin(t*.9)*.03+(Math.sin(t*.37)>.93?.08:0)
        whale.look(head,first?9:dt,side,wander)
        for(const [v,x,y,z] of [[roomU.uWhaleA.value,.4,-.1,0],[roomU.uWhaleB.value,11.5,.1,0]])R.localToWorld(v.set(x,y,z))
      }else{roomU.uWhaleA.value.set(0,-90,0);roomU.uWhaleB.value.set(0,-90,1)}
      const u=whale.u.uTouch.value;u.w=near(u.w,0,1.4,dt)
      this.swimFish(state,dt,t,head);first=false
    },
    touch(p){whale.u.uTouch.value.set(p.x,p.y,p.z,1)},
    /** 손이 고래 살갗에 닿는가. 몸을 굵기가 바뀌는 통으로 보고 잰다. */
    skinGap(p){
      if(!whale.root.visible)return 9
      whale.root.worldToLocal(to.copy(p));const x=to.x;if(x<-.2||x>10)return 9
      const ry=x<3.3?mix(.2,1.35,smooth(-.1,2.6,x)):1.5,rz=x<3.3?mix(.3,1.43,smooth(-.1,2.6,x)):1.55
      return (Math.hypot(to.y/ry,to.z/rz)-1)*Math.min(ry,rz)
    },
    swimFish(state,dt,t,head){
      const show=state.fish*(state.level>.16?1:0);fish.visible=show>0;if(!fish.visible)return
      const cx=(box[0]+box[1])/2,cz=(box[2]+box[3])/2,wx=(box[1]-box[0])/2,wz=(box[3]-box[2])/2,roof=Math.min(state.level-.07,room.height-.12)
      const shy=smooth(.15,.6,state.open),ga=gate.n
      for(let i=0;i<COUNT;i++){
        const f=slots[i],pack=i%10,g=Math.floor(i/10)
        let x,y,z,rate=1.4
        if(i===0){ // 소파 뒤에서 고개를 내밀고, 나를 보고, 다시 숨는다
          const a=peek?t-peek:0,out=peek?smooth(.4,2.2,a)*(1-smooth(5.2,6.3,a)*.8)+smooth(9,12,a)*1.1:0
          x=hide[0]+hide[3]*(out*.42-.16);y=Math.min(hide[1]+.02+.12*out+.02*Math.sin(t*1.7),roof);z=hide[2]+hide[4]*(out*.42-.16);rate=2.4
          if(a>14||state.stage==='reel'&&a>2.5){x=cx+Math.sin(t*.23)*wx*.6;y=Math.min(.9+.3*Math.sin(t*.4),roof);z=cz+Math.cos(t*.19)*wz*.45;rate=.7}
        }else{
          const k=t*(.17+.025*g)*(1+shy*.5)+g*1.9+pack*.03
          const lx=Math.sin(k)*wx*.70,lz=Math.sin(k*2+g)*wz*.36-wz*.18
          const tall=mix(.32,1.35+.35*Math.sin(k*1.3+g*2),smooth(.4,2.4,state.level))
          x=cx+lx+(f.b-.5)*.62;z=cz+lz+(f.c-.5)*.62;y=Math.min(tall+(f.d-.5)*.55+.03*Math.sin(t*1.1+f.a),roof-.04*f.b)
          // 고래가 오면 열린 벽에서 물러나 방 뒤쪽으로 비켜 돈다
          x+=ga[0]*shy*wz*.55;z+=ga[1]*shy*wz*.55;y=mix(y,Math.min(y,.75+.5*f.d),shy*.7)
          if(state.level<.75&&g>1||i%3===2&&state.come>.35)y=-1
        }
        to.set(x,Math.max(y,.10),z)
        // 얼굴 앞은 비워 둔다
        fwd.subVectors(to,head);const d=fwd.length(),room_=state.stage==='reel'?1.5:.7;if(d<room_)to.addScaledVector(fwd.normalize(),room_-d)
        const vis=y>0?1:0;f.on=near(f.on,vis*show,1.8,dt)
        if(first)f.p.copy(to)
        e0.copy(f.p);f.p.lerp(to,1-Math.exp(-dt*rate));if(state.stage==='reel'){fwd.subVectors(f.p,head);const c=fwd.length();if(c<1.3)f.p.addScaledVector(fwd.normalize(),1.3-c)}
        fwd.subVectors(f.p,e0).divideScalar(Math.max(dt,1e-3));
        if(i===0&&peek&&t-peek<(state.stage==='reel'?2.5:9))fwd.set(head.x-f.p.x,(head.y-f.p.y)*.3,head.z-f.p.z).normalize().multiplyScalar(.3)
        f.v.lerp(fwd,1-Math.exp(-dt*3.2));look.copy(f.v);look.y*=.55;if(look.lengthSq()<1e-5)look.set(1,0,0);look.normalize()
        // 머리는 -x. 등은 늘 위다.
        const zx=-look.x,zz=-look.z,l=Math.hypot(zx,zz)||1
        o.position.copy(f.p);o.rotation.set(0,Math.atan2(-zz/l,zx/l),-Math.asin(clamp(look.y,-.6,.6)),'YXZ')
        const size=(i===0?.135:f.s*1.15)*f.on;o.scale.setScalar(Math.max(size,.0001));o.updateMatrix();fish.setMatrixAt(i,o.matrix)
      }
      fish.instanceMatrix.needsUpdate=true
    }}
  return stage
}
/** 물고기가 숨을 자리: [x, y, z, 나오는 쪽 x, z] */
export function hideOf(room,at,gate){
  let best=null
  const p=new T.Vector3()
  if(room.things?.length===1){
    const t=room.things[0],cells=new Map(),used=new Set(t.index);for(const i of used){p.fromArray(t.position,i*3).applyMatrix4(t.matrix);if(p.y<.45||p.y>1.05)continue;const k=Math.round(p.x/.5)+','+Math.round(p.z/.5),c=cells.get(k)||{n:0,x:0,z:0,y:0};c.n++;c.x+=p.x;c.z+=p.z;c.y=Math.max(c.y,p.y);cells.set(k,c)}
    let top=null;for(const c of cells.values()){const x=c.x/c.n,z=c.z/c.n,d=Math.hypot(x-at[0],z-at[1]),front=-(gate.n[0]*(x-at[0])+gate.n[1]*(z-at[1]));if(d<1||front<.6)continue;if(!top||c.n>top.n)top={n:c.n,x,z,y:c.y,d}}
    if(top){const ux=(top.x-at[0])/top.d,uz=(top.z-at[1])/top.d;return [top.x+ux*.3,top.y,top.z+uz*.3,-uz*.5-ux*.2,ux*.5-uz*.2]}
  }
  for(const t of room.things||[]){
    const b=new T.Box3();for(let i=0;i<t.position.length;i+=3)b.expandByPoint(p.fromArray(t.position,i).applyMatrix4(t.matrix))
    const s=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3());if(s.y<.3||b.max.y>1.4||s.x>3.5||s.z>3.5||!insideOf(tidy(room.floor),c.x,c.z))continue
    const v=s.x*s.y*s.z;if(!best||v>best.v)best={v,c,s,b}
  }
  if(best){const d=Math.hypot(best.c.x-at[0],best.c.z-at[1])||1,ux=(best.c.x-at[0])/d,uz=(best.c.z-at[1])/d,k=Math.min(best.s.x,best.s.z)/2+.14
    return [best.c.x+ux*k-uz*best.s.x*.2,best.b.max.y,best.c.z+uz*k,-uz*.5-ux*.2,ux*.5-uz*.2]}
  const w=gate,far=.35;return [w.a[0]+w.n[0]*far+(w.b[0]-w.a[0])*.12,.4,w.a[1]+w.n[1]*far+(w.b[1]-w.a[1])*.12,(w.b[0]-w.a[0])/w.length,(w.b[1]-w.a[1])/w.length]
}
export {waveAt}
