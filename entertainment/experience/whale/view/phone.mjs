// 휴대폰. 뒤 카메라에 비친 방을 상자로 세우고, 기울기로 고개를 읽어 같은 바다를 연다.
// 카메라 영상은 이 화면의 그림으로만 쓴다. 보내지도 남기지도 않는다.
import * as T from '../three.module.js'
import {words} from '../words.mjs'
import {clamp,near} from '../logic/base.mjs'
import {plain} from '../logic/room.mjs'
import {frameOf,roomAt,turnOf} from '../logic/phone.mjs'
import {Story,times} from '../logic/story.mjs'
import {photoRoom} from './room.mjs'
import {makeStage} from './stage.mjs'
import {water,drawNet} from './water.mjs'

const HELD=1.4                       // 서서 휴대폰을 든 높이
export async function phone({renderer,sound,go,line,video,onEnd}){
  // 권한은 누른 그 순간에 함께 물어야 열린다.
  const tilt=globalThis.DeviceOrientationEvent?.requestPermission?.().catch(()=>'denied')
  const lens=navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}})
  sound.start()
  let stream=null,over=false,wake=null,picture=null,stage=null
  const off=new AbortController(),on=(t,n,f,o={})=>t.addEventListener(n,f,{...o,signal:off.signal})
  const release=()=>{off.abort();stream?.getTracks().forEach(t=>t.stop());if(video.srcObject===stream){video.srcObject=null;video.hidden=true}picture?.dispose();stage?.dispose();wake?.release?.().catch(()=>{});try{navigator.vibrate?.(0)}catch{/* 떨림이 없는 기기 */}}
  const done=()=>{if(over)return;over=true;renderer.setAnimationLoop(null);sound.stop();release();onEnd?.()}
  try{
    stream=await lens;for(const t of stream.getTracks())t.addEventListener('ended',done);const leave=await tilt;if(over)return   // 기다리는 사이 끝난 시도는 다음 시도의 화면을 건드리지 않는다
    if(leave==='denied')throw Object.assign(Error('tilt'),{name:'TiltDenied'})
    video.srcObject=stream;video.hidden=false;await video.play()
    if(over)return;if(stream.getVideoTracks()[0].readyState==='ended'){done();return}
    const awake=()=>navigator.wakeLock?.request('screen').then(w=>{if(over)w.release();else wake=w}).catch(()=>{});awake()
    picture=new T.VideoTexture(video);picture.colorSpace=T.NoColorSpace;picture.generateMipmaps=false;picture.minFilter=T.LinearFilter
    const photo=photoRoom({picture}),coming=makeStage({photo,anisotropy:4});coming.then(s=>{if(over)s.dispose()},()=>{})
    const cam=new T.PerspectiveCamera(60,1,.04,90),head=new T.Vector3(0,HELD,0),fwd=new T.Vector3(0,0,-1),up=new T.Vector3(0,1,0);cam.position.copy(head)
    // 고개
    const want=new T.Quaternion(),was=new T.Quaternion(),drag={yaw:0,pitch:-.12};let sensed=false,speed=0
    const angle=()=>screen.orientation?.angle??globalThis.orientation??0
    on(globalThis,'deviceorientation',e=>{if(e.beta==null||e.gamma==null)return;sensed=true;want.set(...turnOf(e.alpha||0,e.beta,e.gamma,angle()))})
    const turn=dt=>{if(!sensed)want.setFromEuler(new T.Euler(drag.pitch,drag.yaw,0,'YXZ'))
      was.copy(cam.quaternion);cam.quaternion.slerp(want,1-Math.exp(-dt*22));cam.updateMatrixWorld();speed=near(speed,was.angleTo(cam.quaternion)/dt,4,dt)
      fwd.set(0,0,-1).applyQuaternion(cam.quaternion);up.set(0,1,0).applyQuaternion(cam.quaternion)}
    // 화면
    const slow={sum:0,n:0,scale:1}
    const size=()=>{const w=innerWidth,h=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,2)*slow.scale);renderer.setSize(w,h,false)
      const f=frameOf(video.videoWidth||1080,video.videoHeight||1920,w,h);photo.u.uCrop.value.set(...f.crop);cam.fov=f.fovY;cam.aspect=w/h;cam.updateProjectionMatrix()}
    on(globalThis,'resize',size);on(video,'resize',size);size()
    // 손가락
    const ray=new T.Vector3(),tip=new T.Vector3();let held=0,hold=null;const fingers=new Map()   // 먼저 댄 손가락이 뻗은 손이다. 하나를 떼도 남은 손가락이 이어받는다
    const aimAt=e=>rayAt(e.clientX,e.clientY),rayAt=(x,y)=>ray.set(x/innerWidth*2-1,1-y/innerHeight*2,.5).unproject(cam).sub(cam.position).normalize()
    let pick;const picked=new Promise(ok=>{pick=ok})
    on(globalThis,'pointerdown',e=>{const f={moved:false,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,cx:e.clientX,cy:e.clientY,ray:aimAt(e).clone()};fingers.set(e.pointerId,f);hold??=f})
    on(globalThis,'pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;if(f===hold&&!sensed&&(f.moved||Math.hypot(e.clientX-f.x0,e.clientY-f.y0)>8)){drag.yaw+=(e.clientX-f.x)*.004;drag.pitch=clamp(drag.pitch+(e.clientY-f.y)*.004,-1.2,1.2);f.moved=true}f.x=f.cx=e.clientX;f.y=f.cy=e.clientY;f.ray.copy(aimAt(e))})
    const lift=(e,tap)=>{const f=fingers.get(e.pointerId);if(!f)return;fingers.delete(e.pointerId);if(tap&&!f.moved)pick(f.ray.clone());if(f===hold)hold=fingers.values().next().value||null}
    on(globalThis,'pointerup',e=>lift(e,true));on(globalThis,'pointercancel',e=>lift(e,false))
    on(document,'visibilitychange',()=>{if(document.hidden)sound.ctx?.suspend?.();else{awake();sound.ctx?.resume?.();video.play().catch(done)}})
    // 벽과 마루가 만나는 곳을 짚으면 그 거리로 방이 선다. 짚기 전에는 카메라에 비친 방 그대로다.
    line.textContent=words.aim;go.classList.remove('in');go.classList.add('aim')
    let last=0;renderer.setAnimationLoop(now=>{const dt=last?clamp((now-last)/1000,.001,.05):1/60;last=now;turn(dt)})
    // 고래를 받지 못하면 짚기를 기다리지 않고 바로 알린다
    const spot=await Promise.race([picked,coming.then(()=>picked)]);go.classList.add('in')
    const slowly=setTimeout(()=>{if(!over){line.textContent=words.wait;go.classList.remove('in')}},600)
    const made=await coming.finally(()=>clearTimeout(slowly));if(over)return
    go.classList.add('in')
    stage=made
    let gaze;const at=[0,0],room=roomAt([spot.x,spot.y,spot.z],HELD,plain)
    gaze=room.gaze
    stage.setRoom(room,{at,gaze});water.uLens.value=.16
    const xs=room.floor.map(p=>p[0]),zs=room.floor.map(p=>p[1]),box=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)]
    const story=new Story({eye:HELD,ceiling:room.height}),a=new T.Vector3(),b=new T.Vector3();let clock=0
    const whaleAt=()=>stage.whale.root.localToWorld(b.set(1,.2,0))
    const api={story,stage,camera:cam,room,hz:0,scale:slow}
    renderer.setAnimationLoop(now=>{
      const real=clamp((now-last)/1000,.001,.25),dt=Math.min(real,.05);last=now;clock+=dt;turn(dt)
      if(hold)hold.ray.copy(rayAt(hold.cx,hold.cy))   // 손가락은 그대로인데 휴대폰을 돌릴 때
      held=near(held,hold&&!hold.moved?1:0,5,dt)
      let touch=false
      if(hold&&!hold.moved&&story.come>.6&&!story.gone){for(let d=.4;d<4;d+=.05){tip.copy(head).addScaledVector(hold.ray,d);if(stage.skinGap(tip)<.04){touch=true;stage.touch(tip);break}}}
      // 휴대폰은 팔이 아프다. 물이 차고 빠지는 동안만 이야기를 당긴다.
      const pace=story.t<times.shade||story.stage==='drain'?1.8:1
      const state=story.step(dt*pace,{hand:held,calm:speed<.18&&!hold,touch})
      stage.update(state,{dt,head,time:clock})
      for(const e of story.events){
        const n=e.name||e
        if(n==='call')sound.call(a.set(-fwd.x*.8,-.4,-fwd.z*.8))
        else if(n==='peek')stage.peek()
        else if(n==='under'||n==='air')sound.cross(n==='under',head)
        else if(n==='shade'){const l=Math.hypot(fwd.x,fwd.z)||1;const g=stage.aim({at,gaze:[fwd.x/l,fwd.z/l]});sound.play('song',a.set(g.a[0]-g.n[0]*5,1,g.a[1]-g.n[1]*5),{gain:.8,rate:.62,ref:3})}
        else if(n==='meet'||n==='leave')sound.play('song',a.copy(whaleAt()),{gain:.7,rate:.8,offset:n==='leave'?5:0,ref:2.5})
        else if(n==='roof')sound.light()
        else if(n==='touch')sound.touch(tip)
        else if(n==='beat'){const wait=sound.heart(e.v,a.set(-stage.face[0]*.8,0,-stage.face[1]*.8))*1000;setTimeout(()=>{if(!over)try{navigator.vibrate?.([130,290,95])}catch{/* 떨림이 없는 기기 */}},wait)}
        else if(n==='end')setTimeout(done,9000)
      }
      sound.frame(state,{head,forward:fwd,up,box,whale:null})
      slow.sum+=real;if(++slow.n===60){const hz=60/slow.sum;slow.sum=slow.n=0;api.hz=hz;const s=clamp(slow.scale+(hz<42?-.12:hz>57?.04:0),.45,1);if(Math.abs(s-slow.scale)>.03){slow.scale=s;size()}}
      photo.sync(cam);stage.warm(renderer);drawNet(renderer);renderer.render(stage.scene,cam)
    })
    return api
  }catch(e){if(over)return;lens.then(s=>s.getTracks().forEach(t=>t.stop())).catch(()=>{});over=true;renderer.setAnimationLoop(null);release();throw e}
}
