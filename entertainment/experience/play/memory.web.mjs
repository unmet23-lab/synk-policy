// The best run of each work stays on this device, so the next one has something to beat.
const KEY='synk-exp-best'
const read=key=>{try{return JSON.parse(localStorage.getItem(key))}catch{return null}}
const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value))}catch{}}
// Returns what stood before, and whether this run is the new best.
export function best(id,value,less=false){
  const all=read(KEY)||{},before=all[id]
  const wins=Number.isFinite(value)&&(!Number.isFinite(before)||(less?value<before:value>before))
  if(wins){all[id]=value;save(KEY,all)}
  return {before:Number.isFinite(before)?before:null,wins}
}
// The path of that run, so it can be raced against.
export const keepRun=(id,track)=>save('synk-exp-run-'+id,track)
export const lastRun=id=>read('synk-exp-run-'+id)
