/* 우리 가게 한 장에서 바로 여는 무설치 휴대폰 주문 답장 지갑 생성기 (2026-12-29)
 * - 서버로 아무것도 보내지 않고 이 브라우저 안에서만 계산해 단일 HTML 지갑 파일을 내려준다.
 * - 구형 아이폰(iOS 15.0 이상 사파리) 호환을 위해 뒤보기 정규식과 새 전용 함수를 쓰지 않는다.
 * - 확인이 끝난 사실(sureSheet)만 품목, 가격, 운영 조건, 바로 답장에 싣고 개인 연락처와 신원번호는 걷어 낸다. */

import { cleanSheet, countLines, packSheet, sheetText, sureSheet } from './shop-sheet.mjs';

export const WEB_SHEET_ORIGIN = 'https://synk.im/ai/owners/sheet/';
export const SOLIO_APP_BASE = 'synk-solio:sheet?s=';
export const SOLIO_URL_MAX = 2048;
export const UNKNOWN_REPLY_KO = '확인하고 바로 알려 드릴게요';

const FROM_KEY_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const MIDDOT_RE = /\s*[\u00b7\u2027\u2022\u30fb\u318d]\s*/g;
const DASH_RE = /\s*[\u2014\u2013]\s*/g;
const REMOVED_MARK = '\uE001';

const PURE_FEE_ITEM_RE =
  /^(?:(?:기본|추가|별도|왕복|편도)\s*)?(?:배송비|배달비|택배비|퀵비|출장비|주차\s*요금|주차비|포장비|예약금|보증금|선입금|계약금|선금|위약금|부가세|환불|취소)(?:은|는|이|가|도)?(?:\s*(?:별도|포함|무료|추가))?$/u;
const UNSURE_LINE = /(?:추가\s*)?확인이?\s*필요|모르겠|모름|미정|미확정|상의\s*후|협의|(?:시세|길이|크기|인원|일정|상태|모발)[^\n,/;]*변동|별도\s*협의|가격\s*변동(?!\s*없는)|변동\s*가능|\?\s*$/u;
const UNSURE_CLAUSE_RE = /(?:추가\s*)?확인이?\s*필요|모르겠|모름|미정|미확정|상의\s*후|협의|변동(?!\s*없는)|상이|알아보|\?\s*$/u;
const HOURS_HINT = /(?:영업|운영)\s*시간|(?:월|화|수|목|금|토|일|평일|주말|매일|연중)\S*\s*\d{1,2}\s*(?:시|:)|휴무|무휴|\d{1,2}:\d{2}\s*[~-]\s*\d{1,2}:\d{2}/u;
const CUTOFF_HINT = /(?:전날|당일|하루\s*전|이틀\s*전|사흘\s*전|\d+\s*일\s*전|마감|예약\s*필수|하루\s*전까지\s*예약|전까지\s*예약|주문\s*기한)/u;
const REFUND_HINT = /(?:환불|취소|변경|위약금|반환|돌려드|돌려받|노쇼)/u;
const PICKUP_HINT = /(?:매장\s*수령|방문\s*수령|직접\s*수령|픽업|택배|배송|배달)/u;
const DEPOSIT_WORD = /(?:예약금|보증금|선입금|계약금|선금)/u;
const CONTACT_ONLY = /^(?:전화|연락처|문의|상담|담당자?|카톡|카카오톡|인스타|인스타그램|메일|이메일|계좌|입금|사업자(?:등록)?번호|예금주)[\s:：]/u;
const SHOP_LABEL_PREFIX = /^(?:상호명?|가게명|매장명|브랜드명?)\s*[:：]\s*/u;

const PRICE_TOKEN_SRC =
  '(?:₩\\s*\\d[\\d,]{1,10}|(?:\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)\\s*만(?:\\s*\\d+\\s*천)?(?:\\s*\\d+\\s*백)?(?:\\s*(?:\\d{1,3}(?:,\\d{3})|\\d{2,4}))?\\s*원|\\d+(?:\\.\\d+)?\\s*천(?:\\s*\\d+\\s*백|\\s*\\d{2,3})?\\s*원|\\d+\\s*백\\s*원|(?:\\d{1,3}(?:,\\d{3})+|\\d{3,9})\\s*원)';
const PRICE_LEFT_BOUND_SRC = `(?:${PRICE_TOKEN_SRC}|(?:\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)\\s*만(?:\\s*\\d+\\s*천)?(?:\\s*\\d+\\s*백)?(?:\\s*(?:\\d{1,3}(?:,\\d{3})|\\d{2,4}))?|\\d+(?:\\.\\d+)?(?:,\\d{3})*(?:\\s*(?:천|백))?)`;
const PRICE_RANGE_SRC = `${PRICE_LEFT_BOUND_SRC}\\s*(?:[~∼～]|-|에서|부터)\\s*${PRICE_TOKEN_SRC}(?:\\s*(?:사이|까지))?`;
const START_SUFFIX_SRC = '(?:\\s*(?:부터|이상)|\\s*[~∼～](?!\\s*\\d))';

const DEPOSIT_BASIS_SRC = '(?:(?:총\\s*금액|총액|주문\\s*금액|결제\\s*금액|전체\\s*금액|상품\\s*금액)의?\\s*)?';
const DEPOSIT_VAL_SRC = `(?:(\\d{1,2}|100)\\s*(?:%|퍼센트)|(${PRICE_TOKEN_SRC})|(절반|반액))`;
const DEPOSIT_NEG_BEFORE_RE =
  /(?:예약금|보증금|선입금|계약금|선금)(?:은|는|이|을|도)?\s*(?:없[음어요이시]|없이|안\s*(?:받|내|하셔도|해도)|받지\s*않|내지\s*(?:않|마)|하지\s*않|(?:내실|낼|입금하실|입금할)?\s*필요(?:\s*없|가?\s*없|하지\s*않)|면제|불필요|제외|(?:^|\s)0\s*원)/u;
const DEPOSIT_NEG_TAIL_RE =
  /^\s*(?:은|는|이|을|를|도|만|까지)?\s*(?:입금\s*)?(?:없[음어요이시]|없이|안\s*(?:받|내|하셔도|해도)|받지\s*않|내지\s*(?:않|마)|하지\s*않|(?:내실|낼|입금하실|입금할)?\s*필요(?:\s*없|가?\s*없|하지\s*않)|면제|불필요|제외|환불|반환|돌려|공제|차감|소멸|몰수|위약금|미만|초과|이하)/u;
const DEPOSIT_RANGE_BEFORE_RE =
  /(?:\d[\d,\s.]*(?:%|퍼센트|만\s*원?|천\s*원?|백\s*원?|원)?)\s*(?:[~∼～]|-|에서|부터)\s*$/u;
const DEPOSIT_REFUND_BEFORE_RE =
  /(?:취소|환불|변경|노쇼|미방문)(?:\s*시|\s*할\s*때|\s*경우)?\s*$/u;
const DEPOSIT_RANGE_TAIL_RE = /^\s*(?:[~∼～]|-|에서|부터)\s*(?:₩\s*)?\d/u;
const PURE_BALANCE_CLAUSE_RE =
  /^(?:잔금|잔액|나머지)(?:은|는|이)?\s*(?:\d{1,2}|100)\s*(?:%|퍼센트)(?:\s*(?:현장\s*결제|수령\s*시\s*결제|방문\s*결제|결제|납부|입금))?$/u;

const RRN_OR_CARD_RE =
  /(?:^|[^0-9])(?:\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])[\s-]*[1-8]\d{6}|\d{4}[\s.-]*\d{6}[\s.-]*\d{5}|(?:\d{4}[\s.-]*){3}\d{4})(?=$|[^0-9])/;
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;
const BIZNO_HYPHEN_RE = /(^|[^0-9-])(\d{3}-\d{2}-\d{5})(?=$|[^0-9-])/g;
const BIZNO_LABELED_RE = /((?:사업자등록번호|사업자번호)[ \t]*[:：]?[ \t]*)(\d{10})(?=$|[^0-9])/g;
const BANK_NAMES_SRC =
  '(?:국민|신한|우리|하나|농협|기업|산업|수협|카카오뱅크|카뱅|카카오|토스뱅크|토뱅|토스|케이뱅크|케뱅|SC제일|제일|씨티|대구|부산|경남|광주|전북|제주|새마을금고|새마을|신협|우체국|IBK|KB|NH)(?:은행|뱅크)?';
const BANK_ACC_RE = new RegExp(
  `(${BANK_NAMES_SRC}[ \\t]*(?:계좌(?:번호)?)?[ \\t]*[:：]?[ \\t]*)(\\d[\\d -]{7,20}\\d)(?=$|[^0-9-])`,
  'g'
);
const LABELED_ACC_RE = new RegExp(
  `((?:입금\\s*계좌|정산\\s*계좌|계좌\\s*번호|계좌)(?:[ \\t]+${BANK_NAMES_SRC})?[ \\t]*[:：]?[ \\t]*)(\\d[\\d -]{7,20}\\d)(?=$|[^0-9-])`,
  'g'
);
const PHONE_RE =
  /(^|[^0-9+-])(\+82[-\s.)]*(?:0?1[016789]|0?2|0?[3-6]\d|0?70)(?:[-\s.)]*\(\s*\d{3,4}\s*\)[-\s.]*|[-\s.)]*\d{3,4}[-\s.]*)\d{4}|\(?0(?:1[016789]|2|[3-6]\d|70|50\d?)\)?(?:[-\s.)]*\(\s*\d{3,4}\s*\)[-\s.]*|[-\s.)]*\d{3,4}[-\s.]*)\d{4}|1(?:5(?:22|44|66|77|88|99)|6(?:44|61|66|68|70|88)|8(?:11|33|55|66|77|99))[-\s.]?\d{4})(?=$|[^0-9원만천백-])/g;
const GENERIC_ACC_RE = /(^|[^0-9-])(\d{3,6}-\d{2,6}-\d{4,8}|\d{2,6}-\d{2,6}-\d{2,6}-\d{2,6})(?=$|[^0-9-])/g;

const ADDR_UNITS = '분|초|시|시간|일|번(?!길|지)|개|원|만|천|백|명|인|인분|등|위|년|월|주|잔|판|배|%|퍼|도|가지|장|곳|세트|종|대|회|차|단계|살|세|탄|편|컷|벌|켤레|포인트|kg|g|L|ml';
const ADDR_TAIL_SRC =
  '(?:(?:\\s*,\\s*|\\s+)(?:\\(\\s*)?(?:(?:\\d{1,4}|[가-힣A-Z])동(?:\\s*\\d{1,4}호)?|(?:지하\\s*)?\\d{1,3}층(?:\\s*\\d{1,4}호)?|\\d{1,4}호)(?:\\s*\\))?)*';
const SIDO_SRC =
  '(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|제주|충청?[남북]|전라?[남북]|경상?[남북])(?:특별자치시|특별자치도|특별시|광역시|시|도)?';
const KNOWN_CITIES_SRC =
  '(?:제주|서귀포|성남|수원|고양|용인|창원|청주|천안|전주|안산|남양주|안양|화성|평택|의정부|파주|시흥|김포|광명|군포|이천|양주|오산|구리|안성|포천|의왕|하남|여주|과천|춘천|원주|강릉|충주|제천|공주|보령|아산|서산|논산|당진|군산|익산|정읍|남원|김제|목포|여수|순천|나주|광양|포항|경주|김천|안동|구미|영주|영천|상주|문경|경산|진주|통영|사천|김해|밀양|거제|양산)시';
const ROAD_ADDR_ADMIN_SRC = `(?:${SIDO_SRC}\\s+(?:(?:${KNOWN_CITIES_SRC}|[가-힣]{1,4}(?:군|구))\\s+){0,2}|(?:${KNOWN_CITIES_SRC}|[가-힣]{1,4}(?:군|구))\\s+)(?:[가-힣0-9]{1,6}(?:읍|면|동)\\s+)?`;
const ROAD_ADDR_RE = new RegExp(
  `(?:${ROAD_ADDR_ADMIN_SRC}[가-힣0-9]{1,12}(?:로|길)(?:(?:\\s*\\d+\\s*(?:번?길|번안길|길))?\\s*\\d+(?:-\\d+)?|\\s*\\d+\\s*(?:번?길|번안길|길)\\s*\\d+(?:-\\d+)?)|[가-힣0-9]{2,12}(?:로|길)(?:(?:\\s*\\d+\\s*(?:번?길|번안길|길))?\\s+\\d+(?:-\\d+)?|\\s*\\d+\\s*(?:번?길|번안길|길)\\s*\\d+(?:-\\d+)?))(?![\\d-]|,\\d|(?:\\s*(?:${ADDR_UNITS})))${ADDR_TAIL_SRC}`,
  'gu'
);
const JIBUN_ADDR_RE = new RegExp(
  `(?:${SIDO_SRC}\\s+(?:${KNOWN_CITIES_SRC}|[가-힣]{1,5}(?:시|군|구))\\s+|(?:${KNOWN_CITIES_SRC}|[가-힣]{1,4}(?:구|군))\\s+)(?:[가-힣0-9]{1,8}(?:동|읍|면|리)|[가-힣]{1,6}\\d+가)\\s+\\d+(?:-\\d+)?(?:번지)?(?![\\d-]|,\\d|(?:\\s*(?:${ADDR_UNITS})))${ADDR_TAIL_SRC}`,
  'gu'
);

const PERSON_STOP =
  /^(?:키워드|특징|가격|금액|품목|매장|가게|공방|식당|카페|고객층|기술|제품군|분야|연락처|성함|상품|상품권|메뉴|메뉴판|제품|서비스|이사|사례|기업|브랜드|고객|업종|사업|아이템|작품|모델|성과|지표|이미지|번호|전화|메일|주소|경력|약력|소개|인사|역할|직함|한명|한분|본인|자신|혼자|이력|포함|안내|문의|케이크|원두|김밥|김치|도시락|꽃다발|꽃바구니|상담|음식|디저트|쿠키|마카롱|타르트|베이글|샌드위치|샐러드|파스타|국밥|냉면|밀면|치킨|피자|떡볶이|반찬|한우|한과|한식|백반|전골|강정|송편|홍차|세트|코스|수업|클래스|패키지|촬영|시술|관리)$/;
