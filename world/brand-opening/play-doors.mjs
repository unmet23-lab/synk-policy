// 「놀이」의 새 게임이 사는 주소(2026-12-30 유호님 「나머지는 전부 내려」 — 옛 한국어 놀이 열하나를 내리고 이 다섯으로 잇는다).
// hangul은 「한글 만나기」의 새 자리인 골목(HANGUL 365)이다. 골목이 열린 2026-12-31에 옛 한글 무대를 내리고 이었다.
// 계정 틀(iframe)에 앉히지 않고 그 주소로 바로 간다. 브라우저의 뒤로 가기로 WORLD에 돌아온다.
const LANGS=['ko','en','mn'];
export const PLAY_DOORS=Object.freeze({kitchen:'/try/kitchen/',song:'/level/?play=song',road:'/level/?play=road',case:'/level/?play=case',blank:'/try/blank-slice/',hangul:'/korean/mongle/'});
// 내린 놀이의 이름 → 그 자리를 이어받은 게임. 하다 만 옛 기록이나 옛 단추가 이 이름으로 와도 막다른 곳이 되지 않게 지우지 않고 둔다.
// 둘째 줄은 같은 놀이의 폴더 이름이다. 계정 화면의 ?play= 링크와 수업 과제가 이 이름으로 부른다.
export const PLAY_MOVED=Object.freeze({runner:'road',racing:'road',subway:'road',rhythm:'song',rally:'song',entry:'case',board:'case',order:'kitchen',snap:'hangul',blank:'blank',
 'korean-runner':'road','korean-racing':'road','subway-rush':'road','korean-rhythm':'song','talk-rally':'song','entry-check':'case','board-decode':'case','story-classroom':'case','order-rush':'kitchen','snap-words':'hangul','word-magic':'hangul','hangul-stage':'hangul','blank-slice':'blank'});
const own=(table,id)=>Object.prototype.hasOwnProperty.call(table,id)?table[id]:null;
/** 새 게임이나 내린 놀이의 이름을 주소로. 고른 화면 언어(ko · en · mn)를 함께 넘긴다. 모르는 이름이면 null. */
export function playDoor(id,lang=''){
 const path=own(PLAY_DOORS,own(PLAY_MOVED,id)||id);if(!path)return null;
 return LANGS.includes(lang)?`${path}${path.includes('?')?'&':'?'}lang=${lang}`:path;
}
