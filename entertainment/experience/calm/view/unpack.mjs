/** 굽는 대본이 묶은 배열을 푼다: [머리 길이][이름, 종류, 길이의 표][배열들] */
export function unpack(raw){
  const n=new DataView(raw).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n)).trim()),got={};let at=4+n
  const kinds={Float32Array,Uint32Array,Uint16Array,Int16Array,Uint8Array,Int8Array}
  for(const [name,kind,len] of head){got[name]=new kinds[kind](raw,at,len);at+=Math.ceil(len*kinds[kind].BYTES_PER_ELEMENT/4)*4}
  return got
}
