// experiences/school-front/school-people-lines.mjs
var SCOPE = Object.freeze({ domain: "LAB", workspace: "world.people", subject: "self" });
var LANGS = Object.freeze(["ko", "en", "mn"]);
var LEVELS = Object.freeze(["word", "easy", "normal"]);
var t = (ko, en, mn) => Object.freeze({ ko, en, mn });
var SCHOOL_PEOPLE = Object.freeze({
  seoha: {
    id: "seoha",
    color: "#FFA98F",
    room: "cafe",
    name: t("서하", "Seoha", "Сөха"),
    role: t("2학년 · 동아리 카페", "Year 2 · Club café", "2-р курс · Клубын кафе"),
    met: { kind: "gate" },
    knows: ["memory", "back", "solo", "rechecked", "closed", "place", "scene", "resume", "returned", "due", "exam"]
  },
  moon: { id: "moon", color: "#B5DDA4", room: "library", name: t("문지영 교수", "Prof. Moon", "Мүн Жиён багш"), role: t("지도교수 · 도서관", "Your advisor · Library", "Удирдагч багш · Номын сан"), met: { kind: "scene", episode: 1 }, knows: ["place", "scene", "due"] },
  imo: { id: "imo", color: "#FFB0BE", room: "union", name: t("식당 이모", "Cafeteria cook", "Цайны газрын эгч"), role: t("학생회관 1층", "Student Union, floor 1", "Оюутны төв, 1 давхар"), met: { kind: "scene", episode: 1 }, knows: ["place", "scene", "resume"] },
  jiho: { id: "jiho", color: "#7ED8C4", room: "board", name: t("지호", "Jiho", "Жихо"), role: t("3학년 · 학생회", "Year 3 · Student council", "3-р курс · Оюутны зөвлөл"), met: { kind: "gate" }, knows: ["place", "scene", "returned", "notice"] },
  harin: { id: "harin", color: "#CDB8FF", room: "stage", name: t("하린", "Harin", "Харин"), role: t("같은 과 동기", "Your classmate", "Нэг ангийн найз"), met: { kind: "scene", episode: 2 }, knows: ["place", "scene"] },
  taeo: { id: "taeo", color: "#9DCFFF", room: "gate", name: t("태오", "Taeo", "Тэо"), role: t("3학년 · 정문 밖", "Year 3 · Off campus", "3-р курс · Хаалганы гадаа"), met: { kind: "scene", episode: 1 }, knows: ["place", "scene"] },
  park: { id: "park", color: "#C3CEE6", room: "office", name: t("박 주임", "Officer Park", "Пак ажилтан"), role: t("국제처 담당자", "International Office", "Гадаад харилцааны алба"), met: { kind: "visit", room: "office" }, knows: ["place", "exam"] }
});
var PEOPLE_ORDER = Object.freeze(["seoha", "moon", "imo", "jiho", "harin", "taeo", "park"]);
var ROOM_PERSON = Object.freeze({ union: "imo", cafe: "seoha", library: "moon", stage: "harin", board: "jiho", office: "park", gate: "taeo", classroom: "moon" });
var LEARNING_FACTS = Object.freeze(["memory", "back", "solo", "rechecked", "closed", "resume", "returned", "due"]);
var BANNED_PATTERNS = Object.freeze([
  /잘했어|잘 ?했어요|못했어|못 ?했어요|약해요|약하네|부족해요|늘었어요|줄었어요|대단해요|최고예요/,
  /보고 싶었|기다렸|내일 봐요|내일 또 봐|사랑해|데이트|단둘/,
  /빠진 날|연속 ?기록|연속 \d+일|며칠 동안|안 온 지|오랜만이네요/,
  /몇 점|\d+점|등수|등급|급수|\d급 ?(유지|보장|합격)|국립어학원|다른 학생/,
  /마저 하고|봐야 해|해야 해요|해야 합니다|서둘러|밥 먹었어|돈 (있|없)/,
  /몽글|마린|까몽/,
  /well done|good job|great job|you did (great|badly)|missed you|wait(ed|ing) for you|see you tomorrow|streak|days? you missed|your (score|rank|grade)|you('re| are) weak/i,
  /сайн хийлээ|муу хийлээ|чамайг санасан|хүлээсэн|хүлээж байсан|маргааш уулз|дараалсан өдөр|таны оноо|байр эзэл|чи сул|та сул/i
]);
var A_KINDS = Object.freeze(["resume", "review-due", "retry", "supported", "review", "recent", "homework", "recheck", "exam", "interest", "prerequisite", "next", "none"]);
var A_LINES = Object.freeze({
  resume: { word: "‘{title}’ 이어서", easy: "하던 ‘{title}’부터 이어 가요.", normal: "하던 ‘{title}’부터 그 자리에서 이어 가요.", en: "Pick up ‘{title}’ where you left off.", mn: "Эхэлсэн «{title}»-аа үргэлжлүүлье." },
  "review-due": { word: "다시 볼 말", easy: "다시 볼 말부터 봐요.", normal: "다시 볼 때가 된 말부터 봐요.", en: "Start with the words to review.", mn: "Давтах үгсээсээ эхэлье." },
  retry: { word: "‘{name}’ 한 번 더", easy: "‘{name}’, 오늘 한 번 더 봐요.", normal: "‘{name}’, 오늘 새 문제로 한 번 더 봐요.", en: "One more look at ‘{name}’ today.", mn: "Өнөөдөр «{name}»-г дахин нэг үзье." },
  supported: { word: "‘{name}’ 먼저 혼자", easy: "‘{name}’, 오늘은 먼저 혼자 해 봐요.", normal: "‘{name}’, 오늘은 도움 없이 먼저 혼자 해 봐요.", en: "Try ‘{name}’ on your own first today.", mn: "Өнөөдөр «{name}»-г эхлээд өөрөө хийж үзье." },
  review: { word: "‘{name}’ 다시", easy: "‘{name}’, 오랜만에 다시 봐요.", normal: "‘{name}’, 시간이 좀 지났으니 다시 봐요.", en: "It’s been a while — another look at ‘{name}’.", mn: "«{name}»-г хэсэг хугацааны дараа дахин үзье." },
  recent: { word: "‘{name}’ 이어서", easy: "‘{name}’, 가볍게 이어 가요.", normal: "혼자 해 본 ‘{name}’, 가볍게 이어 가요.", en: "Carry on lightly with ‘{name}’.", mn: "«{name}»-г хөнгөхөн үргэлжлүүлье." },
  homework: { word: "이번 주 ‘{name}’", easy: "이번 주에 보기로 한 ‘{name}’{name|이에요|예요}.", normal: "이번 주 계획에 넣어 둔 ‘{name}’{name|이에요|예요}.", en: "‘{name}’ is what you planned for this week.", mn: "Энэ долоо хоногт үзэхээр төлөвлөсөн «{name}»." },
  recheck: { word: "새 문제 짧게", easy: "처음 보는 문제로 짧게 확인해요.", normal: "처음 보는 문제 몇 개로 지금 위치를 짧게 확인해요.", en: "A short check with questions you haven’t seen.", mn: "Өмнө үзээгүй асуултаар товч шалгая." },
  exam: { word: "시험처럼", easy: "오늘은 시험처럼 풀어 봐요. 점수는 안 매겨요.", normal: "오늘은 시간을 재고 시험처럼 풀어 봐요. 점수는 안 매겨요.", en: "Let’s do it like the real test today. No scores.", mn: "Өнөөдөр шалгалт шиг бодож үзье. Оноо тавихгүй." },
  interest: { word: "배우고 싶은 ‘{name}’", easy: "더 배우고 싶다고 한 ‘{name}’{name|이에요|예요}.", normal: "더 배우고 싶다고 알려 준 ‘{name}’{name|이에요|예요}.", en: "‘{name}’ — you said you’d like to learn more of this.", mn: "Илүү сурмаар байна гэсэн «{name}»." },
  prerequisite: { word: "한글", easy: "한글부터 해요.", normal: "한글을 먼저 만나고 시작해요.", en: "Hangul first.", mn: "Эхлээд хангыл үсгээ үзье." },
  next: { word: "‘{title}’", easy: "오늘은 ‘{title}’부터 해요.", normal: "오늘은 이어지는 ‘{title}’부터 해요.", en: "Today, start with ‘{title}’.", mn: "Өнөөдөр «{title}»-аас эхэлье." },
  none: { word: "학교 구경", easy: "가고 싶은 데부터 가 봐요.", normal: "오늘은 가고 싶은 데부터 가 봐요.", en: "Go wherever you’d like first.", mn: "Хүссэн газраасаа эхлээрэй." }
});
var REASON_KIND = Object.freeze([
  ["progress.resume", "resume"],
  ["progress.prerequisite", "prerequisite"],
  ["plan.homework", "homework"],
  ["plan.recheck", "recheck"],
  ["exam.form", "exam"],
  ["interest.declared", "interest"],
  ["review.due", "review-due"],
  ["activity.retry", "retry"],
  ["activity.assisted", "supported"],
  ["practice.practice", "retry"],
  ["practice.retry", "retry"],
  ["practice.checking", "retry"],
  ["practice.supported", "supported"],
  ["practice.review", "review"],
  ["practice.recent-independent", "recent"],
  ["practice.spent", "next"],
  ["progress.next", "next"],
  ["goal.declared", "next"],
  ["practice.unseen", "next"],
  ["history.incomplete", "next"],
  ["activity.none", "none"],
  ["activity.unavailable", "none"]
]);
var STATE_KIND = Object.freeze({ practice: "retry", checking: "retry", supported: "supported", review: "review", "recent-independent": "recent" });
var PC_CLOSED_ROUTES = Object.freeze(["speaking", "drama"]);
var L = (ko, en, mn, word) => Object.freeze({ ko, en, mn, word: word || ko });
var LINES = Object.freeze({
  W2: { seoha: {
    independent: [L("{when} ‘{title}’ 혼자 찾았죠.", "You found ‘{title}’ on your own {whenEn}.", "{whenMn} «{title}»-г өөрөө олсон шүү дээ.", "‘{title}’"), L("‘{title}’{title|은|는} {when} 혼자 찾은 말이에요.", "‘{title}’ is one you found on your own {whenEn}.", "«{title}» бол {whenMnLow} өөрөө олсон үг.", "‘{title}’")],
    together: [L("{when} ‘{title}’ 도움 받아 찾았죠.", "You found ‘{title}’ with help {whenEn}.", "{whenMn} «{title}»-г тусламжтай олсон шүү дээ.", "‘{title}’"), L("‘{title}’{title|은|는} {when} 도움 받아 찾은 말이에요.", "‘{title}’ is one you found with help {whenEn}.", "«{title}» бол {whenMnLow} тусламжтай олсон үг.", "‘{title}’")],
    retry: [L("{when} ‘{title}’ 다시 보기로 했죠.", "You said you’d look at ‘{title}’ again {whenEn}.", "{whenMn} «{title}»-г дахин үзэхээр болсон шүү дээ.", "‘{title}’ 다시"), L("‘{title}’{title|은|는} {when} 다시 보기로 한 말이에요.", "‘{title}’ is the one you chose to see again {whenEn}.", "«{title}» бол {whenMnLow} дахин үзэхээр болсон үг.", "‘{title}’ 다시")]
  } },
  W3: { seoha: { back: [L("다시 왔네요!", "You’re back!", "Дахиад ирлээ дээ!", "안녕하세요!"), L("어서 와요. 다시 왔네요!", "Come on in. You’re back!", "Тавтай морил. Дахиад ирлээ дээ!", "어서 와요!")] } },
  W4: { seoha: { solo: [L("지난번에 본 ‘{title}’, 오늘은 혼자 찾았네요.", "‘{title}’ from last time — today you found it on your own.", "Өнгөрсөнд үзсэн «{title}»-г өнөөдөр өөрөө оллоо.", "‘{title}’ 혼자"), L("‘{title}’, 오늘은 혼자 찾은 말이에요.", "‘{title}’ — you found it on your own today.", "«{title}»-г өнөөдөр өөрөө олсон шүү.", "‘{title}’ 혼자")] } },
  W5: { seoha: {
    d1: [L("며칠 전에 본 ‘{name}’, 오늘 처음 보는 문제에서 혼자 풀었어요.", "‘{name}’ from a few days ago — today you solved a new question on your own.", "Хэд хоногийн өмнө үзсэн «{name}»-г өнөөдөр шинэ асуулт дээр өөрөө бодлоо.", "‘{name}’ 혼자")],
    d7: [L("일주일쯤 전에 본 ‘{name}’, 오늘 처음 보는 문제에서 혼자 풀었어요.", "‘{name}’ from about a week ago — today you solved a new question on your own.", "Долоо хоног орчмын өмнө үзсэн «{name}»-г өнөөдөр шинэ асуулт дээр өөрөө бодлоо.", "‘{name}’ 혼자")],
    d30: [L("한 달쯤 전에 본 ‘{name}’, 오늘 처음 보는 문제에서 혼자 풀었어요.", "‘{name}’ from about a month ago — today you solved a new question on your own.", "Сар орчмын өмнө үзсэн «{name}»-г өнөөдөр шинэ асуулт дээр өөрөө бодлоо.", "‘{name}’ 혼자")]
  } },
  W6: { seoha: { closed: [L("오늘은 여기까지 해도 돼요.", "It’s fine to stop here today.", "Өнөөдөр энд хүрээд болно.", "오늘 끝"), L("오늘 할 것은 다 봤어요. 쉬어도 돼요.", "That’s everything for today. You can rest.", "Өнөөдрийнхөө зүйлийг үзэж дууслаа. Амарч болно.", "오늘 끝")] } },
  W7: {
    imo: { place: [L("어서 와. 여기선 오늘 쓸 말부터 해.", "Come on in. Here we start with the words you’ll use today.", "Орж ир. Энд өнөөдөр хэрэглэх үгнээс эхэлдэг юм.", "오늘 쓸 말")] },
    seoha: { place: [L("왔어요? 여기서는 주문할 때 쓰는 말을 연습해요.", "You made it. Here we practise what you say when ordering.", "Ирчихэв үү? Энд захиалахдаа хэлдэг үгсээ дасгалжуулдаг.", "주문하는 말")] },
    // 두 자리를 맡은 사람은 자리마다 소개가 다르다(자리 이름이 종류가 된다).
    moon: {
      library: [L("시험 공부는 도서관에서요. 모르는 거 있으면 언제든지 와요.", "Study for the test at the library. Ask me anything, any time.", "Шалгалтын хичээлээ номын санд үзээрэй. Мэдэхгүй зүйл байвал хэзээ ч ирж болно.", "시험 공부")],
      classroom: [L("우리 반 수업은 여기서 해요. 모르는 거 있으면 언제든지 와요.", "Our class meets here. Ask me anything, any time.", "Манай ангийн хичээл энд ордог. Мэдэхгүй зүйл байвал хэзээ ч ирж болно.", "우리 반 수업")]
    },
    harin: { place: [L("말하기는 여기서 해. 아무 데나 앉아.", "Speaking happens here. Sit anywhere.", "Ярианы дасгалыг энд хийдэг. Хаана ч суусан болно.", "말하기")] },
    jiho: { place: [L("규정상, 공지는 제가 붙입니다. 다시 볼 말도 여기 있어요.", "By the rules, I put up the notices. Words to review are here too.", "Дүрмээр бол зарлалыг би наадаг. Давтах үгс ч энд бий.", "다시 볼 말")] },
    taeo: { place: [L("학교 밖은 제 담당이에요. 길 잃으면 제 잘못이고요.", "Off campus is my department. If you get lost, that’s on me.", "Сургуулийн гадна талыг би хариуцдаг. Төөрвөл миний буруу шүү.", "학교 밖")] },
    park: { place: [L("국제처 담당 박입니다. 서류 일은 여기서 봐 드립니다.", "I’m Park from the International Office. I handle the paperwork here.", "Гадаад харилцааны албаны Пак байна. Бичиг баримтын ажлыг энд хийж өгдөг.", "서류")] }
  },
  W8: {
    imo: { s1e01: [L("태오 학생이 오늘도 저기 앉았어. 처음 온 날 생각나네.", "Taeo’s sitting over there again. Reminds me of your first day.", "Тэо өнөөдөр ч тэнд сууж байна. Анх ирсэн өдөр чинь санаанд орлоо.", "처음 온 날")] },
    harin: { s1e02: [L("웬일로 내가 먼저 왔네.", "For once I’m here first.", "Юу ч болов би түрүүлээд ирчихлээ.", "내가 먼저")] },
    jiho: { s1e02: [L("오디션 결과는 일주일 동안 붙어 있습니다.", "The audition results stay up for one week.", "Сонгон шалгаруулалтын дүн долоо хоногийн турш самбарт байрлана.", "오디션 결과")], s1e06: [L("철거 안내문이 붙었습니다. 천천히 읽어 보세요.", "There’s a notice about the removal. Take your time reading it.", "Буулгах тухай мэдэгдэл наасан байгаа. Аажуухан уншаарай.", "안내문")] },
    seoha: { s1e03: [L("오늘 당번 자리 비워 뒀어요. 앞치마는 뒤에 있어요.", "Your shift spot is free. The apron’s in the back.", "Жижүүрийн чинь байр сул байгаа. Хормогч ард нь бий.", "오늘 당번")] }
  },
  W9: { imo: { resume: [L("하던 거 그대로 있어.", "Your lesson is right where you left it.", "Хийж байсан зүйл чинь хэвээрээ байгаа.", "하던 것")], recent: [L("아까 하던 거 그대로 있어.", "What you were doing just now is still here.", "Саяхан хийж байсан зүйл чинь хэвээрээ байгаа.", "하던 것")] } },
  W10: { jiho: { returned: [L("다시 볼 말 {countKo}{countKo|이에요|예요}.", "Words to review: {count}.", "Давтах үг: {count}.", "다시 볼 말 {countKo}")] } },
  W11: { moon: { due: [L("처음 보는 문제가 하나 준비돼 있어요.", "There’s one new question ready for you.", "Өмнө үзээгүй нэг асуулт бэлэн байгаа.", "새 문제 하나")] } },
  W12: {
    park: {
      d14: [L("적어 주신 시험일이 1~2주쯤 남았습니다.", "Your exam date is about 1–2 weeks away.", "Тэмдэглэсэн шалгалтын өдөр 1–2 долоо хоногийн дараа байна.", "시험 1~2주 전")],
      d7: [L("적어 주신 시험일이 일주일 안으로 다가왔습니다.", "Your exam date is within a week.", "Бичиж өгсөн шалгалтын өдөр долоо хоногийн дотор байна.", "시험 1주 전")]
    },
    seoha: { after: [L("시험 어땠어요?", "How was the exam?", "Шалгалт ямар байв?", "시험")] }
  },
  NOTICE: { jiho: { dday: [L("학생회 공지예요. 오늘은 가고 싶은 데부터 가 보셔도 됩니다.", "A note from the student council: feel free to start anywhere today.", "Оюутны зөвлөлийн мэдэгдэл: өнөөдөр хүссэн газраасаа эхэлж болно.", "학생회 공지")] } }
});
var W12_ANSWERS = Object.freeze([t("괜찮았어요", "It was okay", "Гайгүй байсан"), t("잘 모르겠어요", "I’m not sure", "Сайн мэдэхгүй байна"), t("말하고 싶지 않아요", "I’d rather not say", "Ярихыг хүсэхгүй байна")]);
var MOMENT_NAMES = Object.freeze({
  A: t("오늘 할 일", "Today’s suggestion", "Өнөөдрийн санал"),
  W2: t("어제 본 말", "Yesterday’s words", "Өчигдрийн үг"),
  W3: t("다시 왔을 때 인사", "Welcome back", "Эргэж ирэхэд мэндлэх"),
  W4: t("혼자 찾은 말", "Words found on my own", "Өөрөө олсон үг"),
  W5: t("시간이 지나 혼자 푼 것", "Solved again later", "Хожим өөрөө бодсон"),
  W6: t("오늘 마무리", "Wrapping up", "Өдрийг дуусгах"),
  W7: t("처음 간 자리 소개", "First visit", "Анхны айлчлал"),
  W8: t("이야기에서 생긴 일", "Story events", "Түүхийн үйл явдал"),
  W9: t("하던 레슨", "Lesson in progress", "Эхэлсэн хичээл"),
  W10: t("다시 볼 말", "Words to review", "Давтах үгс"),
  W11: t("새 문제 준비", "New question ready", "Шинэ асуулт"),
  W12: t("시험일", "Exam date", "Шалгалтын өдөр"),
  NOTICE: t("학생회 공지", "Council notice", "Зөвлөлийн мэдэгдэл")
});
var MOMENTS = Object.freeze({
  W2: { surfaces: ["campus", "home", "return"], priority: 60, once: true },
  W3: { surfaces: ["campus", "home"], priority: 70, once: true },
  W4: { surfaces: ["campus", "home", "return"], priority: 75, once: true },
  W5: { surfaces: ["campus", "home", "return"], priority: 80, once: true },
  W6: { surfaces: ["campus", "home", "return"], priority: 90, once: true },
  W7: { surfaces: ["room"], priority: 65, once: true },
  W8: { surfaces: ["room"], priority: 62, once: true },
  W9: { surfaces: ["room", "people"], priority: 40, once: false },
  W10: { surfaces: ["room", "people"], priority: 38, once: false },
  W11: { surfaces: ["room"], priority: 36, once: true, budget: true },
  W12: { surfaces: ["room", "campus"], priority: 34, once: true, budget: true },
  NOTICE: { surfaces: ["campus"], priority: 95, once: false }
});
var SCENE_EVENTS = Object.freeze([{ episode: 1, key: "s1e01", room: "union", npc: "imo" }, { episode: 2, key: "s1e02", room: "stage", npc: "harin" }, { episode: 2, key: "s1e02", room: "board", npc: "jiho" }, { episode: 3, key: "s1e03", room: "cafe", npc: "seoha" }, { episode: 6, key: "s1e06", room: "board", npc: "jiho" }]);
var ASK_QUESTIONS = Object.freeze([
  { id: "today", ...t("오늘 뭐 해요?", "What’s on today?", "Өнөөдөр юу хийх вэ?") },
  { id: "why", ...t("왜 이걸 해요?", "Why this one?", "Яагаад үүнийг хийх вэ?") },
  { id: "how", ...t("나 잘하고 있어요?", "How am I doing?", "Би хэр явж байна?") },
  { id: "stop", ...t("이런 말 그만", "Stop saying this", "Ийм үг хэлэхээ боль") }
]);
var ASK_BASIS = Object.freeze({ id: "basis", ...t("이 말을 왜 했어요?", "Why did you say this?", "Яагаад ингэж хэлсэн бэ?") });
var STATUS_TEXT = Object.freeze({
  "recent-independent": t("최근 혼자 해냄", "Recently done on your own", "Саяхан өөрөө хийсэн"),
  claimed: t("직접 표시함", "Marked as known", "Мэддэг гэж тэмдэглэсэн"),
  practice: t("오늘 한 번 더", "One more look today", "Өнөөдөр дахин нэг"),
  review: t("다시 볼 때", "Time to look again", "Дахин үзэх үе")
});
var REPEATS = new Set(Object.keys(MOMENTS).filter((key) => !MOMENTS[key].once).map((key) => key.toLowerCase()));

// experiences/school-front/school-topik4.mjs
var t2 = (ko, en, mn) => Object.freeze({ ko, en, mn });
var SOURCE_TEXT = t2(
  "문형: 국립국어원 「국제 통용 한국어 표준 교육과정 적용 연구(4단계)」(2017) · 공공누리 제1유형. 문제 유형: 국립국제교육원 TOPIK 시험 안내. 문제는 직접 만들었고 실제 기출이 아니에요.",
  "Grammar: National Institute of Korean Language, 「국제 통용 한국어 표준 교육과정 적용 연구(4단계)」 (2017), KOGL Type 1. Question types: NIIED TOPIK test guide. The questions are our own, not past papers.",
  "Дүрэм: Солонгосын үндэсний хэлний хүрээлэн, 「국제 통용 한국어 표준 교육과정 적용 연구(4단계)」 (2017), KOGL 1-р төрөл. Асуултын хэлбэр: NIIED-ийн TOPIK шалгалтын заавар. Асуултуудыг бид өөрсдөө бэлтгэсэн, бодит шалгалтынх биш."
);
var CATEGORIES = Object.freeze([
  { id: "조사", count: 13, name: t2("조사", "Particles", "Туслах үг") },
  { id: "연결어미", count: 17, name: t2("연결어미", "Connecting endings", "Холбох нөхцөл") },
  { id: "종결어미", count: 11, name: t2("종결어미", "Sentence endings", "Төгсгөх нөхцөл") },
  { id: "표현", count: 26, name: t2("표현", "Expressions", "Хэллэг") }
]);
var STATUSES = Object.freeze([
  { id: "unseen", name: t2("아직 안 봄", "Not seen yet", "Үзээгүй") },
  { id: "again", name: t2("한 번 더 볼 것", "One more look", "Дахин үзэх") },
  { id: "solo", name: t2("혼자 풂", "Solved on my own", "Өөрөө бодсон") }
]);
var parse = (key) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key || "");
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3] ? d : null;
};
var iso = (date) => date.toISOString().slice(0, 10);
var shiftMonths = (date, months) => {
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, Math.min(date.getUTCDate(), last)));
};
var shiftDays = (date, days) => new Date(date.getTime() + days * 864e5);
var lastValidDay = (from) => {
  const same = shiftMonths(from, 24);
  return same.getUTCDate() === from.getUTCDate() ? shiftDays(same, -1) : same;
};
var KEEP_PHASES = Object.freeze({
  usual: {
    name: t2("평소", "Everyday", "Энгийн үе"),
    when: t2("만료 여섯 달 전까지", "Until six months before it expires", "Дуусахаас зургаан сарын өмнө хүртэл"),
    amount: t2("하루 10분", "10 minutes a day", "Өдөрт 10 минут"),
    todo: t2("잊을 때가 된 문형과 낱말만 짧게 다시 봐요.", "Short looks at the grammar and words you’re about to forget.", "Мартаж болзошгүй дүрэм, үгээ товч давтана.")
  },
  check: {
    name: t2("점검", "Check-up", "Шалгах үе"),
    when: t2("만료 여섯 달 전부터", "From six months before it expires", "Дуусахаас зургаан сарын өмнөөс"),
    amount: t2("한 달에 한 번 35분", "35 minutes, once a month", "Сард нэг удаа 35 минут"),
    todo: t2("처음 보는 문제로 듣기 15개, 읽기 15개, 쓰기 한 문제를 풀어요.", "Solve 15 listening, 15 reading and one writing question you haven’t seen.", "Үзээгүй асуултаар сонсгол 15, уншлага 15, бичих 1 бодно.")
  },
  prepare: {
    name: t2("시험 준비", "Test prep", "Шалгалтын бэлтгэл"),
    when: t2("시험 8주 전부터", "From 8 weeks before the test", "Шалгалтаас 8 долоо хоногийн өмнөөс"),
    amount: t2("한 주에 60~90분", "60–90 minutes a week", "Долоо хоногт 60–90 минут"),
    todo: t2("한 번 더 볼 문형을 채우고, 53번과 54번을 한 주에 한 편씩 써요.", "Work through the grammar to look at again, and write one answer a week for 53 or 54.", "Дахин үзэх дүрмээ нөхөж, 53, 54-ийг долоо хоногт нэг бичнэ.")
  },
  expired: {
    name: t2("기간이 끝남", "Expired", "Хугацаа дууссан"),
    when: t2("발표일부터 2년이 지남", "More than two years since the result", "Дүн гарснаас хойш 2 жил өнгөрсөн"),
    amount: t2("다음 시험을 정해요", "Choose your next test", "Дараагийн шалгалтаа сонгоно"),
    todo: t2("TOPIK 누리집에서 다음 시험 날짜를 보고, 8주 전부터 준비해요.", "Check the next test date on the TOPIK site and start 8 weeks ahead.", "TOPIK сайтаас дараагийн шалгалтын өдрийг харж, 8 долоо хоногийн өмнөөс бэлдэнэ.")
  }
});
function keepInput(value, today, { partial = false } = {}) {
  if (partial) return "partial";
  if (!value) return "empty";
  if (value < KEEP_MIN) return "partial";
  const k = computeKeepLevel4(value, today);
  return k.ok ? "ok" : k.error;
}
var KEEP_MIN = "2010-01-01";
function computeKeepLevel4(announcedDate, today) {
  const from = parse(announcedDate), now = parse(today);
  if (!from || !now) return { ok: false, error: "date" };
  if (from > now) return { ok: false, error: "future" };
  const expires = lastValidDay(from), exam = shiftMonths(expires, -2), register = shiftMonths(exam, -2), prepare = shiftDays(exam, -56), check = shiftMonths(expires, -6);
  const daysLeft = Math.round((expires - now) / 864e5);
  const phase = daysLeft < 0 ? "expired" : now >= prepare ? "prepare" : now >= check ? "check" : "usual";
  return {
    ok: true,
    announced: iso(from),
    expires: iso(expires),
    daysLeft,
    recommendedExam: iso(exam),
    registerBy: iso(register),
    prepareFrom: iso(prepare),
    checkFrom: iso(check),
    phase,
    // 권하는 시험 때나 접수 때가 이미 지났으면 화면이 「가장 가까운 시험」으로 말을 바꾼다.
    examPassed: now > exam,
    registerPassed: now > register
  };
}
function keepDate(key, lang = "ko") {
  const d = parse(key);
  if (!d) return "";
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, day = d.getUTCDate();
  return lang === "en" ? `${day} ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][m - 1]} ${y}` : lang === "mn" ? `${y} оны ${m}-р сарын ${day}` : `${y}년 ${m}월 ${day}일`;
}
var UI = Object.freeze({
  title: t2("4급 문형 연습", "Level 4 grammar", "4-р түвшний дүрэм"),
  sub: t2("국립국어원 등급 목록의 4급 문형 67개", "The 67 level 4 patterns on the National Institute of Korean Language list", "Үндэсний хэлний хүрээлэнгийн жагсаалтын 4-р түвшний 67 дүрэм"),
  keep: t2("4급 지키기", "Keep level 4", "4-р түвшнээ хадгалах"),
  all: t2("전체", "All", "Бүгд"),
  anyStatus: t2("모든 상태", "Any status", "Бүх төлөв"),
  inDream: t2("꿈 장면", "Dream scenes", "Мөрөөдлийн хэсэг"),
  axisKind: t2("분류", "Type", "Төрөл"),
  axisStatus: t2("상태", "Status", "Төлөв"),
  axisSection: t2("영역", "Section", "Хэсэг"),
  listening: t2("듣기 문제", "Listening", "Сонсгол"),
  reading: t2("읽기 문제", "Reading", "Уншлага"),
  anySection: t2("읽기 · 듣기", "Reading · listening", "Уншлага · сонсгол"),
  start: (label) => t2(`‘${label}’ 이어서 풀기`, `Continue with ‘${label}’`, `«${label}» үргэлжлүүлэх`),
  startFirst: (label) => t2(`‘${label}’부터 풀기`, `Start with ‘${label}’`, `«${label}»-ээс эхлэх`),
  empty: t2("여기에 맞는 문형이 없어요.", "No patterns here.", "Тохирох дүрэм алга."),
  showAll: t2("전체 보기", "Show all", "Бүгдийг харах"),
  back: t2("문형 목록", "Pattern list", "Дүрмийн жагсаалт"),
  play: t2("대화 듣기", "Play the dialogue", "Яриа сонсох"),
  script: t2("글로 보기", "Read it instead", "Бичвэрээр харах"),
  right: t2("맞았어요", "That’s right", "Зөв"),
  wrong: t2("이게 아니에요", "Not this one", "Энэ биш"),
  answer: t2("정답", "Answer", "Зөв хариулт"),
  mine: t2("내가 고른 것", "My choice", "Миний сонголт"),
  again: t2("같은 문형, 다른 문제", "Same pattern, another question", "Ижил дүрэм, өөр асуулт"),
  scene: t2("이 문형을 말하는 장면", "The scene where you say this", "Энэ дүрмийг хэлдэг хэсэг"),
  sceneNote: t2("장면을 보고 푼 답은 혼자 푼 것으로 세지 않아요.", "Answers after seeing the scene don’t count as solved on your own.", "Хэсгийг үзсэний дараах хариулт өөрөө бодсонд тооцогдохгүй."),
  next: t2("다음 문형", "Next pattern", "Дараагийн дүрэм"),
  more: t2("한 문제 더", "One more question", "Дахин нэг асуулт"),
  notes: t2("보기마다 왜 그런지", "About each choice", "Сонголт бүрийн тайлбар"),
  sceneAt: (episode) => t2(`${episode}화에서 만나는 장면`, `A scene from episode ${episode}`, `${episode}-р ангийн хэсэг`),
  youSay: t2("내가 할 말", "What you’ll say", "Миний хэлэх үг"),
  announced: t2("성적 발표일", "Result date", "Дүн гарсан өдөр"),
  announcedHelp: t2("성적표에 적힌 발표일을 적어 주세요. 증명서 파일은 받지 않아요.", "Enter the result date on your certificate. We don’t ask for the file.", "Гэрчилгээн дээрх дүн гарсан өдрөө бичнэ үү. Файл авахгүй."),
  expires: t2("쓸 수 있는 마지막 날", "Valid until", "Хүчинтэй хугацаа"),
  left: t2("남은 날", "Days left", "Үлдсэн хоног"),
  exam: t2("시험을 다시 보기 좋은 때", "A good time to retake it", "Дахин өгөхөд тохиромжтой үе"),
  register: t2("접수 챙길 때", "Watch for registration", "Бүртгэлээ анхаарах үе"),
  now: t2("지금은", "Right now", "Одоо"),
  days: (n) => t2(`${n}일`, `${n} days`, `${n} хоног`),
  passed: t2("이때가 지났어요. 가장 가까운 시험을 TOPIK 누리집에서 확인해요.", "This has passed. Check the TOPIK site for the nearest test.", "Энэ үе өнгөрсөн. Хамгийн ойрын шалгалтыг TOPIK сайтаас шалгаарай."),
  badDate: t2("날짜를 다시 적어 주세요.", "Please check the date.", "Өдрөө дахин бичнэ үү."),
  futureDate: t2("아직 오지 않은 날이에요. 발표된 날짜를 적어 주세요.", "That date hasn’t come yet. Enter the date the result came out.", "Ирээгүй өдөр байна. Дүн гарсан өдрийг бичнэ үү."),
  keepWhy: t2("TOPIK 성적은 발표일부터 2년 동안 쓸 수 있어요. 언제 다시 준비하면 좋은지 알려 드려요.", "TOPIK results are valid for two years from the result date. Here’s when to start preparing again.", "TOPIK-ийн дүн гарсан өдрөөс хойш 2 жил хүчинтэй. Хэзээ дахин бэлдэхийг хэлж өгье."),
  keepSource: t2("시험 날짜와 접수 기간은 해마다 달라요. 국립국제교육원 TOPIK 누리집(topik.go.kr)에서 확인해 주세요.", "Test and registration dates change every year. Check NIIED’s TOPIK site (topik.go.kr).", "Шалгалт, бүртгэлийн өдөр жил бүр өөр. NIIED-ийн TOPIK сайтаас (topik.go.kr) шалгаарай."),
  save: t2("저장", "Save", "Хадгалах"),
  saved: t2("적어 뒀어요.", "Saved.", "Хадгаллаа."),
  clear: t2("날짜 지우기", "Clear the date", "Өдрийг арилгах"),
  cleared: t2("지웠어요.", "Cleared.", "Арилгалаа."),
  needDate: t2("날짜를 먼저 적어 주세요.", "Please enter a date first.", "Эхлээд өдрөө бичнэ үү."),
  toPractice: t2("문형 풀러 가기", "Practise patterns", "Дүрэм бодох"),
  noSave: t2("저장하지 못했어요. 이 화면에서는 계속 할 수 있어요.", "Couldn’t save. You can keep going here.", "Хадгалж чадсангүй. Энд үргэлжлүүлж болно."),
  mock: t2("시험처럼 풀기", "Timed practice", "Шалгалт шиг бодох"),
  mockLead: t2("열 문제, 15분. 점수는 안 매겨요.", "Ten questions, 15 minutes. No scores.", "Арван асуулт, 15 минут. Оноо тавихгүй."),
  mockGo: t2("시작하기", "Start", "Эхлэх"),
  mockNext: t2("다음 문제", "Next", "Дараагийн"),
  mockEnd: t2("다 풀었어요", "Finish", "Дууслаа"),
  mockDone: t2("풀이를 하나씩 볼 수 있어요.", "You can look at each answer.", "Хариулт бүрийг харж болно."),
  mockAgain: t2("다시 보면 좋은 문형", "Patterns to look at again", "Дахин үзвэл зүгээр дүрэм"),
  mockQuestion: t2("질문", "Question", "Асуулт"),
  mockSkip: t2("고르지 않음", "Not answered", "Сонгоогүй"),
  timeUp: t2("시간이 됐어요.", "Time’s up.", "Хугацаа дууслаа."),
  number: (n) => t2(`${n}번`, `No. ${n}`, `№ ${n}`),
  audioFail: t2("소리를 틀지 못했어요. 글로 볼 수 있어요.", "Couldn’t play the sound. You can read it.", "Дуу тоглуулж чадсангүй. Бичвэрээр харж болно.")
});

