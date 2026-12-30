/* 우리 가게 한 장에서 바로 여는 무설치 휴대폰 주문 답장 지갑 생성기 (2026-12-29)
 * - 서버로 아무것도 보내지 않고 이 브라우저 안에서만 계산해 단일 HTML 지갑 파일을 내려준다.
 * - 구형 아이폰(iOS 15.0 이상 사파리) 호환을 위해 뒤보기 정규식과 새 전용 함수를 쓰지 않는다.
 * - 확인이 끝난 사실(sureSheet)만 품목, 가격, 운영 조건, 바로 답장에 싣고 개인 연락처와 신원번호는 걷어 낸다. */

import { branchMarks, cleanSheet, countLines, dateScope, datedSheet, packSheet, sheetText, sureSheet } from './shop-sheet.mjs?v=3575d90a8';

export const WEB_SHEET_ORIGIN = 'https://synk.im/ai/owners/sheet/';
export const SOLIO_APP_BASE = 'synk-solio:sheet?s=';
export const SOLIO_URL_MAX = 2048;
export const UNKNOWN_REPLY_KO = '확인하고 바로 알려 드릴게요';

const FROM_KEY_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const MIDDOT_RE = /\s*[\u00b7\u2027\u2022\u30fb\u318d]\s*/g;
const DASH_RE = /\s*[\u2014\u2013]\s*/g;
const REMOVED_MARK = '\uE001';

export const PURE_FEE_ITEM_RE =
  /^(?:(?:기본|추가|별도|왕복|편도)\s*)?(?:배송비|배달비|택배비|퀵비|출장비|주차\s*요금|주차비|포장비|예약금|보증금|선입금|계약금|선금|위약금|부가세|환불|취소|수수료|할인|잔금|잔액)(?:은|는|이|가|도)?(?:\s*(?:별도|포함|무료|추가))?$/u;
export const NON_PRODUCT_RULE_ITEM_RE =
  /(?:^(?:최소\s*(?:주문|금액|결제|수량)|주문\s*최소)(?:\s*(?:금액|수량|기준))?$|(?:배송비|배달비|택배비|퀵비|출장비|주차\s*요금|주차비|포장비|할인|수수료|잔금|잔액|위약금|보증금|예약금|선입금|계약금)(?:액|비|율|금)?$)/u;
export const PRODUCT_INCLUDE_HINT_RE =
  /(?:포함|무료\s*배송|할인\s*(?:세트|패키지|구성|특선|메뉴|상품|코스))/u;
export const FEE_OR_RULE_LINE =
  /(?:배송비|배달비|택배비|퀵비|출장비|주차\s*요금|추가\s*요금|이상\s*무료|무료\s*배송|예약금|보증금|선입금|계약금|위약금|환불|취소|할인|수수료|잔금|잔액|부가세|최소\s*(?:주문|금액|결제|수량)|주문\s*최소)/u;
export const UNSURE_LINE = /(?:추가\s*)?확인이?\s*필요|모르겠|모름|미정|미확정|상의\s*후|협의|(?:시세|길이|크기|인원|일정|상태|모발)[^\n,/;]*변동|별도\s*협의|가격\s*변동(?!\s*없는)|변동\s*가능|알아보|\?\s*$/u;
export const UNSURE_CLAUSE_RE = /(?:추가\s*)?확인이?\s*필요|모르겠|모름|미정|미확정|상의\s*후|협의|변동(?!\s*없는)|상이|알아보|\?\s*$/u;
export const HOURS_HINT = /(?:영업|운영)\s*시간|(?:월|화|수|목|금|토|일|평일|주말|매일|연중)\S*\s*\d{1,2}\s*(?:시|:)|휴무|무휴|\d{1,2}:\d{2}\s*[~-]\s*\d{1,2}:\d{2}/u;
export const CUTOFF_HINT = /(?:전날|당일|하루\s*전|이틀\s*전|사흘\s*전|\d+\s*일\s*전|마감|예약\s*필수|하루\s*전까지\s*예약|전까지\s*예약|주문\s*기한)/u;
export const REFUND_HINT = /(?:환불|취소|변경|위약금|반환|돌려드|돌려받|노쇼)/u;
export const PICKUP_HINT = /(?:매장\s*수령|방문\s*수령|직접\s*수령|픽업|택배|배송|배달)/u;
export const DEPOSIT_WORD = /(?:예약금|보증금|선입금|계약금|선금)/u;
export const CONTACT_ONLY = /^(?:(?:카톡|카카오톡|인스타|인스타그램)(?:[\s:：]|$)|(?:전화(?:번호)?|연락처|휴대폰|핸드폰|문의|상담|담당자?명?|예약자명|입금자명|예금주명?|수령인명|주문자명|메일|이메일|계좌\s*번호|입금\s*계좌|정산\s*계좌|카드\s*번호|주민(?:등록)?번호|외국인(?:등록)?번호|사업자(?:등록)?번호|주소|소재지)\s*[:：])/u;
export const SHOP_LABEL_PREFIX = /^(?:상호명?|가게명|매장명|브랜드명?)\s*[:：]\s*/u;

export const PRICE_TOKEN_SRC =
  '(?:₩\\s*\\d[\\d,]{1,10}|(?:\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)\\s*만(?:\\s*\\d+\\s*천)?(?:\\s*\\d+\\s*백)?(?:\\s*(?:\\d{1,3}(?:,\\d{3})|\\d{2,4}))?\\s*원|\\d+(?:\\.\\d+)?\\s*천(?:\\s*\\d+\\s*백|\\s*\\d{2,3})?\\s*원|\\d+\\s*백\\s*원|(?:\\d{1,3}(?:,\\d{3})+|\\d{3,9})\\s*원)';
const PRICE_LEFT_BOUND_SRC = `(?:${PRICE_TOKEN_SRC}|(?:\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)\\s*만(?:\\s*\\d+\\s*천)?(?:\\s*\\d+\\s*백)?(?:\\s*(?:\\d{1,3}(?:,\\d{3})|\\d{2,4}))?|\\d+(?:\\.\\d+)?(?:,\\d{3})*(?:\\s*(?:천|백))?)`;
export const PRICE_RANGE_SRC = `${PRICE_LEFT_BOUND_SRC}\\s*(?:[~∼～]|-|에서|부터)\\s*${PRICE_TOKEN_SRC}(?:\\s*(?:사이|까지))?`;
export const PRICE_RANGE_TEST_RE = new RegExp(PRICE_RANGE_SRC, 'u');
const START_SUFFIX_SRC = '(?:\\s*(?:부터|이상)|\\s*[~∼～](?!\\s*\\d))';

const DEPOSIT_BASIS_SRC = '(?:(?:총\\s*금액|총액|주문\\s*금액|결제\\s*금액|전체\\s*금액|상품\\s*금액)의?\\s*)?';
const DEPOSIT_VAL_SRC = `(?:(\\d{1,2}|100)\\s*(?:%|퍼센트)|(${PRICE_TOKEN_SRC})|(절반|반액))`;
const COND_NEG_END_SRC =
  '(?:(?:[어아]?\\s*주)?(?:시|으시|셨|으셨)?(?:으?면|(?:으?실|으?신|으?시는|을|은|는)\\s*(?:경우|시|때|분|예약|주문)))';
const PAY_NEED_NO_SRC =
  '(?:(?:(?:입금|송금|이체|납부|결제)(?:하|해)?\\s*(?:실|주실|하실|할)?|(?:내|보내|받|넣|주)(?:실|으실)?|낼|보낼|받을|넣을|줄|할)\\s*)?필요(?:\\s*없|가?\\s*없|하지\\s*않)';
const DEPOSIT_EXEMPT_CORE_SRC = `(?:(?:입금|송금|이체|납부|결제)\\s*)?(?:없[음어요습니시]|없이(?!는)|(?!안내(?![셔시실도]))안\\s*(?:(?:(?:받(?:아)?|내(?:어)?|보내|넣(?:어)?|주|줘|(?:입금|송금|이체|납부|결제)?\\s*(?:하|해))(?:\\s*주)?)(?!${COND_NEG_END_SRC})|(?:받을|낼|보낼|넣을|줄|할)(?!\\s*(?:경우|시|때|분|예약|주문)))|(?:받(?:아)?|내(?:어)?|보내|넣(?:어)?|주|하|(?:입금|송금|이체|납부|결제)하)(?:\\s*주)?지\\s*(?:않(?!${COND_NEG_END_SRC})|마)|${PAY_NEED_NO_SRC}|면제|불필요|제외)`;
const DEPOSIT_NEG_BEFORE_RE = new RegExp(
  `(?:예약금|보증금|선입금|계약금|선금)(?:은|는|이|을|도)?\\s*(?:${DEPOSIT_EXEMPT_CORE_SRC}|(?:^|\\s)0\\s*원)`,
  'u'
);
const DEPOSIT_NEG_TAIL_RE = new RegExp(
  `^\\s*(?:은|는|이|을|를|도|만|까지)?\\s*(?:${DEPOSIT_EXEMPT_CORE_SRC}|환불|반환|돌려|공제|차감|소멸|몰수|위약금|이상|미만|초과|이하)`,
  'u'
);
const DEPOSIT_RANGE_BEFORE_RE =
  /(?:\d[\d,\s.]*(?:%|퍼센트|만\s*원?|천\s*원?|백\s*원?|원)?)\s*(?:[~∼～]|-|에서|부터)\s*$/u;
const DEPOSIT_REFUND_BEFORE_RE =
  /(?:취소|환불|변경|노쇼|미방문)(?:\s*시|\s*할\s*때|\s*경우)?\s*$/u;
const DEPOSIT_RANGE_TAIL_RE = /^\s*(?:[~∼～]|-|에서|부터)\s*(?:₩\s*)?\d/u;
const PURE_BALANCE_CLAUSE_RE =
  /^(?:잔금|잔액|나머지)(?:은|는|이)?\s*(?:\d{1,2}|100)\s*(?:%|퍼센트)(?:\s*(?:현장\s*결제|수령\s*시\s*결제|방문\s*결제|결제|납부|입금))?$/u;

