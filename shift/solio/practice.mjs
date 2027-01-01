const STYLE_ID = 'solio-practice-style';

const CSS_TEXT = `
/* 업종을 고르고 네 가지 값을 숫자로 적거나 막대와 단추로 조절하면 오른쪽 검은 장부 무대에서 남는 돈과 월 매출 구성, 손익분기 위치가 바로 바뀐다 */
#solio-practice {
  --h: rgba(10, 10, 10, .14);
  --hd: rgba(255, 255, 255, .14);
  background: #fff;
  color: #0a0a0a;
  font-family: var(--kr, inherit);
  font-size: 16px;
  letter-spacing: -.02em;
  line-height: 1.5;
}
#solio-practice .sp-nw { white-space: nowrap; }
#solio-practice .sp-toolbar {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 14px 24px;
  min-height: 80px;
  padding: 14px var(--pad, 20px);
  border-top: 1px solid var(--h);
}
/* 하나를 고르는 줄: 회색 홈 하나에 고른 칸만 흰 알약으로 띄운다 */
#solio-practice .sp-presets {
  flex: none;
  display: inline-flex;
  padding: 4px;
  border-radius: 999px;
  background: #ebebeb;
  letter-spacing: -.035em;
}
#solio-practice .sp-preset-btn {
  height: 42px;
  padding: 0 20px;
  border-radius: 999px;
  font-size: 16px;
  font-weight: 600;
  color: #0a0a0a;
  white-space: nowrap;
  transition: background-color .22s, box-shadow .22s;
}
#solio-practice .sp-preset-btn[aria-pressed="true"] {
  background: #fff;
  font-weight: 800;
  box-shadow: 0 1px 3px rgba(10, 10, 10, .14);
}
#solio-practice .sp-unit-guide {
  flex: 1 1 20em;
  font-size: 15px;
  color: #4a4a4a;
  line-height: 1.5;
}
#solio-practice .sp-btn-quiet {
  flex: none;
  height: 40px;
  padding: 0 16px;
  border: 1px solid rgba(10, 10, 10, .24);
  background: #fff;
  color: #0a0a0a;
  font-size: 14px;
  font-weight: 700;
  letter-spacing: -.025em;
  white-space: nowrap;
  transition: background-color .2s, color .2s, border-color .2s;
}
#solio-practice .sp-workbench {
  display: grid;
  grid-template-columns: minmax(0, 1.04fr) minmax(0, .96fr);
  border-top: 1px solid #0a0a0a;
}
#solio-practice .sp-pane-form {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: #fff;
  color: #0a0a0a;
}
#solio-practice .sp-fields {
  flex: 1;
  display: flex;
  flex-direction: column;
}
#solio-practice .sp-field {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 10px;
  padding: 20px var(--pad, 20px) 22px;
  border-bottom: 1px solid var(--h);
  transition: background-color .18s;
}
#solio-practice .sp-field:last-child { border-bottom: 0; }
#solio-practice .sp-field:focus-within { background: #f7f7f7; }
#solio-practice .sp-field-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}
#solio-practice .sp-label {
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -.025em;
  cursor: pointer;
}
#solio-practice .sp-field-meta {
  font-size: 14px;
  color: #555;
  letter-spacing: -.015em;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
#solio-practice .sp-field-meta-err {
  color: #dc2626;
  font-weight: 800;
}
#solio-practice .sp-control-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
#solio-practice .sp-input-row {
  flex: 1 1 auto;
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}
#solio-practice .sp-input {
  width: 100%;
  min-width: 0;
  margin-left: -.04em;
  padding: 0;
  border: 0;
  border-radius: 0;
  outline: 0;
  background: none;
  color: inherit;
  font-family: inherit;
  font-size: clamp(28px, 3vw, 44px);
  font-weight: 800;
  letter-spacing: -.055em;
  line-height: 1.15;
  font-variant-numeric: tabular-nums;
}
#solio-practice .sp-input-row-err .sp-input { color: #dc2626; }
#solio-practice .sp-unit-badge {
  flex: none;
  font-size: 18px;
  font-weight: 700;
  color: #555;
  white-space: nowrap;
}
#solio-practice .sp-steppers {
  flex: none;
  display: inline-flex;
  border: 1px solid rgba(10, 10, 10, .24);
  background: #fff;
}
#solio-practice .sp-step-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  font-size: 20px;
  font-weight: 600;
  line-height: 1;
  color: #0a0a0a;
  user-select: none;
  transition: background-color .16s, color .16s;
}
#solio-practice .sp-step-btn + .sp-step-btn {
  border-left: 1px solid rgba(10, 10, 10, .24);
}
#solio-practice .sp-step-btn:active {
  background: #0a0a0a;
  color: #fff;
}
#solio-practice .sp-range-wrap {
  display: flex;
  align-items: center;
  padding-top: 2px;
}
#solio-practice .sp-range {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 6px;
  border-radius: 0;
  background: linear-gradient(90deg, #0a0a0a 0%, #0a0a0a var(--pct, 0%), #e2e2e2 var(--pct, 0%), #e2e2e2 100%);
  outline: none;
  cursor: pointer;
}
#solio-practice .sp-range::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid #0a0a0a;
  background: #fff;
  box-shadow: 0 1px 3px rgba(10, 10, 10, .24);
  transition: transform .15s;
}
#solio-practice .sp-range::-moz-range-thumb {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: 2px solid #0a0a0a;
  background: #fff;
  box-shadow: 0 1px 3px rgba(10, 10, 10, .24);
}
#solio-practice .sp-range:focus-visible::-webkit-slider-thumb {
  background: #0a0a0a;
  box-shadow: 0 0 0 3px #fff, 0 0 0 5px #0a0a0a;
}

/* 오른쪽 검은 손익 장부 무대 */
#solio-practice .sp-pane-result {
  min-width: 0;
  background: #0a0a0a;
  color: #fff;
}
#solio-practice .sp-live {
  display: flex;
  flex-direction: column;
  height: 100%;
}
#solio-practice .sp-hero {
  padding: 28px var(--pad, 20px) 0;
}
#solio-practice .sp-hero-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
#solio-practice .sp-hero-label {
  font-size: 15px;
  font-weight: 600;
  color: rgba(255, 255, 255, .76);
}
#solio-practice .sp-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 28px;
  padding: 0 12px;
  border: 1px solid rgba(255, 255, 255, .24);
  font-size: 13px;
  font-weight: 700;
  letter-spacing: -.02em;
  white-space: nowrap;
}
#solio-practice .sp-badge::before {
  content: "";
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #fff;
}
#solio-practice .sp-badge[data-tone="positive"] {
  border-color: rgba(34, 197, 94, .5);
  color: #86efac;
}
#solio-practice .sp-badge[data-tone="positive"]::before { background: #22c55e; }
#solio-practice .sp-badge[data-tone="negative"],
#solio-practice .sp-badge[data-tone="error"] {
  border-color: rgba(248, 113, 113, .55);
  color: #fca5a5;
}
#solio-practice .sp-badge[data-tone="negative"]::before,
#solio-practice .sp-badge[data-tone="error"]::before { background: #ef4444; }
#solio-practice .sp-hero-val {
  display: block;
  margin: 8px 0 0 -.045em;
  font-size: min(6.2vw, 76px, (46vw - 2 * var(--pad, 20px)) / var(--n, 1) / .54);
  font-weight: 800;
  letter-spacing: -.06em;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
#solio-practice .sp-hero-val[data-tone="negative"] { color: #fca5a5; }
#solio-practice .sp-hero-val[data-tone="error"] {
  font-size: min(3.8vw, 44px);
  color: #fca5a5;
}
#solio-practice .sp-msg {
  padding: 12px var(--pad, 20px) 22px;
  font-size: 15px;
  line-height: 1.65;
  color: rgba(255, 255, 255, .82);
}
#solio-practice .sp-msg-err { color: #fca5a5; font-weight: 600; }
#solio-practice .sp-whole { white-space: nowrap; }

/* 그래프 문법: 각진 가로 막대, 모서리 0, 값 직접 표기, 강조색은 남는 돈(#fed027) 또는 적자(#ef4444) 한 곳만 */
#solio-practice .sp-visuals {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 20px var(--pad, 20px) 24px;
  border-top: 1px solid var(--hd);
}
#solio-practice .sp-visuals[hidden] { display: none; }
#solio-practice .sp-viz-block {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
#solio-practice .sp-viz-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 14px;
}
#solio-practice .sp-viz-title {
  font-weight: 700;
  color: #fff;
}
#solio-practice .sp-viz-sum {
  font-weight: 600;
  color: rgba(255, 255, 255, .76);
  font-variant-numeric: tabular-nums;
}
#solio-practice .sp-bar-track {
  position: relative;
  display: flex;
  width: 100%;
  height: 14px;
  background: rgba(255, 255, 255, .12);
  overflow: hidden;
}
#solio-practice .sp-seg-cost {
  height: 100%;
  background: #525252;
  transition: width .2s;
}
#solio-practice .sp-seg-fixed {
  height: 100%;
  background: #8e8e8e;
  transition: width .2s;
}
#solio-practice .sp-seg-net {
  height: 100%;
  background: #fed027;
  transition: width .2s;
}
#solio-practice .sp-deficit-sub {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 2px;
}
#solio-practice .sp-deficit-sub[hidden] { display: none; }
#solio-practice .sp-deficit-track {
  display: flex;
  width: 100%;
  height: 14px;
  background: rgba(255, 255, 255, .12);
  overflow: hidden;
}
#solio-practice .sp-seg-rev {
  height: 100%;
  background: #fff;
  transition: width .2s;
}
#solio-practice .sp-seg-loss {
  height: 100%;
  background: repeating-linear-gradient(-45deg, #ef4444, #ef4444 5px, #991b1b 5px, #991b1b 10px);
  transition: width .2s;
}
#solio-practice .sp-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  font-size: 13px;
  color: rgba(255, 255, 255, .78);
  font-variant-numeric: tabular-nums;
}
#solio-practice .sp-leg-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
#solio-practice .sp-swatch {
  flex: none;
  width: 9px;
  height: 9px;
}
#solio-practice .sp-swatch-cost { background: #525252; }
#solio-practice .sp-swatch-fixed { background: #8e8e8e; }
#solio-practice .sp-swatch-net { background: #fed027; }
#solio-practice .sp-swatch-rev { background: #fff; }
#solio-practice .sp-swatch-loss { background: #ef4444; }

/* 손익분기 수량 비교 막대 */
#solio-practice .sp-bep-track {
  position: relative;
  width: 100%;
  height: 12px;
  background: rgba(255, 255, 255, .12);
}
#solio-practice .sp-bep-track[hidden] { display: none; }
#solio-practice .sp-bep-fill {
  height: 100%;
  background: #fff;
  transition: width .2s, background-color .2s;
}
#solio-practice .sp-bep-fill[data-behind="true"] {
  background: #ef4444;
}
#solio-practice .sp-bep-mark {
  position: absolute;
  top: -4px;
  bottom: -4px;
  width: 2px;
  background: #fed027;
}
#solio-practice .sp-bep-note {
  font-size: 13px;
  color: rgba(255, 255, 255, .76);
  font-variant-numeric: tabular-nums;
}

#solio-practice .sp-table {
  margin-top: auto;
  border-top: 1px solid var(--hd);
}
#solio-practice .sp-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  min-height: 54px;
  padding: 0 var(--pad, 20px);
  border-bottom: 1px solid var(--hd);
}
#solio-practice .sp-row:last-child { border-bottom: 0; }
#solio-practice .sp-row dt {
  flex: none;
  font-size: 14px;
  font-weight: 500;
  color: rgba(255, 255, 255, .72);
}
#solio-practice .sp-row dd {
  min-width: 0;
  text-align: right;
  font-size: clamp(17px, 1.65vw, 23px);
  font-weight: 400;
  letter-spacing: -.04em;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}
#solio-practice .sp-row-key dd { font-weight: 800; }

/* 하단 앱 내려받기와 맞춤 설정 상담 연결 */
#solio-practice .sp-order {
  display: grid;
  grid-template-columns: minmax(0, 1.04fr) minmax(0, .96fr);
  border-top: 1px solid #0a0a0a;
  border-bottom: 1px solid var(--h);
}
#solio-practice .sp-order-text {
  padding: 22px var(--pad, 20px) 24px;
  border-right: 1px solid var(--h);
  font-size: 14px;
  letter-spacing: -.015em;
  line-height: 1.7;
}
#solio-practice .sp-order-h {
  font-size: 15px;
  font-weight: 800;
  margin-bottom: 4px;
}
#solio-practice .sp-links {
  display: grid;
  grid-template-columns: 1fr 1fr;
}
#solio-practice .sp-links .sp-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 88px;
  padding: 0 var(--pad, 20px);
  font-size: clamp(17px, 1.6vw, 22px);
  font-weight: 800;
  letter-spacing: -.045em;
  line-height: 1.25;
  transition: background-color .2s, color .2s;
}
#solio-practice .sp-links .sp-btn + .sp-btn { border-left: 1px solid var(--h); }
#solio-practice .sp-links .sp-btn::after {
  content: "";
  flex: none;
  width: 9px;
  height: 9px;
  margin: 0 3px 0 auto;
  border: solid currentColor;
  border-width: 2px 2px 0 0;
  transform: rotate(45deg);
}
#solio-practice .sp-links .sp-btn:focus-visible,
#solio-practice .sp-btn-quiet:focus-visible {
  outline: 0;
  background: #0a0a0a;
  color: #fff;
}
@media (hover: hover) {
  #solio-practice .sp-preset-btn:not([aria-pressed="true"]):hover { font-weight: 800; }
  #solio-practice .sp-btn-quiet:hover { background: #0a0a0a; color: #fff; border-color: #0a0a0a; }
  #solio-practice .sp-step-btn:hover { background: #0a0a0a; color: #fff; }
  #solio-practice .sp-range:hover::-webkit-slider-thumb { transform: scale(1.12); }
  #solio-practice .sp-links .sp-btn:hover { background: #0a0a0a; color: #fff; }
}
@media (max-width: 960px) {
  #solio-practice .sp-workbench,
  #solio-practice .sp-order {
    grid-template-columns: 1fr;
  }
  #solio-practice .sp-order-text { border-right: 0; border-bottom: 1px solid var(--h); }
  #solio-practice .sp-hero-val {
    font-size: min(12.5vw, 72px, (100vw - 2 * var(--pad, 20px)) / var(--n, 1) / .54);
  }
  #solio-practice .sp-hero-val[data-tone="error"] { font-size: min(8.2vw, 40px); }
}
@media (max-width: 560px), (max-width: 1100px) and (orientation: portrait) {
  #solio-practice { font-size: 15px; }
  #solio-practice .sp-nw { white-space: nowrap; }
#solio-practice .sp-toolbar {
    padding: 14px var(--pad, 20px);
    gap: 10px 12px;
  }
  #solio-practice .sp-presets {
    width: 100%;
    display: flex;
  }
  #solio-practice .sp-preset-btn {
    flex: 1 1 0;
    padding: 0 6px;
    font-size: 14px;
    text-align: center;
  }
  #solio-practice .sp-unit-guide {
    flex: 1 1 100%;
    font-size: 14px;
  }
  #solio-practice .sp-field {
    padding: 16px var(--pad, 20px) 18px;
  }
  #solio-practice .sp-input {
    font-size: min(8.8vw, 40px);
  }
  #solio-practice .sp-links {
    grid-template-columns: 1fr;
  }
  #solio-practice .sp-links .sp-btn {
    min-height: 66px;
    font-size: 19px;
  }
  #solio-practice .sp-links .sp-btn + .sp-btn {
    border-left: 0;
    border-top: 1px solid var(--h);
  }
}
`;