// experiences/play-common/topik-calendar.mjs
var TOPIK_HOME = "https://www.topik.go.kr/";
var TOPIK_CALENDAR_URL = new URL("./topik-calendar.json", import.meta.url).href;
var DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
function isCalendarDate(value) {
  const m = typeof value === "string" && DATE.exec(value);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === m[2] - 1 && d.getUTCDate() === +m[3];
}
var object = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
var https = (v) => typeof v === "string" && v.length <= 500 && /^https:\/\/[^\s]+$/.test(v);
var round = (v) => Number.isInteger(v) && v > 0 && v < 1e3;
function abroadRow(row, announce) {
  if (!object(row) || ![row.receiptStart, row.receiptEnd, row.exam, row.checked].every(isCalendarDate) || !https(row.source)) return null;
  if (!(row.receiptStart <= row.receiptEnd && row.receiptEnd < row.exam && row.exam <= announce)) return null;
  return Object.freeze({ receiptStart: row.receiptStart, receiptEnd: row.receiptEnd, exam: row.exam, source: row.source, checked: row.checked });
}
function pbtRow(row) {
  if (!object(row) || !round(row.round)) return null;
  const { registerStart, registerEnd, exam, announce } = row;
  if (![registerStart, registerEnd, exam, announce, row.checkedAt].every(isCalendarDate) || !https(row.source)) return null;
  if (!(registerStart <= registerEnd && registerEnd < exam && exam <= announce)) return null;
  const abroadMN = abroadRow(row.abroad?.MN, announce);
  return Object.freeze({ kind: "pbt", round: row.round, registerStart, registerEnd, exam, announce, source: row.source, checkedAt: row.checkedAt, ...abroadMN ? { abroadMN } : {} });
}
function ibtRow(row) {
  if (!object(row) || !round(row.round) || !isCalendarDate(row.exam) || !isCalendarDate(row.checkedAt) || !https(row.source)) return null;
  return Object.freeze({ kind: "ibt", round: row.round, exam: row.exam, source: row.source, checkedAt: row.checkedAt });
}
var uniq = (rows) => {
  const seen = /* @__PURE__ */ new Set();
  return rows.filter((r) => r && !seen.has(r.round) && seen.add(r.round)).sort((a, b) => a.exam < b.exam ? -1 : a.exam > b.exam ? 1 : a.round - b.round);
};
function readTopikCalendar(raw) {
  if (!object(raw) || raw.version !== 1 || !isCalendarDate(raw.coveredUntil) || !Array.isArray(raw.pbt) || raw.ibt !== void 0 && !Array.isArray(raw.ibt)) return null;
  const pbtIn = raw.pbt.slice(0, 200), ibtIn = (raw.ibt || []).slice(0, 200);
  const pbt = uniq(pbtIn.map(pbtRow)), ibt = uniq(ibtIn.map(ibtRow));
  const inside = pbt.filter((r) => r.exam <= raw.coveredUntil);
  return Object.freeze({
    coveredUntil: raw.coveredUntil,
    home: https(raw.home) ? raw.home : TOPIK_HOME,
    pbt: Object.freeze(inside),
    ibt: Object.freeze(ibt.filter((r) => r.exam <= raw.coveredUntil)),
    dropped: pbtIn.length - inside.length + ibtIn.length - ibt.filter((r) => r.exam <= raw.coveredUntil).length
  });
}