const EMBEDDED_PAYLOAD_LINK_RE =
  /(?:https?:\/\/[^\s"'<>]*\/confirm\/?#[A-Za-z0-9_-]+|\/confirm\/?#[A-Za-z0-9_-]+|https?:\/\/[^\s"'<>]*#sheet=[A-Za-z0-9_-]+|#sheet=[A-Za-z0-9_-]+|synk-solio:sheet\?s=[A-Za-z0-9_-]+)/gu;
const RRN_SCAN_RE =
  /(?:^|[^\d])((?:\d{6}-|\d{2}(?:(?:0[13578]|1[02])(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)(?:0[1-9]|[12]\d|30)|02(?:0[1-9]|1\d|2\d))(?:[ \t]*[-./_][ \t]*|[ \t]*))[1-8]\d{6})(?!\d)/g;
const RRN_LABEL_SCAN_RE =
  /((?:주민|외국인)[ \t]*(?:등록)?[ \t]*번호\s*[:：]?\s*)(\d{6}(?:[ \t]*[-./_][ \t]*|[ \t]*)[1-8]\d{6})(?!\d)/g;
const EMAIL_RE =
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9가-힣-]+(?:\.[A-Za-z0-9가-힣-]+)*(?:\.[A-Za-z]{2,}|\.[Xx][Nn]--[A-Za-z0-9-]{2,}|\.(?:한국|닷컴|닷넷))/g;
const BIZNO_DELIM_RE =
  /(^|[^0-9.-]|[^0-9][.-])(\d{3}[ \t]*-[ \t]*\d{2}[ \t]*-[ \t]*\d{5}|\d{3}\.\d{2}\.\d{5}|\d{3}[ \t]+\d{2}[ \t]+\d{5})(?!\d|[.-]\d)/g;
const BIZNO_LABELED_RE =
  /((?:사업자[ \t]*(?:등록)?[ \t]*번호)[ \t]*[:：]?[ \t]*)(\d{3}[ \t.-]*\d{2}[ \t.-]*\d{5})(?!\d)/g;

const BANK_CORE_SRC =
  '(?:국민|신한|우리|하나|농협|기업|산업|수협|카카오뱅크|카뱅|카카오|토스뱅크|토뱅|토스|케이뱅크|케뱅|축협|SC제일|제일|씨티|대구|부산|경남|광주|전북|제주|새마을금고|새마을|신협|우체국(?![ \\t]*(?:택배|등기|소포|우편|송장|운송장|EMS))|IBK|KB|NH)';
const ACC_SEG_UNIT_GUARD_SRC =
  '(?!\\d|,\\d{3}(?!\\d)|(?:개|명|건|원|만원|천원|만|천|백|회|차|일|월|년|시|분|초|박|층|호|동|박스|상자|봉지|병|팩|인분|%))';
const ACC_UNIT_GUARD_SRC =
  '(?!\\d|[.-]\\d|,\\d{3}(?!\\d)|(?:개|명|건|원|만원|천원|만|천|백|회|차|일|월|년|시|분|초|박|층|호|동|박스|상자|봉지|병|팩|인분|%))';
const ACC_HOLDER_STOP_SRC =
  '[가-힣]{0,2}(?:하는|되는|있는|없는|같은|좋은)|[가-힣]{1,3}(?:결제|취소|예약|배송|배달|픽업|수령|발송|입금|송금|이체|환불|변경|확인|안내|문의|불가|가능|필수)|택배|등기|소포|우편|송장|운송장|도착|발송|조회|쿠키|케이크|마카롱|타르트|베이글|커피|라떼|초코|디저트|세트|메뉴|하루|이틀|사흘|나흘|닷새|반드시|노쇼|성함|이름|실명|본인|타인|주말만|평일만|매주|금주|차주|마감|계좌(?:번호)?|은행|입금|송금|이체|결제|선입금|선결제|선불|후불|착불|전액|전날(?:까지)?|전일|당일|익일|평일|주말|이번(?:주|달)?|다음(?:주|달)?|오늘|내일|모레|어제|오전|오후|현장|현금|무통장|예약금|보증금|계약금|위약금|잔금|수수료|부가세|별도|포함|제외|무료|유료|할인|취소|환불|변경|수령|픽업|배송|발송|방문|매장|출장|회사|행사|지점|본점|지사|본사|공장|창고|사무실|센터|문의|전화|연락처|휴대폰|핸드폰|담당자?|대표(?:자|이사)?|매니저|사업자|주문|예약|카드|확인|안내|완료|확정|필수|가능|불가|즉시|사전|사후|직접|자동|정상|분할|일괄|입니다|이에요|예요|으로|부터|까지|만원|천원';
const ACC_HOLDER_BEFORE_SRC =
  `(?:[ \\t]+(?:\\((?:예금주[ \\t]*[:：]?[ \\t]*)?[가-힣]{2,4}\\)|예금주[ \\t]*[:：]?[ \\t]*[가-힣]{2,4}|(?!(?:${ACC_HOLDER_STOP_SRC})(?![가-힣]))[가-힣]{2,4}))?`;
const ACC_HOLDER_AFTER_SRC =
  `(?:[ \\t]*\\([ \\t]*(?:예금주[ \\t]*[:：]?[ \\t]*[가-힣]{2,4}|(?!(?:${ACC_HOLDER_STOP_SRC})(?![가-힣]))[가-힣]{2,4})[ \\t]*\\)|[ \\t]+(?:예금주[ \\t]*[:：]?[ \\t]*[가-힣]{2,4}|(?!(?:${ACC_HOLDER_STOP_SRC})(?![가-힣]))(?![가-힣]{1,3}(?:까지|부터|에서|으로|에게|한테|처럼|보다|마다|밖에)(?![가-힣]))[김이박최정강조윤장임한오서신권황안송류유홍전고문양손배백허남심노하곽성차주우구라민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예봉경사부][가-힣]{1,3}(?![ \\t]+(?:안에|이내|전(?![가-힣])))(?=$|[^가-힣A-Za-z0-9])))?`;
const ACC_NUM_BODY_SRC =
  `(\\d{2,6}${ACC_SEG_UNIT_GUARD_SRC}(?:(?:[ \\t]*-[ \\t]*|[ \\t]+)\\d{1,12}${ACC_SEG_UNIT_GUARD_SRC}){1,3}|\\d[\\d-]{7,15}\\d${ACC_SEG_UNIT_GUARD_SRC})(?:번(?!길|지|[가-힣]))?`;

const BANK_ACC_FOLD_RE = new RegExp(
  `(${BANK_CORE_SRC}(?:은행|뱅크)?(?:[ \\t]+계좌(?:번호)?)?)${ACC_HOLDER_BEFORE_SRC}[ \\t]*[:：.-]?[ \\t]*(?:\\r?\\n[ \\t]*)?${ACC_NUM_BODY_SRC}${ACC_HOLDER_AFTER_SRC}${ACC_UNIT_GUARD_SRC}`,
  'g'
);
const LABELED_ACC_FOLD_RE = new RegExp(
  `((?:(?:입금\\s*계좌|정산\\s*계좌|계좌)(?:\\s*(?:번호|No\\.?|NO\\.?))?|A\\/C(?:\\s*(?:No\\.?|NO\\.?))?))(?:[ \\t]*[:：.-]?[ \\t]*${BANK_CORE_SRC}(?:은행|뱅크)?)?[ \\t]*[:：.-]?${ACC_HOLDER_BEFORE_SRC}[ \\t]*[:：.-]?[ \\t]*(?:\\r?\\n[ \\t]*)?${ACC_NUM_BODY_SRC}${ACC_HOLDER_AFTER_SRC}${ACC_UNIT_GUARD_SRC}`,
  'g'
);
const PHONE_SEP_SRC = '(?:[ \\t]*[-.)][ \\t]*(?:\\r?\\n[ \\t]*)?|[ \\t]*\\r?\\n[ \\t]*|[ \\t]+)';
const PHONE_MID_SRC =
  `(?:[ \\t.-]*(?:\\r?\\n[ \\t]*)?\\(\\s*\\d{3,4}\\s*\\)[ \\t.-]*(?:\\r?\\n[ \\t]*)?|${PHONE_SEP_SRC}?\\d{3,4}${PHONE_SEP_SRC}?)`;
const PHONE_FOLD_RE = new RegExp(
  `(^|[^0-9+-])((?:\\+82|00[1-9]?82)${PHONE_SEP_SRC}?(?:\\(0\\)|0)?(?:1[016789]|2|[3-6]\\d|70|80|50\\d?)${PHONE_MID_SRC}\\d{4}|82(?:${PHONE_SEP_SRC}(?:\\(0\\)|0)?(?:1[016789]|2|[3-6]\\d|70|80|50\\d?)${PHONE_MID_SRC}\\d{4}|1[016789]\\d{7,8})|\\(?0(?:1[016789]|2|[3-6]\\d|70|80|50\\d?)\\)?${PHONE_MID_SRC}\\d{4}|1(?:5(?:22|33|44|66|77|88|99)|6(?:00|44|60|61|66|68|70|88)|8(?:00|11|33|55|66|77|99))${PHONE_SEP_SRC}?\\d{4}(?![ \\t]*(?:원|만원|천원|만|천|백|개|매|장|부|권|명|인분|인|건|세트|박스|상자|봉지|봉|병|팩|캔|컵|포|통|줄|묶음|송이|다발|바구니|조각|접시|그릇|마리|채|대|회|차|종|가지|벌|켤레|포인트|박|일|월|년|시(?:간)?|분|초|층|호|번|평|세|살|%|(?:cm|mm|km|m|kg|g|ml|l)(?![A-Za-z]))|[ \\t]+(?:사이|까지|정도|가량|이상|이하|미만|전후|내외)))(?!\\d|-\\d)`,
  'g'
);
const GENERIC_ACC_FOLD_RE =
  /(^|[^A-Za-z0-9.-]|[^A-Za-z0-9][.-])(\d{3,6}[ \t]*-[ \t]*\d{2,6}[ \t]*-[ \t]*\d{4,8}|\d{2,6}[ \t]*-[ \t]*\d{2,6}[ \t]*-[ \t]*\d{2,6}[ \t]*-[ \t]*\d{1,6})(?![A-Za-z0-9]|[.-][A-Za-z0-9])/g;

const ADDR_UNITS =
  '분|초|시(?:간)?|일|개월|번(?!길|지)|개|건|원|만원|천원|만|천|백|명|인|인분|등|위|년|월|주|잔|판|배|%|퍼|도|가지|장|곳|세트|종|대|회|차|단계|살|세|탄|편|컷|벌|켤레|포인트|박스|상자|봉지|봉|병|팩|캔|컵|포|통|줄|묶음|송이|다발|바구니|조각|접시|그릇|마리|채|권|매|씩|kg|g|L|ml|cm|mm|km|m';
const KR_SIGUNGU_ALT =
  '강남구|강동구|강북구|강서구|관악구|광진구|구로구|금천구|노원구|도봉구|동대문구|동작구|마포구|서대문구|서초구|성동구|성북구|송파구|양천구|영등포구|용산구|은평구|종로구|중구|중랑구|금정구|남구|동구|동래구|부산진구|북구|사상구|사하구|서구|수영구|연제구|영도구|해운대구|달서구|수성구|계양구|남동구|미추홀구|부평구|연수구|광산구|대덕구|유성구|권선구|기흥구|단원구|덕양구|동남구|동안구|마산합포구|마산회원구|만안구|분당구|상당구|상록구|서북구|서원구|성산구|소사구|수정구|수지구|영통구|오정구|완산구|원미구|의창구|일산동구|일산서구|장안구|중원구|진해구|처인구|청원구|팔달구|흥덕구|덕진구|서울시|부산시|대구시|인천시|대전시|울산시|세종시|세종특별자치시|제주시|서귀포시|여주시|강릉시|거제시|경산시|경주시|계룡시|고양시|공주시|과천시|광명시|광양시|광주시|구리시|구미시|군산시|군포시|김제시|김천시|김포시|김해시|나주시|남양주시|남원시|논산시|당진시|동두천시|동해시|목포시|문경시|밀양시|보령시|부천시|사천시|삼척시|상주시|서산시|성남시|속초시|수원시|순천시|시흥시|아산시|안동시|안산시|안성시|안양시|양산시|양주시|여수시|영주시|영천시|오산시|용인시|원주시|의왕시|의정부시|이천시|익산시|전주시|정읍시|제천시|진주시|창원시|천안시|청주시|춘천시|충주시|태백시|통영시|파주시|평택시|포천시|포항시|하남시|화성시|가평군|강진군|강화군|거창군|고령군|고성군|고창군|고흥군|곡성군|괴산군|구례군|군위군|금산군|기장군|남해군|단양군|달성군|담양군|무안군|무주군|보성군|보은군|봉화군|부안군|부여군|산청군|서천군|성주군|순창군|신안군|양구군|양양군|양평군|여주군|연천군|영광군|영덕군|영동군|영암군|영양군|영월군|예산군|예천군|옹진군|완도군|완주군|울릉군|울주군|울진군|음성군|의령군|의성군|인제군|임실군|장성군|장수군|장흥군|정선군|증평군|진도군|진안군|진천군|창녕군|청도군|청송군|청양군|칠곡군|태안군|평창군|함안군|함양군|함평군|합천군|해남군|홍성군|홍천군|화순군|화천군|횡성군';
const SIDO_SRC =
  '(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|제주|충청?[남북]|전라?[남북]|경상?[남북]|충청?[남북]도|전라?[남북]도|경상?[남북]도)(?:특별자치시|특별자치도|특별시|광역시|시|도)?';
const NON_ROAD_WORD_SRC =
  '(?:추가로|따로|새로|별도로|이후로|앞으로|뒤로|바로|서로|스스로|무료로|유료로|택배로|배달로|전화로|문자로|카톡으로|메일로|카드로|현금으로|계좌로|선물로|기본으로|최소로|최대로|그대로|반대로|제대로|실제로|임시로|수시로|참고로)';
const STREET_PAREN_NON_DONG =
  '(?:[가-힣]{0,6}(?:냉동|해동|변동|작동|진동|분리|정리|처리|수리|관리|조리|격리)|[가-힣0-9]{0,6}(?:불가|추가|가능|특가|단가|원가|정가)|유동|이동|공동|자동|수동|가동|연동|합동|행동|대리|유리|고리|자리|거리|소리|머리|허리|필수|금지|요망|주의|확인|문의|연락|배달|배송|택배|방문|수령|포장|보관|제외|별도|무료|유료)';
const STREET_PAREN_ITEM =
  `(?:(?!${STREET_PAREN_NON_DONG}(?:[,)\\s]|$))(?:(?:제?[ \\t]*)?(?:\\d{1,4}|[A-Za-z]{1,2}|[가나다라마바사아자차카타파하])동|(?:지하[ \\t]*|B)?\\d{1,3}층|(?:[A-Za-z]?-?)?\\d{1,5}호|[가-힣]{1,8}\\d{1,2}가|[가-힣]{1,6}\\d{0,2}(?:동|리)(?:[ \\t]+\\d+(?:-\\d+)?(?:번지)?)?|[가-힣A-Za-z0-9]{1,20}(?:아파트|빌라|오피스텔|타워|빌딩|맨션|연립|주택|하우스|상가|센터|플라자|스퀘어|파크|캐슬|자이|푸르지오|래미안|힐스테이트|아이파크|더샵|롯데캐슬)))`;
const STREET_PAREN_GROUP = `(?:,?(?:[ \\t]*\\r?\\n[ \\t]*|[ \\t]*)\\(\\s*${STREET_PAREN_ITEM}(?:(?:,[ \\t]*|[ \\t]*)${STREET_PAREN_ITEM})*\\s*\\))?`;
const ADDR_NL_SEP = '(?:,?[ \\t]*\\r?\\n[ \\t]*|,?[ \\t]+)';
const ADDR_OPT_SEP = '(?:,?[ \\t]*\\r?\\n[ \\t]*|,?[ \\t]*)';
const STREET_BUILDING_DONG =
  `(?!${STREET_PAREN_NON_DONG}(?:[,)\\s]|$))(?:제?[ \\t]*)?(?:\\d{1,4}|[A-Za-z]{1,2}|[가나다라마바사아자차카타파하])동(?![가-힣A-Za-z])`;
const STREET_ADDR_TAIL =
  `${STREET_PAREN_GROUP}(?:${ADDR_NL_SEP}(?:[가-힣A-Za-z0-9]{1,20}(?:아파트|빌라|오피스텔|타워|빌딩|맨션|연립|주택|하우스|상가|센터|플라자|스퀘어|파크|캐슬|자이|푸르지오|래미안|힐스테이트|아이파크|더샵|롯데캐슬)|[가-힣A-Za-z0-9]{1,16}(?=[ \\t]+${STREET_BUILDING_DONG}|,?[ \\t]+(?:\\d{1,3}층[ \\t]*)?\\d{1,5}호)))?${STREET_PAREN_GROUP}(?:${ADDR_NL_SEP}${STREET_BUILDING_DONG})?(?:${ADDR_OPT_SEP}(?:지하[ \\t]*|B)?\\d{1,3}층)?(?:${ADDR_OPT_SEP}(?:[A-Za-z]?-?)?\\d{1,5}호)?${STREET_PAREN_GROUP}`;
const ADMIN_ROAD_ADDR_RE = new RegExp(
  `(?:${SIDO_SRC}\\s+(?:[가-힣]{1,5}(?:시|군|구)\\s+){0,2}|(?:${KR_SIGUNGU_ALT})\\s+(?:[가-힣0-9]{1,6}(?:구|읍|면|동)\\s+)?)(?!${NON_ROAD_WORD_SRC}\\s)[가-힣0-9.]{1,12}(?:로|길)(?:\\s*\\d+\\s*(?:번길|번안길|안길|길)\\s*\\d+|\\s*\\d+(?:\\s*(?:번길|번안길|안길|길)\\s*\\d+)?)(?:-\\d+)?(?![\\d-]|,\\d|(?:${ADDR_UNITS})(?![가-힣A-Za-z]))${STREET_ADDR_TAIL}`,
  'gu'
);
const BARE_ROAD_ADDR_RE = new RegExp(
  `(?!${NON_ROAD_WORD_SRC}\\s)[가-힣0-9]{2,12}(?:로|길)(?:\\s*\\d+\\s*(?:번길|번안길|안길|길)\\s*\\d+|\\s+\\d+)(?:-\\d+)?(?![\\d-]|,\\d|(?:[ \\t]*(?:${ADDR_UNITS})(?![가-힣A-Za-z])))${STREET_ADDR_TAIL}`,
  'gu'
);
const JIBUN_ADDR_RE = new RegExp(
  `(?:${SIDO_SRC}\\s+(?:[가-힣]{1,5}(?:시|군|구)\\s+)+|(?:${KR_SIGUNGU_ALT})\\s+)(?:[가-힣0-9]{1,8}(?:동|읍|면|리)|[가-힣]{1,6}\\d+가)\\s+\\d+(?:-\\d+)?(?:번지)?(?![\\d-]|,\\d|(?:${ADDR_UNITS})(?![가-힣A-Za-z]))${STREET_ADDR_TAIL}`,
  'gu'
);
const LABELED_JIBUN_ADDR_RE = new RegExp(
  `((?:픽업\\s*주소|배송지|수령지|받는\\s*곳|보낼\\s*곳|소재지|사업장|주소)[ \\t]*[:：][ \\t]*)(?:[가-힣0-9]{1,8}(?:동|읍|면|리)|[가-힣]{1,6}\\d+가)\\s+\\d+(?:-\\d+)?(?:번지)?(?![\\d-]|,\\d|(?:${ADDR_UNITS})(?![가-힣A-Za-z]))${STREET_ADDR_TAIL}`,
  'gu'
);

const PERSON_STOP =
  /^(?:키워드|특징|가격|금액|품목|매장|가게|공방|식당|카페|고객층|기술|제품군|분야|연락처|성함|상품|상품권|메뉴|메뉴판|제품|서비스|이사|사례|기업|브랜드|고객|업종|사업|아이템|작품|모델|성과|지표|이미지|번호|전화|메일|주소|경력|약력|소개|인사|역할|직함|한명|한분|본인|자신|혼자|이력|포함|변경|확인|부재|불일치|일치|서명|사정|이름|요청|직접|대리|동반|방문|입장|수령|픽업|배송|재배송|발송|입금|송금|결제|취소|환불|교환|반품|예약|주문|접수|신청|등록|지정|선택|동의|필수|불가|가능|금지|제한|원칙|기준|전용|우선|한정|제외|명의|정보|내역|문의|상담|안내|연락|전원|일동|미만|이상|이하|초과|이내|외|외에|외에는|없음|미정|별도|동일|누락|오류|착오|지연|변심|과실|귀책|부담|책임|신분증|신분|실명|한글|영문|현장|사전|사후|당일|전일|전날|익일|평일|주말|연중|오전|오후|야간|새벽|미입금|미결제|미수령|미방문|미확인|선입금|선결제|선불|후불|착불|완납|전액|잔금|예약금|보증금|계약금|위약금|수수료|배송비|배달비|택배비|출장비|추가금|현금|카드|무통장|영수증|세금계산서|현금영수증|지참|제시|작성|기재|입력|표기|자동|즉시|추가|기본|일반|개인|법인|단체|학생|성인|보호자|동반자|대리인|원장|원장님|사장|사장님|선생님|실장님|디자이너|직강|추천|특선|선물|답례품|문자|사유|방식|경로|스티커|볼펜|수건|족발|돈까스|순대국|떡케이크|수제청|필라테스|커트|컷|염색|펌|레슨|케이크|원두|김밥|김치|도시락|꽃다발|꽃바구니|음식|디저트|쿠키|마카롱|타르트|베이글|샌드위치|샐러드|파스타|국밥|냉면|밀면|치킨|피자|떡볶이|반찬|한우|한과|한식|백반|전골|강정|송편|홍차|세트|코스|수업|클래스|패키지|촬영|시술)$/;
const MENU_ONLY_STOP_RE =
  /^(?:상품권|메뉴판|스티커|볼펜|수건|족발|보쌈|돈까스|돈가스|순대국|떡케이크|수제청|필라테스|커트|컷|염색|펌|볼륨펌|레슨|케이크|원두|커피|라떼|아메리카노|김밥|김치|도시락|꽃다발|꽃바구니|음식|디저트|쿠키|마카롱|타르트|베이글|샌드위치|샐러드|파스타|국밥|국수|갈비|삼겹살|비빔밥|짜장면|짬뽕|냉면|밀면|치킨|피자|떡볶이|반찬|한우|한과|한식|백반|전골|강정|송편|홍차|네일|젤네일|왁싱|속눈썹|마사지|캔들|도자기|세트|코스|수업|클래스|패키지|촬영|시술)$/;
const FIRM_STOP =
  /^(?:주민등록번호|주민번호|외국인등록번호|외국인번호|설립|전환|형태|법인|입니다|이며|이고|예정|등기|등록|사업계획서|계획서|제안서|보고서|소개서|문서|대표|대표이사|대표자|담당자|창업자|임원|직원|팀장|개요|소개|현황|전략|계획|내용|목차|요약|당사|본사|자사|귀사|우리|확보|발굴|관리|유치|만족|확대|목록|계약|정보|대상|명단|후보)$/;
const KR_SURNAME_HEAD_RE =
  /^[김이박최정강조윤장임한오서신권황안송류유홍전고문양손배백허남심노하곽성차주우구라민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예봉경사부]/u;
const PERSON_TOKEN_SRC =
  '(?:(?:[가-힣]{2,10}|[A-Z][A-Za-z]+(?:[ \\t]+[A-Z][A-Za-z]+){1,2})(?:\\([^()]{1,12}\\))?(?![ \\t]*[:：]))';
const PERSON_SEP_SRC = '(?:[ \\t]*(?:[,，\\/\\u00b7\\u30fb\\u318d\\u119e][ \\t]*|(?:및|와|과)[ \\t]+))';
const ROLE_CHAIN_PERSON_RE = new RegExp(
  `((?:대표원장님?|원장님?|사장님?|담당)[ \\t]*[:：][ \\t]*|(?:대표이사명?|대표자명?|공동대표명?|창업자명?|창업자|대표명|대표|성명|담당자명?|예약자명?|입금자명?|예금주명?|수령인명?|주문자명?|수취인)(?:[ \\t]*[:：][ \\t]*|[ \\t]+))(${PERSON_TOKEN_SRC}(?:${PERSON_SEP_SRC}${PERSON_TOKEN_SRC})*)(?=$|[\\s,/.)\\]])`,
  'gu'
);
const COLON_FIRM_RE =
  /((?:회사명|기업명|상호명|업체명|법인명|고객사|거래처|협력사|납품처|상호)[ \t]*[:：][ \t]*)((?:주식회사|유한회사|㈜|\(주\))?[ \t]*[가-힣A-Za-z0-9&]{2,24}(?:[ \t]+[A-Za-z&][A-Za-z0-9&]{0,15}){0,4})/gu;
const CORP_PREFIX_RE =
  /(^|[^가-힣A-Za-z0-9])((?:주식회사|유한회사|합자회사|사단법인|재단법인|㈜|\(주\)|\(유\))[ \t]*[가-힣A-Za-z0-9&]{2,20}(?:[ \t]+[A-Za-z&][A-Za-z0-9&]{0,15}){0,3})/gu;
const CORP_SUFFIX_RE =
  /(^|[^가-힣A-Za-z0-9])((?!(?:당일|익일|전일|평일|주말|무료|유료|별도|추가|기본|현장|방문|매장|택배|배송|배달|수령|픽업|예약|주문|결제|입금|송금|환불|취소|변경|가능|불가|안내|문의)\s)[가-힣A-Za-z0-9&]{2,20}[ \t]*(?:㈜|\(주\)|\(유\)|주식회사|유한회사))/gu;
const MARK_LABEL_CLEAN_RE = new RegExp(
  `(?:(?:택배비|배송비|예약금)\\s*입금|배송\\s*문의|픽업\\s*주소|신원\\s*메모|신원|아멕스|카드(?:번호)?|주민(?:등록)?번호|외국인(?:등록)?번호|전화(?:번호)?|연락처|휴대폰|핸드폰|팩스|이메일|메일|문의|상담|담당자명?|담당자?|성명|예약자명?|입금자명?|예금주명?|수령인명?|주문자명?|대표이사명?|대표자명?|공동대표명?|창업자명?|대표명|대표자?|대표원장님?|원장님?|사장님?|회사명|기업명|상호명|업체명|법인명|고객사|거래처|협력사|납품처|계좌(?:번호)?|입금\\s*계좌|정산\\s*계좌|입금은?|사업자(?:등록)?번호|배송지|수령지|받는\\s*곳|보낼\\s*곳|소재지|주소|위치)?[ \\t]*[:：-]?[ \\t]*${REMOVED_MARK}+(?:[ \\t]*(?:[,，\\/]|및|와|과)[ \\t]*${REMOVED_MARK}+)*`,
  'gu'
);
const TRAILING_EMPTY_COLON_RE =
  /(?:^|[\s,/])(?:(?:전화(?:번호)?|연락처|휴대폰|핸드폰|팩스|이메일|메일|문의|상담|담당자?명?|성명|예약자명?|입금자명?|예금주명?|수령인명?|주문자명?|회사명|기업명|상호명|업체명|법인명|고객사|거래처|협력사|납품처|계좌(?:번호)?|입금\s*계좌|정산\s*계좌|카드(?:번호)?|주민(?:등록)?번호|외국인(?:등록)?번호|사업자(?:등록)?번호|배송지|수령지|받는\s*곳|보낼\s*곳|소재지|주소|위치)\s*[:：]\s*|(?:계좌번호|입금계좌|정산계좌|카드번호|주민(?:등록)?번호|외국인(?:등록)?번호|사업자(?:등록)?번호)\s*)(?=[,/\n]|$)/gu;

const K256_HOST = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function sha256HexSync(str) {
  const bytes = new TextEncoder().encode(String(str));
  const len = bytes.length;
  const padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
  padded.set(bytes);
  padded[len] = 0x80;
  const view = new DataView(padded.buffer);
  const bits = len * 8;
  view.setUint32(padded.length - 8, Math.floor(bits / 0x100000000));
  view.setUint32(padded.length - 4, bits >>> 0);
  const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
  const W = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let off = 0; off < padded.length; off += 64) {
    for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4);
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(W[j - 15], 7) ^ rotr(W[j - 15], 18) ^ (W[j - 15] >>> 3);
      const s1 = rotr(W[j - 2], 17) ^ rotr(W[j - 2], 19) ^ (W[j - 2] >>> 10);
      W[j] = (W[j - 16] + s0 + W[j - 7] + s1) >>> 0;
    }
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let t = 0; t < 64; t++) {
      const t1 = (h + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K256_HOST[t] + W[t]) >>> 0;
      const t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  let hex = '';
  for (let k = 0; k < 8; k++) hex += H[k].toString(16).padStart(8, '0');
  return hex;
}

function stripRawNul(text) {
  return String(text ?? '').replace(/\u0000/g, '');
}

function foldPii(str) {
  const raw = stripRawNul(str);
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw.charCodeAt(i);
    if (c >= 0xff01 && c <= 0xff5e) out += String.fromCharCode(c - 0xfee0);
    else if (c === 0x3000 || c === 0x00a0) out += ' ';
    else if ((c >= 0x2010 && c <= 0x2015) || c === 0x2212) out += '-';
    else out += raw.charAt(i);
  }
  return out;
}

function normalizePii(str) {
  return stripRawNul(str)
    .normalize('NFKC')
    .replace(/[\u2010-\u2015\u2212]/g, '-');
}

