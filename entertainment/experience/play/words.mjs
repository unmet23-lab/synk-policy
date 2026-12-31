export const works=[
  {id:'ocean',name:'고래의 심장',short:'고래의 심장',label:'SYNK CALM  /  01',note:'잠시 멈추면 물고기들이 다가와요.',action:'바다에 들어가기'},
  {id:'stage',name:'열 명의 나',short:'열 명의 나',label:'PERFORMANCE  /  02',note:'네 박자를 세고 추면 내가 한 명씩 늘어나요.',action:'무대에 서기'},
  {id:'climb',name:'친구야, 팔 좀 들어봐',short:'친구야, 팔 좀 들어봐',label:'TWO PLAYERS  /  03',note:'옆사람이 팔로 길을 열면 그 위를 달려요.',action:'둘이 시작하기'},
  {id:'harbor',name:'내가 최종 보스였다',short:'내가 최종 보스였다',label:'REPLAY  /  04',note:'괴물이 되어 18초 동안 항구를 부숴 보세요.',action:'항구 습격하기'},
  {id:'river',name:'인간 물수제비',short:'인간 물수제비',label:'HAN RIVER  /  05',note:'수면에 닿기 직전, 한 번씩 튕겨 강을 건너요.',action:'강으로 출발'}
]
export const lessons={
  stage:{
    title:'네 박자 뒤, 첫 번째 춤',
    intro:'비토가 옆에서 먼저 추니 따라 해도 되고 마음대로 춰도 돼요. 5초씩 출 때마다 무대에 내가 남고 바로 다음 차례가 이어져요. 열 명을 채우면 자리를 골라 다시 출 수 있어요.',
    keys:[['팔 올리기','A 왼팔  /  D 오른팔'],['몸 기울이기','←  →'],['앉기와 뛰기','↓  /  스페이스']],
    touch:'한 손가락씩 화면 왼쪽과 오른쪽을 위아래로 움직여 보세요.',
    motion:'팔과 다리, 몸을 기울이는 방향까지 따라 해요. 양발은 바닥에 두세요.'
  },
  climb:{
    title:'손바닥에서 하나, 둘, 셋!',
    intro:'몽글이 어깨까지 오면 거인이 고개를 숙여 길을 열어요. 손바닥에서 둘이 박자를 맞춰 뛰면 섬까지 날아가요.',
    keys:[['거인','A 왼팔  /  S 숙이기  /  D 오른팔'],['몽글 이동','←  →'],['몽글 뛰기','스페이스 또는 ↑']],
    touch:'왼쪽 세 버튼은 거인, 오른쪽 세 버튼은 몽글이 써요.',
    motion:'거인은 팔을 들어 태우고 고개나 무릎을 굽혀 길을 열어요. 몸을 흔들면 몽글이 미끄러져요. 다른 한 명은 방향키와 스페이스로 몽글을 움직여요.'
  },
  harbor:{
    title:'항구를 부숴 보세요',
    intro:'괴물이 되어 18초 동안 여섯 기지를 내려치고 해일을 일으키세요. 내리치기 세 번째마다 두 곳을 동시에 덮쳐요.',
    keys:[['조준','←  →  또는 마우스'],['내리치기','클릭 또는 스페이스'],['파도','W 또는 ↓']],
    touch:'기지 쪽을 톡 누르세요. 아래 파도 버튼으로 해일을 일으킬 수 있어요.',
    motion:'몸을 기울여 목표에 잠깐 멈추면 자동으로 내려쳐요. 무릎을 굽혔다 펴거나 두 팔을 넓게 벌리면 해일이 일어요.'
  },
  river:{
    title:'수면에 닿기 직전에 톡',
    intro:'물에 닿기 직전에 한 번씩 튕기세요. 세 번 연속 맞히면 공중제비를 돌아요. 다리의 두 화살표 사이를 지나고 배를 피하세요.',
    keys:[['방향 바꾸기','←  →  또는 마우스'],['튕기기','클릭 또는 스페이스']],
    touch:'가려는 쪽을 톡 누르세요. 손가락을 밀어 방향만 바꿀 수도 있어요.',
    motion:'몸을 좌우로 기울여 방향을 바꾸고, 물에 닿기 직전 무릎을 굽혔다 펴세요. 양발은 바닥에 두세요.'
  },
  ocean:{
    title:'먼저, 가만히',
    intro:'가만히 기다려 물고기들이 모이면 고래를 불러 보세요. 가까이 다가온 고래와 눈을 맞추고 수면 위로 함께 올라갑니다.',
    keys:[['물살 일으키기','마우스 움직이기'],['고래 부르기','꾹 누르기 또는 스페이스']],
    touch:'손끝으로 물길을 만들고, 화면을 꾹 눌러 고래를 맞으세요.',
    motion:'잠시 멈춰 물고기를 모은 뒤, 천천히 양팔을 벌려 고래를 부르고 가까워지면 팔을 내리세요.'
  }
}
// What the friends say out loud. assets/voice-*.mp3 speaks the same lines
// (art/voice.mjs), so change a line here and bake it again.
export const names={mongle:'몽글',yuzu:'유주',bito:'비토',solio:'솔리오',moru:'모루',noya:'노야'}
export const says={
  climb:{
    start:'너 왜 이렇게 커? 나 올려 줄래?', left:'왼팔 좀 들어봐!', right:'오른팔 좀 들어봐!', lower:'팔 내렸다가 다시 들어!', now:'지금!', bow:'고개 숙여!',
    keep:'그대로!', early:'아직이야!', fly0:'날아간다!', fly1:'한 번 더!', fly2:'하늘 끝까지!',
    help:'두 팔 들어 받아 줘!', saved:'살았다!', slip:'앗, 흔들려!', again:'다시 해보자!',
    both:'마지막이야, 두 팔 다 들어!', top:'와, 등이 떠오른다. 달까지 갈까?'
  },
  harbor:{
    call:{mongle:'나도 배 타도 돼?', yuzu:'자, 이리로 와요!', bito:'얼른 와, 타 줄게!', solio:'여기 1명 있습니다.', moru:'저기… 여기예요.', noya:'태우고 가.'},
    thanks:{mongle:'이 배 빨라? 어디로 가?', yuzu:'자, 다치지 않게 가요.', bito:'내가 너 구하러 탄 거야!', solio:'2배로 안전해졌네요.', moru:'혹시 제가 무겁진 않죠?', noya:'고마워, 한숨 잘게.'}
  },
  stage:{
    count:'내가 제일 잘 추니까 잘 봐!',
    moves:[
      '두 팔 들고 좌우로 크게 흔들어!',
      '몸을 왼쪽 오른쪽 기울여 봐.',
      '나처럼 한 팔씩 번갈아 올려.',
      '무릎 굽히고 낮게 박자 타 봐.',
      '한쪽 팔만 옆으로 길게 뻗어.',
      '반대쪽 팔로 바꿔 뻗어, 쉽지?',
      '어깨만 작게 으쓱거리는 거야.',
      '머리 위로 두 손 들고 무릎 튕겨.',
      '두 팔 벌려 비행기처럼 기울여.',
      '맘대로 추다 멋진 자세로 멈춰!'
    ],
    retake:'이번엔 나만큼 멋지게 춰 봐.',
    done:'열 명 다 멋지네, 내 덕분이지?'
  }
}
export const playNames=['첫 걸음','손에서 손으로','하늘의 불빛']
export function coaching(id,g,cam,touch){
  const hold=cam?'양팔을 벌려 보세요':touch?'화면을 꾹 눌러 보세요':'화면이나 스페이스를 꾹 눌러 보세요'
  if(id==='ocean'){
    if(g.rest){
      if(g.rest.step==='wait')return ['고래와 숨을 골라요','가만히 물소리를 듣거나, 천천히 눌렀다 떼 보세요']
      return [g.rest.rising?'편안히 들이쉬고':'천천히 내쉬어요','']
    }
    if(g.stage==='shoal')return g.wake>.34?['물고기들이 길을 내요','가만히 기다리면 돌아와요']:['잠시 가만히 있어 보세요','']
    if(g.stage==='call')return [hold,'멀리서 고래가 대답해요',g.held/.94]
    if(g.stage==='meet'){
      if(!g.released)return [cam?'팔을 편히 내리세요':'누른 손을 가만히 떼 보세요','']
      if(g.near<1)return ['','']
      return ['함께 수면 위로',hold,g.held/.94]
    }
    return ['','']
  }
  if(id==='stage'){
    if(g.stage==='count')return [g.retake?'이 자리만 다시 춰요':'박자를 따라 준비하세요',cam?'양발을 바닥에 두고 팔과 몸을 움직여요':touch?'양손으로 화면 양쪽을 쓸어 보세요':'A와 D로 팔을 들어 보세요']
    if(g.stage==='show')return ['','']
    return [says.stage.moves[g.shown],cam?'':touch?'양손으로 위아래로 쓸어요':'A D  팔 들기     ← →  기울이기     ↓  앉기     스페이스  뛰기',1-g.timeLeft/5]
  }
  if(id==='climb'){
    const side=g.x>0?'오른':'왼'
    const lift=cam||touch?side+'팔':(g.x>0?'D':'A')+'로 '+side+'팔'
    const jump=touch?'뛰기':'스페이스'
    if(g.giggle>0)return ['이런, 너무 빨리 들었어요','몽글이 반대편 어깨에 닿을 때까지 숙여요']
    if(g.waiting||g.headStart)return g.bow<.82?[cam?'고개를 숙이거나 무릎을 살짝 굽히세요':touch?'숙여 버튼을 꾹 누르세요':'거인이 S를 꾹 눌러 길을 열어요','',g.bow]:['지금 건너요!',touch?'오른쪽 어깨까지 숙여야 해요':'몽글이 오른쪽 어깨에 닿을 때까지 그대로']
    if(g.slipping)return [g.x>0?'왼쪽으로 한 걸음!':'오른쪽으로 한 걸음!','']
    if(g.window)return ['지금 뛰어!',(g.round===1?'왼쪽':'오른쪽')+'으로 '+jump,1-(g.t-g.lastLift[g.handSide<0?0:1])/.32]
    if(g.floor==='crown')return [cam?'두 팔을 올려요':touch?'왼팔과 오른팔을 같이 눌러요':'A와 D를 함께 누르세요','',g.combo/.7]
    if(!g.round&&!g.key&&g.x>1.47&&g.floor)return ['머리 위로 다시 와 줘!','거인이 숙이면 양어깨 사이를 건너요']
    if(g.floor==='pier'&&!g.round&&g.x<0)return ['왼손 위로 점프하세요',touch?'오른쪽으로 이동하면서 뛰기를 톡':'→ 를 누른 채 스페이스']
    if(g.endangered)return [cam?'두 팔을 올려요':touch?'왼팔과 오른팔을 함께 눌러요':'A와 D를 같이 누르면 받아 줘요','',Math.min(g.left,g.right)/.61]
    if(!g.floor)return [g.boost?g.round===2?'머리 위에서 멈춰요':g.round===1?'왼쪽으로 계속!':'오른쪽으로 계속!':'','']
    if(g.floor==='body'&&Math.abs(g.x)>4.43){
      if(g.round===0&&!g.key&&g.x<0)return ['오른손까지 달려요','가운데 빛을 먼저 챙기세요']
      if(g.round===1&&g.key&&g.x>0)return ['왼손까지 가세요','']
      if(g.round===1&&!g.key&&g.x<0)return ['오른손에서 다시 뛰어요','머리 위의 빛을 챙겨야 해요']
      if(g.round===2&&!g.key&&g.x>0)return ['왼손으로 건너가세요','']
      if((g.x>0?g.right:g.left)>.69&&g.t-g.lastLift[g.x>0?1:0]>.32)return [side+'팔을 내려서 다시 준비해요','들어 올릴 때 함께 뛰세요']
      const direction=g.round===1?'왼쪽':'오른쪽'
      return [lift+'을 들 때 같이 뛰어요',direction+'으로 이동하며 '+jump]
    }
    if(g.round===0)return [g.key?'오른손 끝으로 가 신호를 맞춰요':'오른쪽으로 달려요',touch?'':'거인은 A와 D로 팔을 들어요']
    if(g.round===1)return [g.key?'왼손에서 왼쪽 섬으로':'오른손에 올라 머리 위의 빛을 잡아요',g.floor==='pier'?'왼쪽으로 내려가세요':'오른손에서 왼쪽으로 날아가세요']
    return ['왼손에서 머리 위로 날아가세요','정수리에서 멈춰요']
  }
  if(id==='harbor'){
    if(g.stage==='raid'){
      const action=cam?'기울여 멈추면 내리치고 무릎 펴거나 두 팔 벌리면 해일':touch?'목표를 톡 눌러 내리치고 파도 버튼으로 해일을 일으켜요':'기지 위를 클릭하거나 방향키와 스페이스를 누르세요'
      return [g.cooldown>0?'다음 공격을 준비해요':g.nextKind==='fork'?'이번에는 두 곳을 동시에':g.buildings.size===6?'여섯 곳을 모두 무너뜨렸어요':'불이 켜진 기지를 겨누세요',action,1-g.cooldown/1.68]
    }
    if(!g.hull)return ['배가 물에 잠겼어요','']
    if(!g.incoming)return ['마지막 공격까지 버텼어요','']
    const wave=g.incoming.kind==='wave'
    return [g.countdown>1.18?'초록 등 뗏목으로 가서 친구를 태워요':wave?g.countdown<.59?'지금 뛰어요!':'파도를 넘을 준비!':'붉은 물길에서 벗어나세요',cam?'몸을 기울여 피하고 무릎을 굽혔다 펴 파도를 넘으세요':touch?'좌우로 피해 뗏목에서 친구를 태우고 푸른 파도는 뛰어넘어요':'← → 피하기   스페이스 파도 넘기   초록 등 뗏목 친구 태우기',1-g.countdown/1.18]
  }
  if(g.stamp>=0&&(g.contact??g.t)+g.toWater-g.stamp>.21)return ['조금 빨랐어요','다음엔 노란 선에 맞춰 한 번만']
  const warn=g.ready
  return [warn?hudText.now:g.vy>0?'':'물에 닿기 직전에 한 번',cam?'몸을 기울여 방향 바꾸고 무릎을 펴 튕기세요':touch?'가려는 쪽을 톡 누르세요':'← →  방향     스페이스 또는 클릭  튕기기',1-g.toWater/1.2]
}