const PRESETS = [
  {
    id: 'cafe',
    name: '카페',
    unit: '잔',
    guide: '음료 1잔 기준 예시 값입니다. 숫자를 직접 적거나 막대와 단추로 바꾸면 바로 계산합니다.',
    labels: {
      price: '한 잔 판매 가격',
      qty: '월 판매 잔 수',
      unitCost: '한 잔 재료와 포장비',
      fixedCost: '월 고정비'
    },
    defaults: {
      price: '4,000',
      qty: '2,000',
      unitCost: '1,200',
      fixedCost: '4,000,000'
    },
    sliders: {
      price: { min: 1000, max: 15000, step: 100 },
      qty: { min: 0, max: 6000, step: 50 },
      unitCost: { min: 0, max: 8000, step: 100 },
      fixedCost: { min: 0, max: 15000000, step: 100000 }
    }
  },
  {
    id: 'house',
    name: '인테리어',
    unit: '건',
    guide: '욕실 공사 1건 기준 예시 값입니다. 숫자를 직접 적거나 막대와 단추로 바꾸면 바로 계산합니다.',
    labels: {
      price: '건당 공사 금액',
      qty: '월 공사 건수',
      unitCost: '건당 자재와 인건비',
      fixedCost: '월 고정비'
    },
    defaults: {
      price: '4,200,000',
      qty: '4',
      unitCost: '2,600,000',
      fixedCost: '3,000,000'
    },
    sliders: {
      price: { min: 500000, max: 20000000, step: 100000 },
      qty: { min: 0, max: 20, step: 1 },
      unitCost: { min: 0, max: 15000000, step: 100000 },
      fixedCost: { min: 0, max: 15000000, step: 100000 }
    }
  },
  {
    id: 'class',
    name: '소규모 수업',
    unit: '명',
    guide: '수강생 1명 기준 예시 값입니다. 숫자를 직접 적거나 막대와 단추로 바꾸면 바로 계산합니다.',
    labels: {
      price: '1인 수강료',
      qty: '월 수강 인원',
      unitCost: '인당 재료와 진행비',
      fixedCost: '월 고정비'
    },
    defaults: {
      price: '65,000',
      qty: '40',
      unitCost: '15,000',
      fixedCost: '1,200,000'
    },
    sliders: {
      price: { min: 10000, max: 300000, step: 5000 },
      qty: { min: 0, max: 150, step: 2 },
      unitCost: { min: 0, max: 120000, step: 1000 },
      fixedCost: { min: 0, max: 5000000, step: 100000 }
    }
  }
];

