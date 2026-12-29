import {lifeTutorExpression} from './life-tutor-lines.mjs';
import {homeDayKey,homeTutorDays,homeTutorMemoryLine} from './home-tutor-days.mjs';

// 「방금」의 창: 레슨 · 복습을 막 마치고 홈에 돌아온 사람으로 읽는 30분. 인사(homeTutorLine)와 돌아온 복습의 「방금 만난 말」(fresh)이 같은 창을 쓴다.
const JUST_NOW=30*60000;
// Recommendations read the existing owner-scoped progress; they never grade it.
export function homeTutorRecommendation({owner,summary,snapshot,lessons=[],practised=new Map(),now=Date.now()}={}){
 // 같은 주인의 요약이 읽지 못함 · 맞지 않음이면 기록 사본을 기다리지 않고 「내 계정」으로 안내한다 — 첫 세우기가 실패하면 사본이 오지 않는다.
 if(!summary||summary.owner!==owner||summary.status?.phase==='loading')return {kind:'loading'};
 if(['unreadable','conflict'].includes(summary.status?.phase)||summary.status?.rejected||summary.status?.code==='LIFE_PROGRESS_REJECTED')return {kind:'unavailable'};
 if(snapshot?.owner!==owner)return {kind:'loading'};
 if(summary.education?.status==='unavailable')return {kind:'conditions',command:'study',label:'학습 조건 바꾸기',reason:'지금 조건에 맞는 활동이 없어요. 시간이나 도움 방식을 바꿀 수 있어요.'};
 if(summary.education?.selected){const next=summary.education.selected;return {kind:summary.education.resume?'resume':'start',title:next.label||next.title,command:'learn',label:next.route==='review'?'나의 복습 시작':'맞춤 연습 시작',reason:summary.education.reason};}
 // 새 길 홈(Atlas 재설계 단계 4-3 — 단계4_계획 §20-5): 튜터는 세 줄의 단추가 열 줄을 따른다(위 selected). 줄이 없으면 진도로 따로 고르지 않는다 —
 // 확인 중이면 기다림, 그 밖(다 한 날 · 상한 날)은 마침이다. 조건에 걸려 줄이 모두 빈 날은 위 conditions가 먼저 받으므로,
 // 여기까지 오는 빈 날은 생활 레슨을 다 마쳤을 때뿐이다. 새 길을 열지 못한 날(failed)은 생활 진도의 다음 레슨으로 이끌고 생활 팩을 연다.
 if(summary.education?.today){
  const state=summary.education.today.state;
  if(state==='checking')return {kind:'loading'};
  if(state==='failed'&&summary.nextLesson)return {kind:summary.resume?'resume':'start',title:summary.nextLesson.title,command:'packs',label:'생활 팩 둘러보기'};
  return {kind:'complete',command:'packs',label:'생활 팩 둘러보기'};
 }
 const known=Object.values(snapshot.reviews||{}).flatMap(r=>{
  const lesson=lessons.find(l=>l.id===r.lessonId),q=lesson?.questions.find(q=>q.id===r.questionId&&q.review?.id===r.id);
  return q?[{...r,expressionId:q.expressionId,title:lifeTutorExpression(lesson,q),lessonTitle:lesson.title}]:[];
 });
 // 돌아온 복습: 새 길(atlasNext — 4-2, 단계4_계획 §19-1 ⑤)은 진도 요약에 넣은 판정(dueState · dueIds — 확인 중이면 없음), 지금 판은 진도의 dueAt.
 const dueIds=summary.dueState?new Set(Array.isArray(summary.dueIds)?summary.dueIds:[]):null,isBack=r=>dueIds?dueIds.has(r.id):r.dueAt<=now;
 const todayItems=snapshot.daily?.days?.[homeDayKey(now)]?.items||{};
 const practisedToday=r=>{
  const family=known.filter(k=>k.expressionId===r.expressionId).flatMap(k=>{const item=todayItems[k.questionId];return item?.lessonId===k.lessonId?[item]:[];});
  const guidedAt=Math.max(0,...family.map(item=>item.guidedAt<=now+60000?item.guidedAt||0:0));
  const wrongAt=Math.max(0,...family.map(item=>item.outcome==='retry'?item.observedAt||0:0));
  return guidedAt>0&&guidedAt>=wrongAt;
 };
 const days=homeTutorDays(snapshot,lessons,now),previous=days.previous?.items[0];
 const memory=previous?{...previous,when:days.when}:null;
 const returning=known.find(r=>r.questionId===previous?.id&&isBack(r)&&!practisedToday(r));
 if(returning&&['guided','assisted'].includes(previous.kind)&&!days.today.count){
  const run=snapshot.activeReview,firstPending=run?.ids.find(id=>!run.answers[id]);
  // 추천하는 표현이 판의 첫 남은 복습이고 그 도움 표시가 없거나 앞선 때의 것이면(새 길 — 진도 요약 helpExpired, 합친 끝 판 F3) 먼저 혼자.
  // 하던 판은 늘 이으므로 첫 남은 복습이 다른 문항이면 그 문항의 만료로 「네가 먼저」를 내지 않는다(끝 판 A1 — 4-2 앞과 같이 거짓). 지금 판 · 라이브의
  // 요약에는 helpExpired가 없어 4-2 앞 식 그대로다.
  return {kind:'recall',id:returning.questionId,title:returning.title,command:'review',label:'오늘의 복습 시작',memory:{...memory,tryAlone:!firstPending||firstPending===returning.id&&(!run.pendingHelp?.[returning.id]||summary.helpExpired===true)}};
 }
 const difficult=known.filter(r=>r.lapses>0&&r.streak===0&&practised.get(r.questionId)!==r.lastAt&&!practisedToday(r))
  .sort((a,b)=>Number(isBack(b))-Number(isBack(a))||b.lastAt-a.lastAt||a.id.localeCompare(b.id))[0];
 if(difficult)return {kind:'difficult',id:difficult.questionId,title:difficult.title,lessonTitle:difficult.lessonTitle,lastAt:difficult.lastAt,command:'practice',label:'이 표현 같이 연습',...(memory&&!days.today.count&&memory.id===difficult.questionId?{memory}:{})};
 // fresh: 돌아온 복습 가운데 30분 안에 답한 문제가 있다(레슨에서 틀린 말이 1분 뒤 돌아온 때) — 튜터가 「방금 만난 말」이라고 해도 되는 때만(끝 판 F2).
 // 오늘 기록만 보면 아침에 맞혀 둔 복습 문항이 저녁 레슨 직후 「방금」으로 읽힌다(끝 판 FA1).
 const back=known.filter(r=>isBack(r)&&!practisedToday(r));
 const metJustNow=r=>{const item=todayItems[r.questionId];return item?.lessonId===r.lessonId&&now-Math.max(item.observedAt||0,item.guidedAt||0)<JUST_NOW;};
 if(summary.dueCount&&back.length)return {kind:'review',command:'review',label:'오늘의 복습 열기',...(back.some(metJustNow)?{fresh:true}:{}),...(memory&&!days.today.count?{memory}:{})};
 if(summary.nextLesson)return {kind:summary.resume?'resume':'start',title:summary.nextLesson.title,command:'learn',label:summary.resume?'하던 학습 이어 하기':'오늘의 학습 시작',...(memory&&!days.today.count?{memory}:{})};
 return {kind:'complete',command:'packs',label:'생활 팩 둘러보기',...(memory&&!days.today.count?{memory}:{})};
}

