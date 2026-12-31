import {web} from './routes.mjs'
import {cameraText} from './words.mjs'
import {el,sheet,write} from './hud.mjs'
import {feedback,device} from './camera.mjs'

export class Connection {
  source=''
  state='idle'
  pending=0
  socket=null
  last=0
  opened=false
  duo=false
  work(id){
    if(this.source&&this.duo!==(id==='climb'))this.stop()
    this.duo=id==='climb'
  }
  get tracking(){return !!this.source&&['ready','lost','center','choose'].includes(this.state)}
  get prompt(){return this.state==='choose'?feedback.choose:''}
  constructor(input,changed){
    this.input=input;this.changed=changed
    this.local=device(data=>{if(this.source==='local')this.receive(data)})
    this.timeout=setInterval(()=>{
      if(this.source&&this.state==='ready'&&performance.now()-this.last>620)this.receive({state:'lost'})
    },200)
  }
  receive(data){
    if(!this.source)return
    // A single hidden ankle must not interrupt the choreography. No jump
    // is repeated in this short window, only the last stable pose is held.
    if(data.state==='lost'&&this.state==='ready'&&performance.now()-this.last<340)return
    this.last=performance.now()
    if(data.state==='ready')this.input.receive(data)
    if(this.state===data.state)return
    if(data.state!=='ready')this.input.disconnect()
    this.state=data.state
    el('camera').dataset.on=String(this.state==='ready')
    if(this.opened)this.update()
    this.changed(this.state)
  }
  stop(){
    const was=this.source
    this.source='';this.pending++;this.state='idle';this.code=null
    this.local.stop();this.socket?.close();this.socket=null
    if(was==='remote')fetch('/unpair',{method:'POST',keepalive:true}).catch(()=>{})
    this.input.disconnect();el('camera').dataset.on='false'
  }
  async phone(){
    if(web)return
    this.stop();this.source='remote'
    const seq=this.pending;this.state='waiting';this.update()
    try{
      const r=await fetch(this.duo?'/pair?climb':'/pair',{method:'POST'})
      if(!r.ok)throw Error()
      const {qr}=await r.json()
      if(this.pending!==seq)return
      const link=new WebSocket(location.origin.replace(/^http/,'ws')+'/ws')
      this.socket=link
      link.onmessage=e=>{if(seq===this.pending)this.receive(JSON.parse(e.data))}
      link.onclose=()=>{if(seq===this.pending)this.receive({state:'disconnected'})}
      this.code=document.createElement('img')
      this.code.alt=cameraText.qrAlt
      this.code.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(qr)
      this.state='qr';this.update()
    }catch{if(seq===this.pending){this.state='unavailable';this.update()}}
  }
  pc(){
    this.stop();this.source='local';this.state='starting'
    this.preview=document.createElement('div')
    this.preview.className='preview';this.update()
    this.local.start(this.preview,false,this.duo)
  }
  open(back,manual,cancel){
    this.opened=true;this.back=back;this.manual=manual;this.cancel=cancel;this.update()
  }
  dismiss(){
    if(!this.cancel)return this.finish(this.tracking)
    this.opened=false;this.stop();this.cancel()
  }
  finish(use){
    this.opened=false
    if(!use){this.stop();this.manual()}
    else this.back()
  }
  update(){
    if(!this.opened)return
    const ready=this.state==='ready',local=this.source==='local'
    const info={
      ready:this.duo?feedback.chosen:feedback.ready,
      qr:cameraText.scan,
      waiting:cameraText.waiting,
      unavailable:cameraText.unavailable,
      disconnected:cameraText.disconnected,
      starting:cameraText.starting
    }
    const permission=this.duo?cameraText.together:cameraText.permission
    const status=this.source?(info[this.state]||feedback[this.state]):permission
    const opts=[]
    if(this.tracking)opts.push([ready?cameraText.ready:cameraText.arm,()=>this.finish(true)])
    if(!local||['blocked','idle'].includes(this.state))opts.push([cameraText.here,()=>this.pc()])
    if(local&&this.state!=='blocked')opts.push([cameraText.center,()=>this.local.center()])
    if(!web&&!ready&&this.state!=='waiting')opts.push([this.source==='remote'?cameraText.again:cameraText.pair,()=>this.phone()])
    opts.push([this.source?cameraText.turnOff:cameraText.manual,()=>this.finish(false)])
    const extra=local?this.preview:this.state==='qr'?this.code:null
    sheet(ready?cameraText.move:cameraText.motion,status,opts,{tag:this.source==='remote'?cameraText.privacy:cameraText.optional,extra,dismiss:()=>this.dismiss()})
  }
}
