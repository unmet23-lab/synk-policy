// 몸 읽는 일꾼. 화면과 따로 돌아, 읽는 동안에도 거울이 멈추지 않는다. 받은 그림은 읽고 바로 버린다.
let two,one,readMask,alone=0,last=null,pad,pen
const base=self.location.href
async function open({people,delegate}){
  const [{FilesetResolver,PoseLandmarker},m]=await Promise.all([import(new URL('./vision.mjs',base).href),import(new URL('./logic/mask.mjs',base).href)]);readMask=m.readMask
  const wasm=await FilesetResolver.forVisionTasks(new URL('./wasm',base).href)
  const make=n=>PoseLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetPath:new URL('./pose.task',base).href,delegate},
    runningMode:'VIDEO',numPoses:n,outputSegmentationMasks:true,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5})
  two=await make(people);postMessage({open:true})
  // 처음 한 장은 준비하느라 느리다. 누르기 전에 빈 그림으로 미리 겪어 둔다
  const blank=new OffscreenCanvas(64,36);blank.getContext('2d').fillRect(0,0,64,36);two.detectForVideo(blank,0,()=>{});const o=await make(1);o.detectForVideo(blank,0,()=>{});one=o
}
onmessage=async({data:q})=>{
  if(q.people){try{await open(q)}catch(e){if(two)console.error(e);else postMessage({open:false,why:String(e?.message??e)})}return}
  try{
    let all=[]
    const read=task=>task.detectForVideo(q.pic,q.clock,r=>{all=r.landmarks.map((lm,i)=>{const s=r.segmentationMasks?.[i];return {lm,wl:r.worldLandmarks[i],mask:s?readMask(s):null}})})
    // 두 사람 자리로 읽으면 빈자리를 채우려고 장마다 온 화면을 다시 뒤진다. 여섯 장을 이어 혼자였으면 한 사람 자리로 읽고, 여섯 장에 한 번은 옆 사람을 찾는다.
    // 한 사람 자리는 예전에 본 곳을 기억한다. 빈손이거나 방금 그 사람이 아니면 그 장을 두 사람 자리로 다시 읽는다
    const spot=()=>{const l=all[0].lm;return [(l[11].x+l[12].x)/2,(l[11].y+l[12].y)/2]},quick=one&&alone>=6&&alone%6
    read(quick?one:two)
    if(quick){const s=all.length===1&&spot();if(!s||Math.hypot(s[0]-last[0],s[1]-last[1])>.12){alone=-1;read(two)}}
    if(all.length===1){alone++;last=spot()}else alone=0
    let px=null
    if(q.light){const {width:w,height:h}=q.pic;if(pad?.width!==w||pad.height!==h){pad=new OffscreenCanvas(w,h);pen=pad.getContext('2d',{willReadFrequently:true})}pen.drawImage(q.pic,0,0);px={data:pen.getImageData(0,0,w,h).data,w,h}}
    postMessage({at:q.at,all,px},[...all.flatMap(o=>o.mask?[o.mask.data.buffer]:[]),...px?[px.data.buffer]:[]])
  }catch(e){postMessage({at:q.at,fail:String(e?.message??e)})}
  finally{q.pic.close()}
}
