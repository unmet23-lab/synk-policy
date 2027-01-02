// 휴대폰. 뒤 카메라에 비친 바닥을 짚으면 그 자리에 고양이가 눕는다. 카메라 영상은 이 화면의 그림으로만 쓰고 보내지도 남기지도 않는다.
import * as T from '../three.module.js'
import {words} from '../words.mjs'
import {clamp,near} from '../logic/base.mjs'
import {Chest,floorAt,shown,frameOf,turnOf} from '../logic/phone.mjs'
import {Play} from '../play.mjs'
import {makeCat} from './cat.mjs'
const HELD=1.4                       // 서서 휴대폰을 든 높이
/** 카메라에 비친 방. 고양이 둘레의 마루만 덜 어두워진다 */
function makePhoto(video){
  const t=new T.VideoTexture(video);t.colorSpace=T.NoColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter;const u={uPic:{value:t},uCrop:{value:new T.Vector4(1,1,0,0)},uDark:{value:0},uCover:{value:0},uCat:{value:new T.Vector3(0,-9,0)}}
  const mesh=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3)),new T.ShaderMaterial({uniforms:u,depthTest:false,depthWrite:false,vertexShader:'varying vec2 v;varying vec3 vR;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);vec4 e=inverse(projectionMatrix)*vec4(position.xy,1.,1.);vR=transpose(mat3(viewMatrix))*(e.xyz/e.w);}',
    fragmentShader:'uniform sampler2D uPic;uniform vec4 uCrop;uniform float uDark,uCover;uniform vec3 uCat;varying vec2 v;varying vec3 vR;void main(){vec3 c=texture2D(uPic,v*uCrop.xy+uCrop.zw).rgb;vec3 r=normalize(vR);float near=0.;if(r.y<-.02){vec3 p=cameraPosition-r*(cameraPosition.y/r.y);near=exp(-dot(p.xz-uCat.xz,p.xz-uCat.xz)*.28);}float k=pow(1.-uDark*.95,1.25-.35*near);c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.72,.86,1.18),uDark*.55)*k*(1.-uCover);gl_FragColor=vec4(c,1.);}'}))
  mesh.frustumCulled=false;mesh.renderOrder=-100;return {mesh,u,dispose(){t.dispose();mesh.geometry.dispose();mesh.material.dispose()}}
}
export async function phone({renderer,sound,go,say,video,onEnd}){
  // 권한은 누른 그 순간에 함께 물어야 열린다
  const tilt=globalThis.DeviceOrientationEvent?.requestPermission?.().catch(()=>'denied'),lens=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}})
  sound.small=true;sound.start().catch(e=>console.warn(e));// 눌린 것이 먼저 보이게 한 장을 그리고 나서 털을 세운다
  const coming=new Promise(r=>requestAnimationFrame(()=>setTimeout(r))).then(()=>makeCat('phone'));coming.catch(()=>{})
  let stream=null,over=false,wake=null,photo=null,cat=null
  const off=new AbortController(),on=(t,n,f)=>t.addEventListener(n,f,{signal:off.signal}),shake=v=>{try{return navigator.vibrate?.(v)}catch{return false}}
  const release=()=>{off.abort();stream?.getTracks().forEach(t=>t.stop());if(stream&&video.srcObject===stream){video.srcObject=null;video.hidden=true}photo?.dispose();coming.then(c=>c.dispose(),()=>{});wake?.release?.().catch(()=>{});shake(0)}
  const done=()=>{if(over)return;over=true;renderer.setAnimationLoop(null);sound.stop();release();onEnd?.()}
  try{
    stream=await lens;for(const t of stream.getTracks())t.addEventListener('ended',done);const leave=await tilt;if(over)return
    if(leave==='denied')throw Object.assign(Error('tilt'),{name:'TiltDenied'})
    video.srcObject=stream;video.hidden=false;await video.play();if(over)return
    const awake=()=>navigator.wakeLock?.request('screen').then(w=>{if(over)w.release();else wake=w}).catch(()=>{});awake()
    photo=makePhoto(video);const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.04,30),fwd=new T.Vector3(0,0,-1),up=new T.Vector3(0,1,0),want=new T.Quaternion(),dir=new T.Vector3(),slow={sum:0,n:0,scale:1};scene.add(photo.mesh);cam.position.set(0,HELD,0)
    // 고개
    const drag={yaw:0,pitch:-.35};let sensed=false,tiltAt=0;const angle=()=>screen.orientation?.angle??globalThis.orientation??0
    on(globalThis,'deviceorientation',e=>{if(e.beta==null||e.gamma==null)return;sensed=true;tiltAt=Math.abs(e.beta)>Math.abs(e.gamma)?e.beta:e.gamma;want.set(...turnOf(e.alpha||0,e.beta,e.gamma,angle()))})
    const turn=dt=>{if(!sensed)want.setFromEuler(new T.Euler(drag.pitch,drag.yaw,0,'YXZ'));cam.quaternion.slerp(want,1-Math.exp(-dt*22));cam.updateMatrixWorld();fwd.set(0,0,-1).applyQuaternion(cam.quaternion);up.set(0,1,0).applyQuaternion(cam.quaternion)}
    const size=()=>{const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,2)*(slow.scale<.7?.7+(slow.scale-.45)*1.2:1));renderer.setSize(w,h,false);const f=frameOf(video.videoWidth||1080,video.videoHeight||1920,w,h);photo.u.uCrop.value.set(...f.crop);cam.fov=f.fovY;cam.aspect=w/h;cam.updateProjectionMatrix()};on(globalThis,'resize',size);on(video,'resize',size);size()
    // 뒤 카메라가 얼마나 어두운지. 가슴에 얹으면 거의 까맣다
    const small=document.createElement('canvas'),pen=small.getContext('2d',{willReadFrequently:true});small.width=small.height=12;let bright=.5,look=0
    const measure=dt=>{look-=dt;if(look>0)return;look=.25;try{pen.drawImage(video,0,0,12,12);const d=pen.getImageData(0,0,12,12).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i]*.3+d[i+1]*.59+d[i+2]*.11;bright=s/144/255}catch{/* 아직 그림이 없다 */}}
    // 손가락
    const fingers=new Map(),aim=(x,y)=>dir.set(x/innerWidth*2-1,1-y/innerHeight*2,.5).unproject(cam).sub(cam.position).normalize();let pick=()=>{};const tapped=()=>new Promise(ok=>{pick=ok})
    on(globalThis,'pointerdown',e=>fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,moved:false}))
    on(globalThis,'pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;if(Math.hypot(e.clientX-f.x0,e.clientY-f.y0)>10)f.moved=true;if(!sensed&&!f.fur&&f.moved){drag.yaw+=(e.clientX-f.x)*.004;drag.pitch=clamp(drag.pitch+(e.clientY-f.y)*.004,-1.2,1.2)}f.x=e.clientX;f.y=e.clientY})
    on(globalThis,'pointerup',e=>{const f=fingers.get(e.pointerId);fingers.delete(e.pointerId);if(f&&!f.moved)pick(aim(f.x,f.y).toArray())});on(globalThis,'pointercancel',e=>fingers.delete(e.pointerId))
    on(document,'visibilitychange',()=>{sound.hold(document.hidden);if(document.hidden)shake(0);else{awake();video.play().catch(done)}})
    const paint=()=>{const w=innerHeight*renderer.getPixelRatio();renderer.render(scene,cam);return cam.fov*Math.PI/180/w}
    // 바닥을 짚기를 기다린다. 하늘 쪽이나 발밑을 짚으면 다시 기다린다
    say(words.aim);go.classList.remove('in');go.classList.add('aim');let last=0;renderer.setAnimationLoop(now=>{const dt=last?clamp((now-last)/1000,.001,.05):1/60;last=now;turn(dt);measure(dt);paint()})
    const seen=s=>{const k=1-.35*clamp(s.far*.72,1.55,2.4)/s.far;return shown([s.at[0]*k,.2-HELD,s.at[1]*k],[fwd.x,fwd.y,fwd.z],[up.x,up.y,up.z],cam.fov,cam.aspect)}        // 발밑을 짚으면 고양이가 화면 밖에 눕는다
    let spot=null;while(!spot){const tap=tapped();spot=floorAt(await Promise.race([tap,coming.then(()=>tap)]),HELD);if(over)return;if(spot&&!seen(spot))spot=null}
    go.classList.remove('aim');go.classList.add('in');cat=await coming;if(over)return
    const yaw=Math.atan2(-spot.at[0],-spot.at[1]),scale=clamp(spot.far*.72,1.55,2.4),side=.11*scale;cat.group.position.set(spot.at[0]+Math.cos(yaw)*side,0,spot.at[1]-Math.sin(yaw)*side);cat.group.rotation.y=yaw;   // 짚은 자리에 얼굴이 가깝게 온다
    cat.group.scale.setScalar(scale);cat.size=scale;cat.group.updateMatrixWorld(true);scene.add(cat.group)
    const chest=new Chest(),world=(x,y,z)=>cat.group.localToWorld(dir.set(x,y,z)).toArray();let wait=0,near1=0,told=false
    const buzz=(s,contacts,dt)=>{wait-=dt;const k=Math.max(contacts.length?.75:0,s.stage==='rest'||s.stage==='night'?chest.k:0)*s.purr;if(k<.06||wait>0)return;wait=.38;const p=sound.pulses(.42,k*1.25);if(p)shake(p)}
    const play=new Play({cat,sound,renderer,kind:'real',pace:.8,lap:false,buzz}),api={play,cat,scene,cam,story:play.story,chest,hz:0,scale:slow,spot}
    renderer.setAnimationLoop(now=>{
      const real=clamp((now-last)/1000,.001,.25),dt=Math.min(real,.05);last=now;turn(dt);measure(dt);chest.step(dt,{flat:-fwd.y,light:bright,tilt:tiltAt})
      const hands=[];if(chest.k<.3)for(const [id,f] of fingers){const m=play.hit(cam.position,aim(f.x,f.y));f.fur=f.fur||!!m;if(m)hands.push({id:'f'+id,palm:play.toWorld(m.at.map((v,i)=>v+m.normal[i]*.006)),tip:null})}
      near1=near(near1,hands.length?1:0,1.6,dt)
      const s=play.frame(dt,{eye:cam.position,hands,out:chest.out,chest:chest.k,close:chest.k>.5?.05:1.2-near1*.75,pix:cam.fov*Math.PI/180/(innerHeight*renderer.getPixelRatio())})
      if(s.stage==='rest'&&!told){told=true;say(words.chest);go.classList.remove('in');go.classList.add('aim')}
      if(told&&(chest.on||s.stage!=='rest'))go.classList.replace('aim','in')
      photo.u.uDark.value=s.room;photo.u.uCover.value=s.cover;photo.u.uCat.value.copy(cat.group.position)
      sound.place({chest:world(.05,.20,-.02),nose:world(-.24,.14,.40),head:cam.position.toArray(),forward:fwd.toArray(),up:up.toArray()})
      slow.sum+=real;if(++slow.n===60){const hz=60/slow.sum;slow.sum=slow.n=0;api.hz=hz;const k=clamp(slow.scale+(hz<30?-.25:hz<42?-.12:hz>57?.04:0),.45,1);if(Math.abs(k-slow.scale)>.03){slow.scale=k;cat.thin(k);size()}}
      paint();if(s.stage==='over')done()
    })
    return api
  }catch(e){if(over)return;lens.then(s=>s.getTracks().forEach(t=>t.stop())).catch(()=>{});over=true;renderer.setAnimationLoop(null);release();throw e}
}
