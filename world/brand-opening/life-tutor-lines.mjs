// Authored companion speech. Curriculum answers and scheduling stay in life-progress.
const LINES={
 yuzu:{
  library:'짧은 표현부터예요. 하나 골라 주세요, 저는 옆에 앉을게요.',
  cafe:'카페에 왔네요. 음료, 온도, 잔 수를 봐 주세요. 주문은 맡길게요.',
  intro:'표현부터 읽어 주세요. 언제 쓰는 말인지 알면 고르기도 쉬워요.',
  story:'누가, 어디서, 무엇을 원하는지 봐 주세요. 조금 있다가 물어볼게요.',
  question:'상황을 읽고 알맞은 말을 골라 주세요. 표현 도움도 있어요.',
  listen:'직원의 질문을 끝까지 들어 주세요. 대답도 부탁해요.',
  compose:'음료, 온도, 잔 수를 하나씩 골라 주세요. 다 고르면 문장을 같이 봐요.',
  success:'아이고, 상황에 딱 맞게 골랐네요. 이러니까 자꾸 부탁하게 돼요.',
  assisted:'도움을 보고 잘 골랐어요. 다음 장면도 맡길게요.',
  retry:'상황과 고른 말이 조금 다르네요. 표현 도움을 보고 다시 골라 주세요.',
  break:'우리 자리까지 잘 왔네요. 잠깐 앉아서 한 모금 마셔요.',
  complete:'참 잘했어요. 오늘 표현은 복습 일정에 있어요. 그때도 맡길게요.',
  review:'전에 만난 표현이에요. 이번에는 다른 상황에서 골라 주세요.',
  reviewDue:'돌아온 표현은 아래에 있어요. 새 장면에서도 맡길게요.',
  reviewNext:'돌아올 표현은 적어 뒀어요. 그동안 다음 레슨을 부탁해요.',
  reviewEmpty:'아직 돌아올 표현이 없네요. 레슨을 해 주면 여기에 모여요.',
  help:'헷갈린 표현을 골라 주세요. 다른 장면에서 다시 연습해요.',
  practice:'상황부터 읽고 알맞은 말을 골라 주세요. 끝나면 하던 자리로 가요.',
  practiceSuccess:'이번에는 딱 찾았네요. 하던 것도 마저 부탁해요.',
  practiceRetry:'아깝네요. 아래 설명을 보고, 한 번만 더 골라 주세요.',
  hint:'아래 설명을 먼저 읽어 주세요. 고르는 건 그다음에 맡길게요.'
 },
 noya:{
  library:'생활 한국어네. 짧은 말부터 골라 봐. 긴 건 나도 싫어.',
  cafe:'카페네. 음료랑 온도, 몇 잔인지 봐. 주문은 네가 해. 난 앉을래.',
  intro:'표현부터 읽어. 고르는 건 그다음이야. 누워서 봐도 돼.',
  story:'누가 어디서 뭘 원하는지 잘 봐 둬. 다시 읽기 귀찮거든.',
  question:'상황을 읽고 어울리는 말을 골라. 헷갈리면 표현 도움이 있어.',
  listen:'직원 말은 끝까지 들어. 난 눈 감고 같이 들을게.',
  compose:'음료랑 온도, 몇 잔인지 골라 봐. 다 고르면 문장이 돼.',
  success:'음, 딱 맞네. 그 말이면 돼.',
  assisted:'도움 보고 맞혔네. 그거면 됐어. 다음.',
  retry:'여기엔 안 어울리네. 표현 도움에 다 있으니까 다시 봐.',
  break:'따뜻한 자리네. 난 눈 좀 감을게, 넌 천천히 마셔.',
  complete:'다 했네. 헷갈린 말은 나중에 다시 나와. 이제 쉬어.',
  review:'아는 말인데 장면이 바뀌었네. 상황부터 읽어.',
  reviewDue:'돌아온 말들이 아래에 있어. 새 장면에서 다시 해 봐.',
  reviewNext:'아직이야. 돌아올 말은 적혀 있어. 기다리기 싫으면 다음 레슨 해.',
  reviewEmpty:'어머, 돌아올 말이 없네. 난 좋은데. 넌 레슨부터 해.',
  help:'헷갈린 표현을 골라. 다른 장면에서 다시 보면 돼.',
  practice:'헷갈린 말이네. 상황부터 읽고 골라. 끝나면 하던 자리로 가.',
  practiceSuccess:'음, 맞혔네. 됐어, 하던 자리로 가.',
  practiceRetry:'아니네. 아래 설명부터 읽고 다시 골라 봐.',
  hint:'아래에 설명이 있네. 읽어 봐. 읽어 주는 건 싫어.'
 },
 mongle:{
  library:'와! 이 말들 다 언제 쓰는 거야? 짧은 것부터 볼까? 나도 볼래!',
  cafe:'어! 카페다! 뭐 마실 거야? 따뜻한 거? 몇 잔? 나도 마실래!',
  intro:'이 말은 언제 써? 누구한테 써? 먼저 읽어 보자! 나도 볼래!',
  story:'어! 누가 왔어? 여기 어디야? 뭐 달래? 다음 장면도 보자!',
  question:'오! 이럴 땐 뭐라고 해? 알맞은 말을 골라 봐! 표현 도움도 있어!',
  listen:'잠깐! 직원이 뭐라고 물어볼까? 나도 들을래! 끝까지 듣고 골라 보자!',
  compose:'와! 주문은 우리가 해? 무슨 음료? 따뜻한 거? 몇 잔? 골라 봐!',
  success:'와! 상황에 딱 맞네? 뭐 보고 골랐어? 나도 따라 말해 볼래!',
  assisted:'오! 도움 보고 찾았어? 뭐라고 적혀 있었어? 다음 장면도 보자!',
  retry:'잠깐! 왜 그 말 골랐어? 상황이 뭐였지? 다시 볼까?',
  break:'어! 우리 자리야? 나 네 옆에 앉을래! 그거 무슨 맛이야?',
  complete:'와! 다 봤어? 뭐가 재밌었어? 헷갈린 말은 또 나온대! 나도 불러 줘!',
  review:'오! 전에 본 말이지? 그런데 장면이 다르네? 이번엔 뭐라고 할 거야?',
  reviewDue:'와! 아래에 말들이 돌아왔네? 어떤 장면이야? 나도 볼래!',
  reviewNext:'어! 돌아올 말들이 아직 안 왔어? 언제 올까? 그동안 다음 레슨 볼까?',
  reviewEmpty:'어! 여기 왜 비었어? 레슨 하면 말이 모인대! 지금 보러 갈까?',
  help:'뭐가 헷갈렸어? 이거야? 저거야? 골라 봐! 새 장면에서 또 보자!',
  practice:'오! 여기선 뭐라고 해? 상황에 뭐라고 적혀 있어? 읽고 골라 봐! 나도 읽어 볼래!',
  practiceSuccess:'와! 이번엔 맞았어? 뭐 보고 찾았어? 하던 자리로 가 보자!',
  practiceRetry:'잠깐! 다른 말인가 봐! 아래에 뭐라고 적혀 있어? 다시 골라 볼까?',
  hint:'어! 여기 뭐가 적혀 있어! 뭐래? 나도 읽어 볼래!'
 }
};
export function lifeTutorKind(state={}){
 if(state.listening)return 'listen';
 if(state.practiceCompleted)return 'practiceSuccess';
 if(state.hinting)return 'hint';
 if(state.feedback)return state.feedback.correct?(state.feedback.helped?'assisted':'success'):'retry';
 if(state.phase==='repair')return 'retry';
 if(state.phase==='response')return state.helped?'assisted':'success';
 if(state.phase==='choose')return state.compose?'compose':state.requiresHearing?'listen':'question';
 if(state.phase==='welcome')return 'cafe';
 if(['intro','story','break','complete','review','reviewDue','reviewNext','reviewEmpty'].includes(state.phase))return state.phase;
 if(state.phase==='questions')return 'question';
 return state.scope==='cafe'?'cafe':'library';
}
// 한 표현의 본문제와 복습 문제는 조건이 뒤집히기도 한다(봉투가 필요 없는 장면). 단서는 두 문제에 모두 있는 것만 짚는다.
const cues={
 'cafe-order':'어떤 음료 몇 잔인지', 'cafe-compose':'어떤 음료 몇 잔인지',
 'cafe-here':'안에서 마시는지, 가져가는지', 'cafe-takeout':'안에서 마시는지, 가져가는지',
 'cafe-preference':'친구가 원하는 음료와 온도를', 'cafe-soldout':'품절된 음료와 남은 음료를',
 'cafe-change':'바꾸려는 음료와 온도를', 'cafe-add':'몇 잔을 더하는지',
 'greet-hello':'누구를 처음 만났는지', 'greet-thanks':'어떤 도움을 받았는지', 'greet-name':'소개하는 사람의 이름을',
 'plans-time':'날짜와 시간을', 'plans-place':'만날 장소를', 'plans-delay':'도착이 늦어진다는 말을',
 'directions-right':'왼쪽과 오른쪽을', 'directions-beside':'장소 이름과 위치를', 'directions-where':'찾고 있는 장소를',
 'transit-alight':'지금과 다음 정류장을', 'transit-destination':'버스의 목적지를', 'transit-card':'카드를 어디에 대는지',
 'store-price':'어떤 물건의 가격인지', 'store-bag':'물건을 어디에 담는지', 'store-card':'계산하는 방법을'
};
export function lifeTutorLine(id,kind,state={}){
 const cue=cues[state.question?.expressionId];
 if(cue&&['retry','hint'].includes(kind))return id==='yuzu'?`${cue} 다시 봐 주세요. 찾을 수 있어요.`
  :id==='noya'?`음, ${cue} 다시 봐. 거기만 보면 돼.`
  :id==='mongle'?`잠깐! ${cue} 봤어? 다시 볼까? 나도 볼래!`:'';
 return LINES[id]?.[kind]||'';
}
export function lifeTutorExpression(lesson,question){return lesson?.expressions.find(e=>e.id===question?.expressionId)?.korean||lesson?.title||'생활 표현';}
export function lifeTutorDifficulties(snapshot,lessons,scope='life'){
 const byId=new Map(lessons.map(l=>[l.id,l]));
 return Object.values(snapshot?.reviews||{}).filter(r=>r.lapses>0&&(scope!=='cafe'||r.packId==='cafe')).sort((a,b)=>b.lastAt-a.lastAt||a.id.localeCompare(b.id)).flatMap(record=>{
  const lesson=byId.get(record.lessonId),question=lesson?.questions.find(q=>q.id===record.questionId);
  return question?.review?[{id:question.id,lessonId:lesson.id,title:lifeTutorExpression(lesson,question),lessonTitle:lesson.title}]:[];
 }).slice(0,12);
}
export function lifeTutorExercise(lesson,questionId){
 const original=lesson?.questions.find(q=>q.id===questionId||q.review.id===questionId),q=original?.review;
 if(!q||!q.choices.some(c=>c.id===q.answerId))return null;
 return {id:original.id,lessonId:lesson.id,title:lifeTutorExpression(lesson,original),prompt:q.prompt,context:q.context,choices:q.choices.map(c=>({...c})),answerId:q.answerId,explanation:q.explanation};
}
