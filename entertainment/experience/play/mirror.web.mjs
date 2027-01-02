// The mirror a player stands in front of. The picture stays dark and quiet and
// the real joints are drawn over it, so one glance from three steps away tells
// whether the whole body is being read.
import {clamp,ease} from './logic/base.web.mjs'
import {pose} from './logic/ensemble.web.mjs'

const limbs=[[11,12,24,23,11],[23,25,27],[24,26,28],[11,13,15],[12,14,16]]
const joints=[11,12,23,24,25,26,27,28],trunk=[11,12,23,24]
const inside=p=>p?.visibility>=.42&&p.x>.006&&p.x<.994&&p.y>.005&&p.y<.995

/** Which way to step so that the whole body fits. One thing at a time.
 * The whale only needs the shoulders, hips and arms. */
export const reasons=['none','near','far','side','apart']
export function fit(a,ocean=false){
  const need=ocean?trunk:joints
  if(!need.some(i=>inside(a?.[i])))return 'none'
  const out=need.map(i=>a[i]).filter(p=>p&&!inside(p))
  if(ocean&&!out.length){
    const loss=[13,14].filter(i=>!inside(a[i])&&!inside(a[i+2]))
    if(loss.length===1&&loss.some(i=>[a[i],a[i+2]].some(j=>j&&(j.x<=.01||j.x>=.99))))return 'side'
    if(loss.length)return 'near'
  }
  if(!out.length)return 'far'
  return !out.some(p=>p.y<=.01||p.y>=.995)&&out.some(p=>p.x<=.01||p.x>=.99)?'side':'near'
}

// A crop is a cue to step back or sideways, never a reason to grant a role.
// Only a live frame is consulted. Prefer a clipped outline over another
// player's complete outline, which by itself would prompt a step forward.
export function guidePair(poses,owner,aspect=1,shared=true){
  // A solo player's shoulders can move well past the old center when approaching
  // a low camera. Only a shared frame needs to rule out the other person's body.
  let best,rank=Infinity
  for(const p of poses??[]){
    const why=fit(p)
    if(why==='none')continue
    // Finish fitting the full height before centering. The detector may
    // report the same two players in the opposite order on the next frame.
    let score=why==='near'?0:why==='side'?1:2
    if(owner&&shared){
      const torso=[11,12,23,24].map(i=>p[i]).filter(q=>Number.isFinite(q?.x)&&Number.isFinite(q?.y))
      if(!torso.length)continue
      const x=torso.reduce((n,q)=>n+q.x,0)*aspect/torso.length,y=torso.reduce((n,q)=>n+q.y,0)/torso.length
      const distance=Math.hypot(x-owner.x,y-owner.y)
      if(distance>Math.max(.15,owner.size*.85))continue
      score=distance
    }
    if(score<rank){rank=score;best=p}
  }
  return best
}

const line=(ctx,width,tone)=>{
  ctx.lineCap=ctx.lineJoin='round';ctx.lineWidth=width
  ctx.strokeStyle=ctx.fillStyle='#fff';ctx.globalAlpha=tone
}
// How long the player has stood still. It grows from the middle, so it reads
// the same in a mirrored picture.
function held(ctx,W,H,hold){
  if(!hold)return
  const h=Math.max(4,H*.014)
  ctx.globalAlpha=1;ctx.fillStyle='#fff';ctx.fillRect(W*(1-hold)/2,H-h,W*hold,h)
}
/** The camera picture with the joints that are really being read. */
export function reflect(canvas,video,points,{state,hold=0}){
  const vw=video.videoWidth,vh=video.videoHeight,ctx=canvas.getContext('2d',{alpha:false})
  const k=clamp((canvas.clientHeight||vh)*Math.min(2,devicePixelRatio)/vh,1,1280/Math.max(vw,vh))
  const W=Math.round(vw*k),H=Math.round(vh*k)
  if(canvas.width!==W||canvas.height!==H){
    canvas.width=W;canvas.height=H
    canvas.closest('.glass')?.style.setProperty('--shape',(vw/vh).toFixed(3))
  }
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.drawImage(video,0,0,W,H)
  ctx.globalCompositeOperation='saturation';ctx.globalAlpha=.8;ctx.fillStyle='#808080';ctx.fillRect(0,0,W,H)
  ctx.globalCompositeOperation='source-over';ctx.globalAlpha=.4;ctx.fillStyle='#05080d';ctx.fillRect(0,0,W,H)
  if(points){
    line(ctx,Math.min(W,H)*(state==='ready'?.018:.013),state==='lost'?.5:1)
    for(const ids of limbs){
      let pen=false
      ctx.beginPath()
      for(const i of ids){
        const p=points[i]
        if(!(p?.visibility>.42)){pen=false;continue}
        ctx[pen?'lineTo':'moveTo'](p.x*W,p.y*H);pen=true
      }
      ctx.stroke()
    }
  }
  held(ctx,W,H,hold)
}