function isLuhnValid(digits) {
  if (digits.length < 14 || digits.length > 16 || /^(\d)\1+$/.test(digits)) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (n < 0 || n > 9) return false;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

function isCardBin(digits) {
  if (digits.length === 15) return /^3[47]\d{13}$/.test(digits);
  if (digits.length === 14) return /^3(?:0[0-5]|[689]\d)\d{11}$/.test(digits);
  if (digits.length === 16) {
    return /^(?:4\d{3}|5[1-5]\d{2}|2(?:22[1-9]|2[3-9]\d|[3-6]\d{2}|7[01]\d|720)|3(?:5(?:2[89]|[3-8]\d)|0[0-5]\d|[689]\d{2})|6(?:011|2\d{2}|4[4-9]\d|5\d{2})|94\d{2})\d{12}$/.test(
      digits
    );
  }
  return false;
}

function findSensitiveSpans(folded) {
  const spans = [];
  if (!folded) return spans;
  RRN_LABEL_SCAN_RE.lastIndex = 0;
  let m;
  while ((m = RRN_LABEL_SCAN_RE.exec(folded)) !== null) {
    spans.push([m.index, m.index + m[0].length]);
  }
  RRN_SCAN_RE.lastIndex = 0;
  while ((m = RRN_SCAN_RE.exec(folded)) !== null) {
    const start = m.index + (m[0].length - m[1].length);
    spans.push([start, m.index + m[0].length]);
  }
  const tokens = [];
  const tokRe = /\d+/g;
  while ((m = tokRe.exec(folded)) !== null) {
    tokens.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
  }
  for (let i = 0; i < tokens.length; i++) {
    let digits = '';
    const lens = [];
    let prevEnd = tokens[i].start;
    for (let j = i; j < tokens.length; j++) {
      if (j > i) {
        const sep = folded.slice(prevEnd, tokens[j].start);
        if (!/^(?:[ \t]*[-.][ \t]*|[ \t]+)$/.test(sep)) break;
      }
      digits += tokens[j].text;
      lens.push(tokens[j].text.length);
      prevEnd = tokens[j].end;
      if (digits.length > 16) break;
      if (digits.length >= 14 && digits.length <= 16) {
        const shape = lens.join('-');
        const prevAdj = i > 0 && /^[ \t]*[-.][ \t]*$/.test(folded.slice(tokens[i - 1].end, tokens[i].start));
        const nextAdj = j + 1 < tokens.length && /^[ \t]*[-.][ \t]*$/.test(folded.slice(tokens[j].end, tokens[j + 1].start));
        let ok = false;
        if (!prevAdj && !nextAdj && !/^(?:19|20)\d{2}/.test(digits) && (shape === '4-4-4-4' || shape === '4-6-5' || shape === '4-6-4')) {
          ok = isCardBin(digits) || isLuhnValid(digits);
        } else {
          ok = isCardBin(digits) && isLuhnValid(digits);
        }
        if (ok) spans.push([tokens[i].start, tokens[j].end]);
      }
    }
  }
  if (spans.length <= 1) return spans;
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged = [spans[0].slice()];
  for (let k = 1; k < spans.length; k++) {
    const cur = spans[k];
    const top = merged[merged.length - 1];
    if (cur[0] <= top[1]) top[1] = Math.max(top[1], cur[1]);
    else merged.push(cur.slice());
  }
  return merged;
}

function replaceSensitiveSpans(src, rep) {
  const spans = findSensitiveSpans(foldPii(src));
  if (!spans.length) return src;
  let out = '';
  let last = 0;
  for (let i = 0; i < spans.length; i++) {
    out += src.slice(last, spans[i][0]) + rep;
    last = spans[i][1];
  }
  return out + src.slice(last);
}

export function hasSensitiveIdOrCard(raw) {
  for (const s of [foldPii(raw), normalizePii(raw)]) {
    if (s && findSensitiveSpans(s).length > 0) return true;
  }
  return false;
}

function replaceViaFold(src, re, fn) {
  const f = foldPii(src);
  let res = '';
  let last = 0;
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(f)) !== null) {
    const rep = typeof fn === 'function' ? fn(...m, m.index, f) : fn;
    if (rep === m[0]) continue;
    if (typeof fn !== 'function' && rep.indexOf('$1') === 0 && m.length > 1) {
      res += src.slice(last, m.index + m[1].length) + rep.slice(2);
    } else if (typeof fn === 'function' && m.length > 1 && rep.indexOf(m[1]) === 0) {
      res += src.slice(last, m.index + m[1].length) + rep.slice(m[1].length);
    } else {
      res += src.slice(last, m.index) + rep;
    }
    last = m.index + m[0].length;
  }
  return last ? res + src.slice(last) : src;
}

function isPersonStop(word) {
  if (!word) return true;
  if (PERSON_STOP.test(word)) return true;
  return word.length >= 3 && /(?:시|중|전|후)$/u.test(word) && PERSON_STOP.test(word.slice(0, -1));
}

function cleanProse(text) {
  return stripRawNul(text)
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(MIDDOT_RE, ', ')
    .replace(DASH_RE, ', ')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/** 공개 확인 링크와 답장 카드에 개인 연락처, 계좌, 신원번호, 카드번호, 도로명 주소, 거래처명이 실리지 않게 걷어 낸다. */
export function sanitizePublicTerms(raw, maxLen = 180) {
  const source = stripRawNul(raw).trim();
  if (!source) return '';

  let out = source.replace(/\r\n?/g, '\n');
  out = out.replace(EMBEDDED_PAYLOAD_LINK_RE, REMOVED_MARK);
  out = replaceSensitiveSpans(out, REMOVED_MARK);
  out = out.replace(ADMIN_ROAD_ADDR_RE, REMOVED_MARK);
  out = out.replace(BARE_ROAD_ADDR_RE, REMOVED_MARK);
  out = out.replace(JIBUN_ADDR_RE, REMOVED_MARK);
  out = out.replace(LABELED_JIBUN_ADDR_RE, `$1${REMOVED_MARK}`);
  out = replaceViaFold(out, EMAIL_RE, REMOVED_MARK);
  out = replaceViaFold(out, BIZNO_DELIM_RE, `$1${REMOVED_MARK}`);
  out = replaceViaFold(out, BIZNO_LABELED_RE, REMOVED_MARK);
  out = replaceViaFold(out, LABELED_ACC_FOLD_RE, (full, _pre, numPart) => {
    const digits = String(numPart || '').replace(/\D/g, '');
    return digits.length >= 9 && digits.length <= 16 ? REMOVED_MARK : full;
  });
  out = replaceViaFold(out, BANK_ACC_FOLD_RE, (full, prePart, numPart, off, whole) => {
    const rawNum = String(numPart || '');
    const compact = rawNum.replace(/\s+/g, '');
    const digits = compact.replace(/\D/g, '');
    if (digits.length < 9 || digits.length > 16) return full;
    if (/^(?:19|20)\d{2}-(?:0?[1-9]|1[0-2])-/.test(compact)) return full;
    const restWithoutBankAndNum = String(full || '')
      .slice(String(prePart || '').length)
      .replace(rawNum, ' ')
      .replace(/번(?!길|지|[가-힣])/g, ' ');
    const hasHolder = /[가-힣]{2,4}/.test(restWithoutBankAndNum);
    const beforeCtx = String(whole || '').slice(Math.max(0, off - 24), off);
    const afterCtx = String(whole || '').slice(off + full.length, off + full.length + 24);
    const hasTxCtx = /(?:입금|송금|이체|계좌|예금주|무통장)/.test(beforeCtx) || /(?:입금|송금|이체|계좌|예금주|무통장)/.test(afterCtx);
    const hasExplicitBank = /(?:은행|뱅크|금고|신협|수협|축협|농협|우체국|계좌|카뱅|토뱅|케뱅|IBK|KB|NH|SC|씨티)/.test(String(prePart || ''));
    if (!hasExplicitBank && rawNum.indexOf('-') < 0 && !hasHolder && !hasTxCtx) {
      const groups = rawNum.trim().split(/\s+/);
      if (groups.length >= 2 && groups.every((g) => /^[1-9]\d{2,5}$/.test(g) && /00$/.test(g))) return full;
    }
    return REMOVED_MARK;
  });
  out = replaceViaFold(out, PHONE_FOLD_RE, (full, lead, ph, off, whole) => {
    const t = String(ph || '').trim();
    const before = String(whole || '').slice(Math.max(0, off - 18), off + lead.length);
    const hasContactLabel = /(?:전화(?:번호)?|연락처|휴대폰|핸드폰|문의|상담|고객센터|대표번호|콜센터|팩스|ARS)\s*[:：-]?\s*$/i.test(before);
    if (/^1[568]\d{6}$/.test(t) && !hasContactLabel) return full;
    if (/^(?:1600|1800)\D+(?:1[6-9]|2\d)(?:00|30)$/.test(t) && !hasContactLabel) return full;
    return `${lead}${REMOVED_MARK}`;
  });
  out = replaceViaFold(out, GENERIC_ACC_FOLD_RE, (full, lead, cand, off, whole) => {
    const compact = cand.replace(/\s+/g, '');
    const dLen = compact.replace(/\D/g, '').length;
    if (dLen < 10 || dLen > 14) return full;
    if (/^(?:19|20)\d{2}-/.test(compact)) return full;
    if (/^\d{2}(?:(?:0[13578]|1[02])(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)(?:0[1-9]|[12]\d|30)|02(?:0[1-9]|1\d|2\d))-\d{2}-\d{3,4}$/.test(compact)) {
      return full;
    }
    const before = String(whole || '').slice(Math.max(0, off - 20), off + lead.length);
    if (/(?:주문|예약|접수|고객|회원|상품|품목|운송장|송장|등기|소포|[가-힣A-Za-z]*택배|대한통운|ISBN|ISSN|특허|승인|인증|일련|모델|시리얼|바코드|관리|문서|청구|영수증)[ \t]*(?:번호|코드|No\.?|#)?[ \t]*[:：#-]?[ \t]*$/i.test(before)) {
      return full;
    }
    return `${lead}${REMOVED_MARK}`;
  });
  out = out.replace(ROLE_CHAIN_PERSON_RE, (full, pre, chain, offset, whole) => {
    const hasColon = /[:：]/.test(pre);
    const roleTrim = pre.replace(/[:：\s]+$/u, '').trim();
    const stepRe = new RegExp(`^(${PERSON_TOKEN_SRC})((?:${PERSON_SEP_SRC}${PERSON_TOKEN_SRC})*)$`, 'u');
    const headMatch = stepRe.exec(String(chain || ''));
    if (!headMatch) return full;
    const firstRaw = headMatch[1];
    const firstNoParen = firstRaw.replace(/\([^()]*\)$/, '');
    const stripPersonSuffix = (w) =>
      w.replace(/(?:님|씨)?(?:이었습니다|였습니다|이십니다|입니다|이에요|예요|(?:으로|로)(?:만|요)?|이요|은|는|이|가|의|와|과|을|를|도|에게|에서|에|께|랑|까지|부터|만)?$/u, '');
    const hasHonorificTail = (w) =>
      /(?:님|씨)(?:이었습니다|였습니다|이십니다|입니다|이에요|예요|(?:으로|로)(?:만|요)?|이요|은|는|이|가|의|와|과|을|를|도|에게|에서|에|께|랑|까지|부터|만)?$/u.test(w);
    const firstStem = stripPersonSuffix(firstNoParen);
    const isMenuPrefixRole = (!hasColon && roleTrim === '대표') || /^(?:대표원장님?|원장님?|사장님?)$/u.test(roleTrim);
    const tailAfterFirst = String(whole || '').slice(offset + pre.length + firstRaw.length, offset + pre.length + firstRaw.length + 32);
    if (isMenuPrefixRole && /^[ \t]*(?:\([^)\n]{1,20}\)[ \t]*)?(?:₩[ \t]*\d|\d[\d,.\s]*(?:만|천|백)?[ \t]*원)/u.test(tailAfterFirst)) return full;
    const isExplicitNameField = hasColon && /^(?:성명|담당자명?|예약자명?|입금자명?|예금주명?|수령인명?|주문자명?|수취인)$/u.test(roleTrim);
    const checkStop = (w) => isExplicitNameField ? (isPersonStop(w) && !MENU_ONLY_STOP_RE.test(w)) : (isPersonStop(w) || MENU_ONLY_STOP_RE.test(w));
    if (!firstStem || checkStop(firstNoParen) || checkStop(firstStem)) return full;
    if (!hasColon && /^(?:대표|예약자|입금자|예금주|수령인|주문자|수취인)$/u.test(roleTrim)) {
      if (
        !hasHonorificTail(firstNoParen) &&
        (firstStem.length < 2 || firstStem.length > 3 || !KR_SURNAME_HEAD_RE.test(firstStem))
      ) {
        return full;
      }
    }
    let rest = headMatch[2] || '';
    const nextPairRe = new RegExp(`^(${PERSON_SEP_SRC})(${PERSON_TOKEN_SRC})([\\s\\S]*)$`, 'u');
    while (rest) {
      const nm = nextPairRe.exec(rest);
      if (!nm) break;
      const candNoParen = nm[2].replace(/\([^()]*\)$/, '');
      const candStem = stripPersonSuffix(candNoParen);
      if (!candStem || checkStop(candNoParen) || checkStop(candStem)) break;
      rest = nm[3] || '';
    }
    return `${REMOVED_MARK}${rest}`;
  });
  out = out.replace(COLON_FIRM_RE, (full, _pre, firm) => {
    const bare = String(firm || '').replace(/^(?:주식회사|유한회사|㈜|\(주\))[ \t]*/u, '').trim();
    return !bare || FIRM_STOP.test(bare) ? full : REMOVED_MARK;
  });
  out = out.replace(CORP_PREFIX_RE, `$1${REMOVED_MARK}`);
  out = out.replace(CORP_SUFFIX_RE, `$1${REMOVED_MARK}`);
  out = replaceSensitiveSpans(out, REMOVED_MARK);

  out = out.replace(/\(\s*\uE001+\s*\)|\[\s*\uE001+\s*\]/g, REMOVED_MARK);
  out = out.replace(MARK_LABEL_CLEAN_RE, ' ');
  out = out.replace(/\uE001+/g, ' ');

  const cleaned = cleanProse(
    out
      .replace(/\(\s*\)|\[\s*\]/g, '')
      .replace(TRAILING_EMPTY_COLON_RE, ' ')
  )
    .split('\n')
    .map((line) => line.replace(TRAILING_EMPTY_COLON_RE, '').replace(/^[,/\s]+|[,/\s]+$/g, '').trim())
    .filter(Boolean)
    .join('\n');

  if (!cleaned || hasSensitiveIdOrCard(cleaned)) return '';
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

function legacySanitizeShopName(raw) {
  const base = String(raw ?? '').replace(SHOP_LABEL_PREFIX, '').trim();
  if (!base) return '';
  if (/^대표\s+[가-힣]{1,6}$/u.test(base)) return cleanProse(base);
  let out = base;
  out = out.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, REMOVED_MARK);
  out = out.replace(/(^|[^0-9-])(\d{3}-\d{2}-\d{5})(?=$|[^0-9-])/g, `$1${REMOVED_MARK}`);
  out = out.replace(/((?:사업자등록번호|사업자번호)[ \t]*[:：]?[ \t]*)(\d{10})(?=$|[^0-9])/g, REMOVED_MARK);
  out = out.replace(/(^|[^0-9+-])(\+82[-\s.)]*(?:0?1[016789]|0?2|0?[3-6]\d|0?70)[-\s.)]*\d{3,4}[-\s.]*\d{4}|\(?0(?:1[016789]|2|[3-6]\d|70|50\d?)\)?[-\s.)]*\d{3,4}[-\s.]*\d{4}|1(?:5(?:22|44|66|77|88|99)|6(?:44|61|66|68|70|88)|8(?:11|33|55|66|77|99))[-\s.]?\d{4})(?=$|[^0-9원만천백-])/g, `$1${REMOVED_MARK}`);
  out = out.replace(/(^|[^0-9-])(\d{3,6}-\d{2,6}-\d{4,8}|\d{2,6}-\d{2,6}-\d{2,6}-\d{2,6})(?=$|[^0-9-])/g, `$1${REMOVED_MARK}`);
  out = out.replace(/((?:대표이사명?|대표자명?|공동대표명?|창업자명?|대표명|대표|사장님?|원장님?|성명|담당자명?|담당|예금주명?|예금주|입금자명?|수취인)[ \t]*[:：][ \t]*)([가-힣]{2,5})(?=$|[\s,/)])/g, REMOVED_MARK);
  out = out.replace(/\(\s*\uE001+\s*\)|\[\s*\uE001+\s*\]/g, REMOVED_MARK);
  out = out.replace(/(?:문의|전화(?:번호)?|연락처|대표|사업자(?:등록)?번호|계좌)?[ \t]*[:：-]?[ \t]*\uE001+/gu, ' ');
  out = cleanProse(out.replace(/\(\s*\)|\[\s*\]/g, ''))
    .replace(SHOP_LABEL_PREFIX, '')
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/^[,/\s:：-]+|[,/\s:：-]+$/g, '')
    .trim();
  return out || '우리 가게';
}

function computeStoreIdentity(rawName, finalShopName) {
  const defaultKey = sha256HexSync('우리 가게').slice(0, 12);
  const trimmed = stripRawNul(rawName).replace(SHOP_LABEL_PREFIX, '').trim();
  const isGenericFallback = finalShopName === '우리 가게' && trimmed && trimmed !== '우리 가게';
  const primaryKey = isGenericFallback
    ? sha256HexSync(cleanProse(trimmed) || trimmed).slice(0, 12)
    : sha256HexSync(finalShopName).slice(0, 12);
  const candidates = new Set();
  if (trimmed) {
    for (const cand of [finalShopName, legacySanitizeShopName(trimmed), cleanProse(trimmed), trimmed]) {
      if (!cand) continue;
      if (isGenericFallback && cand === '우리 가게') continue;
      const k = sha256HexSync(cand).slice(0, 12);
      if (k !== primaryKey && !(isGenericFallback && k === defaultKey)) candidates.add(k);
    }
  }
  return { storeKey: primaryKey, legacyStoreKeys: [...candidates].slice(0, 5) };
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

export function cleanItemLabel(raw) {
  let label = cleanProse(raw)
    .replace(/^(?:[-*+>#]|[\u25a0-\u25ff]|\d{1,2}[.)](?!\d)|[①-⑳])\s*/u, '')
    .replace(/\s*\((?:배송비|택배비|포장비|부가세|VAT)[^)]*\)\s*$/iu, '')
    .replace(/\s*[:：=~-]+\s*$/u, '')
    .replace(/\(\s*(?:기본|대표|추천)?\s*\)$/u, '')
    .trim();
  if (/^(?:가격|값|금액|메뉴|상품|품목|대표\s*가격|기본\s*가격|문의|상담|담당자?|연락처|전화)\s*[:：-]\s*/u.test(label)) {
    label = label.replace(/^(?:가격|값|금액|메뉴|상품|품목|대표\s*가격|기본\s*가격|문의|상담|담당자?|연락처|전화)\s*[:：-]\s*/u, '').trim();
  }
  return [...label].slice(0, 36).join('').trim();
}

const PAYMENT_METHOD_ONLY_ITEM_RE =
  /^(?:신용\s*카드|체크\s*카드|카드|현금|계좌(?:\s*이체)?|무통장(?:\s*입금)?|간편\s*결제|페이|송금)(?:\s*(?:결제|입금))?(?:은|는|이|가|도|시)?$/u;
const FIELD_NAME_ONLY_ITEM_RE =
  /^(?:총|합계|최소|최대|약|평균|가격|값|금액|판매가|단가|정가|정상가|기존가|할인가|특가|행사가|메뉴|상품|품목|대표\s*가격|기본\s*가격|잔금|잔액|수수료|할인|입금|계좌|결제|송금|이체)$/u;

export function isNonProductRuleItem(item) {
  if (!item) return true;
  const bare = String(item)
    .replace(/(?:\s*(?:추가|별도|무료|제외|기준|규정|금액|안내|조건|시))+$/u, '')
    .replace(/(?:은|는|이|가|도|만)$/u, '')
    .trim();
  if (!bare || FIELD_NAME_ONLY_ITEM_RE.test(bare) || PAYMENT_METHOD_ONLY_ITEM_RE.test(bare)) return true;
  if (PURE_FEE_ITEM_RE.test(item) || PURE_FEE_ITEM_RE.test(bare)) return true;
  if (PRODUCT_INCLUDE_HINT_RE.test(item)) {
    if (/할인\s*(?:세트|패키지|구성|특선|메뉴|상품|코스)/u.test(item)) return false;
    const stripped = item
      .replace(/(?:제주|도서\s*산간|전국|지방|수도권|당일|익일|주말|평일|취소|환불|예약|주문|기본|추가|별도|총|전체)?\s*(?:배송비|배달비|택배비|퀵비|출장비|주차\s*요금|주차비|포장비|수수료|예약금|보증금|선입금|계약금|위약금|부가세)\s*포함(?:\s*(?:시|총|금액))?/gu, ' ')
      .replace(/무료\s*배송(?:\s*(?:시|기준|혜택))?/gu, ' ')
      .replace(/(?:^|\s)(?:시|총|금액|가격)(?=$|\s)/gu, ' ')
      .replace(/^[\s,/()+-]+|[\s,/()+-]+$/gu, '')
      .trim();
    const cleanStripped = stripped.replace(/^(?:은|는|이|가|도|만|시)$/u, '').replace(/\s+/g, '');
    return !/[가-힣A-Za-z0-9]/u.test(cleanStripped);
  }
  return NON_PRODUCT_RULE_ITEM_RE.test(item) || NON_PRODUCT_RULE_ITEM_RE.test(bare);
}

export const DISCOUNT_KEYWORD_SRC =
  '(?:할인\\s*가(?:격)?|특가|특별\\s*할인가?|행사\\s*가(?:격)?|이벤트\\s*가(?:격)?|세일\\s*가(?:격)?)(?![가-힣])';
const LIST_PRICE_PAREN_RE = new RegExp(
  `\\(\\s*((?:정가|정상\\s*가(?:격)?|기존\\s*가(?:격)?|원가)\\s*[:：-]?\\s*${PRICE_TOKEN_SRC})\\s*\\)`,
  'gu'
);
const DISCOUNT_JOIN_BEFORE_SPLIT_RE = new RegExp(
  `[,/\\n]+\\s*(?=${DISCOUNT_KEYWORD_SRC}\\s*[:：-]?\\s*(?:₩\\s*)?\\d)`,
  'gu'
);
const DISCOUNT_IN_PAREN_EXEC_RE = new RegExp(
  `(${DISCOUNT_KEYWORD_SRC}\\s*[:：-]?\\s*${PRICE_TOKEN_SRC}(?:${START_SUFFIX_SRC})?)`,
  'u'
);
const PRICE_TOKEN_TEST_RE = new RegExp(PRICE_TOKEN_SRC, 'u');
const DISCOUNT_FOLLOW_RE = new RegExp(
  `^\\s*(?:->|\\u2192|=>|[~\\u223c\\uff5e/-]\\s*>?|,)?\\s*${DISCOUNT_KEYWORD_SRC}\\s*[:：-]?\\s*$`,
  'u'
);
const LIST_PRICE_SUFFIX_RE =
  /\s*(?:\(\s*(?:정가|정상\s*가(?:격)?|기존\s*가(?:격)?|원가)\s*\)|(?:정가|정상\s*가(?:격)?|기존\s*가(?:격)?|원가)|(?:할인\s*가(?:격)?|특가|특별\s*할인가?|행사\s*가(?:격)?|이벤트\s*가(?:격)?|세일\s*가(?:격)?)(?![가-힣]))\s*[:：-]?\s*$/u;
const DISCOUNT_ENDED_TAIL_RE =
  /^\s*(?:\([^)]*(?:종료|마감|만료)[^)]*\)|(?:행사\s*|이벤트\s*|할인\s*)?(?:종료|마감|만료)(?=$|[\s,/;.)]))/u;
