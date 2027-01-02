// The way across four mountains, laid out on the beats of one song. Where we are at
// every beat is fixed; how high and how well we fly is up to the guest.
import {clamp,ease,mix,ramp,last} from './view.mjs'
export const BPM=88.02,seconds=b=>b*60/BPM,beats=s=>s*BPM/60
// Beat 0 is the moment the wall falls. Behind each part: the light it is seen in.
export const PARTS=[{at:0,look:'moak',name:'모악산'},{at:24,look:'jiri',name:'지리산'},{at:44,look:'seorak',name:'설악산'},{at:64,look:'halla',name:'한라산'},{at:77,look:'crater'}]
export const HOME=92,GONE=97.5
// table: come down whenever you like, a longer flight for a better jump.
// gap: the other side is far away and everybody gets there.
export const JUMPS=[
  {at:12,kind:'table',long:[1.7,4],high:[1.1,5.6]},
  {at:20,kind:'gap',long:[6,6],high:[7,10]},
  {at:32,kind:'glide',long:[12,12],high:[4,7]},
  {at:56,kind:'table',long:[1.7,4],high:[1.3,7.2],flip:true},
  {at:68,kind:'table',long:[1.5,3],high:[1,4.2]},
  {at:76,kind:'gap',long:[8,8],high:[13,18]},
]
export const GATES=[{at:48.5,kind:'arch'},{at:52.5,kind:'bough'}]
export const START=24
// Metres a second at every beat, joined softly.
const PACE=[[0,0],[.5,1.5],[3,13],[6,15],[11,17],[16,16],[20,18],[26,17],[31,20],[44,21],[47,18],[55,19],[60,18],[64,17],[72,16],[76,17],[84,15],[88,13],[91.4,0],[120,0]]
const curve=(k,x)=>{if(x<=k[0][0])return k[0][1];for(let i=1;i<k.length;i++)if(x<=k[i][0])return mix(k[i-1][1],k[i][1],ease((x-k[i-1][0])/(k[i][0]-k[i-1][0])));return last(k)[1]}
export const pace=b=>b<0?0:curve(PACE,b)
const FINE=32,way=[START];for(let i=0;i<HOME*FINE;i++)way.push(way[i]+pace((i+.5)/FINE)*seconds(1/FINE))
export const where=b=>{const t=clamp(b,0,HOME)*FINE,i=Math.min(way.length-2,Math.floor(t));return mix(way[i],way[i+1],t-i)}
export const when=s=>{let a=0,b=way.length-1;while(b-a>1){const m=(a+b)>>1;way[m]<=s?a=m:b=m}return (a+clamp((s-way[a])/Math.max(1e-6,way[b]-way[a])))/FINE}

