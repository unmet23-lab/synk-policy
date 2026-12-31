/* 코인, 칭호, 꾸미기를 보는 자리. 읽기만 하고 아무것도 바꾸지 않는다. 지갑을 읽고 고치는 셈은 collection.js가 맡고, 이름은 그 목록에서 온다.
 * 2026-12-30에 옛 놀이를 내리면서 놀이로 가는 단추와 상점을 걷었다. 전에 모은 것은 여기에 그대로 보인다. */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  // 갈래 이름은 차고와 말 랠리 상점이 쓰던 말이다. 여기 없는 갈래는 물건 이름만으로 무엇인지 안다.
  const KIND = { vehicle: '한국어 레이싱 차량', paint: '한국어 레이싱 도색', wheels: '한국어 레이싱 휠', trail: '한국어 레이싱', badge: '한국어 레이싱 배지', racket: '말 랠리', ball: '말 랠리' };
  // 칭호가 없던 놀이. 끝낸 판이 놀이별 셈(gameStats)에 없고 보상 영수증(rewardedRounds)에만 있다.
  const GAME = { 'talk-rally': '말 랠리', 'word-magic': '말의 마법사', 'subway-rush': '환승 러시', 'spaceship-coop': '우주선 고치기' };

  /** 놀이마다 끝낸 판. 영수증 이름은 「놀이:번호」이고 레이싱만 앞말 없이 번호만 적었다. 하루 한 번의 연습(beginner-practice)은 판이 아니다. */
  function played(state, names) {
    const receipts = {};
    for (const key of Object.keys(state.rewardedRounds)) {
      const head = key.split(':')[0], id = typeof names[head] === 'string' ? head : head === 'beginner-practice' ? '' : 'racing';
      receipts[id] = (receipts[id] ?? 0) + 1;
    }
    return Object.entries(names).map(([id, name]) => [name, Math.max(state.gameStats[id]?.rounds ?? 0, receipts[id] ?? 0)]).filter(([, rounds]) => rounds > 0);
  }

  /** 지갑에서 보일 것만 고른다. 처음부터 주는 물건(0코인)은 모은 것이 아니라 뺀다. */
  function kept(state, { PLAY_GAMES, PLAY_ACHIEVEMENTS, SHOP_ITEMS }) {
    const game = { ...Object.fromEntries(PLAY_GAMES.map(g => [g.id, g.name])), ...GAME };
    const used = item => item.slot ? state.gameEquipment[item.game]?.[item.slot] === item.value : state.equipped[item.kind] === item.value;
    const owned = SHOP_ITEMS.filter(item => item.price !== 0 && state.owned.includes(item.id));
    const line = item => [item.name, [KIND[item.kind] ?? game[item.game], used(item) && '장착 중'].filter(Boolean).join(', '), item.color];
    return [
      ['모은 칭호', PLAY_ACHIEVEMENTS.filter(a => state.achievements[a.id]).map(a => { const title = owned.find(item => item.id === a.rewardId); return title ? line(title).slice(0, 2) : [a.title, game[a.game]]; })],
      ['내가 고른 소품', owned.filter(item => item.slot !== 'title').map(line)],
      ['완료한 판', played(state, game).map(([name, rounds]) => [name, `${rounds.toLocaleString('ko-KR')}판`])],
    ].filter(([, rows]) => rows.length);
  }

  function row([name, about, color]) {
    const li = document.createElement('li'), b = document.createElement('b'), span = document.createElement('span');
    if (color) { const swatch = document.createElement('i'); swatch.style.background = color; li.append(swatch); }
    b.textContent = name; span.textContent = about ?? ''; li.append(b, span); return li;
  }
  function group([name, rows]) {
    const section = document.createElement('section'), h2 = document.createElement('h2'), ul = document.createElement('ul');
    h2.textContent = name; ul.append(...rows.map(row)); section.append(h2, ul); return section;
  }

  let turn = 0;
  async function draw() {
    // 지갑 코드를 받지 못했어도 「불러오고 있어요」에 멈춰 있지 않고 읽지 못했다고 말한다.
    const mine = ++turn; let state = null; try { state = await SynkPlayCollection.load(); } catch { /* 아래 안내로 간다 */ }
    if (mine !== turn) return;
    const note = byId('note'), groups = state ? kept(state, SynkCollectionEconomy) : [];
    const coins = byId('wallet'); coins.textContent = state ? state.coins.toLocaleString('ko-KR') : ''; coins.style.setProperty('--digits', Math.max(3, coins.textContent.length));
    // 코인이나 영수증이 하나라도 있으면 모은 것이 없다고 말하지 않는다. 첫 코인을 받기 전에 멈춘 놀이의 진도는 저장되어 있으므로 「기록이 없다」고도 하지 않는다.
    const none = state && !groups.length && !state.coins && !state.totalEarned && !Object.keys(state.rewardedRounds).length;
    note.textContent = !state ? '이 브라우저에서 기록을 읽을 수 없어요.' : none ? '아직 모은 것이 없어요.' : '';
    note.hidden = !note.textContent; byId('records').replaceChildren(...groups.map(group));
  }
  void draw();
  for (const event of ['synk:collection-change', 'pageshow', 'focus']) addEventListener(event, () => void draw());
})();
