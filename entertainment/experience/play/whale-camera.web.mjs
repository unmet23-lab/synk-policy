// A classic worker lets the pose library load its local WASM helper.
// Only the current frame crosses threads, never a queue of old pictures.
let read
self.onmessage=async({data})=>{
  try{
    if(!data){
      const {prepareWhale}=await import('./camera.web.mjs')
      read=await prepareWhale()
      self.postMessage(true)
    }else{
      self.postMessage(read(data.frame,data.t))
    }
  }catch{
    self.postMessage(false)
  }finally{data?.frame.close()}
}
