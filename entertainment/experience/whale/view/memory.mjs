// 고래가 기억하는 노래. 언제 어떤 높이였는지만 이 기기에 적어 둔다. 소리와 목소리의 크기는 담지 않고, 밖으로 보내지도 않는다.
const sung=n=>n.map(([t,hz,k],i)=>[t,hz,k??(i?i===n.length-1?.3:.7:.5)])      // 다시 부를 때의 세기는 고래가 정한다
const kept=new WeakSet()      // 이미 이 기기에 적힌 가락. 도로 적지 않아야 그사이 다른 창에서 새로 부른 가락이 남는다
export const recall=()=>{try{const n=JSON.parse(localStorage.whaleSong||'null');if(!Array.isArray(n)||n.length<2||!n.every(k=>Array.isArray(k)&&k.length>1&&k.every(Number.isFinite)))return null;const s=sung(n);kept.add(s);return s}catch{return null}}
export const remember=song=>{if(kept.has(song))return;try{localStorage.whaleSong=JSON.stringify(song.map(([t,hz])=>[+t.toFixed(3),+hz.toFixed(1)]));kept.add(song)}catch{/* 적어 둘 수 없는 창 */}}