export const ui={
  people:'명',
  unsupported:'이 브라우저에서는 체험 화면을 열 수 없어요. 크롬이나 사파리 같은 최신 브라우저로 다시 열어 주세요.',
  reload:'다시 열기',
  contextLost:'입체 화면 연결이 끊겼어요. 다시 열어 주세요.',
  mute:'소리 끄기',
  unmute:'소리 켜기',
  soundError:'이 기기에서는 소리를 켤 수 없어요.',
  fullError:'이 브라우저는 전체 화면을 지원하지 않아요.',
  first:'첫 작품',
  catalog:'작품 목록',
  canvasSuffix:' 체험 무대',
  loadError:'장면을 불러오지 못했어요. 서버 연결을 확인해 주세요.',
  dance:'춤 시작하기',
  start:'시작하기',
  motionSettings:'동작 인식 설정',
  motion:'몸으로 하기',
  stageHelp:'이 무대에서 자리를 골라 춤 하나를 다시 찍을 수 있어요.',
  boatHelp:'붉은 물길은 옆으로 피하고 푸른 파도는 뛰어넘으세요.',
  cancelled:'촬영을 멈췄어요. 무대는 그대로예요.',
  exit:'목록으로',
  resume:'이어 하기',
  restart:'처음부터',
  leave:'작품을 나갈까요?',
  paused:'잠시 멈췄어요',
  willLose:'지금 진행 중인 판과 저장하지 않은 동작은 사라져요.',
  lost:'동작을 기다리고 있어요',
  lostInfo:'진행은 멈춰 두었어요. 어깨부터 발목까지 보이게 서거나 키와 터치로 이어 가세요.',
  realign:'동작 다시 맞추기',
  autoStart:'잠시 후 시작해요',
  reconnect:'카메라 다시 연결하기',
  reconnectInfo:'카메라가 꺼져서 잠시 멈췄어요. 다시 연결하거나 키와 터치로 이어 가세요.',
  found:'자세가 잡혔어요',
  continuing:'잠시 그대로 서세요. 곧 이어서 시작해요.',
  manual:'키와 터치로 계속',
  disconnected:'카메라를 다시 연결해 주세요.',
  welcomeBack:'다시 돌아오면 계속해요',
  endBreath:'숨 고르기 마치기',
  breathe:'고래와 숨 고르기',
  diveAgain:'다시 잠수하기',
  waterRoom:'싱크 캄 물그릇 열기 ↗',
  encode:percent=>`영상 만드는 중  ${percent}%     취소`,
  formation:'대형 바꾸기',
  allDance:'함께 추기',
  canon:'한 명씩 이어 추기',
  retake:'한 명 다시 찍기',
  saveMovie:'영상 저장',
  priorMovie:'이전 영상 저장',
  filename:'SYNK-열명의나.',
  remake:'새 영상 만들기',
  makeMovie:'15초 영상 만들기',
  ready:'영상이 준비됐어요. 영상 저장을 눌러 받으세요.',
  encodeError:'이 기기에서 영상을 만들지 못했어요. 최신 데스크톱 브라우저에서 다시 시도해 보세요.',
  chooseDancer:'어느 춤을 바꿀까요?',
  keepNine:'처음 춘 순서로 골라 주세요. 나머지 아홉 명은 그대로 남아요.',
  toStage:'무대로 돌아가기',
  stageName:'열 명의 나',
  endReplay:'다시 보기 끝내기',
  highlight:'함께 날던 장면',
  makeReel:'우리 영상 만들기',
  reelFile:'SYNK-함께날던장면.',
  reelError:'영상을 만들지 못했어요. 두 분이 날던 장면은 여기서 다시 볼 수 있어요.',
  challenge:'같은 항구에서 겨룰까요?',
  challengeInfo:'번의 공격이 같은 순서로 덮쳐 와요. 붉은 물길과 푸른 파도를 피해 초록 등 뗏목으로 가서 친구를 태워요.',
  sail:'보트 출발',
  sailMotion:'몸으로 출발',
  back:'돌아가기',
  record:'이번 기록 ',
  points:'점',
  dodge:'피하기',
  jumpWave:'파도 넘기',
  space:'스페이스',
  reveal:'지금부터 방금 당신이 한 공격에서 살아남으세요.',
  attackInfo:'번의 공격이 같은 순서로 나를 덮쳐 와요. 붉은 물길은 피하고 푸른 파도는 뛰어넘어 초록 등 뗏목으로 가서 친구를 태워요.',
  face:'내 공격 피하기',
  pass:'친구에게 넘기기',
  next:'친구가 만든 파도를 넘어 보세요',
  nextInfo:'앞사람이 공격한 순서대로 붉은 물길과 푸른 파도가 덮쳐 와요. 초록 등 뗏목으로 가서 친구를 태워요.',
  newRaid:'공격 다시 만들기',
  secondPlayer:'두 번째 사람',
  menu:'목록',
  secondScene:'두 번째 장면',
  dodgeSide:'옆으로 피하기',
  lit:'두 사람이 함께 밝혔어요',
  swap:'가장 높이 날았던 순간을 기억해 보세요. 이번에는 서로 자리를 바꿔 볼까요?',
  elapsed:'함께 쓴 시간',
  seconds:'초',
  joint:'호흡 맞춘 점프',
  streak:'회 연속',
  catches:'친구가 받아 준 횟수',
  times:'회',
  replay:'함께 날던 장면 보기',
  again:'한 번 더',
  riverWin:'한강 끝까지 날았어요',
  flew:'미터를 날았어요',
  riverNext:'마지막 다리까지 건넜어요. 다음은 전 구간 연속 튕기기에 도전해 보세요.',
  riverAgain:'물에 닿기 직전 흰 선이 노랗게 바뀌면 한 번만 누르세요.',
  score:'점수',
  chain:'최장 연속',
  count:'번',
  precise:'딱 맞춘 횟수',
  gates:'통과한 다리',
  flyAgain:'다시 날기',
  safe:'항구가 무사해요',
  noHits:'공격이 세 번 이상 있어야 다음 장면을 열 수 있어요. 여섯 기지를 차례로 노려 보세요.',
  attacks:'내 공격',
  raidAgain:'항구 다시 습격하기',
  survived:'내가 한 공격에서 살아남았어요',
  lostBoat:'최종 보스가 이겼어요',
  compare:'같은 공격을 친구에게 넘겨 누가 더 많이 태우는지 겨뤄 보세요.',
  tryAgain:'처음과 똑같은 순간에 똑같은 공격이 와요. 이번엔 먼저 피해 볼까요?',
  bases:'무너뜨린 기지',
  saved:'태운 친구',
  nobody:'아직 태운 친구가 없어요',
  near:'아슬아슬하게 피한 횟수',
  best:'같은 공격 최고 점수',
  retry:'같은 공격 다시 피하기',
  newAttack:'새 공격 만들기',
  interrupted:'장면을 이어 가지 못했어요. 다시 열어 주세요.'
}

