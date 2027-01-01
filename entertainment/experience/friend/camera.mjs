// 카메라를 켜고, 한 장마다 몸과 사람 모양을 읽는다. 영상은 이 기기를 떠나지 않고 저장하지도 않는다.
import {readMask} from './logic/mask.mjs'
import {Reel} from './logic/flow.mjs'
let maker
const make=async (delegate,people)=>{
  const {FilesetResolver,PoseLandmarker}=await import('./vision.mjs')
  const wasm=await FilesetResolver.forVisionTasks(new URL('./wasm',import.meta.url).href)
  return PoseLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetPath:new URL('./pose.task',import.meta.url).href,delegate},
    runningMode:'VIDEO',numPoses:people,outputSegmentationMasks:true,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5})
}
// 거울에서는 읽기를 일꾼(reader.js)에게 맡긴다. 못 맡기는 브라우저에서는 null이고, 그때는 여기서 읽는다
let hired
export const hire=(people,delegate='GPU')=>hired??=new Promise(ok=>{
  if(typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined'||!('requestVideoFrameCallback' in HTMLVideoElement.prototype))return ok(null)
  let w;try{w=new Worker(new URL('./reader.js',import.meta.url))}catch(e){console.error(e);return ok(null)}
  const no=()=>{w.terminate();ok(null)},late=setTimeout(no,40000)
  w.onerror=()=>{clearTimeout(late);no()};w.onmessage=({data})=>{clearTimeout(late);if(!data.open)return no();w.onerror=null;ok(w)};w.postMessage({people,delegate})
})
export const prepare=(people=1)=>maker??=make('GPU',people).catch(()=>make('CPU',people)).catch(e=>{maker=null;throw e})
const LONG=640
export class Eye{
  constructor(){this.video=Object.assign(document.createElement('video'),{muted:true,playsInline:true,autoplay:true});this.video.setAttribute('playsinline','');this.small=document.createElement('canvas');this.ctx=this.small.getContext('2d',{willReadFrequently:true});this.shot=document.createElement('canvas');this.pen=this.shot.getContext('2d',{alpha:false});this.stamp=-1;this.clock=0;this.watch()}
  // 일꾼에게 맡긴 거울: 새 장이 오면 reel에 담고, 일꾼이 놀고 있으면 그 장을 읽힌다. heard는 다 읽었을 때 불린다
  film(now){
    const v=this.video,W=v.videoWidth,H=v.videoHeight;if(!this.ready||now-this.took<24||!this.isNew(now))return
    this.took=now
    const f=this.reel.take(now),c=f.pic;if(c.width!==W||c.height!==H){c.width=W;c.height=H}(c.pen??=c.getContext('2d',{alpha:false})).drawImage(v,0,0)
    if(this.busy&&now-this.busy<15000)return
    if(this.busy)this.fire('몸 읽는 일꾼이 답하지 않음')
    this.busy=now;this.clock=Math.max(this.clock+1,Math.round(now));const k=LONG/Math.max(W,H),n=this.count++,q={at:now,clock:this.clock,light:n%8===0||n<6||n<50&&n%2===1}
    createImageBitmap(c,{resizeWidth:Math.round(W*k),resizeHeight:Math.round(H*k)}).then(pic=>this.far.postMessage({...q,pic},[pic])).catch(e=>{this.busy=0;this.ill(e)})
  }
  // 답이 없거나 읽지 못하는 일꾼은 보내고, 다음에 켤 때는 이 화면이 읽는다
  fire(why){this.far.terminate();hired=Promise.resolve(null);throw Error(why)}
  // 한 장 못 읽은 것은 넘기고, 언제부터 못 읽는지 적어 둔다
  ill(e){if(!this.sick){this.sick=performance.now();console.error(e)}}
  // 영상의 새 장이 왔는지 브라우저가 알려 준다. 재생 시각은 새 장이 없어도 흘러가 같은 장을 여러 번 읽게 된다
  watch(){this.beat=0;this.fresh=false;const v=this.video,on=()=>{this.beat++;this.fresh=true;v.requestVideoFrameCallback(on)};v.requestVideoFrameCallback?.(on)}
  isNew(now){
    if(this.video.currentTime===this.stamp)return false
    // 알려 주지 않는 브라우저이거나 알림이 끊겼으면 재생 시각으로 가린다
    if(this.beat&&!this.fresh&&now-this.seen<400)return false
    this.fresh=false;this.seen=now;return true
  }
  async open({feed,front=false,people=1}={}){
    if(feed){this.video.src=feed;this.video.loop=true;await this.video.play();this.front=false}
    else{
      this.close()
      const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:front?'user':'environment'},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}}})
      this.stream=s;s.getVideoTracks()[0].addEventListener('ended',()=>{if(this.stream===s)this.onend?.()});this.video.srcObject=s
      try{await this.video.play()}catch(e){this.close();throw e}
      const f=s.getVideoTracks()[0].getSettings().facingMode;this.front=f?f==='user':front
    }
    // 몸을 읽지 못하면 카메라도 켜 두지 않는다
    try{this.far=people>1&&!feed?await hire(people):null;if(this.far){this.count=this.busy=this.sick=0;this.took=-1e9;this.reel??=new Reel(26,()=>document.createElement('canvas'));this.reel.reset();/* 앞서 켰을 때 맡긴 것의 늦은 답은 버린다 */this.far.onmessage=({data})=>{if(!this.stream||data.at!==this.busy)return;this.busy=0;if(data.fail)this.ill(data.fail);else{this.sick=0;this.heard?.(data,performance.now())}}}else this.task=await prepare(people)}catch(e){this.close();throw e}
  }
  close(){this.stream?.getTracks().forEach(t=>t.stop());this.stream=null}
  get ready(){return (this.far||this.task)&&this.video.readyState>=2&&this.video.videoWidth>0}
  // 새 장이 왔을 때만 읽는다. 몸을 읽는 사이에도 영상은 흘러가므로 그 장을 shot에 떠 두고, 읽기와 그리기가 모두 shot을 쓴다
  read(now,force=false,v=this.video){
    const W=v.videoWidth??v.width,H=v.videoHeight??v.height
    if(!force&&!this.isNew(now))return null
    this.stamp=v.currentTime
    if(v===this.video){if(this.shot.width!==W||this.shot.height!==H){this.shot.width=W;this.shot.height=H}this.pen.drawImage(v,0,0);v=this.shot}
    const k=LONG/Math.max(W,H),w=Math.round(W*k),h=Math.round(H*k)
    if(this.small.width!==w||this.small.height!==h){this.small.width=w;this.small.height=h}
    this.ctx.drawImage(v,0,0,w,h)
    this.clock=Math.max(this.clock+1,Math.round(now))
    let out=null
    this.task.detectForVideo(this.small,this.clock,r=>{
      const all=r.landmarks.map((lm,i)=>{const s=r.segmentationMasks?.[i];return {lm,wl:r.worldLandmarks[i],mask:s?readMask(s):null}})
      out={...(all[0]??{lm:undefined,wl:undefined,mask:null}),all}
    })
    return out
  }
  pixels(){return this.ctx.getImageData(0,0,this.small.width,this.small.height).data}
}
