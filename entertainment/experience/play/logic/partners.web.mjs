import {Motion,neutral} from './motion.web.mjs'

// Keep two independent standing references. A detector may change the order of
// its results as soon as the second player takes one step towards the camera.
function subject(p,aspect){
  const visible=i=>p?.[i]?.visibility>.42&&p[i].x>0&&p[i].x<1&&p[i].y>0&&p[i].y<1
  if(![11,12,23,24].every(visible))return null
  const top=(p[11].y+p[12].y)/2,hip=(p[23].y+p[24].y)/2
  const size=hip-top
  if(size<.035)return null
  const x=(p[11].x+p[12].x+p[23].x+p[24].x)*aspect/4
  const y=(top+hip)/2
  const up=i=>{
    const elbow=i+2,wrist=i+4
    if(!visible(elbow))return false
    const lift=(p[i].y-p[elbow].y)/size
    return lift>.16||lift>-.52&&visible(wrist)&&p[wrist].y<p[i].y-.04*size
  }
  const down=i=>visible(i+2)&&visible(i+4)&&Math.min(p[i+2].y,p[i+4].y)>p[i].y
  const arms=test=>(test(11)?1:0)|(test(12)?2:0)
  return {x,y,size,p,up:arms(up),down:arms(down)}
}
function distance(a,b){
  // Coordinates are in image heights. Increasing the apparent size of a
  // bystander must not let them take the place of the selected person.
  return (Math.hypot(a.x-b.x,a.y-b.y)+.4*Math.abs(a.size-b.size))/Math.max(.09,a.size,b.size)
}

// Below one matching radius, two moving bodies can trade places
// while both new positions still fit the previous two tracks.
const matchRange=.82,overlapRange=.4

