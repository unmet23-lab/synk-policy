// 카메라 한 장에서 방의 빛을 읽는다: 밝기, 색온도, 빛이 오는 쪽, 결(노이즈). px는 RGBA 0~255
const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}
const tint=c=>{const l=Math.max(1e-4,c[0]*.2126+c[1]*.7152+c[2]*.0722);return c.map(v=>.42+.58*Math.min(2.4,v/l)).map((v,_,a)=>v/(a[0]*.2126+a[1]*.7152+a[2]*.0722))}
export function readLight(px,w,h,mask){
  const top=[0,0,0,0],low=[0,0,0,0],hot=[0,0,0,0],all=[];let sx=0,sy=0,sw=0,nz=0,nn=0
  const step=Math.max(1,Math.round(w/48))
  for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
    const i=(y*w+x)*4;if(mask&&mask.data[Math.min(mask.h-1,y*mask.h/h|0)*mask.w+Math.min(mask.w-1,x*mask.w/w|0)]>.4)continue
    const c=[lin(px[i]),lin(px[i+1]),lin(px[i+2])],l=c[0]*.2126+c[1]*.7152+c[2]*.0722,to=y<h*.55?top:low
    for(let k=0;k<3;k++)to[k]+=c[k];to[3]++;all.push([l,x/w-.5,.5-y/h,c])
    if(x+1<w){const d=Math.abs(px[i+1]-px[i+5]);if(d<9){nz+=d;nn++}}
  }
  if(!all.length)return {dir:[-.4,.8,.45],sky:[1,1,1],ground:[1,1,1],sun:[1,1,1],level:.5,contrast:.4,noise:.004}
  all.sort((a,b)=>b[0]-a[0]);const n=Math.max(1,all.length*.07|0),mean=all.reduce((s,a)=>s+a[0],0)/all.length
  for(const [l,x,y,c] of all.slice(0,n)){const k=l*l;sx+=x*k;sy+=y*k;sw+=k;for(let q=0;q<3;q++)hot[q]+=c[q]*k;hot[3]+=k}
  sx/=sw||1;sy/=sw||1;const hi=all[n>>1][0],contrast=Math.min(1,Math.max(0,(hi/(mean||1)-1.15)/3))
  let d=[sx*2.4,.72+Math.max(-.1,sy)*.7,.42];const m=Math.hypot(...d);d=d.map(v=>v/m)
  const avg=a=>a.slice(0,3).map(v=>v/(a[3]||1))
  return {dir:d,sky:tint(avg(top[3]?top:low)),ground:tint(avg(low[3]?low:top)).map(v=>v*.62),sun:tint(avg(hot)),level:Math.min(1.25,Math.max(.03,1.04*(mean/.55)**.86)),contrast,noise:Math.min(.03,(nn?nz/nn:0)/255*.8)}
}