const FIELD_ORDER = ['price', 'qty', 'unitCost', 'fixedCost'];

const FIELD_RULES = {
  price: {
    min: 1,
    max: 1000000000,
    isMoney: true,
    rangeHint: '1원부터 10억 원까지 입력 가능합니다'
  },
  qty: {
    min: 0,
    max: 1000000,
    isMoney: false,
    rangeHint: '0부터 100만까지 입력 가능합니다'
  },
  unitCost: {
    min: 0,
    max: 1000000000,
    isMoney: true,
    rangeHint: '0원부터 10억 원까지 입력 가능합니다'
  },
  fixedCost: {
    min: 0,
    max: 1000000000,
    isMoney: true,
    rangeHint: '0원부터 10억 원까지 입력 가능합니다'
  }
};

const COPY = {
  missing: '비어 있는 칸이 있습니다. 판매 가격, 월 수량, 건당 원가, 월 고정비 네 칸을 모두 입력하면 바로 계산합니다.',
  invalidDigits: '숫자만 입력할 수 있습니다. 0 이상의 정수로 다시 적으면 바로 계산합니다.',
  invalidRange: '입력 범위를 벗어난 항목이 있습니다. 판매 가격은 1원부터 10억 원까지, 월 수량은 0부터 100만까지, 원가와 월 고정비는 0원부터 10억 원까지 정수로 입력합니다.',
  noBep: '판매 가격이 건당 원가 이하라 수량을 늘려도 본전이 되지 않습니다. 판매 가격을 높이거나 건당 원가를 낮춰야 이익이 남습니다.',
  orderHeading: 'PC 앱과 맞춤 설정',
  orderNotice: '무료 회원용 PC 앱 솔리오에서는 가게 가격표를 바탕으로 견적 계산과 매출 장부, 지원사업 공고 비교를 바로 씁니다. 담당자와 주문 업무 하나를 함께 맞추는 유료 맞춤 설정은 1회 49만 원(부가세 별도)이며, 상담을 신청할 때는 결제하지 않습니다.'
};

const numFormatter = new Intl.NumberFormat('ko-KR');

function formatNum(value) {
  const normalized = value === 0 ? 0 : value;
  return numFormatter.format(normalized);
}

function parsePlainInteger(trimmed) {
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(trimmed)) return null;
  const digits = trimmed.replace(/,/g, '');
  const num = Number(digits);
  return Number.isSafeInteger(num) ? num : null;
}

function isAutoCommaEdit(prev, next) {
  if (typeof prev !== 'string' || !prev.includes(',') || !/^[\d,]+$/.test(next) || !/\d/.test(next)) return false;
  if (Math.abs(prev.length - next.length) > 1) return false;
  let p = 0;
  const minLen = Math.min(prev.length, next.length);
  while (p < minLen && prev.charCodeAt(p) === next.charCodeAt(p)) p += 1;
  let s = 0;
  while (s < minLen - p && prev.charCodeAt(prev.length - 1 - s) === next.charCodeAt(next.length - 1 - s)) s += 1;
  const prevMid = prev.slice(p, prev.length - s);
  const nextMid = next.slice(p, next.length - s);
  return prevMid.length <= 1 && nextMid.length <= 1 && !nextMid.includes(',');
}

function caretAfterDigits(text, digitsBefore, skipLeadingComma) {
  if (digitsBefore <= 0) return skipLeadingComma && text.charAt(0) === ',' ? 1 : 0;
  let seen = 0;
  let pos = 0;
  while (pos < text.length) {
    if (/\d/.test(text.charAt(pos))) {
      seen += 1;
      if (seen === digitsBefore) {
        let out = pos + 1;
        if (skipLeadingComma && text.charAt(out) === ',') out += 1;
        return out;
      }
    }
    pos += 1;
  }
  return text.length;
}

function bepQuestionLabel(preset) {
  if (!preset || !preset.unit) return '몇 개 팔아야 본전인지';
  if (preset.id === 'class' || preset.unit === '명') return '몇 명 모여야 본전인지';
  if (preset.id === 'house' || preset.unit === '건') return '몇 건 맡아야 본전인지';
  return '몇 ' + preset.unit + ' 팔아야 본전인지';
}

function formatSignedMoney(value) {
  const normalized = value === 0 ? 0 : value;
  if (normalized < 0) {
    return '-' + formatNum(Math.abs(normalized)) + '원';
  }
  return formatNum(normalized) + '원';
}

function roundSharesTo100(amounts) {
  let total = 0;
  for (let i = 0; i < amounts.length; i += 1) total += amounts[i];
  if (total <= 0) {
    const zeros = [];
    for (let i = 0; i < amounts.length; i += 1) zeros.push(0);
    return zeros;
  }
  const floors = [];
  const rems = [];
  let sum = 0;
  for (let i = 0; i < amounts.length; i += 1) {
    const exact = (amounts[i] / total) * 100;
    const fl = Math.floor(exact);
    floors.push(fl);
    rems.push({ idx: i, frac: exact - fl });
    sum += fl;
  }
  rems.sort(function (a, b) {
    if (b.frac !== a.frac) return b.frac - a.frac;
    return a.idx - b.idx;
  });
  let diff = 100 - sum;
  for (let i = 0; i < rems.length && diff > 0; i += 1) {
    floors[rems[i].idx] += 1;
    diff -= 1;
  }
  return floors;
}

// 한 칸에 적힌 수 하나를 읽는다. 쉼표는 천 단위에 맞을 때만, 붙은 말은 그 칸의 단위일 때만 받는다.
// 「3, 4건」처럼 수가 둘이거나 다른 말이 섞이면 읽지 않고 적으신 그대로 둔다
function parseSteppableInteger(raw, unit) {
  if (raw === undefined || raw === null) return null;
  let s = String(raw).trim();
  if (s === '') return '';
  s = s.replace(/[\uFF10-\uFF19]/g, function (ch) {
    return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
  });
  const parts = /^(\d{1,3}(?:,\d{3})+|\d+)\s*(억|만|천)?\s*(\D*)$/.exec(s);
  if (!parts || (parts[3] && parts[3] !== unit)) return null;
  const mult = { 억: 100000000, 만: 10000, 천: 1000 }[parts[2]] || 1;
  const num = Number(parts[1].replace(/,/g, '')) * mult;
  if (!Number.isSafeInteger(num)) return null;
  return num;
}

function el(tag, attrs, children) {
  const node = document.createElement(tag);
  if (attrs) {
    const keys = Object.keys(attrs);
    for (let i = 0; i < keys.length; i += 1) {
      const k = keys[i];
      const v = attrs[k];
      if (v === undefined || v === null) continue;
      if (k === 'className') {
        node.className = v;
      } else if (k === 'text') {
        node.textContent = v;
      } else {
        node.setAttribute(k, String(v));
      }
    }
  }
  if (Array.isArray(children)) {
    for (let i = 0; i < children.length; i += 1) {
      const child = children[i];
      if (child === undefined || child === null) continue;
      if (typeof child === 'string') {
        node.appendChild(document.createTextNode(child));
      } else {
        node.appendChild(child);
      }
    }
  }
  return node;
}

