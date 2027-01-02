// Words that stand in the room, behind the person who reads them.
const SHADE='uniform float light;void main(){float a=smoothstep(0.,.75,uv.y);color=vec4(0.,0.,0.,a*.72*light);}'
// Under an open sky the letters bring a little shade of their own (`halo`).
const DRAW=`uniform sampler2D ink;uniform float light,halo;void main(){float a=texture(ink,uv).a*light;color=vec4(vec3(.985,.98,.965)*a,a);
if(halo>0.){vec2 e=smoothstep(vec2(0.),vec2(.035,.06),uv)*smoothstep(vec2(0.),vec2(.035,.06),1.-uv);float s=(textureLod(ink,uv,3.).a*.3+textureLod(ink,uv,4.4).a*.45+textureLod(ink,uv,5.4).a*.4)*halo*light*e.x*e.y;s=min(s,.8)*(1.-a);color+=vec4(vec3(.05,.09,.18)*s,s);}}`
export class Sign {
  constructor(gpu,halo=0){
    // dusk: how dark the floor gets under words that stand low.
    this.gpu=gpu;this.halo=halo;this.dusk=1;this.paint=gpu.program(DRAW);this.shade=gpu.program(SHADE);this.low=false;this.ink=document.createElement('canvas');this.ink.width=1024;this.ink.height=640;this.texture=gpu.texture(1024,640,{mips:!!halo});this.key='';this.light=0;this.calm=1;this.shape=[0,0]}
  // Numbers are set in the Latin face, words in the Korean one.
  write(words,portrait=true){
    const lines=portrait?words:[words.join(' ')],key=lines.join('|');if(key===this.key)return
    this.key=key;this.fresh=true;const c=this.ink,g=c.getContext('2d',{willReadFrequently:false}),number=/^\d+$/.test(key);g.clearRect(0,0,c.width,c.height)
    g.fillStyle='#fff';g.textAlign='center';g.textBaseline='alphabetic'
    const face=n=>`${number?800:800} ${n}px ${number?'Inter,SUIT':'SUIT,Inter'},"Apple SD Gothic Neo","Malgun Gothic",sans-serif`
    const edge=this.halo?46:0;let size=number?600:300;g.letterSpacing=number?'-0.05em':'-0.045em'
    for(;size>60;size-=6){g.font=face(size);if(lines.every(l=>g.measureText(l).width<1000-edge*1.6)&&lines.length*size*(number?.8:1.04)<620-edge*2)break}
    const step=size*1.04,tall=(lines.length-1)*step+size*(number?.74:.86)
    lines.forEach((l,i)=>g.fillText(l,512,edge+size*(number?.74:.82)+i*step))
    const widest=Math.max(...lines.map(l=>g.measureText(l).width));this.shape=[Math.min(1,widest/1024),Math.min(1,tall/640),widest/tall];this.edge=edge/640
    this.gpu.upload(this.texture,c);if(this.halo)this.gpu.mips(this.texture)
  }
  // The name of the house, small, under the last picture of the film.
  mark(image,light){
    if(!image?.naturalWidth||!light)return
    if(!this.name){const w=512,h=Math.max(1,Math.round(w*image.naturalHeight/image.naturalWidth)),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(image,0,0,w,h);this.name=this.gpu.texture(w,h);this.gpu.upload(this.name,c)}
    this.named=light
  }
  // Fills the upper part of the screen, however wide the screen is. Words keep clear of
  // the heads below them (`heads`: where the highest one begins). Numbers may stand behind.
  // Somebody close to the camera leaves no room above. Then the words come to the front,
  // low, like a line under a film.
  draw(to,screen,portrait,heads=1,front=false){
    const number=/^\d+$/.test(this.key)
    if(!front){
      const low=!number&&heads<(portrait?.23:.22)+(this.low&&!this.fresh?.05:0)
      // When the person steps back, the words go out below and come on again above.
      if(this.fresh){this.fresh=false;this.low=low;this.calm=1}
      else if(low!==this.low){this.calm-=.09;if(this.calm<=0){this.low=low;this.calm=0}}else this.calm=Math.min(1,this.calm+.09)
    }
    if(front&&this.named){const w=portrait?.2:.085,h=w*screen*this.name.h/this.name.w;this.gpu.draw(this.paint,to,{ink:this.name,light:this.named},{box:[.5-w/2,(portrait?.95:.972)-h,w,h],over:true})}
    const light=this.light*this.calm;if(light<=.01||!this.key||front!==this.low)return
    const [w,h,ratio]=this.shape,room=portrait?.86:number?.62:.74,most=portrait?.30:number?.46:.2
    let tall=number?most:Math.max(portrait?.17:.13,Math.min(most,heads-(portrait?.105:.085))),wide=tall*ratio/screen;if(wide>room){tall*=room/wide;wide=room}
    const W=wide/w,H=tall/h
    if(front)this.gpu.draw(this.shade,to,{light:light*this.dusk},{box:[0,.52,1,.48],over:true})
    const top=(front?.91-tall:portrait?.085:.07)-H*this.edge
    this.gpu.draw(this.paint,to,{ink:this.texture,light,halo:this.halo},{box:[.5-W/2,top,W,H],over:true})
  }
}