// The height of the ridge. A gentle way down, with a lip before every flight.
const SLOPE=[[0,0],[START+4,-.02],[where(3),-.15],[where(11),-.12],[where(20),-.10],[where(26),-.16],[where(31),-.05],[where(44),-.20],[where(48),-.12],[where(56),-.16],[where(64),-.12],[where(72),-.07],[where(76),-.05],[where(84),-.16],[where(90),-.02],[2000,0]]
const wave=s=>(Math.sin(s*.043)*.9+Math.sin(s*.101+1)*.34)*ramp(s,START+8,START+40)*(1-ramp(s,where(89),where(91.5)))
// Before the lip it rises, behind it the ground is gone.
function lip(j,s){
  const at=where(j.at),u=s-at
  if(j.kind==='table'){if(u<-11)return 0;if(u<0)return 1.35*ease((u+11)/11);if(u<2)return mix(1.35,-1.9,ease(u/2));return mix(-1.9,-6.4,ramp(u,2,44))}
  const end=where(j.at+j.long[0])-at,deep=j.kind==='glide'?70:46,fall=j.kind==='glide'?16:j.at>70?9:12
  if(u<-12)return 0;if(u<0)return 1.5*ease((u+12)/12);if(u<7)return mix(1.5,-deep,ease(u/7))
  if(u<end-34)return -deep;if(u<end-7)return mix(-deep,-fall+1.6,ramp(u,end-34,end-7));return -fall+1.6*(1-ramp(u,end-7,end+16))
}
const ROWS=8192,high=new Float32Array(ROWS)
{let y=0;for(let i=0;i<ROWS;i++){const s=i/4;y+=curve(SLOPE,s)/4;high[i]=y+wave(s)+JUMPS.reduce((h,j)=>h+lip(j,s),0)}}
export const ground=s=>{const t=clamp(s*4,0,ROWS-2),i=Math.floor(t);return mix(high[i],high[i+1],t-i)}
// Round and wide on Moaksan and Hallasan, a knife between the rocks of Seoraksan.
const BROAD=[[0,3.6,.030],[24,3.0,.055],[44,1.5,.20],[62,1.6,.18],[65,3.4,.032],[92,3.8,.028]]
const broad=b=>{for(let i=1;i<BROAD.length;i++)if(b<BROAD[i][0]){const p=BROAD[i-1],q=BROAD[i],t=ease((b-p[0])/(q[0]-p[0]));return [mix(p[1],q[1],t),mix(p[2],q[2],t)]}return last(BROAD).slice(1)}
// Four numbers for each quarter metre: height, how steep behind us, how wide the top is there, how steep it falls in front.
const row=i=>{const s=i/4,[wide,steep]=broad(when(s)),r=1-ramp(Math.abs(s-START),7,26),rocky=ramp(steep,.06,.18);return [high[i],steep,mix(wide*(1+Math.sin(s*.07)*.3+Math.sin(s*.023)*.22),10,r),mix(.09+rocky*.06,.015,r)]}
export function rows(){const out=new Float32Array(ROWS*4);for(let i=0;i<ROWS;i++)out.set(row(i),i*4);return out}
// The same hill the graphics chip draws, without its small bumps.
export function hill(s,z){const [y,steep,wide,fall]=row(clamp(Math.round(s*4),0,ROWS-1)),front=Math.max(z-.3,0),back=Math.max(-z-wide,0);return y-front*fall-front*front*.012-back*back*steep/(1+back*steep)}

