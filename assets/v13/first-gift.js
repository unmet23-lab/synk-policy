'use strict';
(function () {
  'use strict';
  if (!window.SynkFirst || typeof window.SynkFirst.mount !== 'function') return;
  const mounted = window.SynkFirst.mount('gift');
  if (!mounted || !mounted.root) return;
  const { root, en, btn, el, feedback } = mounted;
  if (!root) return;

  const docLang = (document.documentElement.lang || '').trim().toLowerCase();
  const baseLang = docLang ? (docLang.startsWith('en') ? 'en' : 'ko') : (en ? 'en' : 'ko');

  const PREVIEWS = [
    {
      id: 'anujin',
      sourceName: 'Анужин',
      defaultOptionId: 'anujin_1',
      options: [
        {
          id: 'anujin_1',
          hangul: '아누진',
          waveX: '150',
          waveY: '34',
          accentFinal: false,
          hint: {
            ko: 'Анужин의 부드러운 발음을 그대로 살린 한글 이름',
            en: 'A Hangul name that keeps the gentle sound of Анужин',
            mn: 'Анужин нэрийн зөөлөн дуудлагыг тод хадгалсан үндсэн хангил бичиглэл'
          }
        }
      ],
      note: {
        ko: 'Анужин을 한글 「아누진」으로 적은 예시입니다.',
        en: 'This sample shows Анужин written in Hangul as 아누진.',
        mn: 'Дуудлагад ойр, зөөлөн тод хангил бичиглэлийн үнэгүй урьдчилсан харагдац.'
      }
    },
    {
      id: 'naran',
      sourceName: 'Наран',
      defaultOptionId: 'naran_1',
      options: [
        {
          id: 'naran_1',
          hangul: '나란',
          waveX: '225',
          waveY: '45',
          accentFinal: true,
          hint: {
            ko: '글자 그대로 또렷하게 읽는 ㄴ 받침',
            en: 'Clear, letter-by-letter sound ending in ㄴ',
            mn: 'Үсгийн дагуу цэвэр тод уншигдах ㄴ дэвсгэртэй бичиглэл'
          }
        },
        {
          id: 'naran_2',
          hangul: '나랑',
          waveX: '300',
          waveY: '34',
          accentFinal: true,
          hint: {
            ko: '말할 때 나는 부드러운 소리를 살린 ㅇ 받침',
            en: 'Keeps the soft spoken sound, ending in ㅇ',
            mn: 'Ярианы зөөлөн цуурайт дуудлагад ойр ㅇ дэвсгэртэй бичиглэл'
          }
        }
      ],
      note: {
        ko: '「나란」으로도 「나랑」으로도 쓸 수 있어 마음에 드는 쪽을 고릅니다.',
        en: 'You can write it as 나란 or 나랑 in Hangul. Pick the one you like.',
        mn: 'Төгсгөлийн авианы мэдрэмжээс хамааран хоёр бичиглэлийн аль дуртайгаа сонгож болно.'
      }
    }
  ];

  const COPY = {
    ko: {
      eyebrow: '포스터와 연습지 무료 미리 보기',
      title: '몽골 이름 예시를 한글로 확인하기',
      lead: '포스터와 따라 쓰기 연습지 PDF 두 쪽을 미리 봅니다. 화면의 몽골 이름은 예시이며 다른 나라 분도 물어볼 수 있습니다.',
      langGroupLabel: '언어 바꾸기',
      langBaseLabel: '한국어',
      langSwitchNote: 'Монгол을 누르면 이 칸의 설명이 몽골어로 바뀝니다. 아래 문의 양식은 한국어이고 한국어나 영어로 적습니다.',
      selectorHeading: '예시 이름과 한글로 쓰는 법 고르기',
      privacyTag: '실제 이름을 적는 곳이 아닙니다',
      nameGroupLabel: '예시 이름 고르기',
      spellingGroupLabel: '한글로 쓰는 법 고르기',
      previewHeading: '무료 미리 보기 두 장',
      previewNotice: '아래 그림 두 장은 한글 포스터와 따라 쓰기 연습지의 예시입니다. 위에서 이름을 고르면 바뀝니다.',
      posterHeader: '한글 이름 포스터 예시',
      posterSourceLabel: '원래 이름',
      posterSyllableLabel: '글자 나누기',
      posterAriaPrefix: '한글 이름 포스터 미리 보기:',
      traceHeader: '따라 쓰기 연습지 예시',
      traceLegendGhost: '글자 따라 쓰기',
      traceLegendBlank: '빈칸에 쓰기',
      traceAriaPrefix: '한글 따라 쓰기 연습지 미리 보기:',
      jamoInitial: '첫소리',
      jamoMedial: '가운뎃소리',
      jamoFinal: '끝소리',
      jamoNone: '없음',
      statuses: {
        previewReady: '예시 이름이나 쓰는 법을 고르면 아래 두 장이 함께 바뀝니다.',
        spellingSelected: '아래 두 장이 고른 한글 이름으로 함께 바뀌었습니다.'
      },
      actions: {
        selectSpelling: '한글 쓰는 법'
      },
      quoteNotice: '이름이 여러 개면 개수만큼 값을 받습니다. 아래 문의 양식은 주문서가 아니며 전체 금액과 받는 법을 무료로 묻습니다. 예산과 원이나 달러 같은 돈 종류, 필요한 날짜, 답 받을 이메일을 적습니다.'
    },
    en: {
      eyebrow: 'Free Hangul Name Gift Sample',
      title: 'Preview Mongolian Names in Hangul (Korean\u00a0Alphabet)',
      lead: 'Preview the 2-page PDF: a poster and a tracing sheet. The Mongolian names here are samples. People from any country can ask.',
      langGroupLabel: 'Change language',
      langBaseLabel: 'English',
      langSwitchNote: 'Press Монгол to see this part in Mongolian. The contact form below is in Korean. You can write in Korean or English.',
      selectorHeading: 'Choose a Sample Name and Hangul Spelling',
      privacyTag: 'You do not type a real name here',
      nameGroupLabel: 'Choose a sample name',
      spellingGroupLabel: 'Choose a Hangul spelling',
      previewHeading: 'Two Free Previews',
      previewNotice: 'Below are two sample Hangul poster and tracing sheet images. Pick a name above to change both.',
      posterHeader: 'Hangul Name Poster Sample',
      posterSourceLabel: 'Original Name',
      posterSyllableLabel: 'Syllable blocks',
      posterAriaPrefix: 'Hangul name poster preview:',
      traceHeader: 'Hangul Tracing Sheet Sample',
      traceLegendGhost: 'Trace letters',
      traceLegendBlank: 'Write in blanks',
      traceAriaPrefix: 'Hangul tracing sheet preview:',
      jamoInitial: 'First sound',
      jamoMedial: 'Middle sound',
      jamoFinal: 'End sound',
      jamoNone: 'None',
      statuses: {
        previewReady: 'Pick a sample name or spelling to update both previews below at once.',
        spellingSelected: 'Both previews below now show the Hangul name you chose.'
      },
      actions: {
        selectSpelling: 'Hangul spelling'
      },
      quoteNotice: 'For more names, you pay per name. Below is a free contact form, not an order, to ask total price and how to get it. Enter budget, currency like KRW or USD, needed date, and reply email.'
    },
    mn: {
      eyebrow: 'Дурсгалын хангил жишээ',
      title: 'Нэрийн бэлэг: Хангил урьдчилсан харагдац ба үнэгүй үнийн санал',
      lead: 'Монгол нэр хангил үсгээр хэрхэн харагдахыг хоёр үнэгүй жишээнээс хараад, хүсвэл тусгай хангил PDF-ийн үнийн саналыг үнэгүй асууж болно.',
      langGroupLabel: 'Хэл сонгох',
      langBaseLabel: baseLang === 'en' ? 'English' : '한국어',
      langSwitchNote: 'Хангил бичиглэлийн тайлбар болон үнийн саналын зааврыг монгол хэлээр харуулж байна. Доорх бэлэн маягт монгол хэлээр биш юм.',
      selectorHeading: 'Хийсвэр нэр ба хангил бичиглэл сонгох',
      privacyTag: 'Хувийн мэдээлэл цуглуулахгүй (жинхэнэ хувийн нэр авахгүй)',
      nameGroupLabel: 'Жишээ монгол нэр сонгох',
      spellingGroupLabel: 'Хангил бичиглэл сонгох',
      previewHeading: 'Үнэгүй урьдчилсан харагдац (хоёр карт)',
      previewNotice: 'Доорх хоёр карт нь зөвхөн ойлгоход туслах үнэгүй хийсвэр урьдчилсан харагдац юм. Бичиглэл сонгоход хоёр карт зэрэг өөрчлөгдөнө.',
      posterHeader: 'Хангил тифо постер (Үнэгүй жишээ)',
      posterSourceLabel: 'Эх монгол нэр',
      posterSyllableLabel: 'Үеийн бүтэц',
      posterAriaPrefix: 'Хангил постер урьдчилсан харагдац:',
      traceHeader: 'Хангил дагаж бичих карт (Үнэгүй жишээ)',
      traceLegendGhost: 'Бүдэг загвар',
      traceLegendBlank: 'Хоосон нүд',
      traceAriaPrefix: 'Хангил үеэр дагаж бичих картын харагдац:',
      jamoInitial: 'Эхний',
      jamoMedial: 'Эгшиг',
      jamoFinal: 'Дэвсгэр',
      jamoNone: 'Үгүй',
      statuses: {
        previewReady: 'Хоёр үнэгүй урьдчилсан харагдцыг үзээд бичгийн хэлбэрээ сонгож болно.',
        spellingSelected: 'Таны сонгосон хангил бичиглэл хоёр урьдчилсан харагдацад зэрэг туслаа.'
      },
      actions: {
        selectSpelling: 'Бичиглэл сонгох'
      },
      quoteNotice: 'Үнийн санал авахыг хүсвэл доорх бэлэн маягтад (монгол хэлээр биш) өөрийн төсөв ба валют, худалдан авах хугацаа, хариу авах имэйлээ өөрөө бичиж, шаардлагатай зөвшөөрлийг чагтална уу.'
    }
  };

  const CHOSEONG = [
    'ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ',
    'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
  ];
  const JUNGSEONG = [
    'ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ',
    'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'
  ];
  const JONGSEONG = [
    '', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ',
    'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'
  ];

  function decomposeSyllable(ch) {
    const code = ch.charCodeAt(0) - 0xAC00;
    if (code < 0 || code > 11171) {
      return { char: ch, cho: ch, jung: '', jong: '' };
    }
    const cho = CHOSEONG[Math.floor(code / 588)];
    const jung = JUNGSEONG[Math.floor((code % 588) / 28)];
    const jong = JONGSEONG[code % 28];
    return { char: ch, cho: cho, jung: jung, jong: jong };
  }

  function svgNode(tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      const keys = Object.keys(attrs);
      for (let i = 0; i < keys.length; i += 1) {
        node.setAttribute(keys[i], attrs[keys[i]]);
      }
    }
    return node;
  }

  const state = {
    lang: baseLang,
    previewId: 'anujin',
    selectedByPreview: {
      anujin: 'anujin_1',
      naran: 'naran_1'
    },
    statusKey: 'previewReady',
    renderedSpellingPreviewId: ''
  };

  function getPreview() {
    for (let i = 0; i < PREVIEWS.length; i += 1) {
      if (PREVIEWS[i].id === state.previewId) return PREVIEWS[i];
    }
    return PREVIEWS[0];
  }

  function getSelectedOption(preview) {
    const p = preview || getPreview();
    const wanted = state.selectedByPreview[p.id] || p.defaultOptionId;
    for (let i = 0; i < p.options.length; i += 1) {
      if (p.options[i].id === wanted) return p.options[i];
    }
    return p.options[0];
  }

  function t() {
    return COPY[state.lang] || COPY[baseLang];
  }

  root.textContent = '';
  root.classList.add('sfg-root');

  const headerWrap = el('div', 'sfg-topbar');
  const titleBlock = el('div', 'sfg-title-block');
  const eyebrowEl = el('p', 'sf-eyebrow');
  const titleEl = el('h2', 'sf-title');
  const leadEl = el('p', 'sf-lead');
  titleBlock.appendChild(eyebrowEl);
  titleBlock.appendChild(titleEl);
  titleBlock.appendChild(leadEl);

  const langBox = el('div', 'sfg-lang-box');
  const langRow = el('div', 'sf-row sfg-lang-row');
  langRow.setAttribute('role', 'group');

  const baseLangBtn = btn('', function () {
    setLanguage(baseLang);
  }, 'sf-btn sf-alt sfg-lang-btn');
  baseLangBtn.setAttribute('data-lang', baseLang);
  baseLangBtn.setAttribute('lang', baseLang);

  const mnLangBtn = btn('Монгол', function () {
    setLanguage('mn');
  }, 'sf-btn sf-alt sfg-lang-btn');
  mnLangBtn.setAttribute('data-lang', 'mn');
  mnLangBtn.setAttribute('lang', 'mn');

  langRow.appendChild(baseLangBtn);
  langRow.appendChild(mnLangBtn);
  const langNoteEl = el('p', 'sf-note sfg-lang-note');
  langBox.appendChild(langRow);
  langBox.appendChild(langNoteEl);

  headerWrap.appendChild(titleBlock);
  headerWrap.appendChild(langBox);
  root.appendChild(headerWrap);

  const selectorPanel = el('section', 'sf-panel sfg-selector-panel');
  const selectorTop = el('div', 'sfg-panel-head');
  const selectorHeadingEl = el('h3', 'sf-sub');
  selectorHeadingEl.id = 'sfg-selector-heading';
  selectorPanel.setAttribute('aria-labelledby', 'sfg-selector-heading');
  const privacyBadgeEl = el('p', 'sf-note sfg-privacy-pill');
  selectorTop.appendChild(selectorHeadingEl);
  selectorTop.appendChild(privacyBadgeEl);
  selectorPanel.appendChild(selectorTop);

  const selectorGrid = el('div', 'sfg-selector-grid');

  const nameCol = el('div', 'sfg-control-group');
  const nameGroupLabelEl = el('p', 'sfg-step-label');
  nameGroupLabelEl.id = 'sfg-name-group-label';
  const nameRow = el('div', 'sf-row sfg-choice-row');
  nameRow.setAttribute('role', 'group');
  nameRow.setAttribute('aria-labelledby', 'sfg-name-group-label');

  const nameButtons = {};
  for (let i = 0; i < PREVIEWS.length; i += 1) {
    const item = PREVIEWS[i];
    const b = btn('', function () {
      selectPreviewName(item.id);
    }, 'sf-btn sf-alt sfg-name-btn');
    b.setAttribute('data-name', item.id);
    const mnSpan = el('span', 'sfg-btn-mn', item.sourceName);
    mnSpan.setAttribute('lang', 'mn');
    const arrowSpan = el('span', 'sfg-btn-sub');
    arrowSpan.setAttribute('lang', 'ko');
    b.textContent = '';
    b.appendChild(mnSpan);
    b.appendChild(arrowSpan);
    nameButtons[item.id] = { button: b, sub: arrowSpan };
    nameRow.appendChild(b);
  }
  const nameNoteEl = el('p', 'sf-note sfg-name-note');
  nameCol.appendChild(nameGroupLabelEl);
  nameCol.appendChild(nameRow);
  nameCol.appendChild(nameNoteEl);

  const spellingCol = el('div', 'sfg-control-group');
  const spellingGroupLabelEl = el('p', 'sfg-step-label');
  spellingGroupLabelEl.id = 'sfg-spelling-group-label';
  const spellingRow = el('div', 'sf-row sfg-choice-row');
  spellingRow.setAttribute('role', 'group');
  spellingRow.setAttribute('aria-labelledby', 'sfg-spelling-group-label');
  spellingCol.appendChild(spellingGroupLabelEl);
  spellingCol.appendChild(spellingRow);

  selectorGrid.appendChild(nameCol);
  selectorGrid.appendChild(spellingCol);
  selectorPanel.appendChild(selectorGrid);

  const statusBar = el('div', 'sfg-status-bar');
  statusBar.setAttribute('role', 'status');
  statusBar.setAttribute('aria-live', 'polite');
  statusBar.setAttribute('aria-atomic', 'true');
  const statusDot = el('span', 'sfg-yellow-dot');
  statusDot.setAttribute('aria-hidden', 'true');
  const statusTextEl = el('span', 'sfg-status-text');
  statusBar.appendChild(statusDot);
  statusBar.appendChild(statusTextEl);
  selectorPanel.appendChild(statusBar);

  root.appendChild(selectorPanel);

  const previewPanel = el('section', 'sf-panel sfg-preview-panel');
  const previewHead = el('div', 'sfg-panel-head');
  const previewHeadingEl = el('h3', 'sf-sub');
  previewHeadingEl.id = 'sfg-preview-heading';
  previewPanel.setAttribute('aria-labelledby', 'sfg-preview-heading');
  const previewNoticeEl = el('p', 'sf-note');
  previewHead.appendChild(previewHeadingEl);
  previewHead.appendChild(previewNoticeEl);
  previewPanel.appendChild(previewHead);

  const cardsGrid = el('div', 'sfg-cards');

  const posterCard = el('article', 'sfg-poster-card');
  const posterDark = el('div', 'sfg-poster-dark');
  const posterTopMeta = el('div', 'sfg-card-bar sfg-card-bar-dark');
  const posterTagWrap = el('span', 'sfg-bar-label');
  const posterAccentDot = el('span', 'sfg-yellow-dot');
  posterAccentDot.setAttribute('aria-hidden', 'true');
  const posterHeaderText = el('span', '');
  posterTagWrap.appendChild(posterAccentDot);
  posterTagWrap.appendChild(posterHeaderText);
  const posterNum = el('span', 'sfg-bar-num', '01 / 02');
  posterTopMeta.appendChild(posterTagWrap);
  posterTopMeta.appendChild(posterNum);

  const posterStage = el('div', 'sfg-poster-stage');
  const posterHangulEl = el('p', 'sfg-poster-hangul');
  posterHangulEl.setAttribute('lang', 'ko');
  const posterAccentRule = el('span', 'sfg-poster-accent-line');
  posterAccentRule.setAttribute('aria-hidden', 'true');
  posterStage.appendChild(posterHangulEl);
  posterStage.appendChild(posterAccentRule);

  const waveWrap = el('div', 'sfg-wave-wrap');
  waveWrap.setAttribute('aria-hidden', 'true');
  const waveSvg = svgNode('svg', {
    viewBox: '0 0 400 68',
    class: 'sfg-wave-svg',
    'aria-hidden': 'true',
    focusable: 'false',
    preserveAspectRatio: 'none'
  });
  waveSvg.appendChild(svgNode('line', {
    x1: '0', y1: '34', x2: '400', y2: '34',
    class: 'sfg-wave-axis'
  }));
  const tickXs = ['75', '150', '225', '300'];
  for (let i = 0; i < tickXs.length; i += 1) {
    waveSvg.appendChild(svgNode('line', {
      x1: tickXs[i], y1: '10', x2: tickXs[i], y2: '58',
      class: 'sfg-wave-tick'
    }));
  }
  waveSvg.appendChild(svgNode('path', {
    d: 'M 0 26 C 50 6, 100 6, 150 26 C 200 46, 250 46, 300 26 C 350 6, 375 14, 400 26',
    class: 'sfg-wave-line sfg-wave-faint'
  }));
  waveSvg.appendChild(svgNode('path', {
    d: 'M 0 34 C 50 12, 100 12, 150 34 C 200 56, 250 56, 300 34 C 350 12, 375 20, 400 34',
    class: 'sfg-wave-line sfg-wave-main'
  }));
  waveSvg.appendChild(svgNode('path', {
    d: 'M 0 42 C 50 20, 100 20, 150 42 C 200 62, 250 62, 300 42 C 350 20, 375 28, 400 42',
    class: 'sfg-wave-line sfg-wave-faint'
  }));
  waveSvg.appendChild(svgNode('path', {
    d: 'M 0 34 C 66 54, 134 54, 200 34 C 266 14, 334 14, 400 34',
    class: 'sfg-wave-line sfg-wave-counter'
  }));
  const waveRing = svgNode('circle', {
    cx: '150', cy: '34', r: '8.5',
    class: 'sfg-wave-ring'
  });
  const waveDot = svgNode('circle', {
    cx: '150', cy: '34', r: '3.8',
    class: 'sfg-wave-dot'
  });
  waveSvg.appendChild(waveRing);
  waveSvg.appendChild(waveDot);
  waveWrap.appendChild(waveSvg);

  posterDark.appendChild(posterTopMeta);
  posterDark.appendChild(posterStage);
  posterDark.appendChild(waveWrap);

  const posterLight = el('div', 'sfg-poster-light');
  const posterMetaGrid = el('div', 'sfg-poster-meta');
  const posterOriginCol = el('div', 'sfg-poster-meta-item');
  const posterOriginLabelEl = el('span', 'sfg-meta-caption');
  const posterOriginValEl = el('strong', 'sfg-poster-origin');
  posterOriginValEl.setAttribute('lang', 'mn');
  posterOriginCol.appendChild(posterOriginLabelEl);
  posterOriginCol.appendChild(posterOriginValEl);

  const posterSylCol = el('div', 'sfg-poster-meta-item sfg-align-end');
  const posterSylLabelEl = el('span', 'sfg-meta-caption');
  const posterSylValEl = el('strong', 'sfg-poster-syllables');
  posterSylValEl.setAttribute('lang', 'ko');
  posterSylCol.appendChild(posterSylLabelEl);
  posterSylCol.appendChild(posterSylValEl);

  posterMetaGrid.appendChild(posterOriginCol);
  posterMetaGrid.appendChild(posterSylCol);

  const posterHintEl = el('p', 'sf-note sfg-poster-hint');
  posterLight.appendChild(posterMetaGrid);
  posterLight.appendChild(posterHintEl);

  posterCard.appendChild(posterDark);
  posterCard.appendChild(posterLight);

  const traceCard = el('article', 'sfg-trace-card');
  const traceTopMeta = el('div', 'sfg-card-bar');
  const traceTagWrap = el('span', 'sfg-bar-label');
  const traceAccentChip = el('span', 'sfg-yellow-square');
  traceAccentChip.setAttribute('aria-hidden', 'true');
  const traceHeaderText = el('span', '');
  traceTagWrap.appendChild(traceAccentChip);
  traceTagWrap.appendChild(traceHeaderText);
  const traceNum = el('span', 'sfg-bar-num', '02 / 02');
  traceTopMeta.appendChild(traceTagWrap);
  traceTopMeta.appendChild(traceNum);

  const traceSubBar = el('div', 'sfg-trace-subbar');
  const tracePairEl = el('p', 'sfg-trace-pair');
  const traceLegendEl = el('div', 'sfg-trace-legend');
  traceLegendEl.setAttribute('aria-hidden', 'true');
  const legendGhostWrap = el('span', 'sfg-legend-item');
  const legendGhostIcon = el('span', 'sfg-legend-swatch sfg-swatch-ghost', '가');
  const legendGhostText = el('span', '');
  legendGhostWrap.appendChild(legendGhostIcon);
  legendGhostWrap.appendChild(legendGhostText);

  const legendBlankWrap = el('span', 'sfg-legend-item');
  const legendBlankIcon = el('span', 'sfg-legend-swatch sfg-swatch-blank');
  const legendBlankText = el('span', '');
  legendBlankWrap.appendChild(legendBlankIcon);
  legendBlankWrap.appendChild(legendBlankText);

  traceLegendEl.appendChild(legendGhostWrap);
  traceLegendEl.appendChild(legendBlankWrap);
  traceSubBar.appendChild(tracePairEl);
  traceSubBar.appendChild(traceLegendEl);

  const traceList = el('div', 'sfg-trace-list');
  traceCard.appendChild(traceTopMeta);
  traceCard.appendChild(traceSubBar);
  traceCard.appendChild(traceList);

  cardsGrid.appendChild(posterCard);
  cardsGrid.appendChild(traceCard);
  previewPanel.appendChild(cardsGrid);
  const quoteNoticeEl = el('p', 'sf-note');
  previewPanel.appendChild(quoteNoticeEl);
  root.appendChild(previewPanel);

  if (typeof feedback === 'function') {
    const feedbackNode = feedback('gift');
    if (feedbackNode && feedbackNode.nodeType === 1) {
      const feedbackWrap = el('div', 'sfg-feedback-wrap');
      feedbackWrap.setAttribute('lang', baseLang);
      feedbackWrap.appendChild(feedbackNode);
      root.appendChild(feedbackWrap);
    }
  }

  let spellingButtons = [];

  function setLanguage(nextLang) {
    if (nextLang !== baseLang && nextLang !== 'mn') return;
    if (state.lang === nextLang) return;
    // 단추 위의 소개 글 길이가 언어마다 달라, 누른 단추가 손가락 밑에 그대로 있게 화면을 맞춘다
    const top = langRow.getBoundingClientRect().top;
    state.lang = nextLang;
    renderAll();
    window.scrollBy({ top: langRow.getBoundingClientRect().top - top, behavior: 'instant' });
  }

  function selectPreviewName(previewId) {
    if (state.previewId === previewId) return;
    state.previewId = previewId;
    state.statusKey = 'spellingSelected';
    renderSelectorAndPreviews();
    renderStatus();
  }

  function selectSpellingOption(optionId) {
    const preview = getPreview();
    state.selectedByPreview[preview.id] = optionId;
    state.statusKey = 'spellingSelected';
    renderSelectorAndPreviews();
    renderStatus();
  }

  function renderSpellingButtons() {
    const preview = getPreview();
    const activeOpt = getSelectedOption(preview);
    const hadFocusInside = spellingRow.contains(document.activeElement);

    if (state.renderedSpellingPreviewId !== preview.id) {
      spellingRow.textContent = '';
      spellingButtons = [];
      for (let i = 0; i < preview.options.length; i += 1) {
        const opt = preview.options[i];
        const b = btn('', function () {
          selectSpellingOption(opt.id);
        }, 'sf-btn sf-alt sfg-spelling-btn');
        b.setAttribute('data-spelling', opt.hangul);
        const hangulSpan = el('span', 'sfg-spelling-main', opt.hangul);
        hangulSpan.setAttribute('lang', 'ko');
        const hintSpan = el('span', 'sfg-spelling-hint');
        b.textContent = '';
        b.appendChild(hangulSpan);
        b.appendChild(hintSpan);
        spellingRow.appendChild(b);
        spellingButtons.push({ id: opt.id, opt: opt, button: b, hintEl: hintSpan });
      }
      state.renderedSpellingPreviewId = preview.id;
    }

    let activeBtnToFocus = null;
    for (let i = 0; i < spellingButtons.length; i += 1) {
      const item = spellingButtons[i];
      const isSelected = item.id === activeOpt.id;
      item.button.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      item.hintEl.textContent = item.opt.hint[state.lang] || item.opt.hint[baseLang];
      if (isSelected) activeBtnToFocus = item.button;
    }

    if (hadFocusInside && activeBtnToFocus && document.activeElement !== activeBtnToFocus && !spellingRow.contains(document.activeElement)) {
      activeBtnToFocus.focus();
    }
  }

  function renderPreviewCards() {
    const copyDict = t();
    const preview = getPreview();
    const opt = getSelectedOption(preview);
    const syllables = Array.from(opt.hangul);
    const hintText = opt.hint[state.lang] || opt.hint[baseLang];

    posterHeaderText.textContent = copyDict.posterHeader;
    posterHangulEl.textContent = opt.hangul;
    posterCard.setAttribute(
      'aria-label',
      copyDict.posterAriaPrefix + ' ' + preview.sourceName + ' -> ' + opt.hangul
    );
    posterOriginLabelEl.textContent = copyDict.posterSourceLabel;
    posterOriginValEl.textContent = preview.sourceName;
    posterSylLabelEl.textContent = copyDict.posterSyllableLabel;
    posterSylValEl.textContent = syllables.join(' / ');
    posterHintEl.textContent = hintText;

    waveDot.setAttribute('cx', opt.waveX);
    waveDot.setAttribute('cy', opt.waveY);
    waveRing.setAttribute('cx', opt.waveX);
    waveRing.setAttribute('cy', opt.waveY);
    posterCard.setAttribute('data-active-spelling', opt.hangul);

    traceHeaderText.textContent = copyDict.traceHeader;
    traceCard.setAttribute(
      'aria-label',
      copyDict.traceAriaPrefix + ' ' + preview.sourceName + ' -> ' + opt.hangul
    );
    traceCard.setAttribute('data-active-spelling', opt.hangul);

    tracePairEl.textContent = '';
    const pairMn = el('span', 'sfg-pair-mn', preview.sourceName);
    pairMn.setAttribute('lang', 'mn');
    const pairArrow = el('span', 'sfg-pair-arrow', ' → ');
    pairArrow.setAttribute('aria-hidden', 'true');
    const pairKo = el('strong', 'sfg-pair-ko', opt.hangul);
    pairKo.setAttribute('lang', 'ko');
    tracePairEl.appendChild(pairMn);
    tracePairEl.appendChild(pairArrow);
    tracePairEl.appendChild(pairKo);

    legendGhostText.textContent = copyDict.traceLegendGhost;
    legendBlankText.textContent = copyDict.traceLegendBlank;

    traceList.textContent = '';
    for (let i = 0; i < syllables.length; i += 1) {
      const decomposed = decomposeSyllable(syllables[i]);
      const isFinalAccent = opt.accentFinal && i === syllables.length - 1;

      const rowBlock = el('div', 'sfg-syllable-block');
      const rowHead = el('div', 'sfg-syllable-head');

      const badgeChar = el('span', 'sfg-syllable-badge', decomposed.char);
      badgeChar.setAttribute('lang', 'ko');

      const jamoList = el('div', 'sfg-jamo-row');
      const choChip = el(
        'span',
        'sfg-jamo-chip',
        copyDict.jamoInitial + ' ' + decomposed.cho
      );
      const jungChip = el(
        'span',
        'sfg-jamo-chip',
        copyDict.jamoMedial + ' ' + decomposed.jung
      );
      const finalText = decomposed.jong ? decomposed.jong : copyDict.jamoNone;
      const jongChip = el(
        'span',
        isFinalAccent ? 'sfg-jamo-chip sfg-jamo-accent' : 'sfg-jamo-chip',
        copyDict.jamoFinal + ' ' + finalText
      );

      jamoList.appendChild(choChip);
      jamoList.appendChild(jungChip);
      jamoList.appendChild(jongChip);

      rowHead.appendChild(badgeChar);
      rowHead.appendChild(jamoList);

      const guideGrid = el('div', 'sfg-guide-grid');
      guideGrid.setAttribute('aria-hidden', 'true');

      for (let g = 0; g < 2; g += 1) {
        const ghostBox = el('div', 'sfg-guide-box sfg-guide-ghost');
        const ghostChar = el('span', 'sfg-trace-char', decomposed.char);
        ghostBox.appendChild(ghostChar);
        guideGrid.appendChild(ghostBox);
      }

      for (let b = 0; b < 2; b += 1) {
        const blankBox = el('div', 'sfg-guide-box sfg-guide-blank');
        guideGrid.appendChild(blankBox);
      }

      rowBlock.appendChild(rowHead);
      rowBlock.appendChild(guideGrid);
      traceList.appendChild(rowBlock);
    }
  }

  function renderSelectorAndPreviews() {
    const copyDict = t();
    const activePreview = getPreview();

    for (let i = 0; i < PREVIEWS.length; i += 1) {
      const item = PREVIEWS[i];
      const entry = nameButtons[item.id];
      const isSelected = item.id === activePreview.id;
      entry.button.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      const chosenForItem = getSelectedOption(item);
      entry.sub.textContent = ' / ' + chosenForItem.hangul;
    }

    nameNoteEl.textContent = activePreview.note[state.lang] || activePreview.note[baseLang];
    spellingGroupLabelEl.textContent = copyDict.spellingGroupLabel;

    renderSpellingButtons();
    renderPreviewCards();
  }

  function renderStatus() {
    const statuses = t().statuses;
    statusTextEl.textContent = statuses[state.statusKey] || statuses.previewReady;
  }

  function renderAll() {
    const copyDict = t();

    eyebrowEl.textContent = copyDict.eyebrow;
    titleEl.textContent = copyDict.title;
    leadEl.textContent = copyDict.lead;

    langRow.setAttribute('aria-label', copyDict.langGroupLabel);
    baseLangBtn.textContent = copyDict.langBaseLabel;
    baseLangBtn.setAttribute('aria-pressed', state.lang === baseLang ? 'true' : 'false');
    mnLangBtn.setAttribute('aria-pressed', state.lang === 'mn' ? 'true' : 'false');
    langNoteEl.textContent = copyDict.langSwitchNote;

    selectorHeadingEl.textContent = copyDict.selectorHeading;
    privacyBadgeEl.textContent = copyDict.privacyTag;
    nameGroupLabelEl.textContent = copyDict.nameGroupLabel;

    previewHeadingEl.textContent = copyDict.previewHeading;
    previewNoticeEl.textContent = copyDict.previewNotice;

    renderSelectorAndPreviews();

    headerWrap.setAttribute('lang', state.lang);
    selectorPanel.setAttribute('lang', state.lang);
    previewPanel.setAttribute('lang', state.lang);
    quoteNoticeEl.textContent = copyDict.quoteNotice;
    renderStatus();
  }

  renderAll();
})();
