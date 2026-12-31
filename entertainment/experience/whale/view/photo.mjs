// 여섯 체험이 함께 쓰는 거실(experiences/xr-room). 사진 한 장과 깊이, 카메라 값을 읽어 방으로 세운다.
import * as T from '../three.module.js'
import {living} from '../logic/place.mjs'
import {echoU} from './echo.mjs'
import {photoRoom} from './room.mjs'

const panes=[[-5.45,-5.18,.14,2.1],[-4.93,-1,.14,2.1]],raw={colorSpaceConversion:'none',premultiplyAlpha:'none'}   // 창유리 너머는 멀리 둔다
/** 깊이 사진은 결이 거칠다. 벽이 바다로 열릴 때 화분과 커튼의 가장자리가 계단져 보이지 않게, 사진의 색을 보고 물건을 또렷하게 오려 둔다. 처음에 한 번만 그린다.
 *  rgb에는 물건의 색을, a에는 그 화소를 물건이 덮은 만큼을 담는다. */
function cutout(renderer,picture,label,w,h){
  const to=new T.WebGLRenderTarget(w,h,{depthBuffer:false}),m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:{a:{value:picture},b:{value:label},px:{value:new T.Vector2(1/w,1/h)}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`precision highp float;varying vec2 u;uniform sampler2D a,b;uniform vec2 px;
void main(){
  vec3 c=texture2D(a,u).rgb,o=vec3(0),w=vec3(0);float no=0.,nw=0.,sum=0.,all=0.;
  for(int i=0;i<40;i++){float r=sqrt((float(i)+.5)/40.)*15.,t=float(i)*2.39996;vec2 q=u+vec2(cos(t),sin(t))*r*px;float k=texture2D(b,vec2(q.x,1.-q.y)).r,g=exp(-r*r*.012);vec3 d=texture2D(a,q).rgb;
    sum+=k*g;all+=g;float e=smoothstep(3.,9.,r)*g;o+=d*k*k*e;no+=k*k*e;w+=d*(1.-k)*(1.-k)*e;nw+=(1.-k)*(1.-k)*e;}   // 가장자리에 붙은 화소는 잘못 가려져 있으니 조금 떨어진 색을 본다
  float s=sum/all;if(s<.002){gl_FragColor=vec4(c,0.);return;}if(s>.998){gl_FragColor=vec4(c,1.);return;}
  o/=max(no,1e-4);w/=max(nw,1e-4);vec3 d=o-w;float far=dot(d,d),k=clamp(dot(c-w,d)/max(far,1e-5),0.,1.);
  gl_FragColor=vec4(o,mix(smoothstep(.34,.66,s),smoothstep(.22,.72,k)*smoothstep(.0,.10,s),smoothstep(.010,.045,far)*step(.02,no)*step(.02,nw)));
}`})),s=new T.Scene(),old=renderer.getRenderTarget();s.add(m);renderer.setRenderTarget(to);renderer.render(s,new T.Camera());renderer.setRenderTarget(old);m.geometry.dispose();m.material.dispose();label.dispose();return to.texture
}
export async function livingRoom(base,renderer=null){
  const get=f=>fetch(new URL('assets/'+f,base)).then(r=>{if(!r.ok)throw Error(f);return r}),[d,img,deep]=await Promise.all([get('room.json').then(r=>r.json()),get('room.webp').then(r=>r.blob()).then(b=>createImageBitmap(b,{imageOrientation:'flipY',colorSpaceConversion:'none'})),get('depth.png').then(r=>r.blob()).then(b=>createImageBitmap(b,raw))])
  const [W,H]=d.photo,P=d.planes,[vx,vy]=d.vanish,F=d.f,cx=Object.assign(document.createElement('canvas'),{width:W,height:H}).getContext('2d',{willReadFrequently:true});cx.drawImage(deep,0,0)
  const px=cx.getImageData(0,0,W,H).data,far=new Float32Array(W*H),thing=new Uint8Array(W*H)
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
    const rx=(x+.5-vx)/F,ry=-(y+.5-vy)/F
    let z=Math.min(-P.back,ry<0?-d.eye/ry:1e9,ry>0?(P.ceiling-d.eye)/ry:1e9,rx<0?P.left/rx:1e9,rx>0?P.right/rx:1e9)
    if(px[i*4+2]>127){z=(px[i*4]*256+px[i*4+1])/1000;thing[i]=255}
    else if(rx>0&&Math.abs(z-P.right/rx)<1e-6){const h=d.eye+ry*z;if(panes.some(p=>-z>p[0]&&-z<p[1]&&h>p[2]&&h<p[3]))z*=1.35}
    far[i]=z
  }
  const picture=new T.Texture(img);picture.flipY=false;picture.minFilter=T.LinearFilter;picture.generateMipmaps=false;picture.colorSpace=T.NoColorSpace;picture.needsUpdate=true
  const depth=new T.DataTexture(far,W,H,T.RedFormat,T.FloatType);depth.minFilter=depth.magFilter=T.LinearFilter;depth.needsUpdate=true
  const label=new T.DataTexture(thing,W,H,T.RedFormat);label.minFilter=label.magFilter=T.LinearFilter;label.unpackAlignment=1;label.needsUpdate=true
  const photo=photoRoom({picture,depth,matte:renderer&&cutout(renderer,picture,label,img.width,img.height)}),n=.04,k=n/F,camera=new T.PerspectiveCamera(50,1,n,90);camera.position.set(0,d.eye,0);camera.updateMatrixWorld();const shot=camera.clone();echoU.uWin.value.set(3.81,-5.45,-1,2.12);photo.u.uShy.value.set(2.70,3.36,-5.62,1412/W)
  const sync=photo.sync;photo.sync=c=>sync(c,shot)
  return {photo,camera,room:{floor:[[P.left,P.back],[P.right,P.back],[P.right,1.4],[P.left,1.4]],height:P.ceiling},
    place:{...living,eye:d.eye,lane:-.30,lamp:{x:-3.49,y:1.42,z:-5.2},city:{at:[3.7,1.15,-3],color:[.17,.26,.46]}},
    /** 발밑을 내려다본다. 0이면 사진을 찍은 그대로다. */
    look(down){camera.rotation.x=-down;camera.updateMatrixWorld()},
    /** 화면 비율대로 자른다. focus는 가로로 어디를 볼지(0~1). */
    fit(aspect,focus=.5){
      let w=W,h=W/aspect;if(h>H){h=H;w=H*aspect}const x=(W-w)*focus,y=(H-h)*.5
      camera.projectionMatrix.makePerspective((x-vx)*k,(x+w-vx)*k,(vy-y)*k,(vy-y-h)*k,n,90);camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();shot.projectionMatrix.copy(camera.projectionMatrix);photo.u.uCrop.value.set(w/W,h/H,x/W,1-(y+h)/H)
    }}
}
