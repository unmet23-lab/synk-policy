// One pose estimate per camera frame. Leave the normal path alone, including
// the preview. All pixel buffers belong to this one camera session.
export function cameraReader(){
  let misses=0,gain=1,dim=false,nextCheck=0,meter,corrected,disabled=false
  function image(video,t){
    if(disabled||gain===1&&misses<2)return video
    if(t>=nextCheck){
      nextCheck=t+650
      if(!meter){
        const c=document.createElement('canvas')
        c.width=12;c.height=10
        meter=c.getContext('2d',{alpha:false,willReadFrequently:true})
      }
      meter.drawImage(video,0,0,12,10)
      const rgb=meter.getImageData(0,0,12,10).data
      let sum=0
      for(let i=0;i<rgb.length;i+=4)sum+=rgb[i]*.25+rgb[i+1]*.625+rgb[i+2]*.125
      // Separate entry and exit levels to avoid flicker near the threshold.
      dim=sum/120<(dim?88:69)
    }
    // A dim room may contain a well-lit player. Stick with the last
    // successful exposure, including the original, until it also fails.
    if(!dim)gain=1
    else if(misses>=2)gain=gain===1?3:gain-1
    if(gain===1)return video
    const w=video.videoWidth||video.width,h=video.videoHeight||video.height
    if(!w||!h)return video
    corrected??=document.createElement('canvas')
    if(corrected.width!==w||corrected.height!==h){corrected.width=w;corrected.height=h}
    const ctx=corrected.getContext('2d',{alpha:false})
    ctx.globalCompositeOperation='source-over'
    ctx.drawImage(video,0,0)
    ctx.globalCompositeOperation='lighter'
    ctx.drawImage(video,0,0)
    if(gain===3)ctx.drawImage(video,0,0)
    return corrected
  }
  return (model,video,t)=>{
    let source=video
    // A browser can block pixel reads while still supporting video input.
    try{source=image(video,t)}catch{disabled=true;meter=corrected=null}
    const points=model.detectForVideo(source,t).landmarks[0]
    misses=points?.length?0:misses+1
    return points
  }
}