export const hudText={
  closer:'한 박자만 더 가까이',
  good:'좋아요',
  perfect:'딱 맞았어요',
  gate:'다리 통과   +240',
  chain:'연속!  더 높이',
  tickle:'앗, 간지러워!',
  together:'둘이서 ',
  streak:'연속!',
  launch:'같이 날았다!',
  catch:'두 팔로 잡았어요',
  tryJump:'이번엔 같이 뛰어요',
  key:'빛을 잡았어요',
  star:'성공!',
  crash:'충돌!',
  rescue:Object.assign(who=>names[who]+' 탑승!',{toString:()=>'구조 성공'}),
  saveMe:'잡아 줘!',
  slipping:'앗, 흔들려!',
  raiseLeft:'왼팔!',
  raiseRight:'오른팔!',
  duck:'고개 숙여!',
  crew:'여섯 친구를 모두 태웠어요!',
  dodge:'피했어요',
  left:'왼팔',
  bow:'숙여',
  right:'오른팔',
  jump:'뛰기',
  hurdle:'파도 넘기',
  wave:'파도',
  count:'준비   ',
  beat:(number,beat)=>`${number}번째 춤     ${beat}박`,
  stage:'명의 무대',
  now:'지금!',
  base:'기지 ',
  attacks:' / 6     공격 ',
  times:'회      ',
  seconds:'초',
  lives:'남은 기회 ',
  saved:'     태운 친구 ',
  chainLives:'연속       기회 '
}

