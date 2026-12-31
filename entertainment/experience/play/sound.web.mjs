const files=['song','tide','slosh','bell','skim','spring','break']
const extra={stage:['crowd','clap']}
const music={stage:'beat',climb:'silk',harbor:'rush',river:'dusk'}
export class Sound {
  enabled=false
  buffers=new Map()
  loads=new Map()
  nodes=new Set()
  paused=false
  bed=null
  musicNode=null
  id=''
  load(file){
    if(!this.ctx||!file||this.loads.has(file))return
    const pending=fetch(new URL('./assets/'+file+'.mp3',import.meta.url))
      .then(res=>res.ok?res.arrayBuffer():Promise.reject())
      .then(b=>this.ctx.decodeAudioData(b))
      .then(buffer=>{if(this.loads.get(file)===pending)this.buffers.set(file,buffer)})
      // Whatever did not arrive is asked for again the next time it is needed.
      .catch(()=>{if(this.loads.get(file)===pending)this.loads.delete(file)})
    this.loads.set(file,pending)
  }
  unlock(){
    if(!window.AudioContext)return false
    if(!this.ctx){
      this.ctx=new AudioContext()
      this.master=this.ctx.createGain()
      this.master.gain.value=.9;this.master.connect(this.ctx.destination)
    }
    for(const file of files)this.load(file)
    this.load(music[this.id]);extra[this.id]?.forEach(f=>this.load(f))
    this.ctx.resume().catch(()=>{})
    return true
  }
  toggle(on){
    this.enabled=!!on&&this.unlock()
    if(!this.enabled)this.silence()
    return this.enabled
  }
  // While a friend speaks, the score steps back.
  hush(seconds){this.quiet=(this.ctx?.currentTime||0)+seconds}
  effect(id,volume=.45,rate=1,pan=0,loop=false,offset=0,length=0){
    if(!this.enabled||!this.buffers.has(id)||this.paused)return
    const ctx=this.ctx,node=ctx.createBufferSource(),gain=ctx.createGain()
    node.buffer=this.buffers.get(id);node.loop=loop;node.playbackRate.value=rate
    if(loop&&id==='beat'){node.loopStart=0;node.loopEnd=Math.min(24,node.buffer.duration)}
    gain.gain.value=volume;node.connect(gain)
    if(ctx.createStereoPanner){
      const out=ctx.createStereoPanner()
      out.pan.value=Math.max(-1,Math.min(1,pan));gain.connect(out);out.connect(this.master)
    }else gain.connect(this.master)
    node.onended=()=>{this.nodes.delete(node);node.disconnect();gain.disconnect()}
    this.nodes.add(node)
    const from=offset%node.buffer.duration
    // A film is mixed ahead of time, every sound at its own moment.
    const when=this.when||0
    if(length)node.start(when,from,length)
    else node.start(when,from)
    // A voice cut short leaves in a breath, not with a click.
    const stop=()=>{gain.gain.setTargetAtTime(0,ctx.currentTime,.02);node.stop(ctx.currentTime+.1)}
    return {node:length?{stop}:node,gain,started:ctx.currentTime,offset}
  }
  heartbeat(strength){
    if(!this.enabled||this.paused||!this.ctx)return
    const ctx=this.ctx
    // Two softened impacts. A quiet upper partial keeps the pulse audible on phones.
    for(const [offset,hz,gain] of [[0,76,.149],[.274,68,.105]]){
      const hit=ctx.createOscillator(),amp=ctx.createGain()
      const t=ctx.currentTime+offset
      hit.frequency.setValueAtTime(hz*1.92,t)
      hit.frequency.exponentialRampToValueAtTime(hz*.82,t+.225)
      amp.gain.setValueAtTime(.0001,t)
      amp.gain.exponentialRampToValueAtTime(Math.max(.002,gain*strength),t+.038)
      amp.gain.exponentialRampToValueAtTime(.0001,t+.42)
      hit.connect(amp);amp.connect(this.master)
      this.nodes.add(hit)
      hit.onended=()=>{this.nodes.delete(hit);amp.disconnect();hit.disconnect()}
      hit.start(t);hit.stop(t+.43)
    }
  }
  silence(){
    this.nodes.forEach(n=>n.stop());this.nodes.clear();this.bed=null;this.musicNode=null;this.crowd=null
  }
  setScene(id){
    this.silence();this.id=id;this.paused=false
    // Keep the short effects available, but only one decoded score in memory.
    for(const f of Object.values(music)){
      if(f===music[id])this.load(f)
      else{this.loads.delete(f);this.buffers.delete(f)}
    }
    extra[id]?.forEach(f=>this.load(f))
  }
  pause(value){
    this.paused=value
    if(value)this.silence()
  }
  update(g,replay){
    if(!this.enabled||this.paused||!this.id)return
    const id=this.id,beat=id==='stage',tide=['ocean','river','harbor'].includes(id)
    const back=this.quiet>this.ctx.currentTime?.6:1
    if(!beat&&music[id]){
      const track=music[id]
      const cursor=replay?0:id==='harbor'?(g.stage==='boat'?19:0)+g.age:g.t
      if(!this.musicNode)this.musicNode=this.effect(track,.36,1,0,true,cursor)
      const mix=id==='climb'?(g.endangered?.11:g.stage==='celebrate'?.27:.46):
        id==='harbor'?(g.sank?.09:g.stage==='boat'?.38:.51):g.stage==='flight'?.56:.36
      this.musicNode?.gain.gain.setTargetAtTime(mix*back,this.ctx.currentTime,.12)
    }
    if(!beat&&!tide)return
    // The hall is full of people only while the ten perform.
    if(beat&&g.stage==='show'){
      if(!this.crowd&&(this.crowd=this.effect('crowd',0,1,0,true))){this.crowd.node.loopStart=.1;this.crowd.node.loopEnd=8.1}
      this.crowd?.gain.gain.setTargetAtTime((g.choosing?.10:.20)*Math.min(1,Math.max(0,g.age-.35)*2)*back,this.ctx.currentTime,.25)
    }else if(this.crowd){this.crowd.gain.gain.setTargetAtTime(0,this.ctx.currentTime,.06);this.crowd.node.stop(this.ctx.currentTime+.4);this.crowd=null}
    if(!this.bed)this.bed=this.effect(beat?'beat':'tide',beat?.62:.38,beat?1:id==='ocean'?.84:1.18,0,true,g.t)
    if(!this.bed)return
    if(beat){
      const drift=g.t-(this.ctx.currentTime-this.bed.started+this.bed.offset)
      if(Math.abs(drift)>.085){this.bed.node.stop();this.bed=null}
      else this.bed.gain.gain.setTargetAtTime(.62*back,this.ctx.currentTime,.1)
    }else{
      const target=id==='ocean'?.22+g.open*.26+g.wake*.16+(g.swell||0)*.25:id==='river'?.4+g.boost*.069:.28
      this.bed.gain.gain.setTargetAtTime(target,this.ctx.currentTime,.23)
    }
  }
  cue(type,v){
    switch(type){
      case 'song':return this.effect('song',.66,.88)
      case 'surface':return this.effect('slosh',.58,.77)
      case 'skip':
        this.effect('skim',.96,.88+v*.22)
        return this.effect('slosh',.23+v*.08,1.95+v*.21)
      case 'strike':case 'break':case 'crash':
        return this.effect('break',type==='break'?.31:.57,type==='crash'?1.52:1,v?.x/10||0)
      case 'reveal':return this.effect('break',.66,.53)
      case 'summit':this.effect('spring',.7,.58);return this.effect('bell',.74,1.23)
      case 'pop':return this.effect('spring',.8,.55)
      case 'bow':return this.effect('bell',.41,1.68)
      case 'save':this.effect('spring',.74,.85);return this.effect('bell',.66,1.69)
      case 'launch':this.effect('spring',.74,.68);return this.effect('bell',.48,1.01+.104*Math.min(v||1,4))
      case 'burst':
        this.effect('spring',.79,.71);return this.effect('bell',.46,1.36)
      case 'land':case 'jump':case 'dodge':return this.effect('spring',.47,type==='land'?.73:1.3)
      case 'stage':
        if(v==='win'||v==='sky')return this.effect('bell',.68,.84)
        // Lights out, one low thud, lights on, and everybody sees them.
        if(v==='show'){this.effect('break',.34,.42);return this.effect('crowd',.62,1,0,false,8.8,5)}
        break
      case 'finale':return this.effect('crowd',.7,1.04,0,false,8.8,5)
      case 'reform':this.effect('spring',.30,1.5);return this.effect('crowd',.26,1.12,0,false,8.8,2.2)
      case 'take':return this.effect('bell',.36,.94+v*.055)
      case 'clap':return this.effect('clap',v?.30+Math.min(v,10)*.022:.42,1,0,false,v<2?0:v<6?.7:1.4,.6)
      case 'fall':return this.effect('slosh',.72,1.17)
      case 'crew':this.effect('spring',.7,.58);return this.effect('bell',.74,1.23)
      case 'rescue':this.effect('spring',.5,1.24)
      case 'key':case 'gate':case 'star':return this.effect('bell',.46,type==='key'?1.36:1.11)
    }
  }
}
