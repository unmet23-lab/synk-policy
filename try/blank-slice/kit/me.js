// 게임이 SYNK의 상자(/assets/me/me.js, 원본 experiences/play-common/me)와 만나는 곳. 게임마다 다르게 세지 않게 한 벌로 쓴다.
// 다른 앱에서 고르신 소리와 움직임으로 열리고, 여기서 하신 일은 합계로만 적는다. 상자를 못 받았거나 막혀 있으면 모두 조용히 지나가고 게임은 지금처럼 열린다.
//
//   const me = meet('order');
//   me.hear(stored)        처음 소리를 켤까. stored는 이 게임에 적어 두신 것(고르신 적이 없으면 null)
//   me.sound(on)           소리 단추를 누르셨다
//   me.calm()              움직임을 줄여 두셨나. 기기 설정과 함께 본다
//   me.fold()              설명을 늘 넘기시는 분인가. 참이면 첫 설명을 접어 두고, 펴 보실 단추는 남긴다
//   me.hand()              스스로 고르시던 빠르기('slow' 'fast' 또는 null). 그 단추를 골라만 두고 시작은 누르시게 한다
//   me.handed(el, back)    그렇게 골라 둔 까닭과 「원래대로」를 el 뒤에 세운다. 누르시면 back을 부른다. 돌려준 함수는 손수 고르셨을 때 그 줄을 거둔다
//   me.mode('easy')        느긋한 쪽(easy)이나 어려운 쪽(hard)을 스스로 고르셨다. 처음부터 골라져 있던 것은 적지 않는다
//   me.skip() me.read()    설명을 넘기셨다, 끝까지 보셨다
//   me.begin(what)         판을 시작했다. what은 코스나 곡의 이름. 같은 것이면 다시 하기, 다른 것이면 새것으로 센다
//   me.answer(ms, expect, { things, right, help })  고르시기까지 걸린 시간과 이 문항의 보통 시간. 답 하나에 한 번만 부른다. 시간을 재지 않는 게임은 비워 둔다. things는 문항에 붙은 공통 말 번호(conceptIds)이고 right는 맞았는지, help는 답을 알려 주거나 짚어 준 뒤였는지다. 도움을 보고 맞히신 말은 놓치신 말에서 빼지 않는다
//   me.within(ms, limit, …) 정해진 시간 안에 고르는 게임. 주어진 시간의 여섯 할을 보통으로 본다. 나머지는 answer와 같다
//   me.room()              답할 시간에 곱할 값. 천천히 답하시는 분께만 1보다 크다
//   me.missed(items, of)   다른 놀이나 LEVEL에서 놓치신 말이 든 첫 항목. of(항목)은 그 항목의 공통 말 번호들이다. 없으면 null
//   me.help()              힌트, 다시 듣기, 글로 보기를 여셨다
//   me.done() me.quit()    판을 끝까지 마쳤다, 중간에 나가셨다. 판이 열려 있는 채로 창을 닫으시면 저절로 나가신 것으로 센다
export function meet(app, win = globalThis) {
  let me = null, open = false, gone = false, last;
  const did = (act, more) => { me?.did({ act, ...more }); };
  // 판 도중에 다른 분이 로그인하셨으면 앞 분이 하시던 판이다. 새 판을 여시기 전까지 답도 도움도 끝도 적지 않는다(gone)
  const mine = () => { if (me?.meet?.() === true) { gone = open; open = false; last = undefined; } return !gone; };
  const close = (act) => { if (mine() && open) { open = false; did(act); } };
  // 뒤로 가기로 돌아오실 수 있게 창이 잠든 것(persisted)은 아직 나가신 것이 아니다. 돌아오시면 하시던 판을 잇고, 이 탭에서 같은 놀이를 새로 여시면 그때 나가신 것으로 센다
  // 두고 가신 판은 놀이마다 따로, 누구의 판인지와 함께 적는다. 한 탭에서 여러 놀이를 두고 가시거나 다른 분이 이어 쓰셔도 섞이지 않는다
  const LEFT = `synk.play.left.${app}`, left = () => { try { const was = win.sessionStorage.getItem(LEFT); win.sessionStorage.removeItem(LEFT); return was; } catch { return null; /* 저장이 막힌 창 */ } };
  const who = () => { try { return `@${JSON.parse(win.localStorage.getItem('synk.me.v1')).who ?? ''}`; } catch { return '@'; } };
  // 상자보다 먼저 귀를 대야 나가신 것까지 담아 마지막으로 보낸다
  win.addEventListener?.('pagehide', (e) => { if (!e?.persisted) close('quit'); else if (mine() && open) try { win.sessionStorage.setItem(LEFT, who()); } catch { /* 저장이 막힌 창 */ } }, true);
  win.addEventListener?.('pageshow', (e) => { if (e?.persisted) left(); });
  me = win.SynkMe?.start(app) ?? null;
  if (left() === who()) did('quit');
  const answer = (ms, expect, { things = [], right, help } = {}) => {
    if (!mine()) return;
    // 말이 여럿 붙은 문항도 답은 한 번이다. 둘째 말부터는 말 대장에만 적힌다
    const [first, ...rest] = things.map((thing) => ({ thing, result: right ? 'right' : 'wrong', ...(help && { help: 1 }) }));
    did('answer', { ...(ms > 0 && expect > 0 && { ms, expect }), ...first }); for (const one of rest) did('word', one);
  };
  return {
    hear(stored = null) { if (stored !== null) me?.tell({ sound: stored }); return me?.quiet() ? false : stored ?? true; },
    sound: (on) => { me?.pick('sound', !!on); },
    calm: () => me?.calm() === true,
    fold: () => me?.seat('첫 설명')?.value === true,
    hand: () => me?.seat('처음 권하는 빠르기')?.value ?? null,
    handed(el, back) {
      const seat = el && me?.seat('처음 권하는 빠르기'), line = seat && me.line?.(seat, { done: () => { line.remove(); back(); } });
      if (line) { line.style.margin = '10px 0 0'; el.after(line); }
      return () => line?.remove();
    },
    mode: (pick) => did('mode', { pick }),
    skip: () => did('skip'),
    read: () => did('read'),
    begin(what = '') { close('quit'); if (last !== undefined) did(last === what ? 'again' : 'fresh'); last = what; open = true; gone = false; },
    answer, within: (ms, limit, more) => answer(ms, limit * 0.6, more),
    room: () => me?.seat('답할 시간')?.value ?? 1,
    missed(items, of) { const list = me?.seat('놓치신 말')?.value; return (list && items.find((x) => of(x).some((id) => list.includes(id)))) ?? null; },
    help: () => { if (mine()) did('help'); },
    done: () => close('done'),
    quit: () => close('quit'),
  };
}