function ensureStyles(doc) {
  if (!doc || !doc.head) return;
  if (doc.getElementById(STYLE_ID)) return;
  const styleEl = doc.createElement('style');
  styleEl.id = STYLE_ID;
  styleEl.textContent = CSS_TEXT;
  doc.head.appendChild(styleEl);
}

export function evaluatePracticeInputs(rawValues, preset) {
  const parsed = {};
  const fieldStates = {};
  let hasEmpty = false;
  let hasNonDigit = false;
  let hasOutOfRange = false;
  let firstInvalidKey = null;

  for (let i = 0; i < FIELD_ORDER.length; i += 1) {
    const key = FIELD_ORDER[i];
    const rule = FIELD_RULES[key];
    const raw = rawValues && rawValues[key] !== undefined && rawValues[key] !== null
      ? String(rawValues[key])
      : '';
    const trimmed = raw.trim();

    if (trimmed === '') {
      hasEmpty = true;
      if (!firstInvalidKey) firstInvalidKey = key;
      fieldStates[key] = { valid: false, reason: 'empty', hint: '입력이 필요합니다' };
      continue;
    }

    const num = parsePlainInteger(trimmed);
    if (num === null) {
      hasNonDigit = true;
      if (!firstInvalidKey) firstInvalidKey = key;
      fieldStates[key] = { valid: false, reason: 'format', hint: '0 이상의 정수만 입력 가능합니다' };
      continue;
    }

    if (num < rule.min || num > rule.max) {
      hasOutOfRange = true;
      if (!firstInvalidKey) firstInvalidKey = key;
      fieldStates[key] = { valid: false, reason: 'range', hint: rule.rangeHint };
      continue;
    }

    parsed[key] = num;
    const unitSuffix = rule.isMoney ? '원' : preset.unit;
    fieldStates[key] = {
      valid: true,
      reason: 'ok',
      hint: formatNum(num) + unitSuffix
    };
  }

  if (hasNonDigit || hasOutOfRange) {
    return {
      ok: false,
      tone: 'error',
      badgeText: '입력 확인',
      firstInvalidKey,
      fieldStates,
      netText: '확인 필요',
      bepText: '확인 필요',
      marginText: '확인 필요',
      gapText: '입력값 확인',
      shortfallText: '입력값 확인',
      message: hasNonDigit ? COPY.invalidDigits : COPY.invalidRange
    };
  }

  if (hasEmpty) {
    return {
      ok: false,
      tone: 'error',
      badgeText: '입력 확인',
      firstInvalidKey,
      fieldStates,
      netText: '입력 대기',
      bepText: '입력 대기',
      marginText: '입력 대기',
      gapText: '항목 입력 필요',
      shortfallText: '항목 입력 필요',
      message: COPY.missing
    };
  }

  const price = parsed.price;
  const qty = parsed.qty;
  const unitCost = parsed.unitCost;
  const fixedCost = parsed.fixedCost;

  const revenue = price * qty;
  const variableCost = unitCost * qty;
  const totalCost = variableCost + fixedCost;
  const rawMargin = price - unitCost;
  const margin = rawMargin === 0 ? 0 : rawMargin;
  const rawNet = margin * qty - fixedCost;
  const net = rawNet === 0 ? 0 : rawNet;

  const netText = formatSignedMoney(net);
  const marginText = formatSignedMoney(margin);
  const breakdown = {
    price,
    qty,
    unitCost,
    fixedCost,
    revenue,
    variableCost,
    totalCost,
    margin
  };

  if (margin > 0) {
    const bep = fixedCost === 0 ? 0 : Math.floor((fixedCost + margin - 1) / margin);
    const bepText = formatNum(bep) + preset.unit;

    if (net >= 0) {
      const surplusQty = qty - bep;
      let gapText;
      let msg;
      if (net > 0) {
        const profitSentence = totalCost > 0
          ? '예상 매출 ' + formatNum(revenue) + '원에서 총비용 ' + formatNum(totalCost) + '원을 빼고 ' + formatNum(net) + '원이 남습니다.'
          : '예상 매출 ' + formatNum(revenue) + '원이 비용 없이 그대로 남습니다.';
        if (surplusQty > 0) {
          gapText = '본전보다 ' + formatNum(surplusQty) + preset.unit + ' 여유';
          msg = profitSentence + ' 본전이 되는 월 ' + formatNum(bep) + preset.unit + '보다 ' + formatNum(surplusQty) + preset.unit + ' 여유가 있습니다.';
        } else {
          gapText = '최소 흑자 수량 도달';
          msg = profitSentence + ' 현재 수량은 적자를 면하는 최소 기준인 월 ' + formatNum(bep) + preset.unit + '입니다.';
        }
      } else {
        gapText = '본전 수량 일치';
        msg = '예상 매출과 총비용이 같아 이번 달 예상 남는 돈은 0원입니다. 현재 수량은 본전이 되는 월 ' + formatNum(bep) + preset.unit + '입니다.';
      }

      return {
        ok: true,
        tone: 'positive',
        badgeText: net > 0 ? '흑자 예상' : '본전',
        firstInvalidKey: null,
        fieldStates,
        net,
        bep,
        breakdown,
        netText,
        bepText,
        marginText,
        gapText,
        shortfallText: '없음',
        message: msg
      };
    }

    const shortfall = Math.abs(net);
    const neededQty = bep - qty;

    return {
      ok: true,
      tone: 'negative',
      badgeText: '적자 예상',
      firstInvalidKey: null,
      fieldStates,
      net,
      bep,
      shortfall,
      neededQty,
      breakdown,
      netText,
      bepText,
      marginText,
      gapText: formatNum(neededQty) + preset.unit + ' 더 필요',
      shortfallText: formatNum(shortfall) + '원 부족',
      message: '총비용이 예상 매출보다 ' + formatNum(shortfall) + '원 많아 적자입니다. 본전이 되는 수량은 월 ' + formatNum(bep) + preset.unit + '이며, 적자를 면하려면 현재보다 ' + formatNum(neededQty) + preset.unit + ' 더 필요합니다.'
    };
  }

  if (fixedCost === 0 && margin === 0) {
    return {
      ok: true,
      tone: 'neutral',
      badgeText: '손익 0원',
      firstInvalidKey: null,
      fieldStates,
      net: 0,
      bep: null,
      breakdown,
      netText: '0원',
      bepText: '모든 수량 손익 0원',
      marginText: '0원',
      gapText: '모든 수량에서 손익 0원',
      shortfallText: '없음',
      message: '판매 가격과 건당 원가가 같고 월 고정비가 0원이라 어느 수량에서든 남는 돈이 0원입니다. 판매 가격을 높이거나 건당 원가를 낮춰야 이익이 남습니다.'
    };
  }

  if (fixedCost === 0 && margin < 0) {
    const unitLoss = Math.abs(margin);
    const zeroOnlyText = '0' + preset.unit + '에서만 손익 0원';
    const isClass = preset.id === 'class';

    if (qty === 0) {
      return {
        ok: true,
        tone: 'neutral',
        badgeText: '손익 0원',
        firstInvalidKey: null,
        fieldStates,
        net: 0,
        bep: null,
        breakdown,
        netText: '0원',
        bepText: zeroOnlyText,
        marginText,
        gapText: isClass ? '1명 이상 수강 시 적자' : '1' + preset.unit + ' 이상 판매 시 적자',
        shortfallText: '없음',
        message: isClass
          ? '월 고정비가 0원이라 0명일 때만 손익이 0원이며, 수강생이 1명 늘어날 때마다 ' + formatNum(unitLoss) + '원씩 적자가 납니다.'
          : '월 고정비가 0원이라 0' + preset.unit + '일 때만 손익이 0원이며, 1' + preset.unit + ' 늘어날 때마다 ' + formatNum(unitLoss) + '원씩 적자가 납니다.'
      };
    }

    const shortfall = Math.abs(net);
    return {
      ok: true,
      tone: 'negative',
      badgeText: '적자 예상',
      firstInvalidKey: null,
      fieldStates,
      net,
      bep: null,
      shortfall,
      breakdown,
      netText,
      bepText: zeroOnlyText,
      marginText,
      gapText: zeroOnlyText,
      shortfallText: formatNum(shortfall) + '원 부족',
      message: '건당 원가가 판매 가격보다 ' + formatNum(unitLoss) + '원 높아 이번 달은 ' + formatNum(shortfall) + '원 적자입니다. 수량이 늘수록 적자가 커지므로 가격이나 원가를 먼저 조정해야 합니다.'
    };
  }

  const shortfall = Math.abs(net);
  return {
    ok: true,
    tone: 'negative',
    badgeText: '적자 예상',
    firstInvalidKey: null,
    fieldStates,
    net,
    bep: null,
    shortfall,
    breakdown,
    netText,
    bepText: '산출 불가',
    marginText,
    gapText: '수량 추가만으로 도달 불가',
    shortfallText: formatNum(shortfall) + '원 부족',
    message: '이번 달은 총비용이 예상 매출보다 ' + formatNum(shortfall) + '원 많아 적자입니다. ' + COPY.noBep
  };
}

