// Short, local-only replays. Keep at most four moments plus one second of
// lead-in. No camera, raw controller signals, or full-session recording.
const rate=30
export class Duet {
  head=[]
  clips=new Map()
  next=0
  frame=null
  record(g){
    const event=g.events.find(e=>['save','pop','launch'].includes(e.type))
    const finale=g.stage==='celebrate'&&!this.clips.has('finale')
    if(!event&&!finale&&g.t<this.next)return
    this.next=g.t+1/rate-.0001
    const frame=Object.assign(Object.create(Object.getPrototypeOf(g)),g,
      {events:[],lastLift:[...g.lastLift]})
    if(event||finale){
      let key=finale?'finale':event.type==='launch'?(g.round===2?'top':'pair'):'oops'
      if(key!=='oops'||!this.clips.has(key)||event.type==='save'){
        this.clips.set(key,{key,cue:finale?'summit':event.type,at:g.t,frames:finale?[]:[...this.head],time:finale?2.68:event.type==='pop'?1.18:1.91})
      }
    }
    for(const clip of this.clips.values()){
      if(g.t-clip.at<=clip.time)clip.frames.push(frame)
    }
    this.head.push(frame)
    if(this.head.length>18)this.head.shift()
  }
  // Rewind a separate cursor to render the same edit into a file. Filming
  // must not consume the live replay cursor or change the result.
  timeline(fps=30){
    const reel=new Duet(),frames=[],cues=[]
    reel.clips=new Map([...this.clips].map(([key,clip])=>[key,{...clip}]))
    if(!reel.play())return null
    const fired=new Set()
    while(reel.frame){
      const {clip,frame}=reel
      if(!fired.has(clip)&&reel.time>=clip.at){
        cues.push({at:frames.length/fps,type:clip.cue})
        fired.add(clip)
      }
      frames.push({clip,frame})
      for(let i=0;i<4&&reel.frame;i++)reel.step(1/(fps*4))
    }
    return {frames,cues}
  }
  play(){
    this.queue=[...this.clips.values()].sort((a,b)=>a.at-b.at)
    this.position=0
    return this.start()
  }
  start(){
    this.clip=this.queue[this.position++]
    if(!this.clip){this.frame=null;return false}
    this.cursor=0
    this.frame=this.clip.frames[0]
    this.time=this.frame.t
    return true
  }
  step(dt){
    const {at,frames,key}=this.clip
    const since=this.time-at
    this.time+=dt*(key!=='finale'&&since>=-.03&&since<.91?.56:1.08)
    while(this.cursor+1<frames.length&&frames[this.cursor+1].t<=this.time)this.cursor++
    this.frame=frames[this.cursor]
    if(this.time>frames[frames.length-1].t+1/rate)return this.start()
    return true
  }
}
