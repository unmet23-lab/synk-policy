export const works=[
  {id:'ocean',at:'35%',name:'고래의 심장',todo:'바다에 들어가 고래를 기다려요.'},
  {id:'stage',at:'47%',name:'열 명의 나',todo:'날 눌러 봐. 바로 음악 튼다!'},
  {id:'climb',at:'57%',name:'친구야, 팔 좀 들어봐!',todo:'',pull:'끌어 올리기'},
  {id:'harbor',at:'48%',name:'내가 최종 보스였다',todo:'잠든 산을 건드려 보세요.'},
  {id:'river',at:'24%',name:'인간 물수제비',todo:'돌을 톡 누르면 한강 위로 튀어 나가요.'}
]
export const lessons={
  stage:{
    title:'네 박자 뒤, 첫 번째 춤',
    intro:'비토를 따라 5초씩 추면 뒤에 내가 한 명씩 늘어요. 열 명이 모이면 공연장에서 내 춤을 다 같이 춰요.',
    keys:[['팔 올리기','A 왼팔  /  D 오른팔'],['몸 기울이기','←  →'],['앉기와 뛰기','↓  /  스페이스']],
    touch:'두 엄지로 노란 점을 따라가 보세요.',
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
    intro:'산만 한 노야가 되어 18초 동안 항구의 건물 여섯 채를 내려치고 해일을 일으켜요. 세 번째마다 두 앞발이 함께 떨어져요.',
    keys:[['조준','←  →  또는 마우스'],['내리치기','클릭 또는 스페이스'],['파도','W 또는 ↓']],
    touch:'건물을 톡 누르세요. 아래 해일 버튼을 누르면 바다가 넘쳐요.',
    motion:'건물 쪽으로 몸을 기울여 잠깐 멈추면 저절로 내려쳐요. 무릎을 굽혔다 펴거나 두 팔을 넓게 벌리면 해일이 일어요.'
  },
  river:{
    title:'수면에 닿기 직전에 톡',
    intro:'발밑의 물이 금빛으로 달아오를 때 한 번씩 튕기세요. 세 번 연속 맞히면 공중제비를 돌아요. 햇살이 드는 다리 사이로 지나고 배는 피하세요.',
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
export const names={mongle:'몽글',yuzu:'유주',bito:'비토',solio:'솔리오',moru:'모루'}
export const says={
  climb:{
    start:'너 왜 이렇게 커? 나 올려 줄래?', left:'왼팔 좀 들어봐!', right:'오른팔 좀 들어봐!', lower:'팔 내렸다가 다시 들어!', now:'지금!', bow:'고개 숙여!',
    keep:'그대로!', early:'아직이야!', fly0:'날아간다!', fly1:'한 번 더!', fly2:'하늘 끝까지!',
    help:'두 팔 들어 받아 줘!', saved:'살았다!', slip:'앗, 흔들려!', again:'다시 해보자!',
    both:'마지막이야, 두 팔 다 들어!', top:'와, 우리 떴다!'
  },
  harbor:{
    call:{mongle:'나도 배 타도 돼?', yuzu:'자, 이리로 와요!', bito:'얼른 와, 타 줄게!', solio:'여기 1명 있습니다.', moru:'저기… 여기예요.'},
    thanks:{mongle:'이 배 빨라? 어디로 가?', yuzu:'자, 다치지 않게 가요.', bito:'내가 너 구하러 탄 거야!', solio:'2배로 안전해졌네요.', moru:'혹시 제가 무겁진 않죠?'}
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
    if(g.stage==='count')return [cam?'양발은 바닥에 두고 팔과 몸을 움직여요':touch?'두 엄지로 노란 장갑을 따라가요':'노랗게 켜지는 키를 박자에 맞춰 눌러요','']
    if(g.choosing)return [g.aim<0?ui.chooseDancer:hudText.again(g.aim+1),'']
    if(g.stage==='show')return [g.age>3.2&&g.age<9&&!g.swap?touch?'무대를 누르면 자리가 바뀌어요':'무대나 스페이스를 누르면 자리가 바뀌어요':'','']
    return [says.stage.moves[g.shown],'']
  }
  if(id==='climb'){
    // The friend says what he needs and the right key lights up. With a camera
    // there is no key to light, so the screen says what the body should do.
    const hold=g.floor==='crown'?g.combo/.7:undefined
    if(!cam)return ['','',hold]
    if(g.endangered||g.floor==='crown')return ['두 팔을 번쩍 들어요','',hold]
    if(g.waiting||g.headStart)return [g.bow<.82?'고개를 숙이거나 무릎을 살짝 굽혀요':'그대로 숙이고 있어요','',g.bow]
    if(g.slipping)return ['몸을 가만히 세워요','']
    if(g.ready)return [g.spent?'팔을 내렸다가 다시 들어요':(g.x>0?'오른':'왼')+'팔을 드는 순간, 친구가 뛰어요','']
    return ['','']
  }
  if(id==='harbor'){
    // Everything is said once. After that his eyes and the lit key are enough.
    if(g.stage==='raid'){
      if(cam)return ['건물 쪽으로 기울여 멈추면 내리치고, 무릎을 굽혔다 펴면 해일이 일어요','']
      return [g.tape.length||g.age<.5?'':touch?'건물을 톡 누르세요':'내리칠 건물을 고르세요','']
    }
    if(!g.hull||!g.incoming)return ['','']
    const known=g.chain>0
    if(g.incoming.kind==='wave')return [known&&g.impacts.some(h=>h.kind==='wave')?'':g.countdown<.62?hudText.now:cam?'무릎을 굽혔다 펴서 파도를 넘어요':'파도가 닿기 직전에 뛰어요','']
    return [known?'':cam?'몸을 기울여 노란 눈빛을 피하고, 초록 등으로 가요':'노란 눈빛을 피해 초록 등으로 가요','']
  }
  // The gold under his feet says when and the light between two piers says where.
  // Words only help until he has it, and after a press that came too soon.
  if(g.stage!=='run')return ['','']
  if(g.tooEarly)return ['조금 빨랐어요. 물이 금빛일 때 한 번만','']
  if(g.bestChain<3&&g.ready)return [hudText.now,'']
  if(g.past&&!g.jumps)return ['지난번의 내가 옆에서 함께 달려요','']
  if(!g.gates&&g.z>45&&g.z<130&&Math.abs(g.x-g.next.x)>g.next.span-1)return [cam?'몸을 기울여 햇살이 드는 다리 사이로':touch?'가려는 쪽을 톡, 햇살이 드는 다리 사이로':'← → 로 햇살이 드는 다리 사이로','']
  return [g.bestChain<3&&(g.vy<0||!g.jumps)?cam?ui.riverMotion:'발밑의 물이 금빛일 때 한 번':'','']
}

export const ui={
  // 끝 화면
  climbMore:'다시 오르기',
  climbFirst:'둘이 함께 구름 위까지 올랐어요.',
  climbBest:before=>`지난번 ${before.toFixed(1)}초보다 빨라졌어요.`,
  climbAgain:before=>`가장 빨랐던 건 ${before.toFixed(1)}초예요.`,
  replay:'날던 순간 보기',
  nextWork:'다음 작품',
  bestScore:before=>`가장 높았던 점수는 ${Math.round(before).toLocaleString('ko-KR')}점이에요.`,
  riverWin:'한강을 끝까지 건넜어요.',
  riverAgain:'발밑의 물이 금빛일 때 한 번만 누르세요.',
  riverMotion:'무릎을 살짝 굽혔다가 금빛이 보이면 펴요.',
  flyAgain:'다시 날기',
  safe:'항구가 멀쩡해요',
  noHits:'세 번은 내리쳐야 다음 장면이 열려요.',
  raidAgain:'다시 부수기',
  reveal:'지금부터 방금 당신이 한 공격에서 살아남으세요.',
  revealInfo:'배를 몰아 노란 눈빛을 피하고, 떠내려온 친구를 태워요.',
  face:'배에 오르기',
  survived:'“고마워, 한숨 잘게.” 노야가 다시 잠들었어요.',
  lostBoat:'최종 보스가 이겼어요',
  tryAgain:'공격은 아까와 똑같은 순서로 와요.',
  retry:'다시 피하기',
  newAttack:'새로 부수기',
  dare:'친구에게 보내기',
  dareText:'내가 부순 항구에서 살아남을 수 있어?',
  dareCopied:'주소를 복사했어요. 친구에게 붙여 넣어 보내세요.',
  dareFailed:'이 브라우저에서는 주소를 복사할 수 없어요.',
  dared:'친구가 공격을 보냈어요. 건드리면 시작돼요.',
  dareLost:'친구가 보낸 주소가 잘렸어요. 직접 부숴 보세요.',
  revealSent:'지금부터 친구가 한 공격에서 살아남으세요.',
  survivedSent:'친구의 공격을 끝까지 버텼어요.',
  lostSent:'친구의 공격에 졌어요',
  revenge:'나도 부숴서 보내기',
  dodgeSide:'옆으로 피하기',
  jumpWave:'파도 넘기',
  unsupported:'이 브라우저에서는 체험 화면을 열 수 없어요. 크롬이나 사파리 같은 최신 브라우저로 다시 열어 주세요.',
  reload:'다시 열기',
  contextLost:'입체 화면 연결이 끊겼어요. 다시 열어 주세요.',
  mute:'소리 끄기',
  unmute:'소리 켜기',
  soundError:'이 기기에서는 소리를 켤 수 없어요.',
  fullError:'이 브라우저는 전체 화면을 지원하지 않아요.',
  catalog:'작품 목록',
  canvasSuffix:' 체험 무대',
  opening:'장면을 열고 있어요',
  soon:'곧 시작해요',
  loadError:'장면을 불러오지 못했어요. 서버 연결을 확인해 주세요.',
  start:'시작하기',
  motionSettings:'카메라 다시 맞추기',
  motion:'몸으로 하기',
  cancelled:'촬영을 멈췄어요. 무대는 그대로예요.',
  resume:'이어 하기',
  restart:'처음부터',
  paused:'누르면 이어져요',
  disconnected:'카메라를 다시 연결해 주세요.',
  endBreath:'숨 고르기 마치기',
  breathe:'고래와 숨 고르기',
  diveAgain:'다시 잠수하기',
  waterRoom:'싱크 캄 물그릇 열기 ↗',
  encode:percent=>`영상 만드는 중  ${percent}%     취소`,
  retake:'한 동작 다시 추기',
  saveMovie:'영상 저장',
  filename:'SYNK-열명의나.',
  makeMovie:'15초 영상 만들기',
  ready:'영상이 준비됐어요. 영상 저장을 눌러 받으세요.',
  encodeError:'이 기기에서 영상을 만들지 못했어요. 최신 데스크톱 브라우저에서 다시 시도해 보세요.',
  chooseDancer:'다시 추고 싶은 나를 눌러요',
  toStage:'그대로 두기',
  endReplay:'다시 보기 끝내기',
  highlight:'함께 날던 장면',
  makeReel:'우리 영상 만들기',
  reelFile:'SYNK-함께날던장면.',
  runFile:'SYNK-한강물수제비.',
  reelError:'영상을 만들지 못했어요. 두 분이 날던 장면은 여기서 다시 볼 수 있어요.',
  points:'점',
  space:'스페이스',
  seconds:'초',
  nobody:'아직 태운 친구가 없어요',
  interrupted:'장면을 이어 가지 못했어요. 다시 열어 주세요.'
}

export const hudText={
  closer:'조금만 더 늦게',
  missed:'금빛일 때 톡!',
  rise:'금빛일 때 무릎을 펴요!',
  good:'좋아요',
  perfect:'딱 맞았어요!',
  gate:i=>['영동','성수','동호','한남','반포','동작','한강','원효'][i]+'대교 통과!',
  chain:'번 연속!',
  crash:'쿵!',
  rescue:who=>names[who]+' 탔다!',
  crew:'친구를 모두 태웠어요!',
  dodge:'피했다!',
  giant:{left:'왼팔 들기',right:'오른팔 들기',both:'두 팔 들기',bow:'숙이기'},
  jump:'뛰기',
  space:'스페이스',
  toLeft:'왼쪽으로',
  toRight:'오른쪽으로',
  hurdle:'파도 넘기',
  strike:'내리치기',
  wave:'해일',
  again:n=>`${n}번째 춤을 다시 춰요`,
  now:'지금!',
  lives:'배 ',
  saved:'     태운 친구 '
}

// 몸으로 하기: 세 걸음 밖에서 읽는 말이라 한 번에 한 가지만 말한다.
export const mirrorText={
  moves:{
    stage:'비토를 따라 춰요',
    climb:'내 팔이 거인의 팔이 돼요',
    harbor:'몸을 기울이고 앉았다 일어나요',
    river:'몸을 기울이고 앉았다 일어나요',
    ocean:'두 팔을 천천히 벌려요'
  },
  own:'카메라를 켜고 있어요. 영상은 이 기기 안에서만 쓰고 남기지 않아요.',
  none:'화면 앞에 서 주세요',
  near:'두 걸음 뒤로 가 주세요',
  far:'한 걸음 앞으로 와 주세요',
  side:'가운데로 와 주세요',
  apart:'조금 떨어져 서 주세요',
  whole:'어깨부터 발목까지 보이면 시작해요.',
  choose:['거인만 손을 들어요','둘 다 팔을 내렸다가 한 사람만 한 손을 어깨 위로 들어 주세요.'],
  giant:['노란 점이 뜬 사람이 거인이에요','팔을 내리고 친구는 키나 버튼을 잡아요.'],
  center:['좋아요, 그대로'],
  ready:'시작해요!',
  reading:'잘 보여요',
  idle:['카메라가 꺼졌어요','다시 켜면 이어서 할 수 있어요.'],
  blocked:['카메라를 열지 못했어요','주소창에서 카메라를 허용하고 다시 켜 주세요.'],
  missing:['카메라가 없어요','휴대폰을 카메라로 쓸 수 있어요.'],
  missingHere:['카메라가 없어요','카메라가 있는 기기에서 열어 주세요.'],
  waiting:['QR을 만들고 있어요'],
  phoneOff:['휴대폰 카메라가 꺼졌어요','휴대폰에서 다시 켜거나 새 QR을 찍어 주세요.'],
  qr:['휴대폰으로 찍어 주세요','같은 와이파이에 있으면 휴대폰이 카메라가 돼요.'],
  unavailable:['휴대폰과 이을 수 없어요','PC가 와이파이에 연결돼 있는지 봐 주세요.'],
  disconnected:['휴대폰과 연결이 끊겼어요','QR을 다시 찍으면 이어서 할 수 있어요.'],
  qrAlt:'휴대폰을 카메라로 쓰는 QR',
  phone:'휴대폰으로 찍기',
  here:'이 PC 카메라로',
  code:'새 QR 열기',
  again:'다시 켜기',
  resume:'이어 하기',
  center2:'자세 다시 맞추기',
  keys:'키로 하기',
  touch:'손으로 하기'
}
// 카메라가 된 휴대폰의 화면
export const phoneText={
  center2:mirrorText.center2,choose:mirrorText.choose,giant:mirrorText.giant,
  linking:['PC와 잇는 중이에요',''],
  before:['PC 옆에 세워 주세요','화면이 나를 보게 두고 카메라를 켜요.'],
  starting:['카메라를 켜고 있어요',''],
  none:['이 앞에 서 주세요',mirrorText.whole],
  near:['두 걸음 뒤로',mirrorText.whole],
  far:['한 걸음 앞으로',mirrorText.whole],
  side:['가운데로',mirrorText.whole],
  apart:[mirrorText.apart,mirrorText.whole],
  center:['그대로',''],
  ready:['좋아요!','이제 PC 화면을 보세요.'],
  idle:['카메라를 껐어요',''],
  blocked:['카메라를 열지 못했어요','주소창 옆 설정에서 카메라를 허용해 주세요.'],
  ended:['연결이 끝났어요','PC에서 새 QR을 열어 주세요.'],
  on:'카메라 켜기',flip:'카메라 바꾸기',off:'끄기',
  own:'영상은 이 휴대폰 안에서만 쓰고 몸의 움직임만 PC로 보내요.'
}

export const boatKeys=[[ui.dodgeSide,'← →'],[ui.jumpWave,hudText.space]]
export function playHelp(id,g){
  if(id==='harbor'&&g.stage==='boat')return {
    intro:ui.revealInfo,keys:boatKeys,
    motion:'몸을 기울여 방향을 바꾸고 무릎을 굽혔다 펴서 파도를 넘으세요.',
    touch:'방향 버튼으로 피하고 파도 넘기를 누르세요.'
  }
  if(id==='stage'&&g.stage==='show')return {
    intro:'',
    motion:'',touch:'',keys:null
  }
  if(id==='ocean'&&g.stage==='sky')return {
    intro:g.rest?'물결에 맞춰 천천히 눌렀다 떼요. 손을 쉬어도 고래가 숨을 이끌어 줘요.':'밤바다에 머물거나 고래와 함께 숨을 고를 수 있어요.',
    motion:'',touch:'',keys:null
  }
  return lessons[id]
}
