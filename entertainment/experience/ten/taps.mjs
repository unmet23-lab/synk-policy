// 문을 두드린 것을 센다. 기기마다 두드림을 알리는 차례가 다르다(2026-12-31 가상 아이폰에서 받은 기록).
//   보통               손가락을 뗌(pointerup), 눌림(click)
//   iOS 18 빠른 두 번   뗌, 뗌. 눌림은 하나도 오지 않는다
//   iOS 26 빠른 두 번   뗌, 눌림, 눌림. 둘째 손가락은 알려 주지 않는다
//   화면 읽기 도구       눌림만
// 그래서 뗌과 눌림을 짝짓고, 짝이 없는 것도 한 번으로 친다. 뗐는데 눌림이 오지 않으면 0.4초 뒤에 대신 두드린다.
//
// tap(쪽)   두드림 하나. 쓸 데가 있었으면 참을 돌려준다.
// twice()  아무 데도 쓰이지 않은 두드림에 1.2초 안에 하나가 더 이어졌다. 어디에 쓰인 두드림은 여기에 세지 않는다.
// busy()   지금 두드리기를 기다리는 자리인지. 그런 자리에서는 이어 두드려도 멈춤이 아니다.
export function taps({ tap, twice, busy = () => false, within = 1200, late = 400 }) {
  let ups = [], idle = -Infinity, timer = 0;
  const second = (t) => t - idle < within && !busy();
  const land = (u) => { if (u.done) return; u.done = true; if (second(u.t)) { idle = -Infinity; twice(); } else idle = tap(u.side) ? -Infinity : u.t; };
  return {
    // real이 거짓이면 끌었거나 오래 누른 것이다. 세지 않고, 눌림이 따라오면 기다리던 자리에만 쓴다.
    up(t, side, real = true) {
      const lone = ups.find((x) => x.real && !x.done), u = { t, side, real, done: false };
      clearTimeout(timer); if (lone) land(lone); // 앞의 것에 눌림이 오지 않은 채 또 뗐다. 둘 다 눌림이 오지 않을 두드림이다
      ups = [...ups.filter((x) => t - x.t < 900), u]; if (!real) return;
      if (lone || second(t)) land(u); else timer = setTimeout(() => land(u), late);
    },
    click(t, side) {
      let u = ups.shift(); while (u && t - u.t > 900) u = ups.shift();
      if (!u) land({ t, side }); else if (u.real) land(u); else if (busy()) tap(side);
    },
    key(t, side) { land({ t, side }); },
  };
}