const DISCOUNT_CONDITIONAL_TAIL_RE =
  /^\s*\([^)]*(?:전용|한정|대상|한함|지참|착용|제시|인증|동반|쿠폰|멤버십|회원|첫\s*방문|재방문|학생|평일|주말|오전|오후|현금|계좌\s*이체|무통장|카드\s*결제|선착순|(?:사용|결제|예약|방문|가입|팔로우|리뷰)\s*시)[^)]*\)/u;

function splitPriceSegments(src) {
  const out = [];
  let cur = '';
  let depth = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '(' || ch === '[') {
      depth++;
      cur += ch;
      continue;
    }
    if (ch === ')' || ch === ']') {
      if (depth > 0) depth--;
      cur += ch;
      continue;
    }
    if (depth === 0) {
      if (ch === '\n' || ch === ';') {
        if (cur.trim()) out.push(cur.trim());
        cur = '';
        continue;
      }
      if (ch === ',') {
        const rest = src.slice(i + 1);
        if (!/^\d{3}(?!\d)/.test(rest)) {
          if (cur.trim()) out.push(cur.trim());
          cur = '';
          continue;
        }
      }
      if (ch === '/') {
        const rest = src.slice(i + 1);
        if (/^\s*[가-힣A-Za-z0-9₩]/u.test(rest)) {
          if (cur.trim()) out.push(cur.trim());
          cur = '';
          continue;
        }
      }
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function unwrapDiscountParens(seg) {
  return seg.replace(/\(([^()]*)\)/gu, (full, inner) => {
    const dm = DISCOUNT_IN_PAREN_EXEC_RE.exec(inner);
    if (!dm) return full;
    const beforePart = inner.slice(0, dm.index).replace(/^[\s,/;:-]+|[\s,/;:-]+$/g, '').trim();
    const afterPart = inner.slice(dm.index + dm[0].length).replace(/^[\s,/;:-]+|[\s,/;:-]+$/g, '').trim();
    const restCond = [beforePart, afterPart].filter(Boolean).join(' ').trim();
    return restCond ? ` -> ${dm[1].trim()} (${restCond})` : ` -> ${dm[1].trim()}`;
  });
}

export function parsePricePairsFromLine(line, { skipUnsureLine = false } = {}) {
  const results = [];
  if (!line || (skipUnsureLine && UNSURE_LINE.test(line))) return results;
  const preJoined = String(line).replace(DISCOUNT_JOIN_BEFORE_SPLIT_RE, ' -> ');
  const segments = splitPriceSegments(preJoined);

  const feeParenRe =
    /\((?:[^)]*(?:배송비|배달비|택배비|퀵비|출장비|주차\s*요금|주차비|포장비|예약금|보증금|선입금|계약금|선금|부가세|VAT|(?:\d[\d,.\s]*(?:%|퍼센트|만\s*원?|천\s*원?|백\s*원?|원)\s*할인(?!\s*가(?:격)?(?![가-힣]))|할인\s*(?:가능|제외|불가|없음))|수수료|최소\s*주문)[^)]*)\)/giu;
  const combinedRe = new RegExp(`(${PRICE_RANGE_SRC})|(${PRICE_TOKEN_SRC})(${START_SUFFIX_SRC})?`, 'gu');

  for (const rawSeg of segments) {
    if (skipUnsureLine && UNSURE_LINE.test(rawSeg)) continue;
    const listHandled = rawSeg.replace(LIST_PRICE_PAREN_RE, (_full, inner, offset, whole) =>
      PRICE_TOKEN_TEST_RE.test(whole.slice(0, offset)) ? ' ' : ` ${inner} `
    );
    const unwrapped = unwrapDiscountParens(listHandled);
    const seg = unwrapped.replace(feeParenRe, ' ').trim();
    const matches = [...seg.matchAll(combinedRe)];
    if (!matches.length) continue;

    let cursor = 0;
    for (let mi = 0; mi < matches.length; mi++) {
      let m = matches[mi];
      let head = seg.slice(cursor, m.index).trim();
      let nextIndex = mi + 1 < matches.length ? matches[mi + 1].index : seg.length;
      let rawTail = seg.slice(m.index + m[0].length, nextIndex);
      let tailNote = rawTail.trim();
      cursor = m.index + m[0].length;
      let holdDiscountPrice = false;

      if (UNSURE_CLAUSE_RE.test(head)) continue;
      const postFeeMatch =
        /^\s*(?:할인(?!\s*가(?:격)?(?![가-힣]))|수수료|감면|차감|공제|적립|페이백|캐시백)(?:액|금|비|가능)?(?:\s*(?:가능|적용|제공|혜택))?(?=$|[\s,/;.)])/u.exec(
          rawTail
        );
      if (postFeeMatch && !/^\s*할인\s*(?:세트|패키지|구성|특선|메뉴|상품|코스)(?=$|[\s,/;.:：()])/u.test(rawTail)) {
        cursor += postFeeMatch[0].length;
        continue;
      }

      if (DISCOUNT_FOLLOW_RE.test(rawTail) && mi + 1 < matches.length && !matches[mi + 1][1]) {
        const nextMatch = matches[mi + 1];
        const discCandidate = parseWonAmount(nextMatch[2]);
        if (discCandidate) {
          const strippedHead = head.replace(LIST_PRICE_SUFFIX_RE, '').trim();
          if (strippedHead) head = strippedHead;
          const afterDiscIndex = mi + 2 < matches.length ? matches[mi + 2].index : seg.length;
          const afterDiscTail = seg.slice(nextMatch.index + nextMatch[0].length, afterDiscIndex);
          mi += 1;
          nextIndex = afterDiscIndex;
          rawTail = afterDiscTail;
          tailNote = rawTail.trim();
          cursor = nextMatch.index + nextMatch[0].length;
          if (DISCOUNT_ENDED_TAIL_RE.test(afterDiscTail)) {
            tailNote = afterDiscTail.replace(DISCOUNT_ENDED_TAIL_RE, ' ').trim();
          } else if (DISCOUNT_CONDITIONAL_TAIL_RE.test(afterDiscTail)) {
            holdDiscountPrice = true;
          } else {
            m = nextMatch;
          }
        }
      }

      const strippedDirectHead = head.replace(LIST_PRICE_SUFFIX_RE, '').trim();
      if (strippedDirectHead && strippedDirectHead !== head) head = strippedDirectHead;

      const fullItem = cleanItemLabel(head);
      const item = cleanItemLabel(head.replace(/\([^)]*\)/g, ' ')) || fullItem;
      if (!item || /^\d+$/.test(item) || FIELD_NAME_ONLY_ITEM_RE.test(item)) continue;
      if (isNonProductRuleItem(item)) continue;

      const isRange = Boolean(m[1]);
      const parsedWon = isRange ? 0 : parseWonAmount(m[2]);
      if (!isRange && !parsedWon) continue;

      const hasStartSuffix = Boolean(m[3]) || /^\s*(?:부터|이상|[~∼～])/.test(tailNote) || /\([^)]*(?:상이|변동|협의)[^)]*\)/u.test(tailNote);
      if (isRange) {
        results.push({ item, fullItem, price: 0, startPrice: 0, rangeText: cleanProse(m[1]) });
      } else if (holdDiscountPrice) {
        results.push({
          item,
          fullItem,
          price: 0,
          startPrice: 0,
          holdText: cleanProse(rawSeg.replace(/\s*->\s*/g, ' ')),
        });
      } else if (hasStartSuffix) {
        results.push({ item, fullItem, price: 0, startPrice: parsedWon });
      } else if (UNSURE_CLAUSE_RE.test(tailNote.replace(/^\([^)]*(?:배송비|택배비|포장비|부가세)[^)]*\)/u, ''))) {
        continue;
      } else {
        results.push({ item, fullItem, price: parsedWon, startPrice: 0 });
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

  const baseCounts = new Map();
  for (const row of candidates) {
    const baseClean = sanitizePublicTerms(row.item, 36);
    if (!baseClean || isNonProductRuleItem(baseClean)) continue;
    const baseKey = baseClean.replace(/\s+/g, '').toLowerCase();
    baseCounts.set(baseKey, (baseCounts.get(baseKey) || 0) + 1);
  }

  const seen = new Map();
  for (const { item, fullItem, price, startPrice = 0 } of candidates) {
    const baseClean = sanitizePublicTerms(item, 36);
    if (!baseClean || isNonProductRuleItem(baseClean)) continue;
    const baseKey = baseClean.replace(/\s+/g, '').toLowerCase();
    const chosen = (baseCounts.get(baseKey) || 0) > 1 && fullItem ? sanitizePublicTerms(fullItem, 36) || baseClean : baseClean;
    if (!chosen || isNonProductRuleItem(chosen)) continue;
    const key = chosen.replace(/\s+/g, '').toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, {
        id: `item-${seen.size + 1}`,
        item: chosen,
        rawItem: chosen,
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
      .filter((v) => v.length >= 2 && v.length <= 36 && !isNonProductRuleItem(v));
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

const PER_UNIT_QTY_CORE_SRC =
  '(?:\\d{1,4}\\s*)?(?:인|명|개|석|세트)\\s*(?:당|기준)|1\\s*(?:인|명|개)(?=\\s*(?:예약금|보증금|선입금|계약금|선금|₩|\\d|\\)|$))';
const PER_ORDER_FLAT_SRC =
  '(?:(?:주문|예약|한)\\s*)?(?:1\\s*)?(?:건|팀)\\s*(?:당|기준)';
const PER_UNIT_PREFIX_SRC = `(?:${PER_ORDER_FLAT_SRC}|${PER_UNIT_QTY_CORE_SRC})`;
const PER_UNIT_MID_SRC = `(?:\\(\\s*(?:${PER_UNIT_PREFIX_SRC})\\s*\\)\\s*[:：]?\\s*|(?:${PER_UNIT_PREFIX_SRC})\\s*[:：]?\\s*)`;
const PER_UNIT_POST_SRC =
  '(?:\\s*(?:입니다|이에요|예요))?(?:\\s*\\(\\s*(?:(?:\\d{1,4}\\s*)?(?:인|명|개|석|세트)\\s*(?:당|기준)|(?:(?:주문|예약|한)\\s*)?(?:1\\s*)?(?:건|팀)\\s*(?:당|기준))\\s*\\)|\\s*\\/\\s*(?:\\d{1,4}\\s*)?(?:인|명|개|석|세트)(?:\\s*(?:당|기준))?(?![가-힣])|\\s+(?:(?:\\d{1,4}\\s*)?(?:인|명|개|석|세트)\\s*(?:당|기준)|(?:(?:주문|예약|한)\\s*)?(?:1\\s*)?(?:건|팀)\\s*(?:당|기준))(?![가-힣]))';
const PER_UNIT_EXTRACT_RE =
  /(?:(\d{1,4})\s*)?(인|명|개|석|세트)\s*(?:당|기준)|\/\s*(\d{1,4})?\s*(인|명|개|석|세트)(?![가-힣])|(1)\s*(인|명|개)(?=\s*(?:예약금|보증금|선입금|계약금|선금|₩|\d|\)|$))/u;
const DEPOSIT_MAX_CAP_RE = new RegExp(
  `(?:최대|상한|한도)\\s*[:：]?\\s*(${PRICE_TOKEN_SRC})|(?:총\\s*)?(${PRICE_TOKEN_SRC})\\s*(?:한도|상한|까지만)`,
  'u'
);
const NON_DEPOSIT_CAP_HINT_RE =
  /(?:취소|환불|반환|공제|차감|수수료|위약금|페널티|변경|노쇼|미방문|추가|할인|배상)/u;
const DEPOSIT_POST_PAREN_NEG_RE = new RegExp(
  `^\\s*(?:은|는|이|을|를|도|만|까지)?\\s*(?:${DEPOSIT_EXEMPT_CORE_SRC})`,
  'u'
);
const EXEMPT_NEG_AFTER_SRC =
  '(?!\\s*(?:불가|안\\s*됨|안\\s*됩니다|안\\s*돼요|안\\s*되|아님|아닙니다|아니에요|없[음어요습니]))';
const EXEMPT_FREE_BAD_AFTER_SRC =
  '(?!\\s*(?:배송|배달|택배|퀵|음료|주차|포장|사은품|선물|증정|제공|서비스|입장|대여|이용|체험|리필|쿠폰|할인|토핑|사이즈업|변경|취소))';
const DEPOSIT_POSITIVE_EXEMPT_TAIL_SRC =
  `(?:예약금\\s*)?(?:(?:면제|제외|불필요)${EXEMPT_NEG_AFTER_SRC}|무료${EXEMPT_NEG_AFTER_SRC}${EXEMPT_FREE_BAD_AFTER_SRC}|없[음어요습니])`;
const STANDALONE_UNIT_PIECE_RE = new RegExp(
  `^(?:(?:\\d{1,4}\\s*)?(?:인|명|개|석|세트)\\s*(?:당|기준)|${PER_ORDER_FLAT_SRC})$`,
  'u'
);

const CLAUSE_SUBSEP_RE = /,(?!\d{3}(?!\d))|[;/]/;
const CLAUSE_SUBSEP_CAPTURE_RE = /(,(?!\d{3}(?!\d))|[;/])/;

function extractDepositUnitFromLeadingParens(tail) {
  const lead = /^(?:\s*\([^()]*\))+/.exec(String(tail || ''));
  if (!lead) return { unitInfo: null, hasSharedUnit: false };
  for (const pm of lead[0].matchAll(/\(([^()]*)\)/g)) {
    const pieces = pm[1].split(CLAUSE_SUBSEP_RE).map((s) => s.trim()).filter(Boolean);
    for (const piece of pieces) {
      if (STANDALONE_UNIT_PIECE_RE.test(piece)) {
        return { unitInfo: extractDepositUnitInfo(piece), hasSharedUnit: true };
      }
    }
  }
  return { unitInfo: null, hasSharedUnit: false };
}

function extractDepositMaxCap(outsideRaw) {
  const chunks = [];
  const withoutParens = String(outsideRaw || '').replace(/\(([^()]*)\)/gu, (_full, inner) => {
    for (const piece of inner.split(CLAUSE_SUBSEP_RE)) {
      const t = piece.trim();
      if (t && !NON_DEPOSIT_CAP_HINT_RE.test(t)) chunks.push(t);
    }
    return ' ';
  });
  for (const piece of withoutParens.split(CLAUSE_SUBSEP_RE)) {
    const t = piece.trim();
    if (t && !NON_DEPOSIT_CAP_HINT_RE.test(t)) chunks.push(t);
  }
  for (const chunk of chunks) {
    const cm = DEPOSIT_MAX_CAP_RE.exec(chunk);
    if (cm) {
      const won = parseWonAmount(cm[1] || cm[2]);
      if (won > 0) return won;
    }
  }
  return 0;
}

function stripDepositUnitFromLeadingParens(afterText) {
  const lead = /^(?:\s*\([^()]*\))+/.exec(String(afterText || ''));
  if (!lead) return afterText;
  const cleanedLead = lead[0].replace(/\(([^()]*)\)/gu, (_full, inner) => {
    const kept = inner
      .split(CLAUSE_SUBSEP_RE)
      .map((s) => s.trim())
      .filter((s) => s && !STANDALONE_UNIT_PIECE_RE.test(s));
    return kept.length ? `(${kept.join(', ')})` : ' ';
  });
  return cleanedLead + afterText.slice(lead[0].length);
}

function stripDepositCapTokens(text) {
  const capSingleRe = new RegExp(
    `(?:(?:최대|상한|한도)\\s*[:：]?\\s*${PRICE_TOKEN_SRC}|(?:총\\s*)?${PRICE_TOKEN_SRC}\\s*(?:한도|상한|까지만))`,
    'gu'
  );
  const parenAdjusted = String(text || '').replace(/\(([^()]*)\)/gu, (full, inner) => {
    const pieces = inner.split(CLAUSE_SUBSEP_CAPTURE_RE);
    let changed = false;
    const nextPieces = pieces.map((part) => {
      if (/^[,/;]$/.test(part)) return part;
      if (NON_DEPOSIT_CAP_HINT_RE.test(part)) return part;
      const stripped = part.replace(capSingleRe, ' ');
      if (stripped !== part) changed = true;
      return stripped;
    });
    if (!changed) return full;
    const rebuilt = nextPieces
      .join('')
      .replace(/^\s*[,/;\s]+|[,/;\s]+\s*$/g, '')
      .replace(/([,/;])\s*[,/;]+/g, '$1')
      .trim();
    return rebuilt ? `(${rebuilt})` : ' ';
  });
  return parenAdjusted
    .split(CLAUSE_SUBSEP_CAPTURE_RE)
    .map((part) => (/^[,/;]$/.test(part) || NON_DEPOSIT_CAP_HINT_RE.test(part) ? part : part.replace(capSingleRe, ' ')))
    .join('');
}

function extractDepositUnitInfo(text) {
  const src = String(text || '');
  if (new RegExp(PER_ORDER_FLAT_SRC, 'u').test(src) && !/(?:인|명|개|석|세트)\s*(?:당|기준)|\/\s*\d*\s*(?:인|명|개|석|세트)/u.test(src)) {
    return null;
  }
  const m = PER_UNIT_EXTRACT_RE.exec(src);
  if (!m) return null;
  const rawStep = m[1] || m[3] || m[5] || '1';
  const step = Math.max(1, Number(rawStep) || 1);
  const unitChar = m[2] || m[4] || m[6] || '인';
  return { step, unitLabel: `${step}${unitChar}당` };
}

export function extractDepositCondition(clause, spanStart, spanEnd = spanStart) {
  const cleanForCond = String(clause || '')
    .replace(/(?:매주\s*)?(?:주말|평일|[일월화수목금토]요일)(?:\s*정기)?\s*(?:휴무|쉬는\s*날|쉼|(?:픽업|수령|배달|배송|택배|영업|운영)\s*(?:불가|어렵|없음))/gu, ' ')
    .replace(new RegExp(`${PRICE_TOKEN_SRC}\\s*이상\\s*(?:무료\\s*배송|배송비\\s*무료)`, 'gu'), ' ')
    .replace(/\d{1,4}\s*(?:개|건|명|인|장|세트|박스)\s*이상\s*(?:무료\s*배송|배송비\s*무료|할인)/gu, ' ')
    .replace(/(?:무료\s*배송|배송비\s*무료|(?:당일\s*|전날\s*)?(?:환불|취소|변경|교환|반품)\s*(?:불가|어렵|없음))/gu, ' ');
  const rawStr = String(clause || '');
  const outsideRaw = `${rawStr.slice(0, Math.min(rawStr.length, spanStart))} ${rawStr.slice(Math.min(rawStr.length, spanEnd))}`
    .replace(new RegExp(`${PRICE_TOKEN_SRC}\\s*이상\\s*(?:무료\\s*배송|배송비\\s*무료)`, 'gu'), ' ')
    .replace(/\d{1,4}\s*(?:개|건|명|인|장|세트|박스)\s*이상\s*(?:무료\s*배송|배송비\s*무료|할인)/gu, ' ');
  let days = null;
  let minAmount = 0;
  let minCount = 0;
  let maxAmount = 0;
  let maxCount = 0;
  let hasCondition = false;
  const condParts = [];

  const hasAnyDayExcl = /(?:주말|평일|(?:[일월화수목금토]요일(?:[\s,/]|및|와|과)*)+)(?:은|는)?\s*(?:제외|빼고|면제|없[음어요])/u.test(cleanForCond);
  const allDaysHint =
    !hasAnyDayExcl &&
    (/(?:평일[\s,/및와과]*주말|주말[\s,/및와과]*평일)(?:\s*(?:모두|전부|동일|상관\s*없이|관계\s*없이|구분\s*없이|예약|주문|예약금|보증금|선입금|계약금|선금))?/u.test(cleanForCond) ||
      /(?:주말|평일)에도/u.test(cleanForCond) ||
      /요일(?:에|\s)*(?:상관\s*없이|관계\s*없이|무관)/u.test(cleanForCond));
  const weekendExcl = !allDaysHint && /주말(?:은|는)?\s*(?:제외|빼고|면제|없[음어요])/u.test(cleanForCond);
  const weekdayExcl = !allDaysHint && /평일(?:은|는)?\s*(?:제외|빼고|면제|없[음어요])/u.test(cleanForCond);
  const dayExclHits = [];
  if (!allDaysHint) {
    for (const em of cleanForCond.matchAll(/((?:[일월화수목금토]요일(?:[\s,/]|및|와|과)*)+)(?:은|는)?\s*(?:제외|빼고|면제|없[음어요])/gu)) {
      for (const dm of em[1].matchAll(/([일월화수목금토])요일/gu)) {
        if (!dayExclHits.includes(dm[1])) dayExclHits.push(dm[1]);
      }
    }
  }
  const dayRangeMatch = !allDaysHint
    ? /([일월화수목금토])요일\s*(?:부터|[~∼～-])\s*([일월화수목금토])요일(?:까지)?/u.exec(cleanForCond)
    : null;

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
    condParts.push(dayExclHits.map((d) => `${d}요일 제외`).join(' '));
  } else if (dayRangeMatch) {
    days = expandDayRange(DAY_INDEX[dayRangeMatch[1]], DAY_INDEX[dayRangeMatch[2]]);
    hasCondition = true;
    condParts.push(`${dayRangeMatch[1]}요일~${dayRangeMatch[2]}요일`);
  } else if (!allDaysHint && /주말(?:에만|만|은|는|\s*예약|\s*주문)?/u.test(cleanForCond)) {
    days = [0, 6];
    hasCondition = true;
    condParts.push('주말');
  } else if (!allDaysHint && /평일(?:에만|만|은|는|\s*예약|\s*주문)?/u.test(cleanForCond)) {
    days = [1, 2, 3, 4, 5];
    hasCondition = true;
    condParts.push('평일');
  } else if (!allDaysHint) {
    const dayLetters = [...cleanForCond.matchAll(/([일월화수목금토])요일(?:에만|만|은|는)?/gu)].map((m) => m[1]);
    if (dayLetters.length) {
      const uniqLetters = [...new Set(dayLetters)];
      days = uniqLetters.map((d) => DAY_INDEX[d]);
      hasCondition = true;
      condParts.push(uniqLetters.map((d) => `${d}요일`).join(' '));
    }
  }

  let outsideForMin = outsideRaw;
  const exemptAmtRe = new RegExp(
    `(${PRICE_TOKEN_SRC})\\s*이상(?:[은는도만]|\\s*(?:시|일\\s*때|경우))?\\s*${DEPOSIT_POSITIVE_EXEMPT_TAIL_SRC}`,
    'u'
  );
  const exemptAmtMatch = exemptAmtRe.exec(outsideRaw);
  if (exemptAmtMatch) {
    const won = parseWonAmount(exemptAmtMatch[1]);
    if (won > 1) {
      maxAmount = won - 1;
      hasCondition = true;
      condParts.push(`${exemptAmtMatch[1].trim()} 이상 면제`);
      outsideForMin = outsideForMin.replace(exemptAmtMatch[0], ' ');
    }
  }

  const exemptCntRe = new RegExp(
    `(\\d{1,4})\\s*(개|건|명|인|장|세트|박스)\\s*이상(?:[은는도만]|\\s*(?:시|일\\s*때|경우))?\\s*${DEPOSIT_POSITIVE_EXEMPT_TAIL_SRC}`,
    'u'
  );
  const exemptCntMatch = exemptCntRe.exec(outsideRaw);
  if (exemptCntMatch) {
    const n = Number(exemptCntMatch[1]);
    if (n > 1) {
      maxCount = n - 1;
      hasCondition = true;
      condParts.push(`${exemptCntMatch[1]}${exemptCntMatch[2]} 이상 면제`);
      outsideForMin = outsideForMin.replace(exemptCntMatch[0], ' ');
    }
  }

  outsideForMin = outsideForMin
    .replace(
      new RegExp(
        `(?:${PRICE_TOKEN_SRC}|\\d{1,4}\\s*(?:개|건|명|인|장|세트|박스))\\s*이상(?:[은는도만]|\\s*(?:시|일\\s*때|경우))?\\s*(?:예약금\\s*)?(?:면제|무료|없[음어요습니]|제외|불필요|할인|배송비)`,
        'gu'
      ),
      ' '
    );

  const amtCond = new RegExp(
    `(${PRICE_TOKEN_SRC})\\s*이상(?:[은는도만]|\\s*(?:시|일\\s*때|경우))?`,
    'u'
  ).exec(outsideForMin);
  if (amtCond) {
    const won = parseWonAmount(amtCond[1]);
    if (won) {
      minAmount = won;
      hasCondition = true;
      condParts.push(`${amtCond[1].trim()} 이상`);
    }
  }

  const cntCond =
    /(\d{1,4})\s*(개|건|명|인|장|세트|박스)\s*이상(?:[은는도만]|\s*(?:시|일\s*때|경우))?/u.exec(
      outsideForMin
    );
  if (cntCond) {
    minCount = Number(cntCond[1]);
    hasCondition = true;
    condParts.push(`${cntCond[1]}${cntCond[2]} 이상`);
  }

  const unknownOnly = !hasCondition && !allDaysHint && /[가-힣0-9]+(?:에만|만)\s*(?:예약금|보증금|선입금|계약금|선금)/u.test(cleanForCond);
  return { hasCondition, unknownOnly, days, minAmount, minCount, maxAmount, maxCount, condLabel: condParts.join(' ') };
}

export function parseDepositRuleFromClause(clause) {
  if (!clause || !DEPOSIT_WORD.test(clause) || UNSURE_LINE.test(clause)) return null;
  if (DEPOSIT_NEG_BEFORE_RE.test(clause)) return null;

  const afterWordRe = new RegExp(
    `(?:${PER_UNIT_PREFIX_SRC}\\s*)?(?:예약금|보증금|선입금|계약금|선금)(?:\\s*(?:안내|기준|규정|금액))?(?:\\s*${PER_UNIT_MID_SRC})?(?:은|는|이)?\\s*[:：]?\\s*(?:${PER_UNIT_MID_SRC})?${DEPOSIT_BASIS_SRC}${DEPOSIT_VAL_SRC}(?:${PER_UNIT_POST_SRC})?`,
    'gu'
  );
  const beforeWordRe = new RegExp(
    `(?:${PER_UNIT_PREFIX_SRC}\\s*)?${DEPOSIT_BASIS_SRC}${DEPOSIT_VAL_SRC}\\s*(?:을|를)?\\s*(?:${PER_UNIT_MID_SRC})?(?:예약금|보증금|선입금|계약금|선금)(?:으로|로)?(?:\\s*(?:입금(?:\\s*(?:뒤|후|시)\\s*(?:(?:예약|주문)\\s*)?확정)?(?=\\s*(?:$|[,/;)]|및\\s|그리고\\s))|받[습니아요]*|결제))?(?:${PER_UNIT_POST_SRC})?`,
    'gu'
  );

  for (const re of [afterWordRe, beforeWordRe]) {
    for (const m of clause.matchAll(re)) {
      const before = clause.slice(0, m.index);
      const tail = clause.slice(m.index + m[0].length);
      if (/\d$/.test(before)) continue;
      if (DEPOSIT_RANGE_BEFORE_RE.test(before) || DEPOSIT_REFUND_BEFORE_RE.test(before)) continue;
      const tailAfterParens = tail.replace(/^(?:\s*\([^()]*\))+/, '');
      if (
        DEPOSIT_RANGE_TAIL_RE.test(tail) ||
        DEPOSIT_NEG_TAIL_RE.test(tail) ||
        (tailAfterParens !== tail && DEPOSIT_POST_PAREN_NEG_RE.test(tailAfterParens))
      ) {
        continue;
      }
      const cond = extractDepositCondition(clause, m.index, m.index + m[0].length);
      if (cond.unknownOnly) return null;

      const outsideRaw = `${before} ${tail}`;
      const maxDeposit = extractDepositMaxCap(outsideRaw);

      let kind = '';
      let value = 0;
      let label = '';
      let perUnit = false;
      let unitLabel = '';
      let unitStep = 1;
      let hasSharedUnit = false;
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
          let uInfo = extractDepositUnitInfo(m[0]);
          if (!uInfo) {
            const shared = extractDepositUnitFromLeadingParens(tail);
            uInfo = shared.unitInfo;
            hasSharedUnit = shared.hasSharedUnit;
          }
          if (uInfo) {
            perUnit = true;
            unitLabel = uInfo.unitLabel;
            unitStep = uInfo.step;
          }
          label = perUnit ? `예약금 ${unitLabel} ${fixed.toLocaleString('ko-KR')}원` : `예약금 ${fixed.toLocaleString('ko-KR')}원`;
        }
      } else if (m[3]) {
        kind = 'percent';
        value = 50;
        label = '예약금 50%';
      }
      if (kind) {
        const capNote = maxDeposit > 0 ? ` (최대 ${maxDeposit.toLocaleString('ko-KR')}원)` : '';
        const baseSummary = cond.condLabel ? `${cond.condLabel} ${label}` : label;
        const summaryLabel = `${baseSummary}${capNote}`;
        return {
          kind,
          value,
          label,
          summaryLabel,
          ...(perUnit ? { perUnit: true, unitLabel, ...(unitStep > 1 ? { unitStep } : {}) } : {}),
          ...(hasSharedUnit ? { hasSharedUnit: true } : {}),
          ...(maxDeposit > 0 ? { maxDeposit } : {}),
          hasCondition: cond.hasCondition,
          cond: cond.hasCondition
            ? {
                days: cond.days,
                minAmount: cond.minAmount,
                minCount: cond.minCount,
                ...(cond.maxAmount > 0 ? { maxAmount: cond.maxAmount } : {}),
                ...(cond.maxCount > 0 ? { maxCount: cond.maxCount } : {}),
              }
            : null,
          span: [m.index, m.index + m[0].length],
        };
      }
    }
  }
  return null;
}