const COLON_PERSON_RE =
  /((?:대표이사명?|대표자명?|공동대표명?|창업자명?|대표명|대표|사장님?|원장님?|성명|담당자명?|담당|예금주명?|예금주|입금자명?|수취인)[ \t]*[:：][ \t]*)([가-힣]{2,5})(?=$|[\s,/)])/g;
const ROLE_PERSON_RE =
  /((?:대표이사명?|대표자명?|공동대표명?|창업자명?|창업자|대표명|담당자명?|담당자|예금주명?|예금주|입금자명?|수취인|사장|성명)[ \t]+)([가-힣]{2,4})(?=$|[\s,/)])/g;
const BARE_REP_PERSON_RE =
  /((?:^|[\s,/(])대표[ \t]+)([김이박최정강조윤장임한오서신권황안송류전홍고문양손배백허유남심노하곽성차주우구라민진지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용][가-힣]{1,3})(?=$|[\s,/)])/g;
const MARK_LABEL_CLEAN_RE = new RegExp(
  `(?:(?:택배비|배송비|예약금)\\s*입금|배송\\s*문의|픽업\\s*주소|전화(?:번호)?|연락처|문의|담당자명?|담당자?|성명|대표이사명?|대표자명?|공동대표명?|창업자명?|대표명|대표자?|사장님?|예금주명?|예금주|계좌(?:번호)?|입금\\s*계좌|입금|사업자(?:등록)?번호|배송지|수령지|주소|위치)?[ \\t]*[:：-]?[ \\t]*${REMOVED_MARK}+`,
  'gu'
);
const TRAILING_EMPTY_COLON_RE =
  /(?:^|[\s,/])(?:전화(?:번호)?|연락처|문의|담당자?|성명|예금주|계좌(?:번호)?|입금\s*계좌|사업자(?:등록)?번호|배송지|수령지|주소|위치)\s*[:：]\s*(?=[,/\n]|$)/gu;

function cleanProse(text) {
  return String(text ?? '')
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(MIDDOT_RE, ', ')
    .replace(DASH_RE, ', ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/** 공개 확인 링크와 답장 카드에 개인 연락처, 계좌, 신원번호, 도로명 주소가 실리지 않게 걷어 낸다. */
export function sanitizePublicTerms(raw, maxLen = 180) {
  const source = String(raw ?? '').trim();
  if (!source) return '';
  const safeLines = source
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => !RRN_OR_CARD_RE.test(line));
  if (!safeLines.length) return '';

  let out = safeLines.join('\n');
  out = out.replace(ROAD_ADDR_RE, REMOVED_MARK);
  out = out.replace(JIBUN_ADDR_RE, REMOVED_MARK);
  out = out.replace(EMAIL_RE, REMOVED_MARK);
  out = out.replace(BIZNO_HYPHEN_RE, `$1${REMOVED_MARK}`);
  out = out.replace(BIZNO_LABELED_RE, REMOVED_MARK);
  out = out.replace(LABELED_ACC_RE, REMOVED_MARK);
  out = out.replace(BANK_ACC_RE, REMOVED_MARK);
  out = out.replace(PHONE_RE, `$1${REMOVED_MARK}`);
  out = out.replace(GENERIC_ACC_RE, `$1${REMOVED_MARK}`);
  out = out.replace(COLON_PERSON_RE, (full, _pre, person) => (PERSON_STOP.test(person) ? full : REMOVED_MARK));
  out = out.replace(ROLE_PERSON_RE, (full, _pre, person) => (PERSON_STOP.test(person) ? full : REMOVED_MARK));
  out = out.replace(BARE_REP_PERSON_RE, (full, pre, person) => {
    if (PERSON_STOP.test(person)) return full;
    const leadChar = /^[\s,/(]/.test(pre) ? pre[0] : '';
    return `${leadChar}${REMOVED_MARK}`;
  });

  out = out.replace(/\(\s*\uE001+\s*\)|\[\s*\uE001+\s*\]/g, REMOVED_MARK);
  out = out.replace(MARK_LABEL_CLEAN_RE, ' ');
  out = out.replace(/\uE001+/g, ' ');

  const cleaned = cleanProse(
    out
      .replace(/\(\s*\)|\[\s*\]/g, '')
      .replace(TRAILING_EMPTY_COLON_RE, ' ')
  )
    .split('\n')
    .map((line) => line.replace(/^[,/\s]+|[,/\s]+$/g, '').trim())
    .filter(Boolean)
    .join('\n');

  if (cleaned.length <= maxLen) return cleaned;
  const sliced = cleaned.slice(0, maxLen);
  const cut = Math.max(sliced.lastIndexOf('\n'), sliced.lastIndexOf(', '), sliced.lastIndexOf(' '));
  return (cut >= Math.floor(maxLen * 0.6) ? sliced.slice(0, cut) : sliced).trim();
}

function sanitizeShopName(raw) {
  const base = String(raw ?? '').replace(SHOP_LABEL_PREFIX, '').trim();
  if (!base) return '';
  if (/^대표\s+[가-힣]{1,6}$/u.test(base)) return cleanProse(base);
  return sanitizePublicTerms(base, 80)
    .replace(SHOP_LABEL_PREFIX, '')
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/^[,/\s:：-]+|[,/\s:：-]+$/g, '')
    .trim();
}

export function parseWonAmount(raw) {
  const s = String(raw ?? '').normalize('NFKC');
  if (!s) return null;

  const manCompound = /(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)\s*만(?:\s*(\d+)\s*천)?(?:\s*(\d+)\s*백)?(?:\s*(\d{1,3}(?:,\d{3})|\d{2,4}))?\s*원/u.exec(s);
  if (manCompound) {
    const man = Number(manCompound[1].replace(/,/g, ''));
    const cheon = manCompound[2] ? Number(manCompound[2]) : 0;
    const baek = manCompound[3] ? Number(manCompound[3]) : 0;
    const tail = manCompound[4] ? Number(manCompound[4].replace(/,/g, '')) : 0;
    const won = Math.round(man * 10000 + cheon * 1000 + baek * 100 + tail);
    if (Number.isSafeInteger(won) && won >= 100 && won <= 1000000000) return won;
  }

  const cheonCompound = /(?:^|[^\d.,])(\d+(?:\.\d+)?)\s*천(?:\s*(\d+)\s*백|\s*(\d{2,3}))?\s*원/u.exec(s);
  if (cheonCompound) {
    const cheon = Number(cheonCompound[1]);
    const baek = cheonCompound[2] ? Number(cheonCompound[2]) : 0;
    const tail = cheonCompound[3] ? Number(cheonCompound[3]) : 0;
    const won = Math.round(cheon * 1000 + baek * 100 + tail);
    if (Number.isSafeInteger(won) && won >= 100 && won <= 1000000000) return won;
  }

  const baekOnly = /(?:^|[^\d.,])(\d+)\s*백\s*원/u.exec(s);
  if (baekOnly) {
    const won = Math.round(Number(baekOnly[1]) * 100);
    if (Number.isSafeInteger(won) && won >= 100 && won <= 1000000000) return won;
  }

  const wonMatch = /(?:₩\s*(\d[\d,]{1,10})|(\d{1,3}(?:,\d{3})+|\d{3,9})\s*원)/u.exec(s);
  if (wonMatch) {
    const digits = (wonMatch[1] || wonMatch[2] || '').replace(/,/g, '');
    const won = Number(digits);
    if (Number.isSafeInteger(won) && won >= 100 && won <= 1000000000) return won;
  }
  return null;
}

function cleanItemLabel(raw) {
  let label = cleanProse(raw)
    .replace(/^(?:[-*+>#]|[\u25a0-\u25ff]|\d{1,2}[.)](?!\d)|[①-⑳])\s*/u, '')
    .replace(/\s*\((?:배송비|택배비|포장비|부가세|VAT)[^)]*\)\s*$/iu, '')
    .replace(/\s*[:：=~-]+\s*$/u, '')
    .replace(/\(\s*(?:기본|대표|추천)?\s*\)$/u, '')
    .trim();
  if (/^(?:가격|값|금액|메뉴|상품|품목|대표\s*가격|기본\s*가격)\s*[:：-]\s*/u.test(label)) {
    label = label.replace(/^(?:가격|값|금액|메뉴|상품|품목|대표\s*가격|기본\s*가격)\s*[:：-]\s*/u, '').trim();
  }
  return [...label].slice(0, 36).join('').trim();
}

function parsePricePairsFromLine(line) {
  const results = [];
  if (!line) return results;
  const segments = String(line)
    .split(/\n|\/(?=\s*[가-힣A-Za-z0-9])|,(?!\d{3}(?!\d))|;/u)
    .map((part) => part.trim())
    .filter(Boolean);

  const feeParenRe = /\((?:[^)]*(?:배송비|배달비|택배비|퀵비|출장비|주차\s*요금|주차비|포장비|예약금|보증금|선입금|계약금|선금|부가세|VAT)[^)]*)\)/giu;
  const combinedRe = new RegExp(`(${PRICE_RANGE_SRC})|(${PRICE_TOKEN_SRC})(${START_SUFFIX_SRC})?`, 'gu');

  for (const rawSeg of segments) {
    const seg = rawSeg.replace(feeParenRe, ' ').trim();
    const matches = [...seg.matchAll(combinedRe)];
    if (!matches.length) continue;

    let cursor = 0;
    for (let mi = 0; mi < matches.length; mi++) {
      const m = matches[mi];
      const head = seg.slice(cursor, m.index).trim();
      const nextIndex = mi + 1 < matches.length ? matches[mi + 1].index : seg.length;
      const tailNote = seg.slice(m.index + m[0].length, nextIndex).trim();
      cursor = m.index + m[0].length;

      if (UNSURE_CLAUSE_RE.test(head)) continue;

      const item = cleanItemLabel(head.replace(/\([^)]*\)/g, ' '));
      if (!item || /^\d+$/.test(item) || /^(?:총|합계|최소|최대|약|평균)$/u.test(item)) continue;
      if (PURE_FEE_ITEM_RE.test(item)) continue;

      const isRange = Boolean(m[1]);
      const parsedWon = isRange ? 0 : parseWonAmount(m[2]);
      if (!isRange && !parsedWon) continue;

      const hasStartSuffix = Boolean(m[3]) || /^\s*(?:부터|이상|[~∼～])/.test(tailNote) || /\([^)]*(?:상이|변동|협의)[^)]*\)/u.test(tailNote);
      if (isRange) {
        results.push({ item, price: 0, startPrice: 0 });
      } else if (hasStartSuffix) {
        results.push({ item, price: 0, startPrice: parsedWon });
      } else if (UNSURE_CLAUSE_RE.test(tailNote.replace(/^\([^)]*(?:배송비|택배비|포장비|부가세)[^)]*\)/u, ''))) {
        continue;
      } else {
        results.push({ item, price: parsedWon, startPrice: 0 });
      }
    }
  }
  return results;
}

export function extractPriceCatalog(sheet) {
  const sure = sureSheet(sheet);
  const candidates = [];
  if (sure.price) candidates.push(...parsePricePairsFromLine(sure.price));
  if (sure.goods) candidates.push(...parsePricePairsFromLine(sure.goods));

  const seen = new Map();
  for (const { item, price, startPrice = 0 } of candidates) {
    const cleanItem = sanitizePublicTerms(item, 36);
    if (!cleanItem || PURE_FEE_ITEM_RE.test(cleanItem)) continue;
    const key = cleanItem.replace(/\s+/g, '').toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, {
        id: `item-${seen.size + 1}`,
        item: cleanItem,
        rawItem: cleanItem,
        price,
        startPrice,
        fromAd: false,
      });
    }
  }

  let list = [...seen.values()];
  if (!list.length && sure.goods) {
    const names = sure.goods
      .split(/\n|,(?!\d{3}(?!\d))|\//u)
      .map((v) => sanitizePublicTerms(cleanItemLabel(v), 36))
      .filter((v) => v.length >= 2 && v.length <= 36 && !PURE_FEE_ITEM_RE.test(v));
    for (const name of names.slice(0, 6)) {
      const key = name.replace(/\s+/g, '').toLowerCase();
      if (!seen.has(key)) {
        seen.set(key, {
          id: `item-${seen.size + 1}`,
          item: name,
          rawItem: name,
          price: 0,
          startPrice: 0,
          fromAd: false,
        });
      }
    }
    list = [...seen.values()];
  }
  return list.slice(0, 24);
}

const DAY_INDEX = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 };
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

function expandDayRange(startIdx, endIdx) {
  const out = [];
  let cur = startIdx;
  for (let step = 0; step < 7; step++) {
    out.push(cur);
    if (cur === endIdx) break;
    cur = (cur + 1) % 7;
  }
  return out;
}

