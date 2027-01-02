// Finds the body away from the page, so that the picture on the screen never waits for it.
// A plain worker: the pose library fetches its engine the old way.
let gpu,task,by,shrink,pen,small,raw,close,anew,turn,over,go,stamp=0,lift=0
const HALF=`uniform sampler2D mask;void main(){ivec2 n=textureSize(mask,0),e=n-1,a=ivec2(uv*vec2(n)-.5);color=vec4(vec3(.25*(texelFetch(mask,clamp(a,ivec2(0),e),0).r+texelFetch(mask,clamp(a+ivec2(1,0),ivec2(0),e),0).r+texelFetch(mask,clamp(a+ivec2(0,1),ivec2(0),e),0).r+texelFetch(mask,clamp(a+1,ivec2(0),e),0).r)),1.);}`
// The processor does the looking. It is awake in a second where the chip needs six, it leaves the chip to
// the picture on the screen, and it still has time for us while other programs keep the chip busy.
// Where a sample is given and one picture takes longer than this, in ms, the chip is tried as well.
const ENOUGH=40
// Where two networks take longer than this for one picture, for a few seconds, the second one is let go.
const TOO_MUCH=85
// On a computer that can do fewer things at once than this, it is not even tried.
const FEW=5
// The library hands every picture through a graphics context, even to the processor: up with texImage2D and
// back down with readPixels. On a busy chip that detour took longer than the looking. This stands in
// for the context and passes the numbers straight on. It knows all that our copy of the library asks for.
// The second network also has programs made for it that it never runs. It only wants to hear that they are fine.
function relay(){
  const canvas=new OffscreenCanvas(64,64),name={0x1F00:'SYNK',0x1F01:'relay',0x1F02:'WebGL 2.0 (OpenGL ES 3.0)',0x8B8C:'WebGL GLSL ES 3.00',0x8869:16},it=()=>({}),stand={canvas};let held
  for(const k of ['activeTexture','bindTexture','texParameteri','bindFramebuffer','framebufferTexture2D','deleteSync','deleteTexture','deleteFramebuffer','flush','finish','getExtension','compileShader','bindAttribLocation','linkProgram','detachShader','deleteShader','deleteProgram','bindBuffer','bufferData','deleteBuffer'])stand[k]=()=>null
  Object.assign(stand,{getSupportedExtensions:()=>[],getContextAttributes:it,getParameter:k=>name[k]??0,getError:()=>0,isContextLost:()=>false,createTexture:it,createFramebuffer:it,fenceSync:it,clientWaitSync:()=>0x911A,getSyncParameter:()=>0x9119,
    texImage2D(...a){held=a[a.length-1]},readPixels(x,y,w,h,_,__,to,at=0){to.set(held.data,at)},
    createBuffer:it,createShader:it,createProgram:()=>({names:[]}),shaderSource(s,text){s.names=Array.from(text.matchAll(/uniform \w+ (\w+)/g),m=>m[1])},attachShader(p,s){p.names.push(...s.names)},
    getShaderParameter:()=>true,getProgramParameter:(p,k)=>k===0x8B86?p.names.length:true,getActiveUniform:(p,i)=>({name:p.names[i],size:1}),getUniformLocation:it})
  canvas.getContext=()=>stand;return canvas
}
async function wake(base,sample){
  // What it has learned is as large as half the engine. It comes along with the engine, not after it.
  const learned=fetch(new URL('pose.task',base).href).then(r=>{if(!r.ok)throw Error('pose '+r.status);return r.arrayBuffer()}).then(b=>new Uint8Array(b));learned.catch(()=>{})
  const {FilesetResolver,PoseLandmarker}=await import(new URL('vision.mjs',base).href),wasm=await FilesetResolver.forVisionTasks(new URL('wasm',base).href)
  const tell=()=>{let told;return {read:async()=>told?{done:true}:{value:told=await learned}}},make=(delegate,canvas)=>PoseLandmarker.createFromOptions(wasm,{baseOptions:{modelAssetBuffer:tell(),delegate},canvas,runningMode:'VIDEO',numPoses:1,minPoseDetectionConfidence:.55,minTrackingConfidence:.5,outputSegmentationMasks:true})
  by='CPU';task=await make(by,relay())
  const model=sample&&await fetch(sample).then(r=>r.blob()).then(b=>createImageBitmap(b)).catch(()=>null)
  if(model){
    const pace=async()=>{const all=[];for(let n=0;n<7;n++){const t=performance.now();(await read(model)).mask?.close?.();all.push(performance.now()-t)}return all.slice(2).sort((a,b)=>a-b)[2]},first=await pace()
    if(first>ENOUGH){const was=task;try{const {Gpu}=await import(new URL('gl.mjs',location.href).href);gpu=new Gpu(new OffscreenCanvas(64,64));const other=await make('GPU',gpu.canvas);by='GPU';task=other;if(await pace()>first*.8)throw Error('no quicker');was.close()}catch{if(task!==was)task.close();task=was;by='CPU'}}
    model.close()
  }
  // An empty picture wakes the rest, and whoever was in the sample is forgotten.
  const blank=new OffscreenCanvas(256,256);blank.getContext('2d').fillRect(0,0,256,256);await read(blank);lift=0
  if(by==='CPU'&&!sample&&!(navigator.hardwareConcurrency<FEW))second(base).catch(e=>console.info('second',e.message))
}
// Somebody at a desk, close to the camera, is more than the pose network can outline: it loses a raised sleeve and keeps
// the back of the chair. A second, small network made for video calls helps, and `join.mjs` makes one outline of the two.
// It looks in a worker of its own, at the same time as the first. It comes after the guest can already be seen,
// nobody waits for it, and without it all goes on as before.
async function second(base){
  const [{Join,need,shrink:small,W,H},{read}]=await Promise.all(['join.mjs','body.mjs'].map(n=>import(new URL(n,location.href).href))),helper=new Worker(location.href)
  const stop=why=>{console.info('second',why);close=anew=null;helper.terminate()}
  // A helper that says nothing for so long, in ms, has been put away by the browser.
  const ask=(what,patience=60000)=>new Promise((ok,no)=>{const late=setTimeout(()=>no(Error('slow')),patience),end=(f,v)=>{clearTimeout(late);f(v)};helper.onmessage=({data})=>data.failed?end(no,Error(data.failed)):end(ok,data);helper.onerror=e=>{e.preventDefault();end(no,Error(e.message||'worker'))};helper.postMessage(what)})
  try{await ask({near:base})}catch(e){return stop(e.message)}
  const join=new Join(),little=new ImageData(W,H);let was=null,spent=0,stood=0,busy=null
  // A guest who moves late is worse than a bit of chair. Every answer counts, whether or not somebody waited for it.
  // A computer that stood still for a moment once is not a slow one. One that does it again and again is.
  const count=ms=>{spent+=(Math.min(350*(1+stood),ms)-spent)*.03;stood=stood*.98+(ms>350);if(spent>TOO_MUCH)stop('too much')}
  // Somebody else may sit there now. The first picture of a round never waits for the helper.
  anew=()=>{was=null;join.forget()}
  // picture: the numbers the pose network is about to see. Whoever stood further back a moment ago, or holds the phone upright, needs no help.
  close=picture=>{
    const began=performance.now(),wide=picture.width/picture.height
    const asked=need(was)&&wide>1.2&&!busy?busy=ask({little:less(picture,little),wide},1500).then(a=>{count(performance.now()-began);return a},e=>stop(e.message)).finally(()=>busy=null):null
    return async(body,mask)=>{
      const b=was=mask&&read(body,wide,was)
      // It was asked before anybody knew who is there. Its answer is not waited for where the guest has stood up or gone, nor after the round is over.
      if(!asked||!need(b)||over===turn)return mask
      const got=await Promise.race([asked,new Promise(ok=>go=ok)])
      return got?{data:join.join(little.data,small(mask.data,mask.width,mask.height),got.seg,b,wide),width:W,height:H}:mask
    }
  }
}
// The helper's side of it.
let outline
async function near(base){
  const [learned,{FilesetResolver,ImageSegmenter}]=await Promise.all([fetch(new URL('body-outline.tflite',base).href).then(r=>{if(!r.ok)throw Error('person '+r.status);return r.arrayBuffer()}),import(new URL('vision.mjs',base).href)])
  const net=await ImageSegmenter.createFromOptions(await FilesetResolver.forVisionTasks(new URL('wasm',base).href),{baseOptions:{modelAssetBuffer:new Uint8Array(learned),delegate:'CPU'},canvas:relay(),runningMode:'VIDEO',outputCategoryMask:false,outputConfidenceMasks:true})
  // It knows pictures of 16 by 9. One that is narrower is set in the middle of such a picture.
  const set=new ImageData(256,144)
  outline=(little,wide=16/9)=>{const part=Math.min(1,wide*9/16),side=128*(1-part);let seg;if(part<.99)slide(little.data,set.data,1/part,-side/part);net.segmentForVideo(part<.99?set:little,stamp=Math.max(stamp+1,performance.now()),r=>{const f=r.confidenceMasks[0].getAsFloat32Array();seg=new Uint8Array(f.length);for(let i=0;i<f.length;i++)seg[i]=f[i]*255+.5});return part<.99?slide(seg,new Uint8Array(seg.length),part,side):seg}
  outline(new ImageData(256,144))
}
// Rows of 256 points drawn wider or narrower: point x comes from x * by + from, and where nothing comes from it is dark.
function slide(data,to,by,from){
  const n=data.length/(256*144)
  for(let x=0;x<256;x++){
    const u=(x+.5)*by+from-.5,a=Math.max(0,Math.floor(u)),b=Math.min(255,a+1),t=Math.max(0,u-a),out=u<-.5||u>255.5
    for(let y=0;y<144;y++)for(let k=0;k<n;k++)to[(y*256+x)*n+k]=out?0:data[(y*256+a)*n+k]*(1-t)+data[(y*256+b)*n+k]*t
  }
  return to
}
// Each point of the small picture is the mean of those it covers.
function less({data,width,height},small){
  const {data:to,width:w,height:h}=small
  for(let y=0,o=0;y<h;y++){
    const top=Math.floor(y*height/h),low=Math.max(top+1,Math.floor((y+1)*height/h))
    for(let x=0;x<w;x++,o+=4){
      const left=Math.floor(x*width/w),right=Math.max(left+1,Math.floor((x+1)*width/w)),n=(low-top)*(right-left);let r=0,g=0,b=0
      for(let v=top;v<low;v++)for(let i=4*(v*width+left),end=i+4*(right-left);i<end;i+=4){r+=data[i];g+=data[i+1];b+=data[i+2]}
      to[o]=r/n;to[o+1]=g/n;to[o+2]=b/n;to[o+3]=255
    }
  }
  return small
}
// A camera picture half as large, as numbers. The camera gives light for every point and colour for every
// other one, so four lights and one colour make a point here. To draw the picture and read it back
// would be simpler, and would wait for the chip again. The library breaks off over rows that are no
// multiple of four points long.
async function half(picture){
  const {format}=picture,{width,height}=picture.visibleRect||picture,w=width>>3<<2,h=height>>1
  if(!/^(I420|NV12)/.test(format)){if(pen?.canvas.width!==w||pen.canvas.height!==h)pen=new OffscreenCanvas(w,h).getContext('2d',{alpha:false,willReadFrequently:true});pen.drawImage(picture,0,0,w,h);return lit(pen.getImageData(0,0,w,h))}
  if(small?.width!==w||small.height!==h)small=new ImageData(w,h)
  const size=picture.allocationSize();if(!(raw?.length>=size))raw=new Uint8Array(size)
  const [Y,U,V]=await picture.copyTo(raw),step=V?1:2,other=V||{offset:U.offset+1,stride:U.stride},to=small.data
  for(let row=0,o=0;row<h;row++){
    let a=Y.offset+2*row*Y.stride,b=a+Y.stride,u=U.offset+row*U.stride,v=other.offset+row*other.stride
    for(const end=o+4*w;o<end;o+=4,a+=2,b+=2,u+=step,v+=step){const l=(raw[a]+raw[a+1]+raw[b]+raw[b+1])*.291-18.6,p=raw[u]-128,q=raw[v]-128;to[o]=l+1.596*q;to[o+1]=l-.392*p-.813*q;to[o+2]=l+2.017*p;to[o+3]=255}
  }
  return lit(small)
}
// With the lights out the networks lose arms, and see people in the shadows. They are shown the room as light as any other.
// What the guest sees of it is not touched. When the lights go on again it stops at once: a picture all in white shows nobody.
function lit(picture){
  const {data}=picture;let light=0,n=0;for(let i=1;i<data.length;i+=404,n++)light+=data[i];light/=n
  if(light>3){const want=Math.max(1,Math.min(4,88/light));lift=lift&&want>lift?lift+(want-lift)*.3:want}
  if(lift>1.02)for(let i=0;i<data.length;i++)data[i]*=lift
  return picture
}
// The outline comes back half as large as the picture: plain numbers from the processor, a picture from the chip.
async function read(picture){
  let body=null,mask=null;const from=by==='CPU'?await half(picture):picture,help=close?.(from)
  task.detectForVideo(from,stamp=Math.max(stamp+1,performance.now()),r=>{
    const m=r.segmentationMasks?.[0];if(!m||!r.landmarks[0])return
    body=r.landmarks[0].map(({x,y,z,visibility})=>({x,y,z,visibility}))
    if(by==='CPU'){const f=m.getAsFloat32Array(),data=new Uint8Array(f.length);for(let i=0;i<f.length;i++)data[i]=f[i]*255+.5;mask={data,width:m.width,height:m.height}}
    else{gpu.resize((picture.displayWidth||picture.width)>>1,(picture.displayHeight||picture.height)>>1);gpu.draw(shrink??=gpu.program(HALF),null,{mask:{raw:m.getAsWebGLTexture()}});mask=gpu.canvas.transferToImageBitmap()}
  })
  if(help)mask=await help(body,mask)
  return {body,mask}
}
async function look(picture,round){if(round!==turn){turn=round;lift=0;anew?.()}try{if(by==='GPU'&&gpu.gl.isContextLost())throw Error('lost');return await read(picture)}finally{picture.close?.()}}
onmessage=async({data})=>{
  if(data.over){over=turn;return go?.()}
  try{
    if(data.base){await wake(data.base,data.sample);postMessage({ready:true,by})}
    else if(data.near){await near(data.near);postMessage({ready:true})}
    else if(data.little){const seg=outline(data.little,data.wide);postMessage({seg},[seg.buffer])}
    else{const {body,mask}=await look(data.picture,data.turn);postMessage({body,mask},mask?[mask.data?.buffer||mask]:[])}
  }catch(e){postMessage({failed:String(e?.message||e)})}
}
