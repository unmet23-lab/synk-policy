// Every word a guest can see, and when. Signs stand in the sky behind the rider and are
// read from two metres away: a few syllables on each line, nothing more, and never one alone.
export const page={
  title:'눈길',
  about:['무릎을 굽혔다 펴면 설산이 열려요.','내 방에서 한국의 네 산을 타고 내려가요.'],
  open:'거울 켜기',
  safe:'카메라 화면은 이 기기에만 비치고 저장 전엔 남지 않아요.',
  waking:'거울을 켜는 중',
  save:'영상 저장',
  saving:'영상 만드는 중',
  saved:'저장했어요',
  again:'한 번 더',
  leave:'나가기',
}
export const signs={
  back:['두 걸음','뒤로'],
  stand:['세워 두고','두 걸음 뒤로'],
  whole:['발끝까지','보이게'],
  bend:['무릎을','굽혀요'],
  low:['몸을','낮춰요'],
  rise:['쭉 펴요!'],
  moak:['모악산'],
  jiri:['지리산'],
  seorak:['설악산'],
  halla:['한라산'],
  crouch:['굽혀요'],
  jump:['펴요!'],
  more:['한 번 더','굽혀요'],
  wings:['두 팔','활짝'],
  duck:['숙여요!'],
  under:['또 숙여요!'],
  deep:['깊이','굽혀요'],
  pose:['마지막','포즈!'],
}
// How long the guest was in the air, all flights together.
export const sky=s=>['하늘에',s.toFixed(1)+'초']
// From which beat to which one a sign stands there.
export const PLAN=[
  [1.7,5.6,'moak'],[8.4,11.1,'crouch'],[11.1,12.5,'jump'],[16.9,18.9,'more'],[18.9,20.5,'jump'],
  [26.2,29.2,'jiri'],[29.9,31.5,'crouch'],[31.5,32.6,'jump'],[33.4,36.4,'wings'],
  [44.7,46.6,'seorak'],[46.9,48.6,'duck'],[50.4,52.6,'under'],[53.6,55.1,'crouch'],[55.1,56.5,'jump'],
  [64.5,66.1,'halla'],[66.2,67.2,'crouch'],[67.2,68.5,'jump'],[71.8,74.9,'deep'],[74.9,76.5,'jump'],
  [77.4,79.8,'pose'],[80,81,3],[81,82,2],[82,83,1],
]
// What stands in the sky at this beat, or nothing.
export function cue(beat,s){
  const now=PLAN.find(([a,b])=>beat>=a&&beat<b);if(now)return typeof now[2]==='number'?[String(now[2])]:signs[now[2]]
  if(beat>=86&&beat<91)return sky(s.flown)
  // In the air the seconds are counted.
  return s.air!==null&&s.jump&&s.jump.kind!=='glide'&&beat<70&&s.time>.5?[s.time.toFixed(1)+'초']:null
}
export const trouble={
  denied:'카메라가 꺼져 있어요. 주소창의 카메라 표시를 눌러 켜 주세요.',
  missing:'카메라를 찾지 못했어요. 휴대폰으로 열어 보세요.',
  busy:'다른 앱이 카메라를 쓰고 있어요. 그 앱을 닫고 다시 눌러 주세요.',
  old:'이 기기에서는 거울이 켜지지 않아요. 다른 휴대폰이나 컴퓨터로 열어 보세요.',
  net:'인터넷 연결이 끊겼어요. 다시 눌러 주세요.',
  sound:'소리가 켜지지 않아요. 통화 중이면 먼저 마치고 다시 눌러 주세요.',
  inside:'여기에서는 카메라가 열리지 않아요. 크롬이나 사파리로 열어 주세요.',
}
