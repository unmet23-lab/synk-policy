// 고양이와 손에 드는 빛. 방이 어두워지는 만큼 함께 낮아지고, 끝까지 등과 귀의 가장자리에 푸른 빛 한 줄은 남는다.
import {mix,smooth} from '../logic/base.mjs'
const set=(c,a,b,k,m=1)=>c.setRGB(mix(a[0],b[0],k)*m,mix(a[1],b[1],k)*m,mix(a[2],b[2],k)*m)
const day={
  screen:{key:[1.05,1.20,1.62],dir:[.88,.34,.30],lamp:[2.6,1.42,.58],sky:[.62,.53,.47],ground:[.36,.235,.165],lampAt:[-1.58,.59,-.44]},
  real:{key:[1.20,1.14,1.06],dir:[.38,.80,.46],lamp:[0,0,0],sky:[.72,.70,.68],ground:[.34,.30,.27],lampAt:[-2,1,-1]},   // 진짜 방의 빛은 모른다. 천장 등 하나로 본다
},night={key:[.135,.165,.240],lamp:[.0,.0,.0],sky:[.022,.026,.040],ground:[.003,.004,.007]}
export function light(u,kind,dark,cover=0){
  const a=day[kind],k=smooth(0,1,dark)*.35+dark*.65,m=1-cover*.93
  // 낮은 빛은 눈이 밝기를 비율로 느끼는 대로 내려간다
  const ease=1-Math.pow(1-k,1.7);u.uKeyDir.value.set(...a.dir).normalize();u.uLampAt.value.set(...a.lampAt)
  set(u.uKey.value,a.key,night.key,ease,m);set(u.uLamp.value,a.lamp,night.lamp,ease,m);set(u.uSky.value,a.sky,night.sky,ease,m);set(u.uGround.value,a.ground,night.ground,ease,m);u.uDark.value=dark
}
