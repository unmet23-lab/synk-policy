// Who speaks, and when. The words on screen and the voice follow the same line.
// One voice at a time: when the words change, the voice before them ends there
// and then, and a line that was just heard is not said again.
import {voices} from './voices.web.mjs'
import {RANGE,THANKS} from './logic/harbor.web.mjs'

export class Talk {
  constructor(sound){this.sound=sound;this.reset()}
  // Fetch the words while the lesson is being read, so the first one is on time.
  load(id){if(voices[id])this.sound.load('voice-'+id)}
  reset(){this.last='';this.heard=new Map();this.want=this.now=null;this.due=0}
  say(id,key,{pan=0,volume=1}={}){
    const cut=voices[id]?.[key]
    if(!cut)return 0
    const next=this.sound.effect('voice-'+id,volume,1,pan,false,cut[0],cut[1])
    if(!next)return 0
    this.stop();this.now=next;this.sound.hush(cut[1])
    return cut[1]
  }
  stop(){this.now?.node.stop();this.now=null}
  // A line may wait a moment for the first download. Then it is no longer news.
  ask(id,key,time,rest=0,more){
    if(time-(this.heard.get(key)??-99)<rest)return
    this.want={id,key,more,until:time+.9};this.flush(time)
  }
  flush(time){
    const w=this.want
    if(!w)return
    const said=this.say(w.id,w.key,w.more)
    if(said)this.heard.set(w.key,time)
    if(said||time>w.until)this.want=null
  }
  // True when somebody has something new to say. With nothing new the last voice may finish.
  news(line){
    if(line===this.last)return false
    this.last=line;this.want=null
    if(line)this.stop()
    return !!line
  }
  climb(g){
    if(this.news(g.line))this.ask('climb',g.line,g.t,g.line==='slip'||g.line==='bow'?4:1.6)
    this.flush(g.t)
  }
  // The next friend hails from a raft, and a guest who just came aboard answers.
  harbor(g){
    const {line}=g,call=line.startsWith('call')
    // Let the arm hit the water before anybody calls.
    if(this.news(line))this.due=g.t+(call?Math.max(0,.24-g.age+(g.impacts[g.impacts.length-1]?.time??0)):0)
    else if(!line)this.due=0
    if(this.due&&g.t>=this.due){
      this.due=0
      // The whole sentence if there is time for it, or else the friend's own sound.
      const left=call?g.countdown-.1:THANKS,own='@'+line.split('-')[1]
      const key=voices.harbor[line]?.[1]<=left?line:own
      if(left>.5)this.ask('harbor',key,g.t,0,{pan:call?g.buoy/RANGE*.8:g.x/RANGE*.5})
    }
    this.flush(g.t)
  }
  // Bito counts you in, then calls each move as he starts it. If he could not
  // make it, his cues still stand at the foot of the screen, but nobody bows out.
  stage(g,world){
    const line=g.stage==='show'&&world&&!world.teacher?'':g.line
    if(this.news(line))this.ask('stage',line,g.t)
    this.flush(g.t)
  }
}
