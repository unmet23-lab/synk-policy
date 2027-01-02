// The light of each mountain, measured on its photograph.
// map: which part of the photograph lies straight ahead, where its horizon is, and how much
// of it one unit of the view takes in.
const at=(side,up)=>{const a=side*Math.PI/180,b=up*Math.PI/180;return [Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b)]}
const mixed=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
// On the way from one light to another.
export function blend(a,b,t){
  if(t<=0||a===b)return a;if(t>=1)return b
  return {photo:a.photo,map:a.map,photo2:b.photo,map2:b.map,swap:t,sun:mixed(a.sun,b.sun,t),sunC:mixed(a.sunC,b.sunC,t),skyC:mixed(a.skyC,b.skyC,t),fogC:mixed(a.fogC,b.fogC,t),haze:a.haze+(b.haze-a.haze)*t,shine:(a.shine??1)+((b.shine??1)-(a.shine??1))*t,dark:(a.dark??.6)+((b.dark??.6)-(a.dark??.6))*t,fill:(a.fill??1.1)+((b.fill??1.1)-(a.fill??1.1))*t}
}
export const looks={
  moak:{photo:'moak',map:[.5,.66,.52],sun:at(66,17),sunC:[1.42,1.20,.92],skyC:[.20,.28,.43],fogC:[.50,.62,.78],haze:.0040,shine:.35},
  jiri:{photo:'jiri',map:[.52,.66,.52],sun:at(68,11),sunC:[1.75,1.00,.56],skyC:[.19,.21,.38],fogC:[.56,.42,.46],haze:.0040},
  seorak:{photo:'seorak',map:[.5,.66,.52],sun:at(72,30),sunC:[1.12,1.05,.92],skyC:[.12,.21,.41],fogC:[.30,.44,.66],haze:.0020,fill:1.55},
  halla:{photo:'halla',map:[.5,.66,.52],sun:at(70,9),sunC:[1.80,1.02,.60],skyC:[.16,.20,.36],fogC:[.42,.36,.46],haze:.0032},
  crater:{photo:'crater',map:[.5,.574,.50],sun:at(8,3),sunC:[.42,.22,.20],skyC:[.085,.095,.21],fogC:[.09,.08,.17],haze:.0030,dark:.25,fill:1.5},
}