function extractDepositCondition(clause, spanStart) {
  const head = clause.slice(0, spanStart + 16);
  let days = null;
  let minAmount = 0;
  let minCount = 0;
  let hasCondition = false;
  const condParts = [];

  const weekendExcl = /주말(?:은|는)?\s*(?:제외|빼고)/u.test(clause);
  const weekdayExcl = /평일(?:은|는)?\s*(?:제외|빼고)/u.test(clause);
  const dayExclHits = [...clause.matchAll(/([일월화수목금토])요일(?:은|는)?\s*(?:제외|빼고)/gu)].map((m) => m[1]);
  const dayRangeMatch = /([일월화수목금토])요일\s*(?:부터|[~∼～-])\s*([일월화수목금토])요일(?:까지)?/u.exec(clause);

  if (weekendExcl) {
    days = [1, 2, 3, 4, 5];
    hasCondition = true;
    condParts.push('주말 제외');
  } else if (weekdayExcl) {
    days = [0, 6];
    hasCondition = true;
    condParts.push('평일 제외');
  } else if (dayExclHits.length) {
    const exclIdx = new Set(dayExclHits.map((d) => DAY_INDEX[d]));
    days = ALL_DAYS.filter((d) => !exclIdx.has(d));
    hasCondition = true;
    condParts.push(`${dayExclHits.map((d) => `${d}요일`).join(' ')} 제외`);
  } else if (dayRangeMatch) {
    days = expandDayRange(DAY_INDEX[dayRangeMatch[1]], DAY_INDEX[dayRangeMatch[2]]);
    hasCondition = true;
    condParts.push(`${dayRangeMatch[1]}요일~${dayRangeMatch[2]}요일`);
  } else if (/주말(?:에만|만|\s*예약|\s*주문)?/u.test(clause)) {
    days = [0, 6];
    hasCondition = true;
    condParts.push('주말');
  } else if (/평일(?:에만|만|\s*예약|\s*주문)?/u.test(clause)) {
    days = [1, 2, 3, 4, 5];
    hasCondition = true;
    condParts.push('평일');
  } else {
    const dayLetters = [...clause.matchAll(/([일월화수목금토])요일(?:에만|만)?/gu)].map((m) => m[1]);
    if (dayLetters.length) {
      const uniqLetters = [...new Set(dayLetters)];
      days = uniqLetters.map((d) => DAY_INDEX[d]);
      hasCondition = true;
      condParts.push(uniqLetters.map((d) => `${d}요일`).join(' '));
    }
  }

  const amtCond = new RegExp(`(${PRICE_TOKEN_SRC})\\s*이상(?:만|시|일\\s*때)?`, 'u').exec(head);
  if (amtCond) {
    const won = parseWonAmount(amtCond[1]);
    if (won) {
      minAmount = won;
      hasCondition = true;
      condParts.push(`${amtCond[1].trim()} 이상`);
    }
  }

  const cntCond = /(\d{1,4})\s*(개|건|명|인|장|세트|박스)\s*이상(?:만|시|일\s*때)?/u.exec(head);
  if (cntCond) {
    minCount = Number(cntCond[1]);
    hasCondition = true;
    condParts.push(`${cntCond[1]}${cntCond[2]} 이상`);
  }

  const unknownOnly = !hasCondition && /[가-힣0-9]+(?:에만|만)\s*(?:예약금|보증금|선입금|계약금|선금)/u.test(clause);
  return { hasCondition, unknownOnly, days, minAmount, minCount, condLabel: condParts.join(' ') };
}

function parseDepositRuleFromClause(clause) {
  if (!clause || !DEPOSIT_WORD.test(clause) || UNSURE_LINE.test(clause)) return null;
  if (DEPOSIT_NEG_BEFORE_RE.test(clause)) return null;

  const afterWordRe = new RegExp(
    `(?:예약금|보증금|선입금|계약금|선금)(?:은|는|이)?\\s*[:：]?\\s*${DEPOSIT_BASIS_SRC}${DEPOSIT_VAL_SRC}`,
    'gu'
  );
  const beforeWordRe = new RegExp(
    `${DEPOSIT_BASIS_SRC}${DEPOSIT_VAL_SRC}\\s*(?:을|를)?\\s*(?:예약금|보증금|선입금|계약금|선금)(?:으로|로)?(?:\\s*(?:입금(?:\\s*(?:뒤|후|시)\\s*확정)?|받[습니아요]*|결제))?`,
    'gu'
  );

  for (const re of [afterWordRe, beforeWordRe]) {
    for (const m of clause.matchAll(re)) {
      const before = clause.slice(0, m.index);
      const tail = clause.slice(m.index + m[0].length);
      if (DEPOSIT_RANGE_BEFORE_RE.test(before) || DEPOSIT_REFUND_BEFORE_RE.test(before)) continue;
      if (DEPOSIT_RANGE_TAIL_RE.test(tail) || DEPOSIT_NEG_TAIL_RE.test(tail)) continue;
      const cond = extractDepositCondition(clause, m.index);
      if (cond.unknownOnly) return null;

      let kind = '';
      let value = 0;
      let label = '';
      if (m[1]) {
        const rate = Number(m[1]);
        if (rate > 0 && rate <= 100) {
          kind = 'percent';
          value = rate;
          label = `예약금 ${rate}%`;
        }
      } else if (m[2]) {
        const fixed = parseWonAmount(m[2]);
        if (fixed) {
          kind = 'fixed';
          value = fixed;
          label = `예약금 ${fixed.toLocaleString('ko-KR')}원`;
        }
      } else if (m[3]) {
        kind = 'percent';
        value = 50;
        label = '예약금 50%';
      }
      if (kind) {
        const summaryLabel = cond.condLabel ? `${cond.condLabel} ${label}` : label;
        return {
          kind,
          value,
          label,
          summaryLabel,
          hasCondition: cond.hasCondition,
          cond: cond.hasCondition ? { days: cond.days, minAmount: cond.minAmount, minCount: cond.minCount } : null,
          span: [m.index, m.index + m[0].length],
        };
      }
    }
  }
  return null;
}

function stripDepositConditionTokens(text) {
  return String(text || '')
    .replace(/\(\s*(?:주말|평일|[일월화수목금토]요일)(?:은|는)?\s*(?:제외|빼고)\s*\)/gu, ' ')
    .replace(/[일월화수목금토]요일\s*(?:부터|[~∼～-])\s*[일월화수목금토]요일(?:까지)?/gu, ' ')
    .replace(/(?:주말|평일|[일월화수목금토]요일)(?:에만|만|은|는)?(?:\s*(?:제외|빼고|예약|주문))?/gu, ' ')
    .replace(new RegExp(`${PRICE_TOKEN_SRC}\\s*이상(?:만|시|일\\s*때)?`, 'gu'), ' ')
    .replace(/\d{1,4}\s*(?:개|건|명|인|장|세트|박스)\s*이상(?:만|시|일\s*때)?/gu, ' ')
    .replace(/(?:예약\s*시|주문\s*시)/gu, ' ');
}

function stripDepositPhraseFromClause(clause) {
  const parsed = parseDepositRuleFromClause(clause);
  if (!clause || !parsed) return clause;
  const [start, end] = parsed.span;
  let before = clause.slice(0, start).replace(/(?:예약\s*시|주문\s*시)\s*$/u, '');
  let after = clause.slice(end);
  if (parsed.hasCondition) {
    before = stripDepositConditionTokens(before);
    after = after.replace(/\(\s*(?:주말|평일|[일월화수목금토]요일)(?:은|는)?\s*(?:제외|빼고)\s*\)/gu, ' ');
  }
  const depBalanceTailRe =
    /^(?:\s*입금(?:\s*(?:뒤|후|시)(?:\s*확정)?)?)?\s*[,/]?\s*(?:잔금|잔액|나머지)(?:은|는|이)?\s*(?:\d{1,2}|100)\s*(?:%|퍼센트)(?:\s*(?:현장\s*결제|수령\s*시\s*결제|방문\s*결제|결제|납부|입금))?/u;
  if (depBalanceTailRe.test(after)) after = after.replace(depBalanceTailRe, ' ');
  else after = after.replace(/^\s*입금(?:\s*(?:뒤|후|시)(?:\s*확정)?)?\s*$/u, ' ');
  after = after.replace(/^\s*(?:및|그리고|뒤|후)\s+(?=\S)/u, ' ');
  let joined = cleanProse(`${before} ${after}`).replace(/^[,/\s]+|[,/\s]+$/g, '').trim();
  if (/^\([^()]+\)$/.test(joined)) joined = joined.slice(1, -1).trim();
  return joined;
}

function joinTermsPreservingStrict(clauses, maxLen) {
  const joined = clauses.join(', ');
  if (joined.length <= maxLen) return sanitizePublicTerms(joined, maxLen);
  const mustKeep = clauses.filter((c) => /(?:불가|없음|위약금|100%)/u.test(c));
  const others = clauses.filter((c) => !mustKeep.includes(c));
  const picked = [...mustKeep];
  for (let i = others.length - 1; i >= 0; i--) {
    const candidate = [others[i], ...picked].join(', ');
    if (candidate.length <= maxLen) picked.unshift(others[i]);
  }
  const ordered = clauses.filter((c) => picked.includes(c));
  return sanitizePublicTerms(ordered.join(', '), maxLen);
}

export function extractDepositAndTerms(sheet) {
  const sure = sureSheet(sheet);
  const explicitTerms = String(sure.terms || '')
    .split(/\n|,(?!\d{3}(?!\d))|\s\/\s|\.\s+(?=[가-힣A-Za-z0-9])/u)
    .map((line) => line.trim())
    .filter((line) => line && !UNSURE_LINE.test(line))
    .map((line) => sanitizePublicTerms(line, 140).replace(/[.。]+$/u, '').trim())
    .filter((line) => line.length >= 2 && !CONTACT_ONLY.test(line) && !UNSURE_LINE.test(line));

  const uniq = [...new Set(explicitTerms)];
  const depositRules = [];
  for (const clause of uniq) {
    const parsed = parseDepositRuleFromClause(clause);
    if (parsed) {
      depositRules.push({
        kind: parsed.kind,
        value: parsed.value,
        label: parsed.label,
        ...(parsed.summaryLabel && parsed.summaryLabel !== parsed.label ? { summaryLabel: parsed.summaryLabel } : {}),
        ...(parsed.cond ? { cond: parsed.cond } : {}),
      });
    }
  }
  const depositRule = depositRules[0] || null;
  const depositSummaryText = depositRules.map((r) => r.summaryLabel || r.label).join(', ');

  const nonDepositExplicit = [
    ...new Set(
      uniq
        .filter((c) => !(depositRule && PURE_BALANCE_CLAUSE_RE.test(c)))
        .map(stripDepositPhraseFromClause)
        .filter((c) => c.length >= 2 && !(depositRule && PURE_BALANCE_CLAUSE_RE.test(c)))
    ),
  ];

  const hoursClauses = nonDepositExplicit.filter((c) => HOURS_HINT.test(c) && !CUTOFF_HINT.test(c)).slice(0, 2);
  const pickupClauses = nonDepositExplicit.filter((c) => PICKUP_HINT.test(c)).slice(0, 2);
  const cutoffClauses = nonDepositExplicit.filter((c) => CUTOFF_HINT.test(c) && !REFUND_HINT.test(c)).slice(0, 2);
  const refundClauses = nonDepositExplicit.filter((c) => REFUND_HINT.test(c));
  const unparsedDepositClauses = nonDepositExplicit.filter((c) => DEPOSIT_WORD.test(c));

  const hoursText = hoursClauses.join(', ');
  const pickupText = pickupClauses.join(', ');
  const cutoffText = cutoffClauses.join(', ');
  const refundText = refundClauses.join(', ');

  const publicClauses = [...new Set([...unparsedDepositClauses, ...pickupClauses, ...cutoffClauses, ...refundClauses])];
  const fallbackClauses = nonDepositExplicit.filter((c) => !HOURS_HINT.test(c));
  const chosenPublic = publicClauses.length ? publicClauses : (fallbackClauses.length ? fallbackClauses : nonDepositExplicit).slice(0, 4);

  const publicTermsSummary = joinTermsPreservingStrict(chosenPublic, 145);
  const sheetClauses = [...new Set([depositSummaryText, ...hoursClauses, ...chosenPublic].filter(Boolean))];
  const sheetTermsSummary = joinTermsPreservingStrict(sheetClauses.length ? sheetClauses : nonDepositExplicit.slice(0, 4), 240);

  return {
    depositRule,
    depositRules,
    depositSummaryText,
    hoursText,
    cutoffText,
    refundText,
    pickupText,
    publicTermsSummary,
    sheetTermsSummary,
  };
}

export function buildSolioPasteBlock(sheet, items = [], rules = {}) {
  const sure = sureSheet(sheet);
  const goodsLine = items.length
    ? items.map((x) => x.rawItem).slice(0, 8).join(', ')
    : sanitizePublicTerms(sure.goods || '', 200).replace(/\n+/g, ', ');
  const priced = items.filter((x) => x.price > 0 || x.startPrice > 0);
  const formatPrice = (x) =>
    x.price > 0
      ? `${x.rawItem} ${x.price.toLocaleString('ko-KR')}원`
      : `${x.rawItem} ${x.startPrice.toLocaleString('ko-KR')}원부터`;
  const inlinePrices = priced.slice(0, 5).map(formatPrice).join(', ');
  const extraPrices = priced.slice(5).map((x) => `  ${formatPrice(x).replace(' ', ': ')}`);

  const lines = [
    `하는 일  ${sanitizePublicTerms(sure.type || sure.line || '', 120) || '확인 필요'}`,
    `손님    ${sanitizePublicTerms(sure.who || '', 200) || '문의 주시는 손님'}`,
    `상품    ${goodsLine || '확인 필요'}`,
    `가격    ${inlinePrices || sanitizePublicTerms(sure.price || '', 300) || '확인 필요'}`,
  ];
  if (extraPrices.length) lines.push('', '가격표에 더 붙일 줄', ...extraPrices);
  const depSummary = rules.depositSummaryText || rules.depositRule?.summaryLabel || rules.depositRule?.label;
  const opParts = [...new Set([depSummary, rules.hoursText, rules.cutoffText, rules.refundText, rules.pickupText].filter(Boolean))];
  if (opParts.length) lines.push('', '영업시간과 운영 기준', `  ${opParts.join(', ')}`);
  return `${lines.join('\n')}\n`;
}

