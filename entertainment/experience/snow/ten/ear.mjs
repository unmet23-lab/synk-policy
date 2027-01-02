// The part of every sound here that has to do with phones and browsers: waking up on the
// first touch, fetching and opening files, and knowing what the ear hears right now.
export class Ear {
  constructor(sounds){this.sounds=sounds;this.buffers=new Map();this.jobs=new Map();this.origin=null}
  // Opening a loudspeaker takes a moment. It is done while the guest still reads the title,
  // so that the first touch is answered at once.
  make(){
    if(this.ctx)return this.ctx
    const c=this.ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'})
    this.out=c.createGain();this.out.gain.value=.9
    const guard=this.guard=c.createDynamicsCompressor();guard.threshold.value=-5;guard.ratio.value=12;guard.attack.value=.002;guard.release.value=.12;guard.knee.value=4
    // An earphone that is pulled out, a call that is over: a phone leaves the loudspeaker asleep after that,
    // and every picture with it. The song goes on from where it was.
    c.onstatechange=()=>{if(c===this.ctx&&this.woken&&!document.hidden&&c.state==='suspended')c.resume().catch(()=>{})}
    this.out.connect(guard);guard.connect(c.destination);return c
  }
  // Called from the first touch, so that the phone lets us be heard.
  wake(){
    this.since=this.make().currentTime;this.woken=true
    // An iPhone with its ring switch off would keep the song to itself.
    try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
    if(this.ctx.state!=='running')this.ctx.resume?.().catch(()=>{})
    return this.ctx
  }
  // All that moves here goes by the clock of the loudspeaker. Now and then an iPhone says that it plays while that
  // clock stands still, and nothing wakes it any more. Then a new one is opened: no touch is needed while the camera films.
  async running(over=()=>false){
    for(let n=1;!over();n++){
      if(this.ctx.currentTime>this.since)return
      if(n%60===0){if(n===180)throw Error('sound');const c=this.ctx;this.ctx=null;c.close().catch(()=>{});this.wake()}
      await new Promise(r=>setTimeout(r,25))
    }
  }
  // A phone would go on showing us on its lock screen, as something that plays. The next touch opens a new one.
  shut(){const c=this.ctx;if(!this.woken||this.buffers.size<this.sounds.length)return;this.ctx=null;this.woken=false;c.close().catch(()=>{})}
  // Something is done once for everybody who needs it. When it goes wrong it is forgotten,
  // and whoever needs it next has it done again.
  once(key,job){
    let p=this.jobs.get(key);if(p)return p
    p=job();this.jobs.set(key,p);p.catch(()=>{if(this.jobs.get(key)===p)this.jobs.delete(key)});return p
  }
  // Files come down before the first touch.
  fetch(base){this.base=base;return Promise.all(this.sounds.map(name=>this.file(name)))}
  file(name){const {base}=this;return this.once('file '+name,async()=>{const r=await fetch(base+name+'.mp3');if(!r.ok)throw Error('load '+name);return r.arrayBuffer()})}
  // One sound, ready to be played.
  sound(name){return this.once('sound '+name,async()=>{
    const data=await this.file(name)
    try{this.buffers.set(name,await new Promise((yes,no)=>{const p=this.ctx.decodeAudioData(data,yes,no);p?.catch?.(no)}))}
    // Half a file is no file. The next one asks for a whole one.
    catch{this.jobs.delete('file '+name);throw Error('load '+name)}
  })}
  opened(){return Promise.all(this.sounds.map(name=>this.sound(name)))}
  // How long a sound takes from here to the ear.
  get lag(){return Math.min(.35,(this.ctx?.outputLatency||0)+(this.ctx?.baseLatency||0))||.03}
  // Seconds since the first beat, as the ear has it.
  get heard(){return this.origin===null?-Infinity:this.ctx.currentTime-this.lag-this.origin}
}