export const cameraText={
  qrAlt:'휴대폰 카메라 연결 QR',
  scan:'같은 와이파이에 연결한 휴대폰으로 3분 안에 QR을 찍으세요. 연결이 차단되면 PC 카메라를 쓰세요.',
  waiting:'휴대폰과 연결할 준비를 하고 있어요.',
  unavailable:'휴대폰에 연결할 수 없어요. 와이파이를 확인하거나 PC 카메라를 쓰세요.',
  disconnected:'화면 연결이 끝났어요. 다시 연결해 주세요.',
  starting:'카메라가 열리면 어깨부터 발목까지 보이게 물러서 주세요.',
  permission:'한 사람이 어깨부터 발목까지 보이게 서세요. 영상은 카메라가 있는 기기에서만 처리하고 보관하지 않아요.',
  ready:'몸으로 시작하기',
  arm:'자리로 가서 시작하기',
  here:'이 기기 카메라',
  center:'자세 다시 맞추기',
  again:'새 QR 열기',
  pair:'휴대폰 연결',
  turnOff:'끄고 키 또는 터치로',
  manual:'키 또는 터치로',
  move:'몸으로 움직여 보세요',
  motion:'동작 인식',
  privacy:'영상 없이 움직임만 전달돼요',
  optional:'카메라는 선택 사항이에요'
}

export const boatKeys=[[ui.dodgeSide,'← →'],[ui.jumpWave,ui.space]]
export function playHelp(id,g){
  if(id==='harbor'&&g.stage==='boat')return {
    intro:ui.boatHelp,keys:boatKeys,
    motion:'몸을 기울여 방향을 바꾸고 무릎을 굽혔다 펴서 파도를 넘으세요.',
    touch:'방향 버튼으로 피하고 파도 넘기를 누르세요.'
  }
  if(id==='stage'&&g.stage==='show')return {
    intro:ui.stageHelp,
    motion:'',touch:'',keys:null
  }
  if(id==='ocean'&&g.stage==='sky')return {
    intro:g.rest?'물결에 맞춰 천천히 눌렀다 떼요. 손을 쉬어도 고래가 숨을 이끌어 줘요.':'밤바다에 머물거나 고래와 함께 숨을 고를 수 있어요.',
    motion:'',touch:'',keys:null
  }
  return lessons[id]
}
