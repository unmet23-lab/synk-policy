// 방 사진 한 장과 깊이, 카메라 값을 읽어 무대에 세운다. 사진과 깊이만 갈아 끼우면 된다.
import * as T from '../three.module.js'
import {photoRoom} from './room.mjs'
import {makeStage} from './stage.mjs'

/** 여섯 체험이 함께 쓰는 거실(experiences/xr-room). 화면 비율대로 자르고, 창유리 너머는 멀리 둔다. */
async function living(base,{aspect,focus,panes}){
  const get=f=>fetch(new URL('assets/'+f,base)).then(r=>{if(!r.ok)throw Error(f);return r}),raw={colorSpaceConversion:'none',premultiplyAlpha:'none'}
  const d=await (await get('room.json')).json(),[W,H]=d.photo,P=d.planes,[vx,vy]=d.vanish,F=d.f
  const img=await createImageBitmap(await (await get('room.webp')).blob(),{imageOrientation:'flipY',colorSpaceConversion:'none'})
  const cx=new OffscreenCanvas(W,H).getContext('2d',{willReadFrequently:true});cx.drawImage(await createImageBitmap(await (await get('depth.png')).blob(),raw),0,0)
  const px=cx.getImageData(0,0,W,H).data,far=new Float32Array(W*H)
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
    const rx=(x+.5-vx)/F,ry=-(y+.5-vy)/F
    let z=Math.min(-P.back,ry<0?-d.eye/ry:1e9,ry>0?(P.ceiling-d.eye)/ry:1e9,rx<0?P.left/rx:1e9,rx>0?P.right/rx:1e9)
    if(px[i*4+2]>127)z=(px[i*4]*256+px[i*4+1])/1000
    else if(rx>0&&Math.abs(z-P.right/rx)<1e-6){const h=d.eye+ry*z;if(panes.some(p=>-z>p[0]&&-z<p[1]&&h>p[2]&&h<p[3]))z*=1.35}
    far[i]=z
  }
  let w=W,h=W/aspect;if(h>H){h=H;w=H*aspect}
  const x=(W-w)*focus,y=(H-h)*.5,n=.04,k=n/F,cam=new T.PerspectiveCamera(50,aspect,n,90)
  cam.position.set(0,d.eye,0);cam.updateMatrixWorld()
  cam.projectionMatrix.makePerspective((x-vx)*k,(x+w-vx)*k,(vy-y)*k,(vy-y-h)*k,n,90);cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
  const back=1.4,s=d.boxes.sofa_back
  return {img,far,cam,crop:[w/W,h/H,x/W,1-(y+h)/H],shot:{size:[1920,1080],depthSize:[W,H],height:P.ceiling,floor:[[P.left,P.back],[P.right,P.back],[P.right,back],[P.left,back]],
    middle:(x+w/2-vx)/F,hide:[s.max[0]-.12,s.max[1]-.25,s.max[2]-.1,1,.35]}}
}
export async function photoStage(url,{anisotropy=16,aspect=16/9,focus=.5,panes=[[-5.45,-5.18,.14,2.1],[-4.93,-1,.14,2.1]]}={}){
  let home=null;if(url.pathname.endsWith('/room/'))home=await living(url,{aspect,focus,panes})
  const get=async f=>{const r=await fetch(new URL(f,url));if(!r.ok)throw Error(f);return r}
  const shot=home?.shot||await (await get('')).json()
  const img=home?.img||await createImageBitmap(await (await get(shot.photo)).blob(),{imageOrientation:'flipY',colorSpaceConversion:'none'})
  const picture=new T.Texture(img);picture.flipY=false;picture.minFilter=T.LinearFilter;picture.generateMipmaps=false;picture.colorSpace=T.NoColorSpace;picture.needsUpdate=true
  const depth=new T.DataTexture(home?.far||new Float32Array(await (await get(shot.depth)).arrayBuffer()),...shot.depthSize,T.RedFormat,T.FloatType)
  depth.minFilter=depth.magFilter=T.LinearFilter;depth.needsUpdate=true
  const photo=photoRoom({picture,depth}),stage=await makeStage({photo,anisotropy})
  if(home){photo.u.uCrop.value.set(...home.crop);return {stage,photo,camera:home.cam,shot}}
  const camera=new T.PerspectiveCamera(shot.fovY,shot.size[0]/shot.size[1],.04,90)
  camera.position.set(...shot.position);camera.lookAt(...shot.target);camera.updateMatrixWorld();camera.updateProjectionMatrix()
  return {stage,photo,camera,shot}
}
