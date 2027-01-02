import {web} from './routes.web.mjs'
import {mirrorText as words} from './words.web.mjs'
import {el,sheet,touch,write} from './hud.web.mjs'
import {device} from './camera.web.mjs'
import {moves,sketch,standing} from './mirror.web.mjs'

// The body plays from three steps away, so nothing here waits for a button.
// The mirror opens, says which way to step and begins once the player stands.
const live=['ready','center','lost','choose']
const profile=work=>work==='climb'||work==='ocean'?work:''
export class Connection {
  source=''
  kind='local'
  state='idle'
  why=''
  pending=0
  socket=null
  last=0
  opened=false
  work='stage'
  get tracking(){return !!this.source&&live.includes(this.state)}
  constructor(input,changed){
    this.input=input;this.changed=changed
    this.local=device(data=>{if(this.source==='local')this.receive(data)})
    this.timeout=setInterval(()=>{
      const timeout=this.work==='ocean'?650:620
      if(this.source&&this.state==='ready'&&performance.now()-this.last>timeout)this.receive({state:'lost',why:'none'})
    },200)
    this.glass=document.createElement('div');this.glass.className='glass'
    this.person=document.createElement('canvas');this.feed=document.createElement('div')
    this.glass.append(this.person,this.feed)
  }
  receive(data){
    if(!this.source)return
    const now=performance.now()
    // The mirror can wait out a flicker. The whale must stop counting
    // the previous gesture immediately, including its second pose check.
    if(this.state==='ready'&&this.work==='ocean'&&['lost','center'].includes(data.state)){
      this.input.disconnect()
      // The first visible frame is waiting for confirmation, not lost.
      if(data.state==='center'&&!this.confirming){this.confirming=true;this.last=now}
      if(now-this.last<360)return
    }else if(data.state==='lost'&&this.state==='ready'&&now-this.last<340)return
    this.confirming=false
    this.last=now
    if(data.state==='ready')this.input.receive(data)
    if(data.state!=='ready')this.input.disconnect()
    const same=this.state===data.state
    if(same&&this.why===(data.why||''))return
    this.why=data.why||''
    if(!same){
      this.state=data.state;this.since=this.last
      this.awake(this.state==='ready'&&(this.opened||!el('panel').open))
    }
    el('camera').dataset.on=String(this.state==='ready')
    if(this.opened)this.update()
    if(!same)this.changed(this.state)
  }
  // Standing back from a phone means no touches to keep its screen awake.
  // A request can resolve after the camera was switched off. Release that
  // particular lock, even if a new round has already asked for its own.
  awake(wanted){
    if(!wanted){
      this.screenLock?.then(lock=>lock?.release()).catch(()=>{})
      this.screenLock=null
    }else if(!this.screenLock&&!document.hidden){
      try{this.screenLock=navigator.wakeLock?.request('screen').catch(()=>null)}catch{}
    }
  }
  stop(){
    this.awake(false)
    clearTimeout(this.go)
    const was=this.source
    this.source='';this.pending++;this.state='idle';this.why='';this.code=null
    this.local.stop();this.socket?.close();this.socket=null
    if(was==='remote')fetch('/unpair',{method:'POST',keepalive:true}).catch(()=>{})
    this.input.disconnect();el('camera').dataset.on='false'
  }
  async phone(){
    if(web)return
    this.stop();this.source=this.kind='remote'
    const seq=this.pending;this.state='waiting';this.update()
    try{
      const mode=profile(this.work)
      const r=await fetch(mode?'/pair?'+mode:'/pair',{method:'POST'})
      if(!r.ok)throw Error()
      const {qr}=await r.json()
      if(this.pending!==seq)return
      const link=new WebSocket(location.origin.replace(/^http/,'ws')+'/ws')
      this.socket=link
      link.onmessage=e=>{if(seq===this.pending)this.receive(JSON.parse(e.data))}
      link.onclose=()=>{if(seq===this.pending)this.receive({state:'disconnected'})}
      this.code=document.createElement('img')
      this.code.alt=words.qrAlt
      this.code.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qr)
      this.state='qr';this.update()
    }catch{if(seq===this.pending){this.state='unavailable';this.update()}}
  }
  pc(){
    this.stop();this.source=this.kind='local';this.state='starting';this.since=performance.now()
    this.update();this.local.start(this.feed,false,this.work==='climb',this.work==='ocean')
  }
  // `work` is what the figure in the mirror shows while the camera wakes up.
  open(work,back,manual,cancel){
    if(this.source&&profile(this.work)!==profile(work))this.stop()
    this.keepOnDismiss=this.tracking
    this.opened=true;this.work=work;this.back=back;this.manual=manual;this.cancel=cancel;this.mode=''
    // Opened while it already works: the player wants to change something.
    this.settled=this.state==='ready'
    if(this.source)this.update()
    else if(this.kind==='remote')this.phone()
    else this.pc()
    this.animate()
  }
  dismiss(){
    clearTimeout(this.go)
    this.opened=false
    // Closing a preview opened during a touch game must not arm it in the background.
    if(!this.keepOnDismiss||!this.tracking)this.stop()
    this.cancel()
  }
  finish(use){
    clearTimeout(this.go);this.opened=false
    if(!use){this.stop();this.manual()}
    else this.back()
  }
  // Until there is a picture, a drawn person shows how the body plays. With a
  // phone it is the player: only joint angles ever reach this screen.
  animate(){
    cancelAnimationFrame(this.frame)
    const draw=()=>{
      if(!this.opened)return
      this.frame=requestAnimationFrame(draw)
      if(this.glass.dataset.show!=='person'||!this.person.isConnected)return
      const t=performance.now(),read=this.source==='remote'&&live.includes(this.state)
      const body=read?this.state==='ready'&&this.input.camera?.figure||standing:moves[this.work](t/1000)
      sketch(this.person,body,{tone:read&&this.state==='lost'?.38:1,
        hold:!read?0:this.state==='ready'?1:this.state==='center'?Math.min(1,(t-this.since)/1120):0})
    }
    draw()
  }
  update(){
    if(!this.opened)return
    const {state,source}=this,local=source==='local',on=live.includes(state)
    const other=touch()?words.touch:words.keys
    const [title,info='']=state==='starting'?[words.moves[this.work],words.own]:
      state==='lost'?[words[this.why||'near'],this.work==='ocean'?words.arms:words.whole]:
      state==='idle'&&source==='remote'?words.phoneOff:
      state==='blocked'&&this.why==='interrupted'?[words.idle[0],local?words.idle[1]:words.phoneOff[1]]:
      state==='blocked'&&this.why==='missing'?web||!local?words.missingHere:words.missing:
      state==='blocked'?words.blocked:
      state==='ready'&&this.work==='climb'&&local?words.giant:
      state==='ready'?[this.settled?words.reading:words.ready]:
      words[state]
    // Only a new set of buttons rebuilds the sheet. Words change in place.
    const mode=[source,on||state==='starting'?'on':state,this.settled&&state==='ready'].join()
    this.glass.dataset.show=state==='qr'?'code':local&&on?'feed':'person'
    if(state==='qr')this.glass.append(this.code)
    else this.glass.querySelector('img')?.remove()
    if(mode!==this.mode){
      this.mode=mode
      const list=[],phone=!web&&!touch()&&[words.phone,()=>this.phone()]
      if((state==='blocked'||state==='idle')&&source!=='remote'){
        if(phone&&this.why==='missing')list.push(phone,[words.again,()=>this.pc()])
        else{list.push([words.again,()=>this.pc()]);if(phone)list.push(phone)}
      }else if(['unavailable','disconnected','idle','blocked'].includes(state))list.push([words.code,()=>this.phone()],[words.here,()=>this.pc()])
      else if(this.settled&&state==='ready')list.push([words.resume,()=>this.finish(true)],[words.center2,()=>{this.settled=false;local?this.local.center():this.phone()}])
      else if(local){if(phone)list.push(phone)}
      else list.push([words.here,()=>this.pc()])
      list.push([other,()=>this.finish(false)])
      sheet(title,info,list,{extra:this.glass,look:'mirror',dismiss:()=>this.dismiss(),calm:on||['starting','waiting','qr'].includes(state)&&!this.settled})
    }else{write(el('heading'),title);write(el('detail'),info)}
    clearTimeout(this.go)
    if(state==='ready'&&!this.settled)this.go=setTimeout(()=>{
      if(this.opened&&this.state==='ready'&&!document.hidden)this.finish(true)
    },this.work==='ocean'?0:this.work==='climb'&&local?1500:900)
  }
}