export class Partners {
  constructor(){this.reset()}
  reset(){
    this.tracks=[];this.owner=null;this.together=false;this.overlap=false
    this.pair=true;this.empty=null;this.reselect=false;this.partial=false;this.approach=0;this.gaps=[]
  }
  release(){
    this.owner=null;this.reselect=true;this.approach=0;this.gaps.length=0
    for(const a of this.tracks){a.since=null;a.lowered=0;a.raised=0}
  }
  crossing(tracks,seen,t){
    const prior=distance(tracks[0],tracks[1])
    // Estimate approach over several samples, not from a pixel of
    // jitter in the last one. Retain only scalar gaps and timestamps.
    const h=this.gaps
    if(seen.length===2){
      const gap=distance(seen[0],seen[1]),change=prior-gap
      while(h.length>1&&h[1].t<=t-160)h.shift()
      this.approach=h.length?Math.max(0,(h[0].gap-gap)/Math.max(1,t-h[0].t)):0
      h.push({gap,t})
      // A slow phone may skip the instant when the bodies overlap.
      return gap<matchRange&&change>.15&&gap-change<overlapRange&&
        tracks.every(a=>seen.every(b=>distance(a,b)>.08))
    }
    // One person may stay visible while the other keeps approaching
    // behind them. Extrapolate from the last time BOTH were visible.
    const elapsed=Math.max(1,t-Math.min(tracks[0].time,tracks[1].time))
    const projected=prior-this.approach*elapsed
    if(projected>=1.6)return false
    const steady=this.approach<.0007&&(h[h.length-1]?.gap??prior)>.91&&prior>=.72
    if(steady){
      if(!seen.length&&elapsed<=320)return false
      // Allow a crouch, ordinary sway, or a step away from the friend.
      if(seen.length&&tracks.some((a,i)=>{
        const b=seen[0],side=Math.sign(tracks[1-i].x-a.x)
        return distance(a,b)<matchRange&&side*(b.x-a.x)<=.08*a.size
      }))return false
    }
    return !seen.length||prior<1.08||projected<.72||tracks.every(a=>distance(a,seen[0])>.12)
  }
  read(poses,t,aspect=1){
    if(poses?.length)this.empty=null
    else{
      this.empty??=t
      if(t-this.empty>=1200)this.reset()
    }
    const seen=[]
    for(const p of poses??[]){
      const body=subject(p,aspect)
      if(body)seen.push(body)
      if(seen.length===2)break
    }
    // Overlap can make even two detections refer to the same body.
    const gap=seen.length===2?distance(seen[0],seen[1]):Infinity
    const overlap=gap<overlapRange
    // Near-identical duplicates alone are not proof of a second player.
    this.overlap=overlap&&(this.together||gap>.08)
    if(overlap)seen.length=0
    const second=!overlap&&poses?.length>1
    // A cropped torso can occupy the screen long after the player
    // walked away. Expire the role before matching another body to it.
    if(this.owner&&this.together&&t-this.owner.lastVisible>950)this.release()
    const tracks=this.tracks.filter(a=>a===this.owner||t-a.time<850)
    // If a tie outlives our ability to match both players, ask the
    // remaining one to lower and lift again, just as after a crossing.
    if(!this.owner&&this.tracks.length===2&&tracks.length<2&&this.tracks.every(a=>a.raised))this.release()
    this.tracks=tracks
    // When two previously distinct torsos meet, their left/right order
    // is no longer an identity. Require another deliberate selection
    // instead of silently attaching the role to the nearest shoulder.
    if(this.owner&&this.together&&tracks.length===2&&this.crossing(tracks,seen,t)){
      this.reset();this.together=this.reselect=true
      return neutral(seen.length?'choose':'lost')
    }
    const matches=[]
    for(const a of tracks){
      a.current=null
      for(const b of seen){
        const d=distance(a,b)
        if(d<matchRange&&Math.min(a.size,b.size)>.55*Math.max(a.size,b.size))matches.push({a,b,d})
      }
    }
    matches.sort((a,b)=>a.d-b.d)
    for(const {a,b} of matches){
      if(a.current||b.used)continue
      a.current=b;b.used=true
    }
    // On a low frame rate the friend may move past the matching radius
    // in one frame. Keep the second position current while the chosen
    // player is unambiguous, so the next frame cannot hide a crossing.
    if(this.owner?.current&&seen.length===2&&tracks.length===2){
      const other=tracks[0]===this.owner?1:0
      if(!tracks[other].current)tracks.splice(other,1)
    }
    for(const b of seen){
      if(!b.used&&tracks.length<2)tracks.push({current:b,motion:new Motion(),since:null,lowered:0,raised:0})
    }
    let visible=0,candidate
    for(const a of tracks){
      const b=a.current
      if(!b){
        a.since=null
        a.frame=a.motion.read(null,t,aspect)
        continue
      }
      // Accept two successive clear views on a slow phone. A missed
      // pose above or a stale feed still cancels the request.
      if(t-a.time>600)a.since=null
      // An occlusion between sparse frames can last longer than a
      // single-player recalibration. Keep only the standing reference
      // when both players are back and this one returns with arms down.
      const resuming=a===this.owner&&this.together&&seen.length===2&&!b.up&&
        a.motion.absent&&t-a.motion.good<=950&&distance(a,b)<.3&&b.down===3
      a.time=t;a.x=b.x;a.y=b.y;a.size=b.size
      // In profile the shoulder landmarks can briefly swap sides while
      // the same wrist keeps rising. Wait for a clear shoulder line.
      const axis=(b.p[11].x-b.p[12].x)*aspect
      if(a.front==null||Math.abs(axis)>.24*b.size)a.front=axis>0
      a.frame=a.motion.read(b.p,t,aspect,a.front,b.p.crop,resuming)
      // Never carry landmarks across frames. Only the local torso position,
      // the calibration and the normalized controls are needed next time.
      a.current=null
      // Keep a competing hand up until that same arm is seen down.
      // A missing person or a hidden wrist cannot decide a tie.
      a.raised=(a.raised&~b.down)|b.up
      if(a.frame.state==='lost'){a.since=null;continue}
      a.lastVisible=t
      // Only the same arm going down and back up can volunteer again.
      // The other hand can remain hidden without blocking this one.
      a.lowered|=b.down
      visible++
      if(b.up&&(!this.reselect||(b.up&a.lowered)))candidate=a
      else a.since=null
    }
    // A player stepping back may have hips below the picture. Keep the
    // search open, but require two observations for an incomplete body so
    // one stray detection in the background cannot force a solo hand raise.
    if(second&&(visible===2||this.partial))this.together=true
    this.partial=second
    if(this.owner){
      if(!visible||t-this.owner.time<=850)return this.owner.frame
      // A solo player who stepped outside the picture may return on
      // the other side. Start over with a full two-person search.
      if(!this.together){
        this.reset()
        return neutral('center')
      }
      // The other person remained on screen. A hand already up when
      // the owner vanished is not a new request to take their place.
      this.release()
    }
    if(!visible)return neutral('lost')
    if(!this.together){
      if(second)return neutral('center')
      const first=tracks.find(a=>a.frame.state!=='lost')
      // Stop the extra search only after a full standing calibration.
      if(first.frame.state==='ready'){this.owner=first;this.pair=false}
      return first.frame
    }
    this.pair=true
    const raised=Number(!!seen[0]?.up)+Number(!!seen[1]?.up)
    if(!candidate||raised!==1||tracks.some(a=>a!==candidate&&a.raised)){
      for(const a of tracks)a.since=null
    }else{
      candidate.since??=t
      if(t-candidate.since>=120){
        this.owner=candidate
        return candidate.frame
      }
    }
    return neutral('choose')
  }
}