export function stripDepositConditionTokens(text) {
  return String(text || '')
    .replace(/\(\s*(?:주말|평일|(?:[일월화수목금토]요일(?:[\s,/]|및|와|과)*)+)(?:은|는)?\s*(?:제외|빼고|면제|없[음어요])(?:\s*[,/]\s*(?:주말|평일|(?:[일월화수목금토]요일(?:[\s,/]|및|와|과)*)+)(?:은|는)?\s*(?:제외|빼고|면제|없[음어요]))*\s*\)/gu, ' ')
    .replace(/\(\s*(?:주말|평일|[일월화수목금토]요일)(?:에만|만)\s*\)/gu, ' ')
    .replace(/[일월화수목금토]요일\s*(?:부터|[~∼～-])\s*[일월화수목금토]요일(?:까지)?(?:\s*(?:모두|전부))?/gu, ' ')
    .replace(/(?:(?:주말|평일|(?:[일월화수목금토]요일(?:[\s,/]|및|와|과)*)+)(?:은|는)?\s*(?:제외|빼고|면제|없[음어요]))/gu, ' ')
    .replace(/(?:주말|평일|[일월화수목금토]요일)(?:에만|만|은|는)?(?:\s*(?:모두|전부|제외|빼고|면제|예약|주문))?/gu, ' ')
    .replace(new RegExp(`\\(?\\s*${PRICE_TOKEN_SRC}\\s*이상(?:[은는도만]|\\s*(?:시|일\\s*때|경우))?\\s*${DEPOSIT_POSITIVE_EXEMPT_TAIL_SRC}\\s*\\)?`, 'gu'), ' ')
    .replace(new RegExp(`\\(?\\s*\\d{1,4}\\s*(?:개|건|명|인|장|세트|박스)\\s*이상(?:[은는도만]|\\s*(?:시|일\\s*때|경우))?\\s*${DEPOSIT_POSITIVE_EXEMPT_TAIL_SRC}\\s*\\)?`, 'gu'), ' ')
    .replace(new RegExp(`${PRICE_TOKEN_SRC}\\s*이상(?:[은는도만]|\\s*(?:시|일\\s*때|경우))?(?!\\s*(?:무료\\s*배송|배송비|할인|무료|면제))`, 'gu'), ' ')
    .replace(/\d{1,4}\s*(?:개|건|명|인|장|세트|박스)\s*이상(?:[은는도만]|\s*(?:시|일\s*때|경우))?(?!\s*(?:무료\s*배송|배송비|할인|무료|면제))/gu, ' ')
    .replace(/(?:예약\s*시|주문\s*시)/gu, ' ')
    .replace(/\(\s*[,/;\s]+/gu, '(')
    .replace(/[,/;\s]+\s*\)/gu, ')')
    .replace(/\(\s*\)/gu, ' ');
}

export function stripDepositPhraseFromClause(clause) {
  const parsed = parseDepositRuleFromClause(clause);
  if (!clause || !parsed) return clause;
  const [start, end] = parsed.span;
  let before = clause.slice(0, start).replace(/(?:기본|일반|예약\s*시|주문\s*시)\s*$/u, '');
  let after = clause.slice(end);
  if (/^\s*[을를이가은는]?\s*(?:시간\s*안에\s*|기한\s*내\s*)?(?:(?!안내)안\s+|[^\s,]*(?:지\s*않|미입금|미송금|없이는))/u.test(after)) {
    return clause;
  }
  if (parsed.hasSharedUnit) {
    after = stripDepositUnitFromLeadingParens(after);
  }
  if (parsed.hasCondition) {
    before = stripDepositConditionTokens(before);
    after = stripDepositConditionTokens(after);
  }
  if (parsed.maxDeposit > 0) {
    before = stripDepositCapTokens(before);
    after = stripDepositCapTokens(after);
  }
  after = after
    .replace(/\(\s*[,/;\s]+/gu, '(')
    .replace(/[,/;\s]+\s*\)/gu, ')')
    .replace(/\(\s*\)/gu, ' ');
  const depBalanceTailRe =
    /^(?:\s*입금(?:\s*(?:뒤|후|시)(?:\s*확정)?)?)?\s*[,/]?\s*(?:잔금|잔액|나머지)(?:은|는|이)?\s*(?:\d{1,2}|100)\s*(?:%|퍼센트)(?:\s*(?:현장\s*결제|수령\s*시\s*결제|방문\s*결제|결제|납부|입금))?/u;
  if (depBalanceTailRe.test(after)) after = after.replace(depBalanceTailRe, ' ');
  else {
    after = after
      .replace(/^\s*입금(?:\s*(?:뒤|후|시)\s*(?:(?:예약|주문)\s*)?확정)?(?=\s*(?:$|[,/;]|및\s|그리고\s))/u, ' ')
      .replace(/^\s*입금\s*(?:뒤|후|시)\s*(?:(?:예약|주문)\s*)?확정(?:\s*(?:됩니다|입니다|돼요))?\s*/u, ' ');
  }
  after = after.replace(/^\s*(?:및|그리고)\s+(?=\S)/u, ' ');
  let joined = cleanProse(`${before} ${after}`).replace(/^[,/\s]+|[,/\s]+$/g, '').trim();
  if (/^\([^()]+\)$/.test(joined)) joined = joined.slice(1, -1).trim();
  joined = joined.replace(/^(?:카드|신용\s*카드|체크\s*카드|계좌(?:이체)?|무통장|현금|송금|결제|예약|주문|입금|안내|조건|배송지|수령지)\s*[:：]\s*$/u, '').trim();
  return joined;
}

function joinTermsPreservingStrict(clauses, maxLen, sanitizeFn = sanitizePublicTerms) {
  const joined = clauses.join(', ');
  if (joined.length <= maxLen) return sanitizeFn(joined, maxLen);
  const mustKeep = clauses.filter((c) => /(?:불가|없음|위약금|100%)/u.test(c));
  const others = clauses.filter((c) => !mustKeep.includes(c));
  const picked = [...mustKeep];
  for (let i = others.length - 1; i >= 0; i--) {
    const candidate = [others[i], ...picked].join(', ');
    if (candidate.length <= maxLen) picked.unshift(others[i]);
  }
  const ordered = clauses.filter((c) => picked.includes(c));
  return sanitizeFn(ordered.join(', '), maxLen);
}

export const METHOD_CLAUSE_RE =
  /^(?:(계좌\s*이체|무통장(?:\s*입금)?|계좌|송금)|(현금(?:\s*결제)?)|(신용\s*카드(?:\s*결제)?)|(체크\s*카드(?:\s*결제)?)|(카드(?:\s*결제)?)|(간편\s*결제|페이))(?:(?:\s*결제|\s*입금)?\s*시|(?:으로|로)(?:는|도)?|[은는이가도]|\s*[:：]|\s+)(.+)$/u;
const BARE_METHOD_EXEMPT_TAIL_RE =
  /^(?:면제|0\s*원)(?:\s*(?:입니다|이에요|예요))?$/u;
const BARE_DEPOSIT_VAL_TAIL_RE = new RegExp(
  `^\\s*(?:${PER_UNIT_PREFIX_SRC}\\s*)?${DEPOSIT_BASIS_SRC}${DEPOSIT_VAL_SRC}(?:${PER_UNIT_POST_SRC})?(?:\\s*\\([^()]*\\))*(?:\\s*(?:입금|송금|결제|선입금|선결제))?(?:\\s*(?:입니다|이에요|예요|받습니다|받아요))?\\s*$`,
  'u'
);
const STANDALONE_DEPOSIT_MODIFIER_RE = new RegExp(
  `^(?:(?:예약금\\s*)?(?:(?:최대|상한|한도)\\s*[:：]?\\s*${PRICE_TOKEN_SRC}|(?:총\\s*)?${PRICE_TOKEN_SRC}\\s*(?:한도|상한|까지만))|(?:${PRICE_TOKEN_SRC}|\\d{1,4}\\s*(?:개|건|명|인|장|세트|박스))\\s*이상(?:[은는도만]|\\s*(?:시|일\\s*때|경우))?\\s*${DEPOSIT_POSITIVE_EXEMPT_TAIL_SRC})(?:\\s*(?:입니다|이에요|예요|적용))?$`,
  'u'
);

function mergeAdjacentDepositModifiers(clauses) {
  const out = [];
  for (const raw of clauses) {
    const cur = String(raw || '').trim();
    if (!cur) continue;
    if (
      out.length > 0 &&
      !parseDepositRuleFromClause(cur) &&
      !/(?:배송비|배달비|택배비|퀵비|출장비|주차|포장|취소|환불|반환|공제|차감|수수료|위약금|페널티|변경|노쇼|미방문|추가|할인)/u.test(cur) &&
      STANDALONE_DEPOSIT_MODIFIER_RE.test(cur) &&
      Boolean(parseDepositRuleFromClause(out[out.length - 1]))
    ) {
      out[out.length - 1] = `${out[out.length - 1]} (${cur})`;
    } else {
      out.push(cur);
    }
  }
  return out;
}

