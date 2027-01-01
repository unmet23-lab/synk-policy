// 첫 그림 전에 도는 한 줌의 셈(설계.md 「첫 문제」). SYNK LAB의 몽골어 글에서 처음 오신 분께는 index.html에 미리 그려 둔 두 첫 화면 가운데 문제가 펴진 쪽을 보인다.
// 앱은 그보다 늦게 뜬다(느린 휴대폰에서 1.4초). 그동안 한국어 안내가 보이다가 문제로 바뀌지 않게 하고, 그사이 누르신 것은 적어 두어 앱이 잇게 한다.
// 여기서는 짐작만 한다. 누구께 문제를 펼지는 app.mjs의 tasting()이, 어느 말로 보일지는 copy.mjs의 chooseLang()이 다시 정한다.
(() => {
  const root = document.documentElement;
  if (/^#(ko|en)$/i.test(location.hash) || !['lab-facebook', 'lab-instagram', 'lab-tiktok', 'lab-youtube'].includes(new URLSearchParams(location.search).get('from'))) return;
  try {
    const kept = name => localStorage.getItem(`synk.topikMock.v1.${name}`);
    if (!['mn', null].includes(kept('lang')) || ['topik-i', 'topik-i.practice', 'topik-ii', 'topik-ii.practice'].some(kept)) return;
  } catch { /* 저장소가 막힌 기기에는 남은 기록이 없다 */ }
  root.classList.add('tasting');
  addEventListener('click', event => {
    const hit = event.target.closest('.shot [data-key]'), langs = hit?.closest('.lang');
    if (!hit || (!langs && root.dataset.tap)) return;
    root.dataset[langs ? 'say' : 'tap'] = hit.dataset.key; // 말은 마지막에 고르신 것, 다른 단추는 처음 누르신 것
    langs?.querySelector('.on').classList.remove('on');
    if (langs || hit.closest('.choices')) hit.classList.add('on');
  });
})();
