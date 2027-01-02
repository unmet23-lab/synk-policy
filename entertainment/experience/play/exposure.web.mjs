const surface=()=>typeof document==='undefined'?new OffscreenCanvas(1,1):document.createElement('canvas')

// One pose estimate per camera frame. Leave the normal path alone, including
// the preview. All pixel buffers belong to this one camera session.
export function cameraReader(pair=false,ocean=false){
  const peak=pair?4:3
  let view=pair?partnerView():null
  let scale=1,padded,empty,resetRegion=false
  // Alternate the full frame with a little extra space around a dark
  // silhouette, or a closer view of a distant player. The preview always
  // shows the original image. There is still only one estimate per frame.
  function reframe(source){
    const w=source.videoWidth||source.width,h=source.videoHeight||source.height
    padded??=surface()
    if(padded.width!==w||padded.height!==h){padded.width=w;padded.height=h}
    const ctx=padded.getContext('2d',{alpha:false})
    ctx.fillStyle='#393939'
    ctx.fillRect(0,0,w,h)
    ctx.drawImage(source,(w-w/scale)/2,(h-h/scale)/2,w/scale,h/scale)
    return padded
  }
  let misses=0,gain=1,dim=false,nextCheck=0,meter,corrected,disabled=false
  function image(video,t){
    if(disabled||gain===1&&misses<2&&scale===1)return video
    // Recheck before another high gain pass. The empty background may
    // have been much darker than the person who just came back.
    if(t>=nextCheck||ocean&&dim&&gain===1&&misses>=2){
      nextCheck=t+650
      if(!meter){
        const c=surface()
        c.width=12;c.height=10
        meter=c.getContext('2d',{alpha:false,willReadFrequently:true})
      }
      meter.drawImage(video,0,0,12,10)
      const rgb=meter.getImageData(0,0,12,10).data
      let sum=0
      for(let i=0;i<rgb.length;i+=4)sum+=rgb[i]*.25+rgb[i+1]*.625+rgb[i+2]*.125
      // Separate entry and exit levels to avoid flicker near the threshold.
      const threshold=ocean?(dim?104:88):(dim?88:69)
      if(ocean&&dim&&sum/120>=threshold)misses=0
      dim=sum/120<threshold
    }
    // A dim room may contain a well-lit player. Stick with the last
    // successful exposure, including the original, until it also fails.
    if(!dim)gain=1
    else if(misses>=2)gain=gain===1?peak:gain-1
    if(gain===1)return video
    const w=video.videoWidth||video.width,h=video.videoHeight||video.height
    if(!w||!h)return video
    corrected??=surface()
    if(corrected.width!==w||corrected.height!==h){corrected.width=w;corrected.height=h}
    const ctx=corrected.getContext('2d',{alpha:false})
    ctx.globalCompositeOperation='source-over'
    ctx.drawImage(video,0,0)
    ctx.globalCompositeOperation='lighter'
    ctx.drawImage(video,0,0)
    for(let i=2;i<gain;i++)ctx.drawImage(video,0,0)
    return corrected
  }
  return (model,video,t,searching=true)=>{
    if(resetRegion){
      // A video tracker can keep predicting the same inverted skeleton
      // indefinitely. Use one detection slot to discard that region. The
      // blank image never reaches the game or replaces the camera preview.
      resetRegion=false
      if(!empty){
        empty=surface()
        empty.width=empty.height=64
        empty.getContext('2d',{alpha:false}).fillRect(0,0,64,64)
      }
      model.detectForVideo(empty,t)
      return
    }
    let source=video
    // A browser can block pixel reads while still supporting video input.
    try{
      source=image(video,t)
      if(ocean){
        if(misses>=2)scale=misses%2?1:dim?1.2:.84
        else if(dim?scale<1:scale>1)scale=1
        if(scale!==1)source=reframe(source)
      }
    }catch{disabled=true;scale=1;meter=corrected=padded=null;source=video}
    if(view)try{source=view.draw(source)}catch{view=null}
    const poses=model.detectForVideo(source,t).landmarks
    if(ocean&&!pair&&poses[0]){
      const p=poses[0]
      const hips=p[23]?.y+p[24]?.y
      // Ankles below the picture are only guessed at, sometimes at the waist.
      const feet=[27,28].every(i=>p[i]?.visibility>=.42)
      if(p[11]?.y+p[12]?.y>hips||feet&&p[27].y+p[28].y<hips){
        resetRegion=true
        scale=gain=1;misses=nextCheck=0;dim=false
        return
      }
    }
    // In very low light the tracker can put both feet at hip level.
    // Keep searching for the standing pose during calibration only.
    const incomplete=pair&&searching&&poses.length===1&&
      poses[0][27]?.y+poses[0][28]?.y-poses[0][23]?.y-poses[0][24]?.y<.17
    misses=poses[0]?.length&&!incomplete?0:misses+1
    if(scale!==1&&poses[0]){
      const span=scale
      const cropped=j=>j.x<.006||j.x>.994||j.y<.005||j.y>.995
      // Switch back before a shoulder, elbow or ankle leaves the smaller
      // search window. Never turn an extrapolated joint into a visible one.
      if(span<1&&[11,12,13,14,27,28].some(k=>{
        const p=poses[0][k]
        return p&&(p.x<.07||p.x>.93||p.y<.04||p.y>.96)
      }))scale=1
      return poses[0].map(j=>({...j,x:.5+(j.x-.5)*span,y:.5+(j.y-.5)*span,
        visibility:span<1&&cropped(j)?0:j.visibility}))
    }
    if(!pair)return poses[0]
    return view?view.read(poses,t,dim,searching):poses
  }
}

