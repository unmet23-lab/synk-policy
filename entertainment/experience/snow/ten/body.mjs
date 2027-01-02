// Reads one body from the pose network: where it stands, how tall it is and
// which part of the picture holds it. All numbers are parts of the picture.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>a+(b-a)*t
const HEAD=[0,2,5,7,8],LOW=[27,28,29,30,31,32],SIDE=[11,12,13,14,15,16,17,18,19,20,23,24,25,26,27,28,31,32]
const seen=(p,i)=>p[i]&&(p[i].visibility??1)>.35
// How sure the network is of all these joints: 1 where it sees them, 0 where it makes them up.
// A hand under the desk gets a place as well, somewhere on the floor.
const sure1=(p,...n)=>{const t=clamp((Math.min(...n.map(i=>p[i]?.visibility??1))-.3)/.25,0,1);return t*t*(3-2*t)}

// was: the body in the picture before this one, if there was one.
export function read(p,wide,was=null){
  if(!p?.length)return null
  const face=HEAD.map(i=>p[i]),eye=face.reduce((s,q)=>s+q.y,0)/face.length,hip=(p[23].y+p[24].y)/2,shoulder=(p[11].y+p[12].y)/2
  // Nobody's feet are above their hips. Of somebody whose face is at the lower edge the network sees no body at all,
  // and puts the feet next to the face.
  const low=Math.max(hip,...LOW.map(i=>p[i].y)),torso=Math.max(.02,hip-shoulder)
  // From eyes to soles is about 93 parts in 100 of a person, whatever they are doing with their arms.
  // Feet below the picture are only a guess. There the trunk takes over, little by little,
  // so nobody changes size when a shoe slips out of sight.
  const sure=LOW.some(i=>seen(p,i)),whole=sure&&low<.975,gone=sure?clamp((low-.975)/.12,0,1):1
  const stand=mix((low-eye)/.93,torso*3.45,gone),tall=Math.max(stand*.82,torso*3.1),feet=mix((p[27].x+p[28].x)/2,(p[23].x+p[24].x)/2,gone)
  // The face tells how large the head is. Somebody who sits close to the camera and looks away
  // loses the top of it: the network's outline ends at the brow. So the head is drawn in as well.
  const mid2=(a,b)=>[(p[a].x+p[b].x)/2,(p[a].y+p[b].y)/2],eyes=mid2(2,5),lips=mid2(9,10),ears=mid2(7,8),dx=(eyes[0]-lips[0])*wide,dy=eyes[1]-lips[1],deep=Math.hypot(dx,dy)||1e-4
  const skull=Math.max(tall*.1,Math.min(Math.max(deep*3.35,Math.hypot((p[7].x-p[8].x)*wide,p[7].y-p[8].y)*2.05),tall*.2),was?was.skull*Math.min(1,tall/was.tall)*.99:0)
  const crown=[...ears,ears[0]+dx/deep*skull*.2/wide,ears[1]+dy/deep*skull*.2]
  const xs=SIDE.filter(i=>p[i]).map(i=>p[i].x),pad=tall*.13/wide
  const l=Math.min(...xs)-pad,r=Math.max(...xs)+pad,left=clamp(l,0,1),right=clamp(r,0,1)
  // How much of somebody is out of the picture at one side only. With both shoulders out, it is all there is to see.
  // An arm may well be out, and close to the camera the hips are a guess: the head and the shoulders tell.
  const out=(a,b)=>Math.abs(Math.max(0,-a)-Math.max(0,b-1))/(b-a),far=(a,b,air)=>out(Math.min(a,b)-tall*air/wide,Math.max(a,b)+tall*air/wide)
  const mid=(p[11].x+p[12].x+p[23].x+p[24].x)/4,aside=gone<1&&(mid<.06||mid>.94)||far(ears[0],ears[0],.073)>.12||far(p[11].x,p[12].x,.05)>.3
  const up=Math.min(eye-tall*.17,eyes[1]-skull*.72,...[15,16,19,20].map(i=>p[i].y-tall*.05)),top=clamp(up,0,1),bottom=clamp((sure?low:1)+tall*.1,0,1)
  const fore=(e,w)=>tall*.04*sure1(p,e,w),hand=(w,i)=>[p[w].x,p[w].y,p[i].x+(p[i].x-p[w].x)*.35,p[i].y+(p[i].y-p[w].y)*.35]
  return {
    // full: standing upright, soles to hair. torn: how much of the feet the lower edge of
    // the picture takes away.
    x:feet,y:eye+.93*stand,eye,tall,full:Math.max(stand,torso*3.45)*1.03,whole,torn:sure?clamp((low-.975)/.1,0,1):1,top:eye-tall*.1,chin:Math.max(eye+tall*.02,lips[1]+(lips[1]-eye)*.72),
    box:[left,top,Math.max(.02,right-left),Math.max(.02,bottom-top)],
    // Half out of the picture at one side: good enough for the mirror, not to be remembered.
    half:aside,
    ends:[[p[29].x,p[29].y,p[31].x,p[31].y],[p[30].x,p[30].y,p[32].x,p[32].y],hand(15,19),hand(16,20),...[[13,15],[14,16],[11,13],[12,14]].map(([a,b])=>[p[a].x,p[a].y,p[b].x,p[b].y]),crown],
    thick:[gone<1?tall*.036:0,gone<1?tall*.036:0,tall*.026*sure1(p,15,19),tall*.026*sure1(p,16,20),fore(13,15),fore(14,16),fore(11,13),fore(12,14),skull*.48],skull,
    // Both wrists clearly above the eyes. The smaller of the two decides.
    raised:Math.min(eye-p[15].y,eye-p[16].y)/tall,
    // Down the trunk and up the head, and how far around the two there is nothing but body.
    core:[...mid2(11,12),...mid2(23,24),...lips,crown[2],crown[3]],held:[tall*.12,skull*.6],
    joints:p,
  }
}

// The floor climbs toward the horizon: the further away, the higher the feet and
// the shorter the person. Walking back once is enough to learn how this room does it.
export class Floor {
  constructor(){this.seen=[];this.far=.42;this.rise=.62}
  add(b){
    if(!b?.whole)return
    const s=this.seen;if(s.length&&Math.abs(s[s.length-1][0]-b.tall)<.004)return
    s.push([b.tall,b.y]);if(s.length>90)s.shift()
    const n=s.length,mx=s.reduce((a,v)=>a+v[0],0)/n,my=s.reduce((a,v)=>a+v[1],0)/n
    let xx=0,xy=0;for(const [x,y] of s){xx+=(x-mx)**2;xy+=(x-mx)*(y-my)}
    // Enough difference in distance to believe the slope; otherwise only its height is learned.
    const trust=clamp(xx/n/.0016,0,1),slope=clamp(xx?xy/xx:.62,.25,1.05)
    this.rise=.62+(slope-.62)*trust;this.far=my-this.rise*mx
  }
  // Where the feet of somebody this tall touch the floor.
  foot(tall){return this.far+this.rise*tall}
}
