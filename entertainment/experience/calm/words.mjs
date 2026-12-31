// 화면에 나오는 말은 여기에만 둔다.
export const ko={
  headset:'바닥이 넓은 쪽을 보고 한 번 눌러 주세요',
  phone:'한 번 눌러 방을 비춰 주세요',
  aim:'고양이가 누울 바닥을 눌러 주세요',
  chest:'휴대폰을 가슴에 얹어 보세요',
  camera:'다시 눌러 카메라를 허락해 주세요',
  tilt:'앱을 닫고 다시 열어 움직임을 허락해 주세요',
  space:'설정에서 방 정보 보기를 허락해 주세요',
  failed:'다시 한 번 눌러 주세요',
  none:'다른 기기에서 열어 주세요',
}
export const en={
  headset:'Look toward open floor space and tap once',
  phone:'Tap once and point your phone at the room',
  aim:'Tap the floor where the cat can lie down',
  chest:'Rest your phone on your chest',
  camera:'Please tap again and allow the camera',
  tilt:'Close the app, reopen it, and allow motion',
  space:'Please allow room access in Settings',
  failed:'Please tap once more',
  none:'Please open this on another device',
}
export const words=/^ko/i.test(globalThis.navigator?.language||'ko')?ko:en
