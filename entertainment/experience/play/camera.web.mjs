import {Motion,neutral} from './logic/motion.web.mjs'
import {cameraReader} from './exposure.web.mjs'
import {fit,guidePair,reflect} from './mirror.web.mjs'
import {Partners} from './logic/partners.web.mjs'

let network
async function prepare(pair){
  const {FilesetResolver,PoseLandmarker}=await import('./vision.mjs')
  const wasm=await FilesetResolver.forVisionTasks(new URL('./wasm',import.meta.url).href)
  return PoseLandmarker.createFromOptions(wasm,{
    baseOptions:{modelAssetPath:new URL('./pose.task',import.meta.url).href,delegate:'CPU'},
    runningMode:'VIDEO',numPoses:pair?2:1,minPoseDetectionConfidence:.58,minTrackingConfidence:.55,
  })
}

// Serialize changes on the same model. There is only one inference per
// camera frame, including while identifying the player in a pair.
function detectorFor(pair){
  if(network?.pair===pair)return network.pending
  const prior=network?.pending
  const pending=prior?prior.then(async task=>{
    try{
      await task.setOptions({numPoses:pair?2:1})
      return task
    }catch{
      task.close()
      return prepare(pair)
    }
  }):prepare(pair)
  network={pair,pending}
  pending.catch(()=>{if(network?.pending===pending)network=null})
  return pending
}

// Sample the media clock independently of rendering and pose inference.
// One long main-thread stall is one missed observation, never three.
export function watchFrames(video,track){
  let last=video.currentTime,missed=0
  return ()=>{
    if(track.readyState==='ended')return true
    const now=video.currentTime
    missed=video.readyState>=2&&!track.muted&&now!==last?0:missed+1
    last=now
    return missed>=3
  }
}

// The whale draws the sea and watches the camera at the same time.
// A slow pose estimate should not freeze either animation or controls.
export async function prepareWhale(){
  const task=await prepare(false),read=cameraReader(false,true)
  return (frame,t)=>read(task,frame,t)
}
export function whaleThread(){
  if(typeof Worker!=='function'||typeof createImageBitmap!=='function'||typeof OffscreenCanvas!=='function')return null
  let worker,resolve,reject,timer
  try{worker=new Worker(new URL('./whale-camera.web.mjs',import.meta.url))}catch{return null}
  function close(){
    clearTimeout(timer)
    worker?.terminate()
    worker=null
    reject?.(Error('camera worker'))
    resolve=reject=null
  }
  function request(frame,t){
    return new Promise((ok,fail)=>{
      resolve=ok;reject=fail
      timer=setTimeout(close,frame?3500:15000)
      try{worker.postMessage(frame?{frame,t}:null,frame?[frame]:[])}
      catch{frame?.close();close()}
    })
  }
  worker.onerror=e=>{e.preventDefault();close()}
  worker.onmessageerror=close
  worker.onmessage=({data})=>{
    if(data===false)return close()
    clearTimeout(timer)
    resolve?.(data)
    resolve=reject=null
  }
  return {
    ready:request(),
    async read(video,t){
      const frame=await createImageBitmap(video)
      if(!worker){frame.close();throw Error('closed')}
      return request(frame,t)
    },close
  }
}