export function initSolioPractice(sectionEl) {
  const doc = sectionEl ? sectionEl.ownerDocument : document;
  const root = sectionEl || doc.getElementById('solio-practice');
  if (!root || root.dataset.spReady === 'true') return null;

  ensureStyles(doc);
  root.dataset.spReady = 'true';

  const mount = root.querySelector('#sp-calc-mount') || root;

  let currentPresetIndex = 0;

  const presetButtons = [];
  const presetBar = el('div', {
    className: 'sp-presets',
    role: 'group',
    'aria-label': '업종 예시 선택'
  });

  for (let i = 0; i < PRESETS.length; i += 1) {
    const p = PRESETS[i];
    const btn = el('button', {
      type: 'button',
      className: 'sp-preset-btn',
      'data-preset': p.id,
      'aria-pressed': i === 0 ? 'true' : 'false',
      text: p.name
    });
    btn.addEventListener('click', function () {
      selectPreset(i);
      flushRemember();
    });
    presetButtons.push(btn);
    presetBar.appendChild(btn);
  }

  const unitGuide = el('p', {
    id: 'sp-unit-guide',
    className: 'sp-unit-guide',
    text: PRESETS[0].guide
  });

  const resetBtn = el('button', {
    type: 'button',
    className: 'sp-btn sp-btn-quiet',
    text: '예시 값으로 되돌리기'
  });

  const fieldRefs = {};
  const fieldsGrid = el('div', { className: 'sp-fields' });

  function syncSliderStyle(rangeEl) {
    const min = Number(rangeEl.min) || 0;
    const max = Number(rangeEl.max) || 100;
    const val = Number(rangeEl.value) || 0;
    const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
    rangeEl.style.setProperty('--pct', pct.toFixed(2) + '%');
  }

  function syncRangeToValue(rangeEl, n, preset, key) {
    const rule = FIELD_RULES[key];
    const sCfg = preset.sliders[key];
    const step = sCfg.step;
    const clamped = Math.max(rule.min, Math.min(rule.max, n));
    const lowestAligned = rule.min + ((clamped - rule.min) % step);
    const targetMin = Math.min(sCfg.min, clamped);
    const stepsFromLowest = targetMin > lowestAligned
      ? Math.floor((targetMin - lowestAligned) / step)
      : 0;
    const effectiveMin = lowestAligned + stepsFromLowest * step;
    const wantedMax = Math.min(rule.max, Math.max(sCfg.max, clamped));
    const maxAlignedBelowRule = effectiveMin + Math.floor((rule.max - effectiveMin) / step) * step;
    const wantedAligned = effectiveMin + Math.ceil((wantedMax - effectiveMin) / step) * step;
    const effectiveMax = Math.min(maxAlignedBelowRule, wantedAligned);

    rangeEl.min = String(effectiveMin);
    rangeEl.max = String(effectiveMax);
    rangeEl.step = String(step);
    rangeEl.value = String(clamped);
    syncSliderStyle(rangeEl);
  }

  for (let i = 0; i < FIELD_ORDER.length; i += 1) {
    const key = FIELD_ORDER[i];
    const rule = FIELD_RULES[key];
    const sliderCfg = PRESETS[0].sliders[key];
    const inputId = 'sp-input-' + key;
    const metaId = 'sp-meta-' + key;
    const labelText = PRESETS[0].labels[key];

    const labelEl = el('label', {
      className: 'sp-label',
      for: inputId,
      text: labelText
    });
    const metaEl = el('p', {
      id: metaId,
      className: 'sp-field-meta'
    });
    const topRow = el('div', { className: 'sp-field-top' }, [labelEl, metaEl]);

    const inputEl = el('input', {
      id: inputId,
      className: 'sp-input',
      type: 'text',
      inputmode: 'numeric',
      autocomplete: 'off',
      spellcheck: 'false',
      'aria-invalid': 'false',
      'aria-describedby': metaId + ' sp-unit-guide'
    });
    function syncPrev(val) {
      inputEl._spPrev = parsePlainInteger(String(val || '').trim()) !== null ? String(val) : '';
    }
    inputEl.value = PRESETS[0].defaults[key];
    syncPrev(inputEl.value);

    const unitEl = el('span', {
      className: 'sp-unit-badge',
      'aria-hidden': 'true',
      text: rule.isMoney ? '원' : PRESETS[0].unit
    });

    const rowEl = el('div', { className: 'sp-input-row' }, [inputEl, unitEl]);

    const downBtn = el('button', {
      type: 'button',
      className: 'sp-step-btn',
      'aria-label': labelText + ' 줄이기',
      text: '−'
    });
    const upBtn = el('button', {
      type: 'button',
      className: 'sp-step-btn',
      'aria-label': labelText + ' 늘리기',
      text: '+'
    });
    const steppersEl = el('div', { className: 'sp-steppers' }, [downBtn, upBtn]);
    const controlLine = el('div', { className: 'sp-control-line' }, [rowEl, steppersEl]);

    const rangeEl = el('input', {
      type: 'range',
      className: 'sp-range',
      min: sliderCfg.min,
      max: sliderCfg.max,
      step: sliderCfg.step,
      value: String(parsePlainInteger(PRESETS[0].defaults[key]) ?? 0),
      'aria-label': labelText + ' 조절 막대'
    });
    syncSliderStyle(rangeEl);
    const rangeWrap = el('div', { className: 'sp-range-wrap' }, [rangeEl]);

    let singleKeyEdit = false;
    let sawBeforeInput = false;
    inputEl.addEventListener('beforeinput', function (event) {
      sawBeforeInput = true;
      const t = event && event.inputType ? event.inputType : '';
      const selSpan = typeof inputEl.selectionStart === 'number' && typeof inputEl.selectionEnd === 'number'
        ? Math.abs(inputEl.selectionEnd - inputEl.selectionStart)
        : 0;
      if ((t === 'deleteContentBackward' || t === 'deleteContentForward') && selSpan <= 1) {
        singleKeyEdit = true;
      } else if (t === 'insertText' && typeof event.data === 'string' && /^\d$/.test(event.data) && selSpan <= 1) {
        singleKeyEdit = true;
      } else {
        singleKeyEdit = false;
      }
    });

    inputEl.addEventListener('input', function (event) {
      const allowKeyEdit = sawBeforeInput ? singleKeyEdit : true;
      singleKeyEdit = false;
      sawBeforeInput = false;
      const rawVal = inputEl.value;
      const prevVal = typeof inputEl._spPrev === 'string' ? inputEl._spPrev : '';
      const trimmed = rawVal.trim();
      const sel = typeof inputEl.selectionStart === 'number' ? inputEl.selectionStart : null;
      const digitsBefore = sel !== null ? rawVal.slice(0, sel).replace(/\D/g, '').length : null;
      const commaEdit = allowKeyEdit && isAutoCommaEdit(prevVal, trimmed);
      let n = parsePlainInteger(trimmed);
      if (n === null && commaEdit) {
        const digits = trimmed.replace(/,/g, '');
        const num = Number(digits);
        if (Number.isSafeInteger(num)) n = num;
      }
      if (n !== null) {
        const digitsOnly = trimmed.replace(/,/g, '');
        let targetText = rawVal;
        if (digitsOnly === '0' || !digitsOnly.startsWith('0')) {
          targetText = formatNum(n);
        } else if (commaEdit) {
          const cleaned = trimmed.replace(/^,+|,+$/g, '').replace(/,{2,}/g, ',');
          targetText = parsePlainInteger(cleaned) !== null ? cleaned : digitsOnly;
        }
        if (targetText !== rawVal) {
          const onlyCommaRemoved = prevVal.replace(/,/g, '') === digitsOnly && prevVal.length > rawVal.length;
          const skipComma = Boolean(onlyCommaRemoved && event && event.inputType === 'deleteContentForward');
          inputEl.value = targetText;
          if (digitsBefore !== null && typeof inputEl.setSelectionRange === 'function') {
            const pos = caretAfterDigits(targetText, digitsBefore, skipComma);
            try { inputEl.setSelectionRange(pos, pos); } catch (err) { /* ignore */ }
          }
        }
        if (n >= rule.min && n <= rule.max) {
          syncRangeToValue(rangeEl, n, PRESETS[currentPresetIndex], key);
        } else {
          const sMin = Number(rangeEl.min);
          const sMax = Number(rangeEl.max);
          rangeEl.value = String(Math.max(sMin, Math.min(sMax, n)));
          syncSliderStyle(rangeEl);
        }
      }
      syncPrev(inputEl.value);
      renderCalculation(false);
      scheduleRemember();
    });
    inputEl.addEventListener('change', function () {
      flushRemember();
    });
    inputEl.addEventListener('blur', function () {
      flushRemember();
    });

    rangeEl.addEventListener('input', function () {
      const n = Number(rangeEl.value);
      inputEl.value = Number.isSafeInteger(n) ? formatNum(n) : rangeEl.value;
      syncPrev(inputEl.value);
      syncSliderStyle(rangeEl);
      renderCalculation(false);
      scheduleRemember();
    });
    rangeEl.addEventListener('change', function () {
      flushRemember();
    });

    function stepBy(dir) {
      const preset = PRESETS[currentPresetIndex];
      const step = preset.sliders[key].step;
      const parsedVal = parseSteppableInteger(inputEl.value, rule.isMoney ? '원' : preset.unit);
      if (parsedVal === null) {
        renderCalculation(false);
        inputEl.focus();
        return;
      }
      const defNum = parsePlainInteger(preset.defaults[key]) ?? 0;
      const base = parsedVal === '' ? defNum : parsedVal;
      const next = Math.max(rule.min, Math.min(rule.max, base + dir * step));
      inputEl.value = formatNum(next);
      syncPrev(inputEl.value);
      syncRangeToValue(rangeEl, next, preset, key);
      renderCalculation(false);
      scheduleRemember();
    }

    downBtn.addEventListener('click', function () { stepBy(-1); });
    upBtn.addEventListener('click', function () { stepBy(1); });

    const fieldWrap = el('div', { className: 'sp-field' }, [topRow, controlLine, rangeWrap]);
    fieldsGrid.appendChild(fieldWrap);
    fieldRefs[key] = { labelEl, inputEl, unitEl, rowEl, metaEl, rangeEl, downBtn, upBtn };
  }

  resetBtn.addEventListener('click', function () {
    applyDefaults(PRESETS[currentPresetIndex]);
    renderCalculation(false);
    flushRemember();
  });

  const formEl = el('form', {
    className: 'sp-pane-form',
    novalidate: 'novalidate'
  }, [fieldsGrid]);

  formEl.addEventListener('submit', function (event) {
    event.preventDefault();
    renderCalculation(true);
  });
  for (let i = 0; i < FIELD_ORDER.length; i += 1) {
    fieldRefs[FIELD_ORDER[i]].inputEl.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter' || event.isComposing) return;
      event.preventDefault();
      renderCalculation(true);
    });
  }

  const badgeEl = el('span', { className: 'sp-badge', 'data-tone': 'positive', text: '흑자 예상' });
  const netValEl = el('strong', { className: 'sp-hero-val' });

  const heroBlock = el('div', { className: 'sp-hero' }, [
    el('div', { className: 'sp-hero-head' }, [
      el('span', { className: 'sp-hero-label', text: '이번 달 예상 남는 돈' }),
      badgeEl
    ]),
    netValEl
  ]);

  const msgEl = el('p', {
    id: 'sp-result-message',
    className: 'sp-msg'
  });

  // 시각 막대 1: 월 매출 구성 (적자일 때는 총비용 기준 원가와 고정비 막대 및 예상 매출과 부족 금액 비교 막대 두 줄로 나란히 보여 준다)
  const revTitleEl = el('span', { className: 'sp-viz-title', text: '월 매출 구성' });
  const revSumEl = el('span', { className: 'sp-viz-sum' });
  const segCostEl = el('span', { className: 'sp-seg-cost' });
  const segFixedEl = el('span', { className: 'sp-seg-fixed' });
  const segNetEl = el('span', { className: 'sp-seg-net' });
  const revTrackEl = el('div', { className: 'sp-bar-track', 'aria-hidden': 'true' }, [
    segCostEl, segFixedEl, segNetEl
  ]);
  const legCostText = el('span');
  const legFixedText = el('span');
  const legThirdSwatch = el('i', { className: 'sp-swatch sp-swatch-net', 'aria-hidden': 'true' });
  const legThirdText = el('span');
  const legThirdItem = el('span', { className: 'sp-leg-item' }, [legThirdSwatch, legThirdText]);
  const revLegendEl = el('div', { className: 'sp-legend' }, [
    el('span', { className: 'sp-leg-item' }, [el('i', { className: 'sp-swatch sp-swatch-cost', 'aria-hidden': 'true' }), legCostText]),
    el('span', { className: 'sp-leg-item' }, [el('i', { className: 'sp-swatch sp-swatch-fixed', 'aria-hidden': 'true' }), legFixedText]),
    legThirdItem
  ]);

  const segRevCoverEl = el('span', { className: 'sp-seg-rev' });
  const segLossEl = el('span', { className: 'sp-seg-loss' });
  const deficitTrackEl = el('div', { className: 'sp-deficit-track', 'aria-hidden': 'true' }, [
    segRevCoverEl, segLossEl
  ]);
  const legRevCoverText = el('span');
  const legLossText = el('span');
  const deficitLegendEl = el('div', { className: 'sp-legend' }, [
    el('span', { className: 'sp-leg-item' }, [el('i', { className: 'sp-swatch sp-swatch-rev', 'aria-hidden': 'true' }), legRevCoverText]),
    el('span', { className: 'sp-leg-item' }, [el('i', { className: 'sp-swatch sp-swatch-loss', 'aria-hidden': 'true' }), legLossText])
  ]);
  const deficitSubWrap = el('div', { className: 'sp-deficit-sub', hidden: 'hidden' }, [
    deficitTrackEl,
    deficitLegendEl
  ]);

  const revVizBlock = el('div', { className: 'sp-viz-block' }, [
    el('div', { className: 'sp-viz-head' }, [
      revTitleEl,
      revSumEl
    ]),
    revTrackEl,
    revLegendEl,
    deficitSubWrap
  ]);

  // 시각 막대 2: 몇 개 팔아야 본전인지 비교
  const bepTitleEl = el('span', { className: 'sp-viz-title', text: bepQuestionLabel(PRESETS[0]) });
  const bepSumEl = el('span', { className: 'sp-viz-sum' });
  const bepFillEl = el('div', { className: 'sp-bep-fill' });
  const bepMarkEl = el('span', { className: 'sp-bep-mark' });
  const bepTrackEl = el('div', { className: 'sp-bep-track', 'aria-hidden': 'true' }, [bepFillEl, bepMarkEl]);
  const bepNoteEl = el('p', { className: 'sp-bep-note' });
  const bepVizBlock = el('div', { className: 'sp-viz-block' }, [
    el('div', { className: 'sp-viz-head' }, [
      bepTitleEl,
      bepSumEl
    ]),
    bepTrackEl,
    bepNoteEl
  ]);

  const visualsWrap = el('div', { className: 'sp-visuals' }, [revVizBlock, bepVizBlock]);

  const bepMetricLabelEl = el('dt', { text: bepQuestionLabel(PRESETS[0]) });
  const bepValEl = el('dd');
  const marginMetricVal = el('dd');
  const gapMetricVal = el('dd');
  const shortfallMetricVal = el('dd');

  const metricsTable = el('dl', { className: 'sp-table' }, [
    el('div', { className: 'sp-row sp-row-key' }, [bepMetricLabelEl, bepValEl]),
    el('div', { className: 'sp-row' }, [el('dt', { text: '건당 남는 금액' }), marginMetricVal]),
    el('div', { className: 'sp-row' }, [el('dt', { text: '본전 수량과 차이' }), gapMetricVal]),
    el('div', { className: 'sp-row' }, [el('dt', { text: '본전까지 모자란 금액' }), shortfallMetricVal])
  ]);

  const liveRegion = el('div', {
    id: 'sp-result-live',
    className: 'sp-live',
    role: 'status',
    'aria-live': 'polite',
    'aria-atomic': 'true'
  }, [heroBlock, msgEl, visualsWrap, metricsTable]);

  const loc = typeof globalThis !== 'undefined' && globalThis.location ? globalThis.location : null;
  const came = loc && loc.search ? loc.search : '';
  const appLink = el('a', {
    className: 'sp-btn sp-btn-primary',
    href: `/shift/solio/${came}#platform`,
    text: '무료 앱 받기'
  });

  const consultLink = el('a', {
    className: 'sp-btn sp-btn-ghost',
    href: `/shift/solio/${came}#solio-consult`,
    text: '유료 맞춤 설정 상담'
  });

  const noticeParts = COPY.orderNotice.split('49만 원(부가세 별도)이며,');
  const orderNoticeChildren = noticeParts.length === 2
    ? [noticeParts[0], el('span', { className: 'sp-nw', text: '49만 원(부가세 별도)이며,' }), noticeParts[1]]
    : [COPY.orderNotice];

  const orderBox = el('div', { className: 'sp-order' }, [
    el('div', { className: 'sp-order-text' }, [
      el('h2', { className: 'sp-order-h', text: COPY.orderHeading }),
      el('p', { className: 'sp-order-p' }, orderNoticeChildren)
    ]),
    el('div', { className: 'sp-links' }, [appLink, consultLink])
  ]);

  const resultPane = el('div', { className: 'sp-pane-result' }, [liveRegion]);
  const workbench = el('div', { className: 'sp-workbench' }, [formEl, resultPane]);
  const toolbar = el('div', { className: 'sp-toolbar' }, [presetBar, unitGuide, resetBtn]);

  mount.replaceChildren(toolbar, workbench, orderBox);

  function applyDefaults(preset) {
    for (let i = 0; i < FIELD_ORDER.length; i += 1) {
      const key = FIELD_ORDER[i];
      const ref = fieldRefs[key];
      const sCfg = preset.sliders[key];
      const defNum = parsePlainInteger(preset.defaults[key]) ?? 0;
      ref.rangeEl.min = String(sCfg.min);
      ref.rangeEl.max = String(sCfg.max);
      ref.rangeEl.step = String(sCfg.step);
      ref.inputEl.value = formatNum(defNum);
      ref.inputEl._spPrev = ref.inputEl.value;
      ref.rangeEl.value = String(defNum);
      syncSliderStyle(ref.rangeEl);
    }
  }

  function selectPreset(nextIndex) {
    currentPresetIndex = nextIndex;
    const preset = PRESETS[currentPresetIndex];

    for (let i = 0; i < presetButtons.length; i += 1) {
      presetButtons[i].setAttribute('aria-pressed', i === currentPresetIndex ? 'true' : 'false');
    }

    unitGuide.textContent = preset.guide;
    const bepLabel = bepQuestionLabel(preset);
    bepTitleEl.textContent = bepLabel;
    bepMetricLabelEl.textContent = bepLabel;

    for (let i = 0; i < FIELD_ORDER.length; i += 1) {
      const key = FIELD_ORDER[i];
      const labelText = preset.labels[key];
      const ref = fieldRefs[key];
      ref.labelEl.textContent = labelText;
      ref.unitEl.textContent = FIELD_RULES[key].isMoney ? '원' : preset.unit;
      ref.downBtn.setAttribute('aria-label', labelText + ' 줄이기');
      ref.upBtn.setAttribute('aria-label', labelText + ' 늘리기');
      ref.rangeEl.setAttribute('aria-label', labelText + ' 조절 막대');
    }

    applyDefaults(preset);
    renderCalculation(false);
  }

  const REMEMBER_INTERVAL_MS = 160;
  let rememberTimer = null;
  let rememberRetryTimer = null;
  let lastRememberAt = 0;
  let lastSavedSignature = '';

  function snapshot() {
    return { i: currentPresetIndex, id: PRESETS[currentPresetIndex].id, v: readRawInputs() };
  }

  function writeHistoryState() {
    if (rememberRetryTimer) {
      clearTimeout(rememberRetryTimer);
      rememberRetryTimer = null;
    }
    const payload = snapshot();
    const sig = JSON.stringify(payload);
    if (sig === lastSavedSignature) return;
    try {
      const prev = history.state || {};
      const nextState = {};
      const keys = Object.keys(prev);
      for (let i = 0; i < keys.length; i += 1) nextState[keys[i]] = prev[keys[i]];
      nextState.solioPractice = payload;
      history.replaceState(nextState, '');
      lastRememberAt = Date.now();
      lastSavedSignature = sig;
    } catch (err) {
      rememberRetryTimer = setTimeout(writeHistoryState, 250);
    }
  }

  function scheduleRemember() {
    const now = Date.now();
    const elapsed = now - lastRememberAt;
    if (elapsed >= REMEMBER_INTERVAL_MS && !rememberTimer) {
      writeHistoryState();
      return;
    }
    if (rememberTimer) clearTimeout(rememberTimer);
    const delay = Math.max(40, REMEMBER_INTERVAL_MS - elapsed);
    rememberTimer = setTimeout(function () {
      rememberTimer = null;
      writeHistoryState();
    }, delay);
  }

  function flushRemember() {
    if (rememberTimer) {
      clearTimeout(rememberTimer);
      rememberTimer = null;
    }
    writeHistoryState();
  }

  function recall() {
    let was = null;
    try { was = history.state && history.state.solioPractice; } catch (err) { was = null; }
    if (!was || !was.v) return false;
    // 2026-12-31에 첫째 업종을 카페로, 셋째를 인테리어로 바꿨다. 그 전 기록에는 업종 이름이 없으니 자리가 그대로인 둘째만 되살린다
    const at = PRESETS.findIndex(function (p) { return p.id === (was.id || (was.i === 1 ? 'class' : '')); });
    if (!PRESETS[at]) return false;
    selectPreset(at);
    const preset = PRESETS[at];
    for (let i = 0; i < FIELD_ORDER.length; i += 1) {
      const key = FIELD_ORDER[i];
      if (typeof was.v[key] === 'string') {
        const ref = fieldRefs[key];
        const rule = FIELD_RULES[key];
        const trimmed = was.v[key].trim();
        const n = parsePlainInteger(trimmed);
        if (n !== null && n >= rule.min && n <= rule.max) {
          ref.inputEl.value = formatNum(n);
          ref.inputEl._spPrev = ref.inputEl.value;
          syncRangeToValue(ref.rangeEl, n, preset, key);
        } else {
          ref.inputEl.value = was.v[key];
          ref.inputEl._spPrev = '';
        }
      }
    }
    lastSavedSignature = JSON.stringify(snapshot());
    return true;
  }

  function readRawInputs() {
    const values = {};
    for (let i = 0; i < FIELD_ORDER.length; i += 1) {
      const key = FIELD_ORDER[i];
      values[key] = fieldRefs[key].inputEl.value;
    }
    return values;
  }

  function updateVisuals(outcome, preset) {
    if (!outcome.ok || !outcome.breakdown) {
      visualsWrap.setAttribute('hidden', 'hidden');
      return;
    }
    visualsWrap.removeAttribute('hidden');
    const b = outcome.breakdown;
    const rev = b.revenue;
    const varCost = b.variableCost;
    const fixCost = b.fixedCost;
    const totCost = b.totalCost;

    if (rev === 0 && totCost === 0) {
      revTitleEl.textContent = '월 매출 구성';
      revSumEl.textContent = '예상 매출 0원';
      deficitSubWrap.setAttribute('hidden', 'hidden');
      segNetEl.style.display = 'none';
      segCostEl.style.width = '0%';
      segFixedEl.style.width = '0%';
      segNetEl.style.width = '0%';
      legThirdItem.style.display = '';
      legCostText.textContent = '재료와 진행 원가 0원';
      legFixedText.textContent = '월 고정비 0원';
      legThirdSwatch.className = 'sp-swatch sp-swatch-net';
      legThirdText.textContent = '매출과 비용이 모두 0원입니다';
    } else if (outcome.net >= 0) {
      revTitleEl.textContent = '월 매출 구성';
      revSumEl.textContent = '예상 매출 ' + formatNum(rev) + '원';
      deficitSubWrap.setAttribute('hidden', 'hidden');
      segNetEl.style.display = outcome.net > 0 ? '' : 'none';
      const base = rev > 0 ? rev : 1;
      const pVar = (varCost / base) * 100;
      const pFix = (fixCost / base) * 100;
      const pNet = Math.max(0, 100 - pVar - pFix);
      segCostEl.style.width = pVar.toFixed(2) + '%';
      segFixedEl.style.width = pFix.toFixed(2) + '%';
      segNetEl.style.width = pNet.toFixed(2) + '%';

      const pcts = roundSharesTo100([varCost, fixCost, outcome.net]);
      legThirdItem.style.display = '';
      legCostText.textContent = '재료와 진행 원가 ' + formatNum(varCost) + '원 (' + pcts[0] + '%)';
      legFixedText.textContent = '월 고정비 ' + formatNum(fixCost) + '원 (' + pcts[1] + '%)';
      legThirdSwatch.className = 'sp-swatch sp-swatch-net';
      legThirdText.textContent = '남는 돈 ' + formatNum(outcome.net) + '원 (' + pcts[2] + '%)';
    } else {
      revTitleEl.textContent = '월 비용과 매출 비교';
      revSumEl.textContent = '총비용 ' + formatNum(totCost) + '원';
      segNetEl.style.display = 'none';
      segNetEl.style.width = '0%';
      const base = totCost > 0 ? totCost : 1;
      const pVar = (varCost / base) * 100;
      const pFix = Math.max(0, 100 - pVar);
      segCostEl.style.width = pVar.toFixed(2) + '%';
      segFixedEl.style.width = pFix.toFixed(2) + '%';

      const costPcts = roundSharesTo100([varCost, fixCost]);
      legCostText.textContent = '재료와 진행 원가 ' + formatNum(varCost) + '원 (' + costPcts[0] + '%)';
      legFixedText.textContent = '월 고정비 ' + formatNum(fixCost) + '원 (' + costPcts[1] + '%)';
      legThirdItem.style.display = 'none';

      const shortfall = Math.abs(outcome.net);
      const pRev = Math.min(100, (rev / base) * 100);
      const pLoss = Math.max(0, 100 - pRev);
      segRevCoverEl.style.width = pRev.toFixed(2) + '%';
      segLossEl.style.width = pLoss.toFixed(2) + '%';
      const revPcts = roundSharesTo100([rev, shortfall]);
      legRevCoverText.textContent = '예상 매출 ' + formatNum(rev) + '원 (' + revPcts[0] + '%)';
      legLossText.textContent = '부족 금액 ' + formatNum(shortfall) + '원 (' + revPcts[1] + '%)';
      deficitSubWrap.removeAttribute('hidden');
    }

    if (typeof outcome.bep === 'number') {
      bepTrackEl.removeAttribute('hidden');
      bepSumEl.textContent = '현재 ' + formatNum(b.qty) + preset.unit + ' / 본전 ' + formatNum(outcome.bep) + preset.unit;
      const maxQty = Math.max(b.qty, outcome.bep, 1);
      const scaleMax = maxQty * 1.2;
      const fillPct = Math.min(100, (b.qty / scaleMax) * 100);
      const markPct = Math.min(98.5, (outcome.bep / scaleMax) * 100);
      bepFillEl.style.width = fillPct.toFixed(2) + '%';
      bepFillEl.setAttribute('data-behind', b.qty < outcome.bep ? 'true' : 'false');
      bepMarkEl.style.left = markPct.toFixed(2) + '%';
      if (b.qty > outcome.bep) {
        bepNoteEl.textContent = '본전보다 ' + formatNum(b.qty - outcome.bep) + preset.unit + ' 여유';
      } else if (b.qty === outcome.bep) {
        bepNoteEl.textContent = outcome.net > 0
          ? '적자를 면하는 최소 기준 수량 (' + formatNum(outcome.net) + '원 흑자)'
          : '본전 수량 일치 (남는 돈 0원)';
      } else {
        bepNoteEl.textContent = '본전까지 ' + formatNum(outcome.bep - b.qty) + preset.unit + ' 부족';
      }
    } else if (b.fixedCost === 0 && b.margin === 0) {
      bepTrackEl.setAttribute('hidden', 'hidden');
      bepSumEl.textContent = '현재 ' + formatNum(b.qty) + preset.unit + ' / 모든 수량 남는 돈 0원';
      bepNoteEl.textContent = '판매 가격과 건당 원가가 같고 월 고정비가 0원이라 어느 수량에서든 남는 돈이 0원입니다';
    } else if (b.fixedCost === 0 && b.margin < 0) {
      bepTrackEl.setAttribute('hidden', 'hidden');
      bepSumEl.textContent = '현재 ' + formatNum(b.qty) + preset.unit + ' / 0' + preset.unit + '에서만 남는 돈 0원';
      bepNoteEl.textContent = b.qty === 0
        ? '현재 0' + preset.unit + '이라 남는 돈이 0원이며, 1' + preset.unit + ' 이상부터 적자가 납니다'
        : '월 고정비가 0원이라 0' + preset.unit + '일 때만 남는 돈이 0원이며, 수량이 늘수록 적자가 커집니다';
    } else {
      bepTrackEl.setAttribute('hidden', 'hidden');
      bepSumEl.textContent = '현재 ' + formatNum(b.qty) + preset.unit + ' / 산출 불가';
      bepNoteEl.textContent = '판매 가격이 건당 원가 이하라 수량을 늘려도 본전이 되지 않습니다';
    }
  }

  function renderCalculation(focusInvalid) {
    const preset = PRESETS[currentPresetIndex];
    const outcome = evaluatePracticeInputs(readRawInputs(), preset);

    for (let i = 0; i < FIELD_ORDER.length; i += 1) {
      const key = FIELD_ORDER[i];
      const st = outcome.fieldStates[key];
      const ref = fieldRefs[key];
      ref.metaEl.textContent = st.hint;
      if (st.valid) {
        ref.inputEl.setAttribute('aria-invalid', 'false');
        ref.rowEl.className = 'sp-input-row';
        ref.metaEl.className = 'sp-field-meta';
      } else {
        ref.inputEl.setAttribute('aria-invalid', 'true');
        ref.rowEl.className = 'sp-input-row sp-input-row-err';
        ref.metaEl.className = 'sp-field-meta sp-field-meta-err';
      }
    }

    const tone = outcome.tone || 'positive';
    badgeEl.textContent = outcome.badgeText || '흑자 예상';
    badgeEl.setAttribute('data-tone', tone);
    netValEl.textContent = outcome.netText;
    netValEl.style.setProperty('--n', String(outcome.netText.length));
    netValEl.setAttribute('data-tone', tone);
    bepValEl.textContent = outcome.bepText;
    marginMetricVal.textContent = outcome.marginText;
    gapMetricVal.textContent = outcome.gapText;
    shortfallMetricVal.textContent = outcome.shortfallText;
    // 사파리는 금액의 쉼표 뒤에서 줄을 바꾸기도 한다. 쉼표가 든 말은 한 덩이로 묶는다
    msgEl.textContent = '';
    outcome.message.split(/(\S*\d,\d\S*)/).forEach(function (part, i) {
      msgEl.appendChild(i % 2 ? el('span', { className: 'sp-whole' }, [part]) : document.createTextNode(part));
    });

    if (tone === 'error') {
      msgEl.className = 'sp-msg sp-msg-err';
    } else if (tone === 'negative') {
      msgEl.className = 'sp-msg sp-msg-neg';
    } else {
      msgEl.className = 'sp-msg';
    }

    updateVisuals(outcome, preset);

    if (focusInvalid && outcome.firstInvalidKey) {
      fieldRefs[outcome.firstInvalidKey].inputEl.focus();
    }
  }

  recall();
  renderCalculation(false);
  return { selectPreset, renderCalculation };
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initSolioPractice(document.getElementById('solio-practice'));
    }, { once: true });
  } else {
    initSolioPractice(document.getElementById('solio-practice'));
  }
}
