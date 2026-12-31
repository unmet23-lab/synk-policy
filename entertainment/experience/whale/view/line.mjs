// 말 한 줄을 적는다. 자리가 좁으면 문장이 끝나는 곳에서 먼저 줄을 바꾼다.
export const parts=text=>text.split('. ').map((s,i,a)=>i<a.length-1?s+'.':s)
export const write=(el,text)=>el.replaceChildren(...parts(text).flatMap((s,i)=>{const b=document.createElement('b');b.textContent=s;return i?[' ',b]:[b]}))
