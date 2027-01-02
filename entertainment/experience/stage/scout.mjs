// The page's side of the body finder in `scout.js`. One picture at a time.
export class Scout {
  constructor(){this.worker=new Worker(new URL('./scout.js',import.meta.url));this.busy=true;this.worker.onmessage=({data})=>{this.done?.(data);this.done=null};this.worker.onerror=e=>{e.preventDefault?.();this.done?.({failed:e.message||'worker'});this.done=null}}
  ask(what,give=[]){return new Promise((ok,no)=>{this.done=d=>d.failed?no(Error(d.failed)):ok(d);this.worker.postMessage(what,give)})}
  // Not every browser lets a worker draw. There the page looks for the body itself.
  // sample: a picture with somebody in it, for devices that may look faster with their graphics chip.
  static async wake(base,sample,patience=60000){
    if(typeof Worker!=='function'||typeof OffscreenCanvas!=='function'||typeof createImageBitmap!=='function')return null
    let scout;try{scout=new Scout();await Promise.race([scout.ask({base,sample}),new Promise((_,no)=>setTimeout(()=>no(Error('slow')),patience))]);scout.busy=false;return scout}catch(e){console.info('scout',e.message);scout?.worker.terminate();return null}
  }
  // picture: a VideoFrame or an ImageBitmap that nobody else needs. turn: the round it belongs to. With a new one, whoever
  // sat there before is forgotten. Gives back {body, mask}.
  async look(picture,turn){this.busy=true;try{return await this.ask({picture,turn},[picture])}finally{this.busy=false}}
  // The round is over. Whatever is still looked at comes back at once, so that the next round need not wait for it.
  over(){this.worker.postMessage({over:true})}
}
