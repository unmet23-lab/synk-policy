// Two outlines of one guest made into one, for guests who sit close to the camera.
// The pose network loses a raised sleeve and brings the back of the chair along. The small network made for
// video calls never loses a sleeve, but takes the whole chair for a person. Where the two disagree,
// the joints tell where a body can be at all, and the colours tell whose it is.
export const W=256,H=144
const N=W*H,BINS=4096,ROUND=12,numbers=n=>new Float32Array(n)
const step=(a,b,x)=>{const t=x<=a?0:x>=b?1:(x-a)/(b-a);return t*t*(3-2*t)}

// How much of the second outline is wanted. Somebody standing further back is seen better by the pose network alone.
// b.tall: how tall they are, in heights of the picture.
export const need=b=>b?b.torn*step(1.1,1.35,b.tall):0

// A colour counts for its neighbours as well: 16 shades of red, green and blue, each with the one next to it.
function spread(from,to,half){
  for(let i=0;i<BINS;i++){const v=i&15;to[i]=from[i]+(v?from[i-1]:0)+(v<15?from[i+1]:0)}
  for(let i=0;i<BINS;i++){const v=i>>4&15;half[i]=to[i]+(v?to[i-16]:0)+(v<15?to[i+16]:0)}
  for(let i=0;i<BINS;i++){const v=i>>8;to[i]=half[i]+(v?half[i-256]:0)+(v<15?half[i+256]:0)}
}
// The sum of the 7 x 7 points around each point.
function around(from,to,rows,line){
  const R=3
  for(let y=0;y<H;y++){let sum=0;const o=y*W;for(let x=0;x<R;x++)sum+=from[o+x];for(let x=0;x<W;x++){if(x+R<W)sum+=from[o+x+R];if(x>R)sum-=from[o+x-R-1];rows[o+x]=sum}}
  line.fill(0);for(let y=0;y<R;y++)for(let x=0;x<W;x++)line[x]+=rows[y*W+x]
  for(let y=0;y<H;y++){const o=y*W,come=y+R<H?o+R*W:-1,go=y>R?o-(R+1)*W:-1;for(let x=0;x<W;x++){if(come>=0)line[x]+=rows[come+x];if(go>=0)line[x]-=rows[go+x];to[o+x]=line[x]}}
}
// A picture of numbers made as small as the second network's, each point the mean of those it covers.
export function shrink(from,w,h,to=new Uint8Array(N)){
  for(let y=0;y<H;y++){
    const top=Math.floor(y*h/H),low=Math.max(top+1,Math.floor((y+1)*h/H))
    for(let x=0;x<W;x++){const left=Math.floor(x*w/W),right=Math.max(left+1,Math.floor((x+1)*w/W));let sum=0;for(let v=top;v<low;v++)for(let u=left;u<right;u++)sum+=from[v*w+u];to[y*W+x]=sum/((low-top)*(right-left))+.5}
  }
  return to
}

