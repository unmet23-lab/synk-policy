// The person in front of the camera: finds the body, cuts it out of the picture and
// remembers where it stands. Every mirror here looks through the same eye.
import {Matte} from './matte.mjs'
import {read,Floor} from './body.mjs'

export class Eye {
  constructor(gpu,w,h){this.gpu=gpu;this.wide=w/h;this.matte=new Matte(gpu,w,h);this.floor=new Floor();this.body=null;this.home=null}
  // Puts a camera picture aside while somebody else looks for the body in it.
  keep(video){this.gpu.upload(this.matte.cams.next,video)}
  // A new camera picture, or none if it was kept before. `detect(video,callback)` tells what
  // the pose network saw in it; its outline is a texture of our own graphics context.
  see(video,detect){
    const m=this.matte;if(video)this.keep(video);m.cams.turn()
    let found=null
    detect(video,r=>{
      const mask=r.segmentationMasks?.[0],b=mask&&read(r.landmarks[0],this.wide,this.body);if(!b)return
      found=b;m.outline(mask.getAsWebGLTexture(),b.ends,b.thick)
    })
    this.fresh=!!found;if(!found){this.lost=(this.lost||0)+1;if(this.lost>12)this.body=null;return null}
    this.lost=0;const b=this.body=found,o=.05,[x,y,w,h]=b.box,l=Math.max(0,x-o),t=Math.max(0,y-o)
    // While the body leaps from one place to another its outline lags behind. The room waits.
    const was=this.at,leap=was?Math.abs(b.x-was.x)*this.wide+Math.abs(b.y-was.y)+Math.abs(b.tall-was.tall)*.5:0;this.at=b
    this.wait=leap>.12*b.tall?5:Math.max(0,(this.wait||0)-1)
    m.run([b.x,b.y,b.tall,this.wide],[l,t,Math.min(1,x+w+o)-l,Math.min(1,y+h+.12)-t],this.wait?0:1,1-b.torn,b.core,b.held);this.floor.add(b)
    const q=this.home||b,k=.12
    this.home={x:q.x+(b.x-q.x)*k,y:q.y+(b.y-q.y)*k,tall:q.tall+(b.tall-q.tall)*k,eye:q.eye+(b.eye-q.eye)*k}
    // Where the dance is danced, without the dance: copies repeat only the difference.
    // In the last part they no longer make up for my steps: where I go, all ten go.
    const s=this.slow||this.home,j=this.bound?0:.03;b.base=this.slow={x:s.x+(b.x-s.x)*j,y:s.y+(b.y-s.y)*j,tall:s.tall+(b.tall-s.tall)*j,eye:s.eye+(b.eye-s.eye)*j};return b
  }
  free(){this.gpu.free()}
}