// experiences/school-front/keep4-plan.mjs
var KEEP4_REGISTER_SOON_DAYS = 56;
var DAY = 864e5;
var parse2 = (key) => {
  if (!isCalendarDate(key)) return null;
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
var iso2 = (date) => date.toISOString().slice(0, 10);
var shiftMonths2 = (date, months) => {
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, Math.min(date.getUTCDate(), last)));
};
var addDays = (key, days) => iso2(new Date(parse2(key).getTime() + days * DAY));
var addMonths = (key, months) => iso2(shiftMonths2(parse2(key), months));
var daysBetween = (from, to) => Math.round((parse2(to) - parse2(from)) / DAY);
function kstToday(now = Date.now()) {
  return new Date(now + 9 * 36e5).toISOString().slice(0, 10);
}
function keep4Target(expires, needDates, today) {
  const written = [...new Set((Array.isArray(needDates) ? needDates : []).filter(isCalendarDate))].sort();
  const left = written.filter((d) => d >= today);
  if (!written.length) return { target: expires, from: "expires", enough: false, allPast: false, needLeft: [] };
  if (!left.length) return { target: expires, from: "expires", enough: false, allPast: true, needLeft: [] };
  const after = left.filter((d) => d > expires);
  if (!after.length) return { target: expires, from: "expires", enough: true, allPast: false, needLeft: left };
  return { target: after[0], from: "need", enough: false, allPast: false, needLeft: left };
}
var registerState = (row, today) => today < row.registerStart ? "before" : today <= row.registerEnd ? "open" : "closed";
var registerSoon = (row, today) => {
  const s = registerState(row, today);
  return s === "open" || s === "before" && daysBetween(today, row.registerStart) <= KEEP4_REGISTER_SOON_DAYS;
};
var line = (row, today) => row && { round: row.round, registerStart: row.registerStart, registerEnd: row.registerEnd, exam: row.exam, announce: row.announce, register: registerState(row, today), source: row.source };
function keep4Candidates(calendar, { target, checkFrom, today }) {
  if (!calendar?.pbt) return [];
  return calendar.pbt.filter((r) => today <= r.registerEnd && r.announce <= target && r.exam >= checkFrom);
}
function keep4Recommend(candidates, target) {
  if (!candidates.length) return null;
  const cut = addMonths(target, -2), early = candidates.filter((r) => r.exam <= cut);
  return early.length ? early[early.length - 1] : candidates[0];
}
function keep4Plan({ announced = "", needDates = [], plannedRound = null, calendar = null, today, cycleId = null } = {}) {
  if (!isCalendarDate(today)) return { ok: false, error: "today" };
  if (!announced) return { ok: false, error: "empty", home: calendar?.home || TOPIK_HOME };
  const keep = computeKeepLevel4(announced, today);
  if (!keep.ok) return { ok: false, error: keep.error, home: calendar?.home || TOPIK_HOME };
  const { target, from, enough, allPast, needLeft } = keep4Target(keep.expires, needDates, today);
  const checkFrom = addMonths(target, -6);
  const ended = today > target;
  const scoreEndedOn = !ended && today > keep.expires ? keep.expires : null;
  const home = calendar?.home || TOPIK_HOME;
  const plannedOk = plannedRound && typeof plannedRound === "object" && Number.isInteger(plannedRound.round) && isCalendarDate(plannedRound.exam) && isCalendarDate(plannedRound.announce);
  const plannedStale = !!plannedOk && cycleId != null && plannedRound.cycleId !== cycleId;
  let planned = null;
  if (plannedOk && !plannedStale && !enough && !ended) {
    const after = today > plannedRound.announce;
    const outside = plannedRound.announce > target || plannedRound.exam < checkFrom;
    const row = calendar?.pbt?.find((r) => r.round === plannedRound.round), reg = row ? registerState(row, today) : "closed";
    planned = {
      round: plannedRound.round,
      exam: plannedRound.exam,
      announce: plannedRound.announce,
      ...reg === "closed" ? {} : { registerStart: row.registerStart, registerEnd: row.registerEnd, register: reg },
      state: after ? "after" : today > plannedRound.exam ? "waiting" : "ahead",
      // after: 발표일이 지났다 → 「새 발표일 적기」와 「이번에는 4급을 받지 못했어요」
      weeksLeft: today <= plannedRound.exam ? Math.ceil(daysBetween(today, plannedRound.exam) / 7) : 0,
      outside: !after && outside
    };
  }
  const plannedActive = !!planned && planned.state !== "after";
  const counting = !enough && !ended;
  const calendarOk = !!calendar?.pbt;
  const candidates = counting && calendarOk ? keep4Candidates(calendar, { target, checkFrom, today }) : [];
  const recommended = keep4Recommend(candidates, target);
  const covered = calendarOk && target <= calendar.coveredUntil;
  const ifMissed = recommended ? candidates.filter((r) => r.exam > recommended.exam) : [];
  const earlier = recommended && !ifMissed.length ? candidates.filter((r) => r.exam < recommended.exam) : [];
  let closedOffers = [];
  if (counting && calendarOk && !plannedActive) {
    const all = calendar.pbt.filter((r) => r.announce <= target && r.exam >= checkFrom && today <= r.exam);
    closedOffers = all.filter((r) => registerState(r, today) === "closed").sort((a, b) => a.registerEnd < b.registerEnd ? 1 : -1).map((r) => line(r, today));
  }
  const nextRegister = !plannedActive && recommended && registerSoon(recommended, today) ? line(recommended, today) : null;
  const beforeResult = plannedActive ? candidates.filter((r) => r.exam > planned.exam && r.registerEnd < planned.announce && registerSoon(r, today)).map((r) => line(r, today)) : [];
  let notice = null;
  if (counting) {
    if (!calendarOk) notice = "calendarMissing";
    else if (plannedActive) notice = null;
    else if (!candidates.length) notice = covered ? "noneLeft" : "notAnnounced";
    else if (!covered) notice = "laterUnknown";
  }
  const lastChance = !!recommended && covered && !ifMissed.length;
  const prepareFrom = plannedActive ? addDays(planned.exam, -56) : addDays(addMonths(target, -2), -56);
  const phase = enough ? "enough" : ended ? "ended" : today >= prepareFrom && (!plannedActive || today <= planned.announce) ? "prepare" : today >= checkFrom ? "check" : "usual";
  return {
    ok: true,
    announced: keep.announced,
    expires: keep.expires,
    keep,
    target,
    targetFrom: from,
    needLeft,
    needAllPast: allPast,
    enough,
    ended,
    scoreEndedOn,
    checkFrom,
    prepareFrom,
    phase,
    calendar: calendarOk ? "ok" : "missing",
    coveredUntil: calendarOk ? calendar.coveredUntil : null,
    home,
    candidates: candidates.map((r) => line(r, today)),
    recommended: line(recommended, today),
    ifMissed: ifMissed.map((r) => line(r, today)),
    lastChance,
    nextRegister,
    closedOffers,
    earlier: earlier.map((r) => line(r, today)),
    planned,
    plannedStale,
    beforeResult,
    notice,
    ibt: calendarOk ? (calendar.ibt || []).filter((r) => r.exam >= today).map((r) => ({ round: r.round, exam: r.exam })) : []
  };
}
export {
  KEEP_MIN,
  TOPIK_HOME,
  addDays,
  computeKeepLevel4,
  keep4Plan,
  keepDate,
  keepInput,
  kstToday,
  readTopikCalendar
};