export function device(send){
  const video=document.createElement('video')
  let pose=new Motion()
  video.muted=true;video.playsInline=true;video.autoplay=true
  // The dialog is rebuilt between calibration and play. Removing its <video>
  // pauses a live track in Chromium. Keep decoding independent of the preview.
  video.className='capture-source';video.setAttribute('aria-hidden','true')
  const monitor=document.createElement('canvas')
  monitor.setAttribute('aria-label','동작 인식 미리보기')
  let stream,task,thread,readCamera,generation=0,timer,previous=0,frame=-1,live=false,front=true,watchdog
  function stop(state='idle',why){
    generation++;live=false;clearTimeout(timer);clearInterval(watchdog);readCamera=null
    thread?.close();thread=null
    stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null
    video.remove();monitor.remove();monitor.width=monitor.height=1;pose.reset();if(state)send(why?{state,why}:neutral(state))
  }
  async function tick(){
    if(!live)return
    const seq=generation
    const t=performance.now()
    if(video.readyState>=2&&video.currentTime!==frame&&t-previous>=34){
      frame=video.currentTime;previous=t
      try{
        const w=video.videoWidth,h=video.videoHeight
        let p
        if(thread){
          try{p=await thread.read(video,t)}
          catch{
            if(seq!==generation)return
            thread.close();thread=null
            send(pose.lost())
            if(seq!==generation)return
            const local=await detectorFor(false)
            if(seq!==generation)return
            task=local
            // The camera moved during fallback. Read a fresh frame.
            timer=setTimeout(tick,12)
            return
          }
          if(seq!==generation)return
          // A rotation or a stalled worker can deliver an old pose over a
          // different picture. Wait for the next frame instead.
          if(w!==video.videoWidth||h!==video.videoHeight||performance.now()-t>600)p=undefined
        }else p=readCamera(task,video,t,pose.pair&&!pose.owner)
        const previewing=monitor.isConnected&&monitor.offsetWidth>0
        const aspect=w/h
        const state=pose.read(p,t,aspect)
        // Match the local drawing to the selected torso in this frame.
        const partner=pose instanceof Partners,owner=pose.owner
        const points=!partner?p:state.state==='lost'?guidePair(p,owner,aspect,pose.together):owner?
          p?.find(q=>Math.abs((q[11]?.x+q[12]?.x+q[23]?.x+q[24]?.x)*aspect/4-owner.x)<1e-6):null
        if(state.state==='lost'){
          const why=pose.cropped||fit(points,pose.ocean)
          state.why=pose.overlap&&why==='far'?'apart':why
        }
        if(previewing)reflect(monitor,video,points,{state:state.state,hold:partner?owner?.motion.held||0:pose.held})
        if(previewing&&pose.owner&&(state.state==='ready'||state.state==='center')){
          // The role can be clear while the standing reference settles.
          // The marker follows the same mirror transform as the preview.
          // Only the normalized controls leave this camera.
          const h=monitor.height,r=.035*Math.min(monitor.width,h)
          const ctx=monitor.getContext("2d")
          ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
          ctx.beginPath()
          ctx.arc(pose.owner.x*h,pose.owner.y*h,r,0,Math.PI*2)
          ctx.fillStyle='#fed027';ctx.fill()
          ctx.lineWidth=r*.24;ctx.strokeStyle='#101010';ctx.stroke()
        }
        send(state)
        if(seq!==generation)return
        if(pose instanceof Partners&&pose.pair!==network.pair){
          const next=await detectorFor(pose.pair)
          if(seq!==generation)return
          task=next
        }
      }catch{if(seq===generation)stop('blocked');return}
    }
    // A camera can keep delivering frames while the 3D canvas is idle or
    // the browser has reduced its refresh rate. Sample each video frame at
    // most once, and leave time for the main thread between detections.
    if(live)timer=setTimeout(tick,Math.max(12,Math.ceil(34-(performance.now()-previous))))
  }
  async function start(preview,rear=false,pair=false,ocean=false){
    stop(null);const seq=generation
    preview?.replaceChildren(monitor)
    document.body.append(video)
    if(!navigator.mediaDevices?.getUserMedia){stop('blocked','missing');return}
    try{
      const s=await navigator.mediaDevices.getUserMedia({
        video:{facingMode:{ideal:rear?'environment':'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}},
        audio:false,
      })
      if(seq!==generation){s.getTracks().forEach(t=>t.stop());return}
      const track=s.getVideoTracks()[0]
      const interrupted=()=>{if(seq===generation)stop('blocked','interrupted')}
      stream=s
      if(!track||track.readyState==='ended'){interrupted();return}
      track.addEventListener?.('ended',interrupted,{once:true})
      video.srcObject=s
      front=(track.getSettings().facingMode??(rear?'environment':'user'))==='user'
      monitor.style.transform=front?'scaleX(-1)':'none'
      thread=ocean&&!pair?whaleThread():null
      const vision=thread?thread.ready.catch(()=>{
        if(seq!==generation)return
        thread=null
        return detectorFor(false)
      }):detectorFor(pair)
      const [,detector]=await Promise.all([video.play(),vision])
      if(seq!==generation)return
      task=detector;readCamera=cameraReader(pair,ocean)
      pose=pair?new Partners():new Motion({ocean})
      live=true;previous=performance.now();frame=-1
      const stopped=watchFrames(video,track)
      watchdog=setInterval(()=>{if(stopped())interrupted()},850)
      tick()
    }catch(e){if(seq===generation)stop('blocked',{NotFoundError:'missing',NotAllowedError:'denied'}[e?.name])}
  }
  function center(){
    pose.reset()
    if(live)readCamera=cameraReader(pose instanceof Partners,!!pose.ocean)
  }
  return {start,stop,center,video}
}

export const feedback={
  center:'그대로 잠시 서 계세요. 기준을 잡고 있어요.',
  choose:'둘 다 팔을 내렸다가 거인만 한 손을 어깨 위로 들어 주세요. 팔이 겹치면 조금 떨어져 서세요.',
  chosen:'카메라 화면에 노란 점이 뜬 사람이 거인이에요. 팔을 내리고 시작하세요.',
  lost:'어깨부터 발목까지 화면에 들어오게 서 주세요.',
  ready:'준비됐어요. 양발을 바닥에 둔 채 움직여 보세요.',
  idle:'카메라가 꺼졌어요.',
  blocked:'카메라를 열지 못했어요. 카메라 권한을 확인하거나 키와 터치를 이용하세요.'
}