export function buildQuickReplies({ sheet, items = [], rules = {} } = {}) {
  const sure = sureSheet(sheet);
  const cards = [];
  const pushCard = (tag, ask, answer) => {
    const cleanAsk = cleanProse(ask);
    const cleanAns = cleanProse(answer);
    if (!cleanAsk || !cleanAns) return;
    if (cards.some((c) => c.ask === cleanAsk || c.answer === cleanAns)) return;
    cards.push({ id: `qr-${cards.length + 1}`, tag, ask: cleanAsk, answer: cleanAns });
  };

  const endsSentence = (s) => /(?:니다|세요|어요|아요|해요|예요|네요|됩니다|입니다)$/u.test(s);
  const visiblePrices = items.filter((x) => x.price > 0 || x.startPrice > 0);
  if (visiblePrices.length) {
    const summary = visiblePrices
      .slice(0, 4)
      .map((x) =>
        x.price > 0
          ? `${x.rawItem} ${x.price.toLocaleString('ko-KR')}원`
          : `${x.rawItem} ${x.startPrice.toLocaleString('ko-KR')}원부터`
      )
      .join(', ');
    pushCard(
      '가격 안내',
      '종류별 가격이 어떻게 되나요?',
      `대표 금액은 ${summary}입니다. 찾으실 날짜와 수량을 알려 주시면 정확한 주문 확인 카드를 보내 드리겠습니다.`
    );
  } else {
    pushCard(
      '가격 안내',
      '가격이 얼마인가요?',
      `원하시는 품목과 수량, 필요하신 날짜를 알려 주시면 금액을 ${UNKNOWN_REPLY_KO}.`
    );
  }

  if (rules.hoursText || rules.pickupText) {
    const parts = [...new Set([rules.hoursText, rules.pickupText].filter(Boolean))].join(', ').replace(/[.。]+$/u, '');
    const body = endsSentence(parts) ? `${parts}.` : `${parts} 기준으로 운영하고 있습니다.`;
    pushCard('영업과 수령', '영업시간과 수령 방법이 궁금해요', body);
  } else {
    pushCard('영업과 수령', '몇 시까지 운영하나요?', `방문이나 수령 원하시는 시각을 남겨 주시면 ${UNKNOWN_REPLY_KO}.`);
  }

  const depReplyLabel = rules.depositSummaryText || rules.depositRule?.summaryLabel || rules.depositRule?.label;
  if (rules.cutoffText || depReplyLabel) {
    const parts = [...new Set([rules.cutoffText, depReplyLabel].filter(Boolean))].join(', ').replace(/[.。]+$/u, '');
    const lead = endsSentence(parts) ? `${parts}.` : `${parts} 기준으로 예약을 받고 있습니다.`;
    pushCard(
      '예약과 마감',
      '언제까지 예약해야 하나요?',
      `${lead} 원하시는 날짜를 알려 주시면 잔여 일정을 바로 확인해 드리겠습니다.`
    );
  }

  if (rules.refundText) {
    const cleanRef = rules.refundText.replace(/[.。]+$/u, '');
    const body = endsSentence(cleanRef) ? `${cleanRef}.` : `${cleanRef} 기준으로 안내해 드리고 있습니다.`;
    pushCard('변경과 환불', '일정 변경이나 취소 규정이 어떻게 되나요?', body);
  }

  if (sure.why || sure.proof) {
    const point = sanitizePublicTerms([sure.why, sure.proof].filter(Boolean).join(', '), 180);
    if (point) pushCard('가게 특징', '어떤 점이 가장 다른가요?', `${point}. 궁금하신 점은 편하게 말씀해 주세요.`);
  }

  return cards.slice(0, 12);
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeJsonForScript(data) {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export async function buildWalletOpening(sheet, { date = '', from = '' } = {}) {
  const raw = cleanSheet(sheet || {});
  const safeSheet = {};
  for (const key of Object.keys(raw)) {
    if (!Object.prototype.hasOwnProperty.call(raw, key)) continue;
    const v = key === 'name' ? sanitizeShopName(raw[key]) : sanitizePublicTerms(raw[key], key === 'terms' ? 1000 : 600);
    if (v) safeSheet[key] = v;
  }
  const finalSheet = cleanSheet(safeSheet);
  const sure = sureSheet(finalSheet);
  const items = extractPriceCatalog(finalSheet);
  const rules = extractDepositAndTerms(finalSheet);
  const packedCode = countLines(finalSheet) > 0 ? await packSheet(finalSheet) : '';
  const cleanFrom = String(from || '').trim().toLowerCase();
  const baseWithFrom =
    FROM_KEY_RE.test(cleanFrom) && cleanFrom !== 'sheet'
      ? `${WEB_SHEET_ORIGIN}?from=${encodeURIComponent(cleanFrom)}`
      : WEB_SHEET_ORIGIN;
  const webSheetUrl = packedCode ? `${baseWithFrom}#sheet=${packedCode}` : baseWithFrom;
  const candidateAppUrl = packedCode ? SOLIO_APP_BASE + packedCode : '';
  const pasteFallbackRequired = !candidateAppUrl || candidateAppUrl.length > SOLIO_URL_MAX;
  const solioAppUrl = pasteFallbackRequired ? '' : candidateAppUrl;
  const shopName = finalSheet.name || '우리 가게';
  const quickReplies = buildQuickReplies({ sheet: finalSheet, items, rules });

  return {
    shopName,
    adProduct: '',
    webSheetUrl,
    solioAppUrl,
    pasteFallbackRequired,
    sheetText: sheetText(finalSheet, { date }),
    pasteText: buildSolioPasteBlock(finalSheet, items, rules),
    items,
    rules,
    quickReplies,
    stats: {
      filledLines: countLines(finalSheet),
      sureLines: countLines(sure),
      itemCount: items.length,
      quickReplyCount: quickReplies.length,
    },
  };
}

export function renderWalletHtml(opening) {
  const shopName = String(opening?.shopName || '우리 가게').trim();
  const statePayload = {
    shopName,
    adProduct: opening?.adProduct || '',
    webSheetUrl: opening?.webSheetUrl || WEB_SHEET_ORIGIN,
    solioAppUrl: opening?.solioAppUrl || '',
    pasteFallbackRequired: Boolean(opening?.pasteFallbackRequired),
    sheetText: opening?.sheetText || '',
    pasteText: opening?.pasteText || '',
    items: Array.isArray(opening?.items) ? opening.items : [],
    rules: opening?.rules || {},
    quickReplies: Array.isArray(opening?.quickReplies) ? opening.quickReplies : [],
    stats: opening?.stats || { filledLines: 0, sureLines: 0, itemCount: 0, quickReplyCount: 0 },
  };

  const jsonState = safeJsonForScript(statePayload);
  const titleText = escapeHtml(`${shopName} | 솔리오 답장 지갑`);

  return `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex,nofollow">
<meta name="theme-color" content="#0a0a0a">
<link rel="icon" href="data:,">
<title>${titleText}</title>
<style>
:root{
  --ink:#0a0a0a;
  --stage:#0b0b0b;
  --paper:#ffffff;
  --line-dark:rgba(255,255,255,.14);
  --line-light:rgba(10,10,10,.14);
  --muted-dark:#9a9a9a;
  --muted-light:#5c5c5c;
  --track:rgba(255,255,255,.09);
  --track-light:rgba(10,10,10,.07);
  --ok:#178a4c;
  --warn:#c47f00;
  --kr:'SUIT','SUIT Variable','Pretendard','Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif;
  --num:'DM Mono','Inter Tight','SUIT',ui-monospace,SFMono-Regular,Menlo,monospace;
  --ease:cubic-bezier(.22,1,.36,1);
}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html,body{height:100%;max-width:100%;overflow-x:hidden;background:var(--ink);color:var(--paper);font-family:var(--kr);-webkit-text-size-adjust:100%;-webkit-font-smoothing:antialiased;word-break:keep-all}
button,input,textarea{font:inherit;color:inherit;background:none;border:0;border-radius:0;min-width:0}
button{cursor:pointer;-webkit-tap-highlight-color:transparent}
a{color:inherit;text-decoration:none}
[hidden]{display:none!important}
:focus-visible{outline:2px solid currentColor;outline-offset:3px}

.shell{display:flex;flex-direction:column;height:100dvh;width:100%;max-width:1440px;margin:0 auto;border-left:1px solid var(--line-dark);border-right:1px solid var(--line-dark)}

.topbar{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:60px;padding:10px 18px;border-bottom:1px solid var(--line-dark);background:var(--ink)}
.brand{display:flex;align-items:center;gap:10px;min-width:0;flex:1}
.brand-text{min-width:0;flex:1}
.solio-orb{flex:none;width:28px;height:28px;border-radius:8px;background:#161616;border:1px solid var(--line-dark);display:grid;place-items:center}
.brand-title{font-size:16px;font-weight:800;letter-spacing:-.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.brand-sub{font-size:12px;font-weight:300;color:var(--muted-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.seg{flex:none;position:relative;display:grid;grid-template-columns:repeat(3,1fr);background:var(--track);padding:3px;border-radius:999px;min-width:246px}
.seg-pill{position:absolute;top:3px;bottom:3px;left:3px;width:calc((100% - 6px)/3);background:var(--paper);border-radius:999px;transition:transform .28s var(--ease);pointer-events:none}
.seg button{position:relative;z-index:1;padding:7px 12px;font-size:13px;font-weight:400;letter-spacing:-.02em;color:rgba(255,255,255,.76);text-align:center;border-radius:999px;transition:color .2s,font-weight .2s;white-space:nowrap}
.seg button[aria-selected="true"]{color:var(--ink);font-weight:800}

.workspace{flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column}
.view{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:18px}
.view-order{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;align-content:start}
.view-order>*{min-width:0;max-width:100%}

.slip{background:var(--paper);color:var(--ink);padding:20px 18px;border:1px solid var(--line-light);display:flex;flex-direction:column;gap:14px;min-width:0}
.slip-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding-bottom:10px;border-bottom:1px solid var(--line-light);min-width:0}
.slip-shop{font-size:13px;font-weight:700;letter-spacing:-.02em;min-width:0;overflow-wrap:anywhere}
.slip-stamp{flex:none;font-family:var(--num);font-size:12px;color:var(--muted-light);font-variant-numeric:tabular-nums}
.slip-main{display:flex;flex-direction:column;gap:6px;min-width:0}
.slip-item{font-size:clamp(21px,4.6vw,30px);font-weight:800;letter-spacing:-.05em;line-height:1.18;overflow-wrap:anywhere}
.slip-when{font-family:var(--num);font-size:15px;font-weight:600;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.slip-money{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:12px;row-gap:8px;padding-top:12px;border-top:1px solid var(--line-light);font-size:14px;min-width:0}
.slip-money dt{font-weight:400;color:var(--muted-light);min-width:0}
.slip-money dd{font-family:var(--num);font-weight:700;text-align:right;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.slip-money dt.total-label{color:var(--ink);font-weight:700;font-size:15px}
.slip-money dd.total-val{font-size:22px;font-weight:800;letter-spacing:-.04em}
.slip-terms{font-size:13px;line-height:1.5;color:var(--muted-light);padding-top:10px;border-top:1px solid var(--line-light);white-space:pre-line;overflow-wrap:anywhere}

.slip-actions{background:var(--paper);color:var(--ink);padding:14px 18px;border:1px solid var(--line-light);display:flex;flex-direction:column;gap:8px;min-width:0}
.hero-cta{width:100%;min-height:50px;padding:0 14px;background:var(--ink);color:var(--paper);font-size:15px;font-weight:800;letter-spacing:-.03em;display:flex;align-items:center;justify-content:center;gap:8px;text-align:center;transition:opacity .16s,transform .12s}
.hero-cta:active{transform:scale(.992)}
.hero-cta:disabled{opacity:.32;cursor:default}
.slip-subactions{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.ghost-btn{min-height:40px;padding:0 10px;border:1px solid var(--line-light);font-size:13px;font-weight:700;letter-spacing:-.02em;text-align:center}
.toast{font-size:13px;font-weight:700;color:var(--ok);line-height:1.35;min-height:36px;overflow-wrap:anywhere}

.deck{display:flex;flex-direction:column;gap:18px;min-width:0}
.block{border-top:1px solid var(--line-dark);padding-top:14px;display:flex;flex-direction:column;gap:10px;min-width:0}
.block:first-child{border-top:0;padding-top:0}
.block-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;flex-wrap:wrap}
.block-title{font-size:14px;font-weight:700;letter-spacing:-.02em}
.block-hint{font-size:12px;font-weight:300;color:var(--muted-dark)}

.catalog{display:flex;flex-direction:column;border-top:1px solid var(--line-dark)}
.cat-row{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:48px;padding:10px 4px;border-bottom:1px solid var(--line-dark);text-align:left;transition:background-color .15s;min-width:0}
.cat-row .name{font-size:15px;font-weight:300;letter-spacing:-.02em;min-width:0;flex:1;overflow-wrap:anywhere}
.cat-row .price{flex:none;font-family:var(--num);font-size:14px;font-weight:400;color:rgba(255,255,255,.72);font-variant-numeric:tabular-nums;white-space:nowrap}
.cat-row[aria-pressed="true"]{background:rgba(255,255,255,.07);padding-left:10px;padding-right:10px}
.cat-row[aria-pressed="true"] .name{font-weight:800;color:var(--paper)}
.cat-row[aria-pressed="true"] .price{font-weight:800;color:var(--paper)}

.custom-bar{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:8px}
.line-input{min-height:44px;padding:0 12px;border:1px solid var(--line-dark);background:#111111;color:var(--paper);font-size:15px;width:100%}
.line-input::placeholder{color:#737373;font-weight:300}

.row-split{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:center}
.stepper{display:inline-grid;grid-template-columns:40px minmax(52px,auto) 40px;border:1px solid var(--line-dark);height:44px;align-items:center}
.stepper button{height:100%;font-size:18px;font-weight:700;text-align:center}
.stepper span{font-family:var(--num);font-size:15px;font-weight:700;text-align:center;padding:0 6px;font-variant-numeric:tabular-nums}

.quick-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));background:var(--track);padding:3px;border-radius:999px}
.quick-strip button{padding:8px 4px;font-size:13px;font-weight:400;color:rgba(255,255,255,.75);text-align:center;border-radius:999px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.quick-strip button[aria-pressed="true"]{background:var(--paper);color:var(--ink);font-weight:800}

.datetime-row{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:8px}
.datetime-row input{color-scheme:dark;font-family:var(--num);font-size:14px}

.ledger-box{border-top:1px solid var(--line-dark);padding-top:14px;display:flex;flex-direction:column;gap:10px;min-width:0}
.ledger-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border:1px solid var(--line-dark)}
.metric{padding:12px 10px;border-right:1px solid var(--line-dark);min-width:0}
.metric:last-child{border-right:0}
.metric span{display:block;font-size:12px;color:var(--muted-dark);margin-bottom:4px}
.metric strong{display:block;font-family:var(--num);font-size:16px;font-weight:800;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.recent-list{display:flex;flex-direction:column;border-top:1px solid var(--line-dark)}
.recent-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid var(--line-dark);font-size:13px;min-width:0}
.recent-meta{min-width:0;flex:1}
.recent-meta b{display:block;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.recent-meta small{font-family:var(--num);font-size:12px;color:var(--muted-dark)}
.confirm-btn{flex:none;min-height:34px;padding:0 12px;border:1px solid var(--line-dark);font-size:12px;font-weight:700}
.confirm-btn[data-paid="true"]{background:var(--paper);color:var(--ink);border-color:var(--paper)}

.faq-list{display:flex;flex-direction:column;border-top:1px solid var(--line-dark);max-width:860px}
.faq-item{padding:18px 0;border-bottom:1px solid var(--line-dark);display:flex;flex-direction:column;gap:8px}
.faq-top{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.faq-tag{font-size:12px;font-weight:700;color:var(--muted-dark)}
.faq-ask{font-size:18px;font-weight:800;letter-spacing:-.035em;overflow-wrap:anywhere}
.faq-ans{font-size:15px;font-weight:300;line-height:1.6;color:rgba(255,255,255,.88);overflow-wrap:anywhere}
.faq-copy{align-self:flex-start;min-height:38px;padding:0 16px;background:var(--paper);color:var(--ink);font-size:13px;font-weight:800}

.sheet-pane{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;max-width:960px}
.action-rows{display:flex;flex-direction:column;border-top:1px solid var(--line-dark)}
.act-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:18px 0;border-bottom:1px solid var(--line-dark);text-align:left}
.act-row b{display:block;font-size:17px;font-weight:800;letter-spacing:-.03em;margin-bottom:4px}
.act-row span{display:block;font-size:13px;color:var(--muted-dark);line-height:1.5}
.act-arrow{flex:none;font-family:var(--num);font-size:14px;font-weight:700}
.sheet-pre{padding:16px;border:1px solid var(--line-dark);background:#111111;font-size:13px;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere;color:rgba(255,255,255,.86)}

.statusbar{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:36px;padding:6px 18px;border-top:1px solid var(--line-dark);font-size:12px;color:var(--muted-dark);background:var(--ink)}

@media (min-width:960px){
  .topbar{padding:12px 32px}
  .view{padding:28px 32px}
  .view-order{grid-template-columns:minmax(0,1.08fr) minmax(380px,.92fr);column-gap:36px;row-gap:0;align-items:start}
  .deck{grid-column:1;grid-row:1 / span 4}
  .slip{grid-column:2;grid-row:1;border-bottom:0}
  .slip-actions{grid-column:2;grid-row:2;border-top:0;padding-top:0}
  .ledger-box{grid-column:2;grid-row:3;margin-top:18px}
}
@media (max-width:959px){
  .topbar{flex-wrap:wrap;padding:10px 16px}
  .seg{width:100%;min-width:0}
  .view-order{padding:16px 16px 0;gap:16px}
  .slip{order:1;padding:16px}
  .deck{order:2}
  .ledger-box{order:3}
  .slip-actions{order:4;position:sticky;bottom:0;z-index:5;margin:0 -16px;padding:12px 16px;border-left:0;border-right:0;border-bottom:0}
  .statusbar{padding:6px 16px}
}
@media (prefers-reduced-motion:reduce){
  .seg-pill,.hero-cta{transition:none}
}
</style>
</head>
<body>
<div class="shell">
  <header class="topbar">
    <div class="brand">
      <span class="solio-orb" aria-hidden="true">
        <svg width="20" height="12" viewBox="0 0 20 12" fill="none">
          <rect x="2" y="5" width="1.8" height="1.8" fill="#fff"/>
          <rect x="4.6" y="3.2" width="1.8" height="1.8" fill="#fff"/>
          <rect x="4.6" y="6.8" width="1.8" height="1.8" fill="#fff"/>
          <rect x="7.2" y="5" width="1.8" height="1.8" fill="#fff"/>
          <rect x="9.8" y="5" width="1.4" height="1.4" fill="#fff" opacity=".55"/>
          <rect x="12" y="5" width="1.8" height="1.8" fill="#fff"/>
          <rect x="14.6" y="3.2" width="1.8" height="1.8" fill="#fff"/>
          <rect x="14.6" y="6.8" width="1.8" height="1.8" fill="#fff"/>
          <rect x="17.2" y="5" width="1.8" height="1.8" fill="#fff"/>
        </svg>
      </span>
      <div class="brand-text">
        <h1 class="brand-title" id="shop-heading">${escapeHtml(shopName)}</h1>
        <p class="brand-sub">이 기기에서만 계산하며 외부로 보내지 않습니다</p>
      </div>
    </div>
    <nav class="seg" role="tablist" aria-label="답장 지갑 화면">
      <span class="seg-pill" id="seg-pill" aria-hidden="true"></span>
      <button type="button" role="tab" data-tab="order" aria-selected="true">주문 카드</button>
      <button type="button" role="tab" data-tab="faq" aria-selected="false">바로 답장</button>
      <button type="button" role="tab" data-tab="sheet" aria-selected="false">가게 한 장</button>
    </nav>
  </header>

  <main class="workspace">
    <section class="view view-order" id="panel-order" role="tabpanel">
      <article class="slip" aria-label="실시간 주문 확인표">
        <div class="slip-head">
          <span class="slip-shop" id="slip-shop">${escapeHtml(shopName)}</span>
          <span class="slip-stamp" id="slip-id">새 주문표</span>
        </div>
        <div class="slip-main">
          <h2 class="slip-item" id="slip-item">품목을 골라 주세요</h2>
          <p class="slip-when" id="slip-when"></p>
        </div>
        <dl class="slip-money">
          <dt class="total-label">총 금액</dt>
          <dd class="total-val" id="slip-total">0원</dd>
          <dt id="slip-dep-dt" hidden>예약금</dt>
          <dd id="slip-dep-dd" hidden>0원</dd>
          <dt id="slip-bal-dt" hidden>찾으실 때 잔금</dt>
          <dd id="slip-bal-dd" hidden>0원</dd>
        </dl>
        <p class="slip-terms" id="slip-terms" hidden></p>
      </article>

      <div class="deck">
        <div class="block">
          <div class="block-head">
            <h2 class="block-title">품목 고르기</h2>
            <span class="block-hint">누르면 주문표 금액이 바로 바뀝니다</span>
          </div>
          <div class="catalog" id="catalog-list"></div>
          <div class="custom-bar" id="custom-bar" hidden>
            <input type="text" class="line-input" id="custom-name" maxlength="36" placeholder="품목 이름">
            <input type="number" class="line-input" id="custom-price" min="0" max="100000000" step="1000" inputmode="numeric" placeholder="개당 금액(원)">
          </div>
        </div>

        <div class="block">
          <div class="block-head">
            <h2 class="block-title">수량과 일정</h2>
            <span class="block-hint">자주 쓰는 날을 한 번에 고릅니다</span>
          </div>
          <div class="row-split">
            <div class="stepper" role="group" aria-label="수량 조절">
              <button type="button" id="qty-minus" aria-label="수량 줄이기">-</button>
              <span id="qty-val">1개</span>
              <button type="button" id="qty-plus" aria-label="수량 늘리기">+</button>
            </div>
            <div class="quick-strip" id="day-strip" role="group" aria-label="빠른 날짜">
              <button type="button" data-day="0">오늘</button>
              <button type="button" data-day="1" aria-pressed="true">내일</button>
              <button type="button" data-day="2">모레</button>
              <button type="button" data-day="sat">토요일</button>
            </div>
          </div>
          <div class="datetime-row">
            <input type="date" class="line-input" id="order-date" aria-label="수령 날짜">
            <input type="time" class="line-input" id="order-time" value="14:00" step="600" aria-label="수령 시각">
          </div>
        </div>

        <div class="block">
          <div class="block-head">
            <h2 class="block-title">예약금 안내</h2>
            <span class="block-hint">고르면 예약금과 잔금을 나눠 적습니다</span>
          </div>
          <div class="quick-strip" id="dep-strip" role="group" aria-label="예약금 비율">
            <button type="button" data-dep="none" aria-pressed="true">전액 안내</button>
            <button type="button" data-dep="30">30%</button>
            <button type="button" data-dep="50">50%</button>
            <button type="button" data-dep="custom" id="dep-rule-btn">직접 입력</button>
          </div>
          <div id="dep-custom-wrap" hidden>
            <input type="number" class="line-input" id="dep-custom-won" min="0" max="100000000" step="1000" inputmode="numeric" placeholder="받을 예약금(원)">
          </div>
        </div>
      </div>

      <div class="slip-actions">
        <button type="button" class="hero-cta" id="btn-copy-order">손님께 보낼 답장과 확인 링크 복사</button>
        <div class="slip-subactions">
          <button type="button" class="ghost-btn" id="btn-copy-link">확인 링크만 복사</button>
          <button type="button" class="ghost-btn" id="btn-open-preview">손님 화면 미리 보기</button>
        </div>
        <p class="toast" id="order-toast" role="status" aria-live="polite"></p>
      </div>

      <section class="ledger-box" aria-label="이 기기의 확정 주문 집계">
        <div class="block-head">
          <h3 class="block-title">보낸 주문표와 예약금 확정</h3>
          <span class="block-hint">입금 확인을 누르면 거래액에 더합니다</span>
        </div>
        <div class="ledger-metrics">
          <div class="metric"><span>보낸 주문표</span><strong id="m-issued">0건</strong></div>
          <div class="metric"><span>확정 주문</span><strong id="m-confirmed">0건</strong></div>
          <div class="metric"><span>확정 거래액</span><strong id="m-gmv">0원</strong></div>
        </div>
        <div class="recent-list" id="recent-list"></div>
        <button type="button" class="confirm-btn" id="btn-export-ledger" hidden>원장 기록 파일 저장</button>
      </section>
    </section>

    <section class="view" id="panel-faq" role="tabpanel" hidden>
      <div class="faq-list" id="faq-list"></div>
    </section>

    <section class="view" id="panel-sheet" role="tabpanel" hidden>
      <div class="sheet-pane">
        <div class="action-rows">
          <a class="act-row" id="link-web-sheet" target="_blank" rel="noopener noreferrer">
            <div>
              <b>웹에서 우리 가게 한 장 고치기</b>
              <span>채워 둔 내용을 그대로 열고 빈 줄을 보태면 소개와 답장이 더 정확해집니다.</span>
            </div>
            <strong class="act-arrow">열기</strong>
          </a>
          <a class="act-row" id="link-solio-app" hidden>
            <div>
              <b>PC 솔리오에 한 번에 넣기</b>
              <span>솔리오가 깔린 PC에서 누르면 가게 정보와 가격표가 바로 채워집니다.</span>
            </div>
            <strong class="act-arrow">실행</strong>
          </a>
          <button type="button" class="act-row" id="btn-copy-paste">
            <div>
              <b>PC 솔리오 붙여 넣을 글 복사</b>
              <span>솔리오의 내 가게 칸에 그대로 붙여 넣을 수 있는 정리본을 복사합니다.</span>
            </div>
            <strong class="act-arrow" id="paste-status">복사</strong>
          </button>
          <button type="button" class="act-row" id="btn-copy-sheet">
            <div>
              <b>우리 가게 한 장 전문 복사</b>
              <span>열여섯 줄 정본 글을 복사해 메모장이나 다른 도구에 보관합니다.</span>
            </div>
            <strong class="act-arrow" id="sheet-status">복사</strong>
          </button>
        </div>
        <pre class="sheet-pre" id="sheet-preview"></pre>
      </div>
    </section>
  </main>

  <footer class="statusbar">
    <span id="status-left">확정 사실만 담아 답장을 만듭니다</span>
    <span id="status-right">저장 상태: 이 기기에 자동 보관</span>
  </footer>
</div>

<script id="solio-room-data" type="application/json">${jsonState}</script>
<script>
(function(){
  'use strict';
  var K256 = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ]);
  var DATA = JSON.parse(document.getElementById('solio-room-data').textContent);
  var CONFIRM_BASE = 'https://synk.im/shift/solio/confirm/#';
  var STORE_KEY = 'synk_solio_wallet_v1_' + simpleKey(DATA.shopName);
  function sha256Hex(str){
    var bytes = new TextEncoder().encode(String(str));
    var len = bytes.length, padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
    padded.set(bytes); padded[len] = 0x80;
    var view = new DataView(padded.buffer), bits = len * 8;
    view.setUint32(padded.length - 8, Math.floor(bits / 0x100000000));
    view.setUint32(padded.length - 4, bits >>> 0);
    var H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    var W = new Uint32Array(64);
    function rotr(x,n){ return (x >>> n) | (x << (32 - n)); }
    for (var off = 0; off < padded.length; off += 64){
      for (var i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4);
      for (var j = 16; j < 64; j++){
        var s0 = rotr(W[j-15],7) ^ rotr(W[j-15],18) ^ (W[j-15] >>> 3);
        var s1 = rotr(W[j-2],17) ^ rotr(W[j-2],19) ^ (W[j-2] >>> 10);
        W[j] = (W[j-16] + s0 + W[j-7] + s1) >>> 0;
      }
      var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for (var t = 0; t < 64; t++){
        var t1 = (h + (rotr(e,6)^rotr(e,11)^rotr(e,25)) + ((e&f)^((~e)&g)) + K256[t] + W[t]) >>> 0;
        var t2 = ((rotr(a,2)^rotr(a,13)^rotr(a,22)) + ((a&b)^(a&c)^(b&c))) >>> 0;
        h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b; b=a; a=(t1+t2)>>>0;
      }
      H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
      H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
    }
    var hex = '';
    for (var k = 0; k < 8; k++) hex += H[k].toString(16).padStart(8,'0');
    return hex;
  }
  function simpleKey(s){ return sha256Hex(s).slice(0,12); }
  function toBase64Url(str){
    var bytes = new TextEncoder().encode(str), bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).split('+').join('-').split('/').join('_').replace(/=+$/,'');
  }
  function fromBase64Url(tok){
    try {
      var b64 = String(tok || '').split('-').join('+').split('_').join('/');
      while (b64.length % 4) b64 += '=';
      var bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    } catch (_e) { return ''; }
  }
  function walletHasSensitiveIdOrCard(str){
    var s = String(str || '');
    if (!s) return false;
    if (/(?:^|[^0-9])\\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\\d|3[01])[\\s-]*[1-8]\\d{6}(?=$|[^0-9])/.test(s)) return true;
    if (/(?:^|[^0-9])(?:\\d{4}[\\s.-]*\\d{6}[\\s.-]*\\d{5}|(?:\\d{4}[\\s.-]*){3}\\d{4})(?=$|[^0-9])/.test(s)) return true;
    return false;
  }
  var WALLET_PERSON_STOP = /^(?:키워드|특징|가격|금액|품목|매장|가게|공방|식당|카페|고객층|기술|제품군|분야|연락처|성함|상품|상품권|메뉴|메뉴판|제품|서비스|이사|사례|기업|브랜드|고객|업종|사업|아이템|작품|모델|성과|지표|이미지|번호|전화|메일|주소|경력|약력|소개|인사|역할|직함|한명|한분|본인|자신|혼자|이력|포함|안내|문의|케이크|원두|김밥|김치|도시락|꽃다발|꽃바구니|상담|음식|디저트|쿠키|마카롱|타르트|베이글|샌드위치|샐러드|파스타|국밥|냉면|밀면|치킨|피자|떡볶이|반찬|한우|한과|한식|백반|전골|강정|송편|홍차|세트|코스|수업|클래스|패키지|촬영|시술|관리)$/;
  var WALLET_FIRM_STOP = /^(?:주민등록번호|주민번호|외국인등록번호|외국인번호|설립|전환|형태|법인|입니다|이며|이고|예정|등기|등록|사업계획서|계획서|제안서|보고서|소개서|문서|대표|대표이사|대표자|담당자|창업자|임원|직원|팀장|개요|소개|현황|전략|계획|내용|목차|요약|당사|본사|자사|귀사|우리|확보|발굴|관리|유치|만족|확대|목록|계약|정보|대상|명단|후보)$/;
  var WALLET_PHONE_RE = /(^|[^0-9+-])(\\+82[-\\s.)]*(?:0?1[016789]|0?2|0?[3-6]\\d|0?70)(?:[-\\s.)]*\\(\\s*\\d{3,4}\\s*\\)[-\\s.]*|[-\\s.)]*\\d{3,4}[-\\s.]*)\\d{4}|\\(?0(?:1[016789]|2|[3-6]\\d|70|50\\d?)\\)?(?:[-\\s.)]*\\(\\s*\\d{3,4}\\s*\\)[-\\s.]*|[-\\s.)]*\\d{3,4}[-\\s.]*)\\d{4}|1(?:5(?:22|44|66|77|88|99)|6(?:44|61|66|68|70|88)|8(?:11|33|55|66|77|99))[-\\s.]?\\d{4})(?=$|[^0-9원만천백-])/g;
  var WALLET_BANK_RE = /((?:국민|신한|우리|하나|농협|기업|산업|수협|카카오뱅크|카뱅|카카오|토스뱅크|토뱅|토스|케이뱅크|케뱅|SC제일|제일|씨티|대구|부산|경남|광주|전북|제주|새마을금고|새마을|신협|우체국|IBK|KB|NH)(?:은행|뱅크)?[ \\t]*(?:계좌(?:번호)?)?[ \\t]*[:：]?[ \\t]*)(\\d[\\d -]{7,20}\\d)(?=$|[^0-9-])/g;
  var WALLET_ACC_LABEL_RE = /((?:입금\\s*계좌|정산\\s*계좌|계좌\\s*번호|계좌)[ \\t]*[:：]?[ \\t]*)(\\d[\\d -]{7,20}\\d)(?=$|[^0-9-])/g;

  var WALLET_ROAD_ADDR_RE = /(?:(?:(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|제주|충청?[남북]|전라?[남북]|경상?[남북])(?:특별자치시|특별자치도|특별시|광역시|시|도)?\\s+(?:[가-힣]{1,5}(?:시|군|구)\\s+){0,2}|[가-힣]{1,5}(?:시|군|구)\\s+)(?:[가-힣0-9]{1,6}(?:읍|면|동)\\s+)?[가-힣0-9]{1,12}(?:로|길)(?:(?:\\s*\\d+\\s*(?:번?길|번안길|길))?\\s*\\d+(?:-\\d+)?|\\s*\\d+\\s*(?:번?길|번안길|길)\\s*\\d+(?:-\\d+)?)|[가-힣0-9]{2,12}(?:로|길)(?:(?:\\s*\\d+\\s*(?:번?길|번안길|길))?\\s+\\d+(?:-\\d+)?|\\s*\\d+\\s*(?:번?길|번안길|길)\\s*\\d+(?:-\\d+)?))(?![\\d-]|,\\d|(?:\\s*(?:분|초|시|시간|일|번(?!길|지)|개|원|만|천|백|명|인|인분|등|위|년|월|주|잔|판|배|%|퍼|도|가지|장|곳|세트|종|대|회|차|단계|살|세|탄|편|컷|벌|켤레|포인트|kg|g|L|ml)))(?:(?:\\s*,\\s*|\\s+)(?:\\(\\s*)?(?:(?:\\d{1,4}|[가-힣A-Z])동(?:\\s*\\d{1,4}호)?|(?:지하\\s*)?\\d{1,3}층(?:\\s*\\d{1,4}호)?|\\d{1,4}호)(?:\\s*\\))?)*/g;
  var WALLET_JIBUN_ADDR_RE = /(?:(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|제주|충청?[남북]|전라?[남북]|경상?[남북])(?:특별자치시|특별자치도|특별시|광역시|시|도)?\\s+[가-힣]{1,5}(?:시|군|구)\\s+|(?:(?:제주|서귀포|성남|수원|고양|용인|창원|청주|천안|전주|안산|남양주|안양|화성|평택|의정부|파주|시흥|김포|광명|군포|이천|양주|오산|구리|안성|포천|의왕|하남|여주|과천|춘천|원주|강릉|충주|제천|공주|보령|아산|서산|논산|당진|군산|익산|정읍|남원|김제|목포|여수|순천|나주|광양|포항|경주|김천|안동|구미|영주|영천|상주|문경|경산|진주|통영|사천|김해|밀양|거제|양산)시|[가-힣]{1,4}(?:구|군))\\s+)(?:[가-힣0-9]{1,8}(?:동|읍|면|리)|[가-힣]{1,6}\\d+가)\\s+\\d+(?:-\\d+)?(?:번지)?(?![\\d-]|,\\d|(?:\\s*(?:분|초|시|시간|일|번(?!길|지)|개|원|만|천|백|명|인|인분|등|위|년|월|주|잔|판|배|%|퍼|도|가지|장|곳|세트|종|대|회|차|단계|살|세|탄|편|컷|벌|켤레|포인트|kg|g|L|ml)))(?:(?:\\s*,\\s*|\\s+)(?:\\(\\s*)?(?:(?:\\d{1,4}|[가-힣A-Z])동(?:\\s*\\d{1,4}호)?|(?:지하\\s*)?\\d{1,3}층(?:\\s*\\d{1,4}호)?|\\d{1,4}호)(?:\\s*\\))?)*/g;

  function sanitizePublicItemName(raw){
    var s = String(raw || '').trim();
    if (!s || walletHasSensitiveIdOrCard(s)) return '';
    var mark = '\\uE001';
    var out = s.replace(WALLET_ROAD_ADDR_RE, mark);
    out = out.replace(WALLET_JIBUN_ADDR_RE, mark);
    out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}/g, mark);
    out = out.replace(/(^|[^0-9-])(\\d{3}-\\d{2}-\\d{5})(?=$|[^0-9-])/g, '$1' + mark);
    out = out.replace(WALLET_ACC_LABEL_RE, mark);
    out = out.replace(WALLET_BANK_RE, mark);
    out = out.replace(WALLET_PHONE_RE, '$1' + mark);
    out = out.replace(/(^|[^0-9-])(\\d{3,6}-\\d{2,6}-\\d{4,8}|\\d{2,6}-\\d{2,6}-\\d{2,6}-\\d{2,6})(?=$|[^0-9-])/g, '$1' + mark);
    out = out.replace(/((?:대표이사명?|대표자명?|공동대표명?|창업자명?|대표명|대표|사장님?|원장님?|성명|담당자명?|담당|예금주명?|예금주|입금자명?|수취인)[ \\t]*[:：][ \\t]*)([가-힣]{2,5})(?=$|[\\s,/)])/g, function(full, _p, person){
      return WALLET_PERSON_STOP.test(person) ? full : mark;
    });
    out = out.replace(/((?:대표이사명?|대표자명?|공동대표명?|창업자명?|창업자|대표명|담당자명?|담당자|예금주명?|예금주|입금자명?|수취인|사장|성명)[ \\t]+)([가-힣]{2,4})(?=$|[\\s,/)])/g, function(full, _p, person){
      return WALLET_PERSON_STOP.test(person) ? full : mark;
    });
    out = out.replace(/\\(\\s*\\uE001+\\s*\\)|\\[\\s*\\uE001+\\s*\\]/g, mark);
    out = out.replace(/(?:픽업\\s*주소|전화(?:번호)?|연락처|문의|담당자명?|담당자?|성명|대표이사명?|대표자명?|공동대표명?|창업자명?|대표명|예금주명?|예금주|계좌(?:번호)?|입금\\s*계좌|입금|사업자(?:등록)?번호|배송지|수령지|주소|위치)?[ \\t]*[:：-]?[ \\t]*\\uE001+/g, ' ');
    out = out.replace(/\\(\\s*\\)|\\[\\s*\\]/g, ' ').replace(/\\s+/g, ' ').replace(/^[,/\\s:：-]+|[,/\\s:：-]+$/g, '').trim();
    return out.slice(0, 48).trim();
  }

  function sanitizeWalletDraftText(rawText, rawItem){
    var text = String(rawText || '').trim();
    if (!text) return '';
    if (walletHasSensitiveIdOrCard(text) || walletHasSensitiveIdOrCard(rawItem)) return '남기지 않음';
    var hashRe = /\\/confirm\\/#([A-Za-z0-9_-]+)/g, hm;
    while ((hm = hashRe.exec(text)) !== null){
      var decoded = fromBase64Url(hm[1]);
      if (decoded && walletHasSensitiveIdOrCard(decoded)) return '남기지 않음';
    }
    var out = text.replace(/\\/confirm\\/#[A-Za-z0-9_-]+/g, '/confirm/#[주문확인링크]');
    out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\\.[A-Za-z0-9-]+)*\\.[A-Za-z]{2,}/g, '[이메일]');
    out = out.replace(/(^|[^0-9-])(\\d{3}-\\d{2}-\\d{5})(?=$|[^0-9-])/g, '$1[사업자번호]');
    out = out.replace(/((?:사업자등록번호|사업자번호)[ \\t]*[:：]?[ \\t]*)(\\d{10})(?=$|[^0-9])/g, '$1[사업자번호]');
    out = out.replace(WALLET_BANK_RE, '$1[계좌]');
    out = out.replace(WALLET_ACC_LABEL_RE, '$1[계좌]');
    out = out.replace(WALLET_PHONE_RE, '$1[연락처]');
    out = out.replace(/(^|[^0-9-])(\\d{3,6}-\\d{2,6}-\\d{4,8}|\\d{2,6}-\\d{2,6}-\\d{2,6}-\\d{2,6})(?=$|[^0-9-])/g, '$1[계좌]');
    out = out.replace(/((?:대표이사명|대표이사|대표자명|대표자|공동대표명|공동대표|창업자명|창업자|대표명|대표|성명|담당자명|담당자|예금주)(?:[ \\t]*[:：][ \\t]*|[ \\t]+))((?:[가-힣]{2,10}|[A-Z][A-Za-z]+(?:[ \\t]+[A-Z][A-Za-z]+){1,2})(?:[ \\t]*(?:[,，\\/\\u00b7\\u30fb\\u318d][ \\t]*|(?:및|와|과)[ \\t]+)(?:[가-힣]{2,10}|[A-Z][A-Za-z]+(?:[ \\t]+[A-Z][A-Za-z]+){1,2}))*)/g, function(full, pre, chain){
      var first = String(chain || '').split(/[ \\t,，\\/\\u00b7\\u30fb\\u318d]+/)[0] || '';
      if (WALLET_PERSON_STOP.test(first)) return full;
      var maskedChain = String(chain || '').replace(/[가-힣]{2,10}|[A-Z][A-Za-z]+(?:[ \\t]+[A-Z][A-Za-z]+){1,2}/g, function(tok){
        if (/^(?:및|와|과)$/.test(tok) || WALLET_PERSON_STOP.test(tok)) return tok;
        return '[사람]';
      });
      return pre + maskedChain;
    });
    out = out.replace(/((?:(?:회사명|기업명|상호명|업체명|법인명|고객사|거래처|협력사|납품처)(?:[ \\t]*[:：][ \\t]*|[ \\t]+)|상호[ \\t]*[:：][ \\t]*))((?:주식회사|㈜|\\(주\\))?[ \\t]*[가-힣A-Za-z0-9&]{2,20}(?:[ \\t]+[A-Z][A-Za-z0-9&]*){0,4})/g, function(full, pre, firm){
      var bare = String(firm || '').replace(/^(?:주식회사|㈜|\\(주\\))[ \\t]*/, '').trim();
      if (!bare || WALLET_FIRM_STOP.test(bare)) return full;
      return pre + '[회사]';
    });
    out = out.replace(/(^|[^가-힣A-Za-z0-9])((?:주식회사|유한회사|㈜|\\(주\\))\\s*[가-힣A-Za-z0-9&]{2,20}|[가-힣A-Za-z0-9&]{2,20}\\s*(?:㈜|\\(주\\)|주식회사|유한회사))/g, '$1[회사]');
    return out;
  }
  function randomHex16(){
    var arr = new Uint8Array(8);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(arr);
    else for (var i = 0; i < 8; i++) arr[i] = Math.floor(Math.random() * 256);
    var out = '';
    for (var j = 0; j < 8; j++) out += arr[j].toString(16).padStart(2,'0');
    return out;
  }
  function localIsoDate(offsetDays){
    var d = new Date();
    d.setDate(d.getDate() + offsetDays);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2,'0');
    var day = String(d.getDate()).padStart(2,'0');
    return y + '-' + m + '-' + day;
  }
  function nextSaturdayIso(){
    var d = new Date(), diff = (6 - d.getDay() + 7) % 7;
    if (diff === 0) diff = 7;
    return localIsoDate(diff);
  }
  function won(n){ return Number(n || 0).toLocaleString('ko-KR') + '원'; }
  var copySeq = 0;
  var orderCopyBusy = false;
  function copyText(text, done){
    var mySeq = ++copySeq;
    window.__solioLastCopied = text;
    var settled = false;
    function finish(ok){
      if (settled) return;
      settled = true;
      done(ok);
    }
    if (navigator.clipboard && navigator.clipboard.writeText){
      var clipPending = true, timedOut = false;
      var timer = setTimeout(function(){
        timedOut = true;
        if (!clipPending || mySeq !== copySeq) return;
        fallbackCopy(text, function(fbOk){ if (fbOk) finish(true); });
      }, 500);
      navigator.clipboard.writeText(text).then(function(){
        clipPending = false; clearTimeout(timer); finish(true);
      }).catch(function(){
        clipPending = false; clearTimeout(timer);
        if (mySeq !== copySeq){ finish(false); return; }
        if (timedOut) finish(false); else fallbackCopy(text, finish);
      });
    } else fallbackCopy(text, finish);
  }
  function fallbackCopy(text, done){
    var ta = null;
    try {
      ta = document.createElement('textarea');
      ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.select();
      var ok = Boolean(document.execCommand('copy'));
      try { document.body.removeChild(ta); } catch (_e2) {}
      done(ok);
    } catch (_e) {
      if (ta) { try { document.body.removeChild(ta); } catch (_e3) {} }
      done(false);
    }
  }

  var catalog = DATA.items.slice();
  catalog.push({ id: '__custom__', item: '직접 입력하기', rawItem: '', price: 0, startPrice: 0, custom: true });

  var defaultIdx = 0;
  for (var ci = 0; ci < catalog.length; ci++){
    if (!catalog[ci].custom){ defaultIdx = ci; break; }
  }

  var initRow = catalog[defaultIdx] || catalog[0];
  var initCustomName = DATA.adProduct || '';
  if (!initCustomName && initRow && !initRow.custom && initRow.price === 0){
    initCustomName = initRow.rawItem || initRow.item || '';
  }

  var ruleDeps = DATA.rules && Array.isArray(DATA.rules.depositRules) && DATA.rules.depositRules.length
    ? DATA.rules.depositRules
    : (DATA.rules && DATA.rules.depositRule ? [DATA.rules.depositRule] : []);
  var ruleDep = ruleDeps[0] || null;
  var state = {
    tab: 'order',
    selectedIdx: defaultIdx,
    customName: initCustomName,
    customPrice: 0,
    count: 1,
    date: localIsoDate(1),
    time: '14:00',
    depMode: ruleDep ? 'rule' : 'none',
    depCustomWon: ruleDep && ruleDep.kind === 'fixed' ? ruleDep.value : 0,
    draftId: randomHex16(),
    showAllOrders: false,
    orders: loadOrders()
  };

  function matchesDepositCondition(rule, isoDate, amount, count){
    if (!rule || !rule.cond) return true;
    var c = rule.cond;
    if (c.minAmount && amount < c.minAmount) return false;
    if (c.minCount && count < c.minCount) return false;
    if (Array.isArray(c.days) && c.days.length){
      if (!/^\\d{4}-\\d\\d-\\d\\d$/.test(isoDate)) return false;
      var parts = isoDate.split('-');
      var dow = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay();
      if (c.days.indexOf(dow) < 0) return false;
    }
    return true;
  }

  function loadOrders(){
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_e) { return []; }
  }
  function mergeOrderLists(diskList, memList){
    var byId = {}, orderIds = [];
    function absorb(list, prefer){
      for (var i = 0; i < list.length; i++){
        var r = list[i];
        if (!r || !r.id) continue;
        if (!byId[r.id]){
          var rItemRef = String(r.rawItem || r.item || '');
          var hasCount = r.count !== undefined && r.count !== null && Number(r.count) > 0;
          byId[r.id] = {
            id: r.id,
            item: r.item ? sanitizeWalletDraftText(String(r.item), rItemRef) : '',
            rawItem: rItemRef ? sanitizeWalletDraftText(rItemRef, rItemRef) : '',
            count: hasCount ? Number(r.count) : null,
            unitPrice: Number(r.unitPrice || 0),
            date: r.date,
            amount: Number(r.amount || 0),
            deposit: Number(r.deposit || 0),
            shownDraft: r.shownDraft ? sanitizeWalletDraftText(r.shownDraft, rItemRef) : '',
            sentReply: r.sentReply ? sanitizeWalletDraftText(r.sentReply, rItemRef) : '',
            issuedAt: String(r.issuedAt || ''),
            confirmed: Boolean(r.confirmed),
            rev: Number(r.rev || 0)
          };
          orderIds.push(r.id);
        } else {
          var cur = byId[r.id];
          var curRef = String(r.rawItem || r.item || cur.rawItem || cur.item || '');
          if (cur.count === null && r.count !== undefined && r.count !== null && Number(r.count) > 0) cur.count = Number(r.count);
          if (!cur.shownDraft && r.shownDraft) cur.shownDraft = sanitizeWalletDraftText(r.shownDraft, curRef);
          if (!cur.sentReply && r.sentReply) cur.sentReply = sanitizeWalletDraftText(r.sentReply, curRef);
          var rRev = Number(r.rev || 0);
          if (rRev > cur.rev || (prefer && rRev === cur.rev)){
            cur.confirmed = Boolean(r.confirmed);
            cur.rev = rRev;
          }
        }
      }
    }
    absorb(diskList, true);
    absorb(memList, false);
    var out = [];
    for (var k = 0; k < orderIds.length; k++) out.push(byId[orderIds[k]]);
    return out;
  }
  function saveOrders(){
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state.orders));
      document.getElementById('status-right').textContent = '저장 상태: 이 기기에 자동 보관';
      return true;
    } catch (_e) {
      document.getElementById('status-right').textContent = '저장 상태: 기기 저장 용량이 부족해 이 창에만 임시 보관됨';
      return false;
    }
  }
  if (window.addEventListener){
    window.addEventListener('storage', function(ev){
      if (!ev || !ev.key || ev.key === STORE_KEY){
        state.orders = mergeOrderLists(loadOrders(), state.orders);
        renderLedger();
      }
    });
  }

  var tabs = ['order','faq','sheet'];
  var tabButtons = document.querySelectorAll('[data-tab]');
  var segPill = document.getElementById('seg-pill');
  function switchTab(next){
    state.tab = next;
    var idx = tabs.indexOf(next);
    if (idx < 0) idx = 0;
    segPill.style.transform = 'translateX(' + (idx * 100) + '%)';
    for (var i = 0; i < tabButtons.length; i++){
      var t = tabButtons[i].getAttribute('data-tab');
      tabButtons[i].setAttribute('aria-selected', t === next ? 'true' : 'false');
    }
    document.getElementById('panel-order').hidden = next !== 'order';
    document.getElementById('panel-faq').hidden = next !== 'faq';
    document.getElementById('panel-sheet').hidden = next !== 'sheet';
  }
  for (var ti = 0; ti < tabButtons.length; ti++){
    tabButtons[ti].addEventListener('click', function(){ switchTab(this.getAttribute('data-tab')); });
  }

  var depRuleBtn = document.getElementById('dep-rule-btn');
  if (ruleDep){
    depRuleBtn.textContent = ruleDep.label;
    depRuleBtn.setAttribute('data-dep', 'rule');
  }

  var catEl = document.getElementById('catalog-list');
  var customBar = document.getElementById('custom-bar');
  var customNameIn = document.getElementById('custom-name');
  var customPriceIn = document.getElementById('custom-price');
  customNameIn.value = state.customName;

  function renderCatalog(){
    catEl.innerHTML = '';
    for (var i = 0; i < catalog.length; i++){
      (function(idx){
        var row = catalog[idx];
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cat-row';
        btn.setAttribute('aria-pressed', state.selectedIdx === idx ? 'true' : 'false');
        var nm = document.createElement('span');
        nm.className = 'name';
        nm.textContent = row.item;
        var pr = document.createElement('span');
        pr.className = 'price';
        pr.textContent = row.custom
          ? '품목과 금액 입력'
          : row.price > 0
            ? won(row.price)
            : row.startPrice > 0
              ? (won(row.startPrice) + '부터')
              : '금액 입력';
        btn.appendChild(nm);
        btn.appendChild(pr);
        btn.addEventListener('click', function(){
          if (state.selectedIdx !== idx){
            state.selectedIdx = idx;
            state.customPrice = 0;
            customPriceIn.value = '';
            if (row.custom) state.customName = '';
            else if (row.price === 0) state.customName = row.rawItem || row.item || '';
            customNameIn.value = state.customName;
          }
          state.draftId = randomHex16();
          renderCatalog();
          updateSlip();
        });
        catEl.appendChild(btn);
      })(i);
    }
    var picked = catalog[state.selectedIdx];
    var needCustom = Boolean(picked && (picked.custom || picked.price === 0));
    customBar.hidden = !needCustom;
    if (needCustom && customNameIn.value !== state.customName) customNameIn.value = state.customName;
  }

  customNameIn.addEventListener('input', function(){ state.customName = this.value.trim(); updateSlip(); });
  customPriceIn.addEventListener('input', function(){
    var v = Math.floor(Number(this.value || 0));
    state.customPrice = v > 0 ? v : 0;
    updateSlip();
  });

  var dateIn = document.getElementById('order-date');
  var timeIn = document.getElementById('order-time');
  dateIn.value = state.date;
  timeIn.value = state.time;

  document.getElementById('qty-minus').addEventListener('click', function(){ if (state.count > 1){ state.count--; updateSlip(); } });
  document.getElementById('qty-plus').addEventListener('click', function(){ if (state.count < 999){ state.count++; updateSlip(); } });

  var dayBtns = document.querySelectorAll('#day-strip button');
  function setDayPressed(targetBtn){
    for (var i = 0; i < dayBtns.length; i++){
      dayBtns[i].setAttribute('aria-pressed', dayBtns[i] === targetBtn ? 'true' : 'false');
    }
  }
  for (var di = 0; di < dayBtns.length; di++){
    dayBtns[di].addEventListener('click', function(){
      var kind = this.getAttribute('data-day');
      state.date = kind === 'sat' ? nextSaturdayIso() : localIsoDate(Number(kind));
      dateIn.value = state.date;
      setDayPressed(this);
      updateSlip();
    });
  }
  function syncDateInput(){ state.date = this.value ? String(this.value).trim() : ''; setDayPressed(null); updateSlip(); }
  function syncTimeInput(){ state.time = this.value ? String(this.value).trim().slice(0, 5) : ''; updateSlip(); }
  dateIn.addEventListener('input', syncDateInput);
  dateIn.addEventListener('change', syncDateInput);
  timeIn.addEventListener('input', syncTimeInput);
  timeIn.addEventListener('change', syncTimeInput);

  var depBtns = document.querySelectorAll('#dep-strip button');
  var depCustomWrap = document.getElementById('dep-custom-wrap');
  var depCustomIn = document.getElementById('dep-custom-won');
  function syncDepStrip(){
    for (var i = 0; i < depBtns.length; i++){
      var mode = depBtns[i].getAttribute('data-dep');
      depBtns[i].setAttribute('aria-pressed', mode === state.depMode ? 'true' : 'false');
    }
    depCustomWrap.hidden = state.depMode !== 'custom';
  }
  for (var pi = 0; pi < depBtns.length; pi++){
    depBtns[pi].addEventListener('click', function(){
      state.depMode = this.getAttribute('data-dep');
      syncDepStrip();
      updateSlip();
    });
  }
  depCustomIn.addEventListener('input', function(){
    var v = Math.floor(Number(this.value || 0));
    state.depCustomWon = v > 0 ? v : 0;
    updateSlip();
  });

  function currentDraft(){
    var picked = catalog[state.selectedIdx] || catalog[0];
    var needCustom = Boolean(picked.custom || picked.price === 0);
    var rawName = needCustom ? state.customName : (picked.item || '');
    var name = sanitizePublicItemName(rawName);
    var unitPrice = (!picked.custom && picked.price > 0) ? picked.price : state.customPrice;
    var count = state.count;
    var amount = unitPrice > 0 ? Math.round(unitPrice * count) : 0;
    var draftDate = state.date, draftTime = state.time, draftId = state.draftId;
    var deposit = 0;
    if (amount > 0){
      if (state.depMode === '30') deposit = Math.round(amount * 0.3);
      else if (state.depMode === '50') deposit = Math.round(amount * 0.5);
      else if (state.depMode === 'rule' && ruleDeps.length){
        var activeRule = null;
        for (var ri = 0; ri < ruleDeps.length; ri++){
          if (matchesDepositCondition(ruleDeps[ri], draftDate, amount, count)){ activeRule = ruleDeps[ri]; break; }
        }
        if (activeRule){
          deposit = activeRule.kind === 'percent' ? Math.round(amount * activeRule.value / 100) : Math.min(activeRule.value, amount);
        }
      } else if (state.depMode === 'custom') deposit = Math.min(state.depCustomWon, amount);
    }
    var balance = Math.max(0, amount - deposit);
    var depLine = deposit > 0
      ? (deposit < amount ? ('예약금 ' + won(deposit) + ', 잔금 ' + won(balance) + '.') : ('선결제 ' + won(amount) + '.'))
      : '';
    var pubRule = DATA.rules && DATA.rules.publicTermsSummary ? DATA.rules.publicTermsSummary : '';
    var terms = [depLine, pubRule].filter(Boolean).join('\\n').slice(0, 180);

    var valid = Boolean(name && name.length <= 48 && !walletHasSensitiveIdOrCard(rawName) && unitPrice > 0 && amount > 0 && /^\\d{4}-\\d\\d-\\d\\d$/.test(draftDate) && /^(?:[01]\\d|2[0-3]):[0-5]\\d$/.test(draftTime));
    var confirmUrl = '', replyMark = '', message = '';
    if (valid){
      var payload = {
        id: draftId,
        version: 1,
        item: name.slice(0, 48),
        count: count,
        date: draftDate,
        time: draftTime,
        amount: amount,
        terms: terms,
        image: '',
        expires: Date.now() + 72 * 3600 * 1000,
        price: unitPrice,
        rate: 0
      };
      var encoded = toBase64Url(JSON.stringify(payload));
      confirmUrl = CONFIRM_BASE + encoded;
      replyMark = sha256Hex(encoded).slice(0, 32);
      var moneyLine = (deposit > 0 && deposit < amount)
        ? (won(amount) + ' (예약금 ' + won(deposit) + ', 잔금 ' + won(balance) + ')')
        : won(amount);
      var lines = [
        '[' + DATA.shopName + ' 주문 확인]',
        '품목: ' + payload.item + (count > 1 ? ' ' + count + '개' : ''),
        '일정: ' + draftDate + ' ' + draftTime,
        '금액: ' + moneyLine
      ];
      if (pubRule) lines.push('안내: ' + pubRule.replace(/\\n+/g, ', '));
      lines.push('', '아래 링크를 열어 품목과 일정을 확인하신 뒤 조건 확인과 회신 복사를 차례로 눌러 복사된 글을 이 대화창에 보내 주세요.', confirmUrl);
      message = lines.join('\\n');
    }
    return {
      valid: valid, id: draftId, date: draftDate, time: draftTime, item: name, unitPrice: unitPrice,
      count: count, amount: amount, deposit: deposit, balance: balance, terms: terms,
      confirmUrl: confirmUrl, replyMark: replyMark, message: message
    };
  }

  function updateSlip(){
    document.getElementById('qty-val').textContent = state.count + '개';
    var d = currentDraft();
    document.getElementById('slip-id').textContent = '#' + d.id.slice(0, 8);
    document.getElementById('slip-item').textContent = d.item
      ? (d.item + (d.count > 1 ? ' ' + d.count + '개' : ''))
      : '품목 이름을 적어 주세요';
    document.getElementById('slip-when').textContent = state.date + ' ' + state.time + ' 수령 또는 예약';
    document.getElementById('slip-total').textContent = d.amount > 0 ? won(d.amount) : '금액 입력 필요';

    var showDep = d.deposit > 0 && d.deposit < d.amount;
    document.getElementById('slip-dep-dt').hidden = !showDep;
    document.getElementById('slip-dep-dd').hidden = !showDep;
    document.getElementById('slip-bal-dt').hidden = !showDep;
    document.getElementById('slip-bal-dd').hidden = !showDep;
    if (showDep){
      document.getElementById('slip-dep-dd').textContent = won(d.deposit);
      document.getElementById('slip-bal-dd').textContent = won(d.balance);
    }
    var termsEl = document.getElementById('slip-terms');
    termsEl.hidden = !d.terms;
    termsEl.textContent = d.terms;

    document.getElementById('btn-copy-order').disabled = !d.valid;
    document.getElementById('btn-copy-link').disabled = !d.valid;
    document.getElementById('btn-open-preview').disabled = !d.valid;
  }

  function recordIssued(d, shownText){
    var merged = mergeOrderLists(loadOrders(), state.orders);
    var exists = false;
    for (var i = 0; i < merged.length; i++){
      if (merged[i].id === d.id){ exists = true; break; }
    }
    if (!exists){
      var safeRawItem = sanitizeWalletDraftText(d.item, d.item);
      var safeDisplayItem = sanitizeWalletDraftText(d.item + (d.count > 1 ? ' ' + d.count + '개' : ''), d.item);
      var safeDraft = sanitizeWalletDraftText(String(shownText || d.message), d.item);
      merged.unshift({
        id: d.id, item: safeDisplayItem, rawItem: safeRawItem, count: d.count, unitPrice: d.unitPrice,
        date: d.date + ' ' + d.time, amount: d.amount, deposit: d.deposit,
        shownDraft: safeDraft, sentReply: '', issuedAt: new Date().toISOString(), confirmed: false, rev: 0
      });
    }
    state.orders = merged;
    var savedOk = saveOrders();
    renderLedger();
    return savedOk;
  }

  function renderLedger(){
    var issued = state.orders.length, confirmed = 0, gmv = 0;
    for (var i = 0; i < state.orders.length; i++){
      if (state.orders[i].confirmed){
        confirmed++;
        gmv += Number(state.orders[i].amount || 0);
      }
    }
    document.getElementById('m-issued').textContent = issued + '건';
    document.getElementById('m-confirmed').textContent = confirmed + '건';
    document.getElementById('m-gmv').textContent = won(gmv);

    var box = document.getElementById('recent-list');
    box.innerHTML = '';
    var visible = [], hiddenOrders = 0;
    for (var k = 0; k < state.orders.length; k++){
      var cand = state.orders[k];
      if (state.showAllOrders || visible.length < 5) visible.push(cand);
      else hiddenOrders++;
    }
    for (var j = 0; j < visible.length; j++){
      (function(row){
        var div = document.createElement('div');
        div.className = 'recent-row';
        var meta = document.createElement('div');
        meta.className = 'recent-meta';
        var b = document.createElement('b');
        b.textContent = row.item + ' (' + won(row.amount) + ')';
        var sm = document.createElement('small');
        sm.textContent = row.date + (row.deposit > 0 ? ' / 예약금 ' + won(row.deposit) : '');
        meta.appendChild(b);
        meta.appendChild(sm);

        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'confirm-btn';
        btn.setAttribute('data-paid', row.confirmed ? 'true' : 'false');
        btn.textContent = row.confirmed ? '입금 확정됨' : '예약금 입금 확정';
        btn.addEventListener('click', function(){
          var desired = !Boolean(row.confirmed);
          var latest = mergeOrderLists(loadOrders(), state.orders);
          for (var m = 0; m < latest.length; m++){
            if (latest[m].id === row.id){
              if (Boolean(latest[m].confirmed) !== desired){
                latest[m].confirmed = desired;
                latest[m].rev = Number(latest[m].rev || 0) + 1;
              }
              break;
            }
          }
          state.orders = latest;
          saveOrders();
          renderLedger();
        });
        div.appendChild(meta);
        div.appendChild(btn);
        box.appendChild(div);
      })(visible[j]);
    }
    if (hiddenOrders > 0){
      var moreBtn = document.createElement('button');
      moreBtn.type = 'button';
      moreBtn.className = 'confirm-btn';
      moreBtn.textContent = '이전 주문 ' + hiddenOrders + '건 더 보기';
      moreBtn.addEventListener('click', function(){ state.showAllOrders = true; renderLedger(); });
      box.appendChild(moreBtn);
    }
    var expBtn = document.getElementById('btn-export-ledger');
    if (expBtn) expBtn.hidden = state.orders.length === 0;
  }

  var toastEl = document.getElementById('order-toast');
  function showToast(msg){ toastEl.textContent = msg; }

  document.getElementById('btn-copy-order').addEventListener('click', function(){
    if (orderCopyBusy) return;
    var d = currentDraft();
    if (!d.valid) return;
    orderCopyBusy = true;
    copyText(d.message, function(ok){
      orderCopyBusy = false;
      if (ok){
        var savedOk = recordIssued(d);
        state.draftId = randomHex16();
        updateSlip();
        showToast(savedOk
          ? '답장과 주문 확인 링크를 복사했습니다. 대화창에 바로 붙여 넣으세요.'
          : '답장은 복사했지만 기기 저장 공간이 부족해 창을 닫으면 기록이 사라집니다.');
      } else showToast('복사 권한을 확인해 주세요.');
    });
  });

  document.getElementById('btn-copy-link').addEventListener('click', function(){
    if (orderCopyBusy) return;
    var d = currentDraft();
    if (!d.valid) return;
    orderCopyBusy = true;
    copyText(d.confirmUrl, function(ok){
      orderCopyBusy = false;
      if (ok){
        var savedOk = recordIssued(d, d.confirmUrl);
        state.draftId = randomHex16();
        updateSlip();
        showToast(savedOk
          ? '주문 확인 링크만 복사했습니다.'
          : '링크는 복사했지만 기기 저장 공간이 부족해 창을 닫으면 기록이 사라집니다.');
      } else showToast('복사 권한을 확인해 주세요.');
    });
  });

  document.getElementById('btn-open-preview').addEventListener('click', function(){
    var d = currentDraft();
    if (!d.valid) return;
    window.open(d.confirmUrl, '_blank', 'noopener,noreferrer');
  });

  function buildLedgerExport(){
    var latest = mergeOrderLists(loadOrders(), state.orders);
    return {
      schema: 'synk.solio-wallet-export.v1',
      shopName: DATA.shopName,
      exportedAt: new Date().toISOString(),
      orders: latest
    };
  }
  window.__solioBuildLedgerExport = buildLedgerExport;
  document.getElementById('btn-export-ledger').addEventListener('click', function(){
    var payload = buildLedgerExport();
    window.__solioLastExport = payload;
    var json = JSON.stringify(payload, null, 2) + '\\n';
    try {
      var blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '솔리오원장기록.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
      showToast('원장 기록 파일을 저장했습니다.');
    } catch (_e) {
      copyText(json, function(ok){
        showToast(ok ? '원장 기록 JSON을 복사했습니다.' : '파일 저장 권한을 확인해 주세요.');
      });
    }
  });

  var faqBox = document.getElementById('faq-list');
  for (var fi = 0; fi < DATA.quickReplies.length; fi++){
    (function(card){
      var item = document.createElement('article');
      item.className = 'faq-item';
      var top = document.createElement('div');
      top.className = 'faq-top';
      var tag = document.createElement('span');
      tag.className = 'faq-tag';
      tag.textContent = card.tag || '자주 묻는 말';
      top.appendChild(tag);
      var ask = document.createElement('h3');
      ask.className = 'faq-ask';
      ask.textContent = card.ask;
      var ans = document.createElement('p');
      ans.className = 'faq-ans';
      ans.textContent = card.answer;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'faq-copy';
      btn.textContent = '이 답장 복사';
      btn.addEventListener('click', function(){
        copyText(card.answer, function(ok){
          btn.textContent = ok ? '복사했습니다' : '복사 실패';
          setTimeout(function(){ btn.textContent = '이 답장 복사'; }, 1800);
        });
      });
      item.appendChild(top);
      item.appendChild(ask);
      item.appendChild(ans);
      item.appendChild(btn);
      faqBox.appendChild(item);
    })(DATA.quickReplies[fi]);
  }

  var webLink = document.getElementById('link-web-sheet');
  webLink.href = DATA.webSheetUrl;
  var appLink = document.getElementById('link-solio-app');
  if (DATA.solioAppUrl && !DATA.pasteFallbackRequired){
    appLink.href = DATA.solioAppUrl;
    appLink.hidden = false;
  }
  document.getElementById('sheet-preview').textContent = DATA.sheetText || '아직 채워진 줄이 없습니다.';
  document.getElementById('btn-copy-paste').addEventListener('click', function(){
    var st = document.getElementById('paste-status');
    copyText(DATA.pasteText || DATA.sheetText, function(ok){
      st.textContent = ok ? '복사됨' : '실패';
      setTimeout(function(){ st.textContent = '복사'; }, 1800);
    });
  });
  document.getElementById('btn-copy-sheet').addEventListener('click', function(){
    var st = document.getElementById('sheet-status');
    copyText(DATA.sheetText, function(ok){
      st.textContent = ok ? '복사됨' : '실패';
      setTimeout(function(){ st.textContent = '복사'; }, 1800);
    });
  });

  document.getElementById('status-left').textContent =
    '채워진 가게 정보 ' + DATA.stats.sureLines + '줄, 품목 ' + DATA.stats.itemCount + '개, 바로 답장 ' + DATA.quickReplies.length + '개';

  syncDepStrip();
  renderCatalog();
  renderLedger();
  updateSlip();
})();
</script>
</body>
</html>
`;
}

export function walletFilename(shopName) {
  const safe = String(shopName || '')
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32)
    .trim();
  return safe ? `${safe}_솔리오답장방.html` : '솔리오답장방.html';
}

export async function downloadReplyWallet(sheet, { date = '', from = '', doc = globalThis.document, urlApi = globalThis.URL } = {}) {
  const opening = await buildWalletOpening(sheet, { date, from });
  const html = renderWalletHtml(opening);
  const filename = walletFilename(opening.shopName);
  try {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const href = urlApi.createObjectURL(blob);
    const link = doc.createElement('a');
    link.href = href;
    link.download = filename;
    link.hidden = true;
    doc.body.append(link);
    try {
      link.click();
    } finally {
      link.remove();
      setTimeout(() => {
        try { urlApi.revokeObjectURL(href); } catch {}
      }, 1500);
    }
    return { ok: true, filename, html, opening };
  } catch {
    return { ok: false, filename, html, opening };
  }
}