/** The same twelve angles the game reads, drawn as a person seen in a mirror. */
export function sketch(canvas,f,{tone=1,hold=0}={}){
  const scale=Math.min(2,devicePixelRatio),W=Math.round(canvas.clientWidth*scale),H=Math.round(canvas.clientHeight*scale)
  if(!W||!H)return
  if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
  const ctx=canvas.getContext('2d'),s=Math.min(H*.84,W*1.06),fold=1-.36*clamp(f[1])
  const go=([x,y],angle,len,side)=>[x+side*Math.sin(angle*Math.PI)*len,y+Math.cos(angle*Math.PI)*len]
  const legs=[-1,1].map((side,i)=>{
    const hip=[side*.062,0],knee=go(hip,f[6+i]+.06*f[1],.235*fold,side),foot=go(knee,f[8+i]-.03*f[1],.235*fold,side)
    return [hip,knee,foot]
  })
  const bend=f[0]*.39,neck=[Math.sin(bend)*.29,-Math.cos(bend)*.29]
  const arms=[-1,1].map((side,i)=>{
    const top=[neck[0]+side*.105*Math.cos(bend),neck[1]+side*.105*Math.sin(bend)]
    const elbow=go(top,f[2+i],.165,side)
    return [top,elbow,go(elbow,f[4+i],.16,side)]
  })
  const floor=Math.max(legs[0][2][1],legs[1][2][1])
  const at=([x,y])=>[W/2+x*s,H*.95+(y-floor-f[11]*.36)*s]
  const draw=list=>{ctx.beginPath();list.map(at).forEach(([x,y],i)=>ctx[i?'lineTo':'moveTo'](x,y));ctx.stroke()}
  ctx.clearRect(0,0,W,H)
  line(ctx,s*.021,tone)
  legs.forEach(draw);arms.forEach(draw)
  draw([arms[0][0],arms[1][0],legs[1][0],legs[0][0],arms[0][0]])
  const [x,y]=at([neck[0]*1.36+f[10]*.08,neck[1]*1.36-.012])
  ctx.beginPath();ctx.ellipse(x,y,s*.05,s*.062,bend,0,7);ctx.fill()
  held(ctx,W,H,hold)
}

// What the body does in each of the five, shown while the camera wakes up.
const wave=(t,long,from=0,to=1)=>{const p=(t%long)/long;return p<from||p>to?0:ease(1-Math.abs((p-from)/(to-from)*2-1))}
const both=(l,a,b,q=0,up=0)=>{const f=pose(l,a,b,q);f[4]=Math.min(1.1,a+.1);f[5]=Math.min(1.1,b+.1);f[11]=up;return f}
export const standing=both(0,.1,.1)
export const moves={
  stage:t=>both(Math.sin(t*2.4)*.55,.5-.42*Math.sin(t*2.4),.5+.42*Math.sin(t*2.4)),
  climb:t=>both(0,.12+.76*wave(t,4.4,0,.46),.12+.76*wave(t,4.4,.46,.92)),
  harbor:t=>both(.9*(wave(t,5.2,0,.34)-wave(t,5.2,.32,.66)),.16,.16,.9*wave(t,5.2,.66,.98)),
  river:t=>both(.9*(wave(t,4.6,0,.32)-wave(t,4.6,.3,.62)),.3,.3,.9*wave(t,4.6,.62,.9),.3*wave(t,4.6,.88,1)),
  ocean:t=>both(0,.12+.4*wave(t,5),.12+.4*wave(t,5))
}
