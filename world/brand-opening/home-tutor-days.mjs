import {lifeTutorExpression} from './life-tutor-lines.mjs';
import {getTutor} from './game-tutor-lines.mjs';
import {josa} from './kit/josa.mjs';
import {normalizeTutorId} from './tutor-choice.mjs';
export const homeDayKey=at=>new Date(at+9*3600000).toISOString().slice(0,10);
const activity=item=>Math.max(item.observedAt||0,item.guidedAt||0);

export function homeTutorDays(snapshot,lessons=[],now=Date.now()){
 const date=homeDayKey(now),catalog=new Map(lessons.flatMap(l=>l.questions.map(q=>[q.id,{lesson:l,question:q}])));
 const days=Object.entries(snapshot?.daily?.days||{}).filter(([key])=>/^\d{4}-\d{2}-\d{2}$/.test(key)&&key<=date).map(([key,day])=>{
  const byExpression=new Map();
  for(const [id,item]of Object.entries(day.items||{})){
   const source=catalog.get(id);if(!source||item.lessonId!==source.lesson.id||!activity(item)||activity(item)>now+60000)continue;
   const kind=item.guidedAt&&item.guidedAt>=(item.observedAt||0)?'guided':item.outcome;
   if(!['independent','assisted','retry','guided'].includes(kind))continue;
   const entry={id,lessonId:item.lessonId,expressionId:source.question.expressionId,title:lifeTutorExpression(source.lesson,source.question),kind,at:activity(item),guidedAt:item.guidedAt||0,observedAt:item.observedAt||0};
   // Only the latest guided event records who actually accompanied this practice.
   const guide=normalizeTutorId(item.tutorId);
   if(kind==='guided'&&getTutor(guide))entry.tutorId=guide;
   const prior=byExpression.get(entry.expressionId);if(!prior||entry.at>prior.at)byExpression.set(entry.expressionId,entry);
  }
  const items=[...byExpression.values()].sort((a,b)=>b.at-a.at||a.id.localeCompare(b.id)),latestAt=Math.max(0,...items.map(item=>item.at));
  return {date:key,items,count:items.length,latestAt,closedAt:day.closedAt||0,closed:!!items.length&&(day.closedAt||0)>=latestAt&&day.closedAt<=now+60000,
   independent:items.filter(i=>i.kind==='independent'),together:items.filter(i=>['assisted','guided'].includes(i.kind)),retry:items.filter(i=>i.kind==='retry')};
 }).filter(day=>day.count).sort((a,b)=>b.date.localeCompare(a.date));
 const today=days.find(day=>day.date===date)||{date,items:[],count:0,latestAt:0,closedAt:0,closed:false,independent:[],together:[],retry:[]};
 const previous=days.find(day=>day.date<date)||null;
 return {date,today,previous,when:previous?(Date.parse(date)-Date.parse(previous.date)===86400000?'어제':'지난번'):null};
}

export function homeTutorDayLine(id,day,{finished=false}={}){
 if(!day.count)return id==='yuzu'?'오늘은 아직 시작 전이네요. 첫 표현 하나만 부탁해요.':id==='noya'?'오늘은 아직 아무것도 안 했네. 나도야. 첫 표현만 봐.':'어! 아직 시작 전이야? 오늘 첫 표현이 뭐야? 나도 볼래!';
 if(finished)return id==='yuzu'?'오늘 만난 표현을 다 돌아봤네요. 정말 잘했어요, 이제 푹 쉬어요.':id==='noya'?'오늘 만난 말은 다 돌아봤네. 됐어, 이제 눈 좀 감아.':'와! 오늘 만난 말들 다 봤어! 뭐가 제일 좋았어? 내일은 뭐 볼 거야?';
 const own=day.independent.length,together=day.together.length,retry=day.retry.length;
 if(id==='yuzu'){
  const parts=[own&&`혼자 찾은 말 ${own}개`,together&&`같이 확인한 말 ${together}개`,retry&&`다시 볼 말 ${retry}개`].filter(Boolean);
  return `오늘은 ${parts.join(', ')||`표현 ${day.count}개`}예요. 잘했어요, 내일도 부탁해요.`;
 }
 if(id==='noya')return `오늘 표현 ${day.count}개를 봤네. ${own?'혼자 찾은 말도 있네. 괜찮네.':together?'같이 확인한 말도 있네. 그거면 됐어.':'헷갈린 말은 다음에 또 보면 돼.'}`;
 return `와! 오늘 표현 ${day.count}개를 만났어! ${own?'혼자 찾은 말도 있어! ':''}${together?'같이 확인한 말도 있어! ':''}${retry?'헷갈린 말은 뭐였어? 다음에 또 볼까?':'뭐가 제일 기억나? 나도 알려 줘!'}`;
}

export function homeTutorMemoryLine(id,memory){
 if(!memory)return '';
 // 받침에 맞춰 「안녕하세요.」를 · 「감사합니다.」를 · 「저는 몽글이에요.」를 — 끝 문장부호·낫표는 건너뛰고 앞 글자를 본다(kit/josa.mjs).
 const {when,title,kind}=memory,word=`「${title}」`,eul=josa(title,'을','를'),together=['guided','assisted'].includes(kind);
 const previous=kind==='guided'?getTutor(normalizeTutorId(memory.tutorId)):null;
 const partner=previous&&previous.id!==id?`${previous.name}${josa(previous.name,'과','와')} `:'';
 const yuzuHelp=previous?`${partner}함께 확인했어요`:'도움과 함께 확인했어요';
 const noyaHelp=previous?`${partner||'나랑 '}같이 봤지`:'도움과 함께 확인했지';
 const mongleHelp=previous?`${partner}같이 확인했지`:'도움과 함께 확인했지';
 if(memory.tryAlone)return id==='yuzu'?`${when} ${word}${eul} ${yuzuHelp}. 오늘은 혼자 골라 주세요. 구경할게요.`:id==='noya'?`${when} ${word}, ${noyaHelp}? 오늘은 혼자 먼저 골라 봐. 난 보고만 있을게.`:`${when} ${word}, ${mongleHelp}? 오늘은 네가 먼저 골라 볼래? 나도 할래!`;
 if(id==='yuzu')return `${when} ${word}${eul}${together?` ${yuzuHelp}`:kind==='independent'?' 혼자 찾았어요':' 다시 보기로 했어요'}. 오늘도 부탁해요.`;
 if(id==='noya')return `${when} ${word}, ${together?noyaHelp:kind==='independent'?'네가 혼자 찾았지':'다시 볼 말로 남겨 뒀지'}? 오늘도 이어서 해 봐. 난 누워서 볼게.`;
 return `${when} ${word}, ${together?mongleHelp:kind==='independent'?'혼자 찾아냈지':'다시 만나 보기로 했지'}? 오늘도 이어서 갈까? 다음엔 뭐야? 나도 갈래!`;
}