export class Join {
  constructor(){
    // What has been seen so far on the body, on the head, and on what only looks like a person.
    for(const k of ['body','hair','seat'])this[k]={seen:numbers(BINS),near:numbers(BINS),all:0}
    for(const k of ['dark','half','ofBody','ofHair','seatly','known','often'])this[k]=numbers(BINS)
    for(const k of ['can','hairy','loose','mine','there','sum','count','rows','add'])this[k]=numbers(N)
    this.bin=new Uint16Array(N);this.todo=new Int32Array(N);this.line=numbers(W)
    for(const k of ['sure','arms','beside','linked','lately'])this[k]=new Uint8Array(N)
    // Most chairs are black or dark grey. As long as none has been seen, this is what one looks like.
    let all=0;const first=numbers(BINS)
    for(let i=0;i<BINS;i++){const r=i>>8,g=i>>4&15,b=i&15;all+=first[i]=(1-step(3,6,(r+2*g+b)/4))*(1-step(1,3,Math.max(r,g,b)-Math.min(r,g,b)))}
    spread(first,this.dark,this.half);for(let i=0;i<BINS;i++)this.dark[i]*=36000/all
    // How far the hair goes from the middle of the head, from straight up (0) round to straight down (ROUND).
    this.most=Float32Array.from({length:ROUND+1},(_,k)=>{const s=Math.sin(k/ROUND*Math.PI);return k<ROUND/2?.58+.04*s*s:Math.min(1.25,.62/Math.max(s,.1))})
    this.shape=[0,1].map(()=>new Float32Array(ROUND+1));this.bare=0;this.forget()
  }
  // Somebody else sits there. What was learned of the chair is still true.
  forget(){for(const a of this.shape)a.set(this.most);this.tail=[0,0];this.size=this.trust=this.calm=this.met=this.odd=this.room=0;this.head=null;for(const m of [this.body,this.hair])m.seen.fill(0)}
  // Learns the shape of the hair, on the left and on the right. Where the outline ends first there is nothing behind it. Where it goes
  // on for longer than on the other side, or than hair does, that is hair as well if it looks like hair and not like the chair.
  // Beside the neck it may go on after a gap, where a bunch of hair hangs down. low: where the shoulders begin.
  learn(pose,seg,x,y,ux,uy,size,wide,low){
    const {shape,tail,most,bin,ofHair,ofBody,seatly,arms}=this,bunch=[0,0],out=[0,0]
    const at=(k,side,d)=>{const t=k/ROUND*Math.PI,c=Math.cos(t),s=(side?1:-1)*Math.sin(t),a=Math.floor((x+(ux*c-uy*s)*d*size)/wide*W),b=Math.floor((y+(uy*c+ux*s)*d*size)*H);return a<0||b<0||a>=W||b>=H?-1:b*W+a}
    const body=i=>pose[i]>=110||seg[i]>=110,hair=i=>{const h=ofHair[bin[i]];return pose[i]>190&&h>.2&&h>=ofBody[bin[i]]*(arms[i]?1:.5)}
    // How far the outline goes that way, in heads. 9 where its end cannot be seen. Hair hangs straight down: beyond a gap and
    // before a chair it is a bunch if it was as far out a little higher up.
    const edge=(k,side)=>{
      const sin=Math.sin(k/ROUND*Math.PI);let end=0,on=true,before=0,more=0,from=0,to=0
      for(let d=.16;d<1.3;d+=.03){
        const i=at(k,side,d);if(i<0)break
        if(on){if(body(i)){more++;if(before&&seatly[bin[i]]<.5&&hair(i))to=d+.015;continue}if(before&&more<2)end=before;else{end=d-.015;if(before)bunch[side]=1}on=false;if(k<8)break}
        else if(i>=low*W)break
        else if(body(i)&&hair(i)){before=end;end=to=0;more=1;on=true;from=d}
      }
      if(on&&before){if(to>from+.05){bunch[side]=1;end=to}else if(more>1&&out[side]>from*sin+.12)bunch[side]=1;else end=before}
      if(end)out[side]=end*sin
      return end||9
    }
    for(let k=0;k<=ROUND;k++){
      const ends=[edge(k,0),edge(k,1)],near=Math.min(...ends)
      for(let side=0;side<2;side++){
        const own=ends[side],from=Math.min(near,most[k]);let v=Math.min(own,most[k]),alike=1
        if(own>from+.05){
          // Out from there: as long as it is hair. alike: how much its colours are those of the chair too.
          let to=from,miss=0,n=0,sum=0
          for(let d=from+.015;d<Math.min(own,1.25);d+=.03){const i=at(k,side,d);if(i<0)break;if(!body(i))continue;if(hair(i)){to=d+.015;miss=0;n++;sum+=seatly[bin[i]]}else if(++miss>1)break}
          alike=n?sum/n:1;v=alike<.5?to:own<most[k]*.995?Math.min(own,to):Math.min(near,most[k])
        }
        if(near>1.3&&alike>=.5)continue
        // An edge within reach is that of the hair. Anything further away may be a chair, and is believed slowly.
        const w=shape[side][k];shape[side][k]+=(v-w)*(v<w?.15:v<most[k]*.995||alike<.5?.06:.004)
      }
    }
    for(const side of [0,1])tail[side]+=(bunch[side]-tail[side])*.06
  }
  // can: whether a body can be here. sure: nothing else can be here (1 body, 2 hair, 3 face). arms: along an arm (1), or a
  // raised one (2). beside: next to the neck, outside of the hair. hairy: hair can be here. loose: how far colour may take a point away, below 1 by the shoulders and the hips, and from 2 up around the head.
  place(b,wide,pose,seg){
    const {can,sure,arms,beside,hairy,loose,shape,most,bin,ofHair}=this,{tall,joints:p,core}=b
    const [l,r]=p[11].x<p[12].x?[p[11],p[12]]:[p[12],p[11]],lx=l.x*wide,rx=r.x*wide,span=Math.max(.02,rx-lx)
    const ex=(p[2].x+p[5].x)/2*wide,ey=(p[2].y+p[5].y)/2,mx=(p[9].x+p[10].x)/2*wide,my=(p[9].y+p[10].y)/2,deep=Math.hypot(ex-mx,ey-my)||1e-4,ux=(ex-mx)/deep,uy=(ey-my)/deep
    const ax=(p[7].x+p[8].x)/2*wide,ay=(p[7].y+p[8].y)/2,was=this.head,leap=was?Math.hypot(ax-was[0],ay-was[1])/b.skull:0
    // A head bowed low looks small. It is as large as it was a moment ago.
    const size=this.size=Math.max(b.skull,this.size*.995),hx=ax+ux*size*.17,hy=ay+uy*size*.17,fx=(ex+mx)/2,fy=(ey+my)/2
    // While the joints leap about, they are not where the head is, and nothing is learned from them.
    this.elsewhere=leap>.6;this.calm=leap>.3||was&&ux*was[2]+uy*was[3]<.94?0:this.calm+1;this.head=[ax,ay,ux,uy]
    if(this.calm>5)this.learn(pose,seg,hx,hy,ux,uy,size,wide,Math.floor((Math.min(l.y,r.y)-.05*tall)*H))
    // Lines with something around them: the neck, the arms, the legs. [x, y, dx, dy, 1/length², body up to, nothing from, surely body up to]
    const lines=[],seen=(a,c)=>Math.min(p[a].visibility??1,p[c].visibility??1)
    const add=(x,y,X,Y,near,far,only,up)=>{const dx=X-x,dy=Y-y;lines.push([x,y,dx,dy,1/Math.max(dx*dx+dy*dy,1e-6),near,near+far,only,up])}
    const limb=(a,c,thick,sure,past=0)=>add(p[a].x*wide,p[a].y,(p[c].x+(p[c].x-p[a].x)*past)*wide,p[c].y+(p[c].y-p[a].y)*past,tall*thick,tall*.025,sure?tall*.04:0,a<15&&p[c].y<Math.min(l.y,r.y)+.04*tall?2:1)
    add(hx,hy,core[0]*wide,core[1],size*.26,size*.06,size*.26)
    for(const k of [11,12]){
      limb(k,k+2,.06,seen(k,k+2)>.5);limb(k+2,k+4,.06,seen(k+2,k+4)>.5);limb(k+4,k+8,.06,seen(k+4,k+8)>.5,.6)
      for(const [a,c] of [[k+12,k+14],[k+14,k+16]])if(seen(a,c)>.5)limb(a,c,.075,seen(a,c)>.7)
    }
    // Long hair reaches the shoulders on both sides, or hangs beside the neck in a bunch. From there it goes straight down.
    // Where the chair hides its end, it goes on as wide as it came, if that is as wide as beside the cheek.
    const falls=shape.map((a,side)=>{const tail=step(.3,.6,this.tail[side]);return {long:Math.max(tail,step(.56,.66,a[9])),may:a[10]>most[10]*.97?step(.84,.94,a[9]*.707/(a[7]*.966)):0,hang:size*Math.max(a[9]*.707,tail*Math.max(a[8]*.866,a[10]*.5))}})
    for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
      if(pose[i]<8&&seg[i]<60){can[i]=sure[i]=arms[i]=beside[i]=0;continue}
      const X=(x+.5)/W*wide,Y=(y+.5)/H,t=X<=lx?0:X>=rx?1:(X-lx)/span,shoulder=l.y+(r.y-l.y)*t,inside=X>lx&&X<rx,dx=X-hx,dy=Y-hy,far=Math.hypot(dx,dy)
      let ok=step(-.02*tall,.015*tall,Y-shoulder+tall*.05),close=inside?ok:0,hair=0,only=inside&&Y>shoulder?1:0,arm=9,near=0
      for(let k=0;k<lines.length;k++){
        const q=lines[k],a=X-q[0],c=Y-q[1];let u=(a*q[2]+c*q[3])*q[4];u=u<0?0:u>1?1:u
        const v=a-q[2]*u,w=c-q[3]*u,d=Math.sqrt(v*v+w*w)
        if(d<q[6]){const z=1-step(q[5],q[6],d);if(z>ok)ok=z;if(z>close)close=z}
        if(!k)hair=1-step(q[7],q[7]*1.3,d);else{if(d<arm)arm=d;if(d<q[7]*1.5){if(q[8]>near)near=q[8];if(d<q[7])only=1}}
      }
      let free=1,inHair=0,firm=1;const e=far/size,side=dy*ux-dx*uy>0?1:0,{long,may,hang}=falls[side]
      if(e<1.4){
        const shape=this.shape[side],turn=Math.acos(Math.max(-1,Math.min(1,(dx*ux+dy*uy)/Math.max(far,1e-5))))/Math.PI*ROUND,k=Math.min(ROUND-1,turn|0),t=turn-k,edge=shape[k]+(shape[k+1]-shape[k])*t
        inHair=1-step(edge+.04,edge+.11,e);firm=step(.93,1,edge/(most[k]+(most[k+1]-most[k])*t));free=1-inHair*(1-firm*step(.46,.54,e));hair=Math.max(1-step(edge,edge+.08,e),hair)
      }
      if((long||may)&&Y>hy){const z=(1-step(hang,hang+size*.1,Math.abs(dx)))*(1-step(size*1.9,size*2.3,dy)),m=z*Math.max(long,may);free*=1-z*Math.max(long,may*step(.2,.35,ofHair[bin[i]]));close=Math.max(close,z*long);hair=Math.max(hair,m);ok=Math.max(ok,m)}
      can[i]=Math.max(ok,inHair);hairy[i]=hair;sure[i]=far<size*.36?Math.hypot(X-fx,Y-fy)<deep*.75?3:2:only;arms[i]=near
      beside[i]=e>.62&&Y>hy&&free>.9?1:0
      loose[i]=Y<shoulder+tall*.12?2+free*(inside?1-step(-.02*tall,.02*tall,Y-shoulder):1)*(Y>shoulder?step(.03*tall,.05*tall,arm):1):1-Math.max(close,inHair*(1-firm))
    }
  }
  // rgba: the camera picture. pose, seg: the two outlines, 0 to 255. All three W x H. b: the body as `read` in
  // body.mjs tells it. wide: width of the picture by its height. Gives back the one outline, in numbers that may be given away.
  join(rgba,pose,seg,b,wide){
    const {body,hair,seat,dark,half,ofBody,ofHair,seatly,known,often,can,sure,arms,beside,lately,loose,hairy,mine,there,sum,count,rows,line,add,bin,linked,todo}=this
    for(let i=0,k=0;i<N;i++,k+=4)bin[i]=(rgba[k]>>4)<<8|(rgba[k+1]>>4)<<4|rgba[k+2]>>4
    this.place(b,wide,pose,seg)
    for(const m of [body,hair,seat]){m.all=0;for(let i=0;i<BINS;i++)m.all+=m.seen[i]*=.985}
    // A camera that turns itself down changes every colour. How light the rest of the room is tells by how much.
    let asked=0,saw=0,worn=0,own=0,usual=0,same=0,chair=0,room=0,points=0
    for(let i=0;i<N;i+=5)if(seg[i]<60&&pose[i]<8){room+=rgba[4*i]+2*rgba[4*i+1]+rgba[4*i+2];points++}
    room=points?room/points:this.room;const by=this.room/Math.max(1,room)/16,before=v=>Math.min(15,v*by|0)
    for(let i=0;i<N;i++){
      // The joints of a raised arm jump about. It counts as being where it was within the last second.
      const c=bin[i];if(arms[i]>1)lately[i]=30;else if(lately[i])lately[i]--
      if(sure[i]&&pose[i]>215){
        asked++;saw+=seg[i];if(sure[i]===1){worn++;own+=ofBody[c];usual+=often[c];const k=4*i;same+=often[before(rgba[k])<<8|before(rgba[k+1])<<4|before(rgba[k+2])]}
        if(seg[i]>150){if(sure[i]>1){hair.seen[c]++;hair.all++}if(sure[i]!==2){body.seen[c]++;body.all++}}
      }
      // A person to the second network alone, or where no body can be: that is a chair. Along an arm it may be a lost sleeve.
      if(seg[i]>110&&(pose[i]<45||can[i]<.1)&&!((arms[i]||lately[i])&&ofBody[c]>.3)){seat.seen[c]++;seat.all++;chair++}
      // Both networks may take the back of the chair for the guest. Black beside the neck, where neither hair nor clothes are, is a chair in sight.
      else if(beside[i]&&!sure[i]&&seg[i]>110&&pose[i]>110&&known[c]>.5&&ofHair[c]<.2&&ofBody[c]<.2)chair++
    }
    // A head that is somewhere else all at once, above clothes of other colours, is somebody else's. So is one above wholly other clothes,
    // as they are and as they would be in the light of a moment ago.
    // Where no chair has come into sight for a second, black hair is no longer suspected of being one. A chair that was
    // there may hide behind the guest for a quarter of a minute.
    this.bare=chair>60?Math.max(-400,this.bare-20):Math.min(40,this.bare+1);const doubt=1-step(10,40,this.bare)
    this.met++;if(usual>=worn*.25||this.met<10){this.odd=0;this.room=room}else this.odd=same<worn*.25?this.odd+1:0
    if(this.elsewhere&&own<worn*.55||this.odd>1)this.forget()
    for(const m of [body,hair,seat])spread(m.seen,m.near,half)
    for(let i=0;i<BINS;i++){
      const s=(seat.near[i]+dark[i]*doubt)/(seat.all+45000),f=body.near[i]/Math.max(1,body.all),h=hair.near[i]/Math.max(1,hair.all)
      often[i]=f>.03?1:0;ofBody[i]=body.near[i]<12?0:f/(f+s+.004);ofHair[i]=hair.near[i]<12?0:h/(h+s+.004);seatly[i]=step(.12,.3,s);known[i]=step(.02,.08,s)
    }
    // Whose colour it is, for the point and for what is around it.
    for(let i=0;i<N;i++)if(seg[i]<60)mine[i]=there[i]=0;else{mine[i]=Math.max(ofBody[bin[i]],hairy[i]*ofHair[bin[i]]);there[i]=1}
    around(mine,sum,rows,line);around(there,count,rows,line)
    for(let i=0;i<N;i++)add[i]=there[i]&&mine[i]>.3?step(.52,.74,sum[i]/count[i])*step(.3,.6,mine[i])*(1-.7*seatly[bin[i]]):0
    // Only what hangs together with the body is added.
    linked.fill(0);let n=0
    for(let i=0;i<N;i++)if(pose[i]>190&&can[i]>.5){linked[i]=1;todo[n++]=i}
    for(let t=0;t<n;t++){const i=todo[t],x=i%W;for(let k=0;k<4;k++){const j=k===0?x?i-1:-1:k===1?x<W-1?i+1:-1:k===2?i-W:i+W;if(j>=0&&j<N&&!linked[j]&&(add[j]>.35||pose[j]>110)){linked[j]=1;todo[n++]=j}}}
    // In the dark, or of a head at the lower edge, the second network may see nobody at all. Then it has nothing to say.
    const now=asked?step(.35,.7,saw/asked/255):0;this.trust=Math.min(now,this.trust+(now-this.trust)*.25)
    const out=new Uint8Array(N),much=need(b)*this.trust
    for(let i=0;i<N;i++){
      const s=seg[i];if(pose[i]<3&&s<60)continue
      // A lamp or a wall that is nobody to the second network goes, unless an arm is right there.
      let w=s;if(w<76){const x=i%W,up=i>=W,down=i<N-W;if(x){if(up)w=Math.max(w,seg[i-W-1]);if(down)w=Math.max(w,seg[i+W-1])}if(x<W-1){if(up)w=Math.max(w,seg[i-W+1]);if(down)w=Math.max(w,seg[i+W+1])}}
      if(sure[i]&&pose[i]>200)w=Math.max(w,76)
      const c=bin[i],f=loose[i],z=there[i]?sum[i]/count[i]:0
      // An arm that the joints and both networks are sure of is one in any colour.
      const cut=sure[i]===1&&arms[i]&&pose[i]>200&&s>150?0:Math.max((1-can[i])*(1-add[i]*(1-seatly[c])),there[i]?f>=2?(f-2)*(1-step(.3,.55,z)):f*(1-step(.05,.2,z)):0),stay=1-(there[i]?known[c]:1-can[i])*cut
      const v=Math.max(pose[i]*step(13,76,w)*stay,linked[i]?s*add[i]*stay:0)
      out[i]=pose[i]+(v-pose[i])*much
    }
    return out
  }
}
