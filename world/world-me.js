// SYNK 앱들이 함께 쓰는 상자(play-common/me)를 학교에 잇는다. 학교의 화면과 게임 틀은 저마다 제 칸(synk.world.*)을 읽으므로, 그 코드가 돌기 전에
// 다른 앱에서 고르신 말, 끄신 소리, 줄이신 움직임을 그 칸에 옮겨 둔다. 여기서 고르신 것을 상자에 적는 일은 고르는 자리마다 window.__synkWorldMe로 한다.
// 상자를 못 받은 곳(인터넷이 끊긴 때, 파일을 함께 넣은 PC 앱 창)에는 이 이름이 없고, 학교는 제 칸만으로 지금처럼 열린다.
(function () {
  var me = window.SynkMe && window.SynkMe.start('world');
  if (!me) return;
  var preview = !!new URLSearchParams(location.search).get('lang');
  function apply() {
    var lang = me.lang();
    if (!preview && ['ko', 'mn', 'en'].includes(lang)) {
      // 계정을 기다리는 사이 화면 언어 모듈이 이미 기기의 말을 읽었을 수도 있다.
      if (window.__synkWorldLang && window.__synkWorldLang.set) window.__synkWorldLang.set(lang, { save: false });
      try { localStorage.setItem('synk.world.lang', lang); } catch (error) { /* 저장이 막혀도 화면은 열린다 */ }
    }
    try {
      if (me.quiet()) localStorage.setItem('synk.world.sound', 'false');
      if (me.calm()) localStorage.setItem('synk.world.maru.reduced', 'true');
    } catch (error) { /* 저장이 막힌 브라우저에는 옮길 칸도 없다 */ }
  }
  var pending = me.ready && me.ready();
  var ready = pending && pending.then ? pending.then(apply, apply) : apply();
  // told: 다른 앱에서 고르셨고 아직 학교 계정이 받지 못한 말. 계정에 전에 고르신 말이 남아 있어도 이 말이 먼저다.
  // 계정이 받으면 학교에서 고르신 것으로도 적혀(app-shell.mjs tellLanguage) 여기는 비고, 그다음부터는 계정의 말을 따른다
  window.__synkWorldMe = { me: me, preview: preview, ready: ready, told: function () { var seat = me.seat('화면 말'); return seat && seat.from.length ? seat.value : null; } };
})();