// A distant partner can disappear when the whole picture is reduced for
// detection. Try a closer view during setup. Both halves stay in the same
// image and keep their aspect ratio. Neither the preview nor the saved
// controls contain the enlarged pixels.
function partnerView(){
  let canvas,portrait=false,roomy=false,high=false,side=0,prior=0,miss=0,empty=0,searchAt=0,settle=0
  // -1 and 1 magnify one side. Center zoom finds a distant solo player.
  // Separate the halves if the detector merges two adjacent outlines.
  const CENTER=2,SEPARATE=3,BOTH=4,space=.125
  let split=.5,soloX=0,soloTime=-Infinity,shifted=false
  // A full frame with no detections can also be two small figures.
  // Check both sides in one pass before narrowing to the middle.
  const scale=()=>side===CENTER ? .58 : roomy ? .93 : high ? .72 : side===BOTH ? .58 : .65
  // A second person standing further back in a portrait frame can
  // fit entirely above the bottom edge. Include their raised hands.
  const top=f=>side===CENTER ? .21 : roomy ? .035 : high ? .06 :
    portrait&&Math.abs(side)===1 ? .12 : 1-f
  function widen(t){
    // Keep at least eight uninterrupted observations for calibration even
    // if a phone can only deliver three or four frames per second.
    side=0;prior=0;miss=0;roomy=false;searchAt=t+1400;settle=8;split=.5
  }
  // Use the unmodified picture again before the crop clips a shoulder.
  // This applies equally to the magnified player and to the other side.
  function atSeam(p){
    const gap=side===SEPARATE?space:0
    const a=p[11],b=p[12]
    return a&&b&&(Math.min(Math.abs(a.x-split),Math.abs(b.x-split))<gap+.025||
      (a.x-split)*(b.x-split)<=0||a.visibility<.42||b.visibility<.42)
  }
  // An arm can cross the join while both shoulders are still clear, or
  // reach beyond the outer edge after players move apart. Inspect the
  // original frame if the crop hides a joint at either boundary.
  function cutArm(p){
    const dir=p[11]?.x+p[12]?.x<split*2?-1:1
    const gap=side===SEPARATE?space:0
    for(let i=13;i<=16;i++){
      const joint=p[i]
      if(joint?.visibility>=.42||!joint)continue
      if((joint.x-split)*dir<=gap+.015||joint.x<.015||joint.x>.985)return true
    }
    return false
  }
  function affected(p){
    const x=(p[11]?.x+p[12]?.x)/2
    return side===CENTER||side===BOTH||(side<0?x<.5:x>=.5)
  }
  function restore(p){
    if(side===SEPARATE){
      const offset=p[11]?.x+p[12]?.x<split*2?space:-space
      return p.map(q=>q&&({...q,x:q.x+offset}))
    }
    if(!affected(p))return p
    // Keep identity, calibration and angles in the original camera space.
    // Only the minimum visible body size depends on the detector's crop.
    const f=scale(),y=top(f)
    const cx=side===CENTER ? .5 : p[11].x+p[12].x<1 ? .25 : .75
    const result=p.map(q=>q&&({...q,x:cx+(q.x-cx)*f,y:y+q.y*f}))
    result.crop=f
    return result
  }
  return {
    draw(source){
      if(!side)return source
      const w=source.videoWidth||source.width,h=source.videoHeight||source.height
      if(!w||!h)return source
      canvas??=document.createElement('canvas')
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      portrait=w<h
      const c=canvas.getContext('2d',{alpha:false})
      if(side===SEPARATE){
        const left=w*(split-space),right=w*(1-split-space)
        c.fillStyle='#777'
        c.fillRect(0,0,w,h)
        c.drawImage(source,w*space,0,left,h,0,0,left,h)
        c.drawImage(source,w*split,0,right,h,w-right,0,right,h)
      }else{
        const f=scale(),y=h*top(f)
        if(side===CENTER)c.drawImage(source,w*(1-f)*.5,y,w*f,h*f,0,0,w,h)
        else{
          if(side!==BOTH)c.drawImage(source,0,0)
          for(const half of [-1,1])if(side===BOTH||side===half){
            const x=half<0?0:w/2
            c.drawImage(source,x+w*(1-f)/4,y,w*f/2,h*f,x,0,w/2,h)
          }
        }
      }
      return canvas
    },
    read(poses,t,dim,searching){
      if(!searching||empty>=2){shifted=false;soloTime=-Infinity}
      if(side){
        if(side===SEPARATE){
          const uncut=poses.length===2&&poses.every(p=>
            Math.abs(p[11]?.x-split)>space-.02&&Math.abs(p[12]?.x-split)>space-.02&&
            (p[11].x-split)*(p[12].x-split)>0)&&(poses[0][11].x-split)*(poses[1][11].x-split)<0
          // Keep two distinct outlines even if a shoulder is right beside
          // the seam. Returning to the full frame here would merge them.
          // A fragment on its own cannot identify either player.
          if(!uncut){
            const result=searching||poses.some(atSeam)?[]:poses.map(restore)
            if(++miss>=2)widen(t)
            return result
          }
          miss=0
          const result=poses.map(restore)
          if(poses.some(cutArm))widen(t)
          return result
        }
        const result=poses.map(restore)
        if(side===BOTH&&searching&&poses.length<2){
          // Never make a solo choice based on just one of two cropped views.
          if(++miss>=2){
            if(high)side=CENTER
            high=true;miss=0
          }
          return []
        }
        if(side!==CENTER&&(poses.some(atSeam)||poses.some(cutArm))){
          // The full frame may be too small to detect the farther person.
          // Leave room for a raised arm while keeping some magnification.
          if(!roomy&&!poses.some(atSeam)&&poses.some(p=>affected(p)&&cutArm(p))){
            roomy=true;miss=0
          }else widen(t)
          return result
        }
        const enough=poses.length>=(side===CENTER||!searching?1:2)
        miss=enough?0:miss+1
        const edge=poses.some(p=>affected(p)&&(
          p[11]?.y<.06||p[12]?.y<.06||p[27]?.y>.985||p[28]?.y>.985||
          p[13]?.y<.025||p[14]?.y<.025||p[15]?.y<.015||p[16]?.y<.015))
        if(side!==CENTER&&!high&&(edge||miss>=2)){high=true;miss=0}
        else if(edge||miss>=4)widen(t)
        return result
      }
      if(!searching){prior=0;empty=0;return poses}
      if(!poses.length){
        prior=0
        if(++empty>=(dim?6:4)&&t>=searchAt){side=BOTH;high=false;empty=0}
        return poses
      }
      empty=0
      const p=poses[0],x=(p[11]?.x+p[12]?.x)*.5
      // A merged pair can alternate between two positions entirely on
      // one side. Probe the gap once before locking in a solo player.
      if(poses.length===1&&!shifted){
        const gap=Math.abs(x-soloX),middle=(x+soloX)*.5
        if(t-soloTime<1100&&gap>.105&&gap<.32&&Math.abs(middle-.5)<.25){
          split=middle;shifted=true;side=SEPARATE;miss=prior=0
          return poses
        }
        soloX=x;soloTime=t
      }else soloTime=-Infinity
      if(settle>0){settle--;return poses}
      if(t<searchAt)return poses
      // Don't split a single dim silhouette just recovered by the exposure
      // pass. A tracking echo could otherwise resemble a second player.
      const focus=x<.34?1:x>.66?-1:!dim&&Math.abs(x-.5)>.025?SEPARATE:0
      if(poses.length>1){
        // Two clear bodies can still be assigned the very same wrist.
        // Separate only those ambiguous views. Leave an ordinary reach
        // across the middle intact, including on narrow portrait cameras.
        const q=poses[1],other=(q[11]?.x+q[12]?.x)*.5
        if((x-.5)*(other-.5)<0){
          const width=Math.min(Math.abs(p[11].x-p[12].x),Math.abs(q[11].x-q[12].x))
          for(let i=15;i<=16;i++)for(let j=15;j<=16;j++){
            if(Math.abs(p[i]?.x-q[j]?.x)<.42*width&&Math.abs(p[i].y-q[j].y)<.05)side=SEPARATE
          }
        }
        prior=0
        return poses
      }
      if(focus&&prior===focus){side=focus;high=false;prior=0;return poses}
      prior=focus
      return poses
    }
  }
}