// What stands beside the way. Always the same, so that the film shows the very same ride.
const rnd=(i,j)=>{const x=Math.sin(i*127.1+j*311.7+1.7)*43758.5453;return x-Math.floor(x)}
const WOODS={moak:{kinds:['pine','redpine','pine','oak','redpine'],tall:[6,12],gap:2.5},jiri:{kinds:['fir','oak','rime','fir','lee'],tall:[6,12],gap:2.6},seorak:{kinds:['needle','tower','blade','three','stairs','pine','pine'],tall:[10,26],gap:4.4},halla:{kinds:['rime','lee','dead','lump','rime'],tall:[4.5,9],gap:2.4},crater:{kinds:['rime','lump','lee'],tall:[3,6],gap:4.6}}
const ROCK=new Set(['needle','tower','blade','three','stairs'])
export const partAt=b=>last(PARTS,p=>b>=p.at)||PARTS[0]
// Over a gap there is only air.
const open=b=>JUMPS.some(j=>j.kind!=='table'&&b>j.at-.1&&b<j.at+j.long[0]-1.1)
export function things(spots){
  const list=[],shape=n=>{const p=spots[n];return {part:p,wide:p[2]*4096/(p[3]*2048)}},put=(kind,s,z,tall,more={})=>list.push({kind,s,z,tall,y:hill(s,z)-(more.sink??tall*.05),...shape(kind),shade:1,air:1,...more})
  const end=where(HOME)+130
  for(let s=START-30,i=0;s<end;i++){
    const b=when(s),w=WOODS[partAt(b).look],deep=rnd(i,2)**1.7;s+=w.gap*(.45+rnd(i,1)*1.2)
    if(open(b)||Math.abs(s-START)<9)continue
    const kind=w.kinds[Math.floor(rnd(i,3)*w.kinds.length)],rock=ROCK.has(kind),z=-((rock?9:4.6)+deep*(rock?54:38)),tall=mix(...w.tall,rnd(i,4))*(rock&&kind==='needle'?1.15:1)*(kind==='pine'&&w===WOODS.seorak?.5:1)
    if(JUMPS.some(j=>j.kind==='table'&&s>where(j.at)-6&&s<where(j.at)+22&&z>-9))continue
    put(kind,s,z,tall,{sink:rock?tall*.12:tall*.045,shade:.9+rnd(i,5)*.16})
  }
  // The hall of Geumsansa stands on Moaksan, the stone heaps on the way up Jirisan.
  put('hall',where(8.6),-27,17,{sink:.6,y:hill(where(8.6),-27)+4.6})
  for(const [b,z] of [[27.4,-3.6],[28.5,-4.4],[30.2,-3.8]])put('cairn',where(b),z,2.3,{sink:.12})
  for(const g of GATES){const s=where(g.at);g.kind==='arch'?put('arch',s,-.55,3.1,{sink:.25,gate:true}):put('bough',s+1.9,-.9,2.0,{sink:-1.72,gate:true,y:hill(s,-.9)+1.55})}
  return list.sort((a,b)=>a.s-b.s)
}
// Clouds below the flights: a floor of them that comes down with us, and a bank to land in.
// `from`, `to`: the beats between which they are there at all.
export function clouds(spots){
  const list=[],names=['cloud0','cloud1','cloud2','cloud3','cloud4','cloud5'],put=(i,s,z,y,wide,more)=>{const p=spots[names[i%6]];list.push({s,z,y,tall:wide/p[4],part:p.slice(0,4),wide:p[4],thick:.92,shade:1,...more})}
  JUMPS.filter(j=>j.kind!=='table').forEach((j,k)=>{
    const a=where(j.at),b=where(j.at+j.long[0]),y0=ground(a),y1=ground(b),n=j.kind==='glide'?150:90,r=(i,q)=>rnd(i+k*300,q),when={from:j.at-1.6,to:j.at+j.long[0]+1}
    for(let i=0;i<n;i++){
      const far=r(i,7)**2.3,z=3.5-far*190,s=mix(a+2,b+70+far*170,r(i,8))-far*24,t=clamp((s-a)/(b-a),0,1.25)
      put(i,s,z,mix(y0,y1,t)-mix(8,15,far)-r(i,9)*mix(3.4,9,far)-(j.at>70?4:0),mix(13,110,far)*(.8+r(i,10)*.5),when)
    }
    // Close below us there is no gap between them.
    for(let i=0;i<(j.kind==='glide'?46:26);i++){const s=mix(a+4,b+34,(i+r(i,17)*.9)/(j.kind==='glide'?46:26)),t=clamp((s-a)/(b-a),0,1.2);put(i+2,s,mix(-8,-36,r(i,18)),mix(y0,y1,t)-mix(9,14,r(i,19))-(j.at>70?4:0),mix(13,22,r(i,20)),{...when,shade:.96})}
    if(j.at<70)for(let i=0;i<16;i++)put(i,b-54+r(i,13)*62,mix(-15,2.6,r(i,14)),y1-8.5+r(i,15)*3.2,mix(15,26,r(i,16)),when)
  })
  // Beside the smaller jumps the valley lies full of them too, seen only from up there.
  JUMPS.filter(j=>j.kind==='table').forEach((j,k)=>{
    const a=where(j.at),y=ground(a),r=(i,q)=>rnd(i+k*300+1200,q)
    for(let i=0;i<54;i++){const far=r(i,1)**1.7;put(i,a-30+r(i,2)*(120+far*150),-(17+far*120),y-mix(15,24,far)-r(i,3)*5,mix(20,86,far)*(.8+r(i,4)*.5),{from:j.at-3,to:j.at+j.long[1]+2.6})}
  })
  return list.sort((a,b)=>a.s-b.s)
}
// Valley mist between the runs, always well below the eye.
export function wisps(spots){return Array.from({length:14},(_,i)=>{const p=spots['cloud'+i%6],far=rnd(i,12);return {x:rnd(i,11)*420,z:-(60+far*120),y:-(12+far*17),tall:(60+far*70)/p[4],part:p.slice(0,4),wide:p[4]}})}
// The white we fly through. While it is thick, one mountain takes the place of another.
const WHITE=[[22.4,23.5,24.4,26.2],[42.2,43.4,44.0,45.0],[62.8,63.8,64.2,65.4],[90.4,91.7,92.1,93.8]]
export const white=b=>Math.max(0,...WHITE.map(([a,c,d,e])=>b<a||b>e?0:Math.min(ramp(b,a,c),1-ramp(b,d,e))))