// Keep immediate guided help available beside the selected activity, using the same owner and daily checks.
export function homeTutorPracticeRecommendation(input={}){
 // 새 길 홈(§20-5): 곁 단추 「헷갈린 표현 연습하기」를 두지 않는다 — 그 일은 복습 줄이 맡는다.
 if(input.summary?.education?.today)return null;
 const result=homeTutorRecommendation({...input,summary:input.summary?{...input.summary,education:null}:input.summary});
 return result.kind==='difficult'?result:null;
}

export function homeTutorLine(id,recommendation,{completed='',day=null}={}){
 const r=recommendation,expression=r.title?`「${r.title}」`:'';
 const lines={
  yuzu:{loading:'기록을 가져오는 중이에요. 잠깐만 기다려 주세요.',
   unavailable:'어라, 기록을 아직 못 읽었어요. 「내 계정」에서 저장 상태를 한번 봐 주세요.',
   conditions:'지금 조건에 맞는 연습이 없네요. 할 수 있는 활동을 다시 골라 주세요.',
   difficult:`어서 와요. ${expression}, 다시 볼 표현이에요. 이것부터 해 볼까요?`,
   review:'어서 와요. 오늘 복습할 표현이 돌아왔어요. 하나씩 맡길게요.',
   resume:`어서 와요. ${expression}, 하던 자리를 남겨 뒀어요. 마저 부탁해요.`,
   start:`어서 와요. 오늘은 ${expression}부터예요. 시작만 해 주세요, 박수는 제가 칠게요.`,
   complete:'세상에, 생활 팩을 모두 만났네요. 다시 가 보고 싶은 곳을 골라 주세요.'},
  noya:{loading:'기록 읽는 중이야. 눈 좀 감고 기다려.',
   unavailable:'어머, 기록이 안 열리네. 「내 계정」 눌러 봐. 난 안 일어나.',
   conditions:'지금 조건엔 맞는 연습이 없네. 시간이나 도움 방식을 바꿔 봐.',
   difficult:`왔네. 헷갈렸던 ${expression}부터 다시 봐. 난 여기 누워 있을게.`,
   review:'왔네. 전에 만난 말들이 돌아왔어. 복습부터 해.',
   resume:`왔네. ${expression}, 하던 자리에 내가 누워 있었어. 비킬 테니까 이어서 해.`,
   start:`어머, 왔네. 오늘은 ${expression}부터야. 난 빈 상자 안에서 볼게.`,
   complete:'생활 팩을 다 봤네. 괜찮네. 다음엔 어디 갈지 골라 봐.'},
  mongle:{loading:'오! 지금 기록이 오고 있네? 뭐라고 적혀 있을까? 나도 옆에서 기다릴래!',
   unavailable:'잠깐! 기록을 왜 못 읽었지? 어디 갔어? 「내 계정」 눌러 볼래?',
   conditions:'지금 조건에 맞는 연습이 없네? 시간을 바꿔 볼까? 도움 방식은 어때?',
   difficult:`어! 왔어? 전에 헷갈린 ${expression} 또 볼까? 어디가 어려웠어? 나도 볼래!`,
   review:'와! 왔어? 전에 만난 말들이 돌아왔네? 뭐부터 볼 거야? 나도 해 볼래!',
   resume:`오! 왔어? 하던 ${expression} 여기 있네? 이어서 할 거야? 다음엔 뭐가 나와?`,
   start:`왔어? 오늘은 뭐부터 할 거야? ${expression}부터 볼까? 나도 볼래!`,
   complete:'와! 생활 팩을 다 봤어? 어디가 제일 재미있었어? 나도 또 가 볼래!'}
 };
 if(['loading','unavailable','conditions'].includes(r.kind))return lines[id]?.[r.kind]||'';
 if(completed)return id==='yuzu'?'헷갈리던 말을 잘 찾았네요. 이 솜씨, 다음 표현에도 써 주세요.':id==='noya'?'헷갈리던 말인데 맞혔네. 그거면 됐어.':'와! 헷갈리던 말 맞혔어? 뭐 보고 찾았어? 다음엔 뭐 볼까?';
 if(day?.closed)return id==='yuzu'?'오늘 마무리까지 다 해 줬네요. 이제 푹 쉬어요, 오늘은 여기까지예요.':id==='noya'?'오늘 마무리까지 했네. 됐어, 이제 누워.':'와! 오늘 거 다 했어? 이제 뭐 할 거야? 나 옆에 있어도 돼?';
 if(r.memory)return homeTutorMemoryLine(id,r.memory);
 // 방금(30분 안) 레슨 · 복습을 하고 홈에 돌아온 사람에게 「왔구나」는 처음 온 사람 인사로 읽힌다(11-08 프론트 검수 A3 · B4) — 이어 가는 말로.
 // 돌아온 복습이 오늘 답한 말일 때만(r.fresh) 「방금 만난 말」, 지난 복습이 밀려 있으면 「전에 만난 말」로 잇는다(끝 판 F2).
 const justNow=Number.isFinite(day?.latestAt)&&day.latestAt>0&&Date.now()-day.latestAt<JUST_NOW;
 if(justNow){
  // 헷갈린 말은 그 말에 답한 때로 잰다. 방금 한 것이 다른 표현이면 「방금 헷갈린」이 아니다.
  const met=Number.isFinite(r.lastAt)&&Date.now()-r.lastAt>=JUST_NOW?'전에':'방금';
  const next={
   yuzu:{difficult:`${met} 헷갈린 ${expression}, 다시 꺼내 왔어요. 한 번만 더 해 볼까요?`,review:'방금 만난 표현이 새 장면으로 돌아왔어요. 온 김에 이것도 부탁해요.',reviewEarlier:'전에 만난 표현도 돌아와 있어요. 이것도 잘할 것 같은데요.',start:`솜씨가 참 좋네요. 다음은 ${expression}부터예요. 잘해서 자꾸 부탁하게 돼요.`},
   noya:{difficult:`${met} 헷갈린 ${expression}, 여기 있네. 이것만 다시 봐.`,review:'방금 만난 말이 돌아왔네. 장면만 바뀌었어. 해 봐.',reviewEarlier:'안 쉬어? 전에 만난 말들도 와 있어. 그럼 그거 해.',start:`또 해? 뭐, 그럼 다음은 ${expression}부터.`},
   mongle:{difficult:`잠깐! ${met} 헷갈린 ${expression}, 또 볼까? 어디가 헷갈렸어?`,review:'오! 방금 만난 말이 벌써 왔어? 이번엔 어떤 장면이야? 나도 구경할래!',reviewEarlier:'전에 만난 말들도 와 있네? 이건 기억나? 뭐부터 열어 볼까?',start:`오! 더 할 거야? 이번엔 ${expression}부터 볼까? 나도 끼워 줘!`}
  }[id]?.[r.kind==='review'&&!r.fresh?'reviewEarlier':r.kind];
  if(next)return next;
 }
 return lines[id]?.[r.kind]||'';
}
