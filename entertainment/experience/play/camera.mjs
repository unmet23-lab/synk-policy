import {Motion,neutral} from './logic/motion.mjs'
import {cameraReader} from './exposure.mjs'
import {Partners} from './logic/partners.mjs'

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

export function device(send){
  const video=document.createElement('video')
  let pose=new Motion()
  video.muted=true;video.playsInline=true;video.autoplay=true
  // The dialog is rebuilt between calibration and play. Removing its <video>
  // pauses a live track in Chromium. Keep decoding independent of the preview.
  video.className='capture-source';video.setAttribute('aria-hidden','true')
  const monitor=document.createElement('canvas'),ctx=monitor.getContext('2d',{alpha:false})
  monitor.setAttribute('aria-label','동작 인식 미리보기')
  let stream,task,readCamera,generation=0,timer,previous=0,frame=-1,live=false,front=true,watchdog
  function stop(state='idle'){
    generation++;live=false;clearTimeout(timer);clearInterval(watchdog);readCamera=null
    stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null
    video.remove();monitor.remove();monitor.width=monitor.height=1;pose.reset();if(state)send(neutral(state))
  }
  async function tick(){
    if(!live)return
    const seq=generation
    const t=performance.now()
    if(video.readyState>=2&&video.currentTime!==frame&&t-previous>=34){
      frame=video.currentTime;previous=t
      try{
        const previewing=monitor.isConnected&&monitor.offsetWidth>0
        if(previewing){
          if(monitor.width!==video.videoWidth||monitor.height!==video.videoHeight){
            monitor.width=video.videoWidth;monitor.height=video.videoHeight
          }
          ctx.drawImage(video,0,0)
        }
        const p=readCamera(task,video,t,pose.pair&&!pose.owner)
        const state=pose.read(p,t,video.videoWidth/video.videoHeight)
        if(previewing&&pose.owner&&(state.state==='ready'||state.state==='center')){
          // The role can be clear while the standing reference settles.
          // The marker follows the same mirror transform as the preview.
          // Only the normalized controls leave this camera.
          const h=monitor.height,r=.035*Math.min(monitor.width,h)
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
  async function start(preview,rear=false,pair=false){
    stop(null);const seq=generation
    preview?.replaceChildren(monitor)
    document.body.append(video)
    if(!navigator.mediaDevices?.getUserMedia){stop('blocked');return}
    try{
      const s=await navigator.mediaDevices.getUserMedia({
        video:{facingMode:{ideal:rear?'environment':'user'},width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}},
        audio:false,
      })
      if(seq!==generation){s.getTracks().forEach(t=>t.stop());return}
      stream=s;video.srcObject=s
      front=(s.getVideoTracks()[0].getSettings().facingMode??(rear?'environment':'user'))==='user'
      monitor.style.transform=front?'scaleX(-1)':'none'
      const [,detector]=await Promise.all([
        video.play(),detectorFor(pair)
      ])
      if(seq!==generation)return
      task=detector;readCamera=cameraReader(pair)
      pose=pair?new Partners():new Motion()
      live=true;previous=performance.now();frame=-1
      watchdog=setInterval(()=>{if(performance.now()-previous>2100)stop('blocked')},850)
      tick()
    }catch{if(seq===generation)stop('blocked')}
  }
  function center(){
    pose.reset()
    if(live)readCamera=cameraReader(pose instanceof Partners)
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
