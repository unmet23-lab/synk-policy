// 휴대폰. 뒤 카메라에 비친 내 방의 불을 끄고, 손가락과 목소리로 고래를 부른다.
// 카메라 영상과 마이크 소리는 이 화면에서 보고 듣는 데만 쓴다. 보내지도 남기지도 않는다.
import * as T from '../three.module.js'
import {words} from '../words.mjs'
import {write} from './line.mjs'
import {clamp,near} from '../logic/base.mjs'
import {Ear,openMic} from '../logic/ear.mjs'
import {fitter} from '../logic/fitter.mjs'
import {frameOf,turnOf} from '../logic/phone.mjs'
import {finger} from './finger.mjs'
import {recall,remember} from './memory.mjs'
import {photoRoom} from './room.mjs'
import {makeWorld} from './world.mjs'

const EYE=1.45,FAR=4.2               // 서서 휴대폰을 든 높이와, 앞에 있다고 보는 벽
/** 카메라만으로는 벽을 못 읽는다. 앞이 트인 방 하나를 세운다. 세로로 든 화면은 좁아서 옆벽이 보이지 않으니 넉넉히 넓힌다. */
const roomOf=narrow=>{const w=narrow?3.8:2.6;return {floor:[[-w,-FAR],[w,-FAR],[w,1.6],[-w,1.6]],height:2.4}}
const Y=new T.Vector3(0,1,0)
export async function phone({renderer,sound,go,line,video,say:label,fresh=false,onEnd}){
  // 권한은 누른 그 순간에 함께 물어야 열린다. 마이크를 막으면 카메라만으로 논다.
  const tilt=globalThis.DeviceOrientationEvent?.requestPermission?.().catch(()=>'denied'),media=navigator.mediaDevices,see={facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},listen={echoCancellation:false,noiseSuppression:false,autoGainControl:false}
  const lens=media.getUserMedia({audio:listen,video:see}).catch(()=>media.getUserMedia({audio:false,video:see}))
  try{navigator.audioSession.type='play-and-record'}catch{/* 소리 갈래를 고를 수 없는 기기 */}
  sound.start()
  let stream=null,over=false,wake=null,picture=null,world=null,mic=null,to=0,shown='';const seat=fitter()
  const off=new AbortController(),on=(t,n,f,o={})=>t.addEventListener(n,f,{...o,signal:off.signal})
  const put=t=>{if(shown===t)return;const was=shown;shown=t;clearTimeout(to);label.classList.remove('on');if(t)to=setTimeout(()=>{write(label,t);label.classList.add('on')},was?450:60)}
  const release=()=>{off.abort();seat.stop();mic?.stop();stream?.getTracks().forEach(t=>t.stop());if(video.srcObject===stream){video.srcObject=null;video.hidden=true}picture?.dispose();world?.dispose();wake?.release?.().catch(()=>{});put('');document.body.classList.remove('cam');try{navigator.vibrate?.(0);navigator.audioSession.type='auto'}catch{/* 떨림이나 소리 갈래가 없는 기기 */}}
  const done=()=>{if(over)return;over=true;renderer.setAnimationLoop(null);sound.stop();release();onEnd?.()}
  try{
    stream=await lens;for(const t of stream.getVideoTracks())t.addEventListener('ended',done);const leave=await tilt;if(over)return   // 기다리는 사이 끝난 시도는 다음 시도의 화면을 건드리지 않는다
    if(leave==='denied')throw Object.assign(Error('tilt'),{name:'TiltDenied'})
    video.srcObject=stream;video.hidden=false;await video.play()
    if(over)return;if(stream.getVideoTracks()[0].readyState==='ended'){done();return}
    const awake=()=>navigator.wakeLock?.request('screen').then(w=>{if(over)w.release();else wake=w}).catch(()=>{});awake()
    if(stream.getAudioTracks().length)mic=await openMic(sound.ctx,{stream}).catch(()=>null);if(over)return
    picture=new T.VideoTexture(video);picture.colorSpace=T.NoColorSpace;picture.generateMipmaps=false;picture.minFilter=T.LinearFilter
    const deaf=()=>!mic||mic.deaf,say=id=>put(!id?'':words.touch[id]||words.tap[id]||deaf()&&words.press[id]||words.say[id]||''),shake=(k,ms)=>{if(!over&&k>=.25)try{navigator.vibrate?.(Math.round(Math.min(ms,260)*clamp(k,.3,1)))}catch{/* 떨림이 없는 기기 */}}
    // 고래를 받는 동안에도 카메라에 비친 방은 바로 보인다
    const slowly=setTimeout(()=>{if(!over){write(line,words.wait);go.classList.remove('in');go.classList.add('aim')}},600),photo=photoRoom({picture}),narrow=innerWidth<innerHeight*.9,room=roomOf(narrow)
    const [made,place]=await Promise.all([makeWorld({renderer,photo,sound,say,keep:remember,buzz:(k,ms,wait=0)=>wait>8?setTimeout(()=>shake(k,ms),wait):shake(k,ms),memory:fresh?null:recall(),hands:true,anisotropy:4}),seat.ask({floor:room.floor,height:room.height,eye:EYE,far:FAR,tall:[],narrow,glass:true})]).finally(()=>clearTimeout(slowly))
    if(over){made.dispose();return}
    world=made;world.settle(room,place);go.classList.add('in');document.body.classList.add('cam');const play=world.play,ear=new Ear({learn:true})
    // 고개. 불을 끄는 순간 보고 있는 쪽이 바다로 열릴 벽이 된다
    const cam=new T.PerspectiveCamera(60,1,.04,90),head=new T.Vector3(0,EYE,0),fwd=new T.Vector3(0,0,-1),up=new T.Vector3(0,1,0),want=new T.Quaternion(),tilted=new T.Quaternion(),base=new T.Quaternion(),q=new T.Quaternion(),drag={yaw:0,pitch:-.12};let sensed=false,looking=null
    cam.position.copy(head);const angle=()=>screen.orientation?.angle??globalThis.orientation??0
    on(globalThis,'deviceorientation',e=>{if(e.beta==null||e.gamma==null)return;sensed=true;tilted.set(...turnOf(e.alpha||0,e.beta,e.gamma,angle()))})
    const turn=dt=>{if(!sensed)tilted.setFromEuler(new T.Euler(drag.pitch,drag.yaw,0,'YXZ'));want.copy(base).multiply(tilted);cam.quaternion.slerp(want,1-Math.exp(-dt*22));cam.updateMatrixWorld();fwd.set(0,0,-1).applyQuaternion(cam.quaternion);up.set(0,1,0).applyQuaternion(cam.quaternion)}
    const dim=()=>{if(play.stage!=='lamp'||!world.ready)return;if(Math.hypot(fwd.x,fwd.z)>.05){q.setFromAxisAngle(Y,-Math.atan2(-fwd.x,-fwd.z));base.premultiply(q);cam.quaternion.premultiply(q)}play.off();nights++}
    // 화면
    const slow={sum:0,n:0,scale:1};let w=1,h=1
    const size=()=>{const W=innerWidth,H=innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,2)*slow.scale);renderer.setSize(W,H,false);w=renderer.domElement.width;h=renderer.domElement.height
      const f=frameOf(video.videoWidth||1080,video.videoHeight||1920,W,H);photo.u.uCrop.value.set(...f.crop);cam.fov=f.fovY;cam.aspect=W/H;cam.updateProjectionMatrix()}
    on(globalThis,'resize',size);on(video,'resize',size);size()
    // 손가락. 기울기를 못 읽는 기기에서는 고래가 없는 데를 끌면 고개가 돈다
    const tip=finger({world,sound,camera:cam,deaf});let idle=0,nights=0,last=0
    on(globalThis,'pointerdown',e=>{idle=0;if(play.stage==='lamp'){dim();return}tip.down(e);if(!sensed&&!world.reach(cam,e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2))looking={id:e.pointerId,x:e.clientX,y:e.clientY}})
    on(globalThis,'pointermove',e=>{idle=0;if(looking?.id===e.pointerId){drag.yaw+=(e.clientX-looking.x)*.004;drag.pitch=clamp(drag.pitch+(e.clientY-looking.y)*.004,-1.2,1.2);looking={id:e.pointerId,x:e.clientX,y:e.clientY}}tip.move(e)})
    on(globalThis,'pointerup',e=>{if(looking?.id===e.pointerId)looking=null;tip.up(e)});on(globalThis,'pointercancel',e=>{if(looking?.id===e.pointerId)looking=null;tip.cancel(e)})
    on(document,'visibilitychange',()=>{if(document.hidden)sound.ctx?.suspend?.();else{awake();sound.ctx?.resume?.();video.play().catch(done)}})
    const api={world,camera:cam,ear,dim,get mic(){return mic},hz:0,scale:slow}
    renderer.setAnimationLoop(now=>{
      const real=last?clamp((now-last)/1000,.001,.25):1/60;last=now;turn(Math.min(real,.05));tip.step()
      if(mic&&!document.hidden)for(const e of ear.hear(mic.read(real),mic.rate,now/1000,real,sound.own())){if(e.type==='clap'&&tip.tapped)continue;if(play.stage==='lamp'){if(e.type==='clap')dim()}else{if(e.type!=='breath')idle=0;world.hear(e)}}
      if(play.stage==='wait'&&play.at>.6)play.begin()
      if(play.stage==='lamp'){idle+=real;if(!nights&&world.ready){if(idle>1.0)play.say('off');if(idle>18)dim()}if(nights&&idle>60){done();return}}      // 누르지 않고 보고만 있어도 불은 저절로 꺼진다
      for(let s=real;s>1e-4;s-=.05)world.step(Math.min(.05,s),{head,fwd,up})      // 그림이 더뎌도 고래의 시간은 제때 흐른다
      slow.sum+=real;if(++slow.n===60){const hz=60/slow.sum;slow.sum=slow.n=0;api.hz=hz;const s=clamp(slow.scale+(hz<42?-.12:hz>57?.04:0),.45,1);if(Math.abs(s-slow.scale)>.03){slow.scale=s;size()}}
      world.ready||=world.warm();world.before(Math.min(real,.05),[{camera:cam,x:0,y:0,w,h}]);renderer.render(world.scene,cam)
    })
    return api
  }catch(e){if(over)return;lens.then(s=>s.getTracks().forEach(t=>t.stop())).catch(()=>{});over=true;renderer.setAnimationLoop(null);release();throw e}
}
