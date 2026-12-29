// synk.im 도구 이름 점검. synk-policy main에 올라갈 때마다 GitHub Actions에서 돈다(.github/workflows/site-check.yml).
// 공개 글, 데이터, MP3 태그에 제작 도구 이름(음악·영상·그림·음성 생성 도구와 음성 모델 이름, 작업을 검수하는 AI 이름, 한글 표기 포함)과 작업 PC의 경로가 없는지 저장소 파일로 본다.
// 개인정보·약관처럼 처리 업체를 적어야 하는 곳과 도구 사용법 안내(brief)는 뺀다(2026-10-02 원칙). AI 도구를 고르는 책(ai/manual)도 도구 이름이 곧 내용이라 뺀다(2026-12-01).
// 찾을 이름 목록은 이 저장소가 공개라 검색에 걸리지 않게 base64로 적었다. 공개 도구(SYNK-appsscript의 tools/공개.js)가 아래 규칙 줄을 그대로 읽어, 올리기 전에도 같은 것을 본다.
// 화면은 여기서 보지 않는다(2026-12-26). 공개 도구가 올리기 전에 로컬에서 재고, 올린 뒤 이번에 바뀐 쪽을 손님처럼 걸어 보며, 나머지는 새벽마다 걷는다.
// Usage: node .github/site-check/check.mjs
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';

const git = (...a) => execFileSync('git', a, {encoding: 'buffer', maxBuffer: 1 << 30});
const problems = [];
const skipDir = /(^|\/)(vendor|node_modules)\//;
const skipPage = /^((en\/)?(privacy|terms|data-deletion|brief|ai\/manual)\/|ai\/book\/index\.html$)/;
// 질문창 엔진은 “그림 만드는 AI는 뭘 써요?” 같은 질문을 알아듣는 단어 목록을 코드로 갖고 있다(표기가 아니다).
// 솔리오 AI 컨시어지 위젯 로더(concierge-widget.js)는 공식 상담 위젯 스크립트 주소를 불러오는 코드로 제작 도구 표기가 아니다(2026-12-08).
const skipFile = /(^|\/)(knowledge-engine|concierge-widget)\.js$/;
const listOf = b64 => new RegExp(Buffer.from(b64, 'base64').toString('utf8'), 'i');
// 다른 낱말 속에 든 꼴에 걸리지 않게 몇 이름은 앞 글자 조건을 붙였다(2026-10-20). 작업을 검수하는 AI 이름은 2026-10-23에 더했다(영문은 낱말 경계로).
const words = listOf('c3Vub3xoaWdnc2ZpZWxkfG5hbm8gYmFuYW5hfG1pZGpvdXJuZXl8Z3B0Wy0gXWltYWdlfGVkZ2VbLV8gXXR0c3xlbGV2ZW5sYWJzfHR5cGVjYXN0fGdlbWluaS1bMC05XVtcdy4tXSp0dHN8a28tS1ItW0EtWmEtel0rTmV1cmFsfG1hZGUgd2l0aCAoc3Vub3x1ZGlvKXxncHRbLSBdP+ydtOuvuOyngHzsp4DtlLzti7B8Y29kZXh8c2VlZGFuY2V8XGJrbGluZ3xkZW11Y3N87YOA7J6F7LqQ7Iqk7Yq4fO2eieyKpO2VhOuTnHzrgpjrhbggP+uwlOuCmOuCmHxzeW5rLXZlbmRvcnwoPzwhW1x3Li1dKVwudG1wW1xcL118KD88IVvqsIAt7Z6jXSkoPzrtgbTroZzrk5x87KCc66+464KY7J20fOyImOuFuHztjpjsnbTruJR87JWE66W06rOkfOyVhOyKpO2KuOudvCl8XGIoPzpmYWJsZXxhcmdvbilcYg==');
const tagWords = listOf('c3Vub3xcYnVkaW9cYnxnZW1pbml8ZWxldmVubGFic3x0eXBlY2FzdHxvcGVuYWl8ZWRnZVstXyBdP3R0cw==');
const files = git('ls-files', '-z').toString('utf8').split('\0').filter(Boolean);
let scanned = 0;
for (const f of files) {
  if (skipDir.test(f) || skipPage.test(f) || skipFile.test(f) || f.startsWith('.github/')) continue;
  if (/\.(html|js|mjs|css|json|txt|xml|md|svg|webmanifest)$/i.test(f)) {
    // 글꼴·그림을 글자로 넣은 data: 주소와 긴 base64 덩어리는 우연히 겹치는 글자가 있어 빼고 본다.
    const text = fs.readFileSync(f, 'utf8').replace(/data:[^"')\s]+/g, '').replace(/[A-Za-z0-9+/=]{300,}/g, '');
    const m = text.match(words);
    scanned++;
    if (m) problems.push(`${f}: “${text.slice(Math.max(0, m.index - 30), m.index + 40).replace(/\s+/g, ' ')}”`);
  } else if (/\.mp3$/i.test(f)) {
    const head = fs.readFileSync(f).subarray(0, 8192).toString('latin1');
    scanned++;
    const m = head.match(tagWords);
    if (head.startsWith('ID3') && m) problems.push(`${f}: MP3 태그에 “${m[0]}”`);
  }
}

const summary = [`## synk.im 도구 이름 점검: ${problems.length ? `문제 ${problems.length}개` : `문제 없음(파일 ${scanned}개 봄)`}`, ...problems.map(p => `- ${p}`)].join('\n');
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
console.log(summary);
process.exit(problems.length ? 1 : 0);