export function splitTermsClauses(raw) {
  const src = String(raw || '').replace(/\r\n?/g, '\n');
  const out = [];
  let cur = '';
  let depth = 0;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (ch === '(' || ch === '[') {
      depth++;
      cur += ch;
      continue;
    }
    if (ch === ')' || ch === ']') {
      if (depth > 0) depth--;
      cur += ch;
      continue;
    }
    if (depth === 0) {
      if (ch === '\n' || ch === ';') {
        if (cur.trim()) out.push(cur.trim());
        cur = '';
        continue;
      }
      if (ch === ',') {
        const rest = src.slice(i + 1);
        const isDayPairComma =
          /^(?:(?:매주\s*)?(?:평일|주말|[일월화수목금토]요일))$/u.test(cur.trim()) &&
          /^\s*(?:평일|주말|[일월화수목금토]요일)/u.test(rest);
        if (!/^\d{3}(?!\d)/.test(rest) && !isDayPairComma) {
          if (cur.trim()) out.push(cur.trim());
          cur = '';
          continue;
        }
      }
      if (ch === '/') {
        const prevCh = i > 0 ? src[i - 1] : '';
        const nextCh = i + 1 < src.length ? src[i + 1] : '';
        const hasAdjacentSpace = /\s/.test(prevCh) || /\s/.test(nextCh);
        const isNumericRatioOrDate = /\d/.test(prevCh) && /\d/.test(nextCh);
        const isUrlSlash = prevCh === ':' || prevCh === '/' || nextCh === '/' || /[A-Za-z]/.test(prevCh) && /[A-Za-z]/.test(nextCh);
        const rightRest = (src.slice(i + 1).split(/[\n;,]/)[0] || '').trim();
        const isPerUnitSlash =
          /(?:원|만원|천원)\s*$/u.test(cur) &&
          /^(?:\d{1,4}\s*)?(?:인|명|개|석|세트|건|팀)(?:\s*(?:당|기준))?(?=$|[\s,/;.)])/u.test(rightRest);
        const rightMethodMatch = METHOD_CLAUSE_RE.exec(rightRest);
        const rightIsMethodDeposit = Boolean(
          rightMethodMatch &&
            (DEPOSIT_WORD.test(rightRest) ||
              BARE_METHOD_EXEMPT_TAIL_RE.test(rightMethodMatch[7].trim()) ||
              BARE_DEPOSIT_VAL_TAIL_RE.test(rightMethodMatch[7].trim()))
        );
        const bothStructuredClauses =
          !hasAdjacentSpace &&
          (/[:：]/.test(cur) || DEPOSIT_WORD.test(cur) || METHOD_CLAUSE_RE.test(cur.trim())) &&
          (/[:：]/.test(rightRest) || DEPOSIT_WORD.test(rightRest) || rightIsMethodDeposit);
        if (!isNumericRatioOrDate && !isUrlSlash && !isPerUnitSlash && (hasAdjacentSpace || bothStructuredClauses)) {
          if (cur.trim()) out.push(cur.trim());
          cur = '';
          continue;
        }
      }
      if (ch === '.' && i + 1 < src.length && /\s/.test(src[i + 1])) {
        const afterSpace = src.slice(i + 1).replace(/^\s+/, '');
        if (/^[가-힣A-Za-z0-9]/.test(afterSpace)) {
          if (cur.trim()) out.push(cur.trim());
          cur = '';
          continue;
        }
      }
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function parseImplicitMethodDepositTail(clause, tailText) {
  const bm = BARE_DEPOSIT_VAL_TAIL_RE.exec(tailText);
  if (!bm) return null;
  let kind = '';
  let value = 0;
  let perUnit = false;
  let unitStep = 1;
  if (bm[1]) {
    const rate = Number(bm[1]);
    if (rate > 0 && rate <= 100) {
      kind = 'percent';
      value = rate;
    }
  } else if (bm[2]) {
    const fixed = parseWonAmount(bm[2]);
    if (fixed) {
      kind = 'fixed';
      value = fixed;
      const uInfo = extractDepositUnitInfo(tailText) || extractDepositUnitFromLeadingParens(tailText.slice(tailText.indexOf(bm[2]) + bm[2].length)).unitInfo;
      if (uInfo) {
        perUnit = true;
        unitStep = uInfo.step;
      }
    }
  } else if (bm[3]) {
    kind = 'percent';
    value = 50;
  }
  if (!kind) return null;
  const cond = extractDepositCondition(clause, clause.indexOf(tailText));
  if (cond.unknownOnly) return null;
  const maxDeposit = extractDepositMaxCap(tailText);
  return {
    kind,
    value,
    ...(perUnit ? { perUnit: true, ...(unitStep > 1 ? { unitStep } : {}) } : {}),
    ...(maxDeposit > 0 ? { maxDeposit } : {}),
    cond: cond.hasCondition
      ? {
          days: cond.days,
          minAmount: cond.minAmount,
          minCount: cond.minCount,
          ...(cond.maxAmount > 0 ? { maxAmount: cond.maxAmount } : {}),
          ...(cond.maxCount > 0 ? { maxCount: cond.maxCount } : {}),
        }
      : null,
  };
}

export function pickMatchingDepositRule(ruleList, isoDate, amount, count = 1) {
  const dayOfWeek = /^\d{4}-\d\d-\d\d$/.test(isoDate)
    ? new Date(Number(isoDate.slice(0, 4)), Number(isoDate.slice(5, 7)) - 1, Number(isoDate.slice(8, 10))).getDay()
    : -1;
  const allRules = Array.isArray(ruleList) ? ruleList : [];
  const matched = allRules.filter((r) => {
    const c = r && r.cond;
    if (!c) return true;
    if (Array.isArray(c.days) && c.days.length && (dayOfWeek < 0 || c.days.indexOf(dayOfWeek) < 0)) return false;
    if (c.minAmount > 0 && amount < c.minAmount) return false;
    if (c.minCount > 0 && count < c.minCount) return false;
    if (c.maxAmount > 0 && amount > c.maxAmount) return false;
    if (c.maxCount > 0 && count > c.maxCount) return false;
    return true;
  });
  if (!matched.length) return null;
  matched.sort((a, b) => {
    const ac = a.cond;
    const bc = b.cond;
    if (Boolean(ac) !== Boolean(bc)) return bc ? 1 : -1;
    if (!ac || !bc) return 0;
    if ((bc.minAmount || 0) !== (ac.minAmount || 0)) return (bc.minAmount || 0) - (ac.minAmount || 0);
    if ((bc.minCount || 0) !== (ac.minCount || 0)) return (bc.minCount || 0) - (ac.minCount || 0);
    const aDaySpec = Array.isArray(ac.days) && ac.days.length ? 7 - ac.days.length : 0;
    const bDaySpec = Array.isArray(bc.days) && bc.days.length ? 7 - bc.days.length : 0;
    return bDaySpec - aDaySpec;
  });
  return matched[0];
}

export function computeRuleDeposit(rule, amount, count = 1) {
  if (!rule || !(amount > 0)) return 0;
  const qty = Number.isSafeInteger(count) && count > 0 ? count : 1;
  let dep = 0;
  if (rule.kind === 'percent') dep = Math.round((amount * rule.value) / 100);
  else if (rule.kind === 'fixed') {
    const step = rule.unitStep > 1 ? rule.unitStep : 1;
    dep = rule.perUnit ? rule.value * Math.floor(qty / step) : rule.value;
  }
  if (rule.maxDeposit > 0) dep = Math.min(dep, rule.maxDeposit);
  return Math.min(dep, amount);
}

export function analyzeDepositAndTermsClauses(
  rawExplicitTerms,
  rawExtraClauses = [],
  { sanitizeFn = sanitizePublicTerms, publicMaxLen = 145, fallbackLimit = 4, refundLimit = 0 } = {}
) {
  const explicitTerms = mergeAdjacentDepositModifiers(rawExplicitTerms);
  const extraClauses = mergeAdjacentDepositModifiers(rawExtraClauses);
  const uniq = [...new Set([...explicitTerms, ...extraClauses])];
  const anyDepositContext = uniq.some((c) => Boolean(parseDepositRuleFromClause(c)) || DEPOSIT_WORD.test(c));
  const methodRules = new Map();
  const methodDepositClauses = new Set();
  const addMethodSig = (mKey, sig, clause) => {
    if (!methodRules.has(mKey)) methodRules.set(mKey, []);
    methodRules.get(mKey).push(sig);
    methodDepositClauses.add(clause);
  };
  const formatMethodRuleSig = (r) => {
    const condSig = r.cond ? JSON.stringify(r.cond) : 'all';
    const unitSig = r.perUnit ? `:perUnit:${r.unitStep || 1}` : '';
    const capSig = `:cap=${r.maxDeposit || 0}`;
    return `${r.kind}:${r.value}${unitSig}${capSig}:${condSig}`;
  };
  for (const clause of uniq) {
    const mm = METHOD_CLAUSE_RE.exec(clause);
    if (!mm) continue;
    const mKey = mm[1]
      ? 'bank'
      : mm[2]
        ? 'cash'
        : mm[3]
          ? 'credit_card'
          : mm[4]
            ? 'debit_card'
            : mm[5]
              ? 'card'
              : 'pay';
    const tailText = String(mm[7] || '').trim();
    const parsed = parseDepositRuleFromClause(clause);
    if (parsed) {
      addMethodSig(mKey, formatMethodRuleSig(parsed), clause);
    } else if (DEPOSIT_WORD.test(clause) || BARE_METHOD_EXEMPT_TAIL_RE.test(tailText)) {
      addMethodSig(mKey, 'none', clause);
    } else if (anyDepositContext) {
      const implicit = parseImplicitMethodDepositTail(clause, tailText);
      if (implicit) {
        addMethodSig(mKey, formatMethodRuleSig(implicit), clause);
      }
    }
  }
  const methodGroupSigs = [...methodRules.values()].map((list) => [...new Set(list)].sort().join('|'));
  const hasConflictingMethodDeposit = methodRules.size > 1 && new Set(methodGroupSigs).size > 1;

  const depositRules = [];
  const seenRuleSigs = new Set();
  if (!hasConflictingMethodDeposit) {
    for (const clause of uniq) {
      const parsed = parseDepositRuleFromClause(clause);
      if (parsed) {
        const ruleSig = `${parsed.kind}:${parsed.value}${parsed.perUnit ? `:perUnit:${parsed.unitStep || 1}` : ''}:${parsed.maxDeposit || 0}:${parsed.cond ? JSON.stringify(parsed.cond) : 'all'}`;
        if (seenRuleSigs.has(ruleSig)) continue;
        seenRuleSigs.add(ruleSig);
        depositRules.push({
          kind: parsed.kind,
          value: parsed.value,
          label: parsed.label,
          ...(parsed.perUnit ? { perUnit: true, unitLabel: parsed.unitLabel || '1인당', ...(parsed.unitStep > 1 ? { unitStep: parsed.unitStep } : {}) } : {}),
          ...(parsed.maxDeposit > 0 ? { maxDeposit: parsed.maxDeposit } : {}),
          ...(parsed.summaryLabel && parsed.summaryLabel !== parsed.label ? { summaryLabel: parsed.summaryLabel } : {}),
          ...(parsed.cond ? { cond: parsed.cond } : {}),
        });
        if (Array.isArray(parsed.cond?.days) && parsed.cond.days.length) {
          if (parsed.cond.maxCount > 0) {
            const exemptCond = { days: parsed.cond.days, minAmount: 0, minCount: parsed.cond.maxCount + 1 };
            const exemptSig = `fixed:0:0:${JSON.stringify(exemptCond)}`;
            if (!seenRuleSigs.has(exemptSig)) {
              seenRuleSigs.add(exemptSig);
              depositRules.push({ kind: 'fixed', value: 0, label: '예약금 없음', hiddenSummary: true, cond: exemptCond });
            }
          }
          if (parsed.cond.maxAmount > 0) {
            const exemptCond = { days: parsed.cond.days, minAmount: parsed.cond.maxAmount + 1, minCount: 0 };
            const exemptSig = `fixed:0:0:${JSON.stringify(exemptCond)}`;
            if (!seenRuleSigs.has(exemptSig)) {
              seenRuleSigs.add(exemptSig);
              depositRules.push({ kind: 'fixed', value: 0, label: '예약금 없음', hiddenSummary: true, cond: exemptCond });
            }
          }
        }
      }
    }
  }
  const depositRule = depositRules[0] || null;
  const depositSummaryText = depositRules
    .filter((r) => !r.hiddenSummary)
    .map((r) => r.summaryLabel || r.label)
    .join(', ');
  const stripClause = hasConflictingMethodDeposit ? (c) => c : stripDepositPhraseFromClause;

  const nonDepositUniq = [
    ...new Set(
      uniq
        .filter((c) => !(depositRule && PURE_BALANCE_CLAUSE_RE.test(c)))
        .map(stripClause)
        .filter((c) => c.length >= 2 && !(depositRule && PURE_BALANCE_CLAUSE_RE.test(c)))
    ),
  ];
  const nonDepositExplicit = [
    ...new Set(
      explicitTerms
        .filter((c) => !(depositRule && PURE_BALANCE_CLAUSE_RE.test(c)))
        .map(stripClause)
        .filter((c) => c.length >= 2 && !(depositRule && PURE_BALANCE_CLAUSE_RE.test(c)))
    ),
  ];

  const hoursClauses = nonDepositUniq.filter((c) => HOURS_HINT.test(c) && !CUTOFF_HINT.test(c)).slice(0, 2);
  const pickupClauses = nonDepositUniq.filter((c) => PICKUP_HINT.test(c)).slice(0, 2);
  const cutoffClauses = nonDepositUniq.filter((c) => CUTOFF_HINT.test(c) && !REFUND_HINT.test(c)).slice(0, 2);
  const allRefunds = nonDepositUniq.filter((c) => REFUND_HINT.test(c));
  const refundClauses = refundLimit > 0 ? allRefunds.slice(0, refundLimit) : allRefunds;
  const unparsedDepositClauses = nonDepositUniq.filter(
    (c) => DEPOSIT_WORD.test(c) || (hasConflictingMethodDeposit && (methodDepositClauses.has(c) || METHOD_CLAUSE_RE.test(c)))
  );

  const hoursText = hoursClauses.join(', ');
  const pickupText = pickupClauses.join(', ');
  const cutoffText = cutoffClauses.join(', ');
  const refundText = refundClauses.join(', ');
  const conflictDepositText = hasConflictingMethodDeposit ? unparsedDepositClauses.join(', ') : '';

  const publicClauses = [...new Set([...unparsedDepositClauses, ...pickupClauses, ...cutoffClauses, ...refundClauses])];
  const fallbackClauses = nonDepositExplicit.filter((c) => !HOURS_HINT.test(c));
  const chosenPublic = publicClauses.length
    ? publicClauses
    : (fallbackClauses.length ? fallbackClauses : nonDepositExplicit).slice(0, fallbackLimit);

  const publicTermsSummary = joinTermsPreservingStrict(chosenPublic, publicMaxLen, sanitizeFn);
  const sheetClauses = [...new Set([depositSummaryText, ...hoursClauses, ...(publicClauses.length ? publicClauses : chosenPublic)].filter(Boolean))];
  const sheetTermsSummary = joinTermsPreservingStrict(
    sheetClauses.length ? sheetClauses : nonDepositExplicit.slice(0, 4),
    240,
    sanitizeFn
  );

  return {
    depositRule,
    depositRules,
    depositSummaryText,
    conflictDepositText,
    hoursText,
    cutoffText,
    refundText,
    pickupText,
    publicTermsSummary,
    sheetTermsSummary,
  };
}

function preScrubMultilineSpans(rawTerms) {
  let out = stripRawNul(rawTerms);
  if (!out) return '';
  out = out.replace(ADMIN_ROAD_ADDR_RE, REMOVED_MARK);
  out = out.replace(BARE_ROAD_ADDR_RE, REMOVED_MARK);
  out = out.replace(JIBUN_ADDR_RE, REMOVED_MARK);
  out = out.replace(LABELED_JIBUN_ADDR_RE, `$1${REMOVED_MARK}`);
  out = replaceViaFold(out, PHONE_FOLD_RE, (full, lead, ph, off, whole) => {
    const t = String(ph || '').trim();
    const before = String(whole || '').slice(Math.max(0, off - 18), off + lead.length);
    const hasContactLabel = /(?:전화(?:번호)?|연락처|휴대폰|핸드폰|문의|상담|고객센터|대표번호|콜센터|팩스|ARS)\s*[:：-]?\s*$/i.test(before);
    if (/^1[568]\d{6}$/.test(t) && !hasContactLabel) return full;
    if (/^(?:1600|1800)\D+(?:1[6-9]|2\d)(?:00|30)$/.test(t) && !hasContactLabel) return full;
    return `${lead}${REMOVED_MARK}`;
  });
  return out;
}

export function extractDepositAndTerms(sheet) {
  const sure = sureSheet(sheet);
  const explicitTerms = splitTermsClauses(preScrubMultilineSpans(sure.terms))
    .map((line) => line.trim())
    .filter((line) => line && !UNSURE_LINE.test(line))
    .map((line) => sanitizePublicTerms(line, 140).replace(/[.。]+$/u, '').trim())
    .filter((line) => line.length >= 2 && !CONTACT_ONLY.test(line) && !UNSURE_LINE.test(line));

  return analyzeDepositAndTermsClauses(explicitTerms, [], {
    sanitizeFn: sanitizePublicTerms,
    publicMaxLen: 145,
    fallbackLimit: 4,
    refundLimit: 0,
  });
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
  const depSummary =
    rules.depositSummaryText || rules.depositRule?.summaryLabel || rules.depositRule?.label || rules.conflictDepositText;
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

export async function buildWalletOpening(sheet, { date = '', from = '', bookId } = {}) {
  const raw = cleanSheet(sheet || {});
  const safeSheet = {}, steadySheet = {};
  const steady = datedSheet(raw, {evergreen:true});
  for (const key of Object.keys(raw)) {
    if (!Object.prototype.hasOwnProperty.call(raw, key)) continue;
    const clean = value => key === 'name' ? sanitizeShopName(value) : sanitizePublicTerms(value, key === 'terms' ? 1000 : 600);
    const v = clean(raw[key]);
    // 번호를 가리는 과정에서 12-01-12-10 같은 날짜도 지워질 수 있다. 먼저 기간 한정 줄을 구분한다.
    const kept = steady[key] === raw[key] ? v : steady[key] && clean(steady[key]);
    if (kept && v) steadySheet[key] = kept;
    const lost = v && steady[key]!==raw[key] && dateScope(raw[key]).state!=='plain' && dateScope(v).state==='plain';
    if (v && (!lost || kept)) safeSheet[key] = lost ? kept : v;
  }
  const finalSheet = cleanSheet(safeSheet);
  // 지갑은 저장 뒤에도 쓸 수 있다. 기간이 붙은 가격과 규정은 원문에 보존하되 상시 견적이나 미리 쓴 답으로 승격하지 않는다.
  const sure = sureSheet(steadySheet, {evergreen:true});
  const items = extractPriceCatalog(sure);
  const rules = extractDepositAndTerms(sure);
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
  const { storeKey, legacyStoreKeys } = computeStoreIdentity(raw.name || '', shopName);
  if (bookId !== undefined && (typeof bookId !== 'string' || !/^[a-f0-9]{32}$/.test(bookId))) throw new TypeError('주문 보관함을 다시 확인해 주세요.');
  // 같은 칸에서도 명시된 지점이 다를 수 있다. 직원용 번호와 계정, 보관함 이름을 장부에 싣지 않는다.
  const ledgerKey = bookId && sha256HexSync(JSON.stringify(['wallet:v2',bookId,storeKey,branchMarks(raw)])).slice(0,32);
  const quickReplies = buildQuickReplies({ sheet: sure, items, rules });

  return {
    shopName,
    storeKey,
    legacyStoreKeys: ledgerKey ? [] : legacyStoreKeys,
    ...(ledgerKey ? {ledgerKey} : {}),
    adProduct: '',
    webSheetUrl,
    solioAppUrl,
    pasteFallbackRequired,
    sheetText: sheetText(finalSheet, { date }),
    pasteText: buildSolioPasteBlock(sure, items, rules),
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

function sanitizeWebSheetUrl(raw) {
  if (raw === undefined || raw === null) return WEB_SHEET_ORIGIN;
  const str = String(raw).trim();
  if (!str) return '';
  try {
    const parsed = new URL(str);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function sanitizeSolioAppUrl(raw) {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  return /^synk-solio:sheet\?s=[A-Za-z0-9_-]+$/.test(str) ? str : '';
}

function safeRegexForScript(re) {
  return safeJsonForScript(re.source)
    .replace(/\u00b7/g, '\\\\u00b7')
    .replace(/\u2014/g, '\\\\u2014')
    .replace(/\u2013/g, '\\\\u2013');
}

export function renderWalletHtml(opening) {
  const shopName = String(opening?.shopName || '우리 가게').trim();
  const safeStoreKey =
    typeof opening?.storeKey === 'string' && /^[0-9a-f]{12}$/.test(opening.storeKey)
      ? opening.storeKey
      : sha256HexSync(shopName).slice(0, 12);
  const ledgerKey = opening?.ledgerKey;
  if (ledgerKey !== undefined && (typeof ledgerKey !== 'string' || !/^[a-f0-9]{32}$/.test(ledgerKey))) throw new TypeError('주문 보관함을 다시 확인해 주세요.');
  const safeWebSheetUrl = sanitizeWebSheetUrl(opening?.webSheetUrl);
  const safeSolioAppUrl = sanitizeSolioAppUrl(opening?.solioAppUrl);
  const statePayload = {
    shopName,
    storeKey: safeStoreKey,
    ...(ledgerKey ? {ledgerKey} : {}),
    legacyStoreKeys: !ledgerKey && Array.isArray(opening?.legacyStoreKeys)
      ? opening.legacyStoreKeys.filter((k) => typeof k === 'string' && /^[0-9a-f]{12}$/.test(k))
      : [],
    adProduct: opening?.adProduct || '',
    webSheetUrl: safeWebSheetUrl,
    solioAppUrl: safeSolioAppUrl,
    pasteFallbackRequired: Boolean(opening?.pasteFallbackRequired) || !safeSolioAppUrl,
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
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'">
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

.shell{display:flex;flex-direction:column;height:100vh;height:100dvh;width:100%;max-width:1440px;margin:0 auto;border-left:1px solid var(--line-dark);border-right:1px solid var(--line-dark)}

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
#dep-strip{grid-template-columns:minmax(64px,auto) minmax(42px,auto) minmax(42px,auto) minmax(0,1fr);border-radius:18px;align-items:center}
#dep-strip button{padding:8px 8px;border-radius:15px;white-space:normal;overflow:visible;text-overflow:clip;line-height:1.25;word-break:keep-all}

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
        ${ledgerKey ? '<div class="block-hint">주문 기록 번호 ' + ledgerKey.slice(0,8).toUpperCase() + '<br>같은 브라우저에서 번호가 같은 파일을 열면 주문이 이어집니다. 번호가 없는 예전 주문은 그때 쓰던 파일에서 확인해 주세요.</div>' : ''}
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
  var STORE_KEY = DATA.ledgerKey ? 'synk_solio_wallet_v2_' + DATA.ledgerKey
    : 'synk_solio_wallet_v1_' + (DATA.storeKey && /^[0-9a-f]{12}$/.test(DATA.storeKey) ? DATA.storeKey : simpleKey(DATA.shopName));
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
  function base64UrlToBytes(tok){
    try {
      var b64 = String(tok || '').split('-').join('+').split('_').join('/');
      while (b64.length % 4) b64 += '=';
      var bin = atob(b64), bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    } catch (_e) { return null; }
  }
  function fromBase64Url(tok){
    try {
      var bytes = base64UrlToBytes(tok);
      return bytes ? new TextDecoder().decode(bytes) : '';
    } catch (_e) { return ''; }
  }
  function inflateRawUtf8(src){
    if (!src || !src.length) return '';
    try {
      var pos = 0, bitBuf = 0, bitCnt = 0, out = [], maxOut = 40000;
      function bits(n){
        while (bitCnt < n){
          if (pos >= src.length) throw 1;
          bitBuf |= src[pos++] << bitCnt;
          bitCnt += 8;
        }
        var v = bitBuf & ((1 << n) - 1);
        bitBuf >>>= n; bitCnt -= n;
        return v;
      }
      function buildTree(lens){
        var counts = new Int32Array(16), offs = new Int32Array(16), maxB = 0, i;
        for (i = 0; i < lens.length; i++) if (lens[i]){ counts[lens[i]]++; if (lens[i] > maxB) maxB = lens[i]; }
        var code = 0;
        for (i = 1; i <= 15; i++){ code = (code + counts[i - 1]) << 1; offs[i] = code; }
        var map = {};
        for (i = 0; i < lens.length; i++){
          var l = lens[i];
          if (l){ map[(l << 16) | offs[l]] = i; offs[l]++; }
        }
        return { map: map, maxB: maxB };
      }
      function decodeSym(tree){
        var c = 0;
        for (var l = 1; l <= tree.maxB; l++){
          c = (c << 1) | bits(1);
          var hit = tree.map[(l << 16) | c];
          if (hit !== undefined) return hit;
        }
        throw 1;
      }
      var LBASE = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
      var LEXT = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
      var DBASE = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
      var DEXT = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
      var CLORD = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];
      var bfinal = 0;
      while (!bfinal){
        bfinal = bits(1);
        var btype = bits(2);
        if (btype === 0){
          bitBuf = 0; bitCnt = 0;
          if (pos + 4 > src.length) throw 1;
          var len = src[pos] | (src[pos + 1] << 8); pos += 4;
          if (pos + len > src.length || out.length + len > maxOut) throw 1;
          for (var s = 0; s < len; s++) out.push(src[pos++]);
        } else if (btype === 1 || btype === 2){
          var litTree, distTree, i;
          if (btype === 1){
            var fl = new Int32Array(288), fd = new Int32Array(32);
            for (i = 0; i <= 143; i++) fl[i] = 8;
            for (i = 144; i <= 255; i++) fl[i] = 9;
            for (i = 256; i <= 279; i++) fl[i] = 7;
            for (i = 280; i <= 287; i++) fl[i] = 8;
            for (i = 0; i < 32; i++) fd[i] = 5;
            litTree = buildTree(fl); distTree = buildTree(fd);
          } else {
            var hlit = bits(5) + 257, hdist = bits(5) + 1, hclen = bits(4) + 4;
            var clens = new Int32Array(19);
            for (i = 0; i < hclen; i++) clens[CLORD[i]] = bits(3);
            var cTree = buildTree(clens), allLens = [];
            while (allLens.length < hlit + hdist){
              var sym = decodeSym(cTree);
              if (sym < 16) allLens.push(sym);
              else if (sym === 16){
                var prev = allLens[allLens.length - 1] || 0, rep = bits(2) + 3;
                while (rep--) allLens.push(prev);
              } else if (sym === 17){
                var z1 = bits(3) + 3; while (z1--) allLens.push(0);
              } else {
                var z2 = bits(7) + 11; while (z2--) allLens.push(0);
              }
            }
            litTree = buildTree(allLens.slice(0, hlit));
            distTree = buildTree(allLens.slice(hlit, hlit + hdist));
          }
          for (;;){
            var v = decodeSym(litTree);
            if (v === 256) break;
            if (v < 256){
              if (out.length >= maxOut) throw 1;
              out.push(v);
            } else {
              var li = v - 257, cpLen = LBASE[li] + (LEXT[li] ? bits(LEXT[li]) : 0);
              var di = decodeSym(distTree), cpDist = DBASE[di] + (DEXT[di] ? bits(DEXT[di]) : 0);
              if (cpDist > out.length || out.length + cpLen > maxOut) throw 1;
              for (var k = 0; k < cpLen; k++) out.push(out[out.length - cpDist]);
            }
          }
        } else throw 1;
      }
      return new TextDecoder().decode(new Uint8Array(out));
    } catch (_e) { return ''; }
  }
  function decodeSheetCode(tok){
    var list = [];
    if (!tok) return list;
    if (tok.length > 1 && tok.charAt(0) === 'a'){
      var aStr = fromBase64Url(tok.slice(1));
      if (aStr) list.push(aStr.split('\\u001f').join('\\n'));
    } else if (tok.length > 1 && tok.charAt(0) === 'b'){
      var bBytes = base64UrlToBytes(tok.slice(1));
      var bStr = inflateRawUtf8(bBytes);
      if (bStr) list.push(bStr.split('\\u001f').join('\\n'));
    }
    var rawStr = fromBase64Url(tok);
    if (rawStr && rawStr.indexOf('\\ufffd') < 0) list.push(rawStr.split('\\u001f').join('\\n'));
    return list;
  }
  function walletNormalizePii(str){
    var s = String(str || '').replace(/\\u0000/g, '');
    if (s.normalize) s = s.normalize('NFKC');
    return s.replace(/[\\u2010-\\u2015\\u2212]/g, '-');
  }
  function walletFoldPii(str){
    var raw = String(str || '').replace(/\\u0000/g, ''), out = '';
    for (var i = 0; i < raw.length; i++){
      var c = raw.charCodeAt(i);
      if (c >= 0xff01 && c <= 0xff5e) out += String.fromCharCode(c - 0xfee0);
      else if (c === 0x3000 || c === 0x00a0) out += ' ';
      else if ((c >= 0x2010 && c <= 0x2015) || c === 0x2212) out += '-';
      else out += raw.charAt(i);
    }
    return out;
  }
  function walletIsLuhnValid(digits){
    if (digits.length < 14 || digits.length > 16 || /^(\\d)\\1+$/.test(digits)) return false;
    var sum = 0, alt = false;
    for (var i = digits.length - 1; i >= 0; i--){
      var n = digits.charCodeAt(i) - 48;
      if (n < 0 || n > 9) return false;
      if (alt){ n *= 2; if (n > 9) n -= 9; }
      sum += n; alt = !alt;
    }
    return sum % 10 === 0;
  }
  function walletIsCardBin(digits){
    if (digits.length === 15) return /^3[47]\\d{13}$/.test(digits);
    if (digits.length === 14) return /^3(?:0[0-5]|[689]\\d)\\d{11}$/.test(digits);
    if (digits.length === 16){
      return /^(?:4\\d{3}|5[1-5]\\d{2}|2(?:22[1-9]|2[3-9]\\d|[3-6]\\d{2}|7[01]\\d|720)|3(?:5(?:2[89]|[3-8]\\d)|0[0-5]\\d|[689]\\d{2})|6(?:011|2\\d{2}|4[4-9]\\d|5\\d{2})|94\\d{2})\\d{12}$/.test(digits);
    }
    return false;
  }
  function walletIsCardMatch(raw){
    var trimmed = String(raw || '').trim();
    var digits = trimmed.replace(/\\D/g, '');
    if (digits.length < 14 || digits.length > 16) return false;
    if (!/[\\s.-]/.test(trimmed)) return walletIsCardBin(digits) && walletIsLuhnValid(digits);
    if (/^(?:19|20)\\d{2}/.test(digits)) return false;
    var groups = trimmed.split(/[\\s.-]+/), cleanGroups = [], shape = '';
    for (var gi = 0; gi < groups.length; gi++) if (groups[gi]) cleanGroups.push(groups[gi]);
    shape = cleanGroups.map(function(g){ return g.length; }).join('-');
    if (shape === '4-4-4-4' || shape === '4-6-5' || shape === '4-6-4'){
      return walletIsCardBin(digits) || walletIsLuhnValid(digits);
    }
    if (digits.length === 16){
      var allMult4 = true;
      for (var mj = 0; mj < cleanGroups.length; mj++){
        var gl = cleanGroups[mj].length;
        if (gl !== 4 && gl !== 8 && gl !== 12){ allMult4 = false; break; }
      }
      if (allMult4) return walletIsCardBin(digits) && walletIsLuhnValid(digits);
    }
    return false;
  }
  var WALLET_RRN_SCAN_RE = /(?:^|[^\\d])((?:\\d{6}-|\\d{2}(?:(?:0[13578]|1[02])(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)(?:0[1-9]|[12]\\d|30)|02(?:0[1-9]|1\\d|2\\d))(?:[ \\t]*[-.\\/_][ \\t]*|[ \\t]*))[1-8]\\d{6})(?!\\d)/g;
  var WALLET_RRN_LABEL_SCAN_RE = /(?:주민|외국인)[ \\t]*(?:등록)?[ \\t]*번호\\s*[:：]?\\s*(\\d{6}(?:[ \\t]*[-.\\/_][ \\t]*|[ \\t]*)[1-8]\\d{6})(?!\\d)/g;
  function walletFindSensitiveSpans(folded){
    var spans = [], m;
    if (!folded) return spans;
    WALLET_RRN_LABEL_SCAN_RE.lastIndex = 0;
    while ((m = WALLET_RRN_LABEL_SCAN_RE.exec(folded)) !== null) spans.push([m.index, m.index + m[0].length]);
    WALLET_RRN_SCAN_RE.lastIndex = 0;
    while ((m = WALLET_RRN_SCAN_RE.exec(folded)) !== null) spans.push([m.index + (m[0].length - m[1].length), m.index + m[0].length]);
    var tokens = [], tokRe = /\\d+/g;
    while ((m = tokRe.exec(folded)) !== null) tokens.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
    for (var i = 0; i < tokens.length; i++){
      var digits = '', lens = [], prevEnd = tokens[i].start;
      for (var j = i; j < tokens.length; j++){
        if (j > i){
          var sep = folded.slice(prevEnd, tokens[j].start);
          if (!/^(?:[ \\t]*[-.][ \\t]*|[ \\t]+)$/.test(sep)) break;
        }
        digits += tokens[j].text;
        lens.push(tokens[j].text.length);
        prevEnd = tokens[j].end;
        if (digits.length > 16) break;
        if (digits.length >= 14 && digits.length <= 16){
          var shape = lens.join('-');
          var prevAdj = i > 0 && /^[ \\t]*[-.][ \\t]*$/.test(folded.slice(tokens[i - 1].end, tokens[i].start));
          var nextAdj = j + 1 < tokens.length && /^[ \\t]*[-.][ \\t]*$/.test(folded.slice(tokens[j].end, tokens[j + 1].start));
          var ok = (!prevAdj && !nextAdj && !/^(?:19|20)\\d{2}/.test(digits) && (shape === '4-4-4-4' || shape === '4-6-5' || shape === '4-6-4'))
            ? (walletIsCardBin(digits) || walletIsLuhnValid(digits))
            : (walletIsCardBin(digits) && walletIsLuhnValid(digits));
          if (ok) spans.push([tokens[i].start, tokens[j].end]);
        }
      }
    }
    return spans;
  }
  function walletHasSensitiveIdOrCard(str){
    var list = [walletFoldPii(str), walletNormalizePii(str)];
    for (var li = 0; li < list.length; li++){
      if (list[li] && walletFindSensitiveSpans(list[li]).length > 0) return true;
    }
    return false;
  }
  function walletReplaceViaFold(src, re, fn){
    var f = walletFoldPii(src), res = '', last = 0, m;
    re.lastIndex = 0;
    while ((m = re.exec(f)) !== null){
      var rep = typeof fn === 'function' ? fn.apply(null, m.concat([m.index, f])) : fn;
      if (rep === m[0]) continue;
      if (typeof fn !== 'function' && rep.indexOf('$1') === 0 && m.length > 1) res += src.slice(last, m.index + m[1].length) + rep.slice(2);
      else if (typeof fn === 'function' && m.length > 1 && rep.indexOf(m[1]) === 0) res += src.slice(last, m.index + m[1].length) + rep.slice(m[1].length);
      else res += src.slice(last, m.index) + rep;
      last = m.index + m[0].length;
    }
    return last ? res + src.slice(last) : src;
  }
  var WALLET_PERSON_STOP = /^(?:키워드|특징|가격|금액|품목|매장|가게|공방|식당|카페|고객층|기술|제품군|분야|연락처|성함|상품|상품권|메뉴|메뉴판|제품|서비스|이사|사례|기업|브랜드|고객|업종|사업|아이템|작품|모델|성과|지표|이미지|번호|전화|메일|주소|경력|약력|소개|인사|역할|직함|한명|한분|본인|자신|혼자|이력|포함|변경|확인|부재|불일치|일치|서명|사정|이름|요청|직접|대리|동반|방문|입장|수령|픽업|배송|재배송|발송|입금|송금|결제|취소|환불|교환|반품|예약|주문|접수|신청|등록|지정|선택|동의|필수|불가|가능|금지|제한|원칙|기준|전용|우선|한정|제외|명의|정보|내역|문의|상담|안내|연락|전원|일동|미만|이상|이하|초과|이내|외|외에|외에는|없음|미정|별도|동일|누락|오류|착오|지연|변심|과실|귀책|부담|책임|신분증|신분|실명|한글|영문|현장|사전|사후|당일|전일|전날|익일|평일|주말|연중|오전|오후|야간|새벽|미입금|미결제|미수령|미방문|미확인|선입금|선결제|선불|후불|착불|완납|전액|잔금|예약금|보증금|계약금|위약금|수수료|배송비|배달비|택배비|출장비|추가금|현금|카드|무통장|영수증|세금계산서|현금영수증|지참|제시|작성|기재|입력|표기|자동|즉시|추가|기본|일반|개인|법인|단체|학생|성인|보호자|동반자|대리인|원장|원장님|사장|사장님|선생님|실장님|디자이너|직강|추천|특선|선물|답례품|문자|사유|방식|경로|스티커|볼펜|수건|족발|돈까스|순대국|떡케이크|수제청|필라테스|커트|컷|염색|펌|레슨|케이크|원두|김밥|김치|도시락|꽃다발|꽃바구니|음식|디저트|쿠키|마카롱|타르트|베이글|샌드위치|샐러드|파스타|국밥|냉면|밀면|치킨|피자|떡볶이|반찬|한우|한과|한식|백반|전골|강정|송편|홍차|세트|코스|수업|클래스|패키지|촬영|시술)$/;
  function walletIsPersonStop(w){
    return WALLET_PERSON_STOP.test(w) || (w.length >= 3 && /(?:시|중|전|후)$/.test(w) && WALLET_PERSON_STOP.test(w.slice(0, -1)));
  }
  var WALLET_MENU_ONLY_STOP_RE = new RegExp(${safeRegexForScript(MENU_ONLY_STOP_RE)});
  var WALLET_FIRM_STOP = new RegExp(${safeRegexForScript(FIRM_STOP)});
  var WALLET_BANK_ACC_RE = new RegExp(${safeRegexForScript(BANK_ACC_FOLD_RE)}, 'g');
  var WALLET_LABELED_ACC_RE = new RegExp(${safeRegexForScript(LABELED_ACC_FOLD_RE)}, 'g');
  var WALLET_PHONE_RE = new RegExp(${safeRegexForScript(PHONE_FOLD_RE)}, 'g');
  var WALLET_ADMIN_ROAD_RE = new RegExp(${safeRegexForScript(ADMIN_ROAD_ADDR_RE)}, 'g');
  var WALLET_BARE_ROAD_RE = new RegExp(${safeRegexForScript(BARE_ROAD_ADDR_RE)}, 'g');
  var WALLET_JIBUN_RE = new RegExp(${safeRegexForScript(JIBUN_ADDR_RE)}, 'g');
  var WALLET_LABELED_JIBUN_RE = new RegExp(${safeRegexForScript(LABELED_JIBUN_ADDR_RE)}, 'g');
  var WALLET_ROLE_PERSON_RE = new RegExp(${safeRegexForScript(ROLE_CHAIN_PERSON_RE)}, 'g');
  var WALLET_STEP_PERSON_RE = new RegExp(${safeRegexForScript(new RegExp(`^(${PERSON_TOKEN_SRC})((?:${PERSON_SEP_SRC}${PERSON_TOKEN_SRC})*)$`))});
  var WALLET_NEXT_PERSON_RE = new RegExp(${safeRegexForScript(new RegExp(`^(${PERSON_SEP_SRC})(${PERSON_TOKEN_SRC})([\\s\\S]*)$`))});
  var WALLET_COLON_FIRM_RE = new RegExp(${safeRegexForScript(COLON_FIRM_RE)}, 'g');
  var WALLET_CORP_PREFIX_RE = new RegExp(${safeRegexForScript(CORP_PREFIX_RE)}, 'g');
  var WALLET_CORP_SUFFIX_RE = new RegExp(${safeRegexForScript(CORP_SUFFIX_RE)}, 'g');

  function sanitizePublicItemName(raw){
    var s = String(raw || '').replace(/\\u0000/g, '').trim();
    if (!s || walletHasSensitiveIdOrCard(s)) return '';
    var cleaned = sanitizeWalletDraftText(s, s);
    if (!cleaned || cleaned === '남기지 않음') return '';
    cleaned = cleaned.replace(/(?:(?:국민|신한|우리|하나|농협|기업|산업|수협|카카오뱅크|카뱅|카카오(?=(?:은행|뱅크)|[ \\t]*계좌)|토스뱅크|토뱅|토스(?=(?:은행|뱅크)|[ \\t]*계좌)|케이뱅크|케뱅|축협|SC제일|제일|씨티|대구|부산|경남|광주|전북|제주|새마을금고|새마을|신협|우체국(?![ \\t]*(?:택배|등기|소포|우편|송장|운송장|EMS))|IBK|KB|NH)(?:은행|뱅크)?(?:[ \\t]+계좌(?:번호)?)?|입금\\s*계좌|정산\\s*계좌|계좌\\s*번호|계좌)[ \\t]*[:：]?[ \\t]*\\[계좌\\]/g, ' ');
    cleaned = cleaned.replace(/(?:픽업\\s*주소|전화(?:번호)?|연락처|휴대폰|핸드폰|팩스|이메일|메일|문의|상담|담당자명?|담당자?|성명|예약자명?|입금자명?|예금주명?|수령인명?|주문자명?|대표이사명?|대표자명?|공동대표명?|창업자명?|대표명|대표|대표원장님?|원장님?|사장님?|회사명|기업명|상호명|업체명|법인명|고객사|거래처|협력사|납품처|계좌(?:번호)?|입금\\s*계좌|정산\\s*계좌|입금은?|사업자(?:등록)?번호|배송지|수령지|받는\\s*곳|보낼\\s*곳|소재지|주소|위치)?[ \\t]*[:：-]?[ \\t]*\\[(?:주문확인링크|가게한장링크|이메일|사업자번호|계좌|연락처|주소|사람|회사)\\](?:[ \\t]*(?:[,，\\/]|및|와|과)[ \\t]*\\[(?:사람|회사)\\])*/g, ' ');
    cleaned = cleaned.replace(/\\[(?:주문확인링크|가게한장링크|이메일|사업자번호|계좌|연락처|주소|사람|회사)\\]/g, ' ');
    cleaned = cleaned.replace(/\\(\\s*\\)|\\[\\s*\\]/g, ' ').replace(/\\s+/g, ' ').replace(/^[,/\\s:：-]+|[,/\\s:：-]+$/g, '').trim();
    return cleaned.slice(0, 48).trim();
  }

  function sanitizeWalletDraftText(rawText, rawItem){
    var rawClean = String(rawText || '').replace(/\\u0000/g, '').trim();
    var itemClean = String(rawItem || '').replace(/\\u0000/g, '').trim();
    if (!rawClean) return '';
    if (walletHasSensitiveIdOrCard(rawClean) || walletHasSensitiveIdOrCard(itemClean)) return '남기지 않음';
    var text = walletFoldPii(rawClean);
    var hashRe = /\\/confirm\\/?#([A-Za-z0-9_-]+)/g, hm;
    while ((hm = hashRe.exec(text)) !== null){
      var decoded = fromBase64Url(hm[1]);
      if (decoded && walletHasSensitiveIdOrCard(decoded)) return '남기지 않음';
    }
    var sheetRe = /(?:#sheet=|synk-solio:sheet\\?s=)([A-Za-z0-9_-]+)/g, sm;
    while ((sm = sheetRe.exec(text)) !== null){
      var sList = decodeSheetCode(sm[1]);
      for (var si = 0; si < sList.length; si++){
        if (sList[si] && walletHasSensitiveIdOrCard(sList[si])) return '남기지 않음';
      }
    }
    var out = rawClean
      .replace(/\\/confirm\\/?#[A-Za-z0-9_-]+/g, '/confirm/#[주문확인링크]')
      .replace(/#sheet=[A-Za-z0-9_-]+/g, '#sheet=[가게한장링크]')
      .replace(/synk-solio:sheet\\?s=[A-Za-z0-9_-]+/g, 'synk-solio:sheet?s=[가게한장링크]');
    out = walletReplaceViaFold(out, /[A-Za-z0-9._%+-]+@[A-Za-z0-9가-힣-]+(?:\\.[A-Za-z0-9가-힣-]+)*(?:\\.[A-Za-z]{2,}|\\.[Xx][Nn]--[A-Za-z0-9-]{2,}|\\.(?:한국|닷컴|닷넷))/g, '[이메일]');
    out = walletReplaceViaFold(out, /(^|[^0-9.-]|[^0-9][.-])(\\d{3}[ \\t]*-[ \\t]*\\d{2}[ \\t]*-[ \\t]*\\d{5}|\\d{3}\\.\\d{2}\\.\\d{5}|\\d{3}[ \\t]+\\d{2}[ \\t]+\\d{5})(?!\\d|[.-]\\d)/g, '$1[사업자번호]');
    out = walletReplaceViaFold(out, /((?:사업자[ \\t]*(?:등록)?[ \\t]*번호)[ \\t]*[:：]?[ \\t]*)(\\d{3}[ \\t.-]*\\d{2}[ \\t.-]*\\d{5})(?!\\d)/g, '$1[사업자번호]');
    out = walletReplaceViaFold(out, WALLET_LABELED_ACC_RE, function(full, labelPart, numPart){
      var digits = String(numPart || '').replace(/\\D/g, '');
      if (digits.length < 9 || digits.length > 16) return full;
      return labelPart + ' [계좌]';
    });
    out = walletReplaceViaFold(out, WALLET_BANK_ACC_RE, function(full, bankPart, numPart, off, whole){
      var rawNum = String(numPart || '');
      var compact = rawNum.replace(/\\s+/g, '');
      var digits = compact.replace(/\\D/g, '');
      if (digits.length < 9 || digits.length > 16) return full;
      if (/^(?:19|20)\\d{2}-(?:0?[1-9]|1[0-2])-/.test(compact)) return full;
      var restNoBankNum = String(full || '').slice(String(bankPart || '').length).replace(rawNum, ' ').replace(/번(?!길|지|[가-힣])/g, ' ');
      var hasHld = /[가-힣]{2,4}/.test(restNoBankNum);
      var bCtx = String(whole || '').slice(Math.max(0, off - 24), off);
      var aCtx = String(whole || '').slice(off + full.length, off + full.length + 24);
      var hasTx = /(?:입금|송금|이체|계좌|예금주|무통장)/.test(bCtx) || /(?:입금|송금|이체|계좌|예금주|무통장)/.test(aCtx);
      var hasExpBank = /(?:은행|뱅크|금고|신협|수협|축협|농협|우체국|계좌|카뱅|토뱅|케뱅|IBK|KB|NH|SC|씨티)/.test(String(bankPart || ''));
      if (!hasExpBank && rawNum.indexOf('-') < 0 && !hasHld && !hasTx){
        var grps = rawNum.trim().split(/\\s+/);
        var allPrice = grps.length >= 2;
        for (var gi = 0; gi < grps.length; gi++){
          if (!/^[1-9]\\d{2,5}$/.test(grps[gi]) || !/00$/.test(grps[gi])){ allPrice = false; break; }
        }
        if (allPrice) return full;
      }
      return bankPart + ' [계좌]';
    });
    out = walletReplaceViaFold(out, WALLET_PHONE_RE, function(full, lead, ph, off, whole){
      var t = String(ph || '').trim();
      var before = String(whole || '').slice(Math.max(0, off - 18), off + lead.length);
      var hasLabel = /(?:전화(?:번호)?|연락처|휴대폰|핸드폰|문의|상담|고객센터|대표번호|콜센터|팩스|ARS)\\s*[:：-]?\\s*$/i.test(before);
      if (/^1[568]\\d{6}$/.test(t) && !hasLabel) return full;
      if (/^(?:1600|1800)\\D+(?:1[6-9]|2\\d)(?:00|30)$/.test(t) && !hasLabel) return full;
      return lead + '[연락처]';
    });
    out = walletReplaceViaFold(out, /(^|[^A-Za-z0-9.-]|[^A-Za-z0-9][.-])(\\d{3,6}[ \\t]*-[ \\t]*\\d{2,6}[ \\t]*-[ \\t]*\\d{4,8}|\\d{2,6}[ \\t]*-[ \\t]*\\d{2,6}[ \\t]*-[ \\t]*\\d{2,6}[ \\t]*-[ \\t]*\\d{1,6})(?![A-Za-z0-9]|[.-][A-Za-z0-9])/g, function(full, lead, cand, off, whole){
      var compact = cand.replace(/\\s+/g, '');
      var dLen = compact.replace(/\\D/g, '').length;
      if (dLen < 10 || dLen > 14) return full;
      if (/^(?:19|20)\\d{2}-/.test(compact)) return full;
      if (/^\\d{2}(?:(?:0[13578]|1[02])(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)(?:0[1-9]|[12]\\d|30)|02(?:0[1-9]|1\\d|2\\d))-\\d{2}-\\d{3,4}$/.test(compact)) return full;
      var before = String(whole || '').slice(Math.max(0, off - 20), off + lead.length);
      if (/(?:주문|예약|접수|고객|회원|상품|품목|운송장|송장|등기|소포|[가-힣A-Za-z]*택배|대한통운|ISBN|ISSN|특허|승인|인증|일련|모델|시리얼|바코드|관리|문서|청구|영수증)[ \\t]*(?:번호|코드|No\\.?|#)?[ \\t]*[:：#-]?[ \\t]*$/i.test(before)) return full;
      return lead + '[계좌]';
    });
    out = out.replace(WALLET_ADMIN_ROAD_RE, '[주소]');
    out = out.replace(WALLET_BARE_ROAD_RE, '[주소]');
    out = out.replace(WALLET_JIBUN_RE, '[주소]');
    out = out.replace(WALLET_LABELED_JIBUN_RE, '$1[주소]');
    out = out.replace(WALLET_ROLE_PERSON_RE, function(full, pre, chain, offset, whole){
      var hasColon = /[:：]/.test(pre);
      var roleTrim = pre.replace(/[:：\\s]+$/, '').trim();
      var headMatch = WALLET_STEP_PERSON_RE.exec(String(chain || ''));
      if (!headMatch) return full;
      var firstRaw = headMatch[1];
      var first = firstRaw.replace(/\\([^()]*\\)$/, '');
      function walletStripPersonSuffix(w){
        return w.replace(/(?:님|씨)?(?:이었습니다|였습니다|이십니다|입니다|이에요|예요|(?:으로|로)(?:만|요)?|이요|은|는|이|가|의|와|과|을|를|도|에게|에서|에|께|랑|까지|부터|만)?$/, '');
      }
      function walletHasHonorificTail(w){
        return /(?:님|씨)(?:이었습니다|였습니다|이십니다|입니다|이에요|예요|(?:으로|로)(?:만|요)?|이요|은|는|이|가|의|와|과|을|를|도|에게|에서|에|께|랑|까지|부터|만)?$/.test(w);
      }
      var firstStem = walletStripPersonSuffix(first);
      var isMenuPrefixRole = (!hasColon && roleTrim === '대표') || /^(?:대표원장님?|원장님?|사장님?)$/.test(roleTrim);
      var tailAfterFirst = String(whole || '').slice(offset + pre.length + firstRaw.length, offset + pre.length + firstRaw.length + 32);
      if (isMenuPrefixRole && /^[ \\t]*(?:\\([^)\\n]{1,20}\\)[ \\t]*)?(?:₩[ \\t]*\\d|\\d[\\d,.\\s]*(?:만|천|백)?[ \\t]*원)/.test(tailAfterFirst)) return full;
      var isExplicitNameField = hasColon && /^(?:성명|담당자명?|예약자명?|입금자명?|예금주명?|수령인명?|주문자명?|수취인)$/.test(roleTrim);
      function checkWalletStop(w){
        return isExplicitNameField ? (walletIsPersonStop(w) && !WALLET_MENU_ONLY_STOP_RE.test(w)) : (walletIsPersonStop(w) || WALLET_MENU_ONLY_STOP_RE.test(w));
      }
      if (!firstStem || checkWalletStop(first) || checkWalletStop(firstStem)) return full;
      if (!hasColon && /^(?:대표|예약자|입금자|예금주|수령인|주문자|수취인)$/.test(roleTrim) && /^[가-힣]+$/.test(first)){
        if (!walletHasHonorificTail(first) && (firstStem.length < 2 || firstStem.length > 3 || !/^[김이박최정강조윤장임한오서신권황안송류유홍전고문양손배백허남심노하곽성차주우구라민진나지엄채원천방공현함변염여추도소석선설마길연위표명기반왕금옥육인맹제모탁국어은편용예봉경사부]/.test(firstStem))) return full;
      }
      var maskedPrefix = '[사람]';
      var rest = headMatch[2] || '';
      while (rest){
        var nm = WALLET_NEXT_PERSON_RE.exec(rest);
        if (!nm) break;
        var baseTok = nm[2].replace(/\\([^()]*\\)$/, '');
        var stem = walletStripPersonSuffix(baseTok);
        if (!stem || checkWalletStop(baseTok) || checkWalletStop(stem)) break;
        maskedPrefix += nm[1] + '[사람]';
        rest = nm[3] || '';
      }
      return pre + maskedPrefix + rest;
    });
    out = out.replace(WALLET_COLON_FIRM_RE, function(full, pre, firm){
      var bare = String(firm || '').replace(/^(?:주식회사|유한회사|㈜|\\(주\\))[ \\t]*/, '').trim();
      if (!bare || WALLET_FIRM_STOP.test(bare)) return full;
      return pre + '[회사]';
    });
    out = out.replace(WALLET_CORP_PREFIX_RE, '$1[회사]');
    out = out.replace(WALLET_CORP_SUFFIX_RE, '$1[회사]');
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
    if (c.maxAmount && amount > c.maxAmount) return false;
    if (c.maxCount && count > c.maxCount) return false;
    if (Array.isArray(c.days) && c.days.length){
      if (!/^\\d{4}-\\d\\d-\\d\\d$/.test(isoDate)) return false;
      var parts = isoDate.split('-');
      var dow = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay();
      if (c.days.indexOf(dow) < 0) return false;
    }
    return true;
  }

  // 읽지 못한 장부를 빈 장부로 덮지 않는다. 다음 동작에서 다시 읽고 임시 주문과 합친다.
  var ordersUnread;
  function loadOrders(){
    var primary = [];
    ordersUnread = true;
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var parsed = raw === null ? [] : JSON.parse(raw);
      if (!Array.isArray(parsed) || parsed.some(function(row){ return !row || !row.id; })) throw new Error('기록 형식');
      primary = parsed;
      ordersUnread = false;
    } catch (_e) {
      document.getElementById('status-right').textContent = '기존 주문을 열 수 없어 새 기록은 이 창에만 남습니다.';
    }
    // 이름밖에 없는 옛 주문은 어느 지점인지 모른다. 새 장부로 가져오지 않는다.
    if (DATA.ledgerKey) return mergeOrderLists(primary, []);
    var extraKeys = [];
    if (DATA.shopName && DATA.shopName !== '우리 가게' && DATA.shopName.normalize){
      var altForms = [DATA.shopName.normalize('NFC'), DATA.shopName.normalize('NFKC')];
      for (var ai = 0; ai < altForms.length; ai++){
        extraKeys.push('synk_solio_wallet_v1_' + simpleKey(altForms[ai]));
      }
    }
    if (Array.isArray(DATA.legacyStoreKeys)){
      for (var li = 0; li < DATA.legacyStoreKeys.length; li++){
        if (DATA.legacyStoreKeys[li]) extraKeys.push('synk_solio_wallet_v1_' + DATA.legacyStoreKeys[li]);
      }
    }
    var seenKeys = {};
    seenKeys[STORE_KEY] = true;
    for (var ki = 0; ki < extraKeys.length; ki++){
      var altKey = extraKeys[ki];
      if (!seenKeys[altKey]){
        seenKeys[altKey] = true;
        try {
          var altRaw = localStorage.getItem(altKey);
          var altParsed = altRaw ? JSON.parse(altRaw) : [];
          if (Array.isArray(altParsed) && altParsed.length){
            primary = mergeOrderLists(primary, altParsed);
          }
        } catch (_e2) {}
      }
    }
    return mergeOrderLists(primary, []);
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
    if (ordersUnread) return false;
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

  function findActiveDepositRule(draftDate, amount, count){
    var matched = [];
    for (var ri = 0; ri < ruleDeps.length; ri++){
      if (matchesDepositCondition(ruleDeps[ri], draftDate, amount, count)) matched.push(ruleDeps[ri]);
    }
    if (!matched.length) return null;
    matched.sort(function(a, b){
      var ac = a.cond, bc = b.cond;
      if (Boolean(ac) !== Boolean(bc)) return bc ? 1 : -1;
      if (!ac || !bc) return 0;
      if ((bc.minAmount || 0) !== (ac.minAmount || 0)) return (bc.minAmount || 0) - (ac.minAmount || 0);
      if ((bc.minCount || 0) !== (ac.minCount || 0)) return (bc.minCount || 0) - (ac.minCount || 0);
      var aDaySpec = (Array.isArray(ac.days) && ac.days.length) ? (7 - ac.days.length) : 0;
      var bDaySpec = (Array.isArray(bc.days) && bc.days.length) ? (7 - bc.days.length) : 0;
      return bDaySpec - aDaySpec;
    });
    return matched[0];
  }

  function currentDraft(){
    var picked = catalog[state.selectedIdx] || catalog[0];
    var needCustom = Boolean(picked.custom || picked.price === 0);
    var rawName = needCustom ? state.customName : (picked.item || '');
    var name = sanitizePublicItemName(rawName);
    var unitPrice = (!picked.custom && picked.price > 0) ? picked.price : state.customPrice;
    var count = state.count;
    var amount = unitPrice > 0 ? Math.round(unitPrice * count) : 0;
    var draftDate = state.date, draftTime = state.time, draftId = state.draftId;
    var matchedRule = ruleDeps.length ? findActiveDepositRule(draftDate, amount > 0 ? amount : 1, count) : null;
    var deposit = 0;
    if (amount > 0){
      if (state.depMode === '30') deposit = Math.round(amount * 0.3);
      else if (state.depMode === '50') deposit = Math.round(amount * 0.5);
      else if (state.depMode === 'rule' && ruleDeps.length){
        var activeRule = findActiveDepositRule(draftDate, amount, count);
        if (activeRule){
          matchedRule = activeRule;
          var uStep = activeRule.unitStep > 1 ? activeRule.unitStep : 1;
          var rawRuleDep = activeRule.kind === 'percent' ? Math.round(amount * activeRule.value / 100) : (activeRule.perUnit ? activeRule.value * Math.floor(count / uStep) : activeRule.value);
          if (activeRule.maxDeposit > 0 && rawRuleDep > activeRule.maxDeposit) rawRuleDep = activeRule.maxDeposit;
          deposit = Math.min(rawRuleDep, amount);
        } else {
          matchedRule = null;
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
      ruleLabel: ruleDeps.length ? (matchedRule ? matchedRule.label : '예약금 없음') : '',
      confirmUrl: confirmUrl, replyMark: replyMark, message: message
    };
  }

  function updateSlip(){
    document.getElementById('qty-val').textContent = state.count + '개';
    var d = currentDraft();
    if (ruleDeps.length && d.ruleLabel){
      depRuleBtn.textContent = d.ruleLabel;
    }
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
          : '답장은 복사했습니다. 새 주문은 이 창에만 남으니 닫기 전에 원장 기록을 저장해 주세요.');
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
          : '링크는 복사했습니다. 새 주문은 이 창에만 남으니 닫기 전에 원장 기록을 저장해 주세요.');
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
      ledgerKey: DATA.ledgerKey,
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
      a.download = '솔리오원장기록' + (DATA.ledgerKey ? '_' + DATA.ledgerKey.slice(0,8).toUpperCase() : '') + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
      showToast(ordersUnread ? '열지 못한 주문은 제외하고 이 창의 기록만 저장했습니다.' : '원장 기록 파일을 저장했습니다.');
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
  if (DATA.webSheetUrl && /^https:\\/\\//i.test(DATA.webSheetUrl)){
    webLink.href = DATA.webSheetUrl;
  } else {
    webLink.removeAttribute('href');
    webLink.hidden = true;
  }
  var appLink = document.getElementById('link-solio-app');
  if (DATA.solioAppUrl && !DATA.pasteFallbackRequired && /^synk-solio:sheet\\?s=[A-Za-z0-9_-]+$/.test(DATA.solioAppUrl)){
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

export async function downloadReplyWallet(sheet, { date = '', from = '', doc = globalThis.document, urlApi = globalThis.URL, book } = {}) {
  let opening, html, filename;
  try {
    if (book === null) return {ok:false};
    // 옛 화면이나 기기 보관이 안 되는 창도 상호만 같은 다른 파일과 주문을 섞지 않는다.
    const bookId = book === undefined
      ? Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2,'0')).join('')
      : book.id;
    if (!bookId) return {ok:false};
    opening = await buildWalletOpening(sheet, { date, from, bookId });
    if (book && !book.ready()) return {ok:false};
    html = renderWalletHtml(opening);
    const number = !book || !book.saved || book.numbered ? opening.ledgerKey.slice(0,8).toUpperCase() : '';
    filename = walletFilename(opening.shopName);
    if (number) filename = filename.replace(/\.html$/, '_' + number + '.html');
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
    return { ok: true, filename, html, opening, number };
  } catch {
    return { ok: false, filename, html, opening };
  }
}
