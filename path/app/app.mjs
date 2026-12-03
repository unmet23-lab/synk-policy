var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res, err) => function __init() {
  if (err) throw err[0];
  try {
    return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
  } catch (e) {
    throw err = [e], e;
  }
};
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// experiences/synk-account/src/core.mjs
var core_exports = {};
__export(core_exports, {
  PRODUCTS: () => PRODUCTS,
  authorizationProduct: () => authorizationProduct,
  base64url: () => base64url,
  beginOAuth: () => beginOAuth,
  consumeCallback: () => consumeCallback,
  createPKCE: () => createPKCE,
  firstPartyAuthorization: () => firstPartyAuthorization,
  isLoopback: () => isLoopback,
  publicUrl: () => publicUrl,
  readConfig: () => readConfig,
  scopedStorage: () => scopedStorage,
  tokenRequest: () => tokenRequest,
  trustedConsentRedirect: () => trustedConsentRedirect
});
function callbackUrl(value2) {
  const url = new URL(value2);
  if (!nativeSchemes.has(url.protocol)) publicUrl(value2);
  if (url.username || url.password || url.hash || [...url.searchParams.keys()].some((key) => url.searchParams.getAll(key).length !== 1) || ["code", "state", "error", "error_description", "access_token", "refresh_token"].some((key) => url.searchParams.has(key))) throw new Error("로그인 도착 주소의 형식을 확인해 주세요.");
  return url;
}
function callbackMatches(actual, expected) {
  if (actual.username || actual.password || actual.hash || actual.protocol !== expected.protocol || actual.host !== expected.host || actual.pathname !== expected.pathname) return false;
  const allowed = /* @__PURE__ */ new Set([...expected.searchParams.keys(), "code", "state", "error", "error_description"]);
  return [...actual.searchParams.keys()].every((key) => allowed.has(key) && actual.searchParams.getAll(key).length === 1) && [...expected.searchParams].every(([key, value2]) => actual.searchParams.get(key) === value2) && !(actual.searchParams.has("code") && actual.searchParams.has("error"));
}
function publicUrl(value2, { relative = false, base } = {}) {
  const url = relative ? new URL(value2, base) : new URL(value2);
  if (url.username || url.password || !["https:", "http:"].includes(url.protocol) || url.protocol === "http:" && !isLoopback(url.hostname)) throw new Error("HTTPS 또는 로컬 개발 주소만 사용할 수 있어요.");
  return url;
}
function readConfig(value2, base) {
  const allowed = ["version", "supabaseUrl", "supabasePublishableKey", "accountApiUrl", "portalUrl", "learningUrl", "messengerUrl", "clients", "authorizationClients"];
  if (!value2 || value2.version !== 1 || Object.keys(value2).some((key2) => !allowed.includes(key2))) throw new Error("공개 설정 파일의 형식을 확인해 주세요.");
  const key = value2.supabasePublishableKey || "";
  if (typeof key !== "string" || key.startsWith("sb_secret_")) throw new Error("서버 비밀 키를 브라우저 설정에 넣을 수 없어요.");
  if (key.split(".").length === 3) {
    try {
      if (JSON.parse(atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role !== "anon") throw new Error("role");
    } catch {
      throw new Error("브라우저에는 공개 publishable 또는 anon 키만 사용할 수 있어요.");
    }
  }
  const config = { ...value2, clients: {}, configured: !!value2.supabaseUrl && !!key && !!value2.portalUrl };
  for (const field2 of ["supabaseUrl", "accountApiUrl", "portalUrl"]) if (value2[field2]) publicUrl(value2[field2]);
  for (const product of Object.keys(PRODUCTS)) {
    const client = value2.clients?.[product] || {};
    if (Object.keys(client).some((key2) => !["clientId", "redirectUri"].includes(key2))) throw new Error("공개 OAuth 클라이언트에는 비밀 키를 넣지 않아요.");
    if (client.redirectUri) {
      publicUrl(client.redirectUri);
      callbackUrl(client.redirectUri);
    }
    config.clients[product] = { clientId: client.clientId || "", redirectUri: client.redirectUri || "" };
  }
  config.authorizationClients = (value2.authorizationClients || []).map((client) => {
    if (!PRODUCTS[client.product] || typeof client.clientId !== "string" || !Array.isArray(client.redirectUris) || Object.keys(client).some((key2) => !["product", "clientId", "redirectUris"].includes(key2))) throw new Error("제품별 로그인 도착 주소 설정을 확인해 주세요.");
    for (const value3 of client.redirectUris) callbackUrl(value3);
    return { ...client };
  });
  config.accountApiUrl ||= config.supabaseUrl;
  config.learningUrl = publicUrl(value2.learningUrl || "../learning-hub/", { relative: true, base }).href;
  return config;
}
async function createPKCE(cryptoAPI = globalThis.crypto) {
  const verifier = base64url(cryptoAPI.getRandomValues(new Uint8Array(32)));
  const state2 = base64url(cryptoAPI.getRandomValues(new Uint8Array(32)));
  const challenge = base64url(new Uint8Array(await cryptoAPI.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  return { verifier, state: state2, challenge };
}
async function beginOAuth({ config, product, storage, now = Date.now(), cryptoAPI }) {
  const client = config.clients[product];
  if (!config.configured || !client?.clientId || !client.redirectUri) throw new Error("이 화면의 로그인 설정이 아직 없어요.");
  const pkce = await createPKCE(cryptoAPI), transaction = { ...pkce, product, clientId: client.clientId, redirectUri: client.redirectUri, createdAt: now };
  storage.setItem(`synk.oauth.pending.${product}`, JSON.stringify(transaction));
  const url = new URL("/auth/v1/oauth/authorize", config.supabaseUrl);
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: client.clientId,
    redirect_uri: client.redirectUri,
    state: pkce.state,
    code_challenge: pkce.challenge,
    code_challenge_method: "S256",
    scope: "openid email profile"
  });
  return url.href;
}
function consumeCallback({ config, product, url, storage, now = Date.now() }) {
  const params = new URL(url).searchParams, key = `synk.oauth.pending.${product}`, raw = storage.getItem(key);
  if (!raw) throw new Error("이 브라우저에서 시작한 로그인 요청이 아니에요. 다시 시작해 주세요.");
  const pending = JSON.parse(raw), client = config.clients[product];
  if (!pending || pending.product !== product || pending.clientId !== client?.clientId || pending.redirectUri !== client?.redirectUri || params.get("state") !== pending.state || now - pending.createdAt > 6e5 || now < pending.createdAt) throw new Error("로그인 요청이 만료되었거나 상태가 달라졌어요. 다시 시작해 주세요.");
  const actual = new URL(url), expected = new URL(client.redirectUri);
  if (!callbackMatches(actual, expected)) throw new Error("로그인 뒤 돌아온 주소가 달라요. 다시 로그인해 주세요.");
  storage.removeItem(key);
  if (params.has("error")) throw new Error(params.get("error") === "access_denied" ? "제품 연결을 취소했어요." : "로그인을 마치지 못했어요. 다시 시작해 주세요.");
  const code = params.get("code");
  if (!code) throw new Error("로그인 응답이 비어 있어요. 다시 로그인해 주세요.");
  return { grant_type: "authorization_code", client_id: client.clientId, redirect_uri: client.redirectUri, code, code_verifier: pending.verifier };
}
async function tokenRequest(config, fields, fetcher = fetch) {
  const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 12e3);
  try {
    let response;
    try {
      response = await fetcher(new URL("/auth/v1/oauth/token", config.supabaseUrl), {
        method: "POST",
        signal: abort.signal,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(fields),
        credentials: "omit",
        cache: "no-store"
      });
    } catch {
      throw Object.assign(new Error("인터넷 연결이 끊겨 로그인 서버에 닿지 못했어요. 연결되면 다시 시도해 주세요."), { code: "NETWORK", retryable: true });
    }
    let data;
    try {
      data = await response.json();
    } catch (error) {
      if (response.ok && error?.name !== "SyntaxError") throw Object.assign(new Error("로그인 응답을 끝까지 받지 못했어요. 연결되면 다시 시도해 주세요."), { code: "NETWORK", retryable: true });
      data = null;
    }
    if (!response.ok) {
      const retryable = response.status === 429 || response.status >= 500;
      throw Object.assign(new Error(retryable ? "로그인 서버가 잠시 응답하지 않아요. 잠시 뒤 다시 시도해 주세요." : "로그인 연결을 마치지 못했어요. 다시 로그인해 주세요."), { code: retryable ? "AUTH_UNAVAILABLE" : "AUTH_REQUIRED", status: response.status, retryable });
    }
    if (!data || typeof data.access_token !== "string" || !data.access_token) throw Object.assign(new Error("로그인 응답을 확인하지 못했어요. 다시 로그인해 주세요."), { code: "INVALID_RESPONSE" });
    return { access_token: data.access_token, refresh_token: data.refresh_token || null, expires_at: Date.now() + Number(data.expires_in || 3600) * 1e3 };
  } finally {
    clearTimeout(timer);
  }
}
function trustedConsentRedirect(value2, config, clientId) {
  const target = new URL(value2);
  if (target.username || target.password || target.hash) throw new Error("등록한 SYNK 제품의 도착 주소를 확인하지 못했어요.");
  const matchesClient = (c) => c.clientId && (!clientId || c.clientId === clientId);
  const redirects = [...Object.values(config.clients).filter(matchesClient).map((c) => c.redirectUri), ...config.authorizationClients.filter(matchesClient).flatMap((c) => c.redirectUris)];
  const match = redirects.some((uri) => {
    if (!uri) return false;
    const allowed = new URL(uri);
    return callbackMatches(target, allowed);
  });
  if (!match) throw new Error("등록한 SYNK 제품의 도착 주소를 확인하지 못했어요.");
  return target.href;
}
function authorizationProduct(clientId, config) {
  return Object.entries(config.clients).find(([, client]) => client.clientId && client.clientId === clientId)?.[0] || config.authorizationClients.find((client) => client.clientId && client.clientId === clientId)?.product || null;
}
function firstPartyAuthorization(details, config) {
  const clientId = details?.client?.id;
  const product = typeof clientId === "string" && clientId ? authorizationProduct(clientId, config) : null;
  if (!product) throw new Error("등록된 SYNK 서비스의 로그인 요청인지 확인하지 못했어요.");
  const destination = trustedConsentRedirect(details.redirect_uri, config, clientId);
  const clients = [...Object.values(config.clients), ...config.authorizationClients].filter((client) => client.clientId === clientId);
  if (!clients.some((client) => [client.redirectUri, ...client.redirectUris || []].filter(Boolean).some((uri) => new URL(uri).href === destination)))
    throw new Error("등록한 SYNK 서비스의 로그인 도착 주소와 달라요.");
  const scopes = typeof details.scope === "string" ? details.scope.trim().split(/\s+/) : [];
  if (!scopes.includes("openid") || new Set(scopes).size !== scopes.length || scopes.some((scope) => !["openid", "email", "profile"].includes(scope)))
    throw new Error("SYNK 로그인에 필요한 기본 계정 정보만 연결할 수 있어요.");
  return Object.freeze({ clientId, product, destination, scopes: Object.freeze(scopes) });
}
function scopedStorage(storage, accountKey, revision2, guard) {
  const prefix = `synk.account.${accountKey}.r${revision2}.`;
  let enumeration = null;
  const scoped = Object.fromEntries(["getItem", "setItem", "removeItem"].map((method) => [method, (key, ...args) => {
    guard();
    try {
      return storage[method](prefix + key, ...args);
    } finally {
      if (method !== "getItem") enumeration = null;
    }
  }]));
  if (storage && typeof storage.key === "function" && "length" in storage) {
    const scan = () => {
      guard();
      const count = storage.length, names = [];
      if (!Number.isSafeInteger(count) || count < 0) throw Error("Storage enumeration unavailable");
      for (let index = 0; index < count; index++) {
        const name = storage.key(index);
        if (typeof name === "string" && name.startsWith(prefix)) names.push(name.slice(prefix.length));
      }
      guard();
      return names;
    };
    Object.defineProperty(scoped, "length", { enumerable: true, get() {
      enumeration = scan();
      return enumeration.length;
    } });
    scoped.key = (index) => {
      guard();
      if (!Number.isSafeInteger(index) || index < 0) {
        enumeration = null;
        return null;
      }
      const names = enumeration || scan(), name = names[index] ?? null;
      enumeration = index >= names.length - 1 ? null : names;
      return name;
    };
  }
  return Object.freeze(scoped);
}
var PRODUCTS, nativeSchemes, isLoopback, base64url;
var init_core = __esm({
  "experiences/synk-account/src/core.mjs"() {
    PRODUCTS = Object.freeze({ platform: "SYNK 플랫폼", world: "SYNK WORLD", messenger: "SYNK Workspace", care: "SYNK 플레저", path: "SYNK PATH", "path-travel": "SYNK PATH 여행", "path-app": "SYNK PATH" });
    nativeSchemes = /* @__PURE__ */ new Set(["synktalk:", "im.synk.platform:", "im.synk.world:", "im.synk.messenger:", "im.synk.care:"]);
    isLoopback = (hostname) => ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
    base64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
});

// experiences/path-app/content.mjs
var GOALS = [
  {
    id: "study",
    label: { ko: "해외에서 한국을 준비해요", en: "Preparing for Korea from abroad" },
    description: { ko: "학교·유학", en: "Schools · study abroad" },
    homeTitle: { ko: "과정을 비교하고 지원 자료를 준비해요", en: "Compare programs and prepare your application" },
    note: { ko: "학교와 과정을 비교하고, 지원 서류와 물어볼 질문을 정리하는 화면으로 시작해요.", en: "Start by comparing schools and programs, then organize documents and questions." },
    steps: [
      { ko: "학교 · 과정 예시를 둘러보고 비교해요.", en: "Browse and compare school and program examples." },
      { ko: "지원 이유와 학업 경험을 내 말로 적어 두어요.", en: "Write your reasons and study background in your own words." },
      { ko: "내가 확인하고, 실제 지원은 학교의 공식 창구로 해요.", en: "Review it yourself; apply through the school’s official channel." }
    ],
    homeAction: { ko: "과정 비교하기", en: "Compare programs" },
    defaultLocation: "abroad",
    interests: [
      { id: "school", label: { ko: "학교·과정 고르기", en: "Choosing a school or program" } },
      { id: "scholarship", label: { ko: "장학 정보", en: "Scholarships" } },
      { id: "language", label: { ko: "한국어 준비", en: "Korean language prep" } },
      { id: "documents", label: { ko: "지원 서류 정리", en: "Organizing application documents" } }
    ]
  },
  {
    id: "student",
    label: { ko: "한국에서 유학 중이에요", en: "Studying in Korea now" },
    description: { ko: "생활·졸업", en: "Campus life · graduation" },
    homeTitle: { ko: "학교생활과 졸업 이후를 함께 준비해요", en: "Plan campus life and what comes after graduation" },
    note: { ko: "학교생활과 졸업 이후를 함께 준비하는 화면으로 시작해요.", en: "Start with campus life and what comes after graduation." },
    steps: [
      { ko: "학교생활 · 졸업 준비 예시를 둘러봐요.", en: "Browse campus life and graduation examples." },
      { ko: "남은 학기 계획과 물어볼 질문을 적어 두어요.", en: "Write your remaining-term plan and questions." },
      { ko: "내가 확인하고, 실제 요건은 학교에 직접 확인해요.", en: "Review it yourself and confirm requirements with your school." }
    ],
    homeAction: { ko: "준비할 것 고르기", en: "Pick what to prepare" },
    defaultLocation: "korea",
    interests: [
      { id: "campus", label: { ko: "학교생활 적응", en: "Settling into campus life" } },
      { id: "graduation", label: { ko: "졸업 준비", en: "Graduation planning" } },
      { id: "career", label: { ko: "진로 탐색", en: "Exploring career paths" } },
      { id: "parttime", label: { ko: "학업과 일 병행 고민", en: "Balancing study and work" } }
    ]
  },
  {
    id: "job",
    label: { ko: "취업을 준비하고 있어요", en: "Preparing for a job" },
    description: { ko: "공고·지원·면접", en: "Postings · applications · interviews" },
    homeTitle: { ko: "공고를 비교하고 지원 자료를 준비해요", en: "Compare postings and prepare your application" },
    note: { ko: "공고와 연습 예시를 비교하고, 지원 자료를 내 말로 준비하는 화면으로 시작해요.", en: "Start by comparing postings and practice examples, then prepare your materials in your own words." },
    steps: [
      { ko: "공고와 연습 예시를 구분해 둘러보고 비교해요.", en: "Browse real postings and practice examples, clearly labeled." },
      { ko: "내 말로 답변 초안을 적어 두어요.", en: "Draft your answers in your own words." },
      { ko: "내가 확인하고, 실제 제출은 공식 경로로 해요.", en: "Review it yourself; submit only through official channels." }
    ],
    homeAction: { ko: "공고 비교하기", en: "Compare postings" },
    defaultLocation: "unknown",
    interests: [
      { id: "resume", label: { ko: "이력서 정리", en: "Resume" } },
      { id: "interview", label: { ko: "면접 연습", en: "Interview practice" } },
      { id: "compare", label: { ko: "공고 조건 비교", en: "Comparing postings" } },
      { id: "korean", label: { ko: "업무 한국어", en: "Workplace Korean" } }
    ]
  }
];
var OPPORTUNITIES = [
  {
    id: "demo-study-a",
    goal: "study",
    title: { ko: "예시대학A · 학부 과정", en: "Example University A · Undergraduate" },
    summary: { ko: "학부 과정을 가정한 데모 예시입니다. 실제 모집 요강은 학교 공식 안내에서 확인하세요.", en: "A demo example of an undergraduate program. Check the school’s official guide for real admission details." },
    source: "demo",
    requirements: [
      { ko: "지원하려는 이유를 내 말로 정리", en: "Put your reason for applying in your own words" },
      { ko: "지금까지의 학업 경험 정리", en: "Summarize your academic background" },
      { ko: "확인이 필요한 질문 목록 만들기", en: "List questions you still need to confirm" }
    ],
    prompt: { ko: "이 과정을 고려하는 이유와 지금까지의 학업 경험을 적어 보세요.", en: "Write why you are considering this program and your academic experience so far." }
  },
  {
    id: "demo-study-b",
    goal: "study",
    title: { ko: "예시대학B · 어학 과정", en: "Example University B · Language program" },
    summary: { ko: "한국어 어학 과정을 가정한 데모 예시입니다. 기간과 비용은 표시하지 않습니다.", en: "A demo example of a Korean language program. Duration and costs are not shown." },
    source: "demo",
    requirements: [
      { ko: "현재 한국어 수준을 솔직하게 기록", en: "Note your current Korean level honestly" },
      { ko: "어학 과정 이후 계획 정리", en: "Outline your plan after the language program" }
    ],
    prompt: { ko: "지금 한국어 수준과 어학 과정 이후의 계획을 적어 보세요.", en: "Describe your current Korean level and your plan after the program." }
  },
  {
    id: "demo-student-a",
    goal: "student",
    title: { ko: "예시 졸업 준비 점검", en: "Example graduation checklist" },
    summary: { ko: "졸업 전에 스스로 점검할 항목을 정리하는 데모 예시입니다. 실제 요건은 소속 학교에 확인하세요.", en: "A demo checklist for reviewing before graduation. Confirm real requirements with your school." },
    source: "demo",
    requirements: [
      { ko: "남은 학기와 이수 상황을 내 기록으로 정리", en: "Record your remaining terms and credits yourself" },
      { ko: "학과 사무실에 물어볼 질문 적기", en: "Write questions for your department office" }
    ],
    prompt: { ko: "남은 학기 계획과 학교에 확인할 질문을 적어 보세요.", en: "Write your plan for the remaining terms and questions for your school." }
  },
  {
    id: "demo-student-b",
    goal: "student",
    title: { ko: "예시 진로 탐색 노트", en: "Example career exploration note" },
    summary: { ko: "졸업 후 진로를 생각해 보는 데모 예시입니다. 특정 기관이나 프로그램이 아닙니다.", en: "A demo note for thinking about life after graduation. Not a specific organization or program." },
    source: "demo",
    requirements: [
      { ko: "관심 분야 두세 가지 적기", en: "List two or three fields of interest" },
      { ko: "관련 수업·활동 경험 정리", en: "Summarize related classes or activities" }
    ],
    prompt: { ko: "관심 있는 분야와 관련된 수업이나 활동 경험을 적어 보세요.", en: "Write fields you are interested in and related classes or activities." }
  },
  {
    id: "demo-job-a",
    goal: "job",
    title: { ko: "예시공고A · 사무 지원 직무", en: "Example Posting A · Office support role" },
    summary: { ko: "사무 지원 직무를 가정한 데모 공고입니다. 급여·마감·자격 조건은 포함하지 않습니다.", en: "A demo posting for an office support role. No pay, deadline, or eligibility conditions included." },
    source: "demo",
    requirements: [
      { ko: "직무와 관련된 경험 한 가지 구체적으로 적기", en: "Describe one relevant experience in detail" },
      { ko: "지원 동기 짧게 정리", en: "Summarize your motivation briefly" }
    ],
    prompt: { ko: "이 직무와 관련된 경험 하나와 지원 동기를 적어 보세요.", en: "Write one related experience and why you want this role." }
  },
  {
    id: "demo-job-b",
    goal: "job",
    title: { ko: "예시공고B · 돌봄 서비스 직무", en: "Example Posting B · Care service role" },
    summary: { ko: "돌봄 서비스 직무를 가정한 데모 공고입니다. 실제 채용 조건은 공식 공고에서 확인하세요.", en: "A demo posting for a care service role. Check official postings for real hiring conditions." },
    source: "demo",
    requirements: [
      { ko: "사람을 돕거나 돌본 경험 정리", en: "Summarize experience helping or caring for people" },
      { ko: "어려웠던 상황과 대처 방법 적기", en: "Describe a difficult situation and how you handled it" }
    ],
    prompt: { ko: "누군가를 돕거나 돌본 경험과 어려웠던 순간의 대처를 적어 보세요.", en: "Write about helping or caring for someone and how you handled a hard moment." }
  }
];
var OFFICIAL_LINKS = [
  {
    id: "study-in-korea",
    goal: "study",
    title: { ko: "Study in Korea", en: "Study in Korea" },
    summary: { ko: "한국 유학 공식 안내 사이트입니다. 세부 조건은 원문에서 직접 확인하세요.", en: "Official guide to studying in Korea. Check details on the original site." },
    source: "official",
    url: "https://www.studyinkorea.go.kr/",
    checkedAt: "2026-12-03",
    summaryOnly: true
  },
  {
    id: "work24",
    goal: "job",
    title: { ko: "고용24", en: "Work24" },
    summary: { ko: "고용·채용 관련 공공 서비스입니다. PATH와 연동되어 있지 않습니다.", en: "Public employment service. Not connected to PATH." },
    source: "official",
    url: "https://www.work24.go.kr/",
    checkedAt: "2026-12-03",
    summaryOnly: true
  },
  {
    id: "hikorea",
    goal: null,
    title: { ko: "하이코리아", en: "HiKorea" },
    summary: { ko: "외국인 체류 관련 공공 안내입니다. 본인 상황은 원문과 공식 문의로 확인하세요.", en: "Public information on stay in Korea for foreign nationals. Confirm your case via the original source and official inquiry." },
    source: "official",
    url: "https://www.hikorea.go.kr/",
    checkedAt: "2026-12-03",
    summaryOnly: true
  }
];
var EXISTING_TOOLS = [
  {
    id: "travel",
    title: { ko: "SYNK 여행 체험", en: "SYNK travel experience" },
    summary: { ko: "별도 페이지에서 열립니다. 이 앱의 저장 내용과 분리됩니다.", en: "Opens as a separate page. Kept apart from this app’s saved data." },
    url: "https://synk.im/try/travel/"
  },
  {
    id: "interview",
    title: { ko: "면접 리허설 (돌봄 직무 상황)", en: "Interview rehearsal (care role scenario)" },
    summary: { ko: "현재 돌봄 직무 상황만 다룹니다. 모든 직종을 지원하지 않으며 별도 페이지에서 열립니다.", en: "Currently covers a care role scenario only, not every job type. Opens as a separate page." },
    url: "https://synk.im/path/interview/film/rehearsal.html"
  }
];

// experiences/synk-account/src/platform-entry.mjs
var PARAM = "synk-platform-account";
var CANCEL = "synk-platform-cancelled";
var validId = (value2) => typeof value2 === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(value2);
var mismatch = () => Object.assign(new Error("플랫폼에서 로그인한 SYNK ID와 이 화면의 계정이 달라요. 같은 계정으로 로그인한 뒤 다시 열어 주세요."), { code: "PLATFORM_ACCOUNT_MISMATCH" });
function createPlatformEntry({ clientKey, getUrl, replaceUrl }) {
  const key = `synk.platform.entry.${clientKey}`;
  let captured = false, restored = false, invalid = false, cancelled = false, intent = null, storage;
  function capture(value2) {
    if (captured) return;
    const url = new URL(getUrl()), params = new URLSearchParams(url.hash.slice(1));
    if (params.get(CANCEL) === clientKey) {
      cancelled = true;
      captured = true;
      return;
    }
    if (!params.has(PARAM)) {
      captured = true;
      return;
    }
    const values = params.getAll(PARAM), next = values.length === 1 && validId(values[0]) ? { version: 1, accountId: values[0], attempted: false } : { version: 1, invalid: true };
    try {
      storage = typeof value2 === "function" ? value2() : value2;
      storage.setItem(key, JSON.stringify(next));
    } catch {
      throw Object.assign(new Error("브라우저가 저장을 막아 플랫폼의 로그인을 이어받지 못했어요. 사이트 데이터 저장을 허용한 뒤 다시 열어 주세요."), { code: "PLATFORM_ENTRY_STORAGE", retryable: true });
    }
    intent = next;
    invalid = next.invalid === true;
    params.delete(PARAM);
    url.hash = params.toString();
    replaceUrl(url.href);
    captured = true;
  }
  function persist() {
    storage.setItem(key, JSON.stringify(intent));
  }
  return {
    capture,
    restore(value2) {
      if (invalid) throw mismatch();
      if (restored) return;
      storage = value2;
      const text2 = storage.getItem(key);
      if (text2) {
        try {
          if (text2.length > 1024) throw mismatch();
          intent = JSON.parse(text2);
        } catch {
          throw mismatch();
        }
        if (intent?.version !== 1 || !validId(intent.accountId) && !(intent.cancelled === true && intent.accountId === void 0) || typeof intent.attempted !== "boolean" || intent.cancelled !== void 0 && typeof intent.cancelled !== "boolean") throw mismatch();
        cancelled ||= intent.cancelled === true;
      }
      restored = true;
    },
    accountId: () => intent?.accountId || null,
    assertAccount(id) {
      if (intent?.accountId && id !== intent.accountId) throw mismatch();
    },
    isCancelled: () => cancelled,
    resume() {
      if (!cancelled) return;
      if (intent?.accountId) {
        intent.cancelled = false;
        intent.attempted = true;
        persist();
      } else {
        storage.removeItem(key);
        if (storage.getItem(key) !== null) throw mismatch();
        intent = null;
      }
      const url = new URL(getUrl()), params = new URLSearchParams(url.hash.slice(1));
      params.delete(CANCEL);
      url.hash = params.toString();
      replaceUrl(url.href);
      cancelled = false;
    },
    beginAttempt() {
      if (cancelled || !intent || intent.attempted) return false;
      intent.attempted = true;
      persist();
      return true;
    },
    stop() {
      if (intent) {
        intent.attempted = true;
        persist();
      }
    },
    cancel() {
      if (!intent && !cancelled && !new URLSearchParams(new URL(getUrl()).hash.slice(1)).has(PARAM)) return;
      cancelled = true;
      let durable = false;
      try {
        intent ||= { version: 1, attempted: true };
        intent.cancelled = true;
        intent.attempted = true;
        persist();
        durable = true;
      } catch {
      }
      if (!durable) {
        try {
          storage.removeItem(key);
          if (storage.getItem(key) !== null) throw mismatch();
        } catch {
        }
      }
      const url = new URL(getUrl()), params = new URLSearchParams(url.hash.slice(1));
      params.delete(PARAM);
      if (!durable) params.set(CANCEL, clientKey);
      url.hash = params.toString();
      try {
        if (url.href !== getUrl()) replaceUrl(url.href);
      } catch {
        throw Object.assign(new Error("로그아웃은 했지만 자동 로그인 끄기를 저장하지 못했어요. 이 창을 닫아 주세요."), { code: "PLATFORM_ENTRY_STORAGE", retryable: false });
      }
    }
  };
}
var PUBLIC = Object.freeze({ world: "https://synk.im/world/", care: "https://synk.im/care/", fortune: "https://synk.im/fortune/" });

// experiences/synk-account/src/product-account.mjs
var AUTH_ERRORS = /* @__PURE__ */ new Set(["AUTH_REQUIRED", "AUTH_SESSION_MISSING", "SESSION_REVOKED"]);
var PATH_AI_WAIT_MS = Object.freeze({ translate: 125e3, check: 125e3, doc_check: 6e4, interview_turn: 3e4, interview_review: 3e4 });
var CLASSROOM_ROUTES = Object.freeze({ classes: ["GET"], care: ["GET", "POST"] });
var CLASSROOM_ACTIONS = Object.freeze(["consent", "withdraw", "checkin"]);
var CLASSROOM_MAX_BYTES = 4096;
var CLASS_ID = /^[A-Za-z0-9_-]{1,64}$/;
var fault = (code, message, extra = {}) => Object.assign(new Error(message), { code, ...extra });
var missingAsset = (error) => ["ASSET_NOT_FOUND", "ASSET_NOT_CONFIRMED"].includes(error?.code) && typeof error?.assetId === "string" && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(error.assetId) ? { assetId: error.assetId } : {};
var publicError = (error) => ({ code: error.code || "ACCOUNT_UNAVAILABLE", message: error.message || "계정 연결을 확인하지 못했어요.", retryable: error.retryable === true, ...error.status ? { status: error.status } : {}, ...missingAsset(error) });
function createProductAccount({
  clientKey,
  endpoint,
  scope,
  validateState,
  resource = null,
  // PATH 앱만: 같은 로그인 세션으로 여는 둘째 자원(유학 준비 문서 path-study)과 그 검사기. 요청마다 request(op, values, { resource })로 고른다.
  extraResources = null,
  operations = { load: "careLoad", save: "careSave", delete: "careDelete" },
  onStatus = () => {
  },
  bridge,
  fetcher = globalThis.fetch,
  storage = globalThis.sessionStorage,
  getUrl = () => globalThis.location.href,
  configUrl = "/api/account-config",
  replaceUrl = (url) => globalThis.history.replaceState(null, "", url),
  navigate = (url) => globalThis.location.assign(url),
  loadCore = () => Promise.resolve().then(() => (init_core(), core_exports)),
  now = Date.now,
  cryptoAPI
} = {}) {
  const pathApp = clientKey === "path-app" || endpoint === "synk-path";
  if (typeof validateState !== "function" || (pathApp ? clientKey !== "path-app" || endpoint !== "synk-path" || scope !== "synk-path" || resource !== "path-app" : !["care", "path", "path-travel"].includes(clientKey) || !["synk-care", "synk-personal"].includes(endpoint))) throw new TypeError("앱 계정 설정 형식이 맞지 않아요.");
  const EXTRA = extraResources === null ? {} : extraResources;
  if (extraResources !== null && (!pathApp || typeof extraResources !== "object" || Array.isArray(extraResources) || Object.keys(EXTRA).join(",") !== "path-study" || typeof EXTRA["path-study"] !== "function")) throw new TypeError("PATH 둘째 자원은 path-study 하나만 받아요.");
  const validatorFor = (name) => name === resource ? validateState : Object.hasOwn(EXTRA, name) ? EXTRA[name] : null;
  const LIMIT = 4 * 1024 * 1024 + 32768;
  const SESSION_KEY2 = `synk.oauth.session.${clientKey}`;
  const OPERATIONS2 = new Set(Object.values(operations));
  const bridgeRequest = bridge?.accountRequest || bridge?.request;
  const native = typeof bridgeRequest === "function" && typeof bridge?.authStatus === "function";
  const platformEntry = native ? null : createPlatformEntry({ clientKey, getUrl, replaceUrl });
  let automaticNavigations = 0;
  let snapshot = { configured: false, signedIn: false, status: "unconfigured", accountId: null, account: null, sessionGeneration: 0, error: null };
  let config, core, session2 = null, pendingExchange = null, epoch = 0, loginIntent = 0, disposed = false, starting, started = false, refreshing, unsubscribe, nativeIdentity = null, nativeLoad = null, nativeGeneration = -1;
  const controllers = /* @__PURE__ */ new Set();
  const status = () => ({ ...snapshot, account: snapshot.account ? { ...snapshot.account } : null, error: snapshot.error ? { ...snapshot.error } : null });
  const emit = (patch) => {
    snapshot = { ...snapshot, ...patch, sessionGeneration: epoch };
    if (!disposed) onStatus(status());
    return status();
  };
  const guard = (expected) => {
    if (disposed || expected !== epoch) throw fault("ACCOUNT_CHANGED", "계정 연결이 바뀌었어요.");
  };
  const binding = () => [config.supabaseUrl, config.accountApiUrl, config.clients[clientKey].clientId, config.clients[clientKey].redirectUri].join("|");
  function stopRequests() {
    for (const controller of controllers) controller.abort();
  }
  function clearSession(error, nextStatus = "signed-out") {
    epoch++;
    session2 = null;
    pendingExchange = null;
    nativeIdentity = null;
    nativeLoad = null;
    stopRequests();
    if (!native) {
      try {
        storage?.removeItem(SESSION_KEY2);
      } catch {
        error ||= fault("STORAGE", "화면의 로그인은 종료했지만 저장을 지우지 못했어요. 이 창을 닫아 주세요.");
      }
    }
    return emit({ signedIn: false, status: snapshot.configured ? nextStatus : "unconfigured", accountId: null, account: null, error: error ? publicError(error) : null });
  }
  function saveSession(next) {
    session2 = next;
    try {
      storage.setItem(SESSION_KEY2, JSON.stringify({ ...next, configKey: binding() }));
    } catch {
      throw fault("STORAGE", "이 탭에 로그인을 보관하지 못했어요. 브라우저 저장 설정을 확인해 주세요.");
    }
  }
  async function responseJson(response) {
    if (!response.body?.getReader) {
      const text3 = await response.text();
      if (new TextEncoder().encode(text3).byteLength > LIMIT) throw fault("INVALID_RESPONSE", "계정 자료의 크기를 확인하지 못했어요.");
      try {
        return JSON.parse(text3);
      } catch {
        return null;
      }
    }
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let bytes = 0, text2 = "";
    try {
      for (; ; ) {
        const { done, value: value2 } = await reader.read();
        if (done) break;
        bytes += value2.byteLength;
        if (bytes > LIMIT) {
          await reader.cancel();
          throw fault("INVALID_RESPONSE", "계정 자료의 크기를 확인하지 못했어요.");
        }
        text2 += decoder.decode(value2, { stream: true });
      }
      text2 += decoder.decode();
      try {
        return JSON.parse(text2);
      } catch {
        return null;
      }
    } finally {
      reader.releaseLock();
    }
  }
  async function send(url, token2, body, { logout = false, timeoutMs = 12e3 } = {}) {
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), timeoutMs);
    controllers.add(abort);
    try {
      const response = await fetcher(url, {
        method: body === void 0 ? "GET" : "POST",
        signal: abort.signal,
        credentials: "omit",
        cache: "no-store",
        redirect: "error",
        headers: { apikey: config.supabasePublishableKey, Authorization: `Bearer ${token2}`, "X-SYNK-Product": "platform", "X-SYNK-Contract": "1", ...body === void 0 ? {} : { "Content-Type": "application/json" } },
        ...body === void 0 ? {} : { body: JSON.stringify(body) }
      });
      const data = logout && response.status === 204 ? null : await responseJson(response);
      return { response, data };
    } catch (error) {
      if (error.code) throw error;
      throw fault("NETWORK", "계정 서버에 연결하지 못했어요. 현재 자료를 유지하고 다시 시도해 주세요.", { retryable: true });
    } finally {
      clearTimeout(timer);
      controllers.delete(abort);
    }
  }
  async function refresh(expected) {
    if (refreshing) return refreshing;
    const old = session2;
    if (!old?.refresh_token) throw fault("AUTH_REQUIRED", "SYNK ID로 다시 로그인해 주세요.");
    const promise3 = (async () => {
      const next = await core.tokenRequest(config, { grant_type: "refresh_token", client_id: config.clients[clientKey].clientId, refresh_token: old.refresh_token }, fetcher);
      guard(expected);
      saveSession({ ...next, refresh_token: next.refresh_token || old.refresh_token });
      return session2.access_token;
    })();
    refreshing = promise3;
    try {
      return await promise3;
    } finally {
      if (refreshing === promise3) refreshing = null;
    }
  }
  function requestBody(operation, values = {}, validate = validateState) {
    if (!OPERATIONS2.has(operation) || !values || typeof values !== "object" || Array.isArray(values)) throw fault("INVALID_REQUEST", "제품 계정 요청을 확인해 주세요.");
    const careLibrarySave = clientKey === "care" && endpoint === "synk-care" && resource === null && operation === operations.save;
    const allowed = operation === operations.load ? [] : operation === operations.save ? ["expected_revision", "state", ...careLibrarySave ? ["messageLibraryVersion", "checkinPreferenceVersion"] : []] : ["expected_revision"];
    if (Object.keys(values).some((key) => !allowed.includes(key))) throw fault("INVALID_REQUEST", "제품 계정 요청을 확인해 주세요.");
    if (Object.hasOwn(values, "messageLibraryVersion") && (!careLibrarySave || values.messageLibraryVersion !== 1)) throw fault("INVALID_REQUEST", "문구 보관함 자료 형식이 맞지 않아요.");
    if (Object.hasOwn(values, "checkinPreferenceVersion") && (!careLibrarySave || values.checkinPreferenceVersion !== 1)) throw fault("INVALID_REQUEST", "안부 설정 자료 형식이 맞지 않아요.");
    if (operation === operations.load) return void 0;
    if (!Number.isSafeInteger(values.expected_revision) || values.expected_revision < 0) throw fault("INVALID_REQUEST", "저장할 자료의 버전을 확인해 주세요.");
    return { action: operation === operations.save ? "save" : "delete", expected_revision: values.expected_revision, ...operation === operations.save ? { state: validate(values.state) } : {}, ...Object.hasOwn(values, "messageLibraryVersion") ? { messageLibraryVersion: 1 } : {}, ...Object.hasOwn(values, "checkinPreferenceVersion") ? { checkinPreferenceVersion: 1 } : {} };
  }
  function validateResponse(data, ownerId, res = resource, validate = validateState) {
    if (data?.ok !== true) throw fault(data?.error?.code || "ACCOUNT_UNAVAILABLE", data?.error?.message || "계정 자료를 확인하지 못했어요.", { retryable: data?.error?.retryable === true, status: data?.error?.status, revision: data?.revision, ...missingAsset(data?.error) });
    if (data.scope !== scope || res && data.resource !== res || typeof data.accountId !== "string" || !data.accountId || data.accountId.length > 100 || !Number.isSafeInteger(data.revision) || data.revision < 0 || !Object.hasOwn(data, "state")) throw fault("INVALID_RESPONSE", "계정 자료의 형식을 확인하지 못했어요. 현재 자료를 유지해 주세요.");
    if (ownerId && data.accountId !== ownerId) throw fault("ACCOUNT_CHANGED", "다른 계정의 응답이 도착해 자료를 적용하지 않았어요.");
    return { ok: true, scope, ...res ? { resource: res } : {}, accountId: data.accountId, revision: data.revision, updatedAt: typeof data.updatedAt === "string" ? data.updatedAt : null, state: data.state === null ? null : validate(data.state) };
  }
  async function dispatch(operation, values, expected, ownerId, res = resource) {
    const validate = validatorFor(res);
    if (!validate) throw fault("INVALID_REQUEST", "제품 계정 요청을 확인해 주세요.");
    const body = requestBody(operation, values, validate);
    guard(expected);
    let data;
    if (native && res !== resource) throw fault("INVALID_REQUEST", "이 자료는 웹에서만 열 수 있어요.");
    if (native) {
      const params = operation === operations.load ? {} : operation === operations.save ? { expected_revision: body.expected_revision, state: body.state, ...Object.hasOwn(body, "messageLibraryVersion") ? { messageLibraryVersion: body.messageLibraryVersion } : {}, ...Object.hasOwn(body, "checkinPreferenceVersion") ? { checkinPreferenceVersion: body.checkinPreferenceVersion } : {} } : { expected_revision: body.expected_revision };
      data = await bridgeRequest.call(bridge, operation, params);
      guard(expected);
    } else {
      if (!session2?.access_token) throw fault("AUTH_REQUIRED", "SYNK ID로 로그인해 주세요.");
      let token2 = session2.access_token;
      if (session2.expires_at <= now() + 3e4) token2 = await refresh(expected);
      guard(expected);
      const url = `${config.accountApiUrl.replace(/\/$/, "")}/functions/v1/${endpoint}${res && body === void 0 ? `?resource=${encodeURIComponent(res)}` : ""}`;
      let result = await send(url, token2, body === void 0 || !res ? body : { ...body, resource: res });
      guard(expected);
      if (result.response.status === 401 && session2?.refresh_token) {
        token2 = session2.access_token !== token2 ? session2.access_token : await refresh(expected);
        guard(expected);
        result = await send(url, token2, body === void 0 || !res ? body : { ...body, resource: res });
        guard(expected);
      }
      if (!result.response.ok || result.data?.ok !== true) {
        const code = result.data?.error?.code || (result.response.status === 401 ? "AUTH_REQUIRED" : "ACCOUNT_UNAVAILABLE");
        throw fault(code, code === "REVISION_CONFLICT" ? "다른 기기에서 자료가 바뀌었어요. 계정 자료를 다시 불러와 주세요." : "계정 요청을 마치지 못했어요. 지금 화면의 자료는 그대로예요.", { status: result.response.status, revision: result.data?.revision, retryable: result.response.status === 429 || result.response.status >= 500, ...missingAsset(result.data?.error) });
      }
      data = result.data;
    }
    guard(expected);
    return validateResponse(data, ownerId, res, validate);
  }
  async function nativeStatus(source) {
    if (disposed) return status();
    const identity = source?.account?.synk_user_id, generation = source?.sessionGeneration ?? 0;
    if (!Number.isSafeInteger(generation) || generation < nativeGeneration) return status();
    nativeGeneration = generation;
    if (source?.status === "restoring" && nativeIdentity && nativeIdentity.endsWith(`:${generation}`)) return emit({ signedIn: false, status: "restoring", error: null });
    if (!source?.signedIn || !identity) {
      snapshot.configured = source?.configured === true;
      return clearSession(source?.error ? Object.assign(new Error(source.error.message), source.error) : null, source?.status || "signed-out");
    }
    const key = `${identity}:${generation}`;
    if (key === nativeIdentity && snapshot.accountId) return emit({ configured: true, signedIn: true, status: "signed-in", error: null });
    if (key === nativeIdentity && nativeLoad) return nativeLoad;
    epoch++;
    nativeIdentity = key;
    const expected = epoch;
    emit({ configured: true, signedIn: false, status: "restoring", accountId: null, account: null, error: null });
    const promise3 = (async () => {
      try {
        const data = await dispatch(operations.load, {}, expected, identity);
        guard(expected);
        return emit({ configured: true, signedIn: true, status: "signed-in", accountId: data.accountId, account: { synk_user_id: data.accountId, display_name: source.account.display_name || "" }, error: null });
      } catch (error) {
        if (expected === epoch && !disposed) return clearSession(error, "error");
        return status();
      }
    })();
    nativeLoad = promise3;
    try {
      return await promise3;
    } finally {
      if (nativeLoad === promise3) nativeLoad = null;
    }
  }
  async function begin() {
    const expected = epoch;
    platformEntry?.capture(storage);
    if (native) {
      const environment = await bridge.getEnvironment();
      guard(expected);
      if (environment?.clientId !== clientKey) throw fault("INVALID_BRIDGE", "제품 앱의 로그인 연결을 확인해 주세요.");
      if (disposed) return status();
      unsubscribe?.();
      unsubscribe = bridge.onAuthChanged((source2) => {
        void nativeStatus(source2).catch(() => {
        });
      });
      const source = await bridge.authStatus();
      guard(expected);
      return nativeStatus(source);
    }
    try {
      core = await loadCore();
    } catch {
      throw fault("NETWORK", "로그인 설정을 못 불러왔어요. 인터넷이 연결되면 다시 시도해 주세요.", { retryable: true });
    }
    guard(expected);
    let raw;
    const configEndpoint = new URL(configUrl, getUrl());
    if (configEndpoint.origin !== new URL(getUrl()).origin || configEndpoint.username || configEndpoint.password || configEndpoint.hash) throw fault("AUTH_CONFIG", "이 앱의 계정 설정 주소를 확인해 주세요.");
    const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 8e3);
    controllers.add(abort);
    try {
      const response = await fetcher(configEndpoint.href, { cache: "no-store", credentials: "omit", signal: abort.signal, redirect: "error" });
      if (response.ok) raw = await response.json();
      else if (response.status !== 404) throw fault("AUTH_CONFIG", "로그인 설정을 못 불러왔어요. 잠시 뒤 다시 시도해 주세요.", { status: response.status, retryable: response.status === 429 || response.status >= 500 });
    } catch (error) {
      if (error.code) throw error;
      throw fault("NETWORK", "로그인 설정을 못 불러왔어요. 인터넷이 연결되면 다시 시도해 주세요.", { retryable: true });
    } finally {
      clearTimeout(timer);
      controllers.delete(abort);
    }
    guard(expected);
    config = core.readConfig(raw || { version: 1 }, getUrl());
    const configured = !!(config.configured && config.clients[clientKey]?.clientId && config.clients[clientKey]?.redirectUri);
    if (!configured) {
      pendingExchange = null;
      return emit({ configured: false, status: "unconfigured", error: null });
    }
    emit({ configured: true, status: "restoring", error: null });
    platformEntry.restore(storage);
    if (platformEntry.isCancelled()) {
      session2 = null;
      pendingExchange = null;
      return emit({ signedIn: false, status: "signed-out", accountId: null, account: null, error: null });
    }
    const url = new URL(getUrl());
    if (url.searchParams.has("code") || url.searchParams.has("error")) {
      platformEntry.stop();
      try {
        pendingExchange = { fields: core.consumeCallback({ config, product: clientKey, url: url.href, storage, now: now() }), configKey: binding() };
      } finally {
        for (const key of ["code", "state", "error", "error_description"]) url.searchParams.delete(key);
        replaceUrl(url.href);
      }
    }
    if (pendingExchange) {
      if (pendingExchange.configKey !== binding()) throw fault("AUTH_REQUIRED", "로그인 연결 설정이 바뀌었어요. SYNK ID로 다시 로그인해 주세요.");
      const next = await core.tokenRequest(config, pendingExchange.fields, fetcher);
      guard(expected);
      pendingExchange = null;
      saveSession(next);
    } else {
      try {
        const text2 = storage.getItem(SESSION_KEY2);
        if (text2 && text2.length > 65536) throw Error("INVALID_SESSION");
        const value2 = JSON.parse(text2 || "null");
        if (value2) {
          if (value2.configKey !== binding() || typeof value2.access_token !== "string" || !value2.access_token || value2.access_token.length > 16384 || value2.refresh_token !== null && typeof value2.refresh_token !== "string" || !Number.isFinite(value2.expires_at)) throw Error("INVALID_SESSION");
          session2 = { access_token: value2.access_token, refresh_token: value2.refresh_token, expires_at: value2.expires_at };
        }
      } catch {
        storage.removeItem(SESSION_KEY2);
        session2 = null;
      }
    }
    if (!session2) return await automaticSignIn(expected) || emit({ signedIn: false, status: "signed-out", accountId: null, account: null, error: null });
    emit({ status: "restoring" });
    let data;
    try {
      data = await dispatch(operations.load, {}, expected, platformEntry.accountId());
      guard(expected);
    } catch (error) {
      guard(expected);
      if (!platformEntry.accountId() || ![...AUTH_ERRORS, "ACCOUNT_CHANGED"].includes(error.code)) throw error;
      session2 = null;
      storage.removeItem(SESSION_KEY2);
      const redirected = await automaticSignIn(expected);
      if (redirected) return redirected;
      platformEntry.assertAccount(null);
      throw error;
    }
    platformEntry.assertAccount(data.accountId);
    platformEntry.stop();
    return emit({ signedIn: true, status: "signed-in", accountId: data.accountId, account: { synk_user_id: data.accountId, display_name: "" }, error: null });
  }
  async function automaticSignIn(expected) {
    if (!platformEntry.beginAttempt()) return null;
    emit({ signedIn: false, accountId: null, account: null, status: "signing-in", error: null });
    const url = await core.beginOAuth({ config, product: clientKey, storage, now: now(), cryptoAPI });
    guard(expected);
    automaticNavigations++;
    navigate(url);
    return status();
  }
  async function start() {
    if (disposed) throw fault("ACCOUNT_CHANGED", "계정 연결이 종료됐어요.");
    if (starting) return starting;
    if (started && !snapshot.error?.retryable) return status();
    started = true;
    const expected = epoch;
    emit({ status: "restoring", error: null });
    const operation = begin().catch((error) => {
      if (disposed || expected !== epoch) return status();
      if (!native && error.retryable === true && !AUTH_ERRORS.has(error.code) && error.code !== "ACCOUNT_CHANGED")
        return emit({ signedIn: false, accountId: null, account: null, status: "error", error: publicError(error) });
      return clearSession(error, "error");
    });
    starting = operation;
    try {
      return await operation;
    } finally {
      if (starting === operation) starting = null;
    }
  }
  async function signIn() {
    const intent = ++loginIntent;
    const before = automaticNavigations;
    await start();
    if (disposed || intent !== loginIntent) throw fault("ACCOUNT_CHANGED", "계정 연결이 바뀌었어요.");
    if (snapshot.signedIn || automaticNavigations !== before) return status();
    if (native && snapshot.error?.retryable) {
      let result;
      try {
        result = await bridgeRequest.call(bridge, "load", {});
      } catch {
        result = { ok: false, error: { code: "NETWORK", message: "계정을 다시 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.", retryable: true } };
      }
      if (disposed || intent !== loginIntent) throw fault("ACCOUNT_CHANGED", "계정 연결이 바뀌었어요.");
      const source = await bridge.authStatus();
      if (disposed || intent !== loginIntent) throw fault("ACCOUNT_CHANGED", "계정 연결이 바뀌었어요.");
      await nativeStatus(source);
      if (disposed || intent !== loginIntent) throw fault("ACCOUNT_CHANGED", "계정 연결이 바뀌었어요.");
      if (snapshot.signedIn) return status();
      const error = snapshot.error || result?.error || { code: "AUTH_REQUIRED", message: "저장된 로그인을 확인하지 못했어요. SYNK ID로 다시 로그인해 주세요.", retryable: false };
      if (!snapshot.error) emit({ signedIn: false, accountId: null, account: null, status: "error", error: publicError(error) });
      throw Object.assign(new Error(error.message), error);
    }
    if (snapshot.error?.retryable) throw Object.assign(new Error(snapshot.error.message), snapshot.error);
    if (!snapshot.configured) throw fault("AUTH_CONFIG", "SYNK ID 로그인 설정이 아직 없어요. 지금은 이 기기의 수첩을 쓸 수 있어요.");
    if (native) {
      const result = await bridge.authSignIn();
      if (disposed || intent !== loginIntent) throw fault("ACCOUNT_CHANGED", "계정 연결이 바뀌었어요.");
      if (result?.ok === false) throw Object.assign(new Error(result.error?.message), result.error);
      return nativeStatus(result);
    }
    const expected = epoch;
    platformEntry.resume();
    const url = await core.beginOAuth({ config, product: clientKey, storage, now: now(), cryptoAPI });
    guard(expected);
    if (intent !== loginIntent) throw fault("ACCOUNT_CHANGED", "계정 연결이 바뀌었어요.");
    emit({ status: "signing-in", error: null });
    navigate(url);
    return status();
  }
  async function signOut() {
    loginIntent++;
    let entryError;
    try {
      platformEntry?.cancel();
    } catch (error) {
      entryError = error;
    }
    const old = session2;
    clearSession(entryError);
    if (native) {
      const result = await bridge.authSignOut();
      await nativeStatus(await bridge.authStatus());
      return result;
    }
    let serverSessionRevoked = !old, refreshRevoked = !old;
    if (old?.access_token && config) {
      const accountUrl = `${config.accountApiUrl.replace(/\/$/, "")}/functions/v1/synk-account`;
      try {
        const loaded = await send(accountUrl, old.access_token);
        const current = loaded.data?.sessions?.find((item2) => item2.current && !item2.revoked);
        if (current?.id) {
          const revoked = await send(accountUrl, old.access_token, { action: "revoke-session", session_id: current.id });
          serverSessionRevoked = revoked.response.ok && revoked.data?.ok === true;
          refreshRevoked = serverSessionRevoked && revoked.data.current === true && revoked.data.refreshRevoked === true;
        }
      } catch {
      }
      if (!refreshRevoked) {
        try {
          const result = await send(new URL("/auth/v1/logout?scope=local", config.supabaseUrl).href, old.access_token, {}, { logout: true });
          refreshRevoked = result.response.ok || result.response.status === 404 || serverSessionRevoked && result.response.status === 401;
        } catch {
        }
      }
    }
    return { ok: !snapshot.error, status: status(), serverRevoked: serverSessionRevoked && refreshRevoked, serverSessionRevoked, refreshRevoked };
  }
  async function request(operation, values = {}, { resource: res = resource } = {}) {
    if (!snapshot.signedIn || !snapshot.accountId) throw fault("AUTH_REQUIRED", "SYNK ID로 로그인한 뒤 계정 자료를 확인해 주세요.");
    if (!validatorFor(res)) throw fault("INVALID_REQUEST", "제품 계정 요청을 확인해 주세요.");
    const expected = epoch, ownerId = snapshot.accountId;
    try {
      return await dispatch(operation, values, expected, ownerId, res);
    } catch (error) {
      if (expected === epoch && (AUTH_ERRORS.has(error.code) || error.code === "ACCOUNT_CHANGED")) clearSession(error);
      throw error;
    }
  }
  async function requestPush(action, values = {}) {
    if (clientKey !== "care" || endpoint !== "synk-care" || native) throw fault("PUSH_UNSUPPORTED", "예약 알림은 플레저 웹에서 설정해 주세요.");
    if (!snapshot.signedIn || !snapshot.accountId) throw fault("AUTH_REQUIRED", "SYNK ID로 로그인한 뒤 알림을 설정해 주세요.");
    const allowed = { status: ["endpoint"], subscribe: ["subscription", "hour", "minute"], update: ["endpoint", "hour", "minute"], unsubscribe: ["endpoint"] };
    if (!Object.hasOwn(allowed, action) || !values || typeof values !== "object" || Array.isArray(values) || Object.keys(values).some((key) => !allowed[action].includes(key))) throw fault("INVALID_REQUEST", "알림 설정 형식이 맞지 않아요.");
    if (["subscribe", "update"].includes(action) && (!Number.isInteger(values.hour) || values.hour < 0 || values.hour > 23 || !Number.isInteger(values.minute) || values.minute < 0 || values.minute > 59)) throw fault("INVALID_REQUEST", "알림 시간이 맞지 않아요. 다시 골라 주세요.");
    if ((action === "update" || action === "unsubscribe" || Object.hasOwn(values, "endpoint")) && (typeof values.endpoint !== "string" || values.endpoint.length > 2048 || !values.endpoint.startsWith("https://"))) throw fault("INVALID_REQUEST", "이 기기의 알림 연결이 끊겼어요. 알림을 다시 켜 주세요.");
    if (action === "subscribe" && (!values.subscription || typeof values.subscription !== "object" || Array.isArray(values.subscription))) throw fault("INVALID_REQUEST", "이 기기의 알림 연결이 끊겼어요. 알림을 다시 켜 주세요.");
    const body = { action, ...values };
    if (new TextEncoder().encode(JSON.stringify(body)).byteLength > 8192) throw fault("INVALID_REQUEST", "알림 설정이 너무 커서 저장할 수 없어요.");
    const expected = epoch, ownerId = snapshot.accountId;
    try {
      guard(expected);
      let token2 = session2?.access_token;
      if (!token2) throw fault("AUTH_REQUIRED", "SYNK ID로 다시 로그인해 주세요.");
      if (session2.expires_at <= now() + 3e4) token2 = await refresh(expected);
      guard(expected);
      const url = `${config.accountApiUrl.replace(/\/$/, "")}/functions/v1/synk-care-push`;
      let result = await send(url, token2, body);
      guard(expected);
      if (result.response.status === 401 && session2?.refresh_token) {
        token2 = session2.access_token !== token2 ? session2.access_token : await refresh(expected);
        guard(expected);
        result = await send(url, token2, body);
        guard(expected);
      }
      const data = result.data;
      if (!result.response.ok || data?.ok !== true) throw fault(data?.error?.code || (result.response.status === 401 ? "AUTH_REQUIRED" : "PUSH_UNAVAILABLE"), "예약 알림을 설정하지 못했어요. 잠시 뒤 다시 시도해 주세요.", { status: result.response.status, retryable: result.response.status === 429 || result.response.status >= 500 });
      if (data.accountId !== ownerId) throw fault("ACCOUNT_CHANGED", "계정이 바뀌어 알림 설정을 적용하지 않았어요.");
      if (data.scope !== "synk-care-push" || typeof data.enabled !== "boolean" || data.timeZone !== "Asia/Seoul" || !Number.isInteger(data.hour) || data.hour < 0 || data.hour > 23 || !Number.isInteger(data.minute) || data.minute < 0 || data.minute > 59 || typeof data.publicKey !== "string" || !/^[A-Za-z0-9_-]{87}$/.test(data.publicKey)) throw fault("INVALID_RESPONSE", "알림 서버의 응답을 받지 못했어요. 잠시 뒤 다시 시도해 주세요.");
      return { ok: true, scope: data.scope, accountId: ownerId, enabled: data.enabled, hour: data.hour, minute: data.minute, timeZone: data.timeZone, publicKey: data.publicKey, ...typeof data.deviceId === "string" ? { deviceId: data.deviceId } : {} };
    } catch (error) {
      if (expected === epoch && (AUTH_ERRORS.has(error.code) || error.code === "ACCOUNT_CHANGED")) clearSession(error);
      throw error;
    }
  }
  async function requestTranslate(body) {
    if (!pathApp || native) throw fault("TRANSLATE_UNSUPPORTED", "이 기능은 PATH 웹에서만 쓸 수 있어요.");
    if (!snapshot.signedIn || !snapshot.accountId) throw fault("AUTH_REQUIRED", "SYNK ID로 로그인한 뒤 다시 눌러 주세요.");
    if (!body || typeof body !== "object" || Array.isArray(body) || !Object.hasOwn(PATH_AI_WAIT_MS, body.action)) throw fault("INVALID_REQUEST", "요청 형식이 맞지 않아요.");
    if (new TextEncoder().encode(JSON.stringify(body)).byteLength > 65536) throw fault("INVALID_REQUEST", "보낼 글이 너무 길어요.");
    const expected = epoch, ownerId = snapshot.accountId, wait = { timeoutMs: PATH_AI_WAIT_MS[body.action] };
    try {
      guard(expected);
      let token2 = session2?.access_token;
      if (!token2) throw fault("AUTH_REQUIRED", "SYNK ID로 다시 로그인해 주세요.");
      if (session2.expires_at <= now() + 3e4) token2 = await refresh(expected);
      guard(expected);
      const url = `${config.accountApiUrl.replace(/\/$/, "")}/functions/v1/synk-path`;
      let result = await send(url, token2, body, wait);
      guard(expected);
      if (result.response.status === 401 && session2?.refresh_token) {
        token2 = session2.access_token !== token2 ? session2.access_token : await refresh(expected);
        guard(expected);
        result = await send(url, token2, body, wait);
        guard(expected);
      }
      const data = result.data;
      if (!result.response.ok || data?.ok !== true) throw fault(data?.error?.code || (result.response.status === 401 ? "AUTH_REQUIRED" : "TRANSLATE_UNAVAILABLE"), "요청을 처리하지 못했어요.", { status: result.response.status, retryable: false });
      if (data.accountId !== ownerId) throw fault("ACCOUNT_CHANGED", "계정이 바뀌어 결과를 보이지 않았어요.");
      if (data.scope !== "synk-path" || data.action !== body.action) throw fault("INVALID_RESPONSE", "결과의 형식을 확인하지 못했어요.");
      return data;
    } catch (error) {
      if (expected === epoch && (AUTH_ERRORS.has(error.code) || error.code === "ACCOUNT_CHANGED")) clearSession(error);
      throw error;
    }
  }
  async function requestClassroom(method, route, { classId = null, body } = {}) {
    if (!pathApp || native) throw fault("CLASSROOM_UNSUPPORTED", "이 기능은 PATH 웹에서만 쓸 수 있어요.");
    if (!snapshot.signedIn || !snapshot.accountId) throw fault("AUTH_REQUIRED", "SYNK ID로 로그인한 뒤 다시 눌러 주세요.");
    if (typeof route !== "string" || !Object.hasOwn(CLASSROOM_ROUTES, route) || !CLASSROOM_ROUTES[route].includes(method)) throw fault("INVALID_REQUEST", "요청 형식이 맞지 않아요.");
    if (route === "care" ? typeof classId !== "string" || !CLASS_ID.test(classId) : classId !== null) throw fault("INVALID_REQUEST", "요청 형식이 맞지 않아요.");
    const hasBody = method === "POST";
    if (hasBody ? !body || typeof body !== "object" || Array.isArray(body) : body !== void 0) throw fault("INVALID_REQUEST", "요청 형식이 맞지 않아요.");
    const text2 = hasBody ? JSON.stringify(body) : void 0;
    if (hasBody && new TextEncoder().encode(text2).byteLength > CLASSROOM_MAX_BYTES) throw fault("INVALID_REQUEST", "보낼 내용이 너무 커요.");
    const payload = hasBody ? JSON.parse(text2) : void 0;
    if (hasBody && (!payload || typeof payload !== "object" || Array.isArray(payload) || !CLASSROOM_ACTIONS.includes(payload.action))) throw fault("INVALID_REQUEST", "요청 형식이 맞지 않아요.");
    const base = new URL(config.accountApiUrl);
    const url = new URL(`/functions/v1/synk-classroom/api/${route === "care" ? "learner/care" : "classes"}`, base.origin);
    if (route === "care") url.searchParams.set("classId", classId);
    const expected = epoch, ownerId = snapshot.accountId;
    guard(expected);
    let token2 = session2?.access_token;
    if (!token2) throw fault("AUTH_REQUIRED", "SYNK ID로 다시 로그인해 주세요.");
    if (session2.expires_at <= now() + 3e4) token2 = await refresh(expected);
    guard(expected);
    let result = await send(url.href, token2, payload, { timeoutMs: 15e3 });
    guard(expected);
    if (result.response.status === 401 && session2?.refresh_token) {
      token2 = session2.access_token !== token2 ? session2.access_token : await refresh(expected);
      guard(expected);
      result = await send(url.href, token2, payload, { timeoutMs: 15e3 });
      guard(expected);
    }
    const data = result.data, status2 = result.response.status;
    if (!result.response.ok || data?.ok !== true) throw fault(typeof data?.error?.code === "string" ? data.error.code : status2 === 401 || status2 === 403 ? "CLASSROOM_AUTH" : "CLASSROOM_UNAVAILABLE", "요청을 처리하지 못했어요.", { status: status2, retryable: status2 === 429 || status2 >= 500 });
    if (Object.hasOwn(data, "accountId") && data.accountId !== ownerId) throw fault("ACCOUNT_CHANGED", "계정이 바뀌어 결과를 보이지 않았어요.");
    return data;
  }
  function dispose() {
    disposed = true;
    epoch++;
    loginIntent++;
    session2 = null;
    pendingExchange = null;
    nativeIdentity = null;
    unsubscribe?.();
    stopRequests();
  }
  return Object.freeze({ start, status, signIn, signOut, request, requestPush, requestTranslate, requestClassroom, dispose });
}

// experiences/synk-account/src/document-sync.mjs
var validRevision = (value2) => Number.isSafeInteger(value2) && value2 >= 0;
var failure = (code, revision2) => Object.assign(new Error(code), { code, ...validRevision(revision2) ? { revision: revision2 } : {} });
var messages = {
  CARE_CLIENT_UPDATE_REQUIRED: "더 새 판의 앱에서 저장한 문구 보관함이나 안부 설정이 있어요. 지금 자료를 파일로 내보낸 뒤 페이지를 새로 고쳐 주세요.",
  CARE_LIBRARY_RECOVERY_REVIEW: "계정 보관함의 이전 문구·즐겨찾기 또는 안부 주기 설정이 이 임시기록에는 없어요. 임시기록을 복구 파일로 백업한 뒤 계정 수첩을 선택해 주세요.",
  REVISION_CONFLICT: "다른 기기에서 기록이 바뀌었어요. 어느 기록을 사용할지 골라 주세요.",
  LOCAL_CHANGED_DURING_REFRESH: "가져오는 동안 새로 수정한 내용이 있어요. 기록을 다시 골라 주세요.",
  AUTH_REQUIRED: "SYNK 계정에 다시 로그인해 주세요.",
  SESSION_REVOKED: "로그인이 종료되었어요. 다시 로그인해 주세요.",
  ACCOUNT_UNAVAILABLE: "지금은 이 계정의 기록을 사용할 수 없어요.",
  PRODUCT_FORBIDDEN: "이 로그인으로는 플레저 기록에 접근할 수 없어요.",
  CARE_ACCOUNT_MISMATCH: "로그인 계정과 기록의 계정이 달라요. 다시 로그인해 주세요.",
  INVALID_CARE_RESPONSE: "계정에서 받은 기록을 확인하지 못했어요. 다시 불러와 주세요.",
  INVALID_CARE_STATE: "저장할 기록을 확인하지 못했어요. 현재 자료를 내보내 주세요.",
  INVALID_LOCAL_CACHE: "읽지 못한 기기 임시 기록의 원본을 그대로 보존했어요. 로그인한 계정의 기록으로 확인된 원본만 복구 파일로 내보내거나 직접 지울 수 있어요.",
  LOCAL_DRAFT_CONFLICT: "이 계정의 미저장 기록이 기기에 남아 있어요. 다른 탭에서 편집 중일 수도 있으니 이어서 사용할 기록을 직접 골라 주세요. 고르지 않은 기록도 보존해요.",
  LOCAL_STORAGE_UNAVAILABLE: "이 기기의 임시 기록을 보관하거나 지우지 못했어요. 저장 결과를 확인하고 현재 자료를 내보내 주세요.",
  LOCAL_CACHE_IN_USE: "현재 변경을 저장하거나 계정 저장본으로 전환한 뒤 이 계정의 임시기록을 지울 수 있어요. 진행 중인 저장·조회도 먼저 마쳐 주세요.",
  LOCAL_RECOVERY_AUTH_REQUIRED: "임시기록을 남긴 SYNK 계정으로 로그인해야 복구 파일 내보내기와 삭제를 할 수 있어요.",
  PAYLOAD_TOO_LARGE: "저장할 기록이 계정 보관 크기를 넘었어요. 먼저 내보낸 뒤 내용을 줄여 저장해 주세요.",
  INVALID_PERSONAL_STATE: "저장할 기록 형식을 확인하지 못했어요. 현재 자료를 내보내 보관해 주세요.",
  PERSONAL_DATA_TOO_LARGE: "저장할 기록이 계정 보관 크기를 넘었어요. 먼저 내보낸 뒤 내용을 줄여 저장해 주세요.",
  REVISION_CAPACITY: "이 기록의 저장 횟수 한도에 도달했어요. 현재 자료를 내보내 보관하고 지원을 요청해 주세요.",
  ASSET_NOT_FOUND: "앨범 원본을 찾지 못했어요. 현재 화면에 원본이 있다면 저장 다시 시도로 다시 올려 주세요.",
  ASSET_NOT_CONFIRMED: "앨범 원본의 보관을 확인하지 못했어요. 저장 다시 시도로 원본을 다시 올려 주세요.",
  MEDIA_QUOTA_EXCEEDED: "사진·음성 보관 공간 20MiB 또는 파일 수 한도에 도달했어요. 기존 사진·음성을 제거하고 저장을 마친 뒤 새 파일을 추가해 주세요.",
  CARE_UNAVAILABLE: "계정 저장 연결이 아직 준비되지 않았어요. 현재 기록은 이 기기에서 보관해요.",
  AUTH_UNAVAILABLE: "로그인 서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요."
};
var documentSyncErrorMessage = (error) => messages[error?.code] || error?.message || "계정에 저장하지 못했어요. 연결을 확인한 뒤 다시 시도해 주세요.";
function createDocumentSync({ transport, storage, onState = () => {
}, onStatus = () => {
}, onSaved = () => {
}, onRemoved = () => {
}, validateState, emptyState, requiresConflictReview = () => false, preferRemoteOnOpen = false, scope, resource = null, cachePrefix, operations = { load: "careLoad", save: "careSave", delete: "careDelete" } }) {
  if (typeof validateState !== "function" || typeof emptyState !== "function" || typeof requiresConflictReview !== "function" || !scope || !cachePrefix) throw new TypeError("제품 기록 계약이 필요해요.");
  const clone3 = (value2) => validateState(value2);
  const PREFIX = cachePrefix;
  if (typeof transport !== "function") throw new TypeError("계정 저장 통로가 필요해요.");
  let active = null, generation = 0, localError = null;
  const records = /* @__PURE__ */ new Map(), knownKeys = /* @__PURE__ */ new Set();
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const localSummary = () => {
    const all = [...records.values()], own = active ? all.filter((value2) => value2.accountId === active.accountId) : [];
    return {
      count: active ? own.length : all.length,
      pending: own.filter((value2) => value2.pending).length,
      corrupt: own.filter((value2) => value2.corrupt).length,
      exportable: own.length,
      unknown: all.filter((value2) => !value2.accountId).length,
      error: localError
    };
  };
  function recordOwner(key, cached) {
    if (typeof cached?.accountId !== "string" || !cached.accountId || cached.accountId.length > 120 || /[\x00-\x20]/.test(cached.accountId)) return null;
    const base = PREFIX + encodeURIComponent(cached.accountId);
    return key === base && cached.draftId === void 0 || UUID.test(cached.draftId || "") && key === base + ":draft:" + cached.draftId ? cached.accountId : null;
  }
  function cacheRecord(key, raw) {
    let accountId = null;
    try {
      if (new TextEncoder().encode(raw).byteLength > 4 * 1024 * 1024 + 32768) throw failure("INVALID_LOCAL_CACHE");
      const cached = JSON.parse(raw);
      accountId = recordOwner(key, cached);
      const base = PREFIX + encodeURIComponent(cached?.accountId);
      const draft = typeof cached?.draftId === "string" && UUID.test(cached.draftId);
      if (cached?.version !== 1 || typeof cached.accountId !== "string" || !(draft ? key === base + ":draft:" + cached.draftId : cached.draftId === void 0 && key === base) || draft && (typeof cached.createdAt !== "string" || !Number.isFinite(Date.parse(cached.createdAt))) || typeof cached.pending !== "boolean" || cached.baseRevision !== null && !validRevision(cached.baseRevision)) throw failure("INVALID_LOCAL_CACHE");
      const state2 = clone3(cached.state);
      return { accountId, pending: cached.pending, corrupt: false, cached: { ...cached, state: state2 } };
    } catch {
      return { accountId, pending: false, corrupt: true };
    }
  }
  function localEntries() {
    const keys = new Set(knownKeys);
    if (typeof storage?.key !== "function" || !Number.isSafeInteger(storage.length) || storage.length < 0) throw failure("LOCAL_STORAGE_UNAVAILABLE");
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (typeof key === "string" && key.startsWith(PREFIX)) keys.add(key);
    }
    if (!storage?.getItem) throw failure("LOCAL_STORAGE_UNAVAILABLE");
    return [...keys].sort().flatMap((key) => {
      const raw = storage.getItem(key);
      return raw === null || raw === void 0 ? [] : [{ key, raw }];
    });
  }
  function erase(key, expectedRaw) {
    if (!storage?.removeItem) throw failure("LOCAL_STORAGE_UNAVAILABLE");
    if (expectedRaw !== void 0 && storage.getItem(key) !== expectedRaw) return false;
    storage.removeItem(key);
    records.delete(key);
    knownKeys.delete(key);
    return true;
  }
  function localRecords() {
    try {
      const entries = localEntries();
      records.clear();
      localError = null;
      for (const { key, raw } of entries) {
        knownKeys.add(key);
        const record = cacheRecord(key, raw);
        records.set(key, { ...record, key, raw });
        if (active && record.accountId === active.accountId && !record.pending && !record.corrupt) try {
          erase(key, raw);
        } catch {
          localError = { code: "LOCAL_STORAGE_UNAVAILABLE", message: messages.LOCAL_STORAGE_UNAVAILABLE };
        }
      }
    } catch {
      localError = { code: "LOCAL_STORAGE_UNAVAILABLE", message: messages.LOCAL_STORAGE_UNAVAILABLE };
    }
    return localSummary();
  }
  function exportLocalRecords() {
    if (!active) throw failure("LOCAL_RECOVERY_AUTH_REQUIRED");
    try {
      return { format: "synk-account-local-recovery", version: 1, scope, resource, accountId: active.accountId, entries: localEntries().filter(({ key, raw }) => cacheRecord(key, raw).accountId === active.accountId) };
    } catch {
      localError = { code: "LOCAL_STORAGE_UNAVAILABLE", message: messages.LOCAL_STORAGE_UNAVAILABLE };
      if (active) emit(active, "storage-error", failure("LOCAL_STORAGE_UNAVAILABLE"));
      else emitClosed();
      throw failure("LOCAL_STORAGE_UNAVAILABLE");
    }
  }
  function emitClosed() {
    const local = localSummary(), error = localError || (local.corrupt ? { code: "INVALID_LOCAL_CACHE", message: messages.INVALID_LOCAL_CACHE } : null);
    onStatus({ status: "closed", revision: null, accountId: null, error, pending: false, pendingStored: true, localPersistenceError: !!localError, localRecords: local, localDrafts: [] });
  }
  function clearLocalRecords() {
    const context = active;
    if (!context) {
      emitClosed();
      return false;
    }
    if (context.pending || context.busy || context.deleting) {
      emit(context, "error", failure("LOCAL_CACHE_IN_USE"));
      return false;
    }
    try {
      for (const { key, raw } of localEntries()) if (cacheRecord(key, raw).accountId === context.accountId) erase(key, raw);
      localRecords();
      localError = null;
      context.storageError = false;
      context.invalidCache = false;
      context.localChoice = false;
      emit(context, "synced");
      return true;
    } catch {
      context.storageError = true;
      localRecords();
      localError = { code: "LOCAL_STORAGE_UNAVAILABLE", message: messages.LOCAL_STORAGE_UNAVAILABLE };
      emit(context, "storage-error", failure("LOCAL_STORAGE_UNAVAILABLE"));
      return false;
    }
  }
  localRecords();
  const isCurrent = (context) => active === context && context.generation === generation;
  const emitState = (context) => {
    if (isCurrent(context)) onState(clone3(context.state));
  };
  function draftGroups(context, all = false) {
    localRecords();
    const groups = /* @__PURE__ */ new Map(), excluded = all ? /* @__PURE__ */ new Set() : /* @__PURE__ */ new Set([...context.owned.keys(), ...context.recovery.keys()]);
    for (const record of records.values()) {
      if (!record.pending || record.corrupt || record.cached.accountId !== context.accountId || excluded.has(record.key)) continue;
      const signature = JSON.stringify({ baseRevision: record.cached.baseRevision, state: record.cached.state });
      let group = groups.get(signature);
      if (!group) {
        group = {
          id: record.cached.draftId || "legacy",
          createdAt: record.cached.createdAt || null,
          baseRevision: record.cached.baseRevision,
          state: record.cached.state,
          entries: /* @__PURE__ */ new Map(),
          itemCount: Object.values(record.cached.state).reduce((n, value2) => n + (Array.isArray(value2) ? value2.length : 0), 0)
        };
        groups.set(signature, group);
      }
      group.entries.set(record.key, record.raw);
    }
    return [...groups.values()].sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || "") || a.id.localeCompare(b.id));
  }
  const publicDrafts = (groups) => groups.map(({ id, createdAt, baseRevision, itemCount, entries }) => ({ id, createdAt, baseRevision, itemCount, copies: entries.size }));
  const emit = (context, status, error = null) => {
    if (!isCurrent(context)) return;
    context.choices = draftGroups(context);
    if (context.localChoice && !context.choices.length && !localError) context.localChoice = false;
    context.invalidCache = [...records.values()].some((record) => record.corrupt && record.accountId === context.accountId);
    const currentSignature = JSON.stringify(context.state);
    const pendingStored = !context.pending || !localError && [...records.values()].some((record) => record.pending && !record.corrupt && record.cached.accountId === context.accountId && JSON.stringify(record.cached.state) === currentSignature);
    const warning = context.invalidCache ? { code: "INVALID_LOCAL_CACHE", message: messages.INVALID_LOCAL_CACHE } : context.storageError || localError ? { code: "LOCAL_STORAGE_UNAVAILABLE", message: messages.LOCAL_STORAGE_UNAVAILABLE } : null;
    const choiceError = context.localChoice ? { code: "LOCAL_DRAFT_CONFLICT", message: messages.LOCAL_DRAFT_CONFLICT } : null;
    const notification = {
      status: choiceError ? "local-conflict" : !error && warning ? warning.code === "INVALID_LOCAL_CACHE" ? "error" : "storage-error" : status,
      revision: context.revision,
      accountId: context.accountId,
      pending: context.pending,
      pendingStored,
      localPersistenceError: !!(context.storageError || localError),
      localRecords: localSummary(),
      localDrafts: publicDrafts(context.choices),
      warning,
      error: error ? { code: error.code || "CARE_SYNC_FAILED", message: documentSyncErrorMessage(error), ...typeof error.assetId === "string" && UUID.test(error.assetId) ? { assetId: error.assetId } : {} } : choiceError || warning
    };
    context.lastNotification = notification;
    onStatus(notification);
  };
  function removeEntries(context, entries) {
    let ok = true;
    for (const [key, raw] of entries) try {
      erase(key, raw);
      context.owned.delete(key);
      context.recovery.delete(key);
    } catch {
      context.storageError = true;
      ok = false;
    }
    return ok;
  }
  function detachDraft(context) {
    context.owned = /* @__PURE__ */ new Map();
    context.recovery = /* @__PURE__ */ new Map();
    context.currentDraft = null;
  }
  function persist(context) {
    if (!isCurrent(context)) return false;
    try {
      if (context.pending) {
        if (!storage?.setItem) throw failure("LOCAL_STORAGE_UNAVAILABLE");
        const signature = JSON.stringify({ baseRevision: context.baseRevision, state: context.state });
        if (context.currentDraft?.signature === signature && storage.getItem(context.currentDraft.key) === context.currentDraft.raw) {
          if (!removeEntries(context, new Map([...context.owned].filter(([key2]) => key2 !== context.currentDraft.key)))) return false;
          context.storageError = false;
          return true;
        }
        const draftId = globalThis.crypto.randomUUID(), key = context.key + ":draft:" + draftId;
        const raw = JSON.stringify({
          version: 1,
          accountId: context.accountId,
          draftId,
          createdAt: (/* @__PURE__ */ new Date()).toISOString(),
          baseRevision: context.baseRevision,
          state: context.state,
          pending: true
        });
        storage.setItem(key, raw);
        const previous = new Map(context.owned);
        context.owned.set(key, raw);
        context.currentDraft = { key, raw, signature };
        knownKeys.add(key);
        records.set(key, { ...cacheRecord(key, raw), key, raw });
        if (!removeEntries(context, previous)) return false;
      } else if (!removeEntries(context, new Map([...context.recovery, ...context.owned]))) return false;
      if (context.storageError && localError?.code === "LOCAL_STORAGE_UNAVAILABLE") localError = null;
      context.storageError = false;
      return true;
    } catch {
      context.storageError = true;
      return false;
    }
  }
  function stopTimer(context) {
    if (context?.timer) clearTimeout(context.timer);
    if (context) context.timer = null;
  }
  function schedule(context) {
    stopTimer(context);
    if (!isCurrent(context) || context.conflict || context.localChoice || context.deleting) return;
    context.timer = setTimeout(() => {
      context.timer = null;
      void flush();
    }, 400);
    context.timer.unref?.();
  }
  function reportFailure(context, error) {
    if (!isCurrent(context)) return false;
    if (["REVISION_CONFLICT", "LOCAL_CHANGED_DURING_REFRESH"].includes(error?.code)) {
      context.conflict = true;
      if (validRevision(error.revision)) context.revision = error.revision;
      persist(context);
      emit(context, "conflict", error);
    } else {
      const hard = ["AUTH_REQUIRED", "SESSION_REVOKED", "ACCOUNT_UNAVAILABLE", "PRODUCT_FORBIDDEN", "CARE_ACCOUNT_MISMATCH", "INVALID_CARE_RESPONSE", "INVALID_CARE_STATE", "CARE_CLIENT_UPDATE_REQUIRED", "PAYLOAD_TOO_LARGE", "INVALID_PERSONAL_STATE", "PERSONAL_DATA_TOO_LARGE", "REVISION_CAPACITY", "ASSET_NOT_FOUND", "ASSET_NOT_CONFIRMED", "MEDIA_QUOTA_EXCEEDED"].includes(error?.code);
      emit(context, hard ? "error" : "offline", error);
    }
    return false;
  }
  function enqueue(context, operation) {
    if (!context || !isCurrent(context)) return Promise.resolve(false);
    context.busy++;
    const result = context.chain.catch(() => {
    }).then(async () => {
      try {
        return isCurrent(context) ? await operation() : false;
      } catch (error) {
        return reportFailure(context, error);
      } finally {
        context.busy--;
      }
    });
    context.chain = result;
    return result;
  }
  async function request(context, action, body) {
    const reply = await transport(action, body);
    if (!isCurrent(context)) throw failure("CARE_SESSION_ENDED");
    if (reply?.ok === false) throw Object.assign(failure(reply.error?.code || reply.code || "CARE_SYNC_FAILED", reply.revision), typeof reply.error?.assetId === "string" && UUID.test(reply.error.assetId) ? { assetId: reply.error.assetId } : {});
    if (!reply || reply.ok !== true || reply.scope !== scope || resource && reply.resource !== resource || !validRevision(reply.revision) || !Object.hasOwn(reply, "state")) throw failure("INVALID_CARE_RESPONSE");
    if (reply.accountId !== context.accountId) throw failure("CARE_ACCOUNT_MISMATCH");
    let state2;
    try {
      state2 = reply.state === null ? emptyState() : clone3(reply.state);
    } catch {
      throw failure("INVALID_CARE_RESPONSE");
    }
    return { ...reply, state: state2, empty: reply.state === null };
  }
  async function load(context, mode = "refresh") {
    const before = context.sequence;
    emit(context, "loading");
    const remote = await request(context, operations.load);
    if (mode === "remote" && before !== context.sequence) {
      context.conflict = true;
      persist(context);
      emit(context, "conflict", failure("LOCAL_CHANGED_DURING_REFRESH"));
      return false;
    }
    if (mode === "remote" && context.pending && !persist(context)) {
      emit(context, "storage-error", failure("LOCAL_STORAGE_UNAVAILABLE"));
      return false;
    }
    context.known = true;
    context.revision = remote.revision;
    if (context.localChoice && mode !== "remote") {
      context.state = remote.state;
      context.baseRevision = remote.revision;
      emitState(context);
      emit(context, "local-conflict");
      return false;
    }
    if (mode === "local") {
      context.baseRevision = remote.revision;
      context.pending = true;
      context.conflict = false;
      persist(context);
      return true;
    }
    if (mode !== "remote" && context.pending) {
      if (context.baseRevision === null && remote.empty && remote.revision === 0) context.baseRevision = 0;
      const conflictCode = context.baseRevision !== remote.revision ? "REVISION_CONFLICT" : requiresConflictReview(context.state, remote.state) ? "CARE_LIBRARY_RECOVERY_REVIEW" : null;
      if (conflictCode) {
        context.conflict = true;
        persist(context);
        emit(context, "conflict", failure(conflictCode, remote.revision));
        return false;
      }
      context.conflict = false;
      persist(context);
      emit(context, "idle");
      return true;
    }
    const changed = JSON.stringify(context.state) !== JSON.stringify(remote.state);
    if (mode === "remote") {
      detachDraft(context);
      context.localChoice = false;
    }
    context.state = remote.state;
    context.baseRevision = remote.revision;
    context.pending = false;
    context.conflict = false;
    persist(context);
    if (changed || mode === "remote") emitState(context);
    emit(context, "synced");
    return true;
  }
  async function drain(context) {
    if (context.localChoice) {
      emit(context, "local-conflict");
      if (!context.localChoice) return load(context);
    }
    if (context.localChoice) {
      emit(context, "local-conflict");
      return false;
    }
    if (!context.known && !await load(context)) return false;
    if (!isCurrent(context) || context.conflict || context.deleting) return false;
    while (context.pending && isCurrent(context) && !context.conflict && !context.deleting) {
      const sequence = context.sequence, sent = clone3(context.state), expected = context.baseRevision;
      const acknowledged = new Map([...context.recovery, ...context.owned]);
      emit(context, "saving");
      const remote = await request(context, operations.save, { expected_revision: expected, state: sent });
      if (remote.revision !== expected + 1 || remote.empty) throw failure("INVALID_CARE_RESPONSE");
      onSaved(clone3(remote.state));
      context.revision = remote.revision;
      context.baseRevision = remote.revision;
      if (context.sequence === sequence) {
        context.state = remote.state;
        context.pending = false;
      }
      removeEntries(context, acknowledged);
      if (!context.pending) context.currentDraft = null;
      persist(context);
      emit(context, context.pending ? "idle" : "synced");
    }
    return !context.pending;
  }
  function close() {
    if (active?.storageListener) globalThis.removeEventListener?.("storage", active.storageListener);
    stopTimer(active);
    if (active && !active.pending) persist(active);
    const cleanupError = active?.storageError;
    generation += 1;
    active = null;
    localRecords();
    if (cleanupError) localError = { code: "LOCAL_STORAGE_UNAVAILABLE", message: messages.LOCAL_STORAGE_UNAVAILABLE };
    onState(emptyState());
    emitClosed();
  }
  async function open(accountId) {
    if (typeof accountId !== "string" || !accountId || accountId.length > 120 || /[\x00-\x20]/.test(accountId)) throw failure("INVALID_ACCOUNT_ID");
    close();
    const context = {
      accountId,
      key: PREFIX + encodeURIComponent(accountId),
      generation,
      chain: Promise.resolve(),
      state: emptyState(),
      revision: null,
      baseRevision: null,
      pending: false,
      known: false,
      conflict: false,
      deleting: false,
      sequence: 0,
      storageError: false,
      invalidCache: false,
      timer: null,
      busy: 0
    };
    Object.assign(context, { owned: /* @__PURE__ */ new Map(), recovery: /* @__PURE__ */ new Map(), currentDraft: null, choices: [], localChoice: false });
    active = context;
    knownKeys.add(context.key);
    try {
      const choices = draftGroups(context, true);
      context.invalidCache = [...records.values()].some((record) => record.corrupt && record.accountId === accountId);
      if (choices.length && !preferRemoteOnOpen) context.localChoice = true;
    } catch {
      context.storageError = true;
      emit(context, "storage-error");
    }
    emitState(context);
    context.storageListener = (event) => {
      if (!isCurrent(context) || event.key !== null && !(event.key === context.key || event.key?.startsWith(context.key + ":draft:"))) return;
      const choosing = context.localChoice, previous = context.lastNotification;
      emit(context, choosing ? "synced" : previous?.status || (context.pending ? "idle" : "synced"), choosing ? null : previous?.error);
      if (choosing && !context.localChoice && !context.pending) void refresh();
    };
    globalThis.addEventListener?.("storage", context.storageListener);
    return enqueue(context, async () => {
      const loaded = await load(context);
      if (loaded && context.pending) schedule(context);
      return loaded;
    });
  }
  function change(state2) {
    const context = active;
    if (!context) throw failure("CARE_ACCOUNT_REQUIRED");
    if (context.deleting) throw failure("CARE_DELETE_IN_PROGRESS");
    if (context.localChoice) {
      emit(context, "local-conflict");
      if (context.localChoice) throw failure("LOCAL_DRAFT_CONFLICT");
    }
    const normalized = clone3(state2);
    if (JSON.stringify(normalized) === JSON.stringify(context.state)) return false;
    context.state = normalized;
    context.pending = true;
    context.sequence += 1;
    persist(context);
    emit(context, context.conflict ? "conflict" : "idle");
    schedule(context);
    return true;
  }
  function flush() {
    const context = active;
    stopTimer(context);
    return enqueue(context, () => drain(context));
  }
  function refresh() {
    const context = active;
    stopTimer(context);
    return enqueue(context, async () => {
      const loaded = await load(context);
      if (loaded && context.pending) schedule(context);
      return loaded;
    });
  }
  function resolveRemote() {
    const context = active;
    stopTimer(context);
    return enqueue(context, () => {
      if (context.pending && !persist(context)) {
        emit(context, "storage-error", failure("LOCAL_STORAGE_UNAVAILABLE"));
        return false;
      }
      return load(context, "remote");
    });
  }
  function resolveLocal() {
    const context = active;
    stopTimer(context);
    return enqueue(context, async () => {
      if (!await load(context, "local")) return false;
      return drain(context);
    });
  }
  function selectLocalDraft(id) {
    const context = active;
    stopTimer(context);
    return enqueue(context, async () => {
      if (context.pending && !persist(context)) {
        emit(context, "storage-error");
        return false;
      }
      const selected = draftGroups(context).find((group) => group.id === id);
      if (!selected) {
        emit(context, "synced");
        if (!context.localChoice && !context.pending) await load(context);
        return false;
      }
      detachDraft(context);
      context.recovery = new Map(selected.entries);
      context.state = clone3(selected.state);
      context.baseRevision = selected.baseRevision;
      context.pending = true;
      context.known = false;
      context.conflict = false;
      context.localChoice = false;
      context.sequence++;
      emitState(context);
      try {
        const loaded = await load(context);
        if (loaded && context.pending) schedule(context);
      } catch (error) {
        reportFailure(context, error);
      }
      return true;
    });
  }
  function remove() {
    const context = active;
    stopTimer(context);
    if (!context) return Promise.resolve(false);
    context.deleting = true;
    return enqueue(context, async () => {
      try {
        if (!context.known && !await load(context)) return false;
        if (context.conflict) {
          emit(context, "conflict", failure("REVISION_CONFLICT", context.revision));
          return false;
        }
        emit(context, "saving");
        const expected = context.baseRevision;
        const remote = await request(context, operations.delete, { expected_revision: expected });
        if (remote.revision !== expected + 1 || !remote.empty) throw failure("INVALID_CARE_RESPONSE");
        onRemoved();
        context.state = emptyState();
        context.revision = remote.revision;
        context.baseRevision = remote.revision;
        context.pending = false;
        context.conflict = false;
        context.localChoice = false;
        context.sequence += 1;
        removeEntries(context, new Map([...context.recovery, ...context.owned]));
        context.currentDraft = null;
        persist(context);
        emitState(context);
        emit(context, "synced");
        return true;
      } finally {
        context.deleting = false;
      }
    });
  }
  return { open, change, flush, refresh, resolveRemote, resolveLocal, selectLocalDraft, remove, close, localRecords, exportLocalRecords, clearLocalRecords };
}

// experiences/path-app/state.mjs
var SCHEMA_VERSION = 1;
var SESSION_KEY = "synk-path-app-session-v1";
var GOAL_IDS = Object.freeze(["study", "student", "job"]);
var LOCATION_IDS = Object.freeze(["unknown", "korea", "abroad"]);
var LANG_IDS = Object.freeze(["ko", "en"]);
var MAX_TASKS = 50;
var MAX_BODY = 6e3;
var MAX_INTERESTS = 20;
var ID_RE = /^[A-Za-z0-9_-]{1,80}$/;
var SOURCE_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
var isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
var isGoal = (v) => GOAL_IDS.includes(v);
var isIsoString = (v) => typeof v === "string" && v.length <= 40 && !Number.isNaN(Date.parse(v));
var toIso = (now) => {
  const d = now instanceof Date ? now : new Date(now === void 0 ? Date.now() : now);
  return Number.isNaN(d.getTime()) ? (/* @__PURE__ */ new Date()).toISOString() : d.toISOString();
};
var capBody = (s) => typeof s === "string" ? s.slice(0, MAX_BODY) : "";
function isValidSourceId(v) {
  return typeof v === "string" && SOURCE_RE.test(v);
}
function createTaskId(goal, sourceId2) {
  if (!isGoal(goal) || !isValidSourceId(sourceId2)) throw new Error("Invalid goal or source");
  return goal + "-" + sourceId2;
}
function createInitialState(lang = "ko") {
  return {
    schemaVersion: SCHEMA_VERSION,
    revision: 0,
    savedAt: null,
    lang: lang === "en" ? "en" : "ko",
    onboarded: false,
    primaryGoal: null,
    secondaryGoals: [],
    location: "unknown",
    interests: [],
    tasks: []
  };
}
function cleanGoals(list, primary) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const g of list) if (isGoal(g) && g !== primary && !out.includes(g)) out.push(g);
  return out;
}
function cleanInterests(list) {
  if (!Array.isArray(list)) return [];
  const out = [];
  for (const i of list) {
    if (typeof i === "string" && SOURCE_RE.test(i) && !out.includes(i)) out.push(i);
    if (out.length >= MAX_INTERESTS) break;
  }
  return out;
}
function cleanTask(t2) {
  if (!isObj(t2)) return null;
  if (typeof t2.id !== "string" || !ID_RE.test(t2.id)) return null;
  if (!isGoal(t2.goal) || !isValidSourceId(t2.sourceId) || typeof t2.body !== "string") return null;
  if (t2.body.length > MAX_BODY) return null;
  const body = t2.body;
  if (!isIsoString(t2.updatedAt)) return null;
  const updatedAt = t2.updatedAt;
  let confirmedAt = null;
  if (t2.confirmedAt !== null && t2.confirmedAt !== void 0) {
    if (!isIsoString(t2.confirmedAt) || !body.trim()) return null;
    confirmedAt = t2.confirmedAt;
  }
  return { id: t2.id, goal: t2.goal, sourceId: t2.sourceId, body, confirmedAt, updatedAt };
}
function normalizeState(raw) {
  try {
    if (!isObj(raw)) return null;
    if (raw.schemaVersion !== SCHEMA_VERSION) return null;
    if (raw.tasks !== void 0 && !Array.isArray(raw.tasks)) return null;
    const rawTasks = Array.isArray(raw.tasks) ? raw.tasks : [];
    if (rawTasks.length > MAX_TASKS) return null;
    const primaryGoal = isGoal(raw.primaryGoal) ? raw.primaryGoal : null;
    const tasks2 = [];
    const seen = /* @__PURE__ */ new Set();
    for (const t2 of rawTasks) {
      const c = cleanTask(t2);
      if (!c || seen.has(c.id)) return null;
      seen.add(c.id);
      tasks2.push(c);
    }
    if (!Number.isSafeInteger(raw.revision) || raw.revision < 0) return null;
    const rev = raw.revision;
    return {
      schemaVersion: SCHEMA_VERSION,
      revision: rev,
      savedAt: isIsoString(raw.savedAt) ? raw.savedAt : null,
      lang: raw.lang === "en" ? "en" : "ko",
      onboarded: raw.onboarded === true,
      primaryGoal,
      secondaryGoals: cleanGoals(raw.secondaryGoals, primaryGoal),
      location: LOCATION_IDS.includes(raw.location) ? raw.location : "unknown",
      interests: cleanInterests(raw.interests),
      tasks: tasks2
    };
  } catch {
    return null;
  }
}
function requireState(state2) {
  const s = normalizeState(state2);
  if (!s) throw new Error("Invalid state");
  return s;
}
function bump(s, now) {
  s.revision += 1;
  s.savedAt = toIso(now);
  return s;
}
var PROFILE_FIELDS = ["lang", "onboarded", "primaryGoal", "secondaryGoals", "location", "interests"];
function updateProfile(state2, patch, now) {
  const s = requireState(state2);
  if (!isObj(patch)) throw new Error("Invalid profile patch");
  for (const key of PROFILE_FIELDS) {
    if (!Object.prototype.hasOwnProperty.call(patch, key)) continue;
    const v = patch[key];
    if (key === "lang") {
      if (!LANG_IDS.includes(v)) throw new Error("Invalid language");
      s.lang = v;
    } else if (key === "onboarded") {
      if (typeof v !== "boolean") throw new Error("Invalid onboarded flag");
      s.onboarded = v;
    } else if (key === "primaryGoal") {
      if (v !== null && !isGoal(v)) throw new Error("Invalid goal");
      s.primaryGoal = v;
    } else if (key === "secondaryGoals") {
      if (!Array.isArray(v)) throw new Error("Invalid secondary goals");
      s.secondaryGoals = cleanGoals(v, null);
    } else if (key === "location") {
      if (!LOCATION_IDS.includes(v)) throw new Error("Invalid location");
      s.location = v;
    } else if (key === "interests") {
      if (!Array.isArray(v)) throw new Error("Invalid interests");
      s.interests = cleanInterests(v);
    }
  }
  s.secondaryGoals = s.secondaryGoals.filter((g) => g !== s.primaryGoal);
  return bump(s, now);
}
function upsertTask(state2, input, now) {
  const s = requireState(state2);
  if (!isObj(input)) throw new Error("Invalid task");
  const { goal, sourceId: sourceId2 } = input;
  if (!isGoal(goal) || !isValidSourceId(sourceId2)) throw new Error("Invalid task goal or source");
  const id = input.id === void 0 ? createTaskId(goal, sourceId2) : input.id;
  if (typeof id !== "string" || !ID_RE.test(id)) throw new Error("Invalid task id");
  if (input.body !== void 0 && typeof input.body !== "string") throw new Error("Invalid task body");
  if (typeof input.body === "string" && input.body.length > MAX_BODY) throw new Error("Task body too long");
  const iso2 = toIso(now);
  const idx = s.tasks.findIndex((t2) => t2.id === id);
  if (idx >= 0) {
    const prev = s.tasks[idx];
    const body = input.body === void 0 ? prev.body : input.body;
    const same2 = body === prev.body && goal === prev.goal && sourceId2 === prev.sourceId;
    s.tasks[idx] = {
      id,
      goal,
      sourceId: sourceId2,
      body,
      confirmedAt: same2 ? prev.confirmedAt : null,
      updatedAt: same2 ? prev.updatedAt : iso2
    };
  } else {
    if (s.tasks.length >= MAX_TASKS) throw new Error("Task limit reached");
    s.tasks.push({ id, goal, sourceId: sourceId2, body: capBody(input.body || ""), confirmedAt: null, updatedAt: iso2 });
  }
  return bump(s, now);
}
function confirmTask(state2, id, now) {
  const s = requireState(state2);
  const task = s.tasks.find((t2) => t2.id === id);
  if (!task) throw new Error("Task not found");
  if (!task.body.trim()) throw new Error("Task body is empty");
  task.confirmedAt = toIso(now);
  return bump(s, now);
}
function getNextTask(state2) {
  const s = normalizeState(state2);
  if (!s || !s.primaryGoal) return null;
  const t2 = s.tasks.find((x) => x.goal === s.primaryGoal && !x.confirmedAt);
  return t2 ? { ...t2 } : null;
}

// experiences/path-app/document.mjs
var PATH_DOCUMENT_SCHEMA = "synk.path-app";
var PATH_DOCUMENT_VERSION = 1;
var MAX_DOCUMENT_BYTES = 2 * 1024 * 1024;
var MAX_SAVED_JOBS = 100;
var BOARDS = ["moloco", "coupang"];
var DEMOS = Object.freeze(Object.fromEntries(GOAL_IDS.flatMap((goal) => ["a", "b"].map((n) => [`demo-${goal}-${n}`, goal]))));
var fail = (code = "INVALID_PATH_DOCUMENT") => {
  throw Object.assign(new TypeError(code), { code });
};
var object = (value2) => value2 !== null && typeof value2 === "object" && !Array.isArray(value2);
var exact = (value2, keys) => object(value2) && Object.keys(value2).length === keys.length && keys.every((key) => Object.hasOwn(value2, key));
var wellFormed = (value2) => {
  for (let i = 0; i < value2.length; i++) {
    const code = value2.charCodeAt(i);
    if (code >= 55296 && code <= 56319) {
      const next = value2.charCodeAt(++i);
      if (!(next >= 56320 && next <= 57343)) return false;
    } else if (code >= 56320 && code <= 57343) return false;
  }
  return true;
};
var text = (value2, max, empty = false) => typeof value2 === "string" && value2.length <= max && (empty || value2.trim().length > 0) && wellFormed(value2) && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value2);
var iso = (value2) => typeof value2 === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value2) && Number.isFinite(Date.parse(value2));
var revision = (value2) => Number.isSafeInteger(value2) && value2 >= 0;
var sourceId = (value2) => typeof value2 === "string" && /^[a-z0-9][a-z0-9-]{0,63}$/.test(value2);
var uniqueList = (value2, max, valid) => Array.isArray(value2) && value2.length <= max && new Set(value2).size === value2.length && value2.every(valid);
function jobSourceId(board, jobId) {
  if (!BOARDS.includes(board) || typeof jobId !== "string" || !/^[1-9][0-9]{0,19}$/.test(jobId)) fail();
  return `greenhouse-${board}-${jobId}`;
}
function isSafeJobUrl(value2, board, jobId) {
  try {
    jobSourceId(board, jobId);
    if (!text(value2, 2048) || /[\s\\\u0000-\u001f]/.test(value2)) return false;
    const url = new URL(value2);
    if (url.protocol !== "https:" || url.username || url.password || url.hash || url.port) return false;
    if (["boards.greenhouse.io", "job-boards.greenhouse.io"].includes(url.hostname))
      return [`/${board}/jobs/${jobId}`, `/${board}/jobs/${jobId}/`].includes(url.pathname) && !url.search;
    if (board !== "coupang" || url.hostname !== "www.coupang.jobs") return false;
    const jobPath = url.pathname === "/en/jobs/" || new RegExp(`^/en/jobs/${jobId}/[a-zA-Z0-9%_-]+/$`).test(url.pathname);
    return jobPath && url.search === `?gh_jid=${jobId}`;
  } catch {
    return false;
  }
}
function validateSavedJob(raw) {
  if (!exact(raw, ["id", "provider", "board", "jobId", "snapshot", "savedAt"]) || raw.provider !== "greenhouse" || raw.id !== jobSourceId(raw.board, raw.jobId) || !iso(raw.savedAt)) fail();
  const s = raw.snapshot;
  if (!exact(s, ["company", "title", "location", "employmentType", "url", "observedAt"]) || !text(s.company, 120) || !text(s.title, 300) || !text(s.location, 240) || !(s.employmentType === null || text(s.employmentType, 200)) || !iso(s.observedAt) || !isSafeJobUrl(s.url, raw.board, raw.jobId)) fail();
  return {
    id: raw.id,
    provider: "greenhouse",
    board: raw.board,
    jobId: raw.jobId,
    snapshot: { company: s.company, title: s.title, location: s.location, employmentType: s.employmentType, url: s.url, observedAt: s.observedAt },
    savedAt: raw.savedAt
  };
}
function validatePathState(raw, savedJobs = []) {
  if (!exact(raw, ["schemaVersion", "revision", "savedAt", "lang", "onboarded", "primaryGoal", "secondaryGoals", "location", "interests", "tasks"]) || raw.schemaVersion !== 1 || !revision(raw.revision) || !(raw.savedAt === null || iso(raw.savedAt)) || !LANG_IDS.includes(raw.lang) || typeof raw.onboarded !== "boolean" || !(raw.primaryGoal === null || GOAL_IDS.includes(raw.primaryGoal)) || !LOCATION_IDS.includes(raw.location) || !uniqueList(raw.secondaryGoals, 3, (goal) => GOAL_IDS.includes(goal) && goal !== raw.primaryGoal) || !uniqueList(raw.interests, 20, sourceId) || !Array.isArray(raw.tasks) || raw.tasks.length > 50) fail();
  const known = new Set(savedJobs.map((job) => job.id)), seen = /* @__PURE__ */ new Set();
  const tasks2 = raw.tasks.map((task) => {
    if (!exact(task, ["id", "goal", "sourceId", "body", "confirmedAt", "updatedAt"]) || typeof task.id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(task.id) || seen.has(task.id) || !GOAL_IDS.includes(task.goal) || !sourceId(task.sourceId) || !text(task.body, 6e3, true) || !iso(task.updatedAt) || !(task.confirmedAt === null || iso(task.confirmedAt) && task.body.trim())) fail();
    if (Object.hasOwn(DEMOS, task.sourceId) ? DEMOS[task.sourceId] !== task.goal : task.goal !== "job" || !known.has(task.sourceId)) fail();
    seen.add(task.id);
    return { id: task.id, goal: task.goal, sourceId: task.sourceId, body: task.body, confirmedAt: task.confirmedAt, updatedAt: task.updatedAt };
  });
  return {
    schemaVersion: 1,
    revision: raw.revision,
    savedAt: raw.savedAt,
    lang: raw.lang,
    onboarded: raw.onboarded,
    primaryGoal: raw.primaryGoal,
    secondaryGoals: [...raw.secondaryGoals],
    location: raw.location,
    interests: [...raw.interests],
    tasks: tasks2
  };
}
function validatePathDocument(raw) {
  let bytes;
  try {
    bytes = new TextEncoder().encode(JSON.stringify(raw)).byteLength;
  } catch {
    fail();
  }
  if (bytes > MAX_DOCUMENT_BYTES) fail("PATH_DOCUMENT_TOO_LARGE");
  if (!exact(raw, ["schema", "version", "state", "savedJobs"]) || raw.schema !== PATH_DOCUMENT_SCHEMA || raw.version !== PATH_DOCUMENT_VERSION || !Array.isArray(raw.savedJobs) || raw.savedJobs.length > MAX_SAVED_JOBS) fail();
  const savedJobs = raw.savedJobs.map(validateSavedJob);
  if (new Set(savedJobs.map((job) => job.id)).size !== savedJobs.length) fail();
  return { schema: PATH_DOCUMENT_SCHEMA, version: PATH_DOCUMENT_VERSION, state: validatePathState(raw.state, savedJobs), savedJobs };
}
function createPathDocument(lang = "ko") {
  return { schema: PATH_DOCUMENT_SCHEMA, version: PATH_DOCUMENT_VERSION, state: createInitialState(lang), savedJobs: [] };
}
function removeSavedJob(raw, id) {
  const doc2 = validatePathDocument(raw);
  if (doc2.state.tasks.some((task) => task.sourceId === id)) fail("JOB_IN_USE");
  doc2.savedJobs = doc2.savedJobs.filter((job) => job.id !== id);
  return doc2;
}

// experiences/path-app/study-shape.mjs
var MAX_TOPIK = 6;
var EDUCATION_IDS = Object.freeze(["graduated", "expected", "none"]);
var MAX_FUNDS_WON = 2e8;
var MAX_COMPARE = 3;
var MAX_DATES = 30;
var MAX_CHANNELS_OFF = 10;
var MAX_DOCS = 60;
var ID_RE2 = /^[a-z0-9][a-z0-9-]{0,63}$/;
var DATE_ID_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;
var STUDY_SCHEMA = "synk.path-study";
var STUDY_DOCUMENT_VERSION = 1;
var STUDY_RESOURCE = "path-study";
var CONSENT_VERSION = 1;
var MIN_CONSENT_VERSION = 1;
var CONSENT_LANGS = Object.freeze(["ko", "en", "mn"]);
var MAX_STUDY_DOCUMENT_BYTES = 64 * 1024;
var isObj2 = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
var exact2 = (v, keys) => isObj2(v) && Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k));
var intIn = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
var isDay = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z")) && (/* @__PURE__ */ new Date(v + "T00:00:00Z")).toISOString().slice(0, 10) === v;
var isStamp = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/.test(v) && isDay(v.slice(0, 10)) && Number.isFinite(Date.parse(v));
var fail2 = (code = "INVALID_PATH_STUDY") => {
  throw Object.assign(new TypeError(code), { code });
};
var PROFILE_KEYS = ["topik", "gradePct", "fundsWon", "education", "compare", "dates", "channelsOff", "target", "docs"];
var uniqueBy = (list, max, valid, key = (x) => x) => Array.isArray(list) && list.length <= max && list.every(valid) && new Set(list.map(key)).size === list.length;
function emptyStudyDocument() {
  return {
    schema: STUDY_SCHEMA,
    version: STUDY_DOCUMENT_VERSION,
    consent: null,
    profile: { topik: null, gradePct: null, fundsWon: null, education: null, compare: [], dates: [], channelsOff: [], target: null, docs: [] }
  };
}
function validateStudyDocument(raw, { allowEmpty = false } = {}) {
  let bytes;
  try {
    bytes = new TextEncoder().encode(JSON.stringify(raw)).byteLength;
  } catch {
    fail2();
  }
  if (bytes > MAX_STUDY_DOCUMENT_BYTES) fail2("PATH_STUDY_TOO_LARGE");
  if (!exact2(raw, ["schema", "version", "consent", "profile"]) || raw.schema !== STUDY_SCHEMA || raw.version !== STUDY_DOCUMENT_VERSION) fail2();
  const c = raw.consent, p = raw.profile;
  if (c === null) {
    if (!allowEmpty || JSON.stringify(p) !== JSON.stringify(emptyStudyDocument().profile)) fail2();
    return emptyStudyDocument();
  }
  if (!exact2(c, ["v", "at", "minor", "guardian", "lang", "base"]) || !intIn(c.v, MIN_CONSENT_VERSION, CONSENT_VERSION) || !isStamp(c.at) || typeof c.minor !== "boolean" || c.guardian !== c.minor || !CONSENT_LANGS.includes(c.lang) || !intIn(c.base, 0, 2147483647)) fail2();
  if (!exact2(p, PROFILE_KEYS)) fail2();
  const nullOr = (v, ok) => v === null || ok(v);
  if (!nullOr(p.topik, (v) => intIn(v, 0, MAX_TOPIK)) || !nullOr(p.gradePct, (v) => intIn(v, 0, 100)) || !nullOr(p.fundsWon, (v) => intIn(v, 0, MAX_FUNDS_WON)) || !nullOr(p.education, (v) => EDUCATION_IDS.includes(v)) || !nullOr(p.target, (v) => typeof v === "string" && ID_RE2.test(v))) fail2();
  const isId = (v) => typeof v === "string" && ID_RE2.test(v);
  if (!uniqueBy(p.compare, MAX_COMPARE, isId) || !uniqueBy(p.channelsOff, MAX_CHANNELS_OFF, isId)) fail2();
  const okDate = (d) => exact2(d, ["id", "start", "end"]) && typeof d.id === "string" && DATE_ID_RE.test(d.id) && isDay(d.start) && isDay(d.end) && d.end >= d.start;
  if (!uniqueBy(p.dates, MAX_DATES, okDate, (d) => d.id)) fail2();
  const okDoc = (d) => exact2(d, ["id", "doneAt"]) && isId(d.id) && isStamp(d.doneAt);
  if (!uniqueBy(p.docs, MAX_DOCS, okDoc, (d) => d.id)) fail2();
  return {
    schema: STUDY_SCHEMA,
    version: STUDY_DOCUMENT_VERSION,
    consent: { v: c.v, at: c.at, minor: c.minor, guardian: c.guardian, lang: c.lang, base: c.base },
    profile: {
      topik: p.topik,
      gradePct: p.gradePct,
      fundsWon: p.fundsWon,
      education: p.education,
      compare: [...p.compare],
      dates: p.dates.map((d) => ({ id: d.id, start: d.start, end: d.end })),
      channelsOff: [...p.channelsOff],
      target: p.target,
      docs: p.docs.map((d) => ({ id: d.id, doneAt: d.doneAt }))
    }
  };
}
function createStudyDocument(profile2, consent) {
  const p = isObj2(profile2) ? profile2 : {};
  return validateStudyDocument({
    schema: STUDY_SCHEMA,
    version: STUDY_DOCUMENT_VERSION,
    consent: { v: consent?.v, at: consent?.at, minor: consent?.minor, guardian: consent?.guardian, lang: consent?.lang, base: consent?.base },
    profile: Object.fromEntries(PROFILE_KEYS.map((k) => [k, p[k]]))
  });
}

// experiences/path-app/account.mjs
var GUEST_KEY = "synk-path-guest-document-v1";
var LEGACY_KEY = SESSION_KEY || "synk-path-app-session-v1";
var ACCOUNT_CACHE_PREFIX = "synk-path-app-account:";
var MAX_SAVED_JOBS2 = 100;
var OPERATIONS = Object.freeze({ load: "pathLoad", save: "pathSave", delete: "pathDelete" });
var fault2 = (code, message, extra = {}) => Object.assign(new Error(message), { code, ...extra });
var clone = (value2) => value2 === null || value2 === void 0 ? null : JSON.parse(JSON.stringify(value2));
var same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
var publicError2 = (error) => error ? {
  code: typeof error.code === "string" ? error.code : "PATH_SESSION_ERROR",
  message: typeof error.message === "string" ? error.message : "",
  retryable: error.retryable === true
} : null;
function browserLang() {
  try {
    const l = String(globalThis.navigator?.language || "").toLowerCase();
    return l.startsWith("ko") ? "ko" : l ? "en" : "ko";
  } catch {
    return "ko";
  }
}
function validateDoc(raw) {
  const doc2 = validatePathDocument(raw);
  return clone(doc2);
}
function tryValidate(raw) {
  try {
    return validateDoc(raw);
  } catch {
    return null;
  }
}
function emptyDocFor(lang) {
  return validateDoc(createPathDocument(lang));
}
function createPathSession(options = {}) {
  const {
    storage = globalThis.sessionStorage,
    fetcher = globalThis.fetch,
    onDocument = () => {
    },
    onStatus = () => {
    },
    configUrl = "./config.json",
    now = () => /* @__PURE__ */ new Date(),
    accountFactory = createProductAccount,
    syncFactory = createDocumentSync,
    accountOptions = {}
  } = options;
  const lang = options.lang === "en" || options.lang === "ko" ? options.lang : browserLang();
  const guest = {
    doc: null,
    // validated in-memory guest document (may be unsaved draft)
    raw: null,
    // raw bytes observed in storage (preserved for export)
    blocked: false,
    // invalid/future stored data: never overwrite
    writeFailed: false,
    // last persist failed: block further writes until retry succeeds
    needsPersist: false,
    error: null
  };
  function readStorage(key) {
    try {
      return { ok: true, value: storage ? storage.getItem(key) : null };
    } catch (error) {
      return { ok: false, error };
    }
  }
  function writeGuest(doc2) {
    if (guest.blocked) return false;
    try {
      if (!storage) throw fault2("LOCAL_STORAGE_UNAVAILABLE", "storage unavailable");
      const raw = JSON.stringify(doc2);
      storage.setItem(GUEST_KEY, raw);
      if (storage.getItem(GUEST_KEY) !== raw) throw fault2("LOCAL_STORAGE_UNAVAILABLE", "storage verify failed");
      guest.raw = raw;
      guest.writeFailed = false;
      guest.needsPersist = false;
      guest.error = null;
      return true;
    } catch (error) {
      guest.writeFailed = true;
      guest.needsPersist = true;
      guest.error = { code: "LOCAL_STORAGE_UNAVAILABLE", message: "이 기기에 저장하지 못했어요.", retryable: true };
      void error;
      return false;
    }
  }
  (function loadGuest() {
    const current = readStorage(GUEST_KEY);
    if (!current.ok) {
      guest.doc = emptyDocFor(lang);
      guest.writeFailed = true;
      guest.needsPersist = true;
      guest.error = { code: "LOCAL_STORAGE_UNAVAILABLE", message: "이 기기의 저장소를 읽지 못했어요.", retryable: true };
      return;
    }
    if (current.value !== null) {
      guest.raw = current.value;
      let parsed;
      try {
        parsed = JSON.parse(current.value);
      } catch {
        parsed = void 0;
      }
      const doc2 = parsed === void 0 ? null : tryValidate(parsed);
      if (doc2) {
        guest.doc = doc2;
        return;
      }
      guest.blocked = true;
      guest.doc = emptyDocFor(lang);
      guest.error = {
        code: parsed && parsed.version > 1 ? "PATH_DOCUMENT_FUTURE_VERSION" : "INVALID_PATH_DOCUMENT",
        message: "저장된 PATH 데이터를 읽을 수 없어 덮어쓰지 않았어요. 내보내기로 원본을 보관할 수 있어요.",
        retryable: false
      };
      return;
    }
    const legacy = readStorage(LEGACY_KEY);
    if (!legacy.ok) {
      guest.doc = emptyDocFor(lang);
      guest.blocked = true;
      guest.error = { code: "LOCAL_STORAGE_UNAVAILABLE", message: "이전 데이터를 확인하지 못해 저장을 멈췄어요.", retryable: true };
      return;
    }
    if (legacy.value === null) {
      guest.doc = emptyDocFor(lang);
      return;
    }
    guest.raw = legacy.value;
    let state2 = null;
    try {
      state2 = normalizeState(JSON.parse(legacy.value));
    } catch {
      state2 = null;
    }
    const migrated = state2 ? tryValidate({ ...createPathDocument(state2.lang || lang), state: state2 }) : null;
    if (!migrated) {
      guest.blocked = true;
      guest.doc = emptyDocFor(lang);
      guest.error = { code: "INVALID_PATH_DOCUMENT", message: "이전 PATH 데이터를 읽을 수 없어 덮어쓰지 않았어요. 내보내기로 원본을 보관할 수 있어요.", retryable: false };
      return;
    }
    guest.doc = migrated;
    if (!writeGuest(migrated)) guest.raw = legacy.value;
  })();
  let initialized = false, disposed = false;
  let account = null, sync = null, accountReady = null;
  let accountSnapshot = { configured: false, signedIn: false, accountId: null, status: "unconfigured", error: null };
  let mode = "guest";
  let openEpoch = 0;
  let openedAccountId = null;
  let accountDoc = null;
  let accountLoaded = false;
  let remoteKnownEmpty = false;
  let observedRevision = null;
  let syncStatus = { status: "idle", revision: null, pending: false, pendingStored: true, localDrafts: [], error: null };
  let sessionError = null;
  let importing = false;
  let docGeneration = 0;
  let issuedBackup = null;
  let backupAck = null;
  let tokenSeq = 0;
  function bumpDoc() {
    docGeneration++;
    issuedBackup = null;
    backupAck = null;
  }
  function newToken() {
    tokenSeq++;
    try {
      if (globalThis.crypto?.randomUUID) return `pb-${globalThis.crypto.randomUUID()}-${tokenSeq}`;
    } catch {
    }
    return `pb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${tokenSeq}`;
  }
  function bindingCurrent(rec) {
    return !!rec && mode === "account" && accountLoaded && !!accountDoc && rec.epoch === openEpoch && rec.generation === docGeneration && rec.accountId === openedAccountId && rec.accountId === (accountSnapshot.signedIn ? accountSnapshot.accountId : null);
  }
  function backupAcknowledged() {
    return bindingCurrent(backupAck) && bindingCurrent(issuedBackup) && backupAck.token === issuedBackup.token && same(issuedBackup.doc, accountDoc);
  }
  function snapshot() {
    const signedIn = accountSnapshot.signedIn === true;
    const canEdit = mode === "guest" ? !guest.blocked && !guest.writeFailed : accountLoaded && !importing && !["local-conflict", "conflict", "storage-error"].includes(syncStatus.status);
    const guestHasContent = !!guest.doc && !same(guest.doc, emptyDocFor(guest.doc.state?.lang || lang));
    return Object.freeze({
      mode,
      signedIn,
      configured: accountSnapshot.configured === true,
      accountId: signedIn ? accountSnapshot.accountId || null : null,
      accountStatus: accountSnapshot.status || "unconfigured",
      loaded: mode === "guest" ? true : accountLoaded,
      canEdit,
      syncStatus: mode === "guest" ? guest.writeFailed ? "storage-error" : guest.blocked ? "blocked" : "local" : syncStatus.status,
      pending: mode === "guest" ? guest.needsPersist : syncStatus.pending === true,
      error: publicError2(sessionError || (mode === "guest" ? guest.error : syncStatus.error) || accountSnapshot.error),
      guestAvailable: guestHasContent || guest.blocked && guest.raw !== null,
      accountEmpty: mode === "account" && accountLoaded && remoteKnownEmpty,
      guestBlocked: guest.blocked,
      canImportGuest: mode === "account" && accountLoaded && remoteKnownEmpty && !syncStatus.pending && !!guest.doc && !guest.blocked && guestHasContent && !importing,
      localDrafts: Array.isArray(syncStatus.localDrafts) ? clone(syncStatus.localDrafts) : [],
      canConfirmBackup: bindingCurrent(issuedBackup) && !backupAcknowledged(),
      backupConfirmed: backupAcknowledged()
    });
  }
  function currentDoc() {
    return mode === "guest" ? guest.doc : accountLoaded ? accountDoc : null;
  }
  function emitStatus() {
    if (initialized && !disposed) {
      try {
        onStatus(snapshot());
      } catch {
      }
    }
  }
  function emitDocument() {
    if (initialized && !disposed) {
      try {
        onDocument(clone(currentDoc()));
      } catch {
      }
    }
  }
  function emitAll() {
    emitDocument();
    emitStatus();
  }
  function hideAccount() {
    openEpoch++;
    accountDoc = null;
    accountLoaded = false;
    remoteKnownEmpty = false;
    observedRevision = null;
    openedAccountId = null;
    bumpDoc();
    syncStatus = { status: "idle", revision: null, pending: false, pendingStored: true, localDrafts: [], error: null };
  }
  function ensureSync() {
    if (sync) return sync;
    sync = syncFactory({
      transport: async (operation, values) => {
        const epoch = openEpoch;
        const reply = await account.request(operation, values || {});
        if (epoch === openEpoch && operation === OPERATIONS.load && reply && reply.ok === true) {
          observedRevision = Number.isSafeInteger(reply.revision) ? reply.revision : null;
          remoteKnownEmpty = reply.state === null || reply.state === void 0;
        } else if (epoch === openEpoch && operation === OPERATIONS.save && reply && reply.ok === true) {
          remoteKnownEmpty = false;
          observedRevision = Number.isSafeInteger(reply.revision) ? reply.revision : observedRevision;
        }
        return reply;
      },
      storage,
      onState: (state2) => {
        if (mode !== "account" || disposed) return;
        const doc2 = state2 == null ? null : tryValidate(state2);
        if (!doc2) return;
        if (!accountDoc || !same(doc2, accountDoc)) bumpDoc();
        accountDoc = doc2;
        emitDocument();
      },
      onStatus: (status) => {
        if (disposed || !status) return;
        if (mode !== "account" || openedAccountId && status.accountId && status.accountId !== openedAccountId) return;
        syncStatus = {
          status: typeof status.status === "string" ? status.status : "idle",
          revision: Number.isSafeInteger(status.revision) ? status.revision : null,
          pending: status.pending === true,
          pendingStored: status.pendingStored !== false,
          localDrafts: Array.isArray(status.localDrafts) ? status.localDrafts : [],
          error: status.error ? publicError2(status.error) : null
        };
        emitStatus();
      },
      onSaved: () => {
      },
      onRemoved: () => {
      },
      validateState: (raw) => validateDoc(raw),
      emptyState: () => createPathDocument(guest.doc?.state?.lang || lang),
      scope: "synk-path",
      resource: "path-app",
      cachePrefix: ACCOUNT_CACHE_PREFIX,
      operations: OPERATIONS
    });
    return sync;
  }
  async function openAccount(accountId) {
    const epoch = ++openEpoch;
    openedAccountId = accountId;
    accountLoaded = false;
    accountDoc = null;
    remoteKnownEmpty = false;
    observedRevision = null;
    bumpDoc();
    sessionError = null;
    emitAll();
    try {
      const loaded = await ensureSync().open(accountId);
      if (epoch !== openEpoch || disposed) return false;
      if (loaded) {
        if (!accountDoc) bumpDoc();
        if (!accountDoc) accountDoc = emptyDocFor(guest.doc?.state?.lang || lang);
        accountLoaded = true;
        sessionError = null;
      } else if (syncStatus.error || syncStatus.status === "local-conflict") {
        sessionError = null;
      } else {
        sessionError = { code: "ACCOUNT_LOAD_FAILED", message: "계정 데이터를 불러오지 못해 편집을 잠시 막았어요.", retryable: true };
      }
    } catch (error) {
      if (epoch !== openEpoch) return false;
      sessionError = publicError2(error) || { code: "ACCOUNT_LOAD_FAILED", retryable: true };
    }
    emitAll();
    return accountLoaded;
  }
  function handleAccountStatus(next) {
    if (disposed || !next) return;
    const prevId = accountSnapshot.signedIn ? accountSnapshot.accountId : null;
    accountSnapshot = {
      configured: next.configured === true,
      signedIn: next.signedIn === true,
      accountId: next.signedIn === true && typeof next.accountId === "string" ? next.accountId : null,
      status: typeof next.status === "string" ? next.status : next.signedIn ? "signed-in" : "signed-out",
      error: next.error ? publicError2(next.error) : null
    };
    const nextId = accountSnapshot.accountId;
    if (nextId === prevId && mode === "account" === !!nextId) {
      emitStatus();
      return;
    }
    try {
      sync?.close();
    } catch {
    }
    hideAccount();
    sessionError = null;
    if (nextId) {
      mode = "account";
      emitAll();
      void openAccount(nextId);
    } else {
      mode = "guest";
      emitAll();
    }
  }
  function startAccount() {
    if (accountReady) return accountReady;
    accountReady = (async () => {
      if (disposed) return null;
      account = accountFactory({
        clientKey: "path-app",
        endpoint: "synk-path",
        scope: "synk-path",
        resource: "path-app",
        operations: OPERATIONS,
        validateState: (raw) => raw == null ? null : validateDoc(raw),
        // 같은 로그인 세션으로 여는 유학 준비 문서. 앱 검사기는 동기화 엔진의 빈 상태(동의 없음)도 받는다.
        extraResources: { [STUDY_RESOURCE]: (raw) => raw == null ? null : validateStudyDocument(raw, { allowEmpty: true }) },
        onStatus: handleAccountStatus,
        fetcher,
        storage,
        configUrl,
        ...accountOptions
      });
      const status = await account.start();
      handleAccountStatus(status || account.status());
      return account;
    })().catch((error) => {
      accountSnapshot = { ...accountSnapshot, error: publicError2(error) };
      accountReady = null;
      emitStatus();
      return null;
    });
    return accountReady;
  }
  async function init() {
    if (disposed) throw fault2("PATH_SESSION_DISPOSED", "disposed");
    if (!initialized) {
      initialized = true;
      emitAll();
    }
    await startAccount();
    return snapshot();
  }
  async function signIn() {
    if (disposed) return false;
    if (mode === "guest" && guest.needsPersist && !guest.blocked) {
      if (!writeGuest(guest.doc)) {
        sessionError = { code: "GUEST_SAVE_REQUIRED", message: "이 기기에 먼저 저장하지 못해 로그인을 멈췄어요. 내보내기 후 다시 시도해 주세요.", retryable: true };
        emitStatus();
        return false;
      }
    }
    const acc = await startAccount();
    if (!acc) return false;
    await acc.signIn();
    return true;
  }
  async function signOut() {
    if (!account) return false;
    if (mode === "account" && syncStatus.pending && !syncStatus.pendingStored && !backupAcknowledged()) {
      sessionError = { code: "UNSAVED_ACCOUNT_DRAFT", message: "저장되지 않은 변경이 있어 로그아웃을 멈췄어요. 내보내기 또는 다시 시도 후 로그아웃해 주세요.", retryable: true };
      emitStatus();
      return false;
    }
    try {
      sync?.close();
    } catch {
    }
    hideAccount();
    mode = "guest";
    emitAll();
    await account.signOut();
    const stored = readStorage(GUEST_KEY);
    if (stored.ok && stored.value !== null && !guest.needsPersist) {
      let parsed;
      try {
        parsed = JSON.parse(stored.value);
      } catch {
        parsed = void 0;
      }
      const doc2 = parsed === void 0 ? null : tryValidate(parsed);
      if (doc2) {
        guest.doc = doc2;
        guest.raw = stored.value;
      }
    }
    emitAll();
    return true;
  }
  function requireEditable() {
    if (disposed) throw fault2("PATH_SESSION_DISPOSED", "disposed");
    if (mode === "guest") {
      if (guest.blocked) throw fault2("GUEST_WRITE_BLOCKED", "저장된 데이터를 보호하기 위해 변경을 막았어요.");
      if (guest.writeFailed) throw fault2("LOCAL_STORAGE_UNAVAILABLE", "이 기기에 저장하지 못했어요. 다시 시도해 주세요.");
      return;
    }
    if (!accountLoaded) throw fault2("ACCOUNT_NOT_LOADED", "계정 데이터를 불러온 뒤 편집할 수 있어요.");
    if (importing) throw fault2("ACCOUNT_BUSY", "가져오는 중이에요.");
  }
  function commit2(nextDoc) {
    const doc2 = validateDoc(nextDoc);
    if (same(doc2, currentDoc())) return false;
    if (mode === "guest") {
      guest.doc = doc2;
      writeGuest(doc2);
      emitAll();
      if (guest.writeFailed) throw fault2("LOCAL_STORAGE_UNAVAILABLE", "변경은 화면에만 남아 있고 이 기기에 저장되지 않았어요.", { retryable: true });
      return true;
    }
    const changed = sync.change(doc2);
    if (changed) {
      bumpDoc();
      accountDoc = doc2;
      emitDocument();
    }
    emitStatus();
    return changed;
  }
  function updateState(nextState) {
    requireEditable();
    const base = currentDoc();
    return commit2({ ...base, state: nextState });
  }
  function canonicalSavedJob(job, at) {
    if (!job || typeof job !== "object") throw fault2("INVALID_SAVED_JOB", "공고 정보가 올바르지 않아요.");
    if (job.snapshot && job.id) return validateSavedJob(job);
    const board = job.board, jobId = String(job.jobId ?? job.id ?? "");
    return validateSavedJob({
      id: jobSourceId(board, jobId),
      provider: "greenhouse",
      board,
      jobId,
      snapshot: {
        company: job.company,
        title: job.title,
        location: job.location,
        employmentType: job.employmentType ?? null,
        url: job.url,
        observedAt: job.observedAt
      },
      savedAt: at
    });
  }
  function saveJob(job) {
    requireEditable();
    const base = currentDoc();
    const saved = clone(canonicalSavedJob(job, now().toISOString()));
    const list = Array.isArray(base.savedJobs) ? base.savedJobs : [];
    if (list.some((entry) => entry.id === saved.id)) return false;
    if (list.length >= MAX_SAVED_JOBS2) throw fault2("SAVED_JOB_LIMIT", `공고는 최대 ${MAX_SAVED_JOBS2}개까지 저장할 수 있어요.`);
    return commit2({ ...base, savedJobs: [...list, saved] });
  }
  function removeJob(id) {
    requireEditable();
    let next;
    try {
      next = removeSavedJob(clone(currentDoc()), id);
    } catch (error) {
      if (error?.code === "JOB_IN_USE") throw fault2("JOB_IN_USE", "이 공고로 준비 중인 항목이 있어 삭제할 수 없어요.");
      throw error;
    }
    return commit2(next);
  }
  async function importGuest() {
    if (mode !== "account" || !accountLoaded || importing) return false;
    if (!remoteKnownEmpty || syncStatus.pending || observedRevision === null) return false;
    if (!guest.doc || guest.blocked) return false;
    const epoch = openEpoch;
    importing = true;
    emitStatus();
    try {
      const doc2 = validateDoc(guest.doc);
      const changed = sync.change(doc2);
      if (!changed || epoch !== openEpoch) return false;
      bumpDoc();
      accountDoc = doc2;
      emitDocument();
      const ok = await sync.flush();
      if (epoch !== openEpoch || mode !== "account") return false;
      if (ok && !syncStatus.pending) {
        remoteKnownEmpty = false;
        emitDocument();
        return true;
      }
      return false;
    } catch (error) {
      if (epoch === openEpoch) sessionError = publicError2(error);
      return false;
    } finally {
      importing = false;
      emitStatus();
    }
  }
  function exportGuest() {
    return { kind: "guest", raw: guest.raw, document: clone(guest.doc), valid: !guest.blocked };
  }
  function exportCurrent() {
    const s = snapshot();
    let backupToken = null;
    if (mode === "account" && accountLoaded && accountDoc && openedAccountId && s.accountId === openedAccountId) {
      if (!bindingCurrent(issuedBackup) || !same(issuedBackup.doc, accountDoc)) {
        issuedBackup = { token: newToken(), accountId: openedAccountId, epoch: openEpoch, generation: docGeneration, doc: clone(accountDoc) };
        backupAck = null;
      }
      backupToken = issuedBackup.token;
    }
    const out = { kind: mode, accountId: s.accountId, document: clone(currentDoc()), syncStatus: s.syncStatus, pending: s.pending, backupToken };
    emitStatus();
    return out;
  }
  function confirmBackup(exportedSnapshot) {
    if (disposed || !exportedSnapshot || typeof exportedSnapshot !== "object") return false;
    const rec = issuedBackup;
    if (!bindingCurrent(rec)) return false;
    if (typeof exportedSnapshot.backupToken !== "string" || exportedSnapshot.backupToken !== rec.token) return false;
    if (exportedSnapshot.kind !== "account" || exportedSnapshot.accountId !== rec.accountId) return false;
    if (!same(rec.doc, accountDoc) || !same(exportedSnapshot.document, accountDoc)) return false;
    backupAck = { token: rec.token, accountId: rec.accountId, epoch: rec.epoch, generation: rec.generation };
    emitStatus();
    return true;
  }
  async function exportRemote() {
    if (!account || mode !== "account" || !openedAccountId) throw fault2("AUTH_REQUIRED", "로그인이 필요해요.");
    const owner = openedAccountId;
    const reply = await account.request(OPERATIONS.load, {});
    if (!reply || reply.ok !== true || reply.accountId !== owner) throw fault2("ACCOUNT_CHANGED", "계정이 바뀌어 내보내지 않았어요.");
    const state2 = reply.state == null ? null : validateDoc(reply.state);
    return { kind: "remote", accountId: owner, revision: reply.revision, updatedAt: reply.updatedAt ?? null, state: state2 };
  }
  function exportRecovery() {
    if (!sync) return [];
    try {
      return clone(sync.exportLocalRecords()) || [];
    } catch (error) {
      throw fault2("LOCAL_STORAGE_UNAVAILABLE", "복구 기록을 읽지 못했어요.", { cause: error });
    }
  }
  async function retry() {
    sessionError = null;
    if (mode === "guest") {
      if (guest.blocked) {
        emitStatus();
        return false;
      }
      const ok = guest.needsPersist ? writeGuest(guest.doc) : true;
      emitAll();
      if (!account) await startAccount();
      return ok;
    }
    if (!accountLoaded) return openedAccountId ? openAccount(openedAccountId) : false;
    try {
      const ok = syncStatus.pending ? await sync.flush() : await sync.refresh();
      emitStatus();
      return !!ok;
    } catch (error) {
      sessionError = publicError2(error);
      emitStatus();
      return false;
    }
  }
  async function useRemote() {
    if (mode !== "account" || !sync) return false;
    const epoch = openEpoch, owner = openedAccountId;
    try {
      const ok = await sync.resolveRemote();
      if (epoch !== openEpoch || mode !== "account" || openedAccountId !== owner) return false;
      if (ok && accountDoc) {
        accountLoaded = true;
        sessionError = null;
      }
      emitAll();
      return !!ok;
    } catch (error) {
      if (epoch === openEpoch) {
        sessionError = publicError2(error);
        emitStatus();
      }
      return false;
    }
  }
  async function chooseRecovery(id) {
    if (mode !== "account" || !sync) return false;
    const epoch = openEpoch, owner = openedAccountId;
    try {
      const ok = await sync.selectLocalDraft(id);
      if (epoch !== openEpoch || mode !== "account" || openedAccountId !== owner) return false;
      if (ok && accountDoc) {
        accountLoaded = true;
        sessionError = null;
      }
      emitAll();
      return !!ok;
    } catch (error) {
      if (epoch === openEpoch) {
        sessionError = publicError2(error);
        emitStatus();
      }
      return false;
    }
  }
  function clearGuest() {
    const empty = emptyDocFor(lang);
    const raw = JSON.stringify(empty);
    try {
      if (!storage) throw fault2("LOCAL_STORAGE_UNAVAILABLE", "storage unavailable");
      storage.setItem(GUEST_KEY, raw);
      const back = storage.getItem(GUEST_KEY);
      if (back !== raw || !tryValidate(JSON.parse(back))) throw fault2("LOCAL_STORAGE_UNAVAILABLE", "storage verify failed");
    } catch {
      guest.error = { code: "LOCAL_STORAGE_UNAVAILABLE", message: "지우지 못했어요.", retryable: true };
      emitStatus();
      return false;
    }
    guest.doc = empty;
    guest.raw = raw;
    guest.blocked = false;
    guest.writeFailed = false;
    guest.needsPersist = false;
    guest.error = null;
    if (sessionError && sessionError.code === "GUEST_SAVE_REQUIRED") sessionError = null;
    emitAll();
    return true;
  }
  function dispose() {
    disposed = true;
    openEpoch++;
    try {
      sync?.close();
    } catch {
    }
    try {
      account?.dispose();
    } catch {
    }
  }
  async function studyRequest(operation, values = {}) {
    if (disposed) throw fault2("PATH_SESSION_DISPOSED", "disposed");
    const acc = account || await startAccount();
    if (!acc) throw fault2("ACCOUNT_UNAVAILABLE", "계정 연결을 확인하지 못했어요.");
    return acc.request(operation, values, { resource: STUDY_RESOURCE });
  }
  async function translate2(body) {
    if (disposed) throw fault2("PATH_SESSION_DISPOSED", "disposed");
    const acc = account || await startAccount();
    if (!acc || typeof acc.requestTranslate !== "function") throw fault2("TRANSLATE_UNSUPPORTED", "번역 초안을 만들 수 없어요.");
    return acc.requestTranslate(body);
  }
  async function classroom(method, route, options2) {
    if (disposed) throw fault2("PATH_SESSION_DISPOSED", "disposed");
    const acc = account || await startAccount();
    if (!acc || typeof acc.requestClassroom !== "function") throw fault2("CLASSROOM_UNSUPPORTED", "주간 안부를 쓸 수 없어요.");
    return acc.requestClassroom(method, route, options2);
  }
  return Object.freeze({
    document: () => clone(currentDoc()),
    status: snapshot,
    init,
    signIn,
    signOut,
    updateState,
    saveJob,
    removeJob,
    importGuest,
    studyRequest,
    translate: translate2,
    classroom,
    exportGuest,
    exportCurrent,
    confirmBackup,
    exportRemote,
    exportRecovery,
    retry,
    useRemote,
    chooseRecovery,
    clearGuest,
    dispose
  });
}

// experiences/path-app/account-ui.mjs
var esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var L = (lang) => lang === "en" ? "en" : "ko";
var TEXT = {
  ko: {
    title: "SYNK ID",
    intro: "SYNK ID는 중앙 계정으로 가입하고 로그인합니다. 이메일 또는 Google 계정을 사용할 수 있습니다.",
    recovery: "비밀번호 분실이나 계정 복구는 SYNK ID 중앙 로그인 화면에서 진행합니다.",
    signIn: "SYNK ID로 로그인",
    signOut: "로그아웃",
    retry: "다시 시도",
    notConfigured: "계정 기능이 아직 준비되지 않았습니다.",
    guestMode: "로그인하지 않은 상태입니다. 자료는 이 탭에만 저장되며 탭을 닫으면 사라질 수 있습니다.",
    loading: "계정 자료를 불러오는 중입니다…",
    saved: "계정 저장됨",
    pending: "동기화 대기 중",
    failed: "동기화에 실패했습니다.",
    conflict: "다른 곳에서 변경된 내용과 충돌합니다.",
    unknown: "상태를 확인하는 중입니다.",
    readOnly: "현재 이 자료는 편집할 수 없습니다.",
    empty: "계정에 저장된 자료가 없습니다.",
    importGuest: "로그인 전 자료를 계정으로 가져오기",
    remoteExists: "계정에 이미 자료가 있어 로그인 전 자료를 가져오지 않습니다. 필요하면 내보내기로 보관하세요.",
    guestBlocked: "로그인 전 자료를 지금은 사용할 수 없습니다.",
    exportTitle: "내보내기",
    exportCurrent: "현재 화면 내보내기",
    exportRemote: "계정 서버 자료 내보내기",
    exportGuest: "로그인 전 자료 내보내기",
    exportRecovery: "계정 임시 자료 내보내기",
    conflictHelp: "자동으로 덮어쓰지 않습니다. 양쪽 자료를 내보내 보관한 뒤 선택하세요.",
    useRemote: "계정 서버 자료 사용",
    draftsTitle: "복구 가능한 임시 자료",
    recover: "복구",
    createdAt: "생성",
    clearGuest: "로그인 전 임시 자료 초기화",
    noDelete: "이 화면에서는 계정을 삭제할 수 없습니다."
  },
  en: {
    title: "SYNK ID",
    intro: "SYNK ID uses a central account for sign-up and sign-in. You can use email or Google.",
    recovery: "Password resets and account recovery are handled on the SYNK ID central sign-in page.",
    signIn: "Sign in with SYNK ID",
    signOut: "Sign out",
    retry: "Retry",
    notConfigured: "Account features are not ready yet.",
    guestMode: "You are not signed in. Data is saved in this tab only and may be lost when the tab closes.",
    loading: "Loading account data…",
    saved: "Saved to account",
    pending: "Waiting to sync",
    failed: "Sync failed.",
    conflict: "Conflicts with changes made elsewhere.",
    unknown: "Checking status.",
    readOnly: "This data cannot be edited right now.",
    empty: "No data is stored in your account.",
    importGuest: "Import pre-sign-in data to account",
    remoteExists: "Your account already has data, so pre-sign-in data will not be imported. Export it to keep a copy.",
    guestBlocked: "Pre-sign-in data is not available right now.",
    exportTitle: "Export",
    exportCurrent: "Export current view",
    exportRemote: "Export account server data",
    exportGuest: "Export pre-sign-in data",
    exportRecovery: "Export account recovery data",
    conflictHelp: "Nothing is overwritten automatically. Export both versions, then choose.",
    useRemote: "Use account server data",
    draftsTitle: "Recoverable drafts",
    recover: "Recover",
    createdAt: "Created",
    clearGuest: "Clear pre-sign-in drafts",
    noDelete: "Accounts cannot be deleted from this screen."
  }
};
var ERRORS = {
  ko: {
    JOB_IN_USE: "이 공고를 사용하는 지원 준비 항목이 있어 삭제할 수 없습니다. 먼저 해당 준비 항목을 삭제하세요.",
    PATH_DOCUMENT_FUTURE_VERSION: "더 새로운 버전에서 저장된 자료라 이 화면에서 읽거나 덮어쓰지 않습니다. 내보내기로 원본을 보관하거나 앱을 업데이트하세요.",
    GUEST_SAVE_REQUIRED: "로그인 전 자료를 이 탭에 저장하지 못해 로그인을 멈췄습니다. 자료를 내보낸 뒤 다시 시도하세요.",
    GUEST_WRITE_BLOCKED: "저장된 로그인 전 자료를 보호하기 위해 편집과 가져오기를 막았습니다. 내보내기로 보관하거나 초기화하세요.",
    SAVED_JOB_LIMIT: "저장할 수 있는 공고 수(100개)를 초과했습니다. 기존 공고를 삭제한 뒤 저장하세요.",
    ACCOUNT_CHANGED: "계정이 바뀌어 작업을 중단했습니다. 현재 계정을 확인하세요.",
    LOCAL_DRAFT_CONFLICT: "이 기기에 저장되지 않은 계정 임시 자료가 있습니다. 내보낸 뒤 복구할 자료나 계정 서버 자료를 선택하세요.",
    CARE_CLIENT_UPDATE_REQUIRED: "앱을 업데이트해야 계정 자료를 사용할 수 있습니다. 페이지를 새로고침하세요.",
    INVALID_CARE_STATE: "계정 자료 형식을 확인할 수 없어 편집을 막았습니다. 내보내기로 보관하세요.",
    UNSAVED_ACCOUNT_DRAFT: "계정에 저장되지 않은 임시 자료가 있습니다. 먼저 내보내거나 복구하세요.",
    LOCAL_STORAGE_UNAVAILABLE: "이 탭에 저장하지 못했어요. 작성 내용은 화면에 남아 있어요.",
    INVALID_PATH_DOCUMENT: "자료 형식이 올바르지 않습니다.",
    ACCOUNT_LOAD_FAILED: "계정 자료를 불러오지 못했습니다.",
    REVISION_CONFLICT: "다른 곳에서 변경된 내용과 충돌합니다.",
    AUTH_REQUIRED: "다시 로그인해야 합니다.",
    GENERIC: "문제가 발생했습니다. 잠시 후 다시 시도하세요."
  },
  en: {
    JOB_IN_USE: "A preparation item uses this saved job, so it cannot be removed. Remove that preparation item first.",
    PATH_DOCUMENT_FUTURE_VERSION: "This data was saved by a newer version, so it is not read or overwritten here. Export the original or update the app.",
    GUEST_SAVE_REQUIRED: "Sign-in stopped because pre-sign-in data could not be saved in this tab. Export it, then try again.",
    GUEST_WRITE_BLOCKED: "Editing and import are blocked to protect stored pre-sign-in data. Export it or clear it.",
    SAVED_JOB_LIMIT: "You reached the saved job limit (100). Remove a saved job first.",
    ACCOUNT_CHANGED: "The account changed, so the action was stopped. Check the current account.",
    LOCAL_DRAFT_CONFLICT: "An unsynced account draft exists on this device. Export it, then choose the draft or the account server data.",
    CARE_CLIENT_UPDATE_REQUIRED: "Update the app to use account data. Please reload the page.",
    INVALID_CARE_STATE: "Account data could not be verified, so editing is blocked. Export it to keep a copy.",
    UNSAVED_ACCOUNT_DRAFT: "There is an unsaved account draft. Export or recover it first.",
    LOCAL_STORAGE_UNAVAILABLE: "Could not save in this tab. Your text stays on screen.",
    INVALID_PATH_DOCUMENT: "The data format is invalid.",
    ACCOUNT_LOAD_FAILED: "Could not load account data.",
    REVISION_CONFLICT: "Conflicts with changes made elsewhere.",
    AUTH_REQUIRED: "Please sign in again.",
    GENERIC: "Something went wrong. Please try again later."
  }
};
function getAccountErrorMessage(error, lang = "ko") {
  const m = ERRORS[L(lang)];
  const code = error && typeof error === "object" ? error.code : void 0;
  return Object.prototype.hasOwnProperty.call(m, code) && code !== "GENERIC" ? m[code] : m.GENERIC;
}
var btn = (action, label2, cls = "secondary", id) => `<button type="button" class="${cls}" data-action="${esc(action)}"${id != null ? ` data-id="${esc(id)}"` : ""}>${esc(label2)}</button>`;
var isConflict = (s) => s.syncStatus === "conflict" || s.syncStatus === "local-conflict";
var NO_RETRY_CODES = /* @__PURE__ */ new Set([
  "PATH_DOCUMENT_FUTURE_VERSION",
  "INVALID_PATH_DOCUMENT",
  "CARE_CLIENT_UPDATE_REQUIRED",
  "INVALID_CARE_STATE",
  "UNSUPPORTED_SCHEMA_VERSION",
  "UNSUPPORTED_DOCUMENT_VERSION",
  "CLIENT_UPDATE_REQUIRED",
  "INVALID_DOCUMENT",
  "MALFORMED_DOCUMENT"
]);
var RETRY_STATUSES = /* @__PURE__ */ new Set(["offline", "storage-error"]);
var RETRY_CODES = /* @__PURE__ */ new Set(["NETWORK_UNAVAILABLE", "ACCOUNT_LOAD_FAILED", "LOCAL_STORAGE_UNAVAILABLE", "STORAGE_UNAVAILABLE", "STORAGE_ERROR"]);
var canRetry = (s) => {
  if (isConflict(s)) return false;
  const code = s.error && typeof s.error === "object" ? s.error.code : void 0;
  if (code && NO_RETRY_CODES.has(code)) return false;
  if (!s.error || s.error.retryable === true) return true;
  return RETRY_STATUSES.has(s.syncStatus) || RETRY_CODES.has(code);
};
function stateOf(s) {
  if (!s.configured) return "notConfigured";
  if (!s.signedIn) return "guestMode";
  if (isConflict(s)) return "conflict";
  if (s.error || s.syncStatus === "failed" || s.syncStatus === "error" || RETRY_STATUSES.has(s.syncStatus)) return "failed";
  if (!s.loaded) return "loading";
  if (s.pending || s.syncStatus === "pending") return "pending";
  if (s.syncStatus === "synced") return "saved";
  return "unknown";
}
function renderAccountNotice(status = {}, lang = "ko") {
  const t2 = TEXT[L(lang)];
  const s = status || {};
  const base = stateOf(s);
  const st = base === "guestMode" && (s.error || RETRY_STATUSES.has(s.syncStatus)) ? "failed" : base;
  let html = `<div class="notice" role="status" data-state="${esc(st)}"><span>${esc(t2[st])}</span>`;
  if (!s.signedIn && s.error?.code === "LOCAL_STORAGE_UNAVAILABLE") html = `<div class="notice" role="status" data-state="failed">`;
  if (s.error) html += ` <span class="meta">${esc(getAccountErrorMessage(s.error, lang))}</span>`;
  if (st === "failed" && canRetry(s) || st === "notConfigured") html += ` ${btn("accountRetry", t2.retry, "text-button")}`;
  return html + "</div>";
}
function renderAccountPanel(status = {}, lang = "ko", opts = {}) {
  const t2 = TEXT[L(lang)];
  const s = status || {};
  const st = stateOf(s);
  const out = [`<section class="settings-group account-panel"><h2>${esc(t2.title)}</h2>`];
  if (!s.configured) {
    out.push(`<p class="notice">${esc(t2.notConfigured)}</p>`);
    if (s.error) out.push(`<p class="meta">${esc(getAccountErrorMessage(s.error, lang))}</p>`);
    out.push(`<div class="actions">${btn("accountRetry", t2.retry, "primary")}</div>`);
  } else if (!s.signedIn) {
    out.push(`<p>${esc(t2.intro)}</p><p class="meta">${esc(t2.recovery)}</p>`);
    out.push(`<p class="notice">${esc(t2.guestMode)}</p>`);
    if (s.error) out.push(`<p class="notice">${esc(getAccountErrorMessage(s.error, lang))}</p>`);
    const gr = (s.error || RETRY_STATUSES.has(s.syncStatus)) && canRetry(s) ? btn("accountRetry", t2.retry) : "";
    out.push(`<div class="actions">${btn("accountSignIn", t2.signIn, "primary")}${gr}</div>`);
  } else {
    out.push(renderAccountNotice(s, lang));
    if (s.loaded && s.canEdit === false) out.push(`<p class="meta">${esc(t2.readOnly)}</p>`);
    if (st === "failed" && canRetry(s)) out.push(`<div class="actions">${btn("accountRetry", t2.retry, "primary")}</div>`);
    if (s.loaded && !isConflict(s)) {
      if (s.accountEmpty === true || s.canImportGuest) {
        out.push(`<p class="meta">${esc(t2.empty)}</p>`);
        if (s.canImportGuest && !s.guestBlocked) out.push(`<div class="actions">${btn("accountImport", t2.importGuest, "primary")}</div>`);
      } else if (s.guestAvailable && !s.guestBlocked) {
        out.push(`<p class="meta">${esc(t2.remoteExists)}</p>`);
      }
    }
    if (isConflict(s)) {
      out.push(`<div class="notice"><p>${esc(t2.conflict)}</p><p class="meta">${esc(t2.conflictHelp)}</p>`);
      out.push(`<div class="actions">${btn("accountExport", t2.exportCurrent)}${btn("accountExportRemote", t2.exportRemote)}${btn("accountUseRemote", t2.useRemote, "primary")}</div></div>`);
    }
  }
  if (s.guestBlocked) out.push(`<p class="meta">${esc(t2.guestBlocked)}</p>`);
  if (opts && opts.pendingBackup) {
    const en = L(lang) === "en";
    const info = en ? "The browser cannot confirm whether the download finished. Check the backup file yourself before confirming." : "브라우저는 다운로드 완료 여부를 확인할 수 없어요. 백업 파일을 직접 확인한 뒤 눌러 주세요.";
    const label2 = opts.useRemote ? en ? "I checked that the backup file is saved · load account version" : "백업 파일이 저장된 것을 확인했어요 · 계정 자료 불러오기" : en ? "I checked that the backup file is saved" : "백업 파일이 저장된 것을 확인했어요";
    out.push(`<div class="notice"><p class="meta">${esc(info)}</p><div class="actions">${btn("accountConfirmBackup", label2, "primary")}</div></div>`);
  }
  const ex = [btn("accountExport", t2.exportCurrent)];
  if (s.signedIn && s.loaded) ex.push(btn("accountExportRemote", t2.exportRemote));
  if (s.guestAvailable) ex.push(btn("accountExportGuest", t2.exportGuest));
  const drafts = Array.isArray(s.localDrafts) ? s.localDrafts : [];
  if (s.signedIn && (drafts.length || isConflict(s))) ex.push(btn("accountExportRecovery", t2.exportRecovery));
  out.push(`<div class="settings-group"><h3>${esc(t2.exportTitle)}</h3><div class="actions">${ex.join("")}</div></div>`);
  if (drafts.length) {
    out.push(`<div class="settings-group"><h3>${esc(t2.draftsTitle)}</h3><ul>`);
    for (const d of drafts) {
      if (!d || d.id == null) continue;
      out.push(`<li><span class="meta">${esc(t2.createdAt)}: ${esc(d.createdAt)}</span> ${btn("accountRecover", t2.recover, "text-button", d.id)}</li>`);
    }
    out.push("</ul></div>");
  }
  const foot = [];
  if (s.guestAvailable || s.guestBlocked) foot.push(btn("clearGuest", t2.clearGuest, "text-button"));
  if (s.signedIn) foot.push(btn("accountSignOut", t2.signOut));
  if (foot.length) out.push(`<div class="actions">${foot.join("")}</div>`);
  if (s.signedIn) out.push(`<p class="meta">${esc(t2.noDelete)}</p>`);
  out.push("</section>");
  return out.join("");
}

// experiences/path-app/jobs-ui.mjs
init_core();
var MAX_BYTES = 2 * 1024 * 1024;
var TIMEOUT_MS = 12e3;
var PAGE_SIZE = 12;
var BOARDS2 = ["moloco", "coupang"];
var SOURCE_STATUS = ["fresh", "stale", "error"];
var ID_RE3 = /^greenhouse-(moloco|coupang)-(\d{1,20})$/;
var fail3 = (code) => Object.assign(new Error(code), { code });
async function boundedFetch(fetcher, url, init, signal) {
  const ctl = new AbortController();
  const onAbort = () => ctl.abort();
  if (signal) signal.aborted ? ctl.abort() : signal.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => ctl.abort(fail3("timeout")), TIMEOUT_MS);
  try {
    const res = await fetcher(url, { ...init, credentials: "omit", redirect: "error", signal: ctl.signal });
    if (!res || !res.ok) throw fail3("http");
    const len = Number(res.headers?.get?.("content-length"));
    if (Number.isFinite(len) && len > MAX_BYTES) throw fail3("too_large");
    let text2 = "";
    if (res.body && typeof res.body.getReader === "function") {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let total = 0;
      for (; ; ) {
        const { done, value: value2 } = await reader.read();
        if (done) break;
        total += value2.byteLength;
        if (total > MAX_BYTES) {
          try {
            await reader.cancel();
          } catch {
          }
          throw fail3("too_large");
        }
        text2 += dec.decode(value2, { stream: true });
      }
      text2 += dec.decode();
    } else {
      text2 = await res.text();
      if (new TextEncoder().encode(text2).byteLength > MAX_BYTES) throw fail3("too_large");
    }
    try {
      return JSON.parse(text2);
    } catch {
      throw fail3("invalid");
    }
  } catch (e) {
    if (signal?.aborted) throw fail3("aborted");
    if (ctl.signal.aborted) throw fail3("timeout");
    throw e?.code ? e : fail3("network");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.("abort", onAbort);
  }
}
var str = (v, max = 2e3) => typeof v === "string" && v.length <= max;
var optStr = (v, max) => v === null || str(v, max);
var isDate = (v) => str(v, 64) && !Number.isNaN(Date.parse(v));
var optDate = (v) => v === null || isDate(v);
function normalizeJob(j) {
  if (!j || typeof j !== "object") throw fail3("invalid");
  const m = ID_RE3.exec(j.id);
  if (!m || j.provider !== "greenhouse" || j.board !== m[1] || j.jobId !== m[2]) throw fail3("invalid");
  if (![j.company, j.title, j.location, j.url].every((s) => str(s)) || !optStr(j.employmentType, 200) || !isDate(j.observedAt)) throw fail3("invalid");
  if (j.updatedAt !== void 0 && !optDate(j.updatedAt)) throw fail3("invalid");
  const saved = validateSavedJob({
    id: j.id,
    provider: j.provider,
    board: j.board,
    jobId: j.jobId,
    snapshot: { company: j.company, title: j.title, location: j.location, employmentType: j.employmentType, url: j.url, observedAt: j.observedAt },
    savedAt: j.observedAt
  });
  return saved;
}
var ERROR_CODE_RE = /^[a-z0-9_.-]{1,64}$/i;
function sourceError(e) {
  if (e === null || e === void 0) return null;
  if (typeof e === "string") {
    if (e.length > 200) throw fail3("invalid");
    return ERROR_CODE_RE.test(e) ? e : "unknown";
  }
  if (typeof e === "object" && !Array.isArray(e)) {
    const hs = e.httpStatus;
    if (hs !== void 0 && hs !== null && !(Number.isInteger(hs) && hs >= 100 && hs <= 599)) throw fail3("invalid");
    return typeof e.code === "string" && ERROR_CODE_RE.test(e.code) ? e.code : "unknown";
  }
  throw fail3("invalid");
}
function normalizeSource(s) {
  if (!s || typeof s !== "object" || s.provider !== "greenhouse" || !BOARDS2.includes(s.board)) throw fail3("invalid");
  if (!str(s.company, 200) || !SOURCE_STATUS.includes(s.status) || typeof s.complete !== "boolean") throw fail3("invalid");
  if (!optDate(s.observedAt) || !optDate(s.attemptedAt) || !optDate(s.retryAfter)) throw fail3("invalid");
  const error = sourceError(s.error);
  const ev = s.evidence;
  if (!ev || !str(ev.careerUrl) || !str(ev.documentationUrl) || !isDate(ev.verifiedAt)) throw fail3("invalid");
  const safeUrl = (u) => {
    try {
      const x = new URL(u);
      return x.protocol === "https:" ? x.href : null;
    } catch {
      return null;
    }
  };
  return {
    provider: s.provider,
    board: s.board,
    company: s.company,
    status: s.status,
    complete: s.complete,
    observedAt: s.observedAt,
    attemptedAt: s.attemptedAt,
    retryAfter: s.retryAfter,
    error,
    evidence: { careerUrl: safeUrl(ev.careerUrl), documentationUrl: safeUrl(ev.documentationUrl), verifiedAt: ev.verifiedAt }
  };
}
function parsePayload(p) {
  if (!p || p.ok !== true || p.scope !== "synk-path-jobs" || !Array.isArray(p.jobs) || !Array.isArray(p.sources)) throw fail3("invalid");
  if (p.availability !== void 0 && p.availability !== "disabled") throw fail3("invalid");
  if (p.availability === "disabled") {
    if (p.jobs.length || p.sources.length) throw fail3("invalid");
    return { disabled: true, jobs: [], sources: [] };
  }
  if (p.jobs.length > 3e3 || p.sources.length > 2) throw fail3("invalid");
  const sources = p.sources.map(normalizeSource);
  if (new Set(sources.map((s) => s.board)).size !== sources.length) throw fail3("invalid");
  const updatedAtByJob = {};
  const jobs = p.jobs.map((raw) => {
    const job = normalizeJob(raw);
    if (raw.updatedAt) updatedAtByJob[job.id] = new Date(raw.updatedAt).toISOString();
    return job;
  });
  if (new Set(jobs.map((j) => j.id)).size !== jobs.length) throw fail3("invalid");
  return { jobs, sources, updatedAtByJob: Object.freeze(updatedAtByJob) };
}
var JOBS_REFRESH_MS = 15 * 6e4;
function createJobsFeed({
  fetcher = fetch,
  configUrl = "./config.json",
  onChange = () => {
  },
  getUrl = () => location.href,
  autoRefresh = false
} = {}) {
  let state2 = { status: "idle", jobs: [], sources: [], error: null };
  let inflight = null;
  let disposed = false;
  let refreshTimer = null;
  let refreshAt = null;
  const ctl = new AbortController();
  const snapshot = () => ({ ...state2, jobs: state2.jobs.slice(), sources: state2.sources.slice() });
  const set = (next) => {
    if (disposed) return;
    state2 = next;
    try {
      onChange(snapshot());
    } catch {
    }
  };
  async function run() {
    let config;
    try {
      const raw = await boundedFetch(fetcher, new URL(configUrl, getUrl()).href, { method: "GET" }, ctl.signal);
      config = readConfig(raw, getUrl());
    } catch (e) {
      if (e?.code === "aborted") return;
      if (state2.jobs.length || state2.sources.length) return set({ ...state2, status: "error", error: e?.code || "unknown", stale: true });
      if (e?.code === "http" || e?.code === "invalid" || !e?.code) config = null;
      else return set({ ...state2, status: "error", error: e.code, stale: state2.jobs.length > 0 });
    }
    if (!config || !config.accountApiUrl || !config.supabasePublishableKey) {
      return set({ status: "unconfigured", jobs: [], sources: [], error: null });
    }
    try {
      const url = new URL("functions/v1/synk-path", String(config.accountApiUrl).replace(/\/?$/, "/"));
      url.searchParams.set("action", "jobs");
      const data = parsePayload(await boundedFetch(fetcher, url.href, {
        method: "GET",
        headers: { apikey: config.supabasePublishableKey }
      }, ctl.signal));
      if (data.disabled) return set({ status: "disabled", jobs: [], sources: [], error: null, stale: false });
      set({ status: "ready", jobs: data.jobs, sources: data.sources, updatedAtByJob: data.updatedAtByJob, error: null, stale: false });
    } catch (e) {
      if (e?.code === "aborted") return;
      set({ ...state2, status: "error", error: e?.code || "unknown", stale: state2.jobs.length > 0 });
    }
  }
  function clearRefresh() {
    if (refreshTimer !== null) clearTimeout(refreshTimer);
    refreshTimer = null;
    refreshAt = null;
  }
  function load({ showLoading = true } = {}) {
    if (disposed) return Promise.resolve(snapshot());
    if (!inflight) {
      clearRefresh();
      inflight = run().finally(() => {
        inflight = null;
        if (!autoRefresh || disposed) return;
        refreshAt = Date.now() + JOBS_REFRESH_MS;
        refreshTimer = setTimeout(() => {
          void load({ showLoading: false });
        }, JOBS_REFRESH_MS);
      });
    }
    if (showLoading && state2.status !== "loading") set({ ...state2, status: "loading" });
    return inflight.then(snapshot);
  }
  return {
    load,
    refreshIfDue() {
      if (refreshAt !== null && Date.now() >= refreshAt) return load({ showLoading: false });
    },
    snapshot,
    dispose() {
      disposed = true;
      clearRefresh();
      ctl.abort();
    }
  };
}
var esc2 = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var T = {
  ko: {
    h: "한국 근무 공고",
    refresh: "새로고침",
    loading: "불러오는 중…",
    search: "검색",
    query: "공고 검색",
    all: "전체 회사",
    company: "회사",
    saved: "저장한 공고만",
    note: "회사 채용 페이지에서 직접 가져온 공고입니다. 외국인 지원 가능 여부나 비자 지원을 보장하지 않습니다. 마감일은 제공되지 않습니다.",
    fetched: "가져온 시각",
    updated: "공고 수정일",
    prepare: "지원 준비",
    save: "저장",
    remove: "저장 해제",
    open: "원문 공고",
    fresh: "최신",
    stale: "캐시됨",
    errorS: "실패",
    unconfigured: "공고 서버가 설정되지 않았습니다.",
    err: "공고를 불러오지 못했습니다.",
    staleNote: "이전에 불러온 공고를 표시 중이며 최신이 아닐 수 있습니다.",
    noMatch: "검색 조건에 맞는 공고가 없습니다.",
    zero: "현재 게시된 공고가 없습니다.",
    noSaved: "저장한 공고가 없습니다.",
    gone: "현재 목록에 없음",
    unconfirmed: "현재 게시 여부 확인 불가",
    unavailable: "출처를 사용할 수 없음",
    inUse: "작업에서 사용 중이면 해제할 수 없습니다.",
    page: "페이지",
    prev: "이전",
    next: "다음",
    readonly: "현재는 자료를 바꿀 수 없어요. 내 정보에서 저장 상태를 확인해 주세요.",
    count: (n) => `${n}개 공고`,
    partial: "일부 출처가 최신이 아니거나 실패했습니다.",
    unknownEmpty: "일부 출처를 확인하지 못해 현재 게시된 공고가 없는지 확인할 수 없습니다.",
    disabled: "채용 공고 연결을 준비하고 있어요. 현재 공고는 아래 공식 사이트에서 확인해 주세요.",
    savedH: "저장한 공고"
  },
  en: {
    h: "Jobs in Korea",
    refresh: "Refresh",
    loading: "Loading…",
    search: "Search",
    query: "Search jobs",
    all: "All companies",
    company: "Company",
    saved: "Saved only",
    note: "Listings come directly from company career feeds. They do not guarantee foreigner eligibility or visa sponsorship. No deadlines are provided.",
    fetched: "Fetched",
    updated: "Posting updated",
    prepare: "Prepare application",
    save: "Save",
    remove: "Remove",
    open: "Original posting",
    fresh: "Latest",
    stale: "Cached",
    errorS: "Failed",
    unconfigured: "The jobs service is not configured.",
    err: "Could not load jobs.",
    staleNote: "Showing previously loaded jobs; they may be out of date.",
    noMatch: "No jobs match your filters.",
    zero: "No jobs are currently posted.",
    noSaved: "No saved jobs.",
    gone: "No longer listed",
    unconfirmed: "Cannot confirm current listing",
    unavailable: "Source unavailable",
    inUse: "Cannot be removed while used by a task.",
    page: "Page",
    prev: "Previous",
    next: "Next",
    readonly: "You can't change data right now. Please check the save status in Profile.",
    count: (n) => `${n} jobs`,
    partial: "Some sources are stale or failed.",
    unknownEmpty: "Some sources could not be checked, so we cannot confirm whether any jobs are currently posted.",
    disabled: "We are preparing to connect job listings. For current openings, please check the official sites below.",
    savedH: "Saved jobs"
  }
};
var OFFICIAL = [["Moloco", "https://www.moloco.com/careers"], ["Coupang", "https://www.coupang.jobs/kr/"]];
var fmt = (iso2, lang) => {
  const d = new Date(iso2);
  return Number.isNaN(+d) ? "" : d.toLocaleString(lang === "ko" ? "ko-KR" : "en-US");
};
function card(job, t2, lang, { saved, updatedAt, freshness, canEdit }) {
  const s = job.snapshot, dis = canEdit ? "" : " disabled";
  const id = esc2(job.id);
  return `<li class="opportunity jobs-card" data-id="${id}"><h3>${esc2(s.title)}</h3>
<p class="meta">${esc2(s.company)} · ${esc2(s.location)}${s.employmentType ? ` · ${esc2(s.employmentType)}` : ""}</p>
<p class="meta">${esc2(t2.fetched)}: <time datetime="${esc2(s.observedAt)}">${esc2(fmt(s.observedAt, lang))}</time>${updatedAt ? ` · ${esc2(t2.updated)}: <time datetime="${esc2(updatedAt)}">${esc2(fmt(updatedAt, lang))}</time>` : ""}</p>
${freshness ? `<p class="chip jobs-freshness">${esc2(freshness)}</p>` : ""}
<div class="actions"><button id="job-prepare-${id}" type="button" class="primary" data-action="prepareJob" data-id="${id}"${dis}>${esc2(t2.prepare)}</button>
${saved ? `<button id="job-save-${id}" type="button" class="secondary" data-action="removeJob" data-id="${id}" title="${esc2(t2.inUse)}"${dis}>${esc2(t2.remove)}</button>` : `<button id="job-save-${id}" type="button" class="secondary" data-action="saveJob" data-id="${id}"${dis}>${esc2(t2.save)}</button>`}
<a id="job-link-${id}" class="secondary" href="${esc2(s.url)}" target="_blank" rel="noopener noreferrer">${esc2(t2.open)}</a></div></li>`;
}
function renderJobs({
  feed,
  lang = "ko",
  savedJobs = [],
  query = "",
  queryText = query,
  board = "all",
  onlySaved = false,
  page = 0,
  canEdit = true
} = {}) {
  const t2 = T[lang] || T.ko;
  const st = feed || { status: "idle", jobs: [], sources: [], error: null };
  const boardSel = board === "all" || BOARDS2.includes(board) ? board : "all";
  const savedMap = /* @__PURE__ */ new Map();
  for (const j of savedJobs) {
    try {
      const v = validateSavedJob(j);
      savedMap.set(v.id, v);
    } catch {
    }
  }
  if (st.status === "disabled") {
    const savedItems = [...savedMap.values()].map((j) => card(j, t2, lang, { saved: true, freshness: null, canEdit })).join("");
    const links = OFFICIAL.map(([n, u]) => `<li><a class="secondary" href="${esc2(u)}" target="_blank" rel="noopener noreferrer">${esc2(n)}</a></li>`).join("");
    return `<section class="jobs" aria-labelledby="jobs-heading">
<div class="section-heading"><h2 id="jobs-heading" tabindex="-1">${esc2(t2.h)}</h2></div>
<p class="notice">${esc2(t2.disabled)}</p>
<ul class="jobs-official">${links}</ul>
${savedItems ? `<h3>${esc2(t2.savedH)}</h3>${canEdit ? "" : `<p class="notice">${esc2(t2.readonly)}</p>`}<ul class="opportunity-list">${savedItems}</ul>` : ""}</section>`;
  }
  const liveIds = new Set(st.jobs.map((j) => j.id));
  const srcMap = new Map(st.sources.map((s) => [s.board, s]));
  const busy = st.status === "loading";
  const q = String(query).trim().toLowerCase();
  const base = onlySaved ? [...savedMap.values()] : st.jobs;
  const byBoard = base.filter((j) => boardSel === "all" || j.board === boardSel);
  const list = byBoard.filter((j) => !q || [j.snapshot.title, j.snapshot.company, j.snapshot.location].some((x) => String(x).toLowerCase().includes(q)));
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const p = Math.min(Math.max(0, Math.floor(Number(page) || 0)), pages - 1);
  const freshnessOf = (j) => {
    if (liveIds.has(j.id)) return null;
    if (st.status === "error" || st.stale || busy || st.status === "idle") return t2.unconfirmed;
    const src = srcMap.get(j.board);
    if (!src) return t2.unavailable;
    return src.status === "fresh" && src.complete ? t2.gone : t2.unconfirmed;
  };
  const sources = st.sources.map((s) => {
    const label2 = s.status === "fresh" ? t2.fresh : s.status === "stale" ? t2.stale : t2.errorS;
    const when = s.observedAt ? ` · ${esc2(t2.fetched)} ${esc2(fmt(s.observedAt, lang))}` : "";
    return `<li class="chip jobs-source jobs-${esc2(s.status)}">${esc2(s.company)}: ${esc2(label2)}${when}</li>`;
  }).join("");
  const notices2 = [];
  if (st.status === "unconfigured") notices2.push(t2.unconfigured);
  if (st.status === "error") notices2.push(st.stale ? `${t2.err} ${t2.staleNote}` : t2.err);
  if (st.sources.some((s) => s.status !== "fresh" || !s.complete)) notices2.push(t2.partial);
  if (!canEdit) notices2.push(t2.readonly);
  let empty = "";
  if (!list.length && !busy && st.status !== "unconfigured" && !(st.status === "error" && !st.jobs.length && !onlySaved)) {
    const filtered = base.length > 0 || boardSel !== "all" || !!q;
    empty = onlySaved && !savedMap.size ? t2.noSaved : filtered ? t2.noMatch : st.status === "ready" && st.sources.length && st.sources.every((s) => s.status === "fresh" && s.complete) ? t2.zero : t2.unknownEmpty;
  }
  const items = list.slice(p * PAGE_SIZE, (p + 1) * PAGE_SIZE).map((j) => card(j, t2, lang, { saved: savedMap.has(j.id), updatedAt: st.updatedAtByJob?.[j.id], freshness: onlySaved ? freshnessOf(j) : null, canEdit })).join("");
  const opt = (v, l) => `<option value="${v}"${boardSel === v ? " selected" : ""}>${esc2(l)}</option>`;
  const companyName = (b) => b === "moloco" ? "Moloco" : "Coupang";
  const pager = pages > 1 ? `<nav class="jobs-pager" aria-label="${esc2(t2.page)}">
<button id="job-page-prev" type="button" class="secondary" data-action="jobPage" data-page="${p - 1}"${p === 0 ? " disabled" : ""}>${esc2(t2.prev)}</button>
<span class="meta">${p + 1} / ${pages}</span>
<button id="job-page-next" type="button" class="secondary" data-action="jobPage" data-page="${p + 1}"${p >= pages - 1 ? " disabled" : ""}>${esc2(t2.next)}</button></nav>` : "";
  return `<section class="jobs" aria-labelledby="jobs-heading" aria-busy="${busy}">
<div class="section-heading"><h2 id="jobs-heading" tabindex="-1">${esc2(t2.h)}</h2>
<button id="job-refresh" type="button" class="secondary" data-action="refreshJobs" aria-disabled="${busy}">${esc2(busy ? t2.loading : t2.refresh)}</button></div>
<p class="notice">${esc2(t2.note)}</p>
<div class="jobs-health">
${sources ? `<ul class="jobs-sources" aria-label="${esc2(t2.company)}">${sources}</ul>` : ""}
<div role="status" aria-live="polite" class="jobs-status">${busy ? `<p class="meta">${esc2(t2.loading)}</p>` : ""}${notices2.map((n) => `<p class="notice">${esc2(n)}</p>`).join("")}</div></div>
<form class="jobs-filters" role="search">
<label for="job-query">${esc2(t2.query)}</label>
<input id="job-query" type="search" data-action="jobQuery" value="${esc2(queryText)}">
<button id="job-search" type="button" class="primary" data-action="searchJobs">${esc2(t2.search)}</button>
<label for="job-board">${esc2(t2.company)}</label>
<select id="job-board" data-action="jobBoard">${opt("all", t2.all)}${BOARDS2.map((b) => opt(b, companyName(b))).join("")}</select>
<label class="jobs-toggle"><input id="job-saved-only" type="checkbox" data-action="savedJobs"${onlySaved ? " checked" : ""}> ${esc2(t2.saved)}</label>
</form>
<div class="jobs-results">
${list.length ? `<p class="meta">${esc2(t2.count(list.length))}</p>` : ""}
${empty ? `<p class="notice">${esc2(empty)}</p>` : ""}
<ul class="opportunity-list">${items}</ul>${pager}</div></section>`;
}
function updateJobSections(current, replacement) {
  const status = current.querySelector(".jobs-status");
  const nextStatus = replacement.querySelector(".jobs-status");
  if (!status.isEqualNode(nextStatus)) status.innerHTML = nextStatus.innerHTML;
  const sources = current.querySelector(".jobs-sources");
  const nextSources = replacement.querySelector(".jobs-sources");
  if (nextSources) {
    if (!sources) status.before(nextSources);
    else if (!sources.isEqualNode(nextSources)) sources.replaceWith(nextSources);
  } else sources?.remove();
  const results = current.querySelector(".jobs-results");
  const nextResults = replacement.querySelector(".jobs-results");
  const dates = [...results.querySelectorAll("time")];
  const nextDates = [...nextResults.querySelectorAll("time")];
  if (dates.length === nextDates.length && dates.every((date, index) => date.closest(".jobs-card").dataset.id === nextDates[index].closest(".jobs-card").dataset.id)) {
    for (const [index, date] of dates.entries()) {
      const nextDate2 = nextDates[index];
      if (date.isEqualNode(nextDate2)) continue;
      date.setAttribute("datetime", nextDate2.getAttribute("datetime"));
      date.textContent = nextDate2.textContent;
    }
  }
  if (!results.isEqualNode(nextResults)) results.replaceWith(nextResults);
}
function jobOpportunity(savedJob) {
  const j = validateSavedJob(savedJob);
  const s = j.snapshot;
  const where = `${s.company} · ${s.location}`;
  return {
    id: j.id,
    goal: "job",
    source: "live",
    title: { ko: s.title, en: s.title },
    summary: { ko: `${where}. 세부 요건은 원문 공고에서 확인하세요.`, en: `${where}. Check the original posting for details.` },
    requirements: [
      { ko: "원문 공고의 자격 요건을 직접 확인하기", en: "Review the qualifications in the original posting yourself" },
      { ko: "근무 자격과 비자 조건을 회사에 확인하기", en: "Confirm work eligibility and visa terms with the company" }
    ],
    prompt: {
      ko: `${s.company}의 "${s.title}" (${s.location}) 지원을 위해 관련 경험과 성과를 사실대로 정리하세요.`,
      en: `List your relevant experience and results, factually, for "${s.title}" at ${s.company} (${s.location}).`
    },
    url: s.url
  };
}

// experiences/path-app/study-data.mjs
var RULE_STATUS = Object.freeze(["in-force", "announced"]);
var LEVELS = Object.freeze(["language", "undergraduate"]);
var REGIONS = Object.freeze(["local", "metro"]);
var VISAS = Object.freeze(["D-2", "D-4"]);
var IMAGE_IDS = Object.freeze(["univ-a", "univ-b", "univ-c"]);
var TONES = Object.freeze(["lapis", "meadow", "ink", "coral"]);
var MOJ_2026 = Object.freeze({
  title: Object.freeze({ ko: "법무부 2026-10-07 보도자료", en: "Ministry of Justice press release, 2026-10-07" }),
  url: "https://www.moj.go.kr/bbs/moj/182/611170/artclView.do"
});
var KVAC_D2 = Object.freeze({
  title: Object.freeze({ ko: "주몽골대사관 비자신청센터 유학(D-2) 안내", en: "Korea Visa Application Center in Mongolia, Study (D-2) guide" }),
  url: "https://www.visaforkorea.mn/ko/study-visa-d-2-1d-2-4"
});
var KVAC_D4 = Object.freeze({
  title: Object.freeze({ ko: "주몽골대사관 비자신청센터 어학연수(D-4-1) 안내", en: "Korea Visa Application Center in Mongolia, Language trainee (D-4-1) guide" }),
  url: "https://www.visaforkorea.mn/ko/korean-language-trainee-d-4-1"
});
var RULES = Object.freeze([
  { id: "finance-d2-local", kind: "finance", visa: "D-2", region: "local", won: 16e6, status: "in-force", basis: "2023-07-03", inCurrentGuide: true, source: MOJ_2026, checkedAt: "2026-12-03" },
  { id: "finance-d2-metro", kind: "finance", visa: "D-2", region: "metro", won: 2e7, status: "in-force", basis: "2023-07-03", inCurrentGuide: true, source: MOJ_2026, checkedAt: "2026-12-03" },
  { id: "finance-d4-local", kind: "finance", visa: "D-4", region: "local", won: 8e6, status: "in-force", basis: "2023-07-03", inCurrentGuide: true, source: KVAC_D4, checkedAt: "2026-12-03" },
  { id: "finance-d4-metro", kind: "finance", visa: "D-4", region: "metro", won: 1e7, status: "in-force", basis: "2023-07-03", inCurrentGuide: true, source: KVAC_D4, checkedAt: "2026-12-03" },
  // 몽골에서 신청할 때 잔고 증명서를 내는 방법. 대조에는 쓰지 않고 재정 칸 아래 안내로 보인다.
  { id: "finance-proof-mn-d2", kind: "finance-proof", visa: "D-2", issuedWithinDays: 14, heldDays: 30, status: "in-force", basis: "2026-11-21", source: KVAC_D2, checkedAt: "2026-12-03" },
  { id: "finance-proof-mn-d4", kind: "finance-proof", visa: "D-4", issuedWithinDays: 14, heldDays: 30, status: "in-force", basis: "2026-11-21", source: KVAC_D4, checkedAt: "2026-12-03" },
  // 계획 발표: 대조에는 쓰지 않고 안내 글로만 보인다. 시행일이 정해지면 in-force 규칙으로 바꾼다.
  { id: "finance-topik4-waiver", kind: "finance-waiver", topik: 4, status: "announced", basis: "2026-10-07", source: MOJ_2026, checkedAt: "2026-12-03" }
].map(Object.freeze));
var L2 = (ko, en) => Object.freeze({ ko, en });
var MONEY_PERIODS = Object.freeze(["perSemester", "perYear", "oneTime"]);
var YEARLY_COSTS = Object.freeze({ tuition: "perYear", dorm: "perYear", living: "perYear" });
var ENTRY_AWARDS = Object.freeze({ ...YEARLY_COSTS, won: "perSemester", tuitionRate: "perSemester" });
var EXAMPLE_AWARDS = Object.freeze({ ...YEARLY_COSTS, won: "oneTime", tuitionRate: "perSemester" });
var ONE_TIME_LABELS = Object.freeze({
  application: L2("전형료", "Application fee"),
  "application-and-books": L2("전형료와 교재비", "Application and textbooks"),
  insurance: L2("보험료", "Insurance")
});
var JBNU_LANGUAGE_FEE_NOTICE = Object.freeze({
  title: L2("전북대학교 한국어 연수과정 등록금 및 전형료 인상 안내", "Jeonbuk National University Korean language tuition and application fee increase"),
  url: "https://wz3.jbnu.ac.kr/bbs/lec_korean/1603/400331/artclView.do"
});
function annualizeWon(won2, period, { semestersPerYear, paidSemesters } = {}) {
  if (!Number.isSafeInteger(won2) || won2 < 0 || !MONEY_PERIODS.includes(period)) {
    throw new TypeError("Invalid study data: amount or period");
  }
  if (period !== "perSemester") {
    if (paidSemesters !== void 0) throw new TypeError("Invalid study data: paidSemesters for " + period);
    return won2;
  }
  const count = paidSemesters === void 0 ? semestersPerYear : paidSemesters;
  if (!Number.isSafeInteger(semestersPerYear) || semestersPerYear < 1 || !Number.isSafeInteger(count) || count < 1 || count > semestersPerYear || !Number.isSafeInteger(won2 * count)) {
    throw new TypeError("Invalid study data: semester count or amount");
  }
  return won2 * count;
}
var PROGRAMS = Object.freeze([
  {
    id: "example-a-ug",
    example: true,
    name: L2("예시대학 A", "Example University A"),
    place: L2("전북 전주", "Jeonju, Jeonbuk"),
    region: "local",
    level: "undergraduate",
    visa: "D-2",
    majors: L2("경영 · 컴퓨터 · 간호", "Business · Computing · Nursing"),
    image: "univ-a",
    requires: { education: "highschool", gradePct: 70, topik: 3 },
    periods: EXAMPLE_AWARDS,
    semestersPerYear: 2,
    tuitionBySemester: "equal",
    scholarshipTerms: 2,
    costs: { tuition: 64e5, dorm: 18e5, living: 6e6 },
    scholarship: [{ topik: 3, tuitionRate: 0.3 }, { topik: 4, tuitionRate: 0.5 }],
    applyOpens: "2027-01-21",
    certified: false,
    source: null,
    checkedAt: null
  },
  {
    id: "example-b-lang",
    example: true,
    name: L2("예시대학 B 한국어교육원", "Example University B Korean Language Institute"),
    place: L2("전북 익산", "Iksan, Jeonbuk"),
    region: "local",
    level: "language",
    visa: "D-4",
    majors: L2("한국어 과정 1년", "One-year Korean language program"),
    image: "univ-b",
    requires: { education: "highschool", gradePct: 60, topik: 0 },
    periods: YEARLY_COSTS,
    costs: { tuition: 52e5, dorm: 16e5, living: 54e5 },
    scholarship: [],
    applyOpens: "2026-12-31",
    certified: false,
    source: null,
    checkedAt: null
  },
  {
    id: "example-c-ug",
    example: true,
    name: L2("예시대학 C", "Example University C"),
    place: L2("충남 천안", "Cheonan, Chungnam"),
    region: "local",
    level: "undergraduate",
    visa: "D-2",
    majors: L2("기계 · 호텔 · 디자인", "Mechanical · Hospitality · Design"),
    image: "univ-c",
    requires: { education: "highschool", gradePct: 75, topik: 4 },
    periods: EXAMPLE_AWARDS,
    semestersPerYear: 2,
    tuitionBySemester: "equal",
    scholarshipTerms: 2,
    costs: { tuition: 68e5, dorm: 2e6, living: 66e5 },
    scholarship: [{ topik: 4, tuitionRate: 0.4 }, { topik: 5, tuitionRate: 0.6 }],
    applyOpens: "2027-02-04",
    certified: false,
    source: null,
    checkedAt: null
  },
  // ── 대학이 공개한 모집 요강에서 옮긴 실제 과정(2026-11-21 확인). 협약 대학이 아니다(partner: false). ──
  // 금액 · 일정 · 조건은 요강 원문에서 직접 읽은 값이다. 원문에 없는 값(생활비 등)은 null로 둔다.
  {
    id: "jbnu-ug",
    example: false,
    partner: false,
    name: L2("전북대학교", "Jeonbuk National University"),
    place: L2("전북 전주", "Jeonju, Jeonbuk"),
    region: "local",
    level: "undergraduate",
    visa: "D-2",
    majors: L2("신입학 · 외국인 전형", "Freshman · international admission"),
    intake: "2027-spring",
    term: L2("2027년 3월 입학", "March 2027 intake"),
    image: null,
    tone: "lapis",
    requires: { education: "highschool", gradePct: 0, topik: 2 },
    requiresNote: L2(
      "TOPIK 2급으로 입학하면 입학 직후 전북대 한국어연수과정 2개 학기를 꼭 들어야 해요. 국내 한국어학당 4급반 수료나 전북대 자체시험 2급으로도 지원할 수 있어요. 고교 성적의 최저 기준은 없고 서류와 면접 총점 60점 이상이 합격 기준이에요. 검정고시는 인정하지 않아요. 졸업하려면 TOPIK 4급이 필요해요.",
      "If you enter with TOPIK level 2, you must complete two terms of the university’s Korean language program right after admission. Completing level 4 at a Korean language institute in Korea, or level 2 on the university’s own test, also qualifies. There is no minimum school grade; you need 60 points or more across document review and interview. School-leaving equivalency exams are not accepted. TOPIK level 4 is required to graduate."
    ),
    periods: ENTRY_AWARDS,
    semestersPerYear: 2,
    tuitionBySemester: "equal",
    scholarshipTerms: 1,
    costs: { tuition: annualizeWon(2016e3, "perSemester", { semestersPerYear: 2 }), dorm: annualizeWon(1404630, "perSemester", { semestersPerYear: 2 }), living: null },
    dormLabel: L2("두 학기 · 3인실 · 평일 세 끼 포함", "Two semesters · triple room · weekday meals included"),
    oneTimeCosts: [{ kind: "application", won: 8e4, period: "oneTime" }],
    costsNote: L2(
      "등록금은 인문 · 사회과학 · 경상대학 기준이에요(한 학기 2,016,000원). 공과대학은 한 학기 2,704,000원, 예술대학은 2,779,000원이에요. 기숙사는 참빛관 3인실, 평일 세 끼 포함 한 학기 1,404,630원 기준이에요. 남학생은 식사 없는 대동관(한 학기 580,000원)도 신청할 수 있어요. 모두 2026학년도 2학기 금액이라 2027년에는 달라질 수 있어요.",
      "Tuition is for humanities, social sciences and commerce (₩2,016,000 per semester). Engineering is ₩2,704,000 and arts ₩2,779,000 per semester. The dormitory figure is Chambit Hall, triple room with three weekday meals, ₩1,404,630 per semester. Male students can also apply for Daedong Hall without meals (₩580,000 per semester). All amounts are for the second semester of 2026 and may change in 2027."
    ),
    scholarship: [{ topik: 5, won: 820500 }, { topik: 6, won: 2016e3 }],
    scholarshipNote: L2(
      "신입생 장학금은 첫 학기에만 줘요. TOPIK 5급은 수업료2의 50%(인문 계열 820,500원), 6급은 첫 학기 등록금 전액이에요. 그 밖의 급수는 예산 범위 안에서 수업료1(375,000원)을 면제받을 수 있어요. 3월 입학은 2026-12-23까지 성적표를 내야 해요.",
      "Freshman scholarships apply to the first semester only. TOPIK level 5 waives 50% of Tuition 2 (₩820,500 for humanities); level 6 waives the full first-semester tuition. Other levels may have Tuition 1 (₩375,000) waived within the budget. For March entry, the score report is due by 2026-12-23."
    ),
    applyOpens: null,
    applyRounds: [["2026-09-21", "2026-10-02"], ["2026-11-09", "2026-11-20"]],
    applyNote: L2("2027년 3월 입학 접수는 2026-11-20에 끝났어요. 9월 입학 요강은 아직 나오지 않았어요.", "Applications for March 2027 closed on 2026-11-20. The guide for September entry has not been published yet."),
    certified: false,
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    source: { title: L2("전북대학교 2027학년도 전기 학부 외국인특별전형 모집요강", "Jeonbuk National University, Spring 2027 undergraduate international admissions guide"), url: "https://ioffice.jbnu.ac.kr/bbs/ioffice/5310/401304/artclView.do" }
  },
  {
    id: "jbnu-lang",
    example: false,
    partner: false,
    name: L2("전북대학교 한국어학당", "Jeonbuk National University Korean Language Institute"),
    place: L2("전북 전주", "Jeonju, Jeonbuk"),
    region: "local",
    level: "language",
    visa: "D-4",
    majors: L2("한 학기 10주", "10 weeks per term"),
    intake: "2027-spring",
    term: L2("2027년 봄학기", "Spring term 2027"),
    image: null,
    tone: "lapis",
    requires: { education: "highschool", gradePct: 0, topik: 0 },
    requiresNote: L2(
      "한국어를 전혀 몰라도 지원할 수 있고 배치시험으로 반을 정해요. 고등학교 졸업(예정) 이상이면 돼요. 2개 학기 이상 등록하면 어학연수(D-4) 비자를 신청할 수 있어요.",
      "You can apply with no Korean at all; a placement test decides your class. A high school diploma (or expected graduation) is enough. Registering for two or more terms lets you apply for the language training (D-4) visa."
    ),
    periods: YEARLY_COSTS,
    semestersPerYear: 4,
    costs: { tuition: annualizeWon(14e5, "perSemester", { semestersPerYear: 4 }), dorm: null, living: null },
    oneTimeCosts: [{ kind: "application", won: 7e4, period: "oneTime", source: JBNU_LANGUAGE_FEE_NOTICE }],
    costsNote: L2(
      "수업료는 한 학기 1,400,000원이고 한 해 네 학기예요(2027년 봄학기부터 오른 금액). 전형료는 70,000원이에요. 기숙사비는 2인실, 평일 세 끼 포함 「1학기 약 100만 원」이라고만 안내해 한 해 금액을 알 수 없어서 합계에 넣지 않았어요.",
      "Tuition is ₩1,400,000 per term, four terms a year (raised from spring 2027). The application fee is ₩70,000. The institute only says the dormitory is “about ₩1,000,000 per term” for a double room with three weekday meals, so the yearly cost is unknown and not included in the total."
    ),
    scholarship: [],
    applyOpens: null,
    applyRounds: [["2026-11-30", "2026-12-11"], ["2026-12-12", "2026-12-25"]],
    applyNote: L2("봄학기 접수는 2026-11-30부터예요. 1차 마감은 12-11, 2차 마감은 12-25예요. 수업은 2027-03-02에 시작해요. 일정은 바뀔 수 있어요.", "Spring term applications open on 2026-11-30. The first deadline is 12-11 and the second is 12-25. Classes start on 2027-03-02. Dates may change."),
    certified: false,
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    source: { title: L2("전북대학교 한국어학당 한국어 연수과정 안내", "Jeonbuk National University Korean Language Institute program guide"), url: "https://wz3.jbnu.ac.kr/lec_korean/10877/subview.do" }
  },
  {
    id: "wku-ug",
    example: false,
    partner: false,
    name: L2("원광대학교", "Wonkwang University"),
    place: L2("전북 익산", "Iksan, Jeonbuk"),
    region: "local",
    level: "undergraduate",
    visa: "D-2",
    majors: L2("신입학 · 외국인 전형", "Freshman · international admission"),
    intake: "2027-spring",
    term: L2("2027년 3월 입학", "March 2027 intake"),
    image: null,
    tone: "meadow",
    requires: { education: "highschool", gradePct: 0, topik: 0 },
    requiresNote: L2(
      "입학할 때 TOPIK은 필수가 아니에요(성적이 있는 사람만 내요). 졸업하려면 TOPIK 4급(예체능 3급) 이상이나 그에 맞는 조건 하나를 채워야 해요. 고교 성적의 최저 기준은 없고 서류와 면접 총점 60점 이상이 합격 기준이에요.",
      "TOPIK is not required for admission (submit a score only if you have one). To graduate you need TOPIK level 4 (level 3 for arts and sports) or one equivalent condition. There is no minimum school grade; you need 60 points or more across document review and interview."
    ),
    periods: ENTRY_AWARDS,
    semestersPerYear: 2,
    tuitionBySemester: Object.freeze([3248e3, 3131e3]),
    scholarshipTerms: 1,
    costs: { tuition: 6379e3, dorm: annualizeWon(809e3, "perSemester", { semestersPerYear: 2 }), living: null },
    dormLabel: L2("두 학기 · 2인실 · 식비 별도", "Two semesters · double room · meals extra"),
    oneTimeCosts: [{ kind: "application", won: 1e5, period: "oneTime" }],
    costsNote: L2(
      "등록금은 인문 · 사회 계열 기준이에요(첫 학기 3,248,000원, 다음 학기 3,131,000원). 공학 · 예능 계열은 첫 학기 4,375,000원이에요. 기숙사는 학생생활관 2인실 관리비 한 학기 809,000원 기준이고 식비는 따로예요(하루 세 끼 한 학기 1,075,000원). 모두 2026학년도 금액이라 2027년에는 오를 수 있어요.",
      "Tuition is for humanities and social sciences (₩3,248,000 for the first semester, ₩3,131,000 after). Engineering and arts are ₩4,375,000 for the first semester. The dormitory figure is the residence hall double room fee, ₩809,000 per semester; meals are extra (₩1,075,000 per semester for three meals a day). All amounts are for 2026 and may rise in 2027."
    ),
    scholarship: [{ topik: 3, won: 1624e3 }, { topik: 4, won: 1948800 }, { topik: 5, won: 3248e3 }],
    scholarshipNote: L2(
      "4년제 신입학 기준이에요. TOPIK 3급 이상은 등록금의 50%, 4급 이상은 60%, 5급 이상은 100%를 깎아 줘요. 요강에 기간이 적혀 있지 않아 첫 학기 등록금으로만 계산했어요. 재학생 장학금은 직전 학기 성적과 TOPIK 기준이 따로 있어요.",
      "For four-year freshman admission. TOPIK level 3 or higher waives 50% of tuition, level 4 or higher 60%, level 5 or higher 100%. The guide does not state the period, so this is calculated on the first semester only. Scholarships for continuing students have separate grade and TOPIK criteria."
    ),
    applyOpens: null,
    applyRounds: [["2026-11-23", "2026-11-27"], ["2026-12-28", "2026-12-31"]],
    applyNote: L2(
      "1차 접수(2026-11-23~11-27)는 끝났어요. 2차는 2026-12-28부터 12-31까지예요. 방문이나 우편으로 접수해요. 요강 파일 이름에 「(안)」이 붙어 있어 일정이 바뀔 수 있어요.",
      "Round 1 (2026-11-23 to 11-27) has closed. Round 2 runs 2026-12-28 to 12-31. Apply in person or by post. The guide file is marked as a draft, so dates may change."
    ),
    certified: false,
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    source: { title: L2("원광대학교 2027학년도 1학기(3월) 외국인 학부 신(편)입학 모집요강", "Wonkwang University, Spring 2027 undergraduate international admissions guide"), url: "https://ipsi.wku.ac.kr/detail.do?menuurl=qBExJT7yxTZkr1QAFxkj1g%3D%3D&board_seq=9786" }
  },
  {
    id: "wku-lang",
    example: false,
    partner: false,
    name: L2("원광대학교 한국문화교육센터", "Wonkwang University Korean Culture Education Center"),
    place: L2("전북 익산", "Iksan, Jeonbuk"),
    region: "local",
    level: "language",
    visa: "D-4",
    majors: L2("한 학기 10주", "10 weeks per term"),
    intake: "2027-spring",
    term: L2("2027년 봄학기", "Spring term 2027"),
    image: null,
    tone: "meadow",
    requires: { education: "highschool", gradePct: 0, topik: 0 },
    requiresNote: L2(
      "고등학교 졸업 이상이면 지원할 수 있고 한국어 조건은 없어요. 어학연수(D-4-1) 비자를 받으려면 두 학기 이상 등록해야 해요.",
      "A high school diploma is enough and there is no Korean requirement. To get the language training (D-4-1) visa you must register for at least two terms."
    ),
    periods: YEARLY_COSTS,
    semestersPerYear: 4,
    costs: { tuition: annualizeWon(11e5, "perSemester", { semestersPerYear: 4 }), dorm: null, living: null },
    oneTimeCosts: [
      { kind: "application-and-books", won: 1e5, period: "oneTime" },
      { kind: "insurance", won: 1e5, period: "oneTime" }
    ],
    costsNote: L2(
      "수강료는 한 학기 1,100,000원이고 한 해 네 학기예요. 처음 한 번 전형료 · 교재비 100,000원과 보험료 100,000원을 더 내요(요강의 한 해 합계 4,600,000원). 기숙사 2인실 관리비는 대학 정규 학기(방학 제외) 한 학기에 809,000원이고 식비는 따로예요. 연수는 방학에도 이어져 한 해 기숙사비를 알 수 없어서 합계에 넣지 않았어요.",
      "Tuition is ₩1,100,000 per term, four terms a year. You also pay a one-time ₩100,000 for application and textbooks and ₩100,000 for insurance (the guide’s yearly total is ₩4,600,000). The double-room dormitory fee is ₩809,000 per regular university semester (excluding vacations), with meals extra. Language terms continue through vacations, so the yearly dormitory cost is unknown and not included in the total."
    ),
    scholarship: [],
    scholarshipNote: L2(
      "연수 과정 자체의 장학금은 요강에 없어요. 두 학기 이상 수료하고 원광대 학부에 들어가면 첫 학기 등록금을 100% 깎아 줘요.",
      "The guide lists no scholarship for the language program itself. If you complete two or more terms and enter Wonkwang University as an undergraduate, the first semester’s tuition is fully waived."
    ),
    applyOpens: null,
    applyRounds: [["2026-12-01", "2026-12-24"]],
    applyNote: L2("봄학기 서류 접수는 2026-12-01부터 12-24까지예요. 수업은 2027-03-02에 시작해요. 일정은 바뀔 수 있어요.", "Documents for the spring term are accepted from 2026-12-01 to 12-24. Classes start on 2027-03-02. Dates may change."),
    certified: false,
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    source: { title: L2("2026 원광대학교 한국문화교육센터 모집요강", "Wonkwang University Korean Culture Education Center admissions guide, 2026"), url: "https://ipsi.wku.ac.kr/detail.do?menuurl=8pYtphfeWm2Bb85hdKCTcQ%3D%3D&board_seq=7060" }
  },
  {
    id: "jj-ug",
    example: false,
    partner: false,
    name: L2("전주대학교", "Jeonju University"),
    place: L2("전북 전주", "Jeonju, Jeonbuk"),
    region: "local",
    level: "undergraduate",
    visa: "D-2",
    majors: L2("신입학 · 외국인 전형", "Freshman · international admission"),
    intake: "2027-spring",
    term: L2("2027년 3월 입학", "March 2027 intake"),
    image: null,
    tone: "ink",
    requires: { education: "highschool", gradePct: 0, topik: 2 },
    requiresNote: L2(
      "TOPIK 2급이 없어도 세종학당 초급2 이상, 사회통합프로그램 2단계, 전주대 한국어학당 3급 이상 수료, 대학 자체 시험(JJ-TOPIK) 합격 같은 조건 가운데 하나로 지원할 수 있어요. TOPIK 2급 이하로 입학하면 두 학기, 3급이면 한 학기 동안 한국어 집중교육을 꼭 들어야 해요. 고교 성적의 최저 기준은 없고 서류평가 60점 이상이 합격 기준이에요. 졸업 전까지 TOPIK 4급을 따야 하고, 따지 못하면 국제처가 정한 기준을 채워야 졸업할 수 있어요.",
      "Without TOPIK level 2 you can still apply through one of several alternatives, such as King Sejong Institute Beginner 2 or higher, KIIP level 2, completing level 3 at the university’s Korean language institute, or passing the university’s own test (JJ-TOPIK). Entering with TOPIK level 2 or lower requires two semesters of intensive Korean; level 3 requires one. There is no minimum school grade; you need 60 points or more in document review. You need TOPIK level 4 before graduating; without it you can graduate only by meeting criteria set by the Office of International Affairs."
    ),
    periods: ENTRY_AWARDS,
    semestersPerYear: 2,
    tuitionBySemester: "equal",
    scholarshipTerms: 1,
    costs: { tuition: annualizeWon(3665e3, "perSemester", { semestersPerYear: 2 }), dorm: annualizeWon(869e3, "perSemester", { semestersPerYear: 2 }), living: null },
    dormLabel: L2("두 학기 · 2인실 · 식비 별도", "Two semesters · double room · meals extra"),
    oneTimeCosts: [{ kind: "application", won: 12e4, period: "oneTime" }],
    costsNote: L2(
      "등록금은 인문 · 사회과학 · 경영 계열 기준이에요(한 학기 3,665,000원). 관광 · 의과학 · 체육 계열은 한 학기 4,302,000원, 공학 · 디자인 · 소프트웨어 계열은 4,788,000원이에요. 보험료와 기타경비는 들어 있지 않아요. 기숙사는 스타빌 2인실 한 학기(16주) 869,000원 기준이고 식비는 들어 있지 않아요. 모두 2026학년도 금액이라 달라질 수 있어요.",
      "Tuition is for humanities, social sciences and business (₩3,665,000 per semester). Tourism, medical sciences and sports are ₩4,302,000 and engineering, design and software ₩4,788,000 per semester. Insurance and other fees are not included. The dormitory figure is a Star Ville double room, ₩869,000 per 16-week semester, without meals. All amounts are for 2026 and may change."
    ),
    scholarship: [{ topik: 0, won: 1466e3 }, { topik: 3, won: 1832500 }, { topik: 4, won: 2565500 }, { topik: 5, won: 3665e3 }],
    scholarshipNote: L2(
      "입학하는 학기에만 주는 장학금이에요. 신입생은 모두 등록금의 40%를 깎아 주고, TOPIK 3급은 50%, 4급은 70%, 5급 이상은 100%예요. 다음 학기부터는 TOPIK 급수와 직전 학기 성적으로 25%에서 100%까지 정해요.",
      "These apply to the entry semester only. Every freshman gets 40% off tuition; TOPIK level 3 gets 50%, level 4 gets 70%, and level 5 or higher gets 100%. From the next semester, 25% to 100% is decided by TOPIK level and the previous semester’s grades."
    ),
    applyOpens: null,
    applyRounds: [["2026-10-12", "2026-10-21"], ["2026-12-01", "2026-12-11"], ["2027-01-04", "2027-01-13"]],
    applyNote: L2("1차 접수는 끝났어요. 2차는 2026-12-01부터 12-11까지, 3차는 2027-01-04부터 01-13까지예요. 서류는 기한까지 국제처에 도착해야 해요.", "Round 1 has closed. Round 2 runs 2026-12-01 to 12-11 and round 3 runs 2027-01-04 to 01-13. Documents must arrive at the international office by the deadline."),
    certified: false,
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    source: { title: L2("2027학년도 전주대학교 전기 외국인 신 · 편입학 특별전형 모집요강", "Jeonju University, Spring 2027 international admissions guide"), url: "https://www.jj.ac.kr/global/admission/guidelines.do" }
  }
].map((p) => Object.freeze({
  ...p,
  requires: Object.freeze(p.requires),
  costs: Object.freeze(p.costs),
  scholarship: Object.freeze(p.scholarship.map(Object.freeze)),
  // 요강 하나의 수치를 옮긴 항목은 그 과정의 근거와 확인일을 함께 갱신한다.
  oneTimeCosts: Object.freeze((p.oneTimeCosts ?? []).map((item2) => Object.freeze({
    source: p.source,
    checkedAt: p.checkedAt,
    label: ONE_TIME_LABELS[item2.kind],
    ...item2
  })))
})));
var isObj3 = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
var isText = (v) => typeof v === "string" && v.trim().length > 0 && v.length <= 200;
var isPair = (v) => isObj3(v) && isText(v.ko) && isText(v.en);
var isLong = (v) => typeof v === "string" && v.trim().length > 0 && v.length <= 600;
var isNote = (v) => isObj3(v) && isLong(v.ko) && isLong(v.en);
var isWon = (v) => Number.isSafeInteger(v) && v >= 0 && v <= 1e9;
var isLevel = (v) => Number.isInteger(v) && v >= 0 && v <= MAX_TOPIK;
var isHttps = (v) => {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
};
var isSource = (v) => isObj3(v) && isPair(v.title) && isHttps(v.url);
var fail4 = (m) => {
  throw new TypeError("Invalid study data: " + m);
};
function financeRule(rules, visa, region) {
  return rules.find((r) => r.kind === "finance" && r.status === "in-force" && r.visa === visa && r.region === region) || null;
}
function announcedRules(rules, kind) {
  return rules.filter((r) => r.status === "announced" && r.kind === kind);
}
function scholarshipPeriod(program, step) {
  return Object.hasOwn(step, "period") ? step.period : program.periods?.[step.won !== void 0 ? "won" : "tuitionRate"];
}
function scholarshipAmount(program, step) {
  const { semestersPerYear, scholarshipTerms, tuitionBySemester, costs } = program;
  if (!isObj3(step) || !isWon(costs?.tuition)) fail4("scholarship amount " + program.id);
  const fixed = step.won !== void 0;
  if (fixed) {
    if (!isWon(step.won) || step.won <= 0 || step.won > costs.tuition || step.tuitionRate !== void 0) {
      fail4("scholarship amount " + program.id);
    }
  } else if (typeof step.tuitionRate !== "number" || !(step.tuitionRate > 0 && step.tuitionRate <= 1)) {
    fail4("scholarship rate " + program.id);
  }
  const period = scholarshipPeriod(program, step);
  if (period !== "perSemester") {
    if (!fixed && period !== "perYear") fail4("scholarship rate period " + program.id);
    return annualizeWon(fixed ? step.won : Math.round(costs.tuition * step.tuitionRate), period);
  }
  if (!Number.isSafeInteger(scholarshipTerms) || scholarshipTerms < 1 || scholarshipTerms > semestersPerYear) {
    fail4("scholarship terms " + program.id);
  }
  const atTuition = (tuition) => {
    if (!isWon(tuition) || fixed && step.won > tuition) fail4("scholarship exceeds semester tuition " + program.id);
    return fixed ? step.won : Math.round(tuition * step.tuitionRate);
  };
  if (tuitionBySemester === "equal") {
    return annualizeWon(atTuition(costs.tuition / semestersPerYear), period, { semestersPerYear, paidSemesters: scholarshipTerms });
  }
  if (!Array.isArray(tuitionBySemester) || tuitionBySemester.length !== semestersPerYear) fail4("tuition schedule " + program.id);
  return tuitionBySemester.slice(0, scholarshipTerms).reduce((sum, tuition) => sum + atTuition(tuition), 0);
}
function proofRule(rules, visa) {
  return rules.find((r) => r.kind === "finance-proof" && r.status === "in-force" && !r.stale && r.visa === visa) || null;
}
function programById(programs, id) {
  return programs.find((p) => p.id === id) || null;
}
function validateStudyData(rules, programs) {
  if (!Array.isArray(rules) || !Array.isArray(programs)) fail4("lists");
  const ruleIds = /* @__PURE__ */ new Set();
  for (const r of rules) {
    if (!isObj3(r) || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(r.id) || ruleIds.has(r.id)) fail4("rule id");
    ruleIds.add(r.id);
    if (!RULE_STATUS.includes(r.status) || !isDay(r.basis) || !isDay(r.checkedAt) || !isSource(r.source)) fail4("rule source " + r.id);
    if (r.kind === "finance") {
      if (!VISAS.includes(r.visa) || !REGIONS.includes(r.region) || !isWon(r.won) || typeof r.inCurrentGuide !== "boolean") fail4("finance rule " + r.id);
    } else if (r.kind === "finance-waiver") {
      if (!isLevel(r.topik)) fail4("waiver rule " + r.id);
    } else if (r.kind === "finance-proof") {
      if (!VISAS.includes(r.visa) || ![r.issuedWithinDays, r.heldDays].every((d) => Number.isInteger(d) && d > 0 && d <= 366)) fail4("proof rule " + r.id);
    } else fail4("rule kind " + r.id);
  }
  const seenFinance = /* @__PURE__ */ new Set();
  for (const r of rules) if (r.kind === "finance" && r.status === "in-force") {
    const key = r.visa + "/" + r.region;
    if (seenFinance.has(key)) fail4("duplicate finance rule " + key);
    seenFinance.add(key);
  }
  const ids = /* @__PURE__ */ new Set();
  for (const p of programs) {
    if (!isObj3(p) || !/^[a-z0-9][a-z0-9-]{0,63}$/.test(p.id) || ids.has(p.id)) fail4("program id");
    ids.add(p.id);
    if (typeof p.example !== "boolean" || !isPair(p.name) || !isPair(p.place) || !isPair(p.majors)) fail4("program text " + p.id);
    if (!REGIONS.includes(p.region) || !LEVELS.includes(p.level) || !VISAS.includes(p.visa)) fail4("program kind " + p.id);
    if (p.example ? !IMAGE_IDS.includes(p.image) : !(p.image === null || IMAGE_IDS.includes(p.image))) fail4("program image " + p.id);
    if (!(p.tone === void 0 || TONES.includes(p.tone))) fail4("program tone " + p.id);
    for (const key of ["term", "requiresNote", "costsNote", "scholarshipNote", "applyNote", "dormLabel"]) if (!(p[key] === void 0 || p[key] === null || isNote(p[key]))) fail4("program " + key + " " + p.id);
    if (!(p.partner === void 0 || typeof p.partner === "boolean") || p.example && p.partner) fail4("program partner " + p.id);
    if (p.semestersPerYear !== void 0 && !(Number.isSafeInteger(p.semestersPerYear) && p.semestersPerYear > 0)) fail4("program semesters per year " + p.id);
    if (p.scholarshipTerms !== void 0 && !(Number.isSafeInteger(p.scholarshipTerms) && p.scholarshipTerms > 0 && p.scholarshipTerms <= p.semestersPerYear)) fail4("program scholarship terms " + p.id);
    if (p.level === "language" !== (p.visa === "D-4")) fail4("program visa " + p.id);
    const q = p.requires;
    if (!isObj3(q) || q.education !== "highschool" || !Number.isInteger(q.gradePct) || q.gradePct < 0 || q.gradePct > 100 || !isLevel(q.topik)) fail4("program requires " + p.id);
    const c = p.costs;
    const known = (v) => isWon(v) || !p.example && v === null;
    if (!isObj3(c) || !isWon(c.tuition) || !known(c.dorm) || !known(c.living)) fail4("program costs " + p.id);
    if (!Array.isArray(p.oneTimeCosts)) fail4("one-time costs " + p.id);
    const chargeKinds = /* @__PURE__ */ new Set();
    for (const item2 of p.oneTimeCosts) {
      if (!isObj3(item2) || !Object.hasOwn(ONE_TIME_LABELS, item2.kind) || chargeKinds.has(item2.kind) || !isPair(item2.label) || !isWon(item2.won) || item2.period !== "oneTime" || !isSource(item2.source) || !isDay(item2.checkedAt)) {
        fail4("one-time cost " + p.id);
      }
      chargeKinds.add(item2.kind);
    }
    if (chargeKinds.has("application") && chargeKinds.has("application-and-books")) fail4("duplicate application fee " + p.id);
    if (!isObj3(p.periods) || Object.keys(YEARLY_COSTS).some((key) => p.periods[key] !== "perYear")) fail4("annual cost period " + p.id);
    for (const kind of ["won", "tuitionRate"]) {
      if (Object.hasOwn(p.periods, kind) && !MONEY_PERIODS.includes(p.periods[kind])) fail4("scholarship period " + p.id);
    }
    if (p.tuitionBySemester === "equal") {
      if (!Number.isInteger(c.tuition / p.semestersPerYear)) fail4("unequal semester tuition " + p.id);
    } else if (p.tuitionBySemester !== void 0) {
      const fees = p.tuitionBySemester;
      if (!Array.isArray(fees) || fees.length !== p.semestersPerYear || !Array.from(fees).every(isWon) || fees.reduce((sum, fee) => sum + fee, 0) !== c.tuition) fail4("tuition schedule " + p.id);
    }
    if (!Array.isArray(p.scholarship)) fail4("program scholarship " + p.id);
    let last = -1, lastAmount = 0;
    for (const s of p.scholarship) {
      if (!isObj3(s)) fail4("scholarship steps " + p.id);
      if (!isLevel(s.topik) || s.topik <= last || s.topik !== 0 && s.topik < q.topik) fail4("scholarship steps " + p.id);
      const amount = scholarshipAmount(p, s);
      if (!(amount > lastAmount && amount <= c.tuition)) fail4("scholarship steps " + p.id);
      last = s.topik;
      lastAmount = amount;
    }
    if (!(p.applyOpens === null || isDay(p.applyOpens)) || typeof p.certified !== "boolean") fail4("program dates " + p.id);
    if (!(p.applyCloses === void 0 || p.applyCloses === null || isDay(p.applyCloses) && (!p.applyOpens || p.applyCloses >= p.applyOpens))) fail4("program close date " + p.id);
    if (p.applyRounds !== void 0) {
      let prev = "";
      if (!Array.isArray(p.applyRounds) || !p.applyRounds.length || p.applyOpens !== null) fail4("program rounds " + p.id);
      for (const r of p.applyRounds) {
        if (!Array.isArray(r) || r.length !== 2 || !isDay(r[0]) || !isDay(r[1]) || r[1] < r[0] || r[0] <= prev) fail4("program rounds " + p.id);
        prev = r[1];
      }
    }
    if (p.example) {
      if (p.certified) fail4("example cannot be certified " + p.id);
    } else if (!isSource(p.source) || !isDay(p.checkedAt)) fail4("real program needs a source " + p.id);
    if (!p.example && !isDay(p.postedAt)) fail4("real program needs postedAt " + p.id);
    if (p.example && p.postedAt !== void 0) fail4("example program has postedAt " + p.id);
    if (!seenFinance.has(p.visa + "/" + p.region)) fail4("no finance rule for " + p.id);
  }
  return true;
}
function staleItems(rules, programs, now = /* @__PURE__ */ new Date(), days = 90) {
  const t2 = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const old = (d) => (t2 - Date.parse(d + "T00:00:00Z")) / 864e5 > days;
  return [
    ...rules.filter((r) => old(r.checkedAt)).map((r) => ({ type: "rule", id: r.id, checkedAt: r.checkedAt })),
    ...programs.filter((p) => !p.example && old(p.checkedAt)).map((p) => ({ type: "program", id: p.id, checkedAt: p.checkedAt }))
  ];
}
function rulesAt(rules, now = /* @__PURE__ */ new Date(), days = 90) {
  const old = new Set(staleItems(rules, [], now, days).map((x) => x.id));
  return rules.map((r) => old.has(r.id) ? { ...r, stale: true } : r);
}
function programsFor(programs, publicWeb) {
  const real = programs.filter((p) => !p.example);
  return real.length ? real : publicWeb ? [] : [...programs];
}
function applyWindow(program, now = /* @__PURE__ */ new Date()) {
  const rounds = Array.isArray(program.applyRounds) ? program.applyRounds : [[program.applyOpens ?? null, program.applyCloses ?? null]];
  const at = (w, i) => rounds.length > 1 ? { ...w, round: i + 1, nextOpens: isDay(rounds[i + 1]?.[0]) ? rounds[i + 1][0] : null } : w;
  let sawClose = false;
  for (const [i, [opens2, closes]] of rounds.entries()) {
    const toOpen = daysUntil(opens2, now);
    if (toOpen !== null && toOpen > 0) return at({ state: "before", days: toOpen }, i);
    const toClose = daysUntil(closes, now);
    if (toClose !== null) return at({ state: "open", days: toClose }, i);
    if (toOpen === 0) return at({ state: "open", days: null }, i);
    if (isDay(closes)) sawClose = true;
  }
  return { state: sawClose ? "closed" : "unknown", days: null };
}
function daysUntil(dateText, now = /* @__PURE__ */ new Date()) {
  if (!isDay(dateText)) return null;
  const t2 = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const todayKst = Math.floor((t2 + 9 * 36e5) / 864e5);
  const d = Date.parse(dateText + "T00:00:00Z") / 864e5 - todayKst;
  return d >= 0 ? d : null;
}
validateStudyData(RULES, PROGRAMS);

// experiences/path-app/study-profile.mjs
var STUDY_KEY = "synk-path-study-v1";
var STUDY_VERSION = 1;
var isObj4 = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
var currentProfile = (raw) => isObj4(raw) && raw.v === STUDY_VERSION;
var intIn2 = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
var cleanDate = (d) => isObj4(d) && typeof d.id === "string" && DATE_ID_RE.test(d.id) && isDay(d.start) && isDay(d.end) && d.end >= d.start ? { id: d.id, start: d.start, end: d.end } : null;
var GUEST_OWNER = "guest";
var OWNER_RE = /^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/;
var ownerOf = (v) => typeof v === "string" && OWNER_RE.test(v) ? v : null;
function createProfile() {
  return { v: STUDY_VERSION, topik: null, gradePct: null, fundsWon: null, education: null, compare: [], dates: [], channelsOff: [], target: null, docs: [] };
}
function profileTarget(raw) {
  return currentProfile(raw) && typeof raw.target === "string" && ID_RE2.test(raw.target) ? raw.target : null;
}
function profileDocumentMarks(raw, checklist) {
  const marks = /* @__PURE__ */ new Map();
  if (!currentProfile(raw) || !Array.isArray(raw.docs) || !raw.docs.length) return marks;
  const wanted = checklist && new Set(checklist.map((doc2) => doc2.id));
  const oversized = raw.docs.length > MAX_DOCS;
  for (const doc2 of raw.docs) {
    if (!isObj4(doc2) || !oversized && wanted && !wanted.has(doc2.id) || marks.has(doc2.id)) continue;
    if (typeof doc2.id !== "string" || !ID_RE2.test(doc2.id) || !isStamp(doc2.doneAt)) continue;
    marks.set(doc2.id, doc2.doneAt);
    if (marks.size === MAX_DOCS) break;
  }
  if (oversized && wanted) {
    for (const id of marks.keys()) if (!wanted.has(id)) marks.delete(id);
  }
  return marks;
}
function normalizeProfile(raw) {
  const out = createProfile();
  if (!currentProfile(raw)) return out;
  if (intIn2(raw.topik, 0, MAX_TOPIK)) out.topik = raw.topik;
  if (intIn2(raw.gradePct, 0, 100)) out.gradePct = raw.gradePct;
  if (intIn2(raw.fundsWon, 0, MAX_FUNDS_WON)) out.fundsWon = raw.fundsWon;
  if (EDUCATION_IDS.includes(raw.education)) out.education = raw.education;
  if (Array.isArray(raw.compare)) for (const id of raw.compare) {
    if (typeof id === "string" && ID_RE2.test(id) && !out.compare.includes(id) && out.compare.length < MAX_COMPARE) out.compare.push(id);
  }
  if (Array.isArray(raw.dates)) for (const d of raw.dates) {
    const c = cleanDate(d);
    if (c && !out.dates.some((x) => x.id === c.id) && out.dates.length < MAX_DATES) out.dates.push(c);
  }
  if (Array.isArray(raw.channelsOff)) for (const id of raw.channelsOff) {
    if (typeof id === "string" && ID_RE2.test(id) && !out.channelsOff.includes(id) && out.channelsOff.length < MAX_CHANNELS_OFF) out.channelsOff.push(id);
  }
  out.target = profileTarget(raw);
  out.docs = Array.from(profileDocumentMarks(raw), ([id, doneAt]) => ({ id, doneAt }));
  return out;
}
function setField(profile2, key, value2) {
  const p = normalizeProfile(profile2);
  if (key === "topik") {
    if (!(value2 === null || intIn2(value2, 0, MAX_TOPIK))) throw new RangeError("topik");
    p.topik = value2;
  } else if (key === "gradePct") {
    if (!(value2 === null || intIn2(value2, 0, 100))) throw new RangeError("gradePct");
    p.gradePct = value2;
  } else if (key === "fundsWon") {
    if (!(value2 === null || intIn2(value2, 0, MAX_FUNDS_WON))) throw new RangeError("fundsWon");
    p.fundsWon = value2;
  } else if (key === "education") {
    if (!(value2 === null || EDUCATION_IDS.includes(value2))) throw new RangeError("education");
    p.education = value2;
  } else throw new RangeError("field");
  return p;
}
function toggleCompare(profile2, id, knownIds) {
  const p = normalizeProfile(profile2);
  if (typeof id !== "string" || !ID_RE2.test(id) || knownIds && !knownIds.includes(id)) return p;
  const i = p.compare.indexOf(id);
  if (i >= 0) p.compare.splice(i, 1);
  else if (p.compare.length < MAX_COMPARE) p.compare.push(id);
  return p;
}
function addDate(profile2, entry) {
  const p = normalizeProfile(profile2), c = cleanDate(entry);
  if (!c) throw new RangeError("date");
  if (p.dates.some((x) => x.id === c.id)) return { profile: p, added: false, full: false };
  if (p.dates.length >= MAX_DATES) return { profile: p, added: false, full: true };
  p.dates.push(c);
  return { profile: p, added: true, full: false };
}
function removeDate(profile2, id) {
  const p = normalizeProfile(profile2);
  p.dates = p.dates.filter((x) => x.id !== id);
  return p;
}
function confirmDate(profile2, entry) {
  const p = normalizeProfile(profile2), c = cleanDate(entry);
  if (!c) throw new RangeError("date");
  p.dates = p.dates.map((x) => x.id === c.id ? c : x);
  return p;
}
function keepDates(profile2, keep) {
  const p = normalizeProfile(profile2);
  p.dates = p.dates.filter((x) => keep.includes(x.id));
  return p;
}
function toggleChannel(profile2, id) {
  const p = normalizeProfile(profile2);
  if (typeof id !== "string" || !ID_RE2.test(id)) return p;
  if (p.channelsOff.includes(id)) p.channelsOff = p.channelsOff.filter((x) => x !== id);
  else if (p.channelsOff.length < MAX_CHANNELS_OFF) p.channelsOff.push(id);
  return p;
}
function setTarget(profile2, id, keep = null) {
  const p = normalizeProfile(profile2);
  if (id === null) {
    p.target = null;
    return { profile: p, dropped: 0 };
  }
  if (typeof id !== "string" || !ID_RE2.test(id)) throw new RangeError("target");
  let dropped = 0;
  if (p.target !== id && Array.isArray(keep)) {
    const before = p.docs.length;
    p.docs = p.docs.filter((d) => keep.includes(d.id));
    dropped = before - p.docs.length;
  }
  p.target = id;
  return { profile: p, dropped };
}
function toggleDoc(profile2, id, now = /* @__PURE__ */ new Date()) {
  const p = normalizeProfile(profile2);
  if (typeof id !== "string" || !ID_RE2.test(id)) throw new RangeError("doc");
  if (p.docs.some((d) => d.id === id)) {
    p.docs = p.docs.filter((d) => d.id !== id);
    return { profile: p, on: false, full: false };
  }
  if (p.docs.length >= MAX_DOCS) return { profile: p, on: false, full: true };
  const at = (now instanceof Date ? now : new Date(now)).toISOString();
  p.docs.push({ id, doneAt: at });
  return { profile: p, on: true, full: false };
}
function isEmptyProfile(profile2) {
  const p = normalizeProfile(profile2);
  return p.topik === null && p.gradePct === null && p.fundsWon === null && p.education === null;
}
function parseWhole(text2, min, max) {
  const s = String(text2 ?? "").replace(/[\s,]/g, "");
  if (s === "") return null;
  if (!/^\d{1,12}$/.test(s)) return void 0;
  const n = Number(s);
  return n >= min && n <= max ? n : void 0;
}
function createProfileStore(storage) {
  let profile2 = createProfile(), persisted = true, owner = GUEST_OWNER;
  try {
    const raw = storage.getItem(STUDY_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      profile2 = normalizeProfile(saved);
      const o = saved && typeof saved === "object" ? ownerOf(saved.owner) : null;
      if (o) owner = o;
      else profile2 = createProfile();
    }
  } catch {
    persisted = false;
  }
  const hasData = () => !isEmptyProfile(profile2) || profile2.compare.length > 0 || profile2.dates.length > 0 || profile2.channelsOff.length > 0 || profile2.target !== null || profile2.docs.length > 0;
  const write = () => {
    try {
      const raw = JSON.stringify({ ...profile2, owner });
      storage.setItem(STUDY_KEY, raw);
      persisted = storage.getItem(STUDY_KEY) === raw;
    } catch {
      persisted = false;
    }
    return persisted;
  };
  return {
    get: () => normalizeProfile(profile2),
    persisted: () => persisted,
    owner: () => owner,
    set(next) {
      profile2 = normalizeProfile(next);
      write();
      return profile2;
    },
    /** 주인을 바꾼다(손님이 넣은 조건을 로그인한 계정이 이어받을 때). 넣은 것이 없으면 저장소를 건드리지 않는다. */
    setOwner(next) {
      const o = ownerOf(next);
      if (!o || o === owner) return;
      owner = o;
      if (hasData()) write();
    },
    clear() {
      profile2 = createProfile();
      owner = GUEST_OWNER;
      try {
        storage.removeItem(STUDY_KEY);
        persisted = storage.getItem(STUDY_KEY) === null;
      } catch {
        persisted = false;
      }
      return persisted;
    }
  };
}

// experiences/path-app/study-account.mjs
var STUDY_OPERATIONS = Object.freeze({ load: "pathLoad", save: "pathSave", delete: "pathDelete" });
var STUDY_CACHE_PREFIX = "synk-path-study-account:";
var PAUSE_CODES = /* @__PURE__ */ new Set(["PATH_STUDY_UNAVAILABLE", "INVALID_ACTION", "INVALID_QUERY", "NETWORK", "ACCOUNT_UNAVAILABLE", "OFFLINE"]);
var clone2 = (v) => v == null ? null : JSON.parse(JSON.stringify(v));
var stamp = (d) => (d instanceof Date ? d : new Date(d)).toISOString();
function createStudyAccount({ request, storage = globalThis.sessionStorage, onChange = () => {
}, syncFactory = createDocumentSync, now = () => /* @__PURE__ */ new Date() } = {}) {
  if (typeof request !== "function") throw new TypeError("PATH study request required");
  let sync = null, accountId = null, epoch = 0;
  let doc2 = null, phase = "closed", status = { status: "closed", pending: false, error: null, localDrafts: [] };
  let lastOp = null, deletedElsewhere = false, reapplying = false, preferLocal = false, cleanAfterSave = false, sendFailed = false;
  let orphan = null;
  const SELF_HEALING = /* @__PURE__ */ new Set(["REVISION_CONFLICT", "PATH_STUDY_CONSENT_STALE"]);
  const emit = () => {
    try {
      onChange(snapshot());
    } catch {
    }
  };
  function snapshot() {
    return Object.freeze({
      phase,
      profile: phase === "consented" && doc2?.consent ? clone2(doc2.profile) : null,
      consent: doc2?.consent ? clone2(doc2.consent) : null,
      pending: status.pending === true,
      error: status.error ? { code: status.error.code || "PATH_STUDY_ERROR" } : null,
      localDrafts: Array.isArray(status.localDrafts) ? clone2(status.localDrafts) : [],
      deletedElsewhere,
      // 한 번 보내지 못했으면 그 변경이 계정에 닿을 때까지 켜 둔다(끊긴 채 이어 눌러도 알림이 깜빡이지 않게).
      sendFailed: sendFailed && status.pending === true
    });
  }
  const phaseFor = () => {
    const st = status.status, code = status.error?.code;
    if (!accountId) return "closed";
    if (st === "local-conflict") return "choose";
    if (doc2?.consent) return "consented";
    if (code && PAUSE_CODES.has(code)) return "paused";
    if (["error", "storage-error"].includes(st) || code && !Number.isSafeInteger(status.revision)) return "error";
    if (!Number.isSafeInteger(status.revision)) return "loading";
    return "none";
  };
  const transport = (operation, values) => request(operation, values || {});
  function wipe(id) {
    if (!id || !storage) return;
    const head3 = STUDY_CACHE_PREFIX + encodeURIComponent(id), keys = [];
    try {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k === head3 || typeof k === "string" && k.startsWith(head3 + ":")) keys.push(k);
      }
      for (const k of keys) storage.removeItem(k);
    } catch {
    }
  }
  function ensureSync() {
    if (sync) return sync;
    sync = syncFactory({
      transport,
      storage,
      onState: (state2) => {
        doc2 = state2 ? clone2(state2) : null;
        phase = phaseFor();
        emit();
      },
      onStatus: (next) => {
        if (!next) return;
        status = { status: next.status || "idle", revision: Number.isSafeInteger(next.revision) ? next.revision : null, pending: next.pending === true, error: next.error || null, localDrafts: next.localDrafts || [] };
        const code = next.error?.code;
        if (next.pending !== true) sendFailed = false;
        else if (code && !SELF_HEALING.has(code)) sendFailed = true;
        if (next.status === "synced" && next.pending !== true && !reapplying) lastOp = null;
        if (cleanAfterSave && next.status === "synced" && next.pending !== true) {
          cleanAfterSave = false;
          const my = epoch;
          setTimeout(() => {
            if (my === epoch && !status.pending) {
              try {
                sync.clearLocalRecords?.();
              } catch {
              }
            }
          }, 0);
        }
        if (next.status === "conflict" && !reapplying) void recoverConflict();
        else if (code === "PATH_STUDY_CONSENT_STALE") void recoverStale();
        phase = phaseFor();
        emit();
      },
      onSaved: () => {
      },
      onRemoved: () => {
      },
      validateState: (raw) => validateStudyDocument(raw, { allowEmpty: true }),
      emptyState: () => emptyStudyDocument(),
      scope: "synk-path",
      resource: STUDY_RESOURCE,
      cachePrefix: STUDY_CACHE_PREFIX,
      operations: STUDY_OPERATIONS
    });
    return sync;
  }
  async function recoverConflict() {
    const my = epoch, pendingOp = lastOp;
    reapplying = true;
    try {
      if (preferLocal) {
        preferLocal = false;
        if (await sync.resolveLocal()) cleanAfterSave = true;
        return;
      }
      if (!await sync.resolveRemote() || my !== epoch) return;
      if (!doc2?.consent) {
        deletedElsewhere = true;
        orphan = lastOp || pendingOp;
        lastOp = null;
        preferLocal = false;
        try {
          sync.clearLocalRecords?.();
        } catch {
        }
        phase = phaseFor();
        emit();
        return;
      }
      if (lastOp) {
        const op = lastOp;
        lastOp = null;
        const next = createStudyDocument(op(clone2(doc2.profile)), doc2.consent);
        if (sync.change(next)) {
          doc2 = next;
          cleanAfterSave = true;
          emit();
        }
      }
    } catch {
    } finally {
      reapplying = false;
    }
  }
  async function recoverStale() {
    const my = epoch, pendingOp = lastOp;
    try {
      if (!await sync.resolveRemote() || my !== epoch) return;
      if (!doc2?.consent) {
        deletedElsewhere = true;
        orphan = lastOp || pendingOp;
        lastOp = null;
        try {
          sync.clearLocalRecords?.();
        } catch {
        }
      }
      phase = phaseFor();
      emit();
    } catch {
    }
  }
  async function open(id) {
    close();
    accountId = id;
    epoch++;
    deletedElsewhere = false;
    lastOp = null;
    orphan = null;
    doc2 = null;
    phase = "loading";
    emit();
    const my = epoch;
    try {
      await ensureSync().open(id);
      if (my !== epoch) return false;
      const drafts = status.localDrafts || [];
      if (status.status === "local-conflict" && drafts.length === 1 && drafts[0]?.baseRevision != null && drafts[0].baseRevision === status.revision) await sync.selectLocalDraft(drafts[0].id);
    } catch (error) {
      if (my === epoch) {
        status = { ...status, error: { code: error?.code || "NETWORK" } };
      }
    }
    if (my === epoch) {
      phase = phaseFor();
      emit();
    }
    return phase === "consented" || phase === "none";
  }
  function close() {
    epoch++;
    try {
      sync?.close();
    } catch {
    }
    accountId = null;
    doc2 = null;
    lastOp = null;
    orphan = null;
    preferLocal = false;
    cleanAfterSave = false;
    sendFailed = false;
    phase = "closed";
    status = { status: "closed", revision: null, pending: false, error: null, localDrafts: [] };
  }
  function write(nextProfile, op = null) {
    if (phase !== "consented" || !sync) throw Object.assign(new Error("PATH_STUDY_NOT_CONSENTED"), { code: "PATH_STUDY_NOT_CONSENTED" });
    const next = createStudyDocument(nextProfile, doc2.consent);
    const prev = lastOp;
    lastOp = typeof op === "function" ? prev && status.pending ? (p) => op(prev(p)) : op : null;
    const changed = sync.change(next);
    if (changed) {
      doc2 = next;
      emit();
    }
    return changed;
  }
  async function give({ profile: profile2, minor, lang }) {
    if (!sync || !accountId) return false;
    if (phase !== "none" || !Number.isSafeInteger(status.revision)) {
      try {
        await sync.refresh();
      } catch {
      }
      phase = phaseFor();
      emit();
      if (phase === "consented") return "exists";
      if (phase !== "none" || !Number.isSafeInteger(status.revision)) return false;
    }
    const consent = { v: CONSENT_VERSION, at: stamp(now()), minor: minor === true, guardian: minor === true, lang, base: status.revision };
    const next = createStudyDocument(profile2, consent);
    deletedElsewhere = false;
    orphan = null;
    const id = accountId, my = epoch;
    sync.change(next);
    doc2 = next;
    phase = phaseFor();
    emit();
    let ok = false;
    try {
      ok = await sync.flush() === true && !status.pending;
    } catch {
      ok = false;
    }
    if (my !== epoch) return false;
    if (!ok) {
      close();
      wipe(id);
      await open(id);
      return accountId === id && phase === "consented" ? "exists" : false;
    }
    phase = phaseFor();
    emit();
    return true;
  }
  async function remove() {
    if (!sync || !accountId) return false;
    const my = epoch, id = accountId, same2 = () => my === epoch && accountId === id;
    let ok = false;
    try {
      ok = await sync.remove();
    } catch {
      ok = false;
    }
    if (!same2()) return false;
    if (!ok) {
      try {
        ok = await sync.resolveRemote() === true && same2() && Number.isSafeInteger(status.revision) && !doc2?.consent;
      } catch {
        ok = false;
      }
    }
    if (!same2()) return false;
    if (ok) {
      lastOp = null;
      try {
        sync.clearLocalRecords?.();
      } catch {
      }
    }
    phase = phaseFor();
    emit();
    return ok;
  }
  const pickDraft = async (id) => {
    if (!sync) return false;
    preferLocal = true;
    const ok = await sync.selectLocalDraft(id);
    if (!ok) preferLocal = false;
    return ok;
  };
  const useAccount = async () => {
    preferLocal = false;
    if (!sync) return false;
    const my = epoch, ok = await sync.resolveRemote();
    if (ok === true && my === epoch) setTimeout(() => {
      if (my === epoch && !status.pending) {
        try {
          sync.clearLocalRecords?.();
        } catch {
        }
      }
    }, 0);
    return ok;
  };
  const retry = () => sync && accountId ? status.pending ? sync.flush() : sync.refresh() : Promise.resolve(false);
  const clearNotice = () => {
    deletedElsewhere = false;
    emit();
  };
  const takeOrphan = () => {
    const op = orphan;
    orphan = null;
    return op;
  };
  const discardLocal = (id = accountId) => {
    if (!id) return;
    if (accountId === id) close();
    wipe(id);
    emit();
  };
  return Object.freeze({ open, close, snapshot, write, give, remove, pickDraft, useAccount, retry, clearNotice, discardLocal, takeOrphan });
}

// experiences/path-app/consent-ui.mjs
var esc3 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var svg = (p) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
var ON = svg('<path d="m5 10.4 3.2 3.1L15 6.6"/>');
var BACK = svg('<path d="M12.5 4.5 7 10l5.5 5.5"/>');
var PRIVACY_URL = "https://synk.im/privacy/#synk-id";
var ITEMS = [
  [
    "what",
    "저장하는 것",
    "What is saved",
    "Хадгалах зүйл",
    "한국어 급수, 고등학교 성적(백분위), 준비한 돈, 학력, 비교에 담은 과정, 내 길에 넣은 날, 끈 채널, 고른 과정, 「준비했어요」 표시",
    "Korean level, high school grades (percentile), money you have prepared, education, programs in compare, dates added to My path, channels you turned off, the program you picked, and your “Ready” marks",
    "Солонгос хэлний түвшин, ахлах сургуулийн дүн (хувиар), бэлтгэсэн мөнгө, боловсрол, харьцуулахаар нэмсэн хөтөлбөр, «Миний зам»-д нэмсэн өдрүүд, унтраасан суваг, сонгосон хөтөлбөр, «Бэлэн болсон» тэмдэг"
  ],
  [
    "why",
    "쓰는 곳",
    "What it is for",
    "Хэрэглэх зорилго",
    "내 길과 대학 맞춤을 다른 기기에서도 이어서 보여 줘요. 나만 봐요. 지금은 담당자가 보지 않아요.",
    "To show My path and school matches on your other devices too. Only you can see it. No staff member sees it for now.",
    "«Миний зам» болон их сургуулийн тохируулгыг өөр төхөөрөмж дээр ч үргэлжлүүлэн харуулна. Зөвхөн та харна. Одоогоор ажилтан харахгүй."
  ],
  [
    "where",
    "저장하는 곳",
    "Where it is stored",
    "Хадгалах газар",
    "SYNK 계정 데이터베이스(Supabase, Inc.)의 싱가포르 서버예요. 정보가 몽골 밖으로 옮겨져요. 바꿀 때마다 암호화된 연결로 보내요.",
    "Servers in Singapore for the SYNK account database (Supabase, Inc.). Your information leaves Mongolia. Each change is sent over an encrypted connection.",
    "SYNK бүртгэлийн мэдээллийн сангийн (Supabase, Inc.) Сингапур дахь сервер. Мэдээллийг Монголоос гадагш дамжуулна. Өөрчлөх бүрд шифрлэгдсэн холболтоор илгээнэ."
  ],
  [
    "keep",
    "보관",
    "How long",
    "Хадгалах хугацаа",
    "내가 지우거나 계정을 삭제할 때까지 보관해요. 내 정보에서 언제든 지울 수 있고, 지우면 동의를 거두는 것이에요.",
    "Until you delete it or delete your account. You can delete it at any time on the Profile page, and deleting it withdraws your consent.",
    "Та өөрөө устгах эсвэл бүртгэлээ устгах хүртэл хадгална. «Миний мэдээлэл» хэсгээс хүссэн үедээ устгаж болно. Устгавал зөвшөөрлөө цуцалсан гэсэн үг."
  ],
  [
    "no",
    "거부",
    "Saying no",
    "Татгалзах",
    "저장하지 않아도 돼요. 그러면 지금처럼 이 탭에만 두고, 탭을 닫으면 사라져요.",
    "You do not have to save it. Then it stays in this tab only, as now, and disappears when you close the tab.",
    "Хадгалахгүй байж болно. Тэгвэл одоогийнх шиг зөвхөн энэ табд үлдэж, табыг хаахад устна."
  ],
  ["ask", "문의", "Questions", "Холбоо барих", "SYNK · hello@synk.im", "SYNK · hello@synk.im", "SYNK · hello@synk.im"]
];
var MINOR_NOTE = [
  "만 18세 미만이면 보호자가 이 내용을 함께 읽고 동의해야 해요. SYNK는 보호자를 따로 확인하지 않아요.",
  "If you are under 18, a parent or guardian must read this with you and agree. SYNK does not check this separately.",
  "Хэрэв 18 нас хүрээгүй бол асран хамгаалагч тань энэ мэдээллийг хамт уншиж, зөвшөөрөх ёстой. SYNK асран хамгаалагчийг тусад нь шалгахгүй."
];
function renderStudyConsent(view) {
  const en = view.lang === "en", L7 = (ko, e) => en ? e : ko;
  const minor = view.minor === true || view.minor === false ? view.minor : null, guardian = view.guardian === true;
  const ready = minor === false || minor === true && guardian;
  const rows = ITEMS.map(([id, hk, he, , tk, te]) => `<div class="sx-consent-row"><dt>${esc3(en ? he : hk)}</dt><dd>${esc3(en ? te : tk)}${id === "ask" ? ` · <a href="${PRIVACY_URL}" target="_blank" rel="noopener noreferrer">${L7("개인정보처리방침", "Privacy policy")}<span class="sr-only"> (${L7("새 탭에서 열림", "opens in new tab")})</span></a>` : ""}</dd></div>`).join("");
  const mn = `<details class="sx-past sx-consent-mn" lang="mn" data-fold="consent-mn"><summary>Монгол хэлээр унших</summary><h2 class="sx-h">Миний нөхцөлийг бүртгэлдээ хадгалах уу?</h2><dl class="sx-consent">${ITEMS.map(([, , , hm, , , tm]) => `<div class="sx-consent-row"><dt>${esc3(hm)}</dt><dd>${esc3(tm)}</dd></div>`).join("")}</dl><p class="sx-fine">${esc3(MINOR_NOTE[2])}</p></details>`;
  const age = (id, ko, e, mnText) => `<button type="button" class="sx-btn2 sx-consent-age" aria-pressed="${id === "minor" === minor && minor !== null}" data-action="consentAge" data-id="${id}"><span class="sx-consent-main"><span class="sx-on">${ON}</span>${esc3(L7(ko, e))}</span><small lang="mn">${esc3(mnText)}</small></button>`;
  const guardianBox = minor === true ? `<button type="button" class="sx-consent-guardian" role="checkbox" aria-checked="${guardian}" data-action="consentGuardian"><span class="sx-consent-box">${ON}</span><span class="sx-consent-text"><span>${esc3(L7("보호자가 이 내용을 함께 읽고 동의했어요", "A parent or guardian read this with me and agreed"))}</span><small lang="mn">Асран хамгаалагч маань энэ мэдээллийг хамт уншиж, зөвшөөрсөн</small></span></button>` : "";
  const error = view.error ? `<p class="sx-store is-warn" role="alert">${esc3(view.error)}</p>` : "";
  const why = minor === null ? [L7("나이를 고르면 저장할 수 있어요.", "Choose your age to save."), "Насаа сонговол хадгалах боломжтой."] : minor === true && !guardian ? [L7("보호자 확인을 누르면 저장할 수 있어요.", "Tick the guardian check to save."), "Асран хамгаалагчийн зөвшөөрлийн нүдийг чагталбал хадгалах боломжтой."] : null;
  const whyLine = why ? `<p class="sx-fine sx-consent-why" id="sx-consent-why">${esc3(why[0])} <span lang="mn">${esc3(why[1])}</span></p>` : "";
  return `<div class="sx">
<button type="button" class="sx-back" data-action="consentRefuse">${BACK}${L7("돌아가기", "Back")}</button>
<header class="sx-head"><p class="sx-kicker">${L7("계정에 저장", "Save to account")}</p><h1 class="sx-title page-title" tabindex="-1">${L7("내 조건을 계정에 저장할까요?", "Save your conditions to your account?")}</h1></header>
<dl class="sx-consent">${rows}</dl>
${mn}
<fieldset class="sx-consent-ages"><legend class="sx-h">${L7("나이", "Age")}</legend><p class="sx-fine">${esc3(L7(MINOR_NOTE[0], MINOR_NOTE[1]))}</p><div class="sx-row2">${age("adult", "만 18세 이상이에요", "I am 18 or older", "Би 18 нас хүрсэн")}${age("minor", "만 18세 미만이에요", "I am under 18", "Би 18 нас хүрээгүй")}</div>${guardianBox}</fieldset>
${error}
${whyLine}
<div class="sx-row2 sx-consent-actions"><button type="button" class="sx-cta" data-action="consentSave"${why ? ' aria-describedby="sx-consent-why"' : ""}${ready && !view.busy ? "" : ' disabled aria-disabled="true"'}><span class="sx-consent-main">${view.busy ? L7("저장하는 중…", "Saving…") : L7("계정에 저장", "Save to account")}</span><small lang="mn">Бүртгэлдээ хадгалах</small></button><button type="button" class="sx-btn2 line" data-action="consentRefuse"><span class="sx-consent-main">${L7("이 탭에만 두기", "Keep in this tab only")}</span><small lang="mn">Зөвхөн энэ табд үлдээх</small></button></div>
</div>`;
}
function renderStudyNotices(view) {
  const en = view.lang === "en", L7 = (ko, e) => en ? e : ko;
  const out = [];
  if (view.blocked) out.push(`<div class="notice error" role="alert"><p>${L7("계정에 저장한 조건을 지금 불러오지 못했어요. 연결을 확인하고 「다시 시도」를 눌러 주세요. 그동안은 조건을 고칠 수 없어요.", "Your saved conditions could not be loaded right now. Check your connection and press Retry. Until then, conditions cannot be changed.")}</p><div class="actions"><button type="button" class="secondary" data-action="studyAccountRetry">${L7("다시 시도", "Retry")}</button></div></div>`);
  if (view.drafts) out.push(`<div class="notice" role="status"><p>${L7("이 탭에 계정에 올라가지 않은 조건 변경이 남아 있는데, 그사이 계정 쪽도 바뀌었어요. 어느 쪽을 쓸까요?", "This tab has condition changes that never reached your account, and your account changed in the meantime. Which should we use?")}</p><div class="actions"><button type="button" class="secondary" data-action="studyDraftAccount">${L7("계정 것 쓰기", "Use the account")}</button><button type="button" class="secondary" data-action="studyDraftPick">${L7("남은 변경 쓰기", "Use the unsent changes")}</button></div></div>`);
  if (view.choice) out.push(`<div class="notice" role="status"><p>${L7("이 탭에서 넣은 조건이 계정에 저장된 것과 달라요. 어느 쪽을 쓸까요?", "The conditions in this tab differ from the ones saved to your account. Which should we use?")}</p><div class="actions"><button type="button" class="secondary" data-action="studyUseAccount">${L7("계정 것 쓰기", "Use the account")}</button><button type="button" class="secondary" data-action="studyUseTab">${L7("이 탭 것으로 바꾸기", "Replace with this tab")}</button></div></div>`);
  if (view.deleted) out.push(`<div class="notice" role="status"><p>${L7("계정의 유학 준비 자료가 다른 곳에서 지워졌어요. 이제 넣는 조건은 이 탭에만 남아요.", "Your study data was deleted from your account elsewhere. Conditions you add now stay in this tab only.")}</p><div class="actions"><button type="button" class="secondary" data-action="studyNoticeClose">${L7("알겠어요", "OK")}</button></div></div>`);
  if (view.ask) out.push(`<div class="notice" role="status"><p>${L7("이 조건을 계정에 저장하면 다른 기기에서도 이어서 볼 수 있어요. 저장하기 전에 무엇을 어디에 두는지 읽어 주세요.", "If you save these conditions to your account, you can continue on other devices. Before saving, please read what is stored and where.")}</p><div class="actions"><button type="button" class="secondary" data-action="studyConsentOpen">${L7("읽고 정하기", "Read and decide")}</button><button type="button" class="secondary" data-action="consentRefuse">${L7("이 탭에만 두기", "Keep in this tab only")}</button></div></div>`);
  if (view.pending) out.push(`<div class="notice" role="status"><p>${L7("아직 계정에 올라가지 않은 변경이 있어요. 연결이 돌아오면 다시 보내요.", "Some changes are not in your account yet. They are sent again when your connection is back.")}</p><div class="actions"><button type="button" class="secondary" data-action="studyAccountRetry">${L7("지금 다시 보내기", "Send again now")}</button></div></div>`);
  return out.join("");
}
var NETWORK_CODES = /* @__PURE__ */ new Set(["NETWORK", "OFFLINE", "ACCOUNT_UNAVAILABLE"]);
function renderStudyAccountSettings(view) {
  const en = view.lang === "en", L7 = (ko, e) => en ? e : ko;
  const box = (body) => `<section class="settings-group"><h2>${L7("유학 준비 자료", "Study data")}</h2>${body}</section>`;
  const retry = `<button type="button" class="btn-line" data-action="studyAccountRetry">${L7("다시 시도", "Retry")}</button>`;
  if (view.phase === "consented") {
    const when = view.consent?.at ? new Date(view.consent.at) : null;
    const at = when && !Number.isNaN(when.getTime()) ? `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, "0")}-${String(when.getDate()).padStart(2, "0")}` : "";
    return box(`<p>${L7(`「내 조건」 · 「다가오는 날」 · 고른 과정 · 서류 표시를 계정에 저장하고 있어요(동의 ${esc3(at)}). 다른 기기에서도 보여요.`, `Your conditions, upcoming dates, the program you picked and your marks are saved to your account (consent ${esc3(at)}). They show on your other devices too.`)}</p><button type="button" class="btn-line danger" data-action="studyAccountDelete">${L7("계정의 유학 준비 자료 지우기", "Delete study data from account")}</button>`);
  }
  if (view.phase === "choose") return box(`<p>${L7("이 탭에 계정에 올라가지 않은 조건 변경이 남아 있어요. 고르기 전에는 조건을 고칠 수 없어요.", "This tab has condition changes that never reached your account. You cannot change conditions until you choose.")}</p><div class="actions"><button type="button" class="btn-line" data-action="studyDraftAccount">${L7("계정 것 쓰기", "Use the account")}</button><button type="button" class="btn-line" data-action="studyDraftPick">${L7("남은 변경 쓰기", "Use the unsent changes")}</button></div>`);
  if (view.store === "wait") return box(`<p class="meta">${L7("계정에 저장한 조건을 불러오는 중이에요.", "Loading the conditions saved to your account.")}</p>`);
  if (view.store === "blocked") return box(`<p>${L7("계정에 저장한 조건을 지금 불러오지 못했어요. 그동안은 조건을 고칠 수 없어요.", "Your saved conditions could not be loaded right now. Until then, conditions cannot be changed.")}</p>${retry}`);
  if (view.phase === "none") return box(`<p>${L7("계정에 저장하면 다른 기기에서도 이어서 볼 수 있어요.", "Save them to your account to continue on other devices.")}</p><button type="button" class="btn-line" data-action="studyConsentOpen">${L7("계정에 저장하기", "Save to account")}</button>`);
  if (view.phase === "paused" && NETWORK_CODES.has(view.errorCode)) return box(`<p>${L7("계정에 연결하지 못했어요. 연결을 확인하고 다시 시도해 주세요.", "Could not reach your account. Check your connection and try again.")}</p>${retry}`);
  if (view.phase === "paused") return "";
  if (view.phase === "error") return box(`<p>${L7("계정 상태를 확인하지 못했어요.", "Could not check your account.")}</p>${retry}`);
  return "";
}

// experiences/path-app/docs-data.mjs
var L3 = (ko, en) => Object.freeze({ ko, en });
var freeze = (o) => Object.freeze(o);
var DOC_STAGES = Object.freeze(["apply", "admitted", "visa"]);
var KVAC_D22 = freeze({ title: L3("KVAC 몽골 「유학(D-2-1~D-2-4)」 서류 목록", "KVAC Mongolia student visa (D-2) document list"), url: "https://www.visaforkorea.mn/ko/study-visa-d-2-1d-2-4" });
var KVAC_D42 = freeze({ title: L3("KVAC 몽골 「한국어연수(D-4-1)」 서류 목록", "KVAC Mongolia language trainee visa (D-4-1) document list"), url: "https://www.visaforkorea.mn/ko/korean-language-trainee-d-4-1" });
var doc = (id, stage, name, extra = {}) => freeze({ id, stage, name, from: null, when: null, note: null, unclear: null, only: null, ...extra });
var only = (ko, en) => freeze({ cond: L3(ko, en) });
var JBNU_UG = freeze({
  source: freeze({ title: L3("전북대학교 2027학년도 전기 학부 외국인특별전형 모집요강", "Jeonbuk National University, Spring 2027 undergraduate international admissions guide"), url: "https://ioffice.jbnu.ac.kr/bbs/ioffice/5310/401304/artclView.do" }),
  id: "docs-jbnu-ug",
  intake: "2027-spring",
  checkedAt: "2026-12-03",
  term: L3("2027학년도 전기 요강 기준", "Based on the Spring 2027 guide"),
  ask: L3("전북대 국제협력과(admissionu@jbnu.ac.kr, 요강 15쪽)", "JBNU Office of International Affairs (admissionu@jbnu.ac.kr, guide p. 15)"),
  // 공개허용: 대학이 공개 요강에 적은 입학 업무 연락처
  how: L3("UWAY에서 온라인으로 접수하고(성적증명서와 사진 파일을 올려요), 서류는 우편이나 방문으로 국제협력과에 내요. 전형료는 80,000원이에요.", "Apply online on UWAY (you upload your transcript and photo), then send the documents to the Office of International Affairs by post or in person. The application fee is ₩80,000."),
  rules: [
    L3("원본을 내는 것이 원칙이에요. 원본을 다시 받을 수 없으면 발급기관의 원본대조필 사본이나 공증본 원본을 내요.", "Originals are the rule. If you cannot get another original, submit a copy certified by the issuing office or a notarized copy."),
    L3("한국어 · 영어가 아닌 서류는 번역본이 꼭 필요해요. 공증받지 않은 번역본에는 번역자확인서와 번역자 졸업증을 더 내요.", "Documents not in Korean or English need a translation. An unnotarized translation also needs the translator confirmation form and the translator’s diploma.")
  ],
  unclear: [L3("번역 형식이 요강의 두 곳에서 달라요. 앞쪽은 공증 없는 번역에 번역자확인서를 붙이면 된다고 하고, 서류 표는 「번역회사의 번역본」을 말해요. 개인 번역을 받아 주는지 대학에 먼저 물어보세요.", "The guide describes translations in two ways: one part accepts an unnotarized translation with the translator form, the document table asks for a translation by a translation company. Ask the university whether a personal translation is accepted.")],
  docs: [
    doc("jbnu-ug-forms", "apply", L3("입학지원서 · 유학경비부담서약서 · 개인정보이용동의서", "Application form, financial guarantee pledge, privacy consent"), { note: L3("온라인 접수에서 작성한 뒤 출력해 서명해요.", "Fill them in during online application, then print and sign.") }),
    doc("jbnu-ug-grad", "apply", L3("고등학교 졸업(예정)증명서", "High school (expected) graduation certificate"), {
      note: L3("원본이 원칙이에요. 졸업예정자는 졸업예정증명서를 먼저 내고, 졸업증명서는 2027-02-19까지 내요.", "Original as a rule. If you are about to graduate, submit the expected-graduation certificate first and the graduation certificate by 2027-02-19."),
      unclear: L3("비고의 「아포스티유 확인서 혹은 영사확인 서류로 대체」가 졸업증명서에 아포스티유를 받으라는 뜻인지, 아래 학력인증서와 같은 서류라는 뜻인지 요강에서 갈리지 않아요.", "The note “replace with an apostille or consular confirmation” could mean the certificate itself needs an apostille, or that it is the same document as the diploma verification below. The guide does not say which.")
    }),
    doc("jbnu-ug-transcript", "apply", L3("고등학교 전 과정 성적증명서", "High school transcript (all years)"), {
      note: L3("원본과 번역회사 번역본, 또는 공증받은 사본이에요. 온라인 접수 때 파일로도 올려요. 졸업예정자는 지금까지의 성적표를 내고 졸업 뒤 최종본을 더 내요.", "The original with a translation company’s translation, or a notarized copy. Also upload it during online application. If you are about to graduate, submit your current transcript and the final one after graduation."),
      unclear: L3("성적증명서에 아포스티유가 필요한지 요강의 두 곳이 달라요. 서류 표에는 없고, 학력인증 안내는 「졸업 및 성적증명서에 대한 아포스티유」를 말해요.", "The guide differs on whether the transcript needs an apostille: the document table does not say so, but the verification section mentions an apostille for the graduation certificate and transcript.")
    }),
    doc("jbnu-ug-verify", "apply", L3("고등학교 졸업 학력인증서(아포스티유)", "High school diploma verification (apostille)"), {
      note: L3("원본을 내요. 몽골은 아포스티유 협약국이라 아포스티유 확인서를 받아요. 졸업예정자는 2027-02-19까지 내요.", "Submit the original. Mongolia is an apostille country, so you get an apostille certificate. If you are about to graduate, submit it by 2027-02-19.")
    }),
    doc("jbnu-ug-family", "apply", L3("가족관계증명서와 부모 여권 사본", "Family relation certificate and parents’ passport copies"), { note: L3("증명서는 원본과 번역회사 번역본, 또는 공증받은 사본이에요. 부모 두 사람의 여권 사본(여권이 없으면 신분증 사본)을 내고, 본인과 부모의 이름 · 국적이 보여야 해요.", "The certificate as an original with a translation company’s translation, or a notarized copy. Add copies of both parents’ passports (or ID cards if they have no passport); names and nationalities must be visible.") }),
    doc("jbnu-ug-language", "apply", L3("어학능력 증빙(TOPIK 성적표나 한국어학당 수료증)", "Language proof (TOPIK score report or language institute certificate)"), {
      when: L3("원서 접수일 기준 최근 2년 안에 발급된 것", "Issued within the last two years as of the application date"),
      note: L3("한국어 트랙은 TOPIK 2급 이상 같은 조건이 있어요. 시험에 접수만 했으면 접수증을 먼저 내요. 장학금은 2026-12-23까지 낸 성적만 반영해요.", "The Korean track needs TOPIK level 2 or similar. If you have only registered for the test, submit the registration slip first. Scholarships count only scores submitted by 2026-12-23.")
    }),
    doc("jbnu-ug-bank", "apply", L3("은행잔고증명서", "Bank balance certificate"), {
      when: L3("제출일 기준 30일 안에 발급된 것", "Issued within 30 days of submission"),
      note: L3("원본이에요. 본인이나 부모 계좌로 1,600만 원(약 13,000달러) 이상이에요. 원서를 낼 때나 합격 뒤에 내도 되고, 늦어도 비자 신청 전에 내요. 비자 묶음의 예치증명서와는 명의 · 기한 · 부수가 다를 수 있어요.", "Original, from your own or a parent’s account, ₩16,000,000 (about USD 13,000) or more. You may submit it with the application or after admission, but before the visa application at the latest. Owner, validity and copies can differ from the visa deposit certificate.")
    }),
    doc("jbnu-ug-passport", "apply", L3("여권 사본", "Passport copy")),
    doc("jbnu-ug-arc", "apply", L3("외국인등록증 사본", "Alien registration card copy"), { only: only("한국에 살고 있는 사람만", "Only if you live in Korea") }),
    doc("jbnu-ug-portfolio", "apply", L3("작품성과집(포트폴리오, USB 등)", "Portfolio (USB etc.)"), { only: only("예술대학 지원자만", "Only for College of Arts applicants") })
  ],
  // 서류 기한은 그 차수(시작 날)에 매단다: 날짜가 바뀌어도 id가 그대로라 넣어 둔 학생은 「날짜가 바뀌었어요」를 본다.
  deadlines: [
    freeze({ round: "2026-11-09", key: "docs", start: "2026-11-27", label: L3("2차 서류 제출 마감(2차 원서를 낸 사람만)", "Round 2 document deadline (only if you applied in round 2)") }),
    freeze({ round: "2026-11-09", key: "originals", start: "2027-02-19", label: L3("원본 · 졸업 서류 제출(사본을 냈거나 졸업예정자)", "Originals and graduation documents (if you sent copies or were about to graduate)") })
  ]
});
var JBNU_LANG = freeze({
  source: freeze({ title: L3("전북대학교 한국어학당 입학신청 · 제출서류", "Jeonbuk National University Korean Language Institute: application and documents"), url: "https://wz3.jbnu.ac.kr/lec_korean/10899/subview.do" }),
  id: "docs-jbnu-lang",
  intake: "2027-spring",
  checkedAt: "2026-12-03",
  term: L3("2027 봄학기 접수 기준(학당 누리집)", "Based on the spring 2027 intake (institute pages)"),
  how: L3("온라인으로 접수하고 서류는 스캔해서 올려요. 전형료는 70,000원이에요(2027년 봄학기부터 오른 금액). 낸 서류와 전형료는 돌려주지 않아요.", "Apply online and upload scanned documents. The application fee is ₩70,000 (raised from spring 2027). Documents and the fee are not returned."),
  rules: [L3("모든 서류에 국문이나 영문 번역본, 또는 공증본을 붙여요. 번역본이면 번역자 확인서를 더 내요.", "Attach a Korean or English translation, or a notarized copy, to every document. With a translation, add the translator confirmation form.")],
  unclear: [],
  docs: [
    doc("jbnu-lang-photo", "apply", L3("사진(3.5 × 4.5cm 컬러)", "Photo (3.5 × 4.5 cm, colour)")),
    doc("jbnu-lang-passport", "apply", L3("여권 사본", "Passport copy")),
    doc("jbnu-lang-grad", "apply", L3("최종학력 학교 졸업증명서", "Graduation certificate from your last school"), {
      note: L3("원본을 스캔해 올려요.", "Upload a scan of the original."),
      unclear: L3("한국어 안내에는 이 줄에 「(중국)」 표기가 붙어 있고, 영어 안내에는 없이 모든 지원자 서류로 적혀 있어요. 졸업예정자가 무엇을 내는지도 학당 누리집에 없어요.", "The Korean page marks this line “(China)”, while the English page lists it for all applicants. The page also does not say what students who have not yet graduated submit.")
    }),
    doc("jbnu-lang-transcript", "apply", L3("최종학력 학교 성적증명서", "Transcript from your last school"), { note: L3("원본을 스캔해 올려요.", "Upload a scan of the original.") }),
    doc("jbnu-lang-verify", "apply", L3("최종학력 인증서류(아포스티유)", "Diploma verification (apostille)"), { note: L3("원본이에요. 아포스티유나, 한국 영사관 · 주한 자국 공관의 영사인증을 받아요.", "Original, with an apostille or consular confirmation.") }),
    doc("jbnu-lang-bank", "apply", L3("은행잔고증명서", "Bank balance certificate"), { when: L3("신청일 기준 30일 안에 발급된 것", "Issued within 30 days of applying"), note: L3("본인이나 부모 명의로 800만 원 이상이에요. 비자 묶음의 예치증명서와는 명의 · 기한 · 부수가 다를 수 있어요.", "In your own or a parent’s name, ₩8,000,000 or more. Owner, validity and copies can differ from the visa deposit certificate.") }),
    doc("jbnu-lang-family", "apply", L3("가족관계증명서", "Family relation certificate"), { note: L3("가족 구성원이 모두 나와야 해요.", "All family members must be listed.") })
  ],
  deadlines: []
});
var WKU_UG = freeze({
  source: freeze({ title: L3("원광대학교 2027학년도 1학기(3월) 외국인 학부 신(편)입학 모집요강(안)", "Wonkwang University, Spring 2027 undergraduate international admissions guide (draft)"), url: "https://ipsi.wku.ac.kr/detail.do?menuurl=qBExJT7yxTZkr1QAFxkj1g%3D%3D&board_seq=9786" }),
  id: "docs-wku-ug",
  intake: "2027-spring",
  checkedAt: "2026-12-03",
  term: L3("2027학년도 1학기 요강 기준", "Based on the Spring 2027 guide"),
  ask: L3("원광대 국제교류과(063-850-5843, 요강 문의처)", "Wonkwang University Office of International Affairs (+82-63-850-5843, from the guide)"),
  how: L3("요강에 적힌 접수 방법은 국제교류과 방문과 우편이에요. 전형료는 100,000원이고 돌려주지 않아요.", "The guide lists two ways to submit: in person or by post to the Office of International Affairs. The fee is ₩100,000 and is not refunded."),
  status: L3("요강 파일 이름에 「(안)」이 붙어 있어 바뀔 수 있어요.", "The guide file is marked as a draft, so it may change."),
  rules: [L3("서류는 한국어나 영어만 받아요. 다른 언어면 번역본에 번역자 확인서와 번역자 신분증 사본을 붙여요. 요강에는 번역 공증 이야기가 없어요.", "Only Korean or English documents are accepted. Other languages need a translation with the translator confirmation form and a copy of the translator’s ID. The guide says nothing about notarizing the translation.")],
  unclear: [],
  docs: [
    doc("wku-ug-forms", "apply", L3("입학원서 · 개인정보 수집 및 이용 동의서(대학 서식)", "Application form and privacy consent (university forms)")),
    doc("wku-ug-grad", "apply", L3("고등학교 졸업(예정)증명서", "High school (expected) graduation certificate"), {
      note: L3("원본이에요. 졸업예정자는 졸업예정증명서를 낼 수 있고, 졸업 뒤 졸업증명서와 학력인증 서류를 입학 전까지 내요.", "Original. If you are about to graduate you may submit the expected-graduation certificate, then the graduation certificate and verification before entry."),
      unclear: L3("「졸업 후 1년이 넘었으면 표준입학허가서 발행 전에 졸업증명서를 낸다」는 문장이 졸업예정자에게도 해당하는지 요강에서 갈리지 않아요.", "The guide does not make clear whether the rule “if more than a year has passed since graduation, submit the certificate before the admission letter is issued” applies to students about to graduate.")
    }),
    doc("wku-ug-transcript", "apply", L3("고등학교 전체 성적증명서", "High school transcript (all years)"), { note: L3("사본이에요.", "A copy.") }),
    doc("wku-ug-verify", "apply", L3("고교 학력인증(아포스티유)", "High school diploma verification (apostille)"), {
      when: L3("3개월 안에 발급된 것이 원칙이에요. 비자 발급 때(2월) 6개월 안이면 인정될 수 있어요.", "Issued within 3 months as a rule; within 6 months at visa time (February) may be accepted."),
      note: L3("원본이에요.", "Original."),
      unclear: L3("아포스티유가 졸업증명서에만 필요한지 성적증명서까지 필요한지 적혀 있지 않아요.", "The guide does not say whether the apostille is needed only for the graduation certificate or also for the transcript.")
    }),
    doc("wku-ug-passport", "apply", L3("여권 사본", "Passport copy"), { when: L3("여권이 6개월 이상 남아 있어야 해요.", "At least 6 months of passport validity.") }),
    doc("wku-ug-family", "apply", L3("가족관계증명서", "Family relation certificate"), { note: L3("사본이에요.", "A copy.") }),
    doc("wku-ug-parents-id", "apply", L3("부 · 모 신분증 사본", "Copies of parents’ ID cards")),
    doc("wku-ug-translator", "apply", L3("번역자 확인서와 번역자 신분증 사본", "Translator confirmation form and translator’s ID copy"), { only: only("번역본을 내는 사람만", "Only if you submit translations") }),
    doc("wku-ug-arc", "apply", L3("외국인등록증 사본", "Alien registration card copy"), { only: only("한국에 살고 있는 사람만", "Only if you live in Korea") }),
    doc("wku-ug-language", "apply", L3("어학(한국어 · 영어) 입증 서류", "Language proof (Korean or English)"), { only: only("한국어나 영어 성적이 있는 사람만", "Only if you have a Korean or English score"), note: L3("입학할 때는 필수가 아니에요.", "It is not required for admission.") }),
    doc("wku-ug-bank", "admitted", L3("재정능력 입증서류", "Proof of funds"), {
      when: L3("발급일부터 1개월 안. 합격 통보 뒤 등록 기간 안에 발급받아요.", "Within 1 month of issue; get it after the admission notice, during registration."),
      note: L3("원본 2부(출입국 · 재외공관용과 대학용)예요. 본인 명의로 1,600만 원 이상이고, 통장 앞뒤 사본과 은행 연락처가 있는 서식이 필요해요. 비자 묶음의 예치증명서와는 명의 · 기한 · 부수가 다를 수 있어요.", "Two originals (one for immigration, one for the university), in your own name, ₩16,000,000 or more, with copies of both sides of the bankbook and a bank form showing the bank’s contact. Owner, validity and copies can differ from the visa deposit certificate.")
    })
  ],
  deadlines: []
});
var WKU_LANG = freeze({
  source: freeze({ title: L3("2026 원광대학교 한국문화교육센터 모집요강", "Wonkwang University Korean Culture Education Center admissions guide, 2026"), url: "https://ipsi.wku.ac.kr/detail.do?menuurl=8pYtphfeWm2Bb85hdKCTcQ%3D%3D&board_seq=7060" }),
  id: "docs-wku-lang",
  intake: "2027-spring",
  checkedAt: "2026-12-03",
  term: L3("2026학년도 요강의 2027 봄학기 일정", "Spring 2027 dates from the 2026 guide"),
  ask: L3("원광대 한국문화교육센터(063-850-5504, 요강 문의처)", "Wonkwang University Korean Culture Education Center (+82-63-850-5504, from the guide)"),
  how: L3("원본과 사본을 나눠 우편이나 방문으로 내요. 전형료 · 교재비는 100,000원이고 처음 입학할 때 한 번 내요.", "Submit originals and copies by post or in person. The application and textbook fee of ₩100,000 is paid once, at first entry."),
  status: L3("2026학년도 요강이에요. 2027 봄학기 일정은 이 요강의 일정표에서 읽었어요.", "This is the 2026 guide; the spring 2027 dates come from its schedule table."),
  rules: [L3("한국어 · 영어가 아닌 서류는 한국어나 영어 번역본을 함께 내요.", "Documents not in Korean or English need a Korean or English translation.")],
  unclear: [],
  docs: [
    doc("wku-lang-form", "apply", L3("입학지원서(사진 3.5 × 4.5cm)", "Application form (photo 3.5 × 4.5 cm)")),
    doc("wku-lang-essay", "apply", L3("자기소개서(학업계획 포함)", "Self-introduction (with study plan)")),
    doc("wku-lang-passport", "apply", L3("여권 사본", "Passport copy"), { when: L3("여권이 6개월 이상 남아 있어야 해요.", "At least 6 months of passport validity.") }),
    doc("wku-lang-family", "apply", L3("가족관계증명서", "Family relation certificate"), { note: L3("원본과 사본이에요. 지원자와 부모(또는 배우자)가 모두 나오지 않으면 공증을 붙여요.", "Original and copy. If you and your parents (or spouse) are not all listed, attach a notarization.") }),
    doc("wku-lang-parents-id", "apply", L3("부 · 모 신분증 사본", "Copies of parents’ ID cards")),
    doc("wku-lang-grad", "apply", L3("최종학력 졸업증명서(고등학교 졸업 이상)", "Graduation certificate (high school or higher)"), { note: L3("원본과 사본이에요.", "Original and copy.") }),
    doc("wku-lang-transcript", "apply", L3("최종학력 성적증명서", "Transcript from your last school"), { note: L3("원본과 사본이에요.", "Original and copy.") }),
    doc("wku-lang-verify", "apply", L3("학력인증보고서(아포스티유)", "Diploma verification report (apostille)"), { when: L3("비자 신청일부터 3개월 안에 발급된 것", "Issued within 3 months of the visa application"), note: L3("아포스티유 원본이에요.", "Original apostille.") }),
    doc("wku-lang-translator", "apply", L3("번역자 확인서(출입국 서식)", "Translator confirmation form (immigration form)"), { only: only("번역본을 내는 사람만", "Only if you submit translations") }),
    doc("wku-lang-bank", "admitted", L3("은행잔고증명서", "Bank balance certificate"), { when: L3("비자 신청일 기준 30일 안에 발급된 것", "Issued within 30 days of the visa application"), note: L3("원본이에요. 본인 명의로 800만 원(6,500달러) 이상이에요. 합격한 뒤에 내요. 비자 묶음의 예치증명서와는 명의 · 기한 · 부수가 다를 수 있어요.", "Original, in your own name, ₩8,000,000 (USD 6,500) or more. Submit after admission. Owner, validity and copies can differ from the visa deposit certificate.") })
  ],
  deadlines: []
});
var JJ_UG = freeze({
  source: freeze({ title: L3("2027학년도 전주대학교 전기 외국인 신 · 편입학 특별전형 모집요강", "Jeonju University, Spring 2027 international admissions guide"), url: "https://www.jj.ac.kr/global/admission/guidelines.do" }),
  id: "docs-jj-ug",
  intake: "2027-spring",
  checkedAt: "2026-12-03",
  term: L3("2027학년도 전기 요강 기준", "Based on the Spring 2027 guide"),
  how: L3("oia.jj.ac.kr에서 온라인 원서를 내고 서류와 면접 동영상을 올린 뒤, 서류는 기한까지 국제교육관에 도착하게 보내요. 이메일로는 받지 않아요. 전형료는 120,000원이에요.", "Apply online at oia.jj.ac.kr and upload the documents and interview video, then send the documents so they arrive at the International Education Center by the deadline. Email is not accepted. The fee is ₩120,000."),
  rules: [
    L3("입학원서를 포함한 모든 서류는 원본, 또는 번역공증과 영사인증 · 아포스티유를 받은 것으로 내요.", "All documents, including the application form, must be originals or translated, notarized and apostilled (or consular-confirmed)."),
    L3("원서 사진은 최근 3개월 안에 찍은 3 × 4cm 컬러사진을 스캔해 올려요.", "For the photo, upload a scan of a 3 × 4 cm colour photo taken within the last 3 months.")
  ],
  unclear: [L3("제출 방법이 요강 두 곳에서 달라요. 일정표(13쪽)는 방문 · 택배 · 우편, 지원자 유의사항(27쪽)은 방문이나 우편만이라고 적어요. 택배로 보내기 전에 국제처에 먼저 물어보세요.", "The guide gives two answers on how to send the documents. The schedule (p. 13) says in person, by courier or by post; the applicant notes (p. 27) say in person or by post only. Ask the Office of International Affairs before using a courier.")],
  docs: [
    doc("jj-ug-form", "apply", L3("입학원서", "Application form"), { note: L3("인터넷 접수 뒤 출력해 원본 1부를 내요.", "Print after online application and submit one original.") }),
    doc("jj-ug-passports", "apply", L3("지원자와 부모 여권 사본", "Passport copies for you and your parents"), { when: L3("입학 예정일에 유효한 여권", "Valid on the planned entry date") }),
    doc("jj-ug-family", "apply", L3("가족관계 증명서류", "Family relation documents"), {
      note: L3("원본 1부예요. 부모가 이혼하거나 돌아가셨으면 정부 발행 증명서를 더 내요.", "One original. If your parents are divorced or deceased, add the government certificate."),
      unclear: L3("가족관계증명서 원본에 번역 · 공증이 필요한지 이 줄에는 없어요(대체 서류에만 공증이 적혀 있어요).", "This line does not say whether the original needs a translation or notarization (only substitute documents mention notarization).")
    }),
    doc("jj-ug-grad", "apply", L3("고등학교 졸업(예정)증명서(아포스티유 또는 영사확인)", "High school (expected) graduation certificate (apostille or consular confirmation)"), {
      note: L3("원본 1부예요. 졸업예정자는 입학 전에 졸업하지 못하면 입학 허가가 취소돼요. 졸업 뒤 아포스티유를 받은 졸업증명서와 최종 성적증명서를 내요.", "One original. If you do not graduate before entry, admission is cancelled. After graduating, submit the apostilled graduation certificate and the final transcript."),
      unclear: L3("몽골어 증명서에 번역공증이 필요한지 이 줄에는 없고, 요강 앞쪽의 일반 규칙으로만 알 수 있어요.", "This line does not say whether a Mongolian certificate needs a notarized translation; only the general rule at the front of the guide does.")
    }),
    doc("jj-ug-transcript", "apply", L3("고등학교 성적증명서(아포스티유 또는 영사확인, 번역공증)", "High school transcript (apostille or consular confirmation, notarized translation)"), { note: L3("원본 1부예요.", "One original.") }),
    doc("jj-ug-language", "apply", L3("어학능력 입증서류", "Language proof"), { when: L3("원서 접수 시작일에 유효한 것", "Valid on the first day of applications"), note: L3("한국어 트랙은 TOPIK 2급 이상, 세종학당 초급2 이상(온라인 세종학당은 안 됨), 사회통합프로그램 2단계 같은 조건이에요.", "The Korean track needs TOPIK level 2 or higher, King Sejong Institute Beginner 2 or higher (not online), Social Integration Program level 2 or similar.") }),
    doc("jj-ug-arc", "apply", L3("외국인등록증 사본(앞 · 뒷면)", "Alien registration card copy (front and back)"), { only: only("해당하는 사람만(한국에 살고 있는 사람)", "Only if it applies to you (living in Korea)") }),
    doc("jj-ug-video", "apply", L3("면접 동영상", "Interview video"), { note: L3("3분 안, 100MB 이하로 원서 접수 기간에 올려요. 한국어 트랙은 한국어로 답해요.", "Up to 3 minutes and 100 MB, uploaded during the application period. Korean-track applicants answer in Korean.") }),
    doc("jj-ug-bank", "admitted", L3("재정능력 입증서류", "Proof of funds"), { when: L3("원서 접수 뒤에 발급된 것만", "Issued after you applied"), note: L3("원본 1부예요. 최종 합격자만 내요. 본인이나 부모 명의로 1,600만 원(13,000달러) 이상이에요. 기한은 대학이 따로 알려요. 영어 · 중국어가 아닌 말로 발급된 잔고증명서는 원본과 번역공증 원본을 함께 내요. 비자 묶음의 예치증명서와는 명의 · 기한 · 부수가 다를 수 있어요.", "One original, final admits only, in your own or a parent’s name, ₩16,000,000 (USD 13,000) or more. The university sets the deadline separately. A balance certificate issued in a language other than English or Chinese needs the original and a notarized translation. Owner, validity and copies can differ from the visa deposit certificate.") })
  ],
  deadlines: [
    freeze({ round: "2026-12-01", key: "docs", start: "2026-12-18", label: L3("2차 서류 도착 기한(2차 원서를 낸 사람만 · 대학 도착 기준)", "Round 2 documents must arrive (round 2 applicants only, arrival at the university)") }),
    freeze({ round: "2027-01-04", key: "docs", start: "2027-01-15", label: L3("3차 서류 도착 기한(3차 원서를 낸 사람만 · 대학 도착 기준)", "Round 3 documents must arrive (round 3 applicants only, arrival at the university)") })
  ]
});
var PROGRAM_DOCS = freeze({ "jbnu-ug": JBNU_UG, "jbnu-lang": JBNU_LANG, "wku-ug": WKU_UG, "wku-lang": WKU_LANG, "jj-ug": JJ_UG });
var SPONSOR_CHECK = L3("KVAC 누리집에 「우수 인증 대학은 해당되지 않음」이라고 적혀 있어요. 97만 원이 한 달 소득인지 다른 기준인지도 문장만으로는 확실하지 않아요. 둘 다 KVAC에 물어보세요.", "KVAC says this does not apply to top-certified universities. The text also does not make clear whether ₩970,000 is a monthly income or another measure. Ask KVAC about both.");
var EXEMPT = L3("KVAC 누리집에 「우수 인증 대학은 해당되지 않음」이라고 적혀 있어요. 내 대학이 해당되는지는 KVAC에 물어보세요.", "KVAC says this does not apply to top-certified universities. Ask KVAC whether your university counts.");
var EXEMPT_D4 = L3("KVAC 누리집에 「* 우수인증대학 제외」라고 적혀 있어요. 내 대학이 해당되는지는 KVAC에 물어보세요.", "KVAC says this does not apply to top-certified universities. Ask KVAC whether your university counts.");
var visaCommon = (p, src) => [
  doc(`${p}-form`, "visa", L3("사증발급신청서(비자 신청서)", "Visa application form")),
  doc(`${p}-photo`, "visa", L3("컬러사진(3.5 × 4.5cm)", "Colour photo (3.5 × 4.5 cm)"), { when: L3("최근 6개월 안에 찍은 것", "Taken within the last 6 months"), note: L3("흰색이나 황백색 배경, 정면, 선글라스 · 모자 없이 눈과 귀가 보여야 해요.", "White or off-white background, facing forward, no sunglasses or hat, eyes and ears visible.") }),
  doc(`${p}-passport`, "visa", L3("여권과 여권 사본 1매", "Passport and one copy"), { when: L3("접수일부터 6개월 이상 남아 있어야 해요.", "At least 6 months of validity from the application date.") }),
  doc(`${p}-essay`, "visa", L3("자기소개서(KVAC 서식, 본인 서명)", "Self-introduction (KVAC form, signed by you)"), { unclear: L3("KVAC 누리집에 「전액 장학생 및 우수 인증 대학은 해당되지 않음」이라고 적혀 있어요. 내가 해당되는지는 KVAC에 물어보세요.", "KVAC says this does not apply to full scholarship holders and top-certified universities. Ask KVAC whether that includes you.") }),
  doc(`${p}-admission`, "visa", L3("표준입학허가서", "Standard certificate of admission"), { from: L3("합격한 대학이 보내 줘요.", "Sent by the university after admission."), when: L3("유효기간 3개월", "Valid for 3 months") }),
  doc(`${p}-bizreg`, "visa", L3("교육기관 사업자등록증 사본", "Copy of the school’s business registration"), { from: L3("대학에서 받아요.", "From the university."), when: L3("최근 6개월 안에 발급된 것", "Issued within the last 6 months") })
];
var visaTail = (p) => [
  doc(`${p}-sponsor`, "visa", L3("유학경비 부담능력 입증자료", "Proof that your sponsor can pay"), { note: L3("기본은 부모가 입증해요(부모가 없을 때만 형제자매). 유학경비 지원확인서, 신분증과 관계 증명, 사업자는 납세증명서(etax.mta.mn 영문)와 법인상세조회서(E-Mongolia), 직장인은 사회보험료 납부확인서와 재직증명서 원본, 그 밖에는 최근 3개월 은행거래내역서예요. KVAC 누리집에는 「재정능력 총액이 97만 원(250만 투그릭) 이상」이고 최근 6개월 사회보험료 납부내역으로 월평균 소득을 계산한다고 적혀 있어요. 입증하는 사람의 소득 조건으로 읽혀요. KVAC 누리집에서 예치증명서가 아니라 이 서류에 적힌 조건이에요.", "Usually your parents (siblings only if there are no parents): a support confirmation, IDs and proof of relationship; business owners add a tax certificate (English, etax.mta.mn) and a company record (E-Mongolia); employees add social insurance records and an original employment certificate; otherwise 3 months of bank statements. KVAC says the “total financial ability” must be at least ₩970,000 (MNT 2,500,000), with average monthly income taken from 6 months of social insurance. This reads as the sponsor’s income. It is listed separately from the deposit."), unclear: SPONSOR_CHECK }),
  doc(`${p}-civil`, "visa", L3("혼인관계증명서(만 19세 미만은 출생등록증명서)", "Marriage record (under 19: birth registration certificate)"), { from: L3("E-Mongolia에서 외국어로 발급해요.", "Issued in a foreign language from E-Mongolia.") }),
  doc(`${p}-birth`, "visa", L3("출생증명서", "Birth certificate")),
  doc(`${p}-crime`, "visa", L3("범죄경력증명서", "Criminal record certificate"), { from: L3("E-Mongolia에서 외국어로 발급해요.", "Issued in a foreign language from E-Mongolia."), only: only("만 18세 이상이고 처음 신청하는 사람만", "Only if you are 18 or older and applying for the first time") }),
  doc(`${p}-tb`, "visa", L3("결핵진단서", "Tuberculosis test certificate"), { note: L3("주몽골 대한민국 대사관이 지정한 병원에서 받아요. 지정병원 목록은 KVAC 누리집 「Important Notices」에 있고, 비자 신청일 전 3개월 안에 발급된 것만 받아요.", "From a clinic designated by the Korean Embassy in Mongolia. The list is under “Important Notices” on the KVAC site, and only certificates issued within 3 months before you apply are accepted.") }),
  doc(`${p}-school`, "visa", L3("최종학교 졸업 · 성적증명서 원본(아포스티유)", "Original graduation certificate and transcript (apostille)"), { note: L3("아포스티유를 받은 학력 서류, 또는 영사확인을 받은 서류예요. KVAC 누리집에는 「한∙몽 졸업자의 경우 원본 가능」이라고도 적혀 있어요. 누구를 말하는지 문구가 분명하지 않으니 원본으로 내려면 KVAC에 먼저 물어보세요.", "Apostilled education documents, or documents with consular confirmation. The KVAC page also says 「한∙몽 졸업자의 경우 원본 가능」 (originals allowed for “Korea–Mongolia graduates”). It is unclear who this covers, so ask KVAC before submitting originals.") }),
  doc(`${p}-language`, "visa", L3("어학능력 입증서류", "Language proof"), { only: only("어학능력 요건이 있는 대학에 가는 사람만", "Only if your university has a language requirement") })
];
var VISA_DOCS = freeze({
  "D-2": freeze({
    id: "docs-visa-d2",
    name: L3("유학(D-2)", "Student (D-2)"),
    source: KVAC_D22,
    checkedAt: "2026-12-03",
    rules: [L3("몽골어 서류는 번역본 원본에 번역자 신분증 사본과 번역자 확인서를 붙여요. 신청은 비자신청센터(KVAC)나 공인대행법인에 본인이 직접 가는 것이 원칙이에요.", "Mongolian documents need an original translation with the translator’s ID copy and the translator confirmation form. You apply in person at the visa center (KVAC) or an authorized agency as a rule.")],
    docs: [
      ...visaCommon("visa-d2"),
      doc("visa-d2-deposit", "visa", L3("예치증명서와 몽골 계좌 거래내역서", "Deposit certificate and Mongolian bank statement"), { when: L3("비자 신청일 기준 14일 안에 발급, 같은 금액을 30일 이상 유지", "Issued within 14 days of the visa application; keep the amount for at least 30 days"), note: L3("수도권 대학 2,000만 원, 비수도권 대학 1,600만 원 이상이에요. 본인이나 부모의 몽골 은행 계좌 거래내역서를 함께 내요. 대학에 내는 잔고 증명과는 명의 · 기한 · 부수가 다를 수 있어요.", "₩20,000,000 for Seoul-area universities, ₩16,000,000 elsewhere, plus the statement of your own or a parent’s Mongolian bank account. Owner, validity and copies can differ from the bank certificate the university asks for."), unclear: EXEMPT }),
      ...visaTail("visa-d2")
    ]
  }),
  "D-4-1": freeze({
    id: "docs-visa-d4-1",
    name: L3("어학연수(D-4-1)", "Language trainee (D-4-1)"),
    source: KVAC_D42,
    checkedAt: "2026-12-03",
    rules: [L3("몽골어 서류는 번역본 원본에 번역자 신분증 사본과 번역자 확인서를 붙여요. 신청은 비자신청센터(KVAC)나 공인대행법인에 본인이 직접 가는 것이 원칙이에요.", "Mongolian documents need an original translation with the translator’s ID copy and the translator confirmation form. You apply in person at the visa center (KVAC) or an authorized agency as a rule.")],
    docs: [
      ...visaCommon("visa-d4"),
      doc("visa-d4-plan", "visa", L3("연수계획서와 연수과정 운영 현황", "Training plan and program overview"), { from: L3("대학이 준비해요.", "Prepared by the university.") }),
      doc("visa-d4-deposit", "visa", L3("예치증명서와 몽골 은행잔고증명서", "Deposit certificate and Mongolian bank balance certificate"), { when: L3("비자 신청일 기준 2주 안에 발급, 같은 금액을 30일 이상 유지", "Issued within 2 weeks of the visa application; keep the amount for at least 30 days"), note: L3("수도권 대학 1,000만 원, 비수도권 대학 800만 원 이상이에요. KVAC 누리집의 문장이 「800만원 이상(비」에서 끊겨 있어요. 대학에 내는 잔고 증명과는 명의 · 기한 · 부수가 다를 수 있어요.", "₩10,000,000 for Seoul-area universities, ₩8,000,000 elsewhere. The KVAC sentence is cut off after “₩8,000,000 or more (non-”. Owner, validity and copies can differ from the bank certificate the university asks for."), unclear: EXEMPT_D4 }),
      ...visaTail("visa-d4")
    ]
  })
});
var TRANSLATE_DOCS = freeze({
  "jbnu-ug-grad": "grad",
  "jbnu-ug-transcript": "transcript",
  "jbnu-lang-grad": "grad",
  "jbnu-lang-transcript": "transcript",
  "wku-ug-grad": "grad",
  "wku-ug-transcript": "transcript",
  "wku-lang-grad": "grad",
  "wku-lang-transcript": "transcript",
  "jj-ug-grad": "grad",
  "jj-ug-transcript": "transcript",
  "visa-d2-school": "either",
  "visa-d4-school": "either"
});
var translateEntry = (docId) => Object.hasOwn(TRANSLATE_DOCS, docId) ? TRANSLATE_DOCS[docId] : null;
var translateKindOf = (docId) => {
  const k = translateEntry(docId);
  return k === "either" ? "grad" : k;
};
var translateKindChoice = (docId) => translateEntry(docId) === "either";
var visaFor = (program) => program && program.level === "language" ? "D-4-1" : "D-2";
function docsFor(program) {
  const pd = program && PROGRAM_DOCS[program.id];
  if (!pd) return null;
  const visa = VISA_DOCS[visaFor(program)];
  const fits = (d) => !d.only;
  const all = [...pd.docs, ...visa.docs];
  return { program: pd, visa, all, mine: all.filter(fits), notMine: all.filter((d) => !fits(d)) };
}
var isIntake = (v) => typeof v === "string" && /^\d{4}-(spring|summer|fall|winter)$/.test(v);
function deadlineDates(programId) {
  const pd = PROGRAM_DOCS[programId];
  if (!pd) return [];
  return pd.deadlines.map((x) => freeze({ id: `univ-${programId}-${x.round}-${x.key}`, kind: "deadline", start: x.start, label: x.label, docsDue: true }));
}

// experiences/path-app/channel-data.mjs
var L4 = (ko, en) => Object.freeze({ ko, en });
var DATE_KINDS = Object.freeze(["apply", "exam", "result", "deadline"]);
var FOR_YOU = Object.freeze(["topikExam", "finance", "gksGrade", "program"]);
var POST_STATUS = Object.freeze(["official", "announced"]);
var CHANNEL_TONES = Object.freeze(["lapis", "meadow", "ink", "coral"]);
var STALE_DAYS = 90;
var NEW_DAYS = 14;
var CHANNELS = Object.freeze([
  { id: "topik", tone: "lapis", name: L4("TOPIK", "TOPIK"), sub: L4("시험 일정, 접수, 성적 쓰는 법", "Test dates, registration and using your score") },
  { id: "visa", tone: "ink", name: L4("비자와 서류", "Visas and documents"), sub: L4("유학 비자, 잔고 증명, 서류 확인", "Student visas, proof of funds and document checks") },
  { id: "scholarship", tone: "meadow", name: L4("장학금", "Scholarships"), sub: L4("정부 장학금, 대학 장학금, 모집 시기", "Government and university scholarships and when they open") },
  { id: "scam", tone: "coral", name: L4("사기 주의", "Scam alerts"), sub: L4("가짜 유학원 가리는 법, 공식 창구", "Spotting fake agencies and finding the official desks") },
  { id: "univ", tone: "lapis", name: L4("대학 소식", "University news"), sub: L4("공개 모집 요강의 접수 일정", "Application dates from published admissions guides") },
  // 취업(2026-11-27): 유학생 · 졸업생이 일할 수 있는 규칙과 공식 행사. 개별 채용 공고는 싣지 않는다(공고 연동은 법 확인 전 끔, 결정 11-10 BM v1.16 ⑤).
  { id: "jobs", tone: "meadow", name: L4("취업", "Jobs"), sub: L4("유학생 · 졸업생이 일할 수 있는 규칙", "Work rules for students and graduates") }
].map(Object.freeze));
var COLLECTING = Object.freeze([L4("한국 생활", "Life in Korea"), Object.freeze({ channel: "jobs", ko: "취업", en: "Jobs" }), L4("선배 이야기", "Stories from seniors"), L4("부모님 방", "For parents")]);
var freezePost = (p) => Object.freeze({ ...p, points: Object.freeze([...p.points]), dates: Object.freeze((p.dates || []).map(Object.freeze)) });
var KVAC_D23 = "https://www.visaforkorea.mn/ko/study-visa-d-2-1d-2-4";
var POSTS = Object.freeze([
  {
    id: "topik-mn-2026-results",
    channel: "topik",
    status: "official",
    title: L4("몽골에서 본 하반기 TOPIK 성적은 12월에 나와요", "Scores from the autumn TOPIK tests in Mongolia come out in December"),
    points: [
      L4("PBT 제108회(10월 18일 시험) 성적은 12월 10일, 제109회(11월 15일 시험) 성적은 12월 22일에 나와요.", "PBT round 108 (tested Oct 18) results come out on Dec 10, and round 109 (tested Nov 15) on Dec 22."),
      L4("IBT 제16회(11월 28일 시험, 몽골국립대학교) 성적은 12월 18일에 나와요.", "IBT round 16 (tested Nov 28 at the National University of Mongolia) results come out on Dec 18."),
      L4("TOPIK 성적은 성적 발표일로부터 2년 동안 유효해요.", "TOPIK scores are valid for two years from the results date.")
    ],
    source: { title: L4("TOPIK 누리집 시험 일정", "TOPIK official test schedule"), url: "https://www.topik.go.kr/TWGUID/TWGUID0020.do?searchGubun=ALL" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    dates: [
      { id: "topik-ibt16-exam-mn", kind: "exam", start: "2026-11-28", label: L4("IBT 제16회 시험(몽골)", "IBT round 16 test (Mongolia)"), url: "https://topik.mn/ibt/Home/Content/3" },
      { id: "topik-pbt108-result", kind: "result", start: "2026-12-10", label: L4("PBT 제108회 성적 발표", "PBT round 108 results") },
      { id: "topik-ibt16-result", kind: "result", start: "2026-12-18", label: L4("IBT 제16회 성적 발표", "IBT round 16 results") },
      { id: "topik-pbt109-result", kind: "result", start: "2026-12-22", label: L4("PBT 제109회 성적 발표", "PBT round 109 results") }
    ],
    forYou: "topikExam",
    action: { label: L4("TOPIK 누리집 열기", "Open the TOPIK site"), url: "https://www.topik.go.kr/" }
  },
  {
    id: "topik-2027-plan",
    channel: "topik",
    status: "official",
    title: L4("2027년 TOPIK 일정이 나왔어요. 몽골 회차는 1월에 공지돼요", "2027 TOPIK dates are out. Mongolia rounds will be announced in January"),
    points: [
      L4("2027년에는 PBT가 제110회부터 제115회까지 여섯 번, IBT가 제17회부터 제22회까지 여섯 번 열려요(교육부 공고 제2026-419호).", "In 2027 there are six PBT rounds (110–115) and six IBT rounds (17–22), under Ministry of Education notice 2026-419."),
      L4("몽골에서 어느 회차를 여는지와 몽골 접수 기간은 아직 공지되지 않았어요. 국외 PBT 시행 국가와 접수처는 2027년 1월 중 TOPIK 누리집에 올라와요.", "Which rounds run in Mongolia, and when registration opens there, has not been announced. Overseas PBT countries and registration offices will be posted on the TOPIK site in January 2027."),
      L4("몽골 접수 기간은 한국 국내와 달라요. 2026년 제109회는 몽골 접수가 8월 17~21일, 국내 접수가 9월 1~7일이었어요. 몽골에서는 topik.mn에서 접수해요.", "Registration in Mongolia runs on different dates from Korea. For round 109 in 2026, Mongolia took registrations Aug 17–21 while Korea took them Sep 1–7. In Mongolia you register at topik.mn.")
    ],
    source: { title: L4("TOPIK 누리집 「2027년 한국어능력시험 시행계획 공고」", "TOPIK site: 2027 TOPIK administration plan"), url: "https://www.topik.go.kr/TWINFO/TWINFO0011.do?bbsId=BBSMSTR00076&nttId=140003" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    dates: [],
    forYou: null,
    action: { label: L4("몽골 TOPIK 접수처(topik.mn)", "TOPIK registration in Mongolia (topik.mn)"), url: "https://topik.mn/" }
  },
  // 2026-12-01 자료 회차: TOPIK 누리집 공지 본문에서 직접 읽었다. 한국 안에서 보는 시험의 접수만 다룬다.
  {
    id: "topik-110-kr-apply",
    channel: "topik",
    status: "official",
    title: L4("한국에서 보는 제110회 TOPIK은 12월 8~14일에 접수해요", "TOPIK round 110 in Korea: register Dec 8–14"),
    points: [
      L4(
        "제110회 TOPIK은 2027년 1월 10일 일요일에 한국에서 열려요. 접수는 2026년 12월 8일 10시에 시작해 12월 14일 16시에 끝나요. TOPIK 누리집의 온라인 접수는 한국 안에서 시험을 보는 사람만 해당돼요.",
        "TOPIK round 110 is held in Korea on Sunday, Jan 10, 2027. Registration opens at 10:00 on Dec 8, 2026 and closes at 16:00 on Dec 14. Online registration on the TOPIK site is only for people taking the test in Korea."
      ),
      L4(
        "접수는 지역별로 나눠 열려요. 12월 8일에는 서울 · 강원 · 경남 · 경북 · 전북 · 제주 · 충남 · 충북, 12월 9일에는 경기 · 인천 · 대전 · 대구 · 전남광주 · 부산 · 울산이 열리고, 12월 10일부터는 전 지역의 남은 자리를 접수해요. 새 접수는 매일 10시부터 16시까지만 돼요.",
        "Registration opens by region: Seoul, Gangwon, Gyeongnam, Gyeongbuk, Jeonbuk, Jeju, Chungnam and Chungbuk on Dec 8; Gyeonggi, Incheon, Daejeon, Daegu, Jeonnam-Gwangju, Busan and Ulsan on Dec 9; any seats left in all regions from Dec 10. New registrations are taken only from 10:00 to 16:00 each day."
      ),
      L4(
        "응시료는 TOPIK Ⅰ 40,000원, TOPIK Ⅱ 55,000원이고, 해외에서 발급된 카드와 해외 송금으로는 낼 수 없어요. 모바일 접수는 지원하지 않고 Mac도 지원하지 않으니 윈도우 PC로 접수하세요. 12월 14일 10시 전에 환불을 신청하면 응시료 전액을 돌려받아요. 매일 9~10시는 누리집 점검 시간이고 밤 11시~아침 7시는 은행 점검으로 신청에 오류가 날 수 있으니, 14일에는 아침 7시부터 9시 전까지 신청하세요.",
        "TOPIK I costs ₩40,000 and TOPIK II ₩55,000; cards issued abroad and overseas transfers are not accepted. Use a Windows PC, not a phone or Mac. Full refunds close at 10:00 on Dec 14. Avoid site downtime (9:00–10:00 daily) and bank errors (23:00–7:00): that day, apply after 7:00 and before 9:00."
      )
    ],
    // 2026-12-02 자료 회차: 같은 공지 본문의 결제 기한 · 점검 시간 · Mac 문장을 더했다.
    note: L4(
      "접수한 뒤 1시간 안에 결제 수단을 고르지 않으면 접수가 취소돼요. 신용카드는 접수 뒤 1시간 안에, 가상계좌는 그날 16시 전에 계좌를 받았다면 그날 23시 59분 59초까지 결제해야 접수가 끝나요. 접수 기간 뒤에는 추가 접수가 없어요. 시험 날 가져갈 신분증의 영문 성명이 수험표의 영문 성명과 일부라도 다르면 시험을 볼 수 없고, 모바일 신분증은 인정되지 않아요. 이 글은 한국 안 접수 안내이고, 시각은 모두 한국 시간이에요. 몽골에서 보는 시험은 topik.mn에서 따로 접수해요.",
      "If you do not choose a payment method within 1 hour of registering, the registration is cancelled. Pay by card within 1 hour of registering, or by virtual account by 23:59:59 that day if the account was issued before 16:00; registration is complete only once paid. There is no extra registration after the period ends. If the English name on your ID differs at all from the one on your test ticket, you cannot take the test, and mobile IDs are not accepted. This post covers registration in Korea; all times are Korean time (KST). Tests taken in Mongolia are registered separately at topik.mn."
    ),
    source: { title: L4("TOPIK 누리집 「제110회 한국어능력시험(TOPIK) 접수 안내[대한민국]」(2026-12-01)", "TOPIK site: Round 110 TOPIK registration notice for Korea (2026-12-01)"), url: "https://www.topik.go.kr/TWINFO/TWINFO0011.do?bbsId=BBSMSTR00076&nttId=140265" },
    checkedAt: "2026-12-03",
    postedAt: "2026-12-01",
    dates: [
      { id: "topik-110-kr-reg", kind: "apply", start: "2026-12-08", end: "2026-12-14", label: L4("제110회 TOPIK 접수(한국)", "TOPIK round 110 registration (Korea)") },
      { id: "topik-110-kr-exam", kind: "exam", start: "2027-01-10", label: L4("제110회 TOPIK 시험(한국)", "TOPIK round 110 test (Korea)") }
    ],
    forYou: null,
    action: { label: L4("TOPIK 누리집 열기", "Open the TOPIK site"), url: "https://www.topik.go.kr/" }
  },
  {
    id: "visa-funds-proof",
    channel: "visa",
    status: "official",
    title: L4("유학 비자 잔고 증명, 얼마를 얼마 동안", "Proof of funds for a student visa: how much, and for how long"),
    points: [
      L4("유학(D-2)과 어학연수(D-4) 비자를 신청할 때 은행 잔고 증명이 필요해요. 금액은 비자 종류와 대학이 수도권인지에 따라 달라요.", "Student (D-2) and language training (D-4) visas need proof of funds. The amount depends on the visa and on whether the school is in the Seoul area."),
      L4("몽골에서 신청할 때는 예치증명서와 함께, 유학(D-2)은 본인이나 부모의 몽골 은행 계좌 거래내역서를, 어학연수(D-4)는 본인이나 부모의 몽골 은행잔고증명서를 내요. 언제 발급받는지와 얼마 동안 유지하는지에도 조건이 있어요.", "In Mongolia you submit a deposit certificate plus, for a student (D-2) visa, the statement of your own or a parent’s Mongolian bank account, or, for language training (D-4), a Mongolian bank balance certificate. There are rules on when it is issued and how long the money is kept."),
      L4("법무부가 2026-10-07에 TOPIK 4급(또는 사회통합프로그램 4단계)이 있으면 이 증명을 면제하는 계획을 발표했어요. 계획표에는 2026년 하반기로 적혀 있지만 시행 공지는 아직 없어요. 지금은 증명이 필요해요.", "On 2026-10-07 the Ministry of Justice announced a plan to waive this proof for TOPIK level 4 (or KIIP level 4). The plan says the second half of 2026, but no start has been announced yet. For now the proof is required.")
    ],
    // KVAC에서 읽은 사실은 출처 줄(법무부)과 따로 적는다. 원문장부에 KVAC 두 쪽을 함께 걸어 두어 이 글의 확인일이 두 목록까지 덮는다(2026-11-28 검수 B3).
    note: L4("KVAC 몽골 유학(D-2) 서류 목록 7번 칸: 예치증명서와 본인 또는 부모의 몽골 은행 계좌 거래내역서. 같은 칸에 「우수 인증 대학은 해당되지 않음」이라고 적혀 있어요. 어학연수(D-4) 서류 목록에는 본인 또는 부모의 몽골 은행잔고증명서가 적혀 있어요. 두 목록도 이 글의 확인일에 함께 확인했어요. 내 학교가 해당되는지는 아래 KVAC 서류 목록에서 확인하세요.", "KVAC Mongolia student visa (D-2) list, item 7: a deposit certificate and the transaction statement of your own or a parent’s Mongolian bank account. The same item says it does not apply to top-certified universities. The language training (D-4) list asks for a Mongolian bank balance certificate in your own or a parent’s name. Both lists were checked on this post’s check date. Check whether your school counts in the KVAC list below."),
    source: { title: L4("법무부 2026-10-07 보도자료(별첨의 현행 기준)", "Ministry of Justice press release, 2026-10-07 (current rules in the annex)"), url: "https://www.moj.go.kr/bbs/moj/182/611170/artclView.do" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    dates: [],
    forYou: "finance",
    action: { label: L4("KVAC 유학 비자 서류 목록", "KVAC student visa document list"), url: KVAC_D23 }
  },
  {
    id: "visa-docs-mn",
    channel: "visa",
    status: "official",
    title: L4("몽골에서 유학 비자를 낼 때 챙길 서류", "Documents for a student visa applied for in Mongolia"),
    points: [
      L4("KVAC 서류 목록에는 학력 서류를 「아포스티유 확인을 받은 서류」로 내라고 적혀 있어요. 몽골 학교 졸업자는 원본으로 되는지 문구가 분명하지 않으니 KVAC에 먼저 물어보세요.", "The KVAC list asks for academic documents “with an Apostille”. The wording on whether graduates of Mongolian schools may submit originals is unclear, so ask KVAC first."),
      L4("결핵진단서가 필요해요. 대사관이 지정한 울란바토르 병원 아홉 곳에서 받을 수 있고, 병원 목록은 KVAC 누리집에 있어요.", "A tuberculosis certificate is required. You can get it at nine Ulaanbaatar hospitals designated by the embassy; the list is on the KVAC site."),
      L4("몽골어 서류에는 번역본과 번역자 신분증 사본, 「번역자 확인서」를 함께 내요. 심사는 20일 걸리고, KVAC에 본인이 직접 접수할 수 있어요.", "Mongolian-language documents need a translation, a copy of the translator’s ID and a translator’s confirmation form. Review takes 20 days, and you can apply at KVAC yourself.")
    ],
    source: { title: L4("KVAC 몽골 「유학(D-2-1~D-2-4)」 서류 목록", "KVAC Mongolia: Study visa (D-2-1 to D-2-4) documents"), url: KVAC_D23 },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    dates: [],
    forYou: null,
    action: { label: L4("KVAC 유학 비자 서류 목록", "KVAC student visa document list"), url: KVAC_D23 }
  },
  // 2026-11-30 자료 회차: 대사관 공지 본문과 첨부 공고문(hwp)에서 직접 읽었다.
  {
    id: "visa-kvac-only-2027",
    channel: "visa",
    status: "official",
    title: L4("2027년 1월부터 몽골에서 한국 비자는 KVAC에서만 접수해요", "From January 2027, Korean visas in Mongolia are filed only at KVAC"),
    points: [
      L4("주몽골 한국대사관은 2027년 1월 1일부터 한국 비자 신청서를 KVAC 한 곳에서만 받는다고 공고했어요(2026-11-23). 원칙적으로 본인이 KVAC에 직접 가서 신청해요.", "The Korean Embassy in Mongolia announced on 2026-11-23 that from Jan 1, 2027, Korean visa applications will be accepted only at KVAC. In principle, you apply in person at KVAC."),
      L4("다른 사람에게 맡기려면 대사관에 등록한 업체를 통해야 해요. 유학원도 등록할 수 있어요. 업체에 맡기는 일은 본인이나 대사관이 지정한 사람만 할 수 있어요. F 계열 비자는 대리신청이 안 돼요. 사증발급인정서로 신청하는 비자도 대리신청이 안 되고 KVAC에 직접 가야 해요.", "Anyone applying for you must be an agency registered with the embassy; study agencies can register. Only you or someone the embassy designates may hire the agency. F-series visas cannot be filed by an agency, nor can visas applied for with a visa issuance certificate: go to KVAC yourself."),
      L4("대사관은 등록 업체 명단을 2026년 12월 16일에 누리집에 발표할 예정이에요. 등록 업체는 대사관이 정한 표준 수수료를 지키고 수수료를 공개해야 해요. KVAC 수수료는 따로 내요.", "The embassy plans to post the list of registered agencies on its website on Dec 16, 2026. Registered agencies must keep to the embassy’s standard fees and publish their fees. KVAC fees are paid separately.")
    ],
    note: L4("업체가 등록하려면 몽골 법인으로 3년 이상, 한국 비자 관련 실적 3년 이상, 한국어 능통 직원(TOPIK 4급 이상 등) 1명 이상 같은 요건을 갖춰야 해요. 허위 · 위조 서류를 내면 업무가 정지되거나 등록이 취소돼요. 등록 업체는 과장 광고를 할 수 없어요.", "To register, an agency needs, among other things, 3 or more years as a Mongolian company, 3 or more years of Korean visa work, and at least one staff member fluent in Korean (such as TOPIK level 4). Agencies that submit false or forged documents can be suspended or removed. Registered agencies may not use exaggerated advertising."),
    source: { title: L4("주몽골 한국대사관 「사증 대리신청 업체 등록 공고」(2026-11-23)", "Korean Embassy in Mongolia: Registration of visa application agencies (2026-11-23)"), url: "https://overseas.mofa.go.kr/mn-ko/brd/m_373/view.do?seq=1339567" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-30",
    dates: [{ id: "visa-agent-list-20261216", kind: "result", start: "2026-12-16", label: L4("대사관 비자 대리신청 등록 업체 발표(예정)", "Embassy list of registered visa agencies (planned)") }],
    forYou: null,
    action: { label: L4("KVAC 공식 누리집", "KVAC official site"), url: "https://www.visaforkorea.mn/" }
  },
  {
    id: "gks-2027-u",
    channel: "scholarship",
    status: "official",
    title: L4("2027 정부초청장학생(GKS) 학부: 대사관 접수는 끝났고 1월 7일 발표", "2027 GKS undergraduate: embassy applications have closed, results on Jan 7"),
    points: [
      L4("2027 학부 장학생 대사관 전형은 몽골에서 4명을 뽑아요. 일반 전형 2명, 지방 대학에만 지원하는 R-GKS 전형 2명이에요. 접수는 2026년 9월 15~30일에 끝났어요.", "The 2027 undergraduate embassy track selects 4 students from Mongolia: 2 in the general track and 2 in R-GKS, which applies to regional universities only. Applications ran Sep 15–30, 2026 and have closed."),
      L4("지원 조건은 만 25세 미만(2002년 3월 1일 이후 출생), 고등학교 졸업 또는 졸업 예정, 본인과 부모 모두 외국 국적이에요. TOPIK 3급 이상이면 가산점이 있어요.", "You must be under 25 (born on or after Mar 1, 2002), have finished or be finishing high school, and you and both parents must hold non-Korean nationality. TOPIK level 3 or higher earns extra points."),
      L4("장학생은 한국어연수 1년과 학위 과정 동안 등록금(학기당 500만 원 한도), 왕복 항공료, 학업장려금(학위 기간 한 해 1,440만 원)을 받아요. 최종 합격 발표는 2027년 1월 7일 예정이에요.", "Scholars get one year of Korean training plus the degree, with tuition (up to ₩5,000,000 a semester), round-trip airfare and a stipend (₩14,400,000 a year during the degree). Final results are planned for Jan 7, 2027.")
    ],
    source: { title: L4("주몽골 한국대사관 「2027 정부초청 외국인(몽골국적) 학부 장학생 모집」", "Korean Embassy in Mongolia: 2027 GKS undergraduate call"), url: "https://overseas.mofa.go.kr/mn-ko/brd/m_373/view.do?seq=1339551" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    dates: [{ id: "gks-2027-u-final", kind: "result", start: "2027-01-07", label: L4("GKS 학부 최종 합격 발표(예정)", "GKS undergraduate final results (planned)") }],
    forYou: "gksGrade",
    criteria: { gradePct: 80, of: L4("고등학교 전 학년 성적", "all high school years"), other: L4("또는 석차 상위 20% 안, 또는 CGPA 2.64/4.0 이상", "or the top 20% of your class, or a CGPA of 2.64/4.0 or higher") },
    action: null
  },
  // 2026-12-02 자료 회차: Study in Korea 장학금 공지 본문과 첨부 안내문(PDF, 2026-12-02 자)에서 직접 읽었다.
  {
    id: "gks-2027-u-round2",
    channel: "scholarship",
    status: "official",
    title: L4("2027 GKS 학부 대사관 전형 2차 결과가 나왔어요", "Round 2 results are out for the 2027 GKS undergraduate embassy track"),
    points: [
      L4(
        "국립국제교육원이 2026년 12월 2일에 2027 GKS 학부 대사관 전형의 2차 선발 결과를 발표했어요. 2차 대상자는 Study in Korea 누리집에 로그인해 마이페이지에서 결과를 확인하세요.",
        "On Dec 2, 2026, NIIED announced the round 2 results for the 2027 GKS undergraduate embassy track. Round 2 candidates should log in to the Study in Korea site and check the result on My Page."
      ),
      L4(
        "2차에 붙은 사람은 지금 대학의 3차 심사를 받고 있어요. 대학 심사는 12월 23일 18시에 끝나고, 결과는 12월 24일 10시에 마이페이지에 나올 예정이에요(모두 한국 시간). 대학이 면접을 보거나 서류를 더 달라고 할 수 있으니 이메일과 전화를 자주 확인하세요.",
        "If you passed round 2, universities are now running round 3. Their evaluation ends at 18:00 KST on Dec 23, and results are planned for 10:00 KST on Dec 24 on My Page. Universities may interview you or ask for more documents, so check your email and phone often."
      ),
      L4(
        "3차에 붙으면 12월 29일 18시(한국 시간)까지 마이페이지에서 갈 대학 한 곳을 골라야 해요. 한 곳에만 붙었어도 꼭 골라야 하고, 한 번 확정하면 바꿀 수 없어요. 고른 뒤 상태가 「Selection Completed」로 바뀌었는지 확인하세요. 최종 합격 발표는 2027년 1월 7일 예정이에요.",
        'If you pass round 3, choose one university on My Page by 18:00 KST on Dec 29, even if only one accepted you. The choice cannot be changed once confirmed; check that the status shows "Selection Completed". Final results are planned for Jan 7, 2027.'
      )
    ],
    note: L4(
      "졸업예정 증명서나 임시 졸업증명서로 지원했다면 정식 졸업증명서(또는 졸업장)와 최종 성적증명서를 12월 31일까지 국립국제교육원에 내야 해요. 서류는 아포스티유나 영사 확인을 받아야 하고, 한국어나 영어가 아니면 인증 번역문을 붙여요. 기한까지 내지 않으면 탈락하거나 장학금이 취소될 수 있어요. 지원한 뒤 TOPIK 5급이나 6급을 땄거나, 유효한 5 · 6급이 이미 있는데 알리지 않았다면 12월 24일까지 성적증명서를 이메일로 내세요. 유효한 5 · 6급이면 한국어연수 1년을 면제받고 2027년 3월에 바로 학위 과정을 시작해요. 제109회 PBT와 제16회 IBT 성적까지 인정돼요. 졸업 서류를 보낼 우편 주소와 성적증명서를 보낼 이메일 주소는 공지에 첨부된 안내문에 있어요.",
      "If you applied with an expected or provisional graduation certificate, send your official graduation certificate (or diploma) and final transcript to NIIED by Dec 31, apostilled or consular-confirmed, with a certified translation if not in Korean or English. Missing the deadline may lead to disqualification or cancellation. If you have a valid TOPIK level 5 or 6 not yet reported, email the certificate by Dec 24 to skip the one-year Korean program and start your degree in March 2027. Scores up to PBT round 109 and IBT round 16 count. The mailing and email addresses are in the attached notice."
    ),
    source: { title: L4("Study in Korea 장학금 공지 「[Embassy Track-2nd Round Result] 2027 GKS Undergraduate Degree Program」(2026-12-02)", "Study in Korea scholarship notice: [Embassy Track-2nd Round Result] 2027 GKS Undergraduate Degree Program (2026-12-02)"), url: "https://www.studyinkorea.go.kr/ko/notice/scholarshipsRead.do?nttId=4546&bbsId=BBSMSTR_000000000461&boardSort=3" },
    checkedAt: "2026-12-03",
    postedAt: "2026-12-02",
    dates: [
      { id: "gks-2027-u-round3-result", kind: "result", start: "2026-12-24", label: L4("GKS 학부 3차(대학 심사) 결과 발표(예정)", "GKS undergraduate round 3 (university) results (planned)") },
      { id: "gks-2027-u-topik-cert", kind: "deadline", start: "2026-12-24", label: L4("GKS 학부 TOPIK 5 · 6급 성적증명서 제출 마감", "GKS undergraduate TOPIK level 5–6 certificate deadline") },
      { id: "gks-2027-u-univ-choice", kind: "deadline", start: "2026-12-29", label: L4("GKS 학부 최종 대학 고르기 마감", "GKS undergraduate final university choice deadline") },
      { id: "gks-2027-u-grad-cert", kind: "deadline", start: "2026-12-31", label: L4("GKS 학부 정식 졸업증명서 제출 마감", "GKS undergraduate official graduation certificate deadline") }
    ],
    forYou: null,
    action: { label: L4("Study in Korea 열기", "Open Study in Korea"), url: "https://www.studyinkorea.go.kr/" }
  },
  {
    id: "gks-2027-g",
    channel: "scholarship",
    status: "official",
    title: L4("2027 GKS 대학원 장학생은 아직 공고 전이에요", "2027 GKS graduate scholarships have not been announced yet"),
    points: [
      L4("2027 대학원 장학생 요강은 아직 Study in Korea에 올라오지 않았어요. 2026년에는 2월 2일에 요강이 올라왔어요.", "The 2027 graduate guidelines are not on Study in Korea yet. In 2026 they were posted on Feb 2."),
      L4("2026년 몽골 대사관 전형은 2월 12~25일에 접수했고 일반과정 13명을 뽑았어요.", "In 2026 the Mongolia embassy track took applications Feb 12–25 and selected 13 students for the general program."),
      L4("2026년 기준 지원 조건은 40세 미만, 학사 또는 석사 졸업, 직전 과정 평균 80% 이상이에요. 2027년 요강이 나오면 다시 확인하세요.", "The 2026 requirements were: under 40, a bachelor’s or master’s degree, and an average of 80% or higher in your last program. Check again when the 2027 guidelines come out.")
    ],
    source: { title: L4("Study in Korea 「정부초청 장학금」 안내", "Study in Korea: Government scholarships"), url: "https://www.studyinkorea.go.kr/ko/plan/scholarship.do" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    dates: [],
    forYou: null,
    action: null
  },
  {
    id: "scam-visa-guarantee",
    channel: "scam",
    status: "official",
    title: L4("「비자를 받아 준다」는 말은 믿지 마세요", "Do not trust anyone who promises you a visa"),
    points: [
      L4("비자는 대사관이 심사해서 내줘요. KVAC는 어떤 개인이나 제3자도 비자 발급을 보장할 수 없다고 공지했어요(2026-01-23).", "Visas are reviewed and issued by the embassy. KVAC has announced that no individual or third party can guarantee a visa (2026-01-23)."),
      L4("KVAC 예약은 무료이고 이메일과 전화로만 받아요. 비자 수수료와 서비스 수수료는 신청할 때 KVAC에서 내요.", "KVAC appointments are free and taken only by email and phone. Visa and service fees are paid at KVAC when you apply."),
      L4("대사관은 정해진 수수료보다 많은 돈을 요구하면 사기라고 경고했어요(2026-02-06 취업비자 안내). 의심스러우면 대사관이나 KVAC에 알리세요.", "The embassy has warned that asking for more than the set fee is a scam (2026-02-06, work visa notice). If something seems wrong, tell the embassy or KVAC.")
    ],
    source: { title: L4("KVAC 몽골 「Important Notices」", "KVAC Mongolia: Important Notices"), url: "https://www.visaforkorea.mn/important-notices" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    dates: [],
    forYou: null,
    action: { label: L4("KVAC 공식 누리집", "KVAC official site"), url: "https://www.visaforkorea.mn/" }
  },
  {
    id: "scam-check-university",
    channel: "scam",
    status: "official",
    title: L4("지원하기 전에 인증 대학인지 확인하세요", "Check that the university is certified before you apply"),
    points: [
      L4("교육부와 법무부가 교육국제화역량을 인증한 대학은 학위과정 181곳, 어학연수과정 123곳이에요. 인증 기간은 2026년 3월부터 2030년 2월까지지만, 해마다 점검해 기준에 못 미치면 인증이 취소되니 지원할 때 명단을 다시 확인하세요.", "The Ministry of Education and the Ministry of Justice have certified 181 universities for degree programs and 123 for language programs, from Mar 2026 to Feb 2030. Certification is checked every year and can be withdrawn, so check the list again when you apply."),
      L4("2026년 2학기부터 1년 동안 비자 발급이 제한되는 대학이 학위과정 16곳, 어학연수과정 4곳 있어요. 같은 대학도 과정마다 따로 정해지니 내가 갈 과정으로 확인하세요.", "For one year from the second semester of 2026, visas are restricted at 16 universities for degree programs and 4 for language programs. Degree and language tracks are judged separately, so check the track you plan to join."),
      L4("KVAC도 학생비자를 신청하기 전에 Study in Korea의 인증 대학 명단에서 학교를 확인하라고 안내해요.", "KVAC also tells students to check the school against the certified list on Study in Korea before applying for a student visa.")
    ],
    source: { title: L4("법무부 · 교육부 「2025년 교육국제화역량 인증 결과」 보도자료(2026-02-12)", "Ministries of Justice and Education: 2025 certification results (2026-02-12)"), url: "https://www.moj.go.kr/bbs/moj/182/603491/artclView.do" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    dates: [],
    forYou: null,
    action: { label: L4("Study in Korea 인증 대학 명단", "Study in Korea certified list"), url: "https://www.studyinkorea.go.kr/ko/plan/certifiedUniversity.do" }
  },
  {
    id: "scam-agency-registration",
    channel: "scam",
    status: "announced",
    title: L4("해외 유학원 등록제는 아직 계획이에요", "Registration of overseas study agencies is still only a plan"),
    points: [
      L4("법무부는 2026-10-07에 재외공관과 함께 요건을 갖춘 현지 유학원을 골라 공개하고 관리하는 「해외 유학원 등록제」 계획을 발표했어요.", "On 2026-10-07 the Ministry of Justice announced a plan to select, publish and manage qualified local study agencies together with embassies."),
      L4("추진 일정은 「2027년 하반기까지」로 적혀 있고 시행일은 정해지지 않았어요. 시범 운영할 공관도 공개되지 않았어요.", "The plan says “by the second half of 2027”; no start date has been set, and the pilot embassies have not been named."),
      L4("법무부는 도입 이유로 유학원의 과도한 수수료, 부정확한 정보, 허위 서류 작성을 들었어요. 시행 전인 지금은 대학 요강과 KVAC 안내를 직접 확인하세요.", "The ministry cited excessive agency fees, inaccurate information and false documents. Until it starts, check university guides and KVAC notices yourself.")
    ],
    source: { title: L4("법무부 2026-10-07 보도자료", "Ministry of Justice press release, 2026-10-07"), url: "https://www.moj.go.kr/bbs/moj/182/611170/artclView.do" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-21",
    dates: [],
    forYou: null,
    action: null
  },
  // 취업 채널 첫 글(2026-11-27, 자료갱신 설계): 하이코리아 체류민원 자격별 안내 매뉴얼(2026-11-16 판) · Study in Korea 시간제 취업 안내에서 직접 읽었다.
  // 개별 채용 공고는 싣지 않는다(결정 11-10 BM v1.16 ⑤).
  {
    id: "jobs-parttime-d2-d4",
    channel: "jobs",
    status: "official",
    title: L4("아르바이트는 허가부터: 유학생 · 어학연수생이 한 주에 일할 수 있는 시간", "Part-time work starts with a permit: weekly hours for students and language trainees"),
    points: [
      L4(
        "유학(D-2) · 어학연수(D-4) 학생은 아르바이트를 시작하기 전에 시간제 취업 허가를 받아야 해요. 근로계약서와 대학 유학생 담당자의 확인서를 갖춰 온라인이나 방문으로 신청해요. 허가 없이 일하면 법에 따라 처벌받아요. 건설업에서 허가 없이 일하다 걸리면 처음이라도 한국을 떠나야 해요.",
        "D-2 and D-4 students need a part-time work permit before starting a job. Apply online or in person with a work contract and a form from your school’s international office. Working without a permit is punished. If caught in construction work without one, you must leave Korea, even the first time."
      ),
      L4(
        "학위과정 학생은 한국어 기준을 채우면 학기 중 주중에 전문학사 · 학사 25시간, 석 · 박사 30시간까지 일할 수 있어요. 이때 주말 · 방학에는 시간 제한이 없어요. 기준을 못 채우면 10시간(석 · 박사 15시간)이에요. 기준은 전문학사 · 학사 1~2학년 TOPIK 3급, 학사 3~4학년 · 석 · 박사 TOPIK 4급 등이에요.",
        "Degree students meeting the Korean requirement may work 25 hours a week on weekdays in term (graduate: 30), unlimited on weekends and vacations. Otherwise 10 hours (graduate: 15). Requirement: TOPIK 3 for associate and bachelor’s years 1–2, TOPIK 4 for years 3–4 and graduate, or equivalent."
      ),
      L4(
        "어학연수생은 자격을 받은 날(비자로 들어왔으면 입국일)부터 6개월이 지나야 신청할 수 있어요. TOPIK 2급 등 기준을 채우면 주 20시간, 못 채우면 10시간이에요. 일을 구하기 전에 학교 유학생 담당자와 하이코리아(1345)에 본인 조건을 확인하세요.",
        "Language trainees can apply 6 months after getting their status (or after entry, if they came on a visa). With TOPIK 2 or equivalent they can work 20 hours a week; otherwise 10. Before looking for work, check your case with your school’s international office and HiKorea (1345)."
      )
    ],
    note: L4(
      "하이코리아 체류 매뉴얼(2026-11-16 판)에는 더 자세한 기준이 있어요. 허가 없이 일하다 두 번째로 걸리면 강제퇴거돼요. 건설업 · 배달업 · 유흥업에서 걸리면 횟수와 상관없이 원칙적으로 강제퇴거나 출국명령을 받아요. 배달 라이더 · 택배 기사 · 대리기사 일은 허가되지 않고, 제조업은 한국어 4급 이상일 때만 돼요. 일하는 곳이 바뀌면 미리 새로 허가를 받아야 해요. 한국어 기준을 채운 인증대학 재학생과 성적 · 한국어 우수자는 주중 5시간을 더 받아요. 법무부가 2026-10-07에 발표한 허가 기준 변경 계획은 이 매뉴얼에 아직 들어 있지 않아요.",
      "The HiKorea stay manual (Nov 16, 2026) has more detail. A second catch for working without a permit means deportation. A catch in construction, delivery or adult entertainment means deportation or an order to leave in principle, even the first time. Delivery rider, courier and designated driver jobs are not allowed; factory work needs Korean level 4. If you change workplaces, get a new permit first. Certified-university students and top performers who meet the Korean requirement get 5 more weekday hours. The Ministry of Justice’s plan announced on 2026-10-07 is not in the manual yet."
    ),
    source: { title: L4("Study in Korea 「거주 자격 및 체류 기간」 시간제 취업 안내", "Study in Korea: Residence status and period of stay (part-time work)"), url: "https://www.studyinkorea.go.kr/ko/life/residenceAndStayInfo.do" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-27",
    dates: [],
    // 설명 칸은 하이코리아 매뉴얼에서 왔다. 단추로 그 공지에 가게 한다(2026-11-29 최종 검수 F4).
    forYou: null,
    action: { label: L4("하이코리아 체류 매뉴얼 공지(2026-11-16 판)", "HiKorea stay manual notice (Nov 16, 2026 edition)"), url: "https://www.hikorea.go.kr/board/BoardNtcDetailR.pt?BBS_SEQ=1&BBS_GB_CD=BS10&NTCCTT_SEQ=1062&page=1" }
  },
  {
    id: "jobs-jobseeker-d10",
    channel: "jobs",
    status: "official",
    title: L4("졸업 뒤 한국에서 일자리를 찾을 때: 구직(D-10) 자격", "Looking for work in Korea after graduation: job-seeker status (D-10)"),
    points: [
      L4(
        "한국 대학에서 유학(D-2)으로 전문학사 이상 학위를 받으면 구직(D-10-1) 자격으로 바꿔 일자리를 찾을 수 있어요. 졸업 뒤 처음 바꿀 때는 점수제 심사 없이 1년을 받을 수 있어요. 졸업 뒤 출국했어도 졸업일로부터 1년 안에 구직 비자를 받으면 같은 특례를 받아요.",
        "With an associate degree or higher earned on D-2 at a Korean university, you can switch to job-seeker status (D-10-1). Your first switch after graduation can give 1 year with no points test. If you left Korea, the same rule applies when you get a job-seeker visa within 1 year of graduating."
      ),
      L4(
        "1년 뒤 연장할 때는 점수제를 적용해요. 졸업 3년 안이고 유효한 TOPIK 4급 이상(또는 사회통합프로그램 4단계 중간평가 합격)이 있으면 점수제 없이 연장할 수 있어요. 이때 구직 자격으로 머무는 기간은 모두 합해 최대 3년이고, 한 번에 1년씩 받아요.",
        "Extensions after the first year use the points test. If you are within 3 years of graduating and hold a valid TOPIK level 4 or higher (or passed the KIIP level 4 midterm test), you can extend without it. You can then stay on job-seeker status for up to 3 years in total, 1 year at a time."
      ),
      L4(
        "구직 자격으로는 구직활동과 「정식 취업 전에 연수비를 받고 행하는 단기 인턴과정」을 할 수 있어요. 인턴은 교수(E-1)~특정활동(E-7)에 해당하는 분야여야 하고, 시작한 날부터 15일 안에 출입국 · 외국인관서에 신고해요. 같은 회사에서 하는 인턴은 모두 합해 1년까지예요.",
        "On job-seeker status you may look for work and do “a short internship, paid a training allowance, before formal employment”. Internships must be in E-1 to E-7 fields, and you report one to immigration within 15 days of starting. Internships at one company are capped at 1 year in total."
      )
    ],
    note: L4(
      "졸업 3년 안이고 TOPIK 4급 이상이나 사회통합프로그램 4단계 이상을 이수했으며 전문 취업 자격(E-1~E-7)으로 머문 적이 없다면 시간제 취업 허가를 받아 아르바이트를 할 수 있어요. 주중 25시간(사회통합프로그램 5단계 이상은 30시간)까지 일할 수 있고, 주말 · 공휴일에는 시간 제한이 없어요. 제조업은 사회통합프로그램 4단계 이상만 돼요. 허가 수수료는 12만 원이에요. 허가 전에 일하면 구직자와 고용주 모두 처벌될 수 있어요. 점수제로 연장하면 점수에 따라 상한이 1년 또는 3년이에요. Study in Korea 안내에는 옛 기준(한 번에 6개월씩 최대 2년, 한 회사 인턴 6개월)이 남아 있어요. 본인 상황은 하이코리아(1345)나 출입국 · 외국인청에 확인하세요.",
      "Within 3 years of graduating, with TOPIK 4 or KIIP level 4 and no past stay on E-1 to E-7 work status, you can get a part-time work permit. You may work up to 25 weekday hours (30 with KIIP level 5), with no limit on weekends and public holidays. Factory work needs KIIP level 4. The permit fee is ₩120,000. Working before the permit can get you and the employer punished. Under the points test, the cap is 1 or 3 years by score. Study in Korea still lists old limits (6 months at a time, 2 years max, 6-month internships per company). Check your case with HiKorea (1345) or your immigration office."
    ),
    source: { title: L4("하이코리아 「체류자격별 통합 안내 매뉴얼」(2026-11-16 체류민원 매뉴얼)", "HiKorea: Stay manual by status (Nov 16, 2026 edition)"), url: "https://www.hikorea.go.kr/board/BoardNtcDetailR.pt?BBS_SEQ=1&BBS_GB_CD=BS10&NTCCTT_SEQ=1062&page=1" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-27",
    dates: [],
    forYou: null,
    action: { label: L4("하이코리아 전자민원 안내", "HiKorea e-applications"), url: "https://www.hikorea.go.kr/cvlappl/CvlapplInfoPageR.pt" }
  },
  // 2026-11-30 법무부 보도자료와 그 첨부(hwpx)에서 직접 읽었다. 적발 수와 플랫폼 요청 사항은 첨부에만 있다.
  {
    id: "jobs-delivery-crackdown",
    channel: "jobs",
    status: "official",
    title: L4("외국인 불법 배달 단속과 계정 · 계좌 빌려주기 수사가 늘어요", "More checks on illegal delivery work by foreigners and on lending accounts"),
    points: [
      L4(
        "법무부는 2026년 11월 27일 배달 플랫폼 업체 여섯 곳과 간담회를 열고, 경찰청 등과 함께 외국인 불법 배달을 합동 단속하겠다고 밝혔어요(2026-11-30 보도자료). 2026년 1~10월에 취업 자격 없이 배달 일을 하다 적발된 외국인은 1,347명으로, 2025년 한 해 67명의 약 20배예요.",
        "On Nov 27, 2026 the Ministry of Justice met six delivery platforms and announced joint checks on illegal delivery work by foreigners with police and others (press release, Nov 30). In Jan–Oct 2026, 1,347 foreigners were caught delivering without work status, about 20 times the 67 in all of 2025."
      ),
      L4(
        "불법 배달에 쓰이는 배달 계정이나 배달 대금을 받는 계좌를 빌려주는 일과, 이를 조직적으로 알선하는 일은 경찰과 함께 수사해요. 배달 계정이나 통장을 빌려 달라는 부탁은 거절하세요.",
        "Lending a delivery account, or the bank account that receives delivery pay, for illegal delivery work, and organizing such lending, will be investigated together with the police. Say no if someone asks to borrow your delivery account or bank account."
      ),
      L4(
        "법무부는 플랫폼에 한 사람당 배달 계정 하나만 허용하고, 실제 배달원이 계정 주인과 같은 사람인지 수시로 확인하라고 요청했어요. 외국인이 배달원으로 등록할 때와 체류 기간이 끝나거나 체류 자격이 바뀔 때는 그 사람이 배달 일을 할 수 있는지 플랫폼이 확인하도록 요청했어요.",
        "The ministry asked platforms to allow one delivery account per person and to check often that the rider is the account holder. For foreigners, platforms are to check whether they may do delivery work when they register and again when their stay ends or their status changes."
      )
    ],
    note: L4("유학 · 어학연수 학생은 시간제 취업 허가를 받아도 배달 라이더 일은 할 수 없어요(하이코리아 체류 매뉴얼 2026-11-16 판). 할 수 있는 아르바이트와 허가 받는 법은 이 채널의 「아르바이트는 허가부터」 글에 있어요.", "Students and language trainees may not work as delivery riders even with a part-time work permit (HiKorea stay manual, Nov 16, 2026 edition). For the part-time work they may do and how to get a permit, see “Part-time work starts with a permit” in this channel."),
    source: { title: L4("법무부 2026-11-30 보도자료 「외국인 불법 배달라이더 근절을 위해 배달 플랫폼 업체와 간담회 개최」", "Ministry of Justice press release, 2026-11-30: meeting with delivery platforms to stop illegal delivery work by foreigners"), url: "https://www.moj.go.kr/bbs/moj/182/612783/artclView.do" },
    checkedAt: "2026-12-03",
    postedAt: "2026-11-30",
    dates: [],
    forYou: null,
    action: null
  }
].map((p) => freezePost(p)));
var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function monthDay(d, en, baseYear) {
  const [y, m, day] = d.split("-").map(Number), yr = baseYear !== void 0 && y !== baseYear;
  return en ? `${MON[m - 1]} ${day}${yr ? `, ${y}` : ""}` : `${yr ? `${y}년 ` : ""}${m}월 ${day}일`;
}
function programDates(program) {
  const rounds = program.applyRounds;
  if (program.example || !Array.isArray(rounds) || !rounds.length) return [];
  const who = L4(`${program.name.ko}${program.level !== "language" ? " 학부" : ""}`, `${program.name.en}${program.level !== "language" ? " undergraduate" : ""}`);
  const dates = rounds.map(([start, end], i) => ({
    id: `univ-${program.id}-${start}`,
    kind: "apply",
    start,
    end,
    label: rounds.length > 1 ? L4(`${i + 1}차 원서 접수`, `Round ${i + 1} applications`) : L4("원서 접수", "Applications"),
    who
  }));
  for (const deadline of deadlineDates(program.id)) dates.push({ ...deadline, who });
  return dates.sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
}
function univPosts(programs) {
  const posts = [];
  programs.forEach((p) => {
    const dates = programDates(p);
    if (!dates.length) return;
    const rounds = p.applyRounds, many = rounds.length > 1, base = Number(rounds[0][0].slice(0, 4));
    const span = (r, en) => `${monthDay(r[0], en, base)} – ${monthDay(r[1], en, base)}`;
    const roundsText = L4(
      `접수 기간(${base}년): ${rounds.map((r, i) => `${many ? `${i + 1}차 ` : ""}${span(r, false)}`).join(", ")}.`,
      `Application periods (${base}): ${rounds.map((r, i) => `${many ? `round ${i + 1} ` : ""}${span(r, true)}`).join(", ")}.`
    );
    const korean = p.requires.topik ? L4(`TOPIK ${p.requires.topik}급 이상이 필요해요. 다른 길도 있는지 요강에서 확인하세요.`, `TOPIK level ${p.requires.topik} or higher is required. Check the guide for other ways to qualify.`) : L4("한국어 성적이 없어도 지원할 수 있어요.", "You can apply without a Korean test score.");
    const ug = p.level !== "language";
    posts.push(freezePost({
      id: "univ-" + p.id,
      channel: "univ",
      status: "official",
      title: L4(`${p.name.ko}${ug ? " 학부" : ""}${p.term ? ` ${p.term.ko}` : ""} 원서 접수`, `${p.name.en}${ug ? " undergraduate" : ""}${p.term ? `, ${p.term.en}` : ""}: applications`),
      points: [roundsText, korean, L4("대학이 공개한 모집 요강에서 옮겼어요. SYNK와 협약한 대학은 아니에요.", "Taken from the university’s published admissions guide. Not a SYNK partner university.")],
      // 새 글 판단은 요강을 실은 날로 한다. 확인일(checkedAt)은 하루 두 번 오르므로 쓰지 않는다(자료갱신 설계 검토 D3).
      source: p.source,
      checkedAt: p.checkedAt,
      postedAt: p.postedAt,
      dates,
      // 과정 자료에는 요강 주소만 있고 접수처 주소가 없다(원광대 학부는 방문 · 우편 접수). 접수처 단추를 걸지 않는다.
      forYou: "program",
      programId: p.id,
      action: null
    }));
  });
  return posts;
}
function allPosts(programs, posts = POSTS) {
  return [...posts, ...univPosts(programs)];
}
var dueDay = (d) => d.kind === "apply" ? d.end : d.start;
var endDay = (d) => d.kind === "apply" ? d.end : d.start;
function dateStatus(d, now = /* @__PURE__ */ new Date()) {
  if (d.cancelled) return { state: "cancelled", days: null };
  if (d.kind === "apply") {
    const toStart = daysUntil(d.start, now);
    if (toStart !== null && toStart > 0) return { state: "before", days: toStart };
    const toEnd = daysUntil(d.end, now);
    return toEnd === null ? { state: "past", days: null } : { state: "open", days: toEnd };
  }
  const days = daysUntil(d.start, now);
  return days === null ? { state: "past", days: null } : { state: "soon", days };
}
function findDate(posts, id) {
  for (const post2 of posts) for (const date of post2.dates) if (date.id === id) return { post: post2, date };
  return null;
}
function upcomingDates(posts, saved, now = /* @__PURE__ */ new Date()) {
  const rows = [];
  let missing = 0;
  for (const s of saved) {
    const hit = findDate(posts, s.id);
    if (!hit) {
      missing++;
      continue;
    }
    const d = hit.date, end = endDay(d);
    const changed = s.start !== d.start || s.end !== end ? { start: s.start, end: s.end } : null;
    const status = dateStatus(d, now);
    rows.push({ ...hit, due: status.state === "before" ? d.start : dueDay(d), status, changed });
  }
  const byDue = (a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : 0;
  const gone = (r) => r.status.state === "past" || r.status.state === "cancelled";
  return { upcoming: rows.filter((r) => !gone(r)).sort(byDue), past: rows.filter(gone).sort(byDue).reverse(), missing };
}
function daysSince(dateText, now) {
  const t2 = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return Math.floor((t2 + 9 * 36e5) / 864e5) - Date.parse(dateText + "T00:00:00Z") / 864e5;
}
function isStalePost(post2, now = /* @__PURE__ */ new Date(), days = STALE_DAYS) {
  return daysSince(post2.checkedAt, now) > days;
}
function isNewPost(post2, now = /* @__PURE__ */ new Date(), days = NEW_DAYS) {
  return daysSince(post2.postedAt, now) < days;
}
function nextDate(post2, now = /* @__PURE__ */ new Date(), { skipDocs = false } = {}) {
  let best = null;
  for (const d of post2.dates) {
    if (skipDocs && d.docsDue) continue;
    const st = dateStatus(d, now);
    if (st.state === "past" || st.state === "cancelled") continue;
    const due = st.state === "before" ? d.start : dueDay(d);
    if (!best || due < best.due) best = { date: d, status: st, due };
  }
  return best;
}
var newest = (a, b) => a.postedAt < b.postedAt ? 1 : a.postedAt > b.postedAt ? -1 : 0;
function featuredPost(posts, now = /* @__PURE__ */ new Date()) {
  let best = null;
  for (const p of posts) {
    const n = nextDate(p, now, { skipDocs: true });
    if (n && (!best || n.due < best.due)) best = { post: p, due: n.due };
  }
  return best ? best.post : [...posts].sort(newest)[0] || null;
}
function latestPosts(posts, channelsOff = [], n = 2) {
  return posts.filter((p) => !channelsOff.includes(p.channel)).sort(newest).slice(0, n);
}
function postById(posts, id) {
  return posts.find((p) => p.id === id) || null;
}

// experiences/path-app/freshness.mjs
var DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
var DAY = 864e5;
var daysAgo = (date, now) => Math.floor((now + 9 * 36e5) / DAY) - Date.parse(date + "T00:00:00Z") / DAY;
function checkedRange(items) {
  const dates = (items || []).map((x) => x && x.checkedAt).filter((d) => typeof d === "string" && DATE_RE.test(d)).sort();
  return dates.length ? { oldest: dates[0], newest: dates[dates.length - 1] } : null;
}
function freshText(items, now = /* @__PURE__ */ new Date()) {
  const r = checkedRange(items);
  if (!r) return null;
  const t2 = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const year = Number(new Date(t2 + 9 * 36e5).toISOString().slice(0, 4));
  const ko = monthDay(r.oldest, false, year), en = monthDay(r.oldest, true, year);
  if (daysAgo(r.oldest, t2) <= 1) {
    const same2 = r.oldest === r.newest;
    return {
      fresh: true,
      ko: `공식 안내와 하루 두 번 대조해요. 이 목록의 자료는 모두 ${ko}${same2 ? "에" : " 이후에"} 다시 확인했어요.`,
      en: `We check these against the official sources twice a day. Everything in this list was rechecked ${same2 ? "on" : "on or after"} ${en}.`
    };
  }
  return {
    fresh: false,
    ko: `이 목록에서 가장 오래전에 확인한 자료는 ${ko}에 확인했어요.`,
    en: `The oldest check in this list is from ${en}.`
  };
}

// experiences/path-app/match.mjs
var MATCH_KEYS = Object.freeze(["education", "grade", "topik", "finance"]);
var num = (v, min, max) => typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
function countNeeds(programs) {
  return ["gradePct", "topik"].filter((k) => !Array.isArray(programs) || programs.some((p) => p.requires[k] > 0));
}
function readyToCount(profile2, programs) {
  return countNeeds(programs).every((k) => Number.isInteger(profile2?.[k]));
}
function matchProgram(profile2, program, rules) {
  const p = profile2 || {};
  const need = program.requires;
  const items = [];
  const edu = p.education === "graduated" || p.education === "expected" ? "ok" : p.education === "none" ? "lack" : "check";
  items.push({ key: "education", status: edu, need: need.education, mine: p.education ?? null, gap: null, rule: null });
  const grade2 = num(p.gradePct, 0, 100);
  items.push({ key: "grade", status: need.gradePct === 0 ? "ok" : grade2 === null ? "check" : grade2 >= need.gradePct ? "ok" : "lack", need: need.gradePct, mine: grade2, gap: grade2 === null ? null : Math.max(0, need.gradePct - grade2), rule: null });
  const topik = Number.isInteger(p.topik) ? num(p.topik, 0, MAX_TOPIK) : null;
  const topikStatus = need.topik === 0 ? "ok" : topik === null ? "check" : topik >= need.topik ? "ok" : "lack";
  items.push({ key: "topik", status: topikStatus, need: need.topik, mine: topik, gap: topik === null ? null : Math.max(0, need.topik - topik), rule: null });
  const rule = financeRule(rules, program.visa, program.region);
  const funds = num(p.fundsWon, 0, Number.MAX_SAFE_INTEGER);
  const firm = !!rule && rule.inCurrentGuide === true && !rule.stale;
  const fin = !firm || funds === null ? "check" : funds >= rule.won ? "ok" : "lack";
  items.push({ key: "finance", status: fin, need: rule ? rule.won : null, mine: funds, gap: rule && funds !== null ? Math.max(0, rule.won - funds) : null, rule, firm });
  const okCount = items.filter((i) => i.status === "ok").length;
  const canApplyAcademically = items[1].status === "ok" && items[2].status === "ok";
  const fits = canApplyAcademically && items.every((i) => i.status !== "lack");
  return { items, okCount, canApplyAcademically, fits };
}
function programCost(profile2, program) {
  const topik = Number.isInteger(profile2?.topik) ? num(profile2.topik, 0, MAX_TOPIK) : null;
  const level = topik ?? 0;
  const { tuition, dorm, living } = program.costs;
  let step = null;
  for (const s of program.scholarship) if (level >= s.topik) step = s;
  const scholarship = step ? scholarshipAmount(program, step) : 0;
  const rate = !step ? 0 : typeof step.tuitionRate === "number" ? step.tuitionRate : null;
  const known = tuition + (dorm ?? 0) + (living ?? 0);
  const missing = ["dorm", "living"].filter((k) => program.costs[k] === null);
  const total = known - scholarship;
  const oneTimeCosts = program.oneTimeCosts ?? [];
  const oneTimeWon = oneTimeCosts.reduce((sum, item2) => sum + annualizeWon(item2.won, item2.period), 0);
  const next = program.scholarship.find((s) => s.topik > level && scholarshipAmount(program, s) > scholarship) || null;
  const nextLevel = next ? { topik: next.topik, total: known - scholarshipAmount(program, next) } : null;
  return {
    tuition,
    dorm,
    living,
    scholarship,
    rate,
    stepTopik: step ? step.topik : null,
    total,
    nextLevel,
    missing,
    period: "perYear",
    source: program.source,
    checkedAt: program.checkedAt,
    oneTimeCosts,
    oneTimeWon,
    knownFirstYearWon: total + oneTimeWon
  };
}
function countFit(profile2, programs, rules, topik) {
  const p = topik === void 0 ? profile2 : { ...profile2 || {}, topik };
  if (!readyToCount(p, programs)) return null;
  return programs.filter((x) => matchProgram(p, x, rules).fits).length;
}
function routes(profile2, programs, rules, now = /* @__PURE__ */ new Date()) {
  const ready = readyToCount(profile2, programs);
  const topik = Number.isInteger(profile2?.topik) ? profile2.topik : null;
  const of = (level) => programs.filter((x) => x.level === level);
  const summarize = (list) => {
    const needs = list.map((x) => x.requires.topik).filter((n) => n > 0);
    const lowest = needs.length ? Math.min(...needs) : 0;
    const topikGap = topik === null ? null : Math.max(0, lowest - topik);
    if (!list.length) return { status: "none", count: 0, academic: 0, open: 0, total: 0, lowestTopik: lowest, topikGap };
    const matched = list.map((x) => [x, matchProgram(profile2, x, rules)]);
    const fit = matched.filter(([, m]) => m.fits);
    const academic = matched.filter(([, m]) => m.canApplyAcademically).length;
    const open = fit.filter(([x]) => ["open", "before"].includes(applyWindow(x, now).state)).length;
    const status = !ready ? "check" : fit.length ? "ok" : "lack";
    return { status, count: fit.length, academic, open, total: list.length, lowestTopik: lowest, topikGap };
  };
  return { languageFirst: summarize(of("language")), direct: summarize(of("undergraduate")) };
}

// experiences/path-app/work-hours.mjs
var POLICY = Object.freeze({
  status: "in-force",
  label: "시행 중",
  checkedAt: "2026-12-02",
  sources: Object.freeze([
    Object.freeze({ title: "Study in Korea 시간제 취업 안내", url: "https://www.studyinkorea.go.kr/ko/life/residenceAndStayInfo.do" }),
    Object.freeze({ title: "하이코리아 체류민원 자격별 안내 매뉴얼 2026-11-16판", url: "https://www.hikorea.go.kr/board/BoardNtcDetailR.pt?BBS_SEQ=1&BBS_GB_CD=BS10&NTCCTT_SEQ=1062&page=1" }),
    // 법령 열람 기록 날짜는 docs/시즌1_이야기지도_20261104.md §11-4에 따른다.
    Object.freeze({ title: "출입국관리법 제20조 체류자격 외 활동", checkedAt: "2026-11-05", url: "https://www.law.go.kr/lsLinkProc.do?joNo=002000&lsClsCd=L&lsNm=%EC%B6%9C%EC%9E%85%EA%B5%AD%EA%B4%80%EB%A6%AC%EB%B2%95&mode=11" })
  ])
});
var ANNOUNCEMENT = Object.freeze({
  status: "announced",
  label: "계획 발표",
  title: "시간제 취업 허가 기준 개편",
  announcedOn: "2026-10-07",
  effectiveOn: null,
  checkedAt: "2026-12-02",
  url: "https://www.moj.go.kr/bbs/moj/182/611170/artclView.do"
});
var CONDITIONS = Object.freeze([
  "근로계약서와 대학 담당자의 확인을 갖춰 해당 일자리의 허가를 먼저 받아야 합니다. 일터를 바꾸면 새 허가가 필요합니다.",
  "일반적인 아르바이트의 기준입니다. 실제 근무는 개인 허가서의 일터, 시간과 조건을 따라야 합니다.",
  "배달 라이더, 택배 기사, 대리운전은 허가되지 않습니다. 제조업은 한국어 4급 상당 이상의 증빙이 필요합니다.",
  "직전 학기 성적에 따라 허가가 제한될 수 있습니다. 표준 현장실습이나 지역 특례는 별도의 기준을 확인해야 합니다."
]);
var COURSES = /* @__PURE__ */ new Map([
  ["language", { visas: ["D-4", "D-4-1", "D-4-7"], required: 2, below: 10, qualified: 20 }],
  ["associate", { visas: ["D-2", "D-2-1", "D-2-7"], required: 3, below: 10, qualified: 25 }],
  ["undergraduate", { visas: ["D-2", "D-2-2", "D-2-7"], required: 3, below: 10, qualified: 25 }],
  ["graduate", { visas: ["D-2", "D-2-3", "D-2-4", "D-2-7"], required: 4, below: 15, qualified: 30 }]
]);
function calculateWorkHours(input = {}) {
  const {
    visa,
    course,
    year,
    topik,
    equivalentKorean = false,
    certified,
    recognizedExcellence = false,
    period,
    monthsSinceStatus,
    permitGranted
  } = input ?? {};
  const row2 = COURSES.get(course);
  const result = (kind, reason, weeklyHours = null, scope = null, weekendUncapped = false, weekdayBonusHours2 = 0) => ({
    kind,
    reason,
    weeklyHours,
    scope,
    weekendUncapped,
    weekdayBonusHours: weekdayBonusHours2,
    policy: POLICY,
    announcement: ANNOUNCEMENT,
    conditions: CONDITIONS
  });
  const visitingOrExchange = visa === "D-2-6" || visa === "D-2-8";
  if (!visitingOrExchange && !row2?.visas.includes(visa)) return result("needs-check", "unsupported-visa-course");
  if (permitGranted === false) return result("blocked", "permit-required", 0, "whole-week");
  if (visa === "D-2-8" || !visitingOrExchange && course === "language") {
    if (!Number.isSafeInteger(monthsSinceStatus) || monthsSinceStatus < 0) {
      return result("needs-check", "months-since-status");
    }
    if (monthsSinceStatus < 6) return result("blocked", "six-month-wait", 0, "whole-week");
  }
  if (permitGranted !== true) return result("needs-check", "permit-unknown");
  if (visitingOrExchange) return result("needs-check", "exchange-visit-hour-table");
  if (!["semester", "vacation"].includes(period)) return result("needs-check", "period");
  if (course === "undergraduate" && (!Number.isInteger(year) || year < 1 || year > 4)) {
    return result("needs-check", "undergraduate-year");
  }
  if (equivalentKorean !== null && typeof equivalentKorean !== "boolean") return result("needs-check", "equivalent-korean");
  if (!equivalentKorean && (!Number.isInteger(topik) || topik < 0 || topik > MAX_TOPIK)) {
    return result("needs-check", "topik");
  }
  const required = course === "undergraduate" && year >= 3 ? 4 : row2.required;
  if (!equivalentKorean && topik < required) {
    if (equivalentKorean === null) return result("needs-check", "equivalent-korean");
    return result("limited", "below-korean-standard", row2.below, "whole-week");
  }
  if (period === "vacation" && course !== "language") return result("uncapped", "degree-vacation", null, "whole-week");
  if (certified !== true && recognizedExcellence !== true && (typeof certified !== "boolean" || typeof recognizedExcellence !== "boolean")) {
    return result("needs-check", "preferential-status");
  }
  const bonus = certified === true || recognizedExcellence === true;
  const weekdayBonusHours = bonus ? 5 : 0;
  if (course === "language") {
    if (period === "vacation" && bonus) return result("needs-check", "language-vacation-bonus");
    return result("limited", bonus ? "preferential" : "standard", row2.qualified + weekdayBonusHours, "whole-week", false, weekdayBonusHours);
  }
  return result("limited", bonus ? "preferential" : "standard", row2.qualified + weekdayBonusHours, "weekdays", true, weekdayBonusHours);
}

// experiences/path-app/work-hours-ui.mjs
var esc4 = (value2) => String(value2 ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[char]);
var visas = ["D-2", "D-2-1", "D-2-2", "D-2-3", "D-2-4", "D-2-6", "D-2-7", "D-2-8", "D-4", "D-4-1", "D-4-7"];
var detailsByReason = {
  "unsupported-visa-course": ["비자와 과정을 선택해 주세요. 표에 없는 조합은 출입국 담당자에게 확인하세요.", "Select your visa and program. Check combinations outside this table with immigration."],
  "permit-required": ["이 일자리의 허가를 받은 뒤에 일을 시작할 수 있어요.", "Get a permit for this job before starting work."],
  "months-since-status": ["자격을 받은 날부터 지난 달 수를 확인해 주세요. 비자로 입국했다면 입국일부터 세세요.", "Check how many full months have passed since your status changed, or since entry if you entered on that visa."],
  "six-month-wait": ["자격을 받은 날이나 입국일부터 6개월이 지나야 신청할 수 있어요.", "You can apply once six months have passed since your change of status or entry."],
  "permit-unknown": ["현재 일자리의 시간제 취업 허가 여부를 확인해 주세요.", "Check whether you have a current part-time work permit for this job."],
  "exchange-visit-hour-table": ["공식 시간표에 교환·방문학생에게 적용할 과정이 지정돼 있지 않아요. 학교나 출입국 담당자에게 확인하세요.", "The official hours table does not specify which row covers exchange or visiting students. Check with your school or immigration."],
  period: ["계산할 기간을 선택해 주세요.", "Choose the period you want to check."],
  "undergraduate-year": ["학사 과정의 현재 학년을 선택해 주세요.", "Choose your current undergraduate year."],
  "equivalent-korean": ["이 과정에서 인정하는 대체 한국어 증빙이 있는지 확인해 주세요.", "Check whether your alternative proof of Korean meets this program’s requirement."],
  topik: ["유효한 TOPIK 급수나 인정받은 대체 증빙을 확인해 주세요.", "Check your valid TOPIK level or recognized alternative proof."],
  "preferential-status": ["이 과정의 인증 대학 여부와 본인의 성적 또는 한국어 우대 자격을 확인해 주세요.", "Check your program’s university accreditation and whether you qualify for a grade or Korean-language preference."],
  "language-vacation-bonus": ["공식 자료는 어학연수 우대 시간을 주중으로 명시해요. 방학에 적용할 시간은 별도 확인이 필요해요.", "The official guide specifies a weekday bonus for language trainees. Confirm how many hours apply during vacation."],
  "below-korean-standard": ["이 과정의 한국어 기준에 미달할 때 적용되는 시간이에요.", "These hours apply below the Korean-language requirement."]
};
var englishSources = {
  "Study in Korea 시간제 취업 안내": "Study in Korea part-time work guide",
  "하이코리아 체류민원 자격별 안내 매뉴얼 2026-11-16판": "HiKorea residence manual (16 Nov 2026)",
  "출입국관리법 제20조 체류자격 외 활동": "Immigration Act, Article 20"
};
var englishConditions = [
  "You need a work contract, confirmation from your school and permission for the specific job. Get a new permit before changing workplaces.",
  "These are the general part-time work rules. Follow the workplace, hours and conditions on your individual permit.",
  "Delivery riding, parcel delivery and designated driving are prohibited. Manufacturing requires proof of Korean equivalent to level 4 or above.",
  "Your previous semester’s grades can affect permission. Separate rules apply to standard work placements and regional exceptions."
];
var flag = (value2) => value2 === "yes" ? true : value2 === "no" ? false : null;
var number = (value2) => typeof value2 === "string" && /^\d+$/.test(value2) ? Number(value2) : null;
function renderWorkHours(view = {}) {
  const fields = view.workHours ?? {};
  const en = view.lang === "en";
  const L7 = (ko, english) => en ? english : ko;
  const newTab5 = `<span class="sr-only"> (${L7("새 탭에서 열림", "opens in new tab")})</span>`;
  const result = calculateWorkHours({
    visa: fields.visa,
    course: fields.course,
    period: fields.period,
    year: number(fields.year),
    topik: number(fields.topik),
    monthsSinceStatus: number(fields.monthsSinceStatus),
    permitGranted: flag(fields.permitGranted),
    equivalentKorean: flag(fields.equivalentKorean),
    certified: flag(fields.certified),
    recognizedExcellence: flag(fields.recognizedExcellence)
  });
  function select(key, label2, options) {
    const choices = [["", L7("확인 전", "Not sure yet")], ...options];
    return `<div class="sx-field"><label for="work-${key}">${esc4(label2)}</label><select id="work-${key}" data-action="workHoursChange" data-key="${key}">${choices.map(([value2, title]) => `<option value="${esc4(value2)}"${(fields[key] ?? "") === value2 ? " selected" : ""}>${esc4(title)}</option>`).join("")}</select></div>`;
  }
  const yesNo = [["yes", L7("예", "Yes")], ["no", L7("아니요", "No")]];
  const course = select("course", L7("과정", "Program"), [
    ["language", L7("어학연수", "Language training")],
    ["associate", L7("전문학사", "Associate degree")],
    ["undergraduate", L7("학사", "Bachelor’s degree")],
    ["graduate", L7("석사 또는 박사", "Master’s or doctorate")]
  ]);
  const year = fields.course === "undergraduate" ? select(
    "year",
    L7("학년", "Year of study"),
    ["1", "2", "3", "4"].map((n) => [n, L7(`${n}학년`, `Year ${n}`)])
  ) : "";
  const months = fields.course === "language" || fields.visa === "D-2-8" ? select(
    "monthsSinceStatus",
    L7("자격 취득 후 지난 달 수 (비자로 입국한 경우 입국일부터)", "Full months since status change or entry on this visa"),
    ["0", "1", "2", "3", "4", "5", "6"].map((n) => [n, n === "6" ? L7("6개월 이상", "6 months or more") : L7(`${n}개월`, `${n} month${n === "1" ? "" : "s"}`)])
  ) : "";
  const topik = select("topik", L7("유효한 TOPIK 급수", "Valid TOPIK level"), [
    ["0", L7("급수 없음", "No valid level")],
    ...["1", "2", "3", "4", "5", "6"].map((n) => [n, L7(`${n}급`, `Level ${n}`)])
  ]);
  let heading;
  if (result.kind === "limited") {
    heading = result.scope === "weekdays" ? L7(`주중 주 ${result.weeklyHours}시간까지`, `${result.weeklyHours} hours per week on weekdays`) : L7(`주말 포함 주 ${result.weeklyHours}시간까지`, `${result.weeklyHours} hours per week including weekends`);
  } else if (result.kind === "uncapped") heading = L7("방학 중 일반 기준 상한 없음", "No general weekly cap during vacation");
  else if (result.kind === "blocked") heading = L7("현재 근무 가능 시간은 0시간이에요", "Currently allowed hours: 0");
  else heading = L7("확인 필요", "More information needed");
  const reason = detailsByReason[result.reason];
  const sources = result.policy.sources.map((source) => {
    const title = en ? englishSources[source.title] || source.title : source.title;
    return `<li><a href="${esc4(source.url)}" target="_blank" rel="noopener noreferrer">${esc4(title)}${newTab5}</a> · ${L7("확인", "Checked")} ${esc4(source.checkedAt ?? result.policy.checkedAt)}</li>`;
  }).join("");
  const plan = result.announcement;
  return `<section class="sx-domain-panel" aria-labelledby="work-heading"><h2 class="sx-h" id="work-heading">${L7("내 아르바이트 가능 시간", "Check your part-time work hours")}</h2>
<div class="sx-row2">${select("visa", L7("비자", "Visa"), [...visas.map((id) => [id, id]), ["other", L7("그 밖의 비자", "Other visa")]])}${course}${year}${months}
${select("permitGranted", L7("현재 일자리의 유효한 취업 허가가 있나요?", "Do you have a valid permit for this job?"), yesNo)}
${select("period", L7("근무 기간", "Work period"), [["semester", L7("학기 중", "During term")], ["vacation", L7("방학", "Vacation")]])}
${topik}${select("equivalentKorean", L7("과정 기준을 충족하는 대체 한국어 증빙이 있나요?", "Do you have recognized alternative proof of Korean for this program?"), yesNo)}
${select("certified", L7("이 과정에 적용되는 인증 대학인가요?", "Does university accreditation apply to this program?"), yesNo)}
${select("recognizedExcellence", L7("성적 또는 한국어 우대 대상인가요?", "Do you qualify for the grade or Korean-language preference?"), yesNo)}</div>
<div class="sx-note is-box" data-work-result="${result.kind}"><strong>${esc4(heading)}</strong>
${reason ? `<p>${esc4(L7(...reason))}</p>` : ""}${result.weekendUncapped ? `<p>${L7("주말에는 일반 기준 시간 상한이 없어요.", "There is no general cap on weekends.")}</p>` : ""}
${result.weekdayBonusHours ? `<p>${L7(`이 시간에는 주중에만 쓸 수 있는 우대 ${result.weekdayBonusHours}시간이 포함돼요.`, `This total includes ${result.weekdayBonusHours} bonus hours for weekdays only.`)}</p>` : ""}
${["limited", "uncapped"].includes(result.kind) ? `<p>${L7("실제 근무는 개인 허가서의 일터와 시간 조건을 따르세요.", "Follow the workplace and hours on your individual permit.")}</p>` : ""}</div>
<details data-fold="work-hours-rules"><summary>${L7("시행 중인 기준과 예외, 변경 계획", "Current rules, exceptions and announced changes")}</summary>
<p><b>${en ? "In force" : esc4(result.policy.label)}</b></p><ul>${sources}</ul>
<ul>${result.conditions.map((condition, i) => `<li>${esc4(en ? englishConditions[i] ?? condition : condition)}</li>`).join("")}</ul>
<p><b>${en ? "Announced plan" : esc4(plan.label)}</b> · <a href="${esc4(plan.url)}" target="_blank" rel="noopener noreferrer">${en ? "Part-time work permit reform" : esc4(plan.title)}${newTab5}</a>
(${esc4(plan.announcedOn)}) · ${plan.effectiveOn ? esc4(plan.effectiveOn) : L7("시행일 미정", "Start date unconfirmed")} · ${L7("확인", "Checked")} ${esc4(plan.checkedAt)}</p></details></section>`;
}

// experiences/path-app/channel-ui.mjs
var esc5 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var svg2 = (p) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
var GO = svg2('<path d="M4 10h11.5M11 5.5 15.5 10 11 14.5"/>');
var BACK2 = svg2('<path d="M12.5 4.5 7 10l5.5 5.5"/>');
var NEXT = svg2('<path d="M7.5 4.5 13 10l-5.5 5.5"/>');
var ICON = {
  topik: svg2('<path d="M4 15.5 13.5 6l1.5 1.5L5.5 17H4z"/><path d="M12 7.5 13.5 9"/>'),
  visa: svg2('<path d="M6 3h6l3 3v11H6z"/><path d="M12 3v3h3M8.5 10h4M8.5 13h4"/>'),
  scholarship: svg2('<path d="M10 3.5l1.9 4 4.3.5-3.2 2.9.9 4.3L10 13.1l-3.9 2.1.9-4.3L3.8 8l4.3-.5z"/>'),
  scam: svg2('<path d="M10 3.5 17 16H3z"/><path d="M10 8.5v3.5M10 14.2v.1"/>'),
  univ: svg2('<path d="M2.5 8 10 4.5 17.5 8 10 11.5z"/><path d="M5.5 9.5v4c1.2 1.2 2.7 1.8 4.5 1.8s3.3-.6 4.5-1.8v-4"/>'),
  jobs: svg2('<path d="M3.5 7h13v9h-13z"/><path d="M7.5 7V5h5v2M3.5 11h13"/>')
};
var ON2 = svg2('<path d="m5 10.4 3.2 3.1L15 6.6"/>');
var CAL = svg2('<rect x="3.5" y="4.5" width="13" height="12" rx="2"/><path d="M3.5 8.5h13M7 3v3M13 3v3"/>');
function ctx(view) {
  const now = view.now || /* @__PURE__ */ new Date();
  const en = view.lang === "en";
  const L7 = (ko, e) => en ? e : ko;
  const pick2 = (o) => o ? en ? o.en : o.ko : "";
  const won2 = (n) => en ? `₩${n.toLocaleString("en-US")}` : n < 1e4 ? `${n.toLocaleString("ko-KR")}원` : n % 1e4 === 0 ? `${(n / 1e4).toLocaleString("ko-KR")}만 원` : `${Math.floor(n / 1e4).toLocaleString("ko-KR")}만 ${(n % 1e4).toLocaleString("ko-KR")}원`;
  const thisYear = Number(new Date((now instanceof Date ? now.getTime() : new Date(now).getTime()) + 9 * 36e5).toISOString().slice(0, 4));
  const md = (d) => monthDay(d, en, thisYear);
  return { now, en, L: L7, pick: pick2, won: won2, md, posts: view.posts || [], programs: view.programs || [], rules: view.rules || [], profile: view.profile, lang: en ? "en" : "ko", condOn: view.condOn !== false, store: ["account", "blocked", "wait"].includes(view.store) ? view.store : "tab", storeNote: String(view.storeNote || ""), persisted: view.persisted !== false, note: typeof view.note === "string" ? view.note : "" };
}
var channelOf = (id) => CHANNELS.find((c) => c.id === id) || null;
var newTab = (T2) => `<span class="sr-only"> (${T2.L("새 탭에서 열림", "opens in new tab")})</span>`;
var promise = (T2) => `<p class="sx-fine">${T2.L("이 결과는 입학이나 비자, 장학금 선발을 약속하지 않아요. 마지막 판단은 대학과 출입국, 장학 기관이 해요.", "This does not promise admission, a visa or a scholarship. The university, the immigration office and the scholarship body make the final decision.")}</p>`;
var storeLine = (T2) => (T2.store === "blocked" || T2.store === "wait") && T2.storeNote ? `<p class="sx-fine sx-store-line">${esc5(T2.storeNote)}</p>` : T2.store === "account" ? `<p class="sx-fine sx-store-line">${T2.L("넣은 날은 계정에 저장돼요. 달력에도 넣어 두면 잊지 않아요.", "Dates you add are saved to your account. Add them to your calendar too.")}</p>` : T2.persisted ? `<p class="sx-fine sx-store-line">${T2.L("넣은 날은 이 탭에만 있어요. 탭을 닫거나 로그아웃하면 사라지니 달력에도 넣어 두세요.", "Dates you add stay in this tab only. They disappear when you close the tab or sign out, so add them to your calendar too.")}</p>` : `<p class="sx-store is-warn sx-store-line">${T2.L("이 브라우저에서는 저장할 수 없어서 넣은 날을 지금 화면에서만 기억해요. 새로 고치면 사라지니 달력에 넣어 두세요.", "This browser cannot store dates, so they are remembered on this screen only and are lost on reload. Add them to your calendar.")}</p>`;
function leftText(status, T2) {
  const n = status.days, days = (k) => T2.L(`${k}일`, `${k} day${k === 1 ? "" : "s"}`);
  switch (status.state) {
    case "before":
      return { shown: T2.L(`시작 D-${n}`, `Opens in ${days(n)}`), said: T2.L(`${n}일 뒤 접수 시작`, `Opens in ${days(n)}`) };
    case "open":
      return n === 0 ? { shown: T2.L("오늘 마감", "Closes today"), said: T2.L("오늘 마감", "Closes today") } : { shown: T2.L(`마감 D-${n}`, `${days(n)} left`), said: T2.L(`마감까지 ${n}일 남음`, `${days(n)} left to apply`) };
    case "soon":
      return n === 0 ? { shown: T2.L("오늘", "Today"), said: T2.L("오늘", "Today") } : { shown: T2.L(`D-${n}`, `${days(n)} left`), said: T2.L(`${n}일 남음`, `${days(n)} left`) };
    case "cancelled":
      return { shown: T2.L("취소됨", "Cancelled"), said: T2.L("취소됨", "Cancelled") };
    default:
      return { shown: T2.L("지남", "Past"), said: T2.L("지난 날", "Past") };
  }
}
function spanText(d, T2) {
  if (d.kind !== "apply") return T2.md(d.start);
  const [sy, sm] = d.start.split("-"), [ey, em, ed] = d.end.split("-");
  if (!T2.en && sy === ey && sm === em) return `${T2.md(d.start)}~${Number(ed)}일`;
  return `${T2.md(d.start)} – ${T2.md(d.end)}`;
}
var near = (st) => (st.state === "open" || st.state === "soon") && st.days !== null && st.days <= 14;
function dayBox(d, st, T2) {
  const day = st.state === "before" ? d.start : dueDay(d);
  const [, m, dd] = day.split("-").map(Number);
  return `<span class="sx-day${near(st) ? " is-near" : ""}" aria-hidden="true"><small>${T2.en ? ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1] : `${m}월`}</small><b>${dd}</b></span>`;
}
function forYouLines(post2, view) {
  const T2 = view.T || ctx(view), p = T2.profile || {};
  const enter = (what) => ({ text: T2.L(`${what.ko}을 넣으면 나란히 보여 줘요.`, `Enter ${what.en} to see it side by side.`), cond: true });
  if (post2.forYou === "program") {
    const prog = programById(T2.programs, post2.programId);
    if (!prog) return [];
    if (isEmptyProfile(p)) return [{ text: T2.L("내 조건(한국어, 성적, 학력, 준비한 돈)을 넣으면 이 과정과 맞춰 봐요.", "Enter your conditions (Korean, grades, education, funds) to compare them with this program."), cond: true }];
    const m = matchProgram(p, prog, T2.rules);
    return [{ text: T2.L(`내 조건 4개 중 ${m.okCount}개 맞음. 「확인 필요」는 맞음으로 세지 않아요.`, `${m.okCount} of 4 conditions met. “To check” is not counted as met.`) }];
  }
  if (post2.forYou === "finance") {
    const lines = [];
    for (const [visa, name] of [["D-4", T2.L("어학연수(D-4)", "Language training (D-4)")], ["D-2", T2.L("유학(D-2)", "Study (D-2)")]]) {
      const parts2 = [["local", T2.L("지방 대학", "outside Seoul area")], ["metro", T2.L("수도권 대학", "Seoul area")]].map(([region, label2]) => {
        const r = financeRule(T2.rules, visa, region);
        if (!r) return null;
        const firm = r.inCurrentGuide === true && !r.stale;
        return firm ? `${label2} ${T2.won(r.won)}` : `${label2} ${T2.L("금액 확인 중(비교하지 않음)", "amount being confirmed (not compared)")}`;
      }).filter(Boolean);
      if (parts2.length) lines.push({ text: `${name}: ${parts2.join(", ")}` });
    }
    lines.push(p.fundsWon === null || p.fundsWon === void 0 ? enter({ ko: "준비한 돈", en: "your funds" }) : { text: T2.L(`내 값: ${T2.won(p.fundsWon)}`, `Yours: ${T2.won(p.fundsWon)}`) });
    const proof = proofRule(T2.rules, "D-2");
    if (proof) lines.push({ text: T2.L(`잔고 증명서는 비자 신청일 기준 ${proof.issuedWithinDays}일 안에 발급받고, 그 금액을 ${proof.heldDays}일 이상 유지해야 해요.`, `The balance certificate must be issued within ${proof.issuedWithinDays} days of the visa application, and the amount kept for at least ${proof.heldDays} days.`) });
    const waiver = announcedRules(T2.rules, "finance-waiver")[0];
    if (waiver) lines.push({ text: T2.L(`계획 발표: TOPIK ${waiver.topik}급이 있으면 이 증명을 면제하는 계획이 ${waiver.basis}에 발표됐어요. 시행일은 정해지지 않아 대조에 쓰지 않았어요.`, `Announced plan: waiving this proof for TOPIK level ${waiver.topik} was announced on ${waiver.basis}. No start date has been set, so it is not used here.`), plan: true });
    return lines;
  }
  if (post2.forYou === "gksGrade") {
    const c = post2.criteria;
    const rule = { text: T2.L(`기준: ${c.of ? `${c.of.ko} ` : ""}평균 ${c.gradePct}% 이상${c.other ? ` (${c.other.ko})` : ""}`, `Requirement: ${c.of ? `${c.of.en}, ` : ""}average of ${c.gradePct}% or higher${c.other ? ` (${c.other.en})` : ""}`) };
    return [rule, p.gradePct === null || p.gradePct === void 0 ? enter({ ko: "성적 평균", en: "your grade average" }) : { text: T2.L(`내 값: 평균 ${p.gradePct}%`, `Yours: ${p.gradePct}% average`) }];
  }
  if (post2.forYou === "topikExam") {
    const results = post2.dates.filter((d) => d.kind === "result" && !d.cancelled);
    const exam = (d) => T2.pick(d.label).replace(/ 성적 발표$| results$/, "");
    const rows = [];
    for (const prog of T2.programs) {
      if (prog.example || !Array.isArray(prog.applyRounds)) continue;
      prog.applyRounds.forEach((round, i) => {
        if (dateStatus({ kind: "apply", start: round[0], end: round[1] }, T2.now).state === "past") return;
        const before = results.filter((r) => round[1] > r.start);
        if (!before.length) return;
        const name = `${T2.pick(prog.name)}${prog.level === "language" ? "" : T2.L(" 학부", " undergraduate")}${prog.applyRounds.length > 1 ? T2.L(` ${i + 1}차`, ` round ${i + 1}`) : ""}`;
        rows.push({ end: round[1], text: T2.L(`${name}(${T2.md(round[1])} 마감): ${before.map(exam).join(", ")}`, `${name} (closes ${T2.md(round[1])}): ${before.map(exam).join(", ")}`) });
      });
    }
    rows.sort((x, y) => x.end < y.end ? -1 : x.end > y.end ? 1 : 0);
    const lines = rows.length ? [{ text: T2.L("지금 목록의 접수 가운데 마감 전에 성적이 나오는 곳이에요.", "Listed applications that close after these results come out:"), lead: true }, ...rows.map((r) => ({ text: r.text }))] : [{ text: T2.L("지금 목록에는 이 성적 발표 뒤에 마감하는 접수가 없어요.", "No listed application closes after these results.") }];
    lines.push({ text: T2.L("성적표를 언제까지 내야 하는지는 과정마다 달라요. 요강에서 확인하세요.", "Each program sets its own deadline for score reports. Check the guide.") });
    return lines;
  }
  return [];
}
function forYouCard(post2, T2) {
  const lines = forYouLines(post2, { T: T2 }).filter((l) => T2.condOn || !l.cond);
  if (!lines.length) return "";
  const cond2 = T2.condOn && lines.some((l) => l.cond) ? `<button type="button" class="sx-link" data-action="nav" data-page="cond">${T2.L("내 조건 넣기", "Enter my conditions")}${NEXT}</button>` : "";
  return `<section class="sx-card butter sx-foryou"><p class="sx-k">${T2.L("내게 해당되나요?", "Does this apply to me?")}</p>${lines.filter((l) => l.lead).map((l) => `<p class="sx-fy-lead">${esc5(l.text)}</p>`).join("")}<ul>${lines.filter((l) => !l.lead).map((l) => `<li${l.plan ? ' class="is-plan"' : ""}>${esc5(l.text)}</li>`).join("")}</ul>${cond2}${post2.programId ? `<button type="button" class="sx-link" data-action="univOpen" data-id="${esc5(post2.programId)}">${T2.L("과정 자세히 보기", "See program details")}${NEXT}</button>` : ""}${promise(T2)}</section>`;
}
function dateRow(post2, d, T2, saved) {
  const st = dateStatus(d, T2.now), left = leftText(st, T2), on = saved.some((s) => s.id === d.id);
  const gone = st.state === "past" || st.state === "cancelled";
  const name = T2.pick(d.label);
  const add = gone && !on ? "" : `<button type="button" class="sx-btn2 sm" aria-pressed="${on}" data-action="dateToggle" data-id="${esc5(d.id)}"><span class="sx-on">${ON2}</span>${T2.L("내 길에 넣기", "Add to my path")}<span class="sr-only"> ${esc5(name)}</span></button>`;
  const cal = gone ? "" : `<button type="button" class="sx-btn2 sm line" data-action="dateIcs" data-id="${esc5(d.id)}">${CAL}${T2.L("달력에 넣기", "Add to calendar")}<span class="sr-only"> ${esc5(name)}</span></button>`;
  return `<li class="sx-dayrow${gone ? " is-gone" : ""}">${dayBox(d, st, T2)}<span class="sx-day-main"><b>${esc5(name)}</b><small>${esc5(spanText(d, T2))}</small>${d.url ? `<a class="sx-src-a" href="${esc5(d.url)}" target="_blank" rel="noopener noreferrer">${T2.L("원문", "Source")}${newTab(T2)}</a>` : ""}</span><span class="sx-dleft${near(st) ? " is-near" : ""}"><span aria-hidden="true">${esc5(left.shown)}</span><span class="sr-only">${esc5(left.said)}</span></span>${add || cal ? `<span class="sx-day-acts">${add}${cal}</span>` : ""}</li>`;
}
function cover(channel, T2) {
  return `<span class="sx-cover is-${esc5(channel.tone)}" aria-hidden="true"><span>${esc5(channel.name.en.toUpperCase())}</span></span>`;
}
function postTag(post2, T2) {
  const n = nextDate(post2, T2.now);
  if (!n) return "";
  return `${T2.pick(n.date.label)} · ${leftText(n.status, T2).shown}`;
}
function renderChannels(view) {
  const T2 = ctx(view), profile2 = T2.profile || {}, off = profile2.channelsOff || [];
  const one = view.channelId ? channelOf(view.channelId) : null;
  if (one) {
    const list = T2.posts.filter((p) => p.channel === one.id);
    const rows2 = list.map((p) => {
      const n = nextDate(p, T2.now), fresh = isNewPost(p, T2.now);
      return `<li><button type="button" class="sx-postrow" data-action="postOpen" data-id="${esc5(p.id)}"><span class="sx-postrow-main"><b>${fresh ? `<span class="sx-tag is-ok">${T2.L("새 글", "New")}</span> ` : ""}${p.status === "announced" ? `<span class="sx-tag is-check">${T2.L("계획 발표", "Announced plan")}</span> ` : ""}${esc5(T2.pick(p.title))}</b><small>${T2.L("확인", "Checked")} ${esc5(p.checkedAt)}${n ? ` · ${esc5(T2.pick(n.date.label))} ${esc5(leftText(n.status, T2).shown)}` : ""}</small></span><span class="sx-go-s" aria-hidden="true">${NEXT}</span></button></li>`;
    }).join("");
    return `<div class="sx"><button type="button" class="sx-back" data-action="channelOpen" data-id="">${BACK2}${T2.L("채널", "News")}</button>
<header class="sx-head"><p class="sx-kicker"><span class="sx-ic is-${esc5(one.tone)}">${ICON[one.id]}</span>${esc5(T2.pick(one.sub))}</p><h1 class="sx-title page-title" tabindex="-1">${esc5(T2.pick(one.name))}</h1></header>
${showButton(one, off, T2)}
${list.length ? `<ul class="sx-postlist">${rows2}</ul>` : `<p class="sx-note">${T2.L("이 채널에는 아직 글이 없어요.", "No posts in this channel yet.")}</p>`}${promise(T2)}</div>`;
  }
  const feat = featuredPost(T2.posts, T2.now);
  const featCh = feat && channelOf(feat.channel);
  const hero2 = feat && featCh ? `<button type="button" class="sx-photo sx-feature" data-action="postOpen" data-id="${esc5(feat.id)}">${cover(featCh, T2)}<span class="sx-photo-body"><span class="sx-tag white">${esc5(T2.pick(featCh.name))}${postTag(feat, T2) ? ` · ${esc5(postTag(feat, T2))}` : ""}</span><b>${esc5(T2.pick(feat.title))}</b><small>${esc5(T2.pick(feat.points[0]))}</small></span></button>` : "";
  const rows = CHANNELS.map((c) => {
    const list = T2.posts.filter((p) => p.channel === c.id);
    if (!list.length) return "";
    const fresh = list.filter((p) => isNewPost(p, T2.now)).length;
    return `<li class="sx-chrow"><button type="button" class="sx-ch" data-action="channelOpen" data-id="${esc5(c.id)}"><span class="sx-ic is-${esc5(c.tone)}">${ICON[c.id]}</span><span class="sx-ch-main"><b>${esc5(T2.pick(c.name))}</b><small>${esc5(T2.pick(c.sub))} · ${T2.L(`글 ${list.length}개`, `${list.length} post${list.length === 1 ? "" : "s"}`)}${fresh ? T2.L(` · 새 글 ${fresh}`, ` · ${fresh} new`) : ""}</small></span></button>${showButton(c, off, T2)}</li>`;
  }).join("");
  return `<div class="sx sx-wide"><header class="sx-head"><h1 class="sx-title page-title" tabindex="-1">${T2.L("채널", "News")}</h1><p class="sx-lead">${T2.L("한국 유학 소식을 주제별로 모았어요. 모든 글에 공식 출처와 확인한 날이 붙어 있어요.", "Study-in-Korea news by topic. Every post shows its official source and the date we checked it.")}</p>${freshLine(T2.posts, T2)}</header>
${hero2}
<h2 class="sx-h">${T2.L("채널", "Channels")}</h2><ul class="sx-chlist">${rows}</ul>
<p class="sx-fine">${T2.L("글을 모으는 중:", "Collecting posts:")} ${COLLECTING.filter((x) => !x.channel || !T2.posts.some((p) => p.channel === x.channel)).map((x) => esc5(T2.pick(x))).join(", ")}</p></div>`;
}
function freshLine(items, T2) {
  const f = freshText(items, T2.now);
  return f ? `<p class="sx-fine sx-fresh">${esc5(T2.pick(f))}</p>` : "";
}
function showButton(c, off, T2) {
  const on = !off.includes(c.id);
  return `<button type="button" class="sx-btn2 sm sx-show" aria-pressed="${on}" data-action="channelShow" data-id="${esc5(c.id)}"><span class="sx-on">${ON2}</span>${T2.L("오늘 화면에 보이기", "Show on Today")}<span class="sr-only"> ${esc5(T2.pick(c.name))}</span></button>`;
}
function datesBlock(p, T2, saved, title, { id = "sx-dates-h", level = 2, note = true, store = true } = {}) {
  if (!p.dates.length) return "";
  const live = p.dates.some((d) => {
    const st = dateStatus(d, T2.now).state;
    return st !== "past" && st !== "cancelled";
  });
  const h = level === 3 ? "h3" : "h2";
  return `<${h} class="sx-h" id="${esc5(id)}" tabindex="-1">${title || T2.L("날짜", "Dates")}</${h}>${note && T2.note ? `<p class="sx-store is-warn sx-date-note">${esc5(T2.note)}</p>` : ""}${store && live ? storeLine(T2) : ""}<ul class="sx-days">${p.dates.map((d) => dateRow(p, d, T2, saved)).join("")}</ul>`;
}
function renderDates(view, post2, title, options) {
  const T2 = ctx(view);
  return post2 ? datesBlock(post2, T2, T2.profile && T2.profile.dates || [], title, options) : "";
}
function renderPost(view) {
  const T2 = ctx(view), profile2 = T2.profile || {}, p = postById(T2.posts, view.postId);
  const back = (c2) => `<button type="button" class="sx-back" data-action="channelOpen" data-id="${c2 ? esc5(c2.id) : ""}">${BACK2}${c2 ? esc5(T2.pick(c2.name)) : T2.L("채널", "News")}</button>`;
  if (!p) return `<div class="sx">${back(null)}<h1 class="sx-title page-title" tabindex="-1">${T2.L("글을 찾지 못했어요.", "Post not found.")}</h1></div>`;
  const c = channelOf(p.channel), saved = profile2.dates || [];
  const stale = isStalePost(p, T2.now) ? `<p class="sx-note is-box">${T2.L("확인한 지 90일이 지났어요. 날짜는 공식 안내에서 다시 확인하세요.", "This was checked more than 90 days ago. Check the dates in the official notice.")}</p>` : "";
  const dates = datesBlock(p, T2, saved);
  const action = p.action ? `<a class="sx-cta" href="${esc5(p.action.url)}" target="_blank" rel="noopener noreferrer">${esc5(T2.pick(p.action.label))}${newTab(T2)} ${GO}</a><p class="sx-fine">${T2.L("공식 쪽으로 연결해요. 접수와 신청은 본인이 직접 해요.", "This opens the official site. You apply yourself.")}</p>` : "";
  const tag2 = postTag(p, T2);
  return `<div class="sx">${back(c)}
<div class="sx-photo is-hero sx-post-hero">${cover(c, T2)}${tag2 ? `<span class="sx-photo-body"><span class="sx-tag white">${esc5(tag2)}</span></span>` : ""}</div>
<p class="sx-kicker">${esc5(T2.pick(c.name))} · ${T2.L("올린 날", "Posted")} ${esc5(p.postedAt)}${p.status === "announced" ? ` <span class="sx-tag is-check">${T2.L("계획 발표 · 시행일 미정", "Announced plan · no start date")}</span>` : ""}</p>
<h1 class="sx-title page-title" tabindex="-1">${esc5(T2.pick(p.title))}</h1>${stale}
${p.id === "jobs-parttime-d2-d4" ? renderWorkHours(view) : ""}
<ol class="sx-points">${p.points.map((x) => `<li>${esc5(T2.pick(x))}</li>`).join("")}</ol>
${p.note ? `<p class="sx-note is-box">${esc5(T2.pick(p.note))}</p>` : ""}
<p class="sx-src"><b>${T2.L("출처", "Source")}</b> <a href="${esc5(p.source.url)}" target="_blank" rel="noopener noreferrer">${esc5(T2.pick(p.source.title))}${newTab(T2)}</a> · ${T2.L("확인", "checked")} ${esc5(p.checkedAt)}</p>
${forYouCard(p, T2)}${dates}${action}</div>`;
}
function renderUpcoming(view) {
  const T2 = ctx(view), saved = T2.profile && T2.profile.dates || [];
  if (!saved.length) return "";
  const { upcoming, past, missing } = upcomingDates(T2.posts, saved, T2.now);
  const row2 = (r) => {
    const left = leftText(r.status, T2);
    const changed = r.changed ? `<span class="sx-changed">${T2.L(`날짜가 바뀌었어요(전에 본 날 ${spanText({ kind: r.date.kind, start: r.changed.start, end: r.changed.end }, T2)})`, `Date changed (you saw ${spanText({ kind: r.date.kind, start: r.changed.start, end: r.changed.end }, T2)})`)} <button type="button" class="sx-link sm" data-action="dateConfirm" data-id="${esc5(r.date.id)}">${T2.L("확인했어요", "Got it")}<span class="sr-only"> ${esc5(T2.pick(r.date.label))}</span></button></span>` : "";
    return `<li class="sx-dayrow${r.status.state === "past" || r.status.state === "cancelled" ? " is-gone" : ""}"><button type="button" class="sx-dayrow-btn" data-action="postOpen" data-id="${esc5(r.post.id)}" data-date="${esc5(r.date.id)}">${dayBox(r.date, r.status, T2)}<span class="sx-day-main"><b>${esc5(T2.pick(r.date.label))}</b><small>${esc5(spanText(r.date, T2))} · ${esc5(T2.pick(r.post.title))}</small></span><span class="sx-dleft${near(r.status) ? " is-near" : ""}"><span aria-hidden="true">${esc5(left.shown)}</span><span class="sr-only">${esc5(left.said)}</span></span></button>${changed}</li>`;
  };
  const gone = missing ? `<p class="sx-note">${T2.L(`글에서 빠지거나 바뀐 날이 ${missing}개 있어요.`, `${missing} saved date${missing === 1 ? " was" : "s were"} removed or changed in the posts.`)} <button type="button" class="sx-link sm" data-action="datesClean">${T2.L("목록에서 지우기", "Remove from list")}</button></p>` : "";
  const pastList = past.length ? `<details class="sx-past"><summary>${T2.L(`지난 날 ${past.length}개`, `${past.length} past date${past.length === 1 ? "" : "s"}`)}</summary><ul class="sx-days">${past.map(row2).join("")}</ul></details>` : "";
  return `<section class="sx sx-today" aria-labelledby="sx-up-h"><h2 class="sx-h" id="sx-up-h" tabindex="-1">${T2.L("다가오는 날", "Coming up")}</h2>${storeLine(T2)}
${upcoming.length ? `<ul class="sx-days">${upcoming.map(row2).join("")}</ul>` : `<p class="sx-note">${T2.L("다가오는 날이 없어요.", "Nothing coming up.")}</p>`}${gone}${pastList}</section>`;
}
function renderNews(view) {
  const T2 = ctx(view), off = T2.profile && T2.profile.channelsOff || [];
  const list = latestPosts(T2.posts, off, 2);
  if (!list.length) return "";
  return `<section class="sx sx-today" aria-labelledby="sx-news-h"><div class="sx-h-row"><h2 class="sx-h" id="sx-news-h">${T2.L("새 소식", "Latest news")}</h2><button type="button" class="sx-link" data-action="nav" data-page="channels">${T2.L("채널 모두 보기", "All news")}${NEXT}</button></div>
<div class="sx-news">${list.map((p) => {
    const c = channelOf(p.channel);
    return `<button type="button" class="sx-newsbtn" data-action="postOpen" data-id="${esc5(p.id)}"><span class="sx-ic is-${esc5(c.tone)}">${ICON[c.id]}</span><small>${esc5(T2.pick(c.name))}</small><b>${esc5(T2.pick(p.title))}</b></button>`;
  }).join("")}</div></section>`;
}
var icsEscape = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function fold(line) {
  const enc = new TextEncoder(), out = [];
  let cur = "", bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length, limit = out.length ? 74 : 75;
    if (bytes + b > limit) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join("\r\n ");
}
var nextDay = (d) => new Date(Date.parse(d + "T00:00:00Z") + 864e5).toISOString().slice(0, 10);
function icsText(post2, date, lang, stamp2 = /* @__PURE__ */ new Date()) {
  const en = lang === "en", pick2 = (o) => en ? o.en : o.ko;
  const day = endDay(date), compact = (d) => d.replace(/-/g, "");
  const dt = (stamp2 instanceof Date ? stamp2 : new Date(stamp2)).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const name = date.who ? en ? `${pick2(date.label)} (${pick2(date.who)})` : `${pick2(date.who)} ${pick2(date.label)}` : pick2(date.label);
  const what = date.kind === "apply" ? en ? `Deadline: ${name}` : `${name} 마감` : name;
  const desc = `${pick2(post2.title)}
${en ? "Source" : "출처"}: ${post2.source.url}
${en ? "Check the official notice before you act." : "움직이기 전에 공식 안내를 다시 확인하세요."}`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SYNK//PATH study//" + (en ? "EN" : "KO"),
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${date.id}@path.synk.im`,
    `DTSTAMP:${dt}`,
    `DTSTART;VALUE=DATE:${compact(day)}`,
    `DTEND;VALUE=DATE:${compact(nextDay(day))}`,
    `SUMMARY:${icsEscape(what)}`,
    `DESCRIPTION:${icsEscape(desc)}`,
    `URL:${post2.source.url}`,
    "END:VEVENT",
    "END:VCALENDAR"
  ].map(fold).join("\r\n") + "\r\n";
}

// experiences/path-app/admission-plan.mjs
function daysBefore(day, days) {
  const date = /* @__PURE__ */ new Date(day + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() - days);
  if (!Number.isFinite(date.getTime()) || date.getUTCFullYear() < 0) throw new RangeError("prepareDaysBefore");
  return date.toISOString().slice(0, 10);
}
function guideInfo(data, asOf) {
  return {
    source: data.source,
    checkedAt: data.checkedAt,
    stale: isStalePost(data, asOf),
    term: data.term ?? null,
    note: data.status ?? null,
    rules: data.rules ?? [],
    unclear: data.unclear ?? [],
    how: data.how ?? null,
    ask: data.ask ?? null
  };
}
function needsDocumentRecheck(selfMarkedAt, changedAt) {
  if (!selfMarkedAt || !changedAt) return false;
  return Date.parse(selfMarkedAt) < Date.parse(changedAt + "T00:00:00+09:00");
}
function planDates(events, round, asOf, prepareDaysBefore, applicationGuide, documentGuide) {
  const official = [round, ...events.filter((d) => d.docsDue && d.id.startsWith(round.id + "-"))];
  const timeline = [];
  for (const event of official) {
    const guide = event.docsDue ? documentGuide : applicationGuide;
    const status = event === round ? { ...round.status } : dateStatus(event, asOf);
    timeline.push({ ...event, basis: "guide", source: guide.source, checkedAt: guide.checkedAt, status });
    if (prepareDaysBefore === null) continue;
    const start = daysBefore(dueDay(event), prepareDaysBefore);
    const reminder = {
      id: event.id + "-prepare",
      kind: "prepare",
      basis: "personal",
      start,
      anchorId: event.id,
      anchorLabel: event.label,
      anchorDay: dueDay(event),
      daysBefore: prepareDaysBefore
    };
    timeline.push({ ...reminder, status: dateStatus(reminder, asOf) });
  }
  return timeline.sort((a, b) => a.start.localeCompare(b.start));
}
function buildAdmissionPlan({
  programId,
  targetTerm,
  asOf,
  roundStart = null,
  prepareDaysBefore = null,
  visaApplicationCountry = null,
  nationality = null,
  profile: profile2 = null
} = {}) {
  if (!isDay(asOf)) throw new RangeError("asOf");
  if (roundStart !== null && !isDay(roundStart)) throw new RangeError("roundStart");
  if (prepareDaysBefore !== null && (!Number.isSafeInteger(prepareDaysBefore) || prepareDaysBefore < 0)) {
    throw new RangeError("prepareDaysBefore");
  }
  const id = programId ?? profileTarget(profile2);
  const empty = {
    status: "needs-confirmation",
    programId: id,
    targetTerm: targetTerm ?? null,
    round: null,
    rounds: [],
    checklist: [],
    timeline: [],
    applicationGuide: null,
    documentGuide: null,
    visaGuide: null,
    visa: null
  };
  const program = programById(PROGRAMS, id);
  if (!program || program.example) return { ...empty, reason: "no-published-program" };
  if (!targetTerm) return { ...empty, reason: "target-term-required" };
  if (!isIntake(targetTerm)) throw new RangeError("targetTerm");
  if (targetTerm !== program.intake) return { ...empty, reason: "no-guide-for-term" };
  const programDocs = PROGRAM_DOCS[id];
  if (programDocs?.intake !== targetTerm) return { ...empty, reason: "no-documents-for-term" };
  const events = programDates(program);
  if (!events.length) return { ...empty, reason: "no-application-dates" };
  const rounds = events.filter((d) => d.kind === "apply").map((d) => ({ ...d, status: dateStatus(d, asOf) }));
  const round = roundStart === null ? rounds.find((d) => d.status.state !== "past") ?? rounds.at(-1) : rounds.find((d) => d.start === roundStart);
  if (!round) return { ...empty, rounds, reason: "round-not-in-guide" };
  const applicationGuide = guideInfo(program, asOf);
  const documentGuide = guideInfo(programDocs, asOf);
  const hasVisaGuide = visaApplicationCountry === "MN" && nationality === "MN";
  const visaType = visaFor(program);
  const visaDocs = hasVisaGuide ? VISA_DOCS[visaType] : null;
  const visaGuide = visaDocs ? guideInfo(visaDocs, asOf) : null;
  const docs = visaDocs ? [...programDocs.docs, ...visaDocs.docs] : programDocs.docs;
  const marked = profileDocumentMarks(profile2, docs);
  const checklist = docs.map((d) => {
    const selfMarkedAt = marked.get(d.id) ?? null;
    const guide = d.stage === "visa" ? visaGuide : documentGuide;
    return {
      ...d,
      requirement: d.only ? "conditional" : "required",
      source: guide.source,
      checkedAt: guide.checkedAt,
      selfMarkedAt,
      needsRecheck: needsDocumentRecheck(selfMarkedAt, d.changedAt)
    };
  });
  return {
    status: "available",
    programId: id,
    targetTerm,
    round,
    rounds,
    applicationGuide,
    documentGuide,
    visaGuide,
    visa: { type: visaType, status: visaGuide ? "available" : "needs-confirmation" },
    checklist,
    timeline: planDates(events, round, asOf, prepareDaysBefore, applicationGuide, documentGuide)
  };
}

// experiences/path-app/admission-plan-ui.mjs
var esc6 = (value2) => String(value2 ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
var newTab2 = (T2) => `<span class="sr-only"> (${T2.L("새 탭에서 열림", "opens in new tab")})</span>`;
var seasons = { spring: ["봄", "Spring"], summer: ["여름", "Summer"], fall: ["가을", "Fall"], winter: ["겨울", "Winter"] };
var PREPARATION_DAYS = Object.freeze([0, 3, 7, 14, 30]);
function termLabel(term, T2) {
  const [year, season] = term.split("-");
  return T2.L(`${year}년 ${seasons[season][0]}학기`, `${seasons[season][1]} ${year}`);
}
function field(key, title, options, selected) {
  const choices = options.map(([value2, label2]) => `<option value="${esc6(value2)}"${String(selected ?? "") === String(value2) ? " selected" : ""}>${esc6(label2)}</option>`).join("");
  return `<label>${esc6(title)}<select id="admission-${key}" data-admission-field="${key}">${choices}</select></label>`;
}
function earlierRoundDocs(view, { program, plan }, asOf) {
  if (plan.status !== "available" || view.admission?.roundStart) return [];
  const earlier = plan.rounds.filter((round) => round.start < plan.round.start && round.status.state === "past");
  if (!earlier.length) return [];
  return programDates(program).filter((d) => d.docsDue && earlier.some((round) => d.id.startsWith(round.id + "-")) && dateStatus(d, asOf).state !== "past");
}
function renderAdmissionControls(view, { program, plan }, T2) {
  const form = view.admission || {};
  const publishedYear = Number(program.intake.slice(0, 4));
  const terms = [publishedYear, publishedYear + 1].flatMap((year) => Object.keys(seasons).map((season) => `${year}-${season}`));
  if (!terms.includes(plan.targetTerm)) terms.push(plan.targetTerm);
  const countries = [["", T2.L("선택해 주세요", "Select")], ["MN", T2.L("몽골", "Mongolia")], ["other", T2.L("그 밖의 나라", "Another country")]];
  const options = [field("targetTerm", T2.L("목표 입학 학기", "Target intake"), terms.map((term) => [term, termLabel(term, T2)]), plan.targetTerm)];
  if (plan.status === "available" || plan.rounds.length) {
    const rounds = plan.rounds.map((round) => [round.start, `${T2.pick(round.label)} (${T2.md(round.start)} – ${T2.md(round.end)})`]);
    options.push(field("roundStart", T2.L("지원 차수", "Application round"), [["", T2.L("현재 또는 다음 차수", "Current or next round")], ...rounds], form.roundStart));
  }
  if (plan.status === "available") {
    const lead = PREPARATION_DAYS.map((n) => [n, n === 0 ? T2.L("마감 당일", "On the deadline") : T2.L(`마감 ${n}일 전`, `${n} days before the deadline`)]);
    options.push(field("prepareDaysBefore", T2.L("개인 준비 시작일", "When to start preparing"), [["", T2.L("정하지 않음", "Not set")], ...lead], form.prepareDaysBefore));
    options.push(field("nationality", T2.L("국적", "Nationality"), countries, form.nationality));
    options.push(field("visaApplicationCountry", T2.L("비자 신청 국가", "Country where you will apply for a visa"), countries, form.visaApplicationCountry));
  }
  const notes = [];
  if (plan.status !== "available") {
    notes.push(T2.L("선택한 학기와 차수의 대학 요강을 확인해야 서류와 마감을 안내할 수 있어요.", "Documents and deadlines are available once the guide for your intake and round is confirmed."));
  } else {
    if (plan.rounds.length > 1) notes.push(T2.L("이미 원서를 냈다면 지원 차수에서 그 차수를 골라 주세요. 그 차수의 일정만 볼 수 있어요.", "If you already applied, choose that round under Application round to see only its dates."));
    if (!plan.visaGuide) notes.push(T2.L("위에서 국적과 비자 신청 국가를 모두 몽골로 고르면 비자 서류도 함께 보여요. 그 밖의 경우에는 비자를 신청할 곳에서 서류를 확인해 주세요.", "Choose Mongolia for both nationality and visa application country above to see the visa documents too. In other cases, check the documents with the office where you will apply."));
  }
  return `<section class="sx-card sx-domain-panel" aria-labelledby="path-plan-heading"><h2 id="path-plan-heading">${T2.L("입학 준비 일정", "Admission plan")}</h2><div class="sx-domain-fields">${options.join("")}</div>${notes.map((note) => `<p class="sx-note">${note}</p>`).join("")}</section>`;
}
function renderPlanDates(view, target, T2) {
  const { plan } = target;
  const official = plan.timeline.filter((event) => event.basis === "guide");
  const personal = plan.timeline.filter((event) => event.basis === "personal");
  const earlier = earlierRoundDocs(view, target, T2.asOf).map((event) => ({ ...event, source: plan.documentGuide.source, checkedAt: plan.documentGuide.checkedAt }));
  const guideSources = [...new Map([...official, ...earlier].map((event) => [event.source.url + event.checkedAt, event])).values()];
  const sources = guideSources.map(({ source, checkedAt }) => `<p class="sx-src"><a href="${esc6(source.url)}" target="_blank" rel="noopener noreferrer">${esc6(T2.pick(source.title))}${newTab2(T2)}</a> · ${T2.L("확인", "checked")} ${esc6(checkedAt)}</p>`).join("");
  const reminders = personal.map((event) => `<li><time datetime="${event.start}">${esc6(T2.md(event.start))}</time> · ${esc6(T2.pick(event.anchorLabel))}</li>`).join("");
  const dates = renderDates(view, { dates: official }, T2.L("선택한 차수의 공식 일정", "Official dates for your round"));
  const live = (event) => !["past", "cancelled"].includes(dateStatus(event, T2.now).state);
  const remaining = earlier.length ? renderDates(
    view,
    { dates: earlier },
    T2.L("이미 앞 차수에 원서를 냈다면 남은 서류 기한", "Remaining document deadlines if you already applied in an earlier round"),
    { id: "sx-dates-earlier-h", level: 3, note: false, store: !official.some(live) }
  ) : "";
  return `${dates}${remaining}${sources}${personal.length ? `<h3 class="sx-h">${T2.L("내가 정한 준비 시작일", "My preparation dates")}</h3><ul class="sx-rules">${reminders}</ul>` : ""}`;
}

// experiences/path-app/service-fees.mjs
var FEE_STAGES = Object.freeze(["contract", "admission", "enrollment"]);
var FEE_POLICY_BASIS = "docs/디자인/PATH_유학앱_20261120/3단계_설계.md#유호님이-정하실-것";
var won = (value2) => Number.isSafeInteger(value2) && value2 >= 0;
var exactStages = (stages) => stages && FEE_STAGES.every((id) => Object.hasOwn(stages, id)) && Object.keys(stages).length === FEE_STAGES.length;
function totalWon(rows, key) {
  const sum = rows.reduce((total, row2) => total + row2[key], 0);
  if (!won(sum)) throw new RangeError("Total exceeds safe KRW range");
  return sum;
}
function outstandingRefund(paidWon, refundedWon, bps, rounding) {
  const numerator = BigInt(paidWon) * BigInt(bps);
  if (numerator <= BigInt(refundedWon) * 10000n) return 0;
  const remainder = numerator % 10000n;
  const roundUp = remainder !== 0n && (rounding === "ceil" || rounding === "nearest" && remainder >= 5000n);
  return Number(numerator / 10000n) + Number(roundUp) - refundedWon;
}
function paymentRefund(payment, terms, rounding) {
  const { paidWon, refundedWon, reversedWon } = payment;
  const minimum = Math.max(0, paidWon - terms.feeWon);
  if (minimum > refundedWon || reversedWon !== void 0 && (!won(reversedWon) || reversedWon < minimum || reversedWon > refundedWon)) {
    throw new RangeError("Invalid payment reversal");
  }
  const lower = reversedWon ?? minimum;
  const upper = reversedWon ?? (minimum > 0 ? refundedWon : 0);
  const due = (reversed, roundingRule) => outstandingRefund(
    paidWon - reversed,
    refundedWon - reversed,
    terms.visaRefusalBps,
    roundingRule
  );
  const least = due(lower, rounding ?? "floor");
  if (least === due(upper, rounding ?? "ceil")) return { amount: least, reason: null };
  const roundingRules = rounding == null ? ["floor", "nearest", "ceil"] : [rounding];
  const needsBreakdown = lower !== upper && roundingRules.some((rule) => due(lower, rule) !== due(upper, rule));
  return { amount: null, reason: needsBreakdown ? "payment-breakdown-unknown" : "rounding-unconfirmed" };
}
function calculateServiceFees({ policy = null, payments = null, visaDecision = "pending" } = {}) {
  if (!["pending", "issued", "refused"].includes(visaDecision)) throw new RangeError("Invalid visaDecision");
  const rows = FEE_STAGES.map((id) => ({ id, feeWon: null, paidWon: null, refundedWon: null, refundDueWon: null, refundReason: null }));
  const quote = {
    status: "policy-unconfirmed",
    source: FEE_POLICY_BASIS,
    checkedAt: null,
    stages: rows,
    totalFeeWon: null,
    totalPaidWon: null,
    totalRefundedWon: null,
    refundDueWon: null
  };
  if (policy?.status !== "confirmed") return quote;
  if (typeof policy.reference !== "string" || !policy.reference.trim() || !isDay(policy.checkedAt) || !exactStages(policy.stages)) throw new TypeError("Invalid confirmed fee policy or source");
  if (policy.rounding != null && !["floor", "ceil", "nearest"].includes(policy.rounding)) throw new RangeError("Invalid KRW rounding");
  for (const row2 of rows) {
    const stage = policy.stages[row2.id];
    if (!won(stage?.feeWon) || !Number.isInteger(stage.visaRefusalBps) || stage.visaRefusalBps < 0 || stage.visaRefusalBps > 1e4) throw new RangeError("Invalid fee terms: " + row2.id);
    row2.feeWon = stage.feeWon;
  }
  quote.source = policy.reference;
  quote.checkedAt = policy.checkedAt;
  quote.totalFeeWon = totalWon(rows, "feeWon");
  quote.status = "payments-unknown";
  if (payments == null) return quote;
  if (payments.policyRef !== policy.reference || !exactStages(payments.stages)) throw new TypeError("Payments must match the fee policy and its three stages");
  for (const row2 of rows) {
    const payment = payments.stages[row2.id];
    if (!won(payment?.paidWon) || !won(payment.refundedWon) || payment.refundedWon > payment.paidWon) throw new RangeError("Invalid payment record: " + row2.id);
    row2.paidWon = payment.paidWon;
    row2.refundedWon = payment.refundedWon;
    const refund = paymentRefund(payment, policy.stages[row2.id], policy.rounding);
    if (visaDecision === "refused") {
      row2.refundDueWon = refund.amount;
      row2.refundReason = refund.reason;
    }
  }
  quote.totalPaidWon = totalWon(rows, "paidWon");
  quote.totalRefundedWon = totalWon(rows, "refundedWon");
  quote.status = "calculated";
  if (visaDecision === "refused") {
    const unresolved = rows.find((row2) => row2.refundReason);
    if (unresolved) quote.status = unresolved.refundReason;
    else quote.refundDueWon = totalWon(rows, "refundDueWon");
  }
  return quote;
}

// experiences/path-app/service-fees-ui.mjs
var defaultQuote = calculateServiceFees();
var MANUAL_POLICY_REF = "self-reported-personal-contract";
var VISA_DECISIONS = Object.freeze(["pending", "issued", "refused"]);
var ROUNDING_RULES = Object.freeze(["", "floor", "nearest", "ceil"]);
var STAGE_FIELDS = Object.freeze(["feeWon", "visaRefusalRate", "paidWon", "refundedWon", "reversedWon"]);
var TOP_FIELDS = Object.freeze(["checkedAt", "visaDecision", "rounding"]);
var STATE_KEYS = Object.freeze(["open", "checkedAt", "visaDecision", "rounding", "stages", "submitted"]);
var ERROR_CODES = /* @__PURE__ */ new Set([
  "missing-checked-date",
  "invalid-checked-date",
  "missing-fee",
  "invalid-fee",
  "missing-rate",
  "invalid-rate",
  "missing-paid",
  "invalid-paid",
  "missing-refunded",
  "invalid-refunded",
  "invalid-reversed",
  "contradictory-payment",
  "invalid-reversal",
  "total-overflow",
  "calculation-failed"
]);
var DATE_ALLOW_RE = /^\d{4}-\d{2}-\d{2}$/;
var MONEY_ALLOW_RE = /^[0-9,. ₩원]{0,32}$/;
var RATE_ALLOW_RE = /^[0-9.,% ]{0,16}$/;
var EXACT_MONEY_RE = /^(?:0|[1-9]\d{0,15}|[1-9]\d{0,2}(?:,\d{3}){1,5})$/;
var EXACT_RATE_RE = /^(\d+)(?:\.(\d{1,2}))?$/;
var STAGE_LABELS = Object.freeze({
  contract: { ko: "계약 단계", en: "Contract stage" },
  admission: { ko: "합격 단계", en: "Admission stage" },
  enrollment: { ko: "비자 뒤 입학 준비 단계", en: "Post-visa enrollment stage" }
});
var VISA_LABELS = Object.freeze({
  pending: {
    ko: "비자 신청 전이거나 심사 중이라 거절 환불이 없어요",
    en: "Not applied yet or still under review, so no refusal refund"
  },
  issued: {
    ko: "비자가 나와서 거절 환불이 없어요",
    en: "Visa issued, so no refusal refund"
  },
  refused: {
    ko: "비자가 거절돼서 계약서의 거절 환불률을 적용해요",
    en: "Visa refused, so the contract refusal rate applies"
  }
});
var ROUNDING_LABELS = Object.freeze({
  "": { ko: "계약서에 적혀 있지 않아 아직 몰라요", en: "Not stated in the contract yet" },
  floor: { ko: "1원 미만 버림", en: "Drop amounts under 1 KRW" },
  nearest: { ko: "1원 단위 반올림", en: "Round to the nearest 1 KRW" },
  ceil: { ko: "1원 미만 올림", en: "Round amounts under 1 KRW up" }
});
var esc7 = (value2) => String(value2 ?? "").replace(
  /[&<>"']/g,
  (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]
);
var pickLang = (lang) => {
  const en = lang === "en";
  return {
    en,
    L: (ko, english) => en ? english : ko,
    pick: (pair2) => pair2 ? en ? pair2.en : pair2.ko : ""
  };
};
function formatInt(value2) {
  return String(value2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
function formatWon(amount, en) {
  const formatted = formatInt(amount);
  return en ? `KRW ${formatted}` : `${formatted}원`;
}
function formatBpsPercent(bps) {
  const whole = Math.trunc(bps / 100);
  const rem = bps % 100;
  if (rem === 0) return `${whole}%`;
  return `${whole}.${String(rem).padStart(2, "0").replace(/0$/, "")}%`;
}
function emptyStageDraft() {
  return { feeWon: "", visaRefusalRate: "", paidWon: "", refundedWon: "", reversedWon: "" };
}
function normalizeStringCandidate(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) return String(raw);
  if (typeof raw === "string") return raw;
  return "";
}
function allowDateValue(raw) {
  const text2 = normalizeStringCandidate(raw).trim();
  return DATE_ALLOW_RE.test(text2) ? text2 : "";
}
function allowMoneyValue(raw) {
  const text2 = normalizeStringCandidate(raw);
  return MONEY_ALLOW_RE.test(text2) ? text2 : "";
}
function allowRateValue(raw) {
  const text2 = normalizeStringCandidate(raw);
  return RATE_ALLOW_RE.test(text2) ? text2 : "";
}
function allowVisaDecision(raw) {
  return VISA_DECISIONS.includes(raw) ? raw : "pending";
}
function allowRounding(raw) {
  return ROUNDING_RULES.includes(raw) ? raw : "";
}
function sanitizeErrors(rawErrors) {
  if (!Array.isArray(rawErrors)) return [];
  const clean = [];
  for (const item2 of rawErrors) {
    if (!item2 || typeof item2 !== "object" || !ERROR_CODES.has(item2.code)) continue;
    const stage = FEE_STAGES.includes(item2.stage) ? item2.stage : null;
    const field2 = TOP_FIELDS.includes(item2.field) || STAGE_FIELDS.includes(item2.field) ? item2.field : null;
    clean.push({ code: item2.code, stage, field: field2 });
  }
  return clean;
}
function sanitizeState(serviceFees) {
  const src = serviceFees && typeof serviceFees === "object" ? serviceFees : {};
  const srcStages = src.stages && typeof src.stages === "object" ? src.stages : {};
  const stages = {};
  for (const stage of FEE_STAGES) {
    const row2 = srcStages[stage] && typeof srcStages[stage] === "object" ? srcStages[stage] : {};
    stages[stage] = {
      feeWon: allowMoneyValue(row2.feeWon),
      visaRefusalRate: allowRateValue(row2.visaRefusalRate),
      paidWon: allowMoneyValue(row2.paidWon),
      refundedWon: allowMoneyValue(row2.refundedWon),
      reversedWon: allowMoneyValue(row2.reversedWon)
    };
  }
  let submitted = null;
  if (src.submitted && typeof src.submitted === "object") {
    if (src.submitted.kind === "quote") {
      submitted = { kind: "quote" };
    } else if (src.submitted.kind === "error") {
      const errors = sanitizeErrors(src.submitted.errors);
      if (errors.length > 0) submitted = { kind: "error", errors };
    }
  }
  return {
    open: Boolean(src.open),
    checkedAt: allowDateValue(src.checkedAt),
    visaDecision: allowVisaDecision(src.visaDecision),
    rounding: allowRounding(src.rounding),
    stages,
    submitted
  };
}
function commitState(target, cleanState) {
  if (!target || typeof target !== "object" || Object.isFrozen(target)) return;
  for (const key of Object.keys(target)) {
    if (!STATE_KEYS.includes(key)) delete target[key];
  }
  target.open = Boolean(cleanState.open);
  target.checkedAt = cleanState.checkedAt;
  target.visaDecision = cleanState.visaDecision;
  target.rounding = cleanState.rounding;
  target.stages = {};
  for (const stage of FEE_STAGES) {
    target.stages[stage] = { ...cleanState.stages[stage] };
  }
  target.submitted = cleanState.submitted ? cleanState.submitted.kind === "error" ? { kind: "error", errors: cleanState.submitted.errors.map((err) => ({ ...err })) } : { kind: "quote" } : null;
}
function parseKrwInput(raw) {
  if (typeof raw !== "string" || !MONEY_ALLOW_RE.test(raw)) return { state: "invalid", value: null };
  const text2 = raw.trim();
  if (text2 === "") return { state: "blank", value: null };
  const digits = text2.replace(/^₩ */, "").replace(/ *원$/, "");
  if (!EXACT_MONEY_RE.test(digits)) return { state: "invalid", value: null };
  const amount = Number(digits.replace(/,/g, ""));
  if (!Number.isSafeInteger(amount) || amount < 0) return { state: "invalid", value: null };
  return { state: "ok", value: amount };
}
function parseRatePercentToBps(raw) {
  if (typeof raw !== "string" || !RATE_ALLOW_RE.test(raw)) return { state: "invalid", value: null };
  const text2 = raw.trim();
  if (text2 === "") return { state: "blank", value: null };
  const match = EXACT_RATE_RE.exec(text2.replace(/ *%$/, ""));
  if (!match) return { state: "invalid", value: null };
  const wholeText = match[1];
  if (wholeText.length > 1 && wholeText.startsWith("0")) return { state: "invalid", value: null };
  const whole = Number(wholeText);
  const frac = Number((match[2] || "").padEnd(2, "0"));
  if (!Number.isSafeInteger(whole) || whole > 100) return { state: "invalid", value: null };
  const bps = whole * 100 + frac;
  if (!Number.isInteger(bps) || bps < 0 || bps > 1e4) return { state: "invalid", value: null };
  return { state: "ok", value: bps };
}
function evaluateSubmission(rawInput) {
  const errors = [];
  const checkedAt = typeof rawInput.checkedAt === "string" ? rawInput.checkedAt.trim() : "";
  if (checkedAt === "") {
    errors.push({ code: "missing-checked-date", stage: null, field: "checkedAt" });
  } else if (!isDay(checkedAt)) {
    errors.push({ code: "invalid-checked-date", stage: null, field: "checkedAt" });
  }
  const visaDecision = allowVisaDecision(rawInput.visaDecision);
  const rounding = allowRounding(rawInput.rounding);
  const policyStages = {};
  const ratesBps = {};
  for (const stage of FEE_STAGES) {
    const row2 = rawInput.stages?.[stage] || emptyStageDraft();
    const fee = parseKrwInput(row2.feeWon);
    if (fee.state === "blank") {
      errors.push({ code: "missing-fee", stage, field: "feeWon" });
    } else if (fee.state === "invalid") {
      errors.push({ code: "invalid-fee", stage, field: "feeWon" });
    }
    const rate = parseRatePercentToBps(row2.visaRefusalRate);
    if (rate.state === "blank") {
      errors.push({ code: "missing-rate", stage, field: "visaRefusalRate" });
    } else if (rate.state === "invalid") {
      errors.push({ code: "invalid-rate", stage, field: "visaRefusalRate" });
    }
    if (fee.state === "ok" && rate.state === "ok") {
      policyStages[stage] = { feeWon: fee.value, visaRefusalBps: rate.value };
      ratesBps[stage] = rate.value;
    }
  }
  const anyPaymentTouched = FEE_STAGES.some((stage) => {
    const row2 = rawInput.stages?.[stage] || emptyStageDraft();
    return ["paidWon", "refundedWon", "reversedWon"].some(
      (key) => typeof row2[key] === "string" && row2[key].trim() !== ""
    );
  });
  let payments = null;
  if (anyPaymentTouched) {
    const paymentStages = {};
    for (const stage of FEE_STAGES) {
      const row2 = rawInput.stages?.[stage] || emptyStageDraft();
      const paid = parseKrwInput(row2.paidWon);
      if (paid.state === "blank") {
        errors.push({ code: "missing-paid", stage, field: "paidWon" });
      } else if (paid.state === "invalid") {
        errors.push({ code: "invalid-paid", stage, field: "paidWon" });
      }
      const refunded = parseKrwInput(row2.refundedWon);
      if (refunded.state === "blank") {
        errors.push({ code: "missing-refunded", stage, field: "refundedWon" });
      } else if (refunded.state === "invalid") {
        errors.push({ code: "invalid-refunded", stage, field: "refundedWon" });
      }
      const reversed = parseKrwInput(row2.reversedWon);
      if (reversed.state === "invalid") {
        errors.push({ code: "invalid-reversed", stage, field: "reversedWon" });
      }
      if (paid.state === "ok" && refunded.state === "ok" && reversed.state !== "invalid") {
        const entry = { paidWon: paid.value, refundedWon: refunded.value };
        if (reversed.state === "ok") entry.reversedWon = reversed.value;
        paymentStages[stage] = entry;
      }
    }
    payments = { policyRef: MANUAL_POLICY_REF, stages: paymentStages };
  }
  if (errors.length > 0) {
    return { kind: "error", errors };
  }
  const policy = {
    status: "confirmed",
    reference: MANUAL_POLICY_REF,
    checkedAt,
    stages: policyStages
  };
  if (rounding !== "") policy.rounding = rounding;
  try {
    const quote = calculateServiceFees({ policy, payments, visaDecision });
    return { kind: "quote", quote, visaDecision, rounding, ratesBps };
  } catch (err) {
    const msg = err && typeof err.message === "string" ? err.message : "";
    if (msg.startsWith("Invalid payment record: ")) {
      const badStage = msg.slice("Invalid payment record: ".length);
      return {
        kind: "error",
        errors: [{
          code: "contradictory-payment",
          stage: FEE_STAGES.includes(badStage) ? badStage : "contract",
          field: "refundedWon"
        }]
      };
    }
    if (msg === "Invalid payment reversal") {
      const zeroStage = { paidWon: 0, refundedWon: 0 };
      const reversalErrors = [];
      if (payments) {
        for (const stage of FEE_STAGES) {
          const probePayments = {
            policyRef: MANUAL_POLICY_REF,
            stages: {
              contract: zeroStage,
              admission: zeroStage,
              enrollment: zeroStage,
              [stage]: payments.stages[stage]
            }
          };
          try {
            calculateServiceFees({ policy, payments: probePayments, visaDecision });
          } catch (probeErr) {
            const probeMsg = probeErr && typeof probeErr.message === "string" ? probeErr.message : "";
            if (probeMsg.startsWith("Invalid payment record: ")) {
              reversalErrors.push({ code: "contradictory-payment", stage, field: "refundedWon" });
            } else {
              const hasReversed = Object.hasOwn(payments.stages[stage], "reversedWon");
              reversalErrors.push({
                code: "invalid-reversal",
                stage,
                field: hasReversed ? "reversedWon" : "refundedWon"
              });
            }
          }
        }
      }
      return {
        kind: "error",
        errors: reversalErrors.length > 0 ? reversalErrors : [{ code: "invalid-reversal", stage: null, field: null }]
      };
    }
    if (msg === "Total exceeds safe KRW range") {
      return { kind: "error", errors: [{ code: "total-overflow", stage: null, field: null }] };
    }
    if (msg === "Invalid confirmed fee policy or source") {
      return { kind: "error", errors: [{ code: "invalid-checked-date", stage: null, field: "checkedAt" }] };
    }
    return { kind: "error", errors: [{ code: "calculation-failed", stage: null, field: "checkedAt" }] };
  }
}
function errorText(err, T2) {
  const stageName = err.stage ? T2.pick(STAGE_LABELS[err.stage]) : "";
  switch (err.code) {
    case "missing-checked-date":
      return T2.L("계약서를 확인한 날짜를 적어 주세요.", "Enter the date you checked your contract.");
    case "invalid-checked-date":
      return T2.L("계약서를 확인한 날짜를 올바른 달력 날짜로 적어 주세요.", "Enter a valid calendar date for when you checked your contract.");
    case "missing-fee":
      return T2.L(`${stageName}의 약정 수수료를 적어 주세요. 없는 단계라면 0을 적어요.`, `${stageName}: Enter the contract fee in KRW, or 0 if none.`);
    case "invalid-fee":
      return T2.L(`${stageName}의 약정 수수료는 0원 이상, 1원 단위 숫자로 적어 주세요.`, `${stageName}: Enter the contract fee as a whole KRW integer of 0 or more.`);
    case "missing-rate":
      return T2.L(`${stageName}의 비자 거절 환불률을 적어 주세요. 환불이 없으면 0을 적어요.`, `${stageName}: Enter the visa-refusal refund rate in %, or 0 if non-refundable.`);
    case "invalid-rate":
      return T2.L(`${stageName}의 비자 거절 환불률은 0부터 100까지 소수 둘째 자리 이내로 적어 주세요.`, `${stageName}: Enter a visa-refusal refund rate from 0 to 100 with at most 2 decimal places.`);
    case "missing-paid":
      return T2.L(`${stageName}에서 지금까지 낸 금액을 적어 주세요. 아직 내지 않은 단계에는 0을 적어요.`, `${stageName}: Enter the cumulative paid amount in KRW, or 0 if unpaid.`);
    case "invalid-paid":
      return T2.L(`${stageName}에서 지금까지 낸 금액은 0원 이상, 1원 단위 숫자로 적어 주세요.`, `${stageName}: Enter the paid amount as a whole KRW integer of 0 or more.`);
    case "missing-refunded":
      return T2.L(`${stageName}에서 이미 돌려받거나 취소한 금액을 적어 주세요. 없으면 0을 적어요.`, `${stageName}: Enter the cumulative refunded or cancelled amount in KRW, or 0 if none.`);
    case "invalid-refunded":
      return T2.L(`${stageName}에서 이미 돌려받거나 취소한 금액은 0원 이상, 1원 단위 숫자로 적어 주세요.`, `${stageName}: Enter the refunded amount as a whole KRW integer of 0 or more.`);
    case "invalid-reversed":
      return T2.L(`${stageName}에서 결제 취소로 돌려받은 금액은 0원 이상, 1원 단위 숫자로 적어 주세요.`, `${stageName}: Enter the payment cancellation amount as a whole KRW integer of 0 or more.`);
    case "contradictory-payment":
      return T2.L(`${stageName}에서 이미 돌려받거나 취소한 금액이 지금까지 낸 금액보다 클 수 없어요.`, `${stageName}: Refunded or cancelled amount cannot exceed the cumulative paid amount.`);
    case "invalid-reversal":
      return stageName ? T2.L(`${stageName}에서 지금까지 낸 금액이 약정 수수료보다 많아요. 넘은 만큼은 이미 돌려받거나 취소한 금액에 들어 있어야 해요. 결제 취소로 돌려받은 금액은 넘은 금액보다 적을 수 없고, 이미 돌려받거나 취소한 금액보다 많을 수 없어요.`, `${stageName}: When paid amount exceeds the contract fee, refunded amount must cover at least the excess, and payment cancellation amount must be between that excess and the refunded amount.`) : T2.L("지금까지 낸 금액이 약정 수수료보다 많은 단계는 넘은 만큼이 이미 돌려받거나 취소한 금액에 들어 있어야 해요. 결제 취소로 돌려받은 금액은 넘은 금액보다 적을 수 없고, 이미 돌려받거나 취소한 금액보다 많을 수 없어요.", "When paid amount exceeds the contract fee, refunded amount must cover at least the excess, and payment cancellation amount must be between that excess and the refunded amount.");
    case "total-overflow":
      return T2.L("합계 금액이 계산 가능한 원화 범위를 넘었어요. 입력한 숫자를 다시 확인해 주세요.", "Total amount exceeds the safe KRW range. Check the entered numbers.");
    default:
      return T2.L("입력한 값끼리 맞지 않는 항목이 있어요. 계약서 숫자와 납부 내역을 다시 확인해 주세요.", "Some entered values conflict with each other. Check your contract figures and payment records.");
  }
}
function fieldKeyOf(stage, field2) {
  return stage ? `${stage}.${field2}` : field2;
}
function invalidKeySet(outcome) {
  const keys = /* @__PURE__ */ new Set();
  if (!outcome || outcome.kind !== "error") return keys;
  for (const err of outcome.errors) {
    if (err.field) keys.add(fieldKeyOf(err.stage, err.field));
  }
  return keys;
}
function renderStatusBanner(outcome, T2) {
  const { quote, visaDecision } = outcome;
  if (quote.status === "payments-unknown") {
    const decisionNote = visaDecision === "refused" ? T2.L("실제 납부액과 이미 받은 환불액을 세 단계 모두 적으면 남은 거절 환불액을 계산해요.", "Enter paid and refunded amounts for all three stages to calculate any remaining refusal refund.") : T2.L("비자가 거절된 경우가 아니라서 거절 환불 금액은 생기지 않아요.", "Visa decision is not refused, so no visa-refusal refund applies.");
    return `<p class="sx-note is-box" data-fee-status-note>${T2.L("낸 금액과 돌려받은 금액을 아직 적지 않아서 남은 환불액은 알 수 없어요.", "Payment and refund records were not entered, so paid and remaining refund amounts are unknown.")} ${decisionNote}</p>`;
  }
  if (quote.status === "rounding-unconfirmed") {
    return `<p class="sx-store is-warn" data-fee-status-note>${T2.L("1원보다 작은 끝수가 생겼어요. 계약서의 1원 미만 처리 기준을 골라야 남은 환불액을 정할 수 있어요.", "A sub-KRW fraction occurred. Select the contract KRW rounding rule to confirm the exact remaining refund.")}</p>`;
  }
  if (quote.status === "payment-breakdown-unknown") {
    return `<p class="sx-store is-warn" data-fee-status-note>${T2.L("지금까지 낸 금액이 약정 수수료보다 많은 단계가 있어요. 이미 돌려받거나 취소한 금액 가운데 결제 취소로 돌려받은 금액을 적어야 남은 환불액을 정할 수 있어요.", "Cumulative paid exceeds the stage fee. Enter the payment cancellation portion of the refunded amount to confirm the remaining refund.")}</p>`;
  }
  if (visaDecision === "pending") {
    return `<p class="sx-note is-box" data-fee-status-note>${T2.L("비자 심사가 진행 중이거나 신청 전이라서 비자 거절 환불 대상이 아니에요.", "Visa decision is pending, so visa-refusal refund does not apply.")}</p>`;
  }
  if (visaDecision === "issued") {
    return `<p class="sx-note is-box" data-fee-status-note>${T2.L("비자가 발급된 경우라서 비자 거절 환불 대상이 아니에요.", "Visa was issued, so visa-refusal refund does not apply.")}</p>`;
  }
  return `<p class="sx-note is-box" data-fee-status-note><b>${T2.L("개인 계산 기준 남은 거절 환불액", "Remaining refusal refund from your entries")}</b> ${esc7(formatWon(quote.refundDueWon, T2.en))}</p>`;
}
function renderStageResultRow(row2, outcome, T2) {
  const { quote, visaDecision, ratesBps } = outcome;
  const stageLabel = T2.pick(STAGE_LABELS[row2.id]);
  const feePart = `<span><b>${T2.L("약정 수수료", "Contract fee")}</b> ${esc7(formatWon(row2.feeWon, T2.en))} · ${T2.L("거절 환불률", "Refusal rate")} ${esc7(formatBpsPercent(ratesBps[row2.id]))}</span>`;
  if (quote.status === "payments-unknown") {
    return `<li data-result-stage="${esc7(row2.id)}"><b>${esc7(stageLabel)}</b> ${feePart} · <span>${T2.L("낸 금액과 돌려받은 금액을 적지 않았어요", "Payments not entered")}</span></li>`;
  }
  const paidPart = `<span><b>${T2.L("낸 금액", "Paid")}</b> ${esc7(formatWon(row2.paidWon, T2.en))}</span>`;
  const refundedPart = `<span><b>${T2.L("이미 돌려받거나 취소한 금액", "Refunded or cancelled")}</b> ${esc7(formatWon(row2.refundedWon, T2.en))}</span>`;
  let remainPart = "";
  if (visaDecision === "refused") {
    if (row2.refundDueWon !== null) {
      remainPart = ` · <span><b>${T2.L("남은 환불액", "Remaining refund")}</b> ${esc7(formatWon(row2.refundDueWon, T2.en))}</span>`;
    } else if (row2.refundReason === "rounding-unconfirmed") {
      remainPart = ` · <span><b>${T2.L("남은 환불액", "Remaining refund")}</b> ${T2.L("1원 미만 처리 기준을 골라 주세요", "Choose the rounding rule")}</span>`;
    } else if (row2.refundReason === "payment-breakdown-unknown") {
      remainPart = ` · <span><b>${T2.L("남은 환불액", "Remaining refund")}</b> ${T2.L("결제 취소로 돌려받은 금액을 적어 주세요", "Payment breakdown needed")}</span>`;
    }
  }
  return `<li data-result-stage="${esc7(row2.id)}"><b>${esc7(stageLabel)}</b> ${feePart} · ${paidPart} · ${refundedPart}${remainPart}</li>`;
}
function renderResultInner(outcome, T2) {
  if (!outcome) return "";
  if (outcome.kind === "error") {
    return `<h3 class="sx-h" id="sx-fee-result-h">${T2.L("입력한 숫자를 다시 확인해 주세요", "Check the numbers you entered")}</h3><ul class="sx-rules sx-fee-errors" data-fee-errors>${outcome.errors.map((err) => `<li>${esc7(errorText(err, T2))}</li>`).join("")}</ul>`;
  }
  const { quote, visaDecision, rounding } = outcome;
  const showRefundTotal = visaDecision === "refused" && quote.status === "calculated" && quote.refundDueWon !== null;
  const totals = [
    `<div class="sx-fee-total-item" data-total="fee"><dt>${T2.L("약정 수수료 합계", "Total contract fee")}</dt><dd>${esc7(formatWon(quote.totalFeeWon, T2.en))}</dd></div>`
  ];
  if (quote.totalPaidWon !== null && quote.totalRefundedWon !== null) {
    totals.push(
      `<div class="sx-fee-total-item" data-total="paid"><dt>${T2.L("낸 금액 합계", "Total paid")}</dt><dd>${esc7(formatWon(quote.totalPaidWon, T2.en))}</dd></div>`,
      `<div class="sx-fee-total-item" data-total="refunded"><dt>${T2.L("이미 돌려받거나 취소한 금액 합계", "Total refunded or cancelled")}</dt><dd>${esc7(formatWon(quote.totalRefundedWon, T2.en))}</dd></div>`
    );
  }
  if (showRefundTotal) {
    totals.push(
      `<div class="sx-fee-total-item" data-total="refundDue"><dt>${T2.L("남은 거절 환불액 합계", "Total remaining refusal refund")}</dt><dd>${esc7(formatWon(quote.refundDueWon, T2.en))}</dd></div>`
    );
  }
  return `<h3 class="sx-h" id="sx-fee-result-h">${T2.L("내 계약서 숫자 기준 개인 확인 결과", "Personal check from your contract numbers")}</h3><p class="sx-fine" data-fee-disclaimer>${T2.L("내가 직접 적은 계약서 숫자로만 계산한 개인 참고치예요. 공식 수수료표나 확정 정산서가 아니에요.", "Personal estimate calculated solely from the contract numbers you entered. Not an official fee schedule or settlement statement.")}</p><p class="sx-fine" data-fee-evidence><b>${T2.L("계약서 확인일", "Contract checked")}</b> <span data-fee-checked-at>${esc7(quote.checkedAt)}</span> · <b>${T2.L("비자 상태", "Visa status")}</b> ${esc7(T2.pick(VISA_LABELS[visaDecision]))} · <b>${T2.L("1원 미만 처리", "KRW rounding")}</b> ${esc7(T2.pick(ROUNDING_LABELS[rounding]))}</p>` + renderStatusBanner(outcome, T2) + `<ul class="sx-rules sx-fee-breakdown" data-fee-stages>${quote.stages.map((row2) => renderStageResultRow(row2, outcome, T2)).join("")}</ul><dl class="sx-fee-totals" data-fee-totals>${totals.join("")}</dl>`;
}
function restoreOutcome(state2) {
  if (!state2.submitted) return null;
  if (state2.submitted.kind === "error") {
    return { kind: "error", errors: state2.submitted.errors };
  }
  return evaluateSubmission(state2);
}
function renderServiceFeesPanel({ lang = "ko", serviceFees = {} } = {}) {
  const T2 = pickLang(lang);
  const state2 = sanitizeState(serviceFees);
  const outcome = restoreOutcome(state2);
  const invalidKeys = invalidKeySet(outcome);
  const ariaInvalid = (key) => invalidKeys.has(key) ? ' aria-invalid="true"' : "";
  const stageFieldsets = FEE_STAGES.map((stage) => {
    const label2 = T2.pick(STAGE_LABELS[stage]);
    const row2 = state2.stages[stage];
    const feeKey = fieldKeyOf(stage, "feeWon");
    const rateKey = fieldKeyOf(stage, "visaRefusalRate");
    return `<fieldset class="sx-fee-stage" data-stage="${esc7(stage)}"><legend class="sx-fee-legend">${esc7(label2)}</legend><label class="sx-fee-field"><span class="sx-fee-label"><span class="sr-only">${esc7(label2)} </span>${T2.L("약정 수수료(원)", "Contract fee in KRW")}</span><input type="text" inputmode="numeric" autocomplete="off" id="sx-fee-${esc7(stage)}-feeWon" name="${esc7(feeKey)}" data-stage="${esc7(stage)}" data-fee-field="feeWon" value="${esc7(row2.feeWon)}"${ariaInvalid(feeKey)} required></label><label class="sx-fee-field"><span class="sx-fee-label"><span class="sr-only">${esc7(label2)} </span>${T2.L("비자 거절 때 환불률(%)", "Visa-refusal refund rate in %")}</span><input type="text" inputmode="decimal" autocomplete="off" id="sx-fee-${esc7(stage)}-visaRefusalRate" name="${esc7(rateKey)}" data-stage="${esc7(stage)}" data-fee-field="visaRefusalRate" value="${esc7(row2.visaRefusalRate)}"${ariaInvalid(rateKey)} required></label></fieldset>`;
  }).join("");
  const ledgerRows = FEE_STAGES.map((stage) => {
    const label2 = T2.pick(STAGE_LABELS[stage]);
    const row2 = state2.stages[stage];
    const paidKey = fieldKeyOf(stage, "paidWon");
    const refundedKey = fieldKeyOf(stage, "refundedWon");
    const reversedKey = fieldKeyOf(stage, "reversedWon");
    return `<div class="sx-fee-payment-row" data-payment-stage="${esc7(stage)}" role="group" aria-labelledby="sx-fee-pay-${esc7(stage)}"><p class="sx-fee-row-title" id="sx-fee-pay-${esc7(stage)}"><b>${esc7(label2)}</b></p><label class="sx-fee-field"><span class="sx-fee-label"><span class="sr-only">${esc7(label2)} </span>${T2.L("지금까지 낸 금액(원)", "Cumulative paid in KRW")}</span><input type="text" inputmode="numeric" autocomplete="off" id="sx-fee-${esc7(stage)}-paidWon" name="${esc7(paidKey)}" data-stage="${esc7(stage)}" data-fee-field="paidWon" value="${esc7(row2.paidWon)}"${ariaInvalid(paidKey)}></label><label class="sx-fee-field"><span class="sx-fee-label"><span class="sr-only">${esc7(label2)} </span>${T2.L("이미 돌려받거나 취소한 금액(원)", "Already refunded or cancelled in KRW")}</span><input type="text" inputmode="numeric" autocomplete="off" id="sx-fee-${esc7(stage)}-refundedWon" name="${esc7(refundedKey)}" data-stage="${esc7(stage)}" data-fee-field="refundedWon" value="${esc7(row2.refundedWon)}"${ariaInvalid(refundedKey)}></label><label class="sx-fee-field"><span class="sx-fee-label"><span class="sr-only">${esc7(label2)} </span>${T2.L("그 가운데 결제 취소로 돌려받은 금액(원, 선택)", "Payment cancellations included in refunds (KRW, optional)")}</span><input type="text" inputmode="numeric" autocomplete="off" id="sx-fee-${esc7(stage)}-reversedWon" name="${esc7(reversedKey)}" data-stage="${esc7(stage)}" data-fee-field="reversedWon" value="${esc7(row2.reversedWon)}"${ariaInvalid(reversedKey)}></label></div>`;
  }).join("");
  const visaOptions = VISA_DECISIONS.map((value2) => {
    const selected = state2.visaDecision === value2 ? " selected" : "";
    return `<option value="${esc7(value2)}"${selected}>${esc7(T2.pick(VISA_LABELS[value2]))}</option>`;
  }).join("");
  const roundingOptions = ROUNDING_RULES.map((value2) => {
    const selected = state2.rounding === value2 ? " selected" : "";
    return `<option value="${esc7(value2)}"${selected}>${esc7(T2.pick(ROUNDING_LABELS[value2]))}</option>`;
  }).join("");
  const resultStatus = outcome ? outcome.kind === "error" ? "error" : outcome.quote.status : "";
  const resultAttrs = outcome ? ` aria-labelledby="sx-fee-result-h" data-fee-status="${esc7(resultStatus)}"` : " hidden";
  const resultHtml = outcome ? renderResultInner(outcome, T2) : "";
  return `<section class="sx-domain-panel sx-service-fees" data-fee-panel aria-labelledby="sx-service-fees-h"><div class="sx-stage-head"><h2 class="sx-h" id="sx-service-fees-h">${T2.L("대행 수수료와 환불 안내", "Service fees and refund policy")}</h2></div><p class="sx-note is-box" data-policy-status="${esc7(defaultQuote.status)}" data-policy-basis="${esc7(defaultQuote.source || FEE_POLICY_BASIS)}">${T2.L("대행 수수료와 환불 기준은 아직 확정되지 않았어요.", "Service fee and refund policy are not confirmed yet.")}</p><p class="sx-fine">${T2.L("이미 받은 개인 계약서가 있으면 아래 계산기를 열어 계약서에 적힌 실제 숫자만 직접 넣어 볼 수 있어요.", "If you already have a personal contract, open the optional calculator below and enter the actual numbers from your contract.")}</p><details class="sx-past sx-folded sx-fee-details" data-fee-calculator${state2.open ? " open" : ""}><summary class="sx-fee-summary">${T2.L("내 계약서로 계산하기", "Calculate from my contract")}</summary><p class="sx-fine">${T2.L("입력한 숫자는 이 화면을 벗어나면 바로 지워지며 어디에도 저장하거나 전송하지 않아요. 공식 수수료 안내가 아닌 개인 확인용 계산이에요.", "Entered numbers stay in temporary memory on this screen only and are never saved or sent anywhere. This is a personal estimate, not an official fee quote.")}</p><form class="sx-fee-form" data-fee-form novalidate><div class="sx-fee-meta"><label class="sx-fee-field"><span class="sx-fee-label">${T2.L("계약서를 확인한 날짜", "Date contract was checked")}</span><input type="date" id="sx-fee-checkedAt" name="checkedAt" data-fee-field="checkedAt" value="${esc7(state2.checkedAt)}"${ariaInvalid("checkedAt")} required></label><label class="sx-fee-field"><span class="sx-fee-label">${T2.L("비자 심사 상태", "Visa decision status")}</span><select id="sx-fee-visaDecision" name="visaDecision" data-fee-field="visaDecision">${visaOptions}</select></label><label class="sx-fee-field"><span class="sx-fee-label">${T2.L("계약서의 1원 미만 처리 기준(선택)", "Contract KRW rounding rule (optional)")}</span><select id="sx-fee-rounding" name="rounding" data-fee-field="rounding">${roundingOptions}</select></label></div>` + stageFieldsets + `<div class="sx-fee-ledger" data-fee-ledger role="group" aria-labelledby="sx-fee-ledger-h"><h3 class="sx-h sx-fee-subhead" id="sx-fee-ledger-h">${T2.L("실제로 내고 돌려받은 금액(선택)", "Actual payments and refunds (optional)")}</h3><p class="sx-fine">${T2.L("낸 금액까지 함께 계산하려면 세 단계 모두 지금까지 낸 금액과 이미 돌려받거나 취소한 금액을 적어 주세요. 아직 내지 않았거나 돌려받지 않은 단계에는 0을 적어요.", "To include payments, enter paid and refunded amounts for all three stages. Enter 0 explicitly for stages known to be unpaid or unrefunded.")}</p>` + ledgerRows + `</div><div class="sx-row2 sx-fee-actions"><button type="submit" class="sx-btn2 sx-fee-submit" data-fee-submit>${T2.L("내 계약서 숫자로 계산하기", "Calculate personal estimate")}</button></div></form><div class="sx-fee-live" aria-live="polite"><div class="sx-fee-result" data-fee-result tabindex="-1" role="region"${resultAttrs}>${resultHtml}</div></div></details></section>`;
}
function isOwnedFieldControl(el) {
  if (!el || typeof el.getAttribute !== "function") return false;
  const field2 = el.getAttribute("data-fee-field");
  if (!field2) return false;
  if (TOP_FIELDS.includes(field2)) return !el.getAttribute("data-stage");
  if (STAGE_FIELDS.includes(field2)) return FEE_STAGES.includes(el.getAttribute("data-stage"));
  return false;
}
function readRawFormValues(form) {
  const raw = {
    checkedAt: "",
    visaDecision: "pending",
    rounding: "",
    stages: {
      contract: emptyStageDraft(),
      admission: emptyStageDraft(),
      enrollment: emptyStageDraft()
    }
  };
  const controls = form.querySelectorAll("[data-fee-field]");
  for (const el of controls) {
    if (!isOwnedFieldControl(el)) continue;
    const field2 = el.getAttribute("data-fee-field");
    const stage = el.getAttribute("data-stage");
    const val = typeof el.value === "string" ? el.value : "";
    if (stage) raw.stages[stage][field2] = val;
    else raw[field2] = val;
  }
  return raw;
}
function hideResultElement(panel) {
  const resultEl = panel.querySelector("[data-fee-result]");
  if (!resultEl) return;
  resultEl.hidden = true;
  resultEl.removeAttribute("aria-labelledby");
  resultEl.removeAttribute("data-fee-status");
  resultEl.innerHTML = "";
}
function syncAriaInvalid(form, invalidKeys) {
  const controls = form.querySelectorAll("[data-fee-field]");
  let firstInvalid = null;
  for (const el of controls) {
    if (!isOwnedFieldControl(el)) continue;
    const key = fieldKeyOf(el.getAttribute("data-stage"), el.getAttribute("data-fee-field"));
    if (invalidKeys.has(key)) {
      el.setAttribute("aria-invalid", "true");
      if (!firstInvalid) firstInvalid = el;
    } else {
      el.removeAttribute("aria-invalid");
    }
  }
  return firstInvalid;
}
function handleServiceFeesEvent(event, { lang = "ko", serviceFees = {} } = {}) {
  if (!event || typeof event.type !== "string") return false;
  const { type, target } = event;
  if (type !== "input" && type !== "change" && type !== "submit" && type !== "toggle") return false;
  if (!target || typeof target.closest !== "function") return false;
  const panel = target.closest(".sx-service-fees");
  if (!panel) return false;
  if (type === "toggle") {
    if (typeof target.tagName !== "string" || target.tagName.toLowerCase() !== "details" || !target.hasAttribute("data-fee-calculator")) {
      return false;
    }
    const next = sanitizeState(serviceFees);
    next.open = Boolean(target.open);
    commitState(serviceFees, next);
    return true;
  }
  if (type === "input" || type === "change") {
    const form = target.closest("form.sx-fee-form");
    if (!form || form.closest(".sx-service-fees") !== panel || !isOwnedFieldControl(target)) return false;
    const raw = readRawFormValues(form);
    const details = panel.querySelector("details[data-fee-calculator]");
    const next = sanitizeState({
      ...raw,
      open: details ? Boolean(details.open) : true,
      submitted: null
    });
    commitState(serviceFees, next);
    syncAriaInvalid(form, /* @__PURE__ */ new Set());
    hideResultElement(panel);
    return true;
  }
  if (type === "submit") {
    if (typeof target.tagName !== "string" || target.tagName.toLowerCase() !== "form" || !target.classList?.contains("sx-fee-form") && !target.hasAttribute?.("data-fee-form")) {
      return false;
    }
    if (typeof event.preventDefault === "function") event.preventDefault();
    const details = panel.querySelector("details[data-fee-calculator]");
    if (details) details.open = true;
    const raw = readRawFormValues(target);
    const outcome = evaluateSubmission(raw);
    const next = sanitizeState({
      ...raw,
      open: true,
      submitted: outcome.kind === "error" ? { kind: "error", errors: outcome.errors } : { kind: "quote" }
    });
    commitState(serviceFees, next);
    const invalidKeys = invalidKeySet(outcome);
    const firstInvalid = syncAriaInvalid(target, invalidKeys);
    const resultEl = panel.querySelector("[data-fee-result]");
    if (resultEl) {
      const T2 = pickLang(lang);
      const status = outcome.kind === "error" ? "error" : outcome.quote.status;
      resultEl.hidden = false;
      resultEl.setAttribute("aria-labelledby", "sx-fee-result-h");
      resultEl.setAttribute("data-fee-status", status);
      resultEl.innerHTML = renderResultInner(outcome, T2);
    }
    if (outcome.kind === "error") {
      (firstInvalid || resultEl)?.focus?.();
    }
    return true;
  }
  return false;
}

// experiences/path-app/interview-shape.mjs
var INTERVIEW_LANGS = Object.freeze(["ko", "en", "mn"]);
var INTERVIEW_STATUSES = Object.freeze(["done", "refused", "limit", "busy", "unavailable", "done_before"]);
var INTERVIEW_PROGRAMS = Object.freeze({ "jbnu-ug": "전북대학교", "wku-ug": "원광대학교", "jj-ug": "전주대학교" });
var track = (id, name, main, followups, about) => Object.freeze({ id, name, main, followups: Object.freeze(followups), about });
var TRACKS = Object.freeze([
  track(
    "motive",
    "지원한 이유",
    "우리 학교에 지원한 이유를 말씀해 주세요.",
    ["그렇게 생각하게 된 계기를 한 가지 이야기해 주세요.", "다른 나라가 아니라 한국을 고른 이유는 무엇입니까?"],
    "why the applicant wants to study at this Korean university"
  ),
  track(
    "study",
    "공부할 계획",
    "입학하면 무엇을 어떻게 공부하고 싶습니까?",
    ["그 공부를 위해 지금 준비하고 있는 것은 무엇입니까?", "수업을 듣다가 모르는 것이 있으면 어떻게 하겠습니까?"],
    "what the applicant wants to study after admission and how"
  ),
  track(
    "life",
    "한국 생활",
    "한국에서 혼자 생활할 때 가장 신경 쓸 것은 무엇입니까?",
    ["그 일을 위해 어떤 준비를 하겠습니까?", "힘든 일이 생기면 누구와 어떻게 이야기하겠습니까?"],
    "how the applicant will manage daily life and adapt in Korea"
  )
]);
var TRACK_IDS = Object.freeze(TRACKS.map((t2) => t2.id));

// experiences/path-app/path-ui.mjs
var esc8 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var svg3 = (p) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
var GO2 = svg3('<path d="M4 10h11.5M11 5.5 15.5 10 11 14.5"/>');
var BACK3 = svg3('<path d="M12.5 4.5 7 10l5.5 5.5"/>');
var ON3 = svg3('<path d="m5 10.4 3.2 3.1L15 6.6"/>');
function ctx2(view) {
  const now = view.now || /* @__PURE__ */ new Date();
  const en = view.lang === "en";
  const L7 = (ko, e) => en ? e : ko;
  const pick2 = (o) => o ? en ? o.en : o.ko : "";
  const asOf = new Date(new Date(now).getTime() + 9 * 36e5).toISOString().slice(0, 10);
  const thisYear = Number(asOf.slice(0, 4));
  return { now, asOf, en, L: L7, pick: pick2, md: (d) => monthDay(d, en, thisYear), profile: view.profile || {}, programs: view.programs || [], persisted: view.persisted !== false, store: ["account", "blocked", "wait"].includes(view.store) ? view.store : "tab", storeNote: String(view.storeNote || ""), note: typeof view.note === "string" ? view.note : "" };
}
var newTab3 = (T2) => `<span class="sr-only"> (${T2.L("새 탭에서 열림", "opens in new tab")})</span>`;
var STAGE = {
  apply: { ko: "원서와 함께", en: "With the application", who: { ko: "대학에 내요", en: "To the university" } },
  admitted: { ko: "합격 뒤", en: "After admission", who: { ko: "대학에 내요", en: "To the university" } },
  visa: { ko: "비자", en: "Visa", who: { ko: "비자신청센터(KVAC)에 내요", en: "To the visa center (KVAC)" } }
};
function planSummary(plan, T2) {
  if (plan.status !== "available") return { card: T2.L("이 학기 요강 확인이 필요해요.", "Check the guide for this intake.") };
  const post2 = { dates: plan.timeline.filter((d) => d.basis === "guide") };
  const apply = nextDate(post2, T2.now, { skipDocs: true });
  if (apply) {
    const st = apply.status.state, md = T2.md(apply.due);
    const when = st === "before" ? T2.L(`${md} 시작`, `opens ${md}`) : st === "open" ? T2.L(`${md} 마감`, `closes ${md}`) : md;
    const tag2 = `${T2.pick(apply.date.label)} · ${when}`;
    return { tag: tag2, card: T2.L(`다음: ${tag2}`, `Next: ${tag2}`) };
  }
  const hasOpenOrFutureRound = plan.rounds.some((round) => round.status.state !== "past");
  const docs = nextDate(post2, T2.now);
  if (docs) {
    const tag2 = `${T2.pick(docs.date.label)} ${T2.md(docs.due)}`;
    const closed = hasOpenOrFutureRound ? "" : T2.L("이번 원서 접수는 끝났어요. ", "Applications for this intake have closed. ");
    return {
      tag: tag2,
      message: closed + T2.L(`이 차수에 원서를 냈다면 다음 기한을 챙겨 주세요. ${tag2}`, `If you applied in this round, your next deadline is ${tag2}.`),
      card: T2.L(`이미 원서를 냈다면 · ${tag2}`, `If you applied · ${tag2}`)
    };
  }
  if (hasOpenOrFutureRound) {
    const tag2 = T2.L("선택한 차수 접수 끝남", "Selected round closed");
    return { tag: tag2, card: tag2, message: T2.L("선택한 차수의 원서 접수가 끝났어요. 다른 차수의 접수 기간도 살펴보세요.", "Your selected round has closed. Check the other rounds for this intake.") };
  }
  return {
    tag: T2.L("이번 원서 접수 끝남", "Applications closed"),
    card: T2.L("이번 원서 접수는 끝났어요", "Applications closed"),
    message: T2.L("이번 원서 접수는 끝났어요. 다음 요강을 기다려요.", "Applications for this intake have closed. Wait for the next guide.")
  };
}
function pathTarget(view, T2 = ctx2(view)) {
  const id = T2.profile.target;
  const program = id ? programById(T2.programs, id) : null;
  const documentGuide = program && !program.example ? PROGRAM_DOCS[program.id] : null;
  if (!documentGuide) return null;
  const form = view.admission || {};
  const targetTerm = form.targetTerm || program.intake;
  const lead = PREPARATION_DAYS.find((n) => String(n) === String(form.prepareDaysBefore));
  const plan = buildAdmissionPlan({
    programId: id,
    targetTerm,
    asOf: T2.asOf,
    profile: T2.profile,
    roundStart: form.roundStart || null,
    prepareDaysBefore: lead ?? null,
    visaApplicationCountry: form.visaApplicationCountry || null,
    nationality: form.nationality || null
  });
  const all = plan.checklist;
  const set = {
    program: documentGuide,
    visa: plan.visaGuide ? VISA_DOCS[plan.visa.type] : null,
    all,
    mine: all.filter((d) => d.requirement === "required"),
    notMine: all.filter((d) => d.requirement === "conditional")
  };
  return { program, plan, set };
}
var doneIds = (set) => new Set(set.all.filter((d) => d.selfMarkedAt).map((d) => d.id));
function stageCounts(set, profile2) {
  const done = new Set((profile2.docs || []).map((d) => d.id));
  const out = {};
  for (const stage of ["apply", "admitted", "visa"]) {
    const list = set.mine.filter((d) => d.stage === stage);
    out[stage] = { n: list.filter((d) => done.has(d.id)).length, total: list.length };
  }
  return out;
}
function docRow(d, T2, done) {
  const on = done.has(d.id);
  const line = (label2, o) => o ? `<p class="sx-doc-line"><b>${label2}</b> ${esc8(T2.pick(o))}</p>` : "";
  const visa = d.stage === "visa";
  const recheck = d.needsRecheck ? `<p class="sx-note is-box">${T2.L("준비 표시 뒤에 서류 요건이 바뀌었어요. 다시 확인해 주세요.", "The document requirements changed after you marked it ready. Check them again.")}</p>` : "";
  const unclear = recheck + (!d.unclear ? "" : visa ? `<div class="sx-unclear"><p><b>${T2.L("KVAC에 확인할 것", "Check with KVAC")}</b> ${esc8(T2.pick(d.unclear))}</p></div>` : `<div class="sx-unclear"><p><b>${T2.L("요강에서 두 가지로 읽혀요", "The guide can be read two ways")}</b> ${esc8(T2.pick(d.unclear))}</p><p>${T2.L("대학에 먼저 물어보세요.", "Ask the university first.")}</p></div>`);
  const acts = (visa ? "" : `<button type="button" class="sx-link sx-trlink" data-action="dcOpen" data-id="${esc8(d.id)}">${T2.L("서류 점검", "Check this document")}<span class="sr-only"> · ${esc8(T2.pick(d.name))}</span>${GO2}</button>`) + (translateKindOf(d.id) ? `<button type="button" class="sx-link sx-trlink is-tr" data-action="trOpen" data-id="${esc8(d.id)}">${T2.L("몽골어 서류의 번역 초안 만들기", "Make a translation draft of the Mongolian document")}<span class="sr-only"> · ${esc8(T2.pick(d.name))}</span>${GO2}</button>` : "");
  return `<li class="sx-docrow jb-doc${on ? " is-on" : ""}"><div class="jb-doc-h"><span class="jb-sheet" aria-hidden="true"></span><div class="sx-doc-main"><b class="sx-doc-name">${esc8(T2.pick(d.name))}</b>${T2.en ? `<small class="sx-doc-ko" lang="ko">${esc8(d.name.ko)}</small>` : ""}</div><button type="button" class="sx-btn2 sm sx-docbtn" aria-pressed="${on}" data-action="docToggle" data-id="${esc8(d.id)}"><span class="sx-on">${ON3}</span>${T2.L("준비했어요", "Ready")}<span class="sr-only"> ${esc8(T2.pick(d.name))}</span></button></div><div class="jb-doc-body">${d.only ? `<p class="sx-doc-line"><b>${T2.L("해당자", "Who")}</b> ${esc8(T2.pick(d.only.cond))}</p>` : ""}${line(T2.L("구하는 곳", "Where to get it"), d.from)}${line(T2.L("날짜 조건", "Date rule"), d.when)}${d.note ? `<p class="sx-doc-note">${esc8(T2.pick(d.note))}</p>` : ""}${unclear}${acts ? `<div class="jb-acts">${acts}</div>` : ""}</div></li>`;
}
function stageBlock(stage, t2, T2, done, counts) {
  const docs = t2.set.mine.filter((d) => d.stage === stage), folds = t2.set.notMine.filter((d) => d.stage === stage);
  if (!docs.length && !folds.length) return "";
  const src = stage === "visa" ? t2.set.visa : t2.set.program;
  const c = counts[stage];
  const label2 = stage === "visa" ? `${T2.pick(STAGE.visa)} · ${T2.pick(t2.set.visa.name)}` : T2.pick(STAGE[stage]);
  const head3 = `<div class="sx-stage-head"><h2 class="sx-h" id="sx-stage-${stage}">${esc8(label2)}</h2><span class="sx-stage-who">${T2.pick(STAGE[stage].who)}</span></div>`;
  const meta = `<p class="sx-src"><b>${T2.L("출처", "Source")}</b> <a href="${esc8(src.source.url)}" target="_blank" rel="noopener noreferrer">${esc8(T2.pick(src.source.title))}${newTab3(T2)}</a> · ${T2.L("확인", "checked")} ${esc8(src.checkedAt)}${stage !== "visa" && t2.set.program.term ? ` · ${esc8(T2.pick(t2.set.program.term))}` : ""}</p>`;
  const stale = isStalePost({ checkedAt: src.checkedAt }, T2.now) ? `<p class="sx-note is-box">${T2.L("확인한 지 90일이 지났어요. 서류는 원문에서 다시 확인하세요.", "This was checked more than 90 days ago. Check the documents in the original.")}</p>` : "";
  const rules = stage !== "admitted" && ((src.rules || []).length || (src.unclear || []).length) ? `<ul class="sx-rules">${(src.rules || []).map((r) => `<li>${esc8(T2.pick(r))}</li>`).join("")}${(src.unclear || []).map((r) => `<li class="is-unclear"><b>${T2.L("요강에서 두 가지로 읽혀요", "The guide can be read two ways")}</b> ${esc8(T2.pick(r))}</li>`).join("")}</ul>` : "";
  const progress = `<div class="sx-prog-row"><progress class="sx-prog" value="${c.n}" max="${c.total}" aria-labelledby="sx-stage-${stage} sx-prog-${stage}"></progress><span class="sx-prog-text" id="sx-prog-${stage}">${T2.L(`${c.n}/${c.total} 표시`, `${c.n} of ${c.total} marked`)}</span></div>`;
  let doneMsg = "";
  if (stage === "apply" && c.total > 0 && c.n === c.total) {
    const folded = folds.length, unclear = docs.filter((d) => d.unclear).length + (t2.set.program.unclear || []).length;
    const extra = [folded ? T2.L(`해당하는 사람만 내는 서류 ${folded}개`, `${folded} document${folded === 1 ? "" : "s"} only some applicants submit`) : "", unclear ? T2.L(`요강이 두 가지로 읽히는 곳 ${unclear}개`, `${unclear} place${unclear === 1 ? "" : "s"} where the guide reads two ways`) : ""].filter(Boolean);
    doneMsg = `<p class="sx-note is-box sx-done">${T2.L("원서 서류를 다 표시했어요.", "You have marked all application documents.")}${extra.length ? ` ${T2.L(`${extra.join(", ")}는 따로 확인하세요.`, `Check separately: ${extra.join("; ")}.`)}` : ""} ${T2.L("접수 방법은 요강에서 확인하세요.", "Check how to apply in the guide.")} <a href="${esc8(t2.set.program.source.url)}" target="_blank" rel="noopener noreferrer">${T2.L("요강 보기", "Open the guide")}${newTab3(T2)}</a></p>`;
  }
  const marked = folds.filter((d) => done.has(d.id)).length;
  const foldedList = folds.length ? `<details class="sx-past sx-folded" data-fold="docs-${stage}"><summary>${T2.L(`해당하는 사람만 내는 서류 ${folds.length}개`, `${folds.length} document${folds.length === 1 ? "" : "s"} only some applicants submit`)}${marked ? T2.L(` · ${marked}개 표시`, ` · ${marked} marked`) : ""}</summary><ul class="sx-docs">${folds.map((d) => docRow(d, T2, done)).join("")}</ul></details>` : "";
  return `<section class="sx-stage" aria-labelledby="sx-stage-${stage}">${head3}${meta}${stale}${docs.length ? progress : ""}${rules}${docs.length ? `<ul class="sx-docs">${docs.map((d) => docRow(d, T2, done)).join("")}</ul>` : ""}${foldedList}${doneMsg}</section>`;
}
function storeNote(T2) {
  if ((T2.store === "blocked" || T2.store === "wait") && T2.storeNote) return `<p class="sx-fine">${esc8(T2.storeNote)}</p>`;
  if (T2.store === "account") return `<p class="sx-fine">${T2.L("표시는 계정에 저장돼요. 내 정보에서 지울 수 있어요.", "Marks are saved to your account. You can delete them on the Profile page.")}</p>`;
  return T2.persisted ? `<p class="sx-fine">${T2.L("표시는 이 탭에만 있어요. 탭을 닫거나 로그아웃하면 사라져요.", "Marks stay in this tab only. They disappear when you close the tab or sign out.")}</p>` : `<p class="sx-store is-warn">${T2.L("이 브라우저에서는 저장할 수 없어서 표시를 지금 화면에서만 기억해요. 새로 고치면 사라져요.", "This browser cannot store marks, so they are remembered on this screen only and are lost on reload.")}</p>`;
}
function interviewCard(program, T2) {
  if (!Object.hasOwn(INTERVIEW_PROGRAMS, program.id)) return "";
  return `<section class="sx-card lapis" aria-labelledby="sx-interview-h"><h2 id="sx-interview-h">${T2.L("면접을 한국어로 연습해 봐요", "Practice the interview in Korean")}</h2><p>${T2.L("여섯 질문에 글이나 말로 답해요. 실제 질문은 대학마다 달라요. 연습이고, 점수나 합격을 말하지 않아요.", "Answer six questions by typing or speaking. Real questions differ by university. It is practice and gives no score or admission result.")}</p><button type="button" class="sx-btn2" data-action="interviewOpen" data-id="${esc8(program.id)}">${T2.L("면접 연습", "Interview practice")}${GO2}</button></section>`;
}
function renderPath(view) {
  const T2 = ctx2(view), t2 = pathTarget(view, T2);
  const back = `<button type="button" class="sx-back" data-action="nav" data-page="today">${BACK3}${T2.L("오늘", "Today")}</button>`;
  if (!t2) {
    return `<div class="sx">${back}<header class="sx-head"><p class="sx-kicker">${T2.L("내 길", "My path")}</p><h1 class="sx-title page-title" tabindex="-1">${T2.L("준비할 과정을 골라 주세요", "Pick a program to prepare for")}</h1><p class="sx-lead">${T2.L("대학 탭에서 과정을 열고 「이 과정으로 준비하기」를 누르면, 그 과정에 내는 서류와 기한을 여기에 모아 보여 줘요.", "Open a program in the Schools tab and press “Prepare for this program”. Its documents and deadlines will be gathered here.")}</p></header><button type="button" class="sx-cta" data-action="nav" data-page="univ">${T2.L("대학 보기", "Browse schools")} ${GO2}</button>${renderServiceFeesPanel(view)}</div>`;
  }
  const { program, plan, set } = t2, done = doneIds(set), counts = stageCounts(set, T2.profile);
  const controls = renderAdmissionControls(view, t2, T2);
  if (plan.status !== "available") return `<div class="sx jb">${back}<header class="jb-dh"><h1 class="sx-title page-title" tabindex="-1">${esc8(T2.pick(program.name))}</h1></header>${controls}${renderServiceFeesPanel(view)}<button class="sx-btn2 line" data-action="pathPick" data-id="${esc8(program.id)}">${T2.L("준비 그만하기", "Stop preparing")}</button></div>`;
  const { tag: tag2, message } = planSummary(plan, T2);
  const closed = message ? `<p class="sx-note is-box">${esc8(message)}</p>` : "";
  const status = set.program.status ? `<p class="sx-note is-box">${esc8(T2.pick(set.program.status))}</p>` : "";
  const ask = set.program.ask ? `<p class="sx-fine"><b>${T2.L("물을 곳", "Ask")}</b> ${esc8(T2.pick(set.program.ask))}</p>` : "";
  const stages = ["apply", "admitted", "visa"], total = stages.reduce((a, s) => a + counts[s].total, 0), doneN = stages.reduce((a, s) => a + counts[s].n, 0);
  const segs = stages.map((s) => Array.from({ length: counts[s].total }, (_, i) => {
    const c = [i < counts[s].n ? "is-on" : "", i === 0 && s !== "apply" ? "is-gap" : ""].filter(Boolean).join(" ");
    return c ? `<i class="${c}"></i>` : "<i></i>";
  }).join("")).join("");
  const stageName = (s) => s === "visa" ? T2.pick(STAGE.visa) : T2.pick(STAGE[s]);
  const sum = `<section class="jb-card jb-sum" aria-labelledby="jb-sum-h"><div class="jb-dnum"><p class="jb-n" id="jb-sum-h"><span aria-hidden="true"><b>${doneN}</b><small>/${total}</small><em>${T2.L("준비했어요", "ready")}</em></span><span class="sr-only">${T2.L(`꼭 내는 서류 ${total}개 가운데 ${doneN}개를 준비했어요`, `${doneN} of ${total} required documents ready`)}</span></p><span class="jb-due">${esc8(tag2)}</span></div>
<div class="jb-segs" aria-hidden="true">${segs}</div><ul class="jb-stg">${stages.filter((s) => counts[s].total).map((s) => `<li>${esc8(stageName(s))} <b>${counts[s].n}/${counts[s].total}</b></li>`).join("")}</ul></section>`;
  return `<div class="sx jb jb-docs">${back}
<header class="jb-dh"><p class="sx-kicker">${T2.L("준비 중인 과정", "Preparing for")} · ${esc8(T2.pick(program.place))}</p>
<h1 class="sx-title page-title" tabindex="-1">${esc8(T2.pick(program.name))}${program.level !== "language" ? T2.L(" 학부", " undergraduate") : ""}</h1>
<p class="jb-dsub">${set.program.term ? `${esc8(T2.pick(set.program.term))} · ` : ""}${T2.L("요강 확인", "guide checked")} ${esc8(set.program.checkedAt)}</p></header>
${sum}${controls}
<p class="sx-lead">${esc8(T2.pick(set.program.how))}</p>${closed}${status}${ask}
<p class="sx-note">${T2.L("「준비했어요」는 내가 표시한 것이에요. 대학이나 비자신청센터(KVAC)가 확인한 것이 아니에요.", "“Ready” is your own mark. It is not a check by the university or the visa center (KVAC).")}</p>
${storeNote(T2)}${view.docFull ? `<p class="sx-store is-warn">${T2.L("표시가 예순 개라 더 넣을 수 없어요. 다른 과정의 표시를 뺀 뒤 넣어 주세요.", "You already have 60 marks. Remove some from another program first.")}</p>` : ""}
${renderPlanDates(view, t2, T2)}
${interviewCard(program, T2)}
${["apply", "admitted", "visa"].map((s) => stageBlock(s, t2, T2, done, counts)).join("")}
${renderServiceFeesPanel(view)}
<div class="sx-row2"><button type="button" class="sx-btn2" data-action="univOpen" data-id="${esc8(program.id)}">${T2.L("과정 자세히 보기", "Program details")}</button><button type="button" class="sx-btn2 line" data-action="pathPick" data-id="${esc8(program.id)}">${T2.L("준비 그만하기", "Stop preparing")}</button></div>
<p class="sx-fine">${T2.L("이 목록은 입학이나 비자를 약속하지 않아요. 마지막 판단은 대학과 출입국이 해요.", "This list does not promise admission or a visa. The university and immigration office make the final decision.")}</p></div>`;
}
function pathPlanSay(view) {
  const T2 = ctx2(view), t2 = pathTarget(view, T2);
  if (!t2) return "";
  const { plan } = t2;
  const end = (s) => /[.!?]$/.test(s) ? s : `${s}.`;
  const parts2 = [end(planSummary(plan, T2).card)];
  if (plan.status === "available") {
    const earlier = earlierRoundDocs(view, t2, T2.asOf).length;
    if (earlier) parts2.push(T2.L(`앞 차수에 원서를 냈다면 챙길 서류 기한 ${earlier}개도 함께 보여요.`, `${earlier} remaining document deadline${earlier === 1 ? "" : "s"} for earlier rounds ${earlier === 1 ? "is" : "are"} also shown.`));
    const personal = plan.timeline.filter((d) => d.basis === "personal").length;
    if (personal) parts2.push(T2.L(`내가 정한 준비 시작일 ${personal}개가 보여요.`, `${personal} preparation date${personal === 1 ? "" : "s"} shown.`));
    parts2.push(plan.visaGuide ? T2.L("비자 서류도 함께 보여요.", "Visa documents are shown too.") : T2.L("비자 서류는 국적과 비자 신청 국가를 모두 몽골로 고르면 보여요.", "Visa documents appear when you choose Mongolia for both nationality and visa application country."));
  }
  return parts2.join(" ");
}
function renderPathCard(view) {
  const T2 = ctx2(view), t2 = pathTarget(view, T2);
  if (!t2) return "";
  const c = stageCounts(t2.set, T2.profile).apply;
  const next = planSummary(t2.plan, T2).card;
  const progress = c.total ? `<span class="sx-prog-row"><progress class="sx-prog" value="${c.n}" max="${c.total}" aria-hidden="true"></progress><span>${T2.L(`원서 서류 ${c.n}/${c.total} 표시`, `Application documents ${c.n} of ${c.total} marked`)}</span></span>` : "";
  return `<section class="sx sx-today" aria-labelledby="sx-path-h"><h2 class="sx-h" id="sx-path-h">${T2.L("내 길", "My path")}</h2><button type="button" class="sx-pathcard" data-action="nav" data-page="path"><span class="sx-pathcard-main"><small>${T2.L("준비 중인 과정", "Preparing for")}</small><b>${esc8(T2.pick(t2.program.name))}${t2.program.level !== "language" ? T2.L(" 학부", " undergraduate") : ""}</b>${progress}<small>${esc8(next)}</small></span><span class="sx-go" aria-hidden="true">${GO2}</span></button></section>`;
}
function renderPathPick(view, program) {
  const T2 = ctx2(view);
  if (!program || program.example) return "";
  if (!Object.hasOwn(PROGRAM_DOCS, program.id)) return "";
  const on = T2.profile.target === program.id;
  const visa = visaFor(program) === "D-2" ? T2.L("유학(D-2)", "student (D-2)") : T2.L("어학연수(D-4-1)", "language trainee (D-4-1)");
  return `<section class="sx-card butter sx-pathpick"><p class="sx-k">${T2.L("내 길", "My path")}</p><h2>${T2.L(`이 과정의 원서 · 합격 뒤 서류와 ${visa} 비자 서류를 한곳에서 챙겨요.`, `Keep this program’s application and post-admission documents and the ${visa} visa documents in one place.`)}</h2><div class="sx-row2"><button type="button" class="sx-btn2" aria-pressed="${on}" data-action="pathPick" data-id="${esc8(program.id)}"><span class="sx-on">${ON3}</span>${T2.L("이 과정으로 준비하기", "Prepare for this program")}</button>${on ? `<button type="button" class="sx-link" data-action="nav" data-page="path">${T2.L("내 길 열기", "Open my path")}${GO2}</button>` : ""}</div></section>`;
}

// experiences/path-app/translate-shape.mjs
var TRANSLATE_KINDS = Object.freeze(["grad", "transcript"]);
var TRANSLATE_CONSENT_VERSION = 1;
var TRANSLATE_LANGS = Object.freeze(["ko", "en", "mn"]);
var TRANSLATE_AGES = Object.freeze(["adult", "teen"]);
var MAX_LINES = 80;
var MAX_LINE_CHARS = 300;
var MAX_TOTAL_CHARS = 4e3;
var MIN_TOTAL_CHARS = 20;
var MIN_CYRILLIC_SHARE = 0.4;
var MAX_OUT_CHARS = 1200;
var FLAGS = Object.freeze(["name", "school", "grade", "term", "none"]);
var VERDICTS = Object.freeze(["same", "differs", "unsure"]);
var REASONS = Object.freeze(["meaning", "missing", "added", "term", "none"]);
var STATUSES = Object.freeze(["done", "refused", "limit", "busy", "unavailable", "done_before"]);
var MAX_REQUEST_BYTES = 64 * 1024;
var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var fault3 = (code) => Object.assign(new Error(code), { code });
var plain = (v) => {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return false;
  const p = Object.getPrototypeOf(v);
  return p === null || Object.getPrototypeOf(p) === null;
};
var exactKeys = (v, keys) => plain(v) && Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k));
var chars = (s) => [...s].length;
var HIDDEN_SRC = "[\\u0000-\\u001F\\u007F-\\u009F\\u200B-\\u200F\\u202A-\\u202E\\u2060-\\u2069\\uFEFF]";
var hasHidden = (s) => new RegExp(HIDDEN_SRC).test(s);
var cellSpaces = (s) => s.replace(/[\t\v\f]+/g, " ");
var RD_LETTER = "[А-ЯЁӨҮа-яёөүABCEHKMOPTXYaceopxy]";
var RD_SRC = `(?<![\\p{L}\\p{N}⟦])(${RD_LETTER}{2})[\\s-]?(\\d{8})(?![\\p{N}⟧])`;
var rdRe = () => new RegExp(RD_SRC, "gu");
var TOKEN_RE = () => /⟦R(\d{1,3})⟧/g;
var token = (n) => `⟦R${n}⟧`;
var SERVER_TOKEN = token(0);
var LATIN_TO_CYR = { A: "А", B: "В", C: "С", E: "Е", H: "Н", K: "К", M: "М", O: "О", P: "Р", T: "Т", X: "Х", Y: "У" };
var canonRd = (letters, digits) => [...letters.toUpperCase()].map((c) => LATIN_TO_CYR[c] || c).join("") + digits;
function maskLines(lines) {
  const keys = [], slots = [];
  const masked = lines.map((line) => line.replace(rdRe(), (whole, letters, digits) => {
    const key = canonRd(letters, digits);
    let n = keys.indexOf(key) + 1;
    if (!n) {
      keys.push(key);
      slots.push(whole);
      n = keys.length;
    }
    return token(n);
  }));
  return { lines: masked, slots };
}
var tokensOf = (text2) => [...String(text2 ?? "").matchAll(TOKEN_RE())].map((m) => m[0]).sort();
var sameTokens = (a, b) => {
  const x = tokensOf(a), y = tokensOf(b);
  return x.length === y.length && x.every((t2, i) => t2 === y[i]);
};
function restoreTokens(text2, slots, hidden) {
  return String(text2 ?? "").replace(TOKEN_RE(), (whole, n) => {
    const i = Number(n) - 1;
    return i >= 0 && i < slots.length ? slots[i] : hidden;
  });
}
var MN_UNIT_ORDINALS = [
  ["нэгдүгээр", 1],
  ["хоёрдугаар", 2],
  ["гуравдугаар", 3],
  ["дөрөвдүгээр", 4],
  ["тавдугаар", 5],
  ["зургаадугаар", 6],
  ["зургадугаар", 6],
  ["долоодугаар", 7],
  ["долдугаар", 7],
  ["наймдугаар", 8],
  ["есдүгээр", 9]
];
var MN_TENS = { арван: 10, хорин: 20, гучин: 30, дөчин: 40, тавин: 50, жаран: 60, далан: 70, наян: 80, ерэн: 90 };
var MN_TEN_ORDINALS = [["аравдугаар", 10], ["хорьдугаар", 20], ["гучдугаар", 30]];
var MN_COMPOUND_RE = new RegExp(`(${Object.keys(MN_TENS).join("|")})\\s+(${MN_UNIT_ORDINALS.map(([w]) => w).join("|")})`, "gu");
var ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
function numberize(text2) {
  let s = String(text2 ?? "").replace(TOKEN_RE(), " ").toLowerCase();
  s = s.replace(MN_COMPOUND_RE, (m, tens, unit) => ` ${MN_TENS[tens] + MN_UNIT_ORDINALS.find(([w]) => w === unit)[1]} `);
  for (const [word, n] of [...MN_TEN_ORDINALS, ...MN_UNIT_ORDINALS]) s = s.split(word).join(` ${n} `);
  return s.replace(/(?<![\p{L}\p{N}])(XII|XI|IX|X|VIII|VII|VI|IV|V|III|II|I)(?![\p{L}\p{N}])/giu, (m) => ` ${ROMAN[m.toUpperCase()]} `);
}
function digitSet(text2) {
  return new Set((numberize(text2).match(/\d+/g) || []).map((d) => d.replace(/^0+(?=\d)/, "")));
}
function sameNumbers(source, draft) {
  const a = digitSet(source), b = digitSet(draft);
  return a.size === b.size && [...a].every((v) => b.has(v));
}
function splitPasted(text2) {
  const raw = String(text2 ?? "").normalize("NFC").replace(/\r\n?/g, "\n");
  const lines = raw.split("\n").map((l) => cellSpaces(l).replace(new RegExp(HIDDEN_SRC, "g"), "").replace(/\s+/g, " ").trim().normalize("NFC")).filter(Boolean);
  if (!lines.length) return { error: "empty", lines: [] };
  if (lines.length > MAX_LINES) return { error: "lines", lines };
  const sent = maskLines(lines).lines;
  if (sent.some((l) => chars(l) > MAX_LINE_CHARS)) return { error: "line", lines };
  const total = sent.reduce((n, l) => n + chars(l), 0);
  if (total > MAX_TOTAL_CHARS) return { error: "total", lines };
  if (total < MIN_TOTAL_CHARS) return { error: "short", lines };
  if (!mongolianEnough(sent)) return { error: "language", lines };
  return { error: null, lines };
}
function mongolianEnough(lines) {
  const text2 = lines.join(" ").replace(TOKEN_RE(), " ");
  const letters = text2.match(/\p{L}/gu) || [];
  const cyr = text2.match(/\p{Script=Cyrillic}/gu) || [];
  return letters.length > 0 && cyr.length / letters.length >= MIN_CYRILLIC_SHARE;
}
function checkLines(lines, bad) {
  if (!Array.isArray(lines) || !lines.length || lines.length > MAX_LINES) bad();
  let total = 0;
  for (const line of lines) {
    if (typeof line !== "string" || !line || line !== line.trim() || line !== line.normalize("NFC") || /\s{2,}|\n/.test(line) || hasHidden(line)) bad();
    const n = chars(line);
    if (n > MAX_LINE_CHARS) bad();
    total += n;
  }
  if (total > MAX_TOTAL_CHARS || total < MIN_TOTAL_CHARS) bad();
}
function validateTranslateRequest(body) {
  const bad = () => {
    throw fault3("INVALID_TRANSLATE_REQUEST");
  };
  const check = plain(body) && body.action === "check";
  if (!exactKeys(body, check ? ["action", "request_id", "kind", "lines", "drafts", "consent"] : ["action", "request_id", "kind", "lines", "consent"])) bad();
  if (!["translate", "check"].includes(body.action)) bad();
  if (typeof body.request_id !== "string" || !UUID_RE.test(body.request_id)) bad();
  if (!TRANSLATE_KINDS.includes(body.kind)) bad();
  const c = body.consent;
  if (!exactKeys(c, ["v", "age", "guardian", "lang"]) || c.v !== TRANSLATE_CONSENT_VERSION || !TRANSLATE_AGES.includes(c.age) || c.guardian !== (c.age === "teen") || !TRANSLATE_LANGS.includes(c.lang)) bad();
  checkLines(body.lines, bad);
  if (!mongolianEnough(body.lines)) throw fault3("NOT_MONGOLIAN");
  if (check) {
    if (!Array.isArray(body.drafts) || body.drafts.length !== body.lines.length) bad();
    for (const d of body.drafts) if (typeof d !== "string" || !d.trim() || chars(d) > MAX_OUT_CHARS || hasHidden(d) || /\n/.test(d)) bad();
  }
  return {
    action: body.action,
    request_id: body.request_id.toLowerCase(),
    kind: body.kind,
    lines: [...body.lines],
    ...check ? { drafts: [...body.drafts] } : {},
    consent: { v: c.v, age: c.age, guardian: c.guardian, lang: c.lang }
  };
}
function replyHead(data, action, bad) {
  if (!plain(data) || data.ok !== true || data.scope !== "synk-path" || data.action !== action || typeof data.prompt !== "string" || !STATUSES.includes(data.status) || !(data.remaining === null || Number.isSafeInteger(data.remaining) && data.remaining >= 0) || !Array.isArray(data.lines)) bad();
  if (data.status !== "done" && data.lines.length) bad();
}
function validateTranslateReply(data, count) {
  const bad = () => {
    throw fault3("INVALID_TRANSLATE_REPLY");
  };
  replyHead(data, "translate", bad);
  if (data.status === "done" && data.lines.length !== count) bad();
  const lines = data.lines.map((l, i) => {
    if (!exactKeys(l, ["i", "ko", "flag"]) || l.i !== i || typeof l.ko !== "string" || !l.ko || chars(l.ko) > MAX_OUT_CHARS || !FLAGS.includes(l.flag)) bad();
    return { i, ko: l.ko, flag: l.flag };
  });
  return { status: data.status, remaining: data.remaining, prompt: data.prompt, lines };
}
function validateCheckReply(data, count) {
  const bad = () => {
    throw fault3("INVALID_TRANSLATE_REPLY");
  };
  replyHead(data, "check", bad);
  if (data.status === "done" && (data.lines.length !== count || typeof data.compared !== "boolean")) bad();
  const compared = data.status === "done" && data.compared === true;
  const lines = data.lines.map((l, i) => {
    if (!exactKeys(l, ["i", "back", "verdict", "reason"]) || l.i !== i || typeof l.back !== "string" || !l.back || chars(l.back) > MAX_OUT_CHARS || !VERDICTS.includes(l.verdict) || !REASONS.includes(l.reason)) bad();
    return { i, back: l.back, verdict: compared ? l.verdict : "same", reason: compared ? l.reason : "none" };
  });
  return { status: data.status, remaining: data.remaining, prompt: data.prompt, compared, lines };
}
function draftRows(source, drafts, checks, slots, hidden) {
  return drafts.map((d, i) => {
    const idOk = sameTokens(source[i], d.ko);
    const reasons = [];
    if (!idOk) reasons.push("id");
    if (!sameNumbers(source[i], d.ko)) reasons.push("numbers");
    if (d.flag === "name") reasons.push("name");
    else if (d.flag !== "none") reasons.push("term");
    const c = checks ? checks[i] : null;
    if (c && c.verdict !== "same") reasons.push(c.verdict);
    return {
      i,
      source: restoreTokens(source[i], slots, hidden),
      ko: idOk ? restoreTokens(d.ko, slots, hidden) : restoreTokens(d.ko, [], hidden),
      back: c ? restoreTokens(c.back, sameTokens(source[i], c.back) ? slots : [], hidden) : null,
      flag: d.flag,
      verdict: c ? c.verdict : null,
      reason: c ? c.reason : null,
      reasons
    };
  });
}

// experiences/path-app/translate-ui.mjs
var esc9 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var svg4 = (p) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
var BACK4 = svg4('<path d="M12.5 4.5 7 10l5.5 5.5"/>');
var ON4 = svg4('<path d="m5 10.4 3.2 3.1L15 6.6"/>');
var PRIVACY_URL2 = "https://synk.im/privacy/#path-translate";
var PRIVACY_URL_EN = "https://synk.im/privacy/#synk-id-en";
var M = {
  kicker: ["번역 초안", "Translation draft", "Орчуулгын ноорог"],
  kind: ["서류 종류", "Document", "Баримтын төрөл"],
  grad: ["졸업증명서", "Graduation certificate", "Төгссөний гэрчилгээ"],
  transcript: ["성적증명서", "Transcript", "Дүнгийн хуудас"],
  lead: [
    "몽골어 서류의 글을 붙여 넣으면 한국어 초안을 만들어요. 초안은 번역자가 원문과 대조해 고치는 출발점이에요. 그대로 내는 번역본이 아니에요.",
    "Paste the text of a Mongolian document and get a Korean draft. The draft is a starting point that a translator checks against the original and corrects. It is not a translation you can submit as it is.",
    "Монгол баримтын бичвэрийг буулгавал солонгос хэл дээрх ноорог гаргана. Ноорог бол орчуулагч эх хувьтай тулгаж засах эхлэл юм. Тэр чигээр нь өгөх орчуулга биш."
  ],
  rules: ["이 서류를 내는 곳의 번역 규칙", "Translation rules where you submit this", "Энэ баримтыг өгөх газрын орчуулгын журам"],
  howTitle: ["글을 가져오는 법", "How to get the text", "Бичвэрийг яаж авах вэ"],
  how1: ["E-Mongolia에서 받은 PDF는 글을 복사해 붙여 넣어요.", "For a PDF from E-Mongolia, copy the text and paste it.", "E-Mongolia-аас авсан PDF бол бичвэрийг хуулж буулгана."],
  how2: ["종이 서류는 휴대폰 카메라의 글자 복사로 가져와요. 붙여 넣은 뒤 숫자와 이름이 원문과 같은지 먼저 보세요.", "For a paper document, use your phone camera’s copy-text feature. After pasting, first check that numbers and names match the original.", "Цаасан баримтын бичвэрийг утасны камерын бичвэр хуулах функцээр авна. Буулгасны дараа тоо, нэр эх хувьтай ижил эсэхийг эхлээд шалгана уу."],
  textLabel: ["서류의 글(몽골어)", "Document text (Mongolian)", "Баримтын бичвэр (монгол хэлээр)"],
  consentTitle: ["보내기 전에 확인해 주세요", "Before you send", "Илгээхээсээ өмнө шалгана уу"],
  what: ["보내는 것", "What is sent", "Илгээх зүйл"],
  whatText: ["붙여 넣은 서류의 글이에요. 이름과 생년월일도 함께 가요. 등록번호는 보내기 전에 가려요.", "The text you paste, including names and dates of birth. Registration numbers are hidden before sending.", "Таны буулгасан баримтын бичвэр илгээгдэнэ. Түүн доторх нэр, төрсөн огноо ч хамт явна. Регистрийн дугаарыг илгээхээс өмнө нууна."],
  who: ["받는 곳", "Who receives it", "Хүлээн авах газар"],
  whoText: [
    "한국어 초안은 Anthropic(미국)의 Claude가, 다시 몽골어로 옮겨 견주는 일은 Google(미국)의 Gemini가 해요. 글은 SYNK 서버(Supabase, 싱가포르)를 거쳐 가요. 정보가 몽골 밖으로 옮겨져요.",
    "Claude by Anthropic (USA) writes the Korean draft, and Gemini by Google (USA) translates it back into Mongolian for the check. The text passes through the SYNK server (Supabase, Singapore). Your information leaves Mongolia.",
    "Солонгос хэл дээрх ноорог гаргах ажлыг Anthropic (АНУ)-ийн Claude, буцаан монгол хэл рүү орчуулж тулгах ажлыг Google (АНУ)-ийн Gemini хийнэ. Бичвэр SYNK-ийн серверээр (Supabase, Сингапур) дамжина. Мэдээллийг Монголоос гадагш дамжуулна."
  ],
  keep: ["저장", "Storage", "Хадгалалт"],
  keepText: [
    "SYNK는 보낸 글과 초안을 저장하지 않아요. 두 회사는 악용을 막으려고 각자 정한 기간 동안 보관할 수 있고, AI 학습에는 쓰지 않아요. SYNK에는 요청한 시각, 결과 상태, 이 동의만 남아요.",
    "SYNK does not store the text or the draft. The two companies may keep it for the period each sets to prevent misuse, and do not use it to train AI. SYNK keeps only the request time, the result status and this consent.",
    "SYNK нь илгээсэн бичвэр, ноорог хоёрыг хадгалахгүй. Хоёр компани үйлчилгээг зүй бусаар ашиглахаас сэргийлэх зорилгоор өөрсдийн тогтоосон хугацаанд хадгалж болох боловч хиймэл оюуныг сургахад ашиглахгүй. SYNK-д зөвхөн хүсэлт илгээсэн цаг, үр дүнгийн төлөв, энэ зөвшөөрөл үлдэнэ."
  ],
  no: ["거부", "Saying no", "Татгалзах"],
  noText: ["보내지 않아도 돼요. 그러면 이 기능은 쓸 수 없고, 서류를 번역자에게 바로 맡기면 돼요.", "You do not have to send it. Then you cannot use this feature, and you can give the document straight to a translator.", "Илгээхгүй байж болно. Тэгвэл энэ үйлчилгээг ашиглах боломжгүй ч баримтаа орчуулагчид шууд өгч болно."],
  ask: ["문의", "Questions", "Холбоо барих"],
  age: ["나이", "Age", "Нас"],
  adult: ["만 18세 이상", "18 or older", "18 ба түүнээс дээш настай"],
  teen: ["만 14~17세", "14 to 17", "14–17 настай"],
  under14: ["만 14세 미만", "Under 14", "14 нас хүрээгүй"],
  under14Note: ["만 14세 미만은 이 기능을 쓸 수 없어요.", "This feature is not available if you are under 14.", "14 нас хүрээгүй бол энэ үйлчилгээг ашиглах боломжгүй."],
  guardian: ["보호자가 이 내용을 함께 읽고 동의했어요", "A parent or guardian read this with me and agreed", "Эцэг эх эсвэл асран хамгаалагч маань энэ мэдээллийг надтай хамт уншиж, зөвшөөрсөн"],
  agree: ["위 내용을 읽었고, 이 글을 보내는 데 동의해요", "I have read the above and agree to send this text", "Дээрх мэдээллийг уншсан бөгөөд энэ бичвэрийг илгээхийг зөвшөөрч байна"],
  send: ["한국어 초안 만들기", "Make a Korean draft", "Солонгос хэл дээрх ноорог гаргах"],
  quota: ["하루 10장까지 만들 수 있어요. 울란바토르 시각 08:00(서울 09:00)에 다시 채워져요.", "You can make up to 10 a day. The count resets at 08:00 Ulaanbaatar time (09:00 Seoul).", "Өдөрт 10 хуудас хүртэл гаргаж болно. Улаанбаатарын цагаар 08:00-д (Сөүлийн цагаар 09:00) дахин шинэчлэгдэнэ."],
  waiting: ["한국어로 옮기는 중이에요. 1분쯤 걸려요. 이 화면을 열어 두세요.", "Translating into Korean. This takes about a minute. Keep this screen open.", "Солонгос хэл рүү орчуулж байна. Нэг минут орчим болно. Энэ дэлгэцийг нээлттэй байлгана уу."],
  checking: ["다시 몽골어로 옮겨 원문과 견주는 중이에요.", "Translating back into Mongolian to compare with the original.", "Эх хувьтай тулгахын тулд буцаан монгол хэл рүү орчуулж байна."],
  band: ["번역 초안 — 번역본이 아니에요", "Translation draft — not a translation for submission", "Орчуулгын ноорог — албан ёсны орчуулга биш"],
  notice1: ["번역자가 원문과 대조해 고치고 번역자 확인서를 붙여 내요. 대학에 따라 번역 공증을 요구해요.", "A translator must check it against the original, correct it and attach a translator confirmation form. Some universities require a notarized translation.", "Орчуулагч эх хувьтай тулгаж засаад, орчуулагчийн баталгааны хуудсыг хавсаргаж өгнө. Зарим их сургууль нотариатаар гэрчлүүлсэн орчуулга шаарддаг."],
  notice3: ["비자 서류의 공식 접수는 본인이 KVAC에 하거나 등록 행정사에게 맡겨요.", "For the visa, you file the official documents yourself at KVAC or through a registered administrative agent.", "Визийн бичиг баримтыг KVAC-д өөрөө, эсвэл бүртгэлтэй захиргааны төлөөлөгчөөр (행정사) дамжуулан албан ёсоор өгнө."],
  checkNote: ["대조는 뜻이 크게 달라진 곳만 찾아요. 이름, 학교 이름, 숫자는 직접 보세요.", "The check only finds lines whose meaning changed a lot. Check names, school names and numbers yourself.", "Тулгалт зөвхөн утга нь их өөрчлөгдсөн мөрийг олно. Нэр, сургуулийн нэр, тоог өөрөө шалгана уу."],
  notCompared: ["자동 대조를 하지 못했어요. 원문과 다시 옮긴 몽골어를 직접 견줘 보세요.", "The automatic check did not run. Compare the original and the back-translation yourself.", "Автомат тулгалт хийгдсэнгүй. Эх хувь болон буцаан орчуулгыг өөрөө тулгана уу."],
  noBack: ["다시 옮겨 견주지 못했어요. 초안은 이 화면에 남아 있으니 원문과 직접 견줘 보세요.", "The back-translation check did not finish. The draft stays on this screen; compare it with the original yourself.", "Буцаан орчуулгаар тулгаж чадсангүй. Ноорог энэ дэлгэц дээр үлдсэн тул эх бичвэртэй өөрөө тулгана уу."],
  noDiff: ["뜻이 크게 달라진 줄은 찾지 못했어요", "No line with a large change in meaning was found", "Утга нь их өөрчлөгдсөн мөр олдсонгүй"],
  copied: ["초안을 복사했어요. 맨 위와 맨 아래에 「번역 초안」 표시가 함께 들어가요.", "Copied the draft. The “translation draft” label is included at the top and bottom.", "Ноорог хуулагдлаа. Эхэнд болон төгсгөлд «орчуулгын ноорог» гэсэн тэмдэглэгээ хамт орсон."],
  copyFail: ["복사하지 못했어요. 「초안 내려받기」를 써 주세요.", "Could not copy. Use “Download draft”.", "Хуулж чадсангүй. «Ноорог татах»-ыг ашиглана уу."],
  source: ["원문", "Original", "Эх бичвэр"],
  draft: ["한국어 초안", "Korean draft", "Солонгос хэл дээрх ноорог"],
  back: ["다시 옮긴 몽골어", "Back-translation", "Буцаан орчуулга"],
  onlyFlagged: ["확인할 줄만 보기", "Show only lines to check", "Шалгах мөрийг л харуулах"],
  copy: ["초안 복사", "Copy draft", "Ноорог хуулах"],
  download: ["초안 내려받기(.txt)", "Download draft (.txt)", "Ноорог татах (.txt)"],
  recheck: ["다시 견주기", "Check again", "Дахин тулгах"],
  edit: ["글 고치기", "Edit the text", "Бичвэр засах"],
  fresh: ["새로 만들기", "Start over", "Шинээр эхлэх"],
  signIn: ["SYNK ID로 로그인하면 번역 초안을 만들 수 있어요.", "Sign in with your SYNK ID to make a translation draft.", "SYNK ID-аар нэвтэрвэл орчуулгын ноорог гаргаж болно."],
  fine: ["이 초안은 입학이나 비자를 약속하지 않아요. 마지막 판단은 대학과 출입국이 해요.", "This draft does not promise admission or a visa. The university and immigration office make the final decision.", "Энэ ноорог элсэлт, визийг баталгаажуулахгүй. Эцсийн шийдвэрийг их сургууль, цагаачлалын байгууллага гаргана."]
};
var REASON_TEXT = {
  id: ["등록번호를 원문에서 직접 옮기세요.", "Copy the registration number from the original yourself.", "Регистрийн дугаарыг эх хувиас өөрөө хуулж бичнэ үү."],
  numbers: ["숫자가 원문과 달라요. 원문과 맞춰 보세요.", "The numbers differ from the original. Compare them.", "Тоо эх хувиас өөр байна. Эх хувьтай тулгана уу."],
  name: ["이름은 여권의 영문 철자로 맞추세요.", "Match names to the English spelling in the passport.", "Нэрийг паспорт дээрх латин үсгийн бичиглэлтэй тааруулна уу."],
  term: ["학교 이름이나 용어는 번역자가 대학이 쓰는 말로 고쳐야 해요.", "A translator should fix school names and terms to the words the university uses.", "Орчуулагч нь сургуулийн нэр, нэр томьёог их сургуулийн хэрэглэдэг нэршлээр засах хэрэгтэй."],
  meaning: ["다시 옮긴 글의 뜻이 원문과 달라요.", "The back-translation means something different from the original.", "Буцаан орчуулсан бичвэрийн утга эх хувиас өөр байна."],
  missing: ["원문의 내용이 빠졌을 수 있어요.", "Part of the original may be missing.", "Эх хувийн агуулга орхигдсон байж магадгүй."],
  added: ["원문에 없는 내용이 들어갔을 수 있어요.", "Something not in the original may have been added.", "Эх хувьд байхгүй агуулга нэмэгдсэн байж магадгүй."],
  changed: ["용어가 바뀌었을 수 있어요.", "A term may have changed.", "Нэр томьёо өөрчлөгдсөн байж магадгүй."],
  unsure: ["자동 대조가 판단하지 못했어요. 직접 견줘 보세요.", "The automatic check could not decide. Compare it yourself.", "Энэ мөр зөв эсэхийг автомат тулгалт шийдэж чадсангүй. Өөрөө тулгана уу."]
};
var ERROR_TEXT = {
  empty: ["서류의 글을 붙여 넣어 주세요.", "Paste the document text.", "Баримтын бичвэрийг буулгана уу."],
  short: ["글이 너무 짧아요. 서류의 글을 모두 붙여 넣어 주세요.", "The text is too short. Paste the whole document.", "Бичвэр хэт богино байна. Баримтын бичвэрийг бүтнээр нь буулгана уу."],
  lines: ["줄이 너무 많아요. 80줄까지 한 번에 옮길 수 있어요. 나눠서 만들어 주세요.", "Too many lines. Up to 80 lines at a time. Split the text.", "Мөр хэт олон байна. Нэг удаад 80 мөр хүртэл орчуулна. Хувааж оруулна уу."],
  line: ["300자가 넘는 줄이 있어요. 줄을 나눠 주세요.", "A line is longer than 300 characters. Split it.", "300 тэмдэгтээс урт мөр байна. Мөрийг хуваана уу."],
  total: [`글이 너무 길어요. ${MAX_TOTAL_CHARS.toLocaleString("en-US")}자까지 한 번에 옮길 수 있어요. 나눠서 만들어 주세요.`, `The text is too long. Up to ${MAX_TOTAL_CHARS.toLocaleString("en-US")} characters at a time. Split it.`, `Бичвэр хэт урт байна. Нэг удаад ${MAX_TOTAL_CHARS} тэмдэгт хүртэл орчуулна. Хувааж оруулна уу.`],
  language: ["몽골어 서류의 글을 붙여 넣어 주세요.", "Paste the text of a Mongolian document.", "Монгол баримтын бичвэрийг буулгана уу."],
  limit: ["오늘 만들 수 있는 10장을 다 썼어요. 울란바토르 시각 08:00(서울 09:00)에 다시 채워져요.", "You have used today’s 10. The count resets at 08:00 Ulaanbaatar time (09:00 Seoul).", "Өнөөдрийн 10 хуудсыг ашиглаж дууслаа. Улаанбаатарын цагаар 08:00-д (Сөүлийн цагаар 09:00) дахин шинэчлэгдэнэ."],
  busy: ["같은 요청을 처리하고 있어요. 잠시 뒤에 다시 확인해 주세요.", "This request is still being processed. Check again in a moment.", "Ижил хүсэлтийг боловсруулж байна. Хэсэг хүлээгээд дахин шалгана уу."],
  done_before: ["이 요청은 이미 끝났어요. 초안은 저장하지 않아 다시 보여 드리지 못해요. 다시 만들면 오늘 한 장을 더 써요.", "This request already finished. Drafts are not stored, so it cannot be shown again. Making it again uses one more of today’s 10.", "Энэ хүсэлт аль хэдийн дууссан. Ноорог хадгалагддаггүй тул дахин харуулах боломжгүй. Дахин гаргавал өнөөдрийн нэг хуудсыг нэмж ашиглана."],
  unavailable: ["번역 초안은 잠시 쉬어요. 조금 뒤에 다시 해 주세요.", "Translation drafts are paused for now. Try again a little later.", "Орчуулгын ноорог гаргах үйлчилгээ түр зогссон байна. Хэсэг хугацааны дараа дахин оролдоно уу."],
  refused: ["이 글은 옮기지 못했어요. 서류의 글이 맞는지 확인해 주세요.", "This text could not be translated. Check that it is the document text.", "Энэ бичвэрийг орчуулж чадсангүй. Баримтын бичвэр мөн эсэхийг шалгана уу."],
  lost: ["결과를 받지 못했어요. 오늘 한 장이 쓰였을 수 있어요. 다시 만들면 한 장을 더 써요.", "The result did not arrive. One of today’s 10 may have been used. Making it again uses one more.", "Үр дүн ирсэнгүй. Өнөөдрийн нэг хуудсыг ашигласан байж магадгүй. Дахин гаргавал нэг хуудсыг нэмж ашиглана."],
  account: ["계정이 바뀌어 초안을 지웠어요.", "Your account changed, so the draft was cleared.", "Бүртгэл солигдсон тул ноорог устгагдлаа."]
};
var CONSENT_TEXT = Object.freeze(Object.fromEntries(["how1", "how2", "consentTitle", "what", "whatText", "who", "keep", "no", "ask", "age", "adult", "teen", "under14", "under14Note", "guardian", "agree"].map((k) => [k, M[k]])));
var pick3 = (en, a) => en ? a[1] : a[0];
var mnLine = (a) => `<span class="sx-mn" lang="mn">${esc9(a[2])}</span>`;
var both = (en, a, tag2 = "p", cls = "") => `<${tag2}${cls ? ` class="${cls}"` : ""}><span>${esc9(pick3(en, a))}</span>${mnLine(a)}</${tag2}>`;
var reasonKeys = (row2) => row2.reasons.flatMap((r) => r === "differs" ? [row2.reason === "term" ? "changed" : row2.reason === "missing" || row2.reason === "added" ? row2.reason : "meaning"] : [r]);
function renderTranslate(view) {
  const en = view.lang === "en", L7 = (ko, e) => en ? e : ko, P = (a) => pick3(en, a);
  const tr = view.tr || {};
  const back = `<button type="button" class="sx-back" data-action="trLeave">${BACK4}${L7("내 길", "My path")}</button>`;
  const head3 = `<header class="sx-head"><p class="sx-kicker">${esc9(P(M.kicker))}</p><h1 class="sx-title page-title" id="tr-title" tabindex="-1">${esc9(en ? view.docName?.en : view.docName?.ko)}</h1>${both(en, M.lead, "p", "sx-lead")}</header>`;
  if (!view.signedIn) {
    return `<div class="sx sx-tr">${back}${head3}${both(en, M.signIn, "p", "sx-note is-box")}<button type="button" class="sx-cta" data-action="accountSignIn">${L7("SYNK ID로 로그인", "Sign in with SYNK ID")}</button></div>`;
  }
  const busy = tr.phase === "sending";
  const notice = tr.notice ? `<p class="sx-store is-warn" role="status"><span>${esc9(P(ERROR_TEXT[tr.notice] || ERROR_TEXT.unavailable))}</span>${mnLine(ERROR_TEXT[tr.notice] || ERROR_TEXT.unavailable)}</p>` : "";
  const rules = (view.rules || []).length ? `<section class="sx-tr-rules" aria-labelledby="sx-tr-rules-h"><h2 class="sx-h" id="sx-tr-rules-h">${esc9(P(M.rules))}</h2><ul class="sx-rules">${view.rules.map((r) => `<li>${esc9(en ? r.en : r.ko)}</li>`).join("")}</ul></section>` : "";
  if (tr.phase === "draft" && Array.isArray(tr.rows)) return `<div class="sx sx-tr">${back}${head3}${notice}${renderDraft(tr, en, rules)}${both(en, M.fine, "p", "sx-fine")}</div>`;
  const err = tr.error ? `<p class="sx-err" id="tr-err" role="alert"><span>${esc9(P(ERROR_TEXT[tr.error] || ERROR_TEXT.unavailable))}</span>${mnLine(ERROR_TEXT[tr.error] || ERROR_TEXT.unavailable)}</p>` : "";
  const ages = ["adult", "teen", "under14"].map((a) => `<label class="sx-choice"><input type="radio" id="tr-age-${a}" name="tr-age" value="${a}" data-action="trAge"${tr.age === a ? " checked" : ""}${busy ? " disabled" : ""}><span>${esc9(P(M[a]))}<span class="sx-mn" lang="mn">${esc9(M[a][2])}</span></span></label>`).join("");
  const item2 = (k, t2) => `<div class="sx-tr-item"><dt>${esc9(P(M[k]))}</dt><dd><span>${esc9(P(M[t2]))}</span>${mnLine(M[t2])}</dd></div>`;
  const ready = tr.age === "adult" || tr.age === "teen" && tr.guardian;
  const canSend = !busy && ready && tr.agree === true && String(tr.text || "").trim().length > 0;
  const consent = `<section class="sx-card sx-tr-consent" aria-labelledby="sx-tr-consent-h"><h2 class="sx-h" id="sx-tr-consent-h">${esc9(P(M.consentTitle))}<span class="sx-mn" lang="mn">${esc9(M.consentTitle[2])}</span></h2>
<dl class="sx-tr-items">${item2("what", "whatText")}${item2("who", "whoText")}${item2("keep", "keepText")}${item2("no", "noText")}<div class="sx-tr-item"><dt>${esc9(P(M.ask))}</dt><dd>SYNK · hello@synk.im · <a href="${en ? PRIVACY_URL_EN : PRIVACY_URL2}" target="_blank" rel="noopener noreferrer">${L7("개인정보 처리방침", "Privacy policy")}<span class="sr-only"> (${L7("새 탭에서 열림", "opens in new tab")})</span></a></dd></div></dl>
<fieldset class="sx-tr-age"><legend>${esc9(P(M.age))}</legend>${ages}</fieldset>
${tr.age === "under14" ? both(en, M.under14Note, "p", "sx-store is-warn") : ""}
${tr.age === "teen" ? `<label class="sx-check"><input type="checkbox" id="tr-guardian" data-action="trGuardian"${tr.guardian ? " checked" : ""}${busy ? " disabled" : ""}><span><span>${esc9(P(M.guardian))}</span>${mnLine(M.guardian)}</span></label>` : ""}
${tr.age && tr.age !== "under14" ? `<label class="sx-check"><input type="checkbox" id="tr-agree" data-action="trAgree"${tr.agree ? " checked" : ""}${busy ? " disabled" : ""}><span><span>${esc9(P(M.agree))}</span>${mnLine(M.agree)}</span></label>` : ""}</section>`;
  const kinds = view.kindChoice ? `<fieldset class="sx-tr-kind"><legend>${esc9(P(M.kind))}</legend>${["grad", "transcript"].map((k) => `<label class="sx-choice"><input type="radio" id="tr-kind-${k}" name="tr-kind" value="${k}" data-action="trKind"${tr.kind === k ? " checked" : ""}${busy ? " disabled" : ""}><span>${esc9(P(M[k]))}<span class="sx-mn" lang="mn">${esc9(M[k][2])}</span></span></label>`).join("")}</fieldset>` : "";
  return `<div class="sx sx-tr">${back}${head3}
${rules}
<section class="sx-tr-how" aria-labelledby="sx-tr-how-h"><h2 class="sx-h" id="sx-tr-how-h">${esc9(P(M.howTitle))}</h2>${both(en, M.how1, "p", "sx-fine")}${both(en, M.how2, "p", "sx-fine")}</section>
${kinds}
<div class="sx-field"><label for="tr-text">${esc9(P(M.textLabel))}</label><textarea id="tr-text" class="sx-tr-text" lang="mn" rows="10" spellcheck="false" autocomplete="off" data-action="trText"${tr.error ? ' aria-invalid="true" aria-describedby="tr-err tr-count"' : ' aria-describedby="tr-count"'}${busy ? " readonly" : ""}>${esc9(tr.text || "")}</textarea><p class="sx-fine" id="tr-count">${esc9(countText(tr.text, en))}</p>${err}</div>
${consent}
<button type="button" class="sx-cta" data-action="trSend"${canSend ? "" : " disabled"}>${esc9(P(M.send))}</button>
${busy ? `<p class="sx-note is-box" role="status"><span>${esc9(P(M.waiting))}</span>${mnLine(M.waiting)}</p>` : notice}
${both(en, M.quota, "p", "sx-fine")}${leftLine(tr, en)}
${both(en, M.fine, "p", "sx-fine")}</div>`;
}
var leftLine = (tr, en) => Number.isInteger(tr.remaining) && tr.remaining > 0 ? both(en, [`오늘 ${tr.remaining}장 더 만들 수 있어요.`, `${tr.remaining} left today.`, `Өнөөдөр дахиад ${tr.remaining} хуудас гаргаж болно.`], "p", "sx-fine") : "";
function countText(text2, en) {
  const lines = String(text2 || "").split(/\r\n?|\n/).filter((l) => l.trim()).length, n = [...String(text2 || "")].length;
  return en ? `${lines} lines · ${n.toLocaleString("en-US")} / ${MAX_TOTAL_CHARS.toLocaleString("en-US")} characters` : `${lines}줄 · ${n.toLocaleString("ko-KR")} / ${MAX_TOTAL_CHARS.toLocaleString("ko-KR")}자`;
}
function renderDraft(tr, en, rules) {
  const P = (a) => pick3(en, a), L7 = (ko, e) => en ? e : ko;
  const rows = tr.rows;
  const flagged = rows.filter((r) => reasonKeys(r).length).length;
  const meaning = rows.filter((r) => r.verdict === "differs" || r.verdict === "unsure").length;
  const band = `<div class="sx-tr-band" role="note"><b>${esc9(P(M.band))}</b><span class="sx-mn" lang="mn">${esc9(M.band[2])}</span></div>`;
  const notices2 = `<ul class="sx-tr-notices">${[M.notice1, M.notice3].map((a) => `<li><span>${esc9(P(a))}</span>${mnLine(a)}</li>`).join("")}</ul>`;
  let checkLine = "";
  if (tr.check === "checking") checkLine = `<p class="sx-note" role="status"><span>${esc9(P(M.checking))}</span>${mnLine(M.checking)}</p>`;
  else if (tr.check === "failed") checkLine = `<div class="sx-note is-box" role="status">${both(en, M.noBack)}<button type="button" class="sx-btn2 sm line" data-action="trRecheck">${esc9(P(M.recheck))}</button></div>`;
  else if (tr.check === "done") {
    const summary = meaning ? [`뜻이 달라 보이는 줄 ${meaning}곳`, `${meaning} line${meaning === 1 ? "" : "s"} may differ in meaning`, `Утга нь өөр байж болзошгүй ${meaning} мөр байна`] : M.noDiff;
    checkLine = `<div class="sx-note" role="status">${tr.compared ? `<p><b>${esc9(P(summary))}</b></p>${mnLine(summary)}` : both(en, M.notCompared)}${both(en, M.checkNote)}</div>`;
  }
  const only2 = tr.onlyFlagged === true && flagged > 0;
  const list = rows.filter((r) => !only2 || reasonKeys(r).length).map((r) => {
    const keys = reasonKeys(r);
    const reasons = keys.length ? `<ul class="sx-tr-why">${keys.map((k) => `<li><span>${esc9(P(REASON_TEXT[k]))}</span>${mnLine(REASON_TEXT[k])}</li>`).join("")}</ul>` : "";
    return `<li class="sx-tr-row${keys.length ? " is-flag" : ""}"><p class="sx-tr-n">${r.i + 1}</p><dl><div><dt>${esc9(P(M.source))}</dt><dd lang="mn">${esc9(r.source)}</dd></div><div><dt>${esc9(P(M.draft))}</dt><dd lang="ko">${esc9(r.ko)}</dd></div>${r.back !== null ? `<div><dt>${esc9(P(M.back))}</dt><dd lang="mn">${esc9(r.back)}</dd></div>` : ""}</dl>${reasons}</li>`;
  }).join("");
  const tools = `<div class="sx-row2"><button type="button" class="sx-btn2" data-action="trCopy">${esc9(P(M.copy))}</button><button type="button" class="sx-btn2" data-action="trDownload">${esc9(P(M.download))}</button></div>
<div class="sx-row2"><button type="button" class="sx-btn2 line" data-action="trEdit">${esc9(P(M.edit))}</button><button type="button" class="sx-btn2 line" data-action="trFresh">${esc9(P(M.fresh))}</button></div>`;
  const toggle = flagged === 0 ? "" : `<button type="button" class="sx-btn2 sm" aria-pressed="${only2}" data-action="trFlagged"><span class="sx-on">${ON4}</span>${esc9(P(M.onlyFlagged))} (${flagged})</button>`;
  return `<section class="sx-tr-draft" aria-labelledby="sx-tr-draft-h"><h2 class="sx-h sr-only" id="sx-tr-draft-h">${esc9(P(M.draft))}</h2>${band}${notices2}${rules}${checkLine}${toggle}
<ol class="sx-tr-rows">${list}</ol>${tools}${tr.copied === "copied" || tr.copied === "copyFail" ? `<p class="sx-note" role="status"><span>${esc9(P(M[tr.copied]))}</span>${mnLine(M[tr.copied])}</p>` : ""}${leftLine(tr, en)}</section>`;
}
function draftText(rows, docName) {
  const head3 = ["[번역 초안 — 번역본이 아닙니다. 번역자가 원문과 대조해 고쳐야 합니다.]", "[Орчуулгын ноорог — албан ёсны орчуулга биш. Орчуулагч эх хувьтай тулгаж засах ёстой.]"];
  const body = rows.flatMap((r) => {
    const keys = reasonKeys(r);
    return [`${r.i + 1}. ${r.ko}`, `   원문: ${r.source}`, ...keys.length ? [`   확인 필요: ${keys.map((k) => REASON_TEXT[k][0]).join(" ")}`] : []];
  });
  return [...head3, `${docName?.ko || ""}`.trim(), "", ...body, "", ...head3].join("\n") + "\n";
}

// experiences/path-app/doc-check.mjs
var DOC_CHECK_CONSENT_VERSION = 1;
var DOC_CHECK_STATUSES = Object.freeze(["done", "refused", "limit", "busy", "unavailable", "done_before"]);
var MAX_FOUND_LINES = 5;
var L5 = (ko, en) => Object.freeze({ ko, en });
var item = (key, ask, label2) => Object.freeze({ key, ask, label: label2 });
var TITLE_GRAD = item("title", "the line that names this document as a graduation certificate, or as an expected-graduation (enrollment/completion) certificate", L5("졸업(예정)증명서라는 제목", "The title of the graduation or expected-graduation certificate"));
var DONE = item("done", "every line that says the person graduated, completed the program, or is expected to graduate, including the year or date", L5("졸업했거나 졸업할 예정이라는 말과 그 날짜", "The statement and date of graduation or expected graduation"));
var SCHOOL = item("school", "every line that names the school the person attended", L5("다닌 학교의 이름", "The name of the school"));
var ISSUER = item("issuer", "every line that names the issuing authority, the issue date, a signature or seal, or a certificate or registration number of the document itself", L5("발급한 곳, 발급한 날, 증서 번호", "The issuer, issue date or certificate number"));
var TITLE_TR = item("title", "the line that names this document as a transcript, grade sheet or academic record", L5("성적증명서라는 제목", "The title of the transcript"));
var grade = (n) => item(`g${n}`, `lines that give marks or grades for school year ${n} (Mongolian: "${n} дугаар анги", "${n}-р анги", or a table column for year ${n})`, L5(`${n}학년 성적`, `Grade ${n} results`));
var MARKS = item("marks", "lines that give subject names together with marks or grades", L5("과목과 성적이 적힌 줄", "Lines with subjects and marks"));
var GRAD = Object.freeze([TITLE_GRAD, DONE, SCHOOL, ISSUER]);
var TRANSCRIPT_HS = Object.freeze([TITLE_TR, grade(10), grade(11), grade(12), SCHOOL, ISSUER]);
var TRANSCRIPT_LAST = Object.freeze([TITLE_TR, MARKS, SCHOOL, ISSUER]);
var DOC_CHECKS = Object.freeze({
  "jbnu-ug-grad": GRAD,
  "jbnu-ug-transcript": TRANSCRIPT_HS,
  "jbnu-lang-grad": GRAD,
  "jbnu-lang-transcript": TRANSCRIPT_LAST,
  "wku-ug-grad": GRAD,
  "wku-ug-transcript": TRANSCRIPT_HS,
  "wku-lang-grad": GRAD,
  "wku-lang-transcript": TRANSCRIPT_LAST,
  "jj-ug-grad": GRAD,
  "jj-ug-transcript": TRANSCRIPT_HS
});
var docCheckItems = (docId) => Object.hasOwn(DOC_CHECKS, docId) ? DOC_CHECKS[docId] : null;
var docCheckKind = (docId) => docId.endsWith("-transcript") ? "transcript" : "grad";
var UUID_RE2 = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
var fault4 = (code) => Object.assign(new Error(code), { code });
var plain2 = (v) => {
  if (v === null || typeof v !== "object" || Array.isArray(v)) return false;
  const p = Object.getPrototypeOf(v);
  return p === null || Object.getPrototypeOf(p) === null;
};
var exactKeys2 = (v, keys) => plain2(v) && Object.keys(v).length === keys.length && keys.every((k) => Object.hasOwn(v, k));
function sentences(text2) {
  return String(text2 ?? "").split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
}
function selfChecks(doc2, rules, pick2) {
  const own = [doc2.when, doc2.note].filter(Boolean).flatMap((t2) => sentences(pick2(t2)));
  return { own, rules: (rules || []).flatMap((t2) => sentences(pick2(t2))) };
}
function validateDocCheckRequest(body) {
  const bad = () => {
    throw fault4("INVALID_DOC_CHECK_REQUEST");
  };
  if (!exactKeys2(body, ["action", "request_id", "doc", "lines", "consent"]) || body.action !== "doc_check") bad();
  if (typeof body.request_id !== "string" || !UUID_RE2.test(body.request_id)) bad();
  if (typeof body.doc !== "string" || !docCheckItems(body.doc)) bad();
  const c = body.consent;
  if (!exactKeys2(c, ["v", "age", "guardian", "lang"]) || c.v !== DOC_CHECK_CONSENT_VERSION || !TRANSLATE_AGES.includes(c.age) || c.guardian !== (c.age === "teen") || !TRANSLATE_LANGS.includes(c.lang)) bad();
  checkLines(body.lines, bad);
  return { action: "doc_check", request_id: body.request_id.toLowerCase(), doc: body.doc, lines: [...body.lines], consent: { v: c.v, age: c.age, guardian: c.guardian, lang: c.lang } };
}
function foundLines(list, count) {
  if (!Array.isArray(list) || list.length > MAX_LINES) return null;
  const seen = /* @__PURE__ */ new Set();
  for (const n of list) {
    if (!Number.isInteger(n) || n < 0 || n >= count) return null;
    seen.add(n);
  }
  return [...seen].sort((a, b) => a - b).slice(0, MAX_FOUND_LINES);
}
function checkDocCheckOutput(out, docId, count) {
  const items = docCheckItems(docId);
  if (!items || !exactKeys2(out, ["items"]) || !Array.isArray(out.items) || out.items.length !== items.length) return null;
  const found = [];
  for (const [i, entry] of out.items.entries()) {
    if (!exactKeys2(entry, ["key", "lines"]) || entry.key !== items[i].key) return null;
    const lines = foundLines(entry.lines, count);
    if (!lines) return null;
    found.push({ key: entry.key, lines });
  }
  return found;
}
function validateDocCheckReply(data, docId, count) {
  const bad = () => {
    throw fault4("INVALID_DOC_CHECK_REPLY");
  };
  if (!plain2(data) || data.ok !== true || data.scope !== "synk-path" || data.action !== "doc_check" || typeof data.prompt !== "string" || !DOC_CHECK_STATUSES.includes(data.status) || !(data.remaining === null || Number.isSafeInteger(data.remaining) && data.remaining >= 0) || !Array.isArray(data.items)) bad();
  if (data.status !== "done") {
    if (data.items.length) bad();
    return { status: data.status, remaining: data.remaining, prompt: data.prompt, items: [] };
  }
  const items = checkDocCheckOutput({ items: data.items }, docId, count);
  if (!items) bad();
  return { status: "done", remaining: data.remaining, prompt: data.prompt, items };
}
function docCheckRows(docId, found, shownLines) {
  return docCheckItems(docId).map((it, i) => ({ key: it.key, label: it.label, lines: (found?.[i]?.lines || []).map((n) => shownLines[n]).filter((t2) => typeof t2 === "string") }));
}

// experiences/path-app/doc-check-ui.mjs
var esc10 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var BACK5 = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12.5 4.5 7 10l5.5 5.5"/></svg>';
var PRIVACY_URL3 = "https://synk.im/privacy/#path-assist";
var M2 = {
  kicker: ["서류 점검", "Document check", "Баримт шалгах"],
  lead: ["요강에 적힌 조건을 하나씩 보며 이 서류를 스스로 확인해요.", "Go through the conditions in the guide and check this document yourself.", "Элсэлтийн зааварт бичсэн нөхцөлийг нэг нэгээр нь үзэж, энэ баримтаа өөрөө шалгана."],
  band: ["대학이나 비자신청센터(KVAC)의 확인이 아니에요. 마지막 판단은 대학이 해요.", "This is not a check by the university or the visa center (KVAC). The university makes the final decision.", "Энэ бол их сургууль, визийн төв (KVAC)-ийн баталгаажуулалт биш. Эцсийн шийдвэрийг их сургууль гаргана."],
  own: ["이 서류의 조건", "Conditions for this document", "Энэ баримтын нөхцөл"],
  rules: ["이 과정의 모든 서류에 적용되는 규칙", "Rules for every document of this program", "Энэ хөтөлбөрийн бүх баримтад хамаарах журам"],
  marks: ["확인한 줄을 눌러 두세요. 표시는 이 화면에만 있고, 나가면 사라져요.", "Tap each line you have checked. Marks stay on this screen only and disappear when you leave.", "Шалгасан мөрөө дарж тэмдэглэнэ. Тэмдэглэгээ зөвхөн энэ дэлгэцэд байх ба гарахад арилна."],
  findTitle: ["서류의 글에서 찾아보기", "Find it in the text", "Баримтын бичвэрээс хайх"],
  findLead: ["서류의 글을 붙여 넣으면 아래 내용이 어느 줄에 있는지 AI(Claude)가 찾아요. 맞는지 틀리는지는 판단하지 않아요.", "Paste the document text and AI (Claude) finds the lines that contain the items below. It does not judge whether they are correct.", "Баримтын бичвэрийг буулгавал доорх агуулга аль мөрөнд байгааг хиймэл оюун (Claude) олно. Зөв, буруу эсэхийг дүгнэхгүй."],
  textLabel: ["서류의 글", "Document text", "Баримтын бичвэр"],
  whoText: [
    "Anthropic(미국)의 Claude가 글에서 내용을 찾아요. 글은 SYNK 서버(Supabase, 싱가포르)를 거쳐 가요. 정보가 몽골 밖으로 옮겨져요.",
    "Claude by Anthropic (USA) looks for the items in the text. The text passes through the SYNK server (Supabase, Singapore). Your information leaves Mongolia.",
    "Бичвэрээс агуулга хайх ажлыг Anthropic (АНУ)-ийн Claude хийнэ. Бичвэр SYNK-ийн серверээр (Supabase, Сингапур) дамжина. Мэдээллийг Монголоос гадагш дамжуулна."
  ],
  keepText: [
    "SYNK는 보낸 글과 찾은 결과를 저장하지 않아요. Anthropic은 악용을 막으려고 정한 기간 동안 보관할 수 있고, AI 학습에는 쓰지 않아요. SYNK에는 요청한 시각, 결과 상태, 이 동의만 남아요.",
    "SYNK does not store the text or the result. Anthropic may keep it for the period it sets to prevent misuse, and does not use it to train AI. SYNK keeps only the request time, the result status and this consent.",
    "SYNK нь таны илгээсэн бичвэр, олсон үр дүнг хадгалахгүй. Anthropic нь үйлчилгээг зүй бусаар ашиглахаас сэргийлэх зорилгоор өөрийн тогтоосон хугацаанд хадгалж болох боловч хиймэл оюуныг сургахад ашиглахгүй. SYNK-д зөвхөн хүсэлт илгээсэн цаг, үр дүнгийн төлөв, энэ зөвшөөрөл үлдэнэ."
  ],
  noText: ["보내지 않아도 돼요. 그러면 글에서 찾기는 쓸 수 없고, 위의 조건을 직접 보며 확인하면 돼요.", "You do not have to send it. Then you cannot use this search, and you can check the conditions above yourself.", "Илгээхгүй байж болно. Тэгвэл бичвэрээс хайх үйлчилгээг ашиглах боломжгүй ч дээрх нөхцөлийг өөрөө шалгаж болно."],
  send: ["글에서 찾기", "Find in the text", "Бичвэрээс хайх"],
  quota: ["하루 10번까지 찾을 수 있어요. 울란바토르 시각 08:00(서울 09:00)에 다시 채워져요.", "You can search up to 10 times a day. The count resets at 08:00 Ulaanbaatar time (09:00 Seoul).", "Өдөрт 10 удаа хүртэл хайж болно. Улаанбаатарын цагаар 08:00-д (Сөүлийн цагаар 09:00) дахин шинэчлэгдэнэ."],
  waiting: ["글에서 찾는 중이에요. 이 화면을 열어 두세요.", "Looking through the text. Keep this screen open.", "Бичвэрээс хайж байна. Энэ дэлгэцийг нээлттэй байлгана уу."],
  resultTitle: ["글에서 찾은 줄", "Lines found in the text", "Бичвэрээс олдсон мөр"],
  resultNote: ["AI가 줄을 놓치거나 다른 줄을 고를 수 있어요. 종이 서류와 맞춰 보세요.", "AI can miss a line or pick a different one. Compare with the paper document.", "Хиймэл оюун мөр алгасаж эсвэл өөр мөр сонгож болзошгүй. Цаасан баримттайгаа тулгана уу."],
  found: ["글에 이 내용이 보여요", "The text shows this", "Бичвэрт энэ агуулга харагдаж байна"],
  missing: ["붙여 넣은 글에서 못 찾았어요. 서류에 없다는 뜻이 아니에요. 종이를 직접 보세요.", "Not found in the pasted text. That does not mean the document lacks it. Look at the paper yourself.", "Буулгасан бичвэрээс олдсонгүй. Баримтад байхгүй гэсэн үг биш. Цаасан баримтаа өөрөө харна уу."],
  edit: ["글 고치기", "Edit the text", "Бичвэр засах"],
  fresh: ["글 지우기", "Clear the text", "Бичвэр устгах"],
  signIn: ["SYNK ID로 로그인하면 글에서 찾기를 쓸 수 있어요. 위의 조건은 로그인하지 않아도 볼 수 있어요.", "Sign in with your SYNK ID to search the text. You can see the conditions above without signing in.", "SYNK ID-аар нэвтэрвэл бичвэрээс хайж болно. Дээрх баримтын нөхцөлийг нэвтрэхгүйгээр үзэж болно."]
};
var ITEM_MN = {
  "grad.title": "Төгссөний гэрчилгээ (эсвэл төгсөх тухай тодорхойлолт) гэсэн гарчиг",
  "grad.done": "Төгссөн эсвэл төгсөх тухай тэмдэглэл, төгссөн (төгсөх) огноо",
  "transcript.title": "Дүнгийн хуудас гэсэн гарчиг",
  "transcript.g10": "10 дугаар ангийн дүн",
  "transcript.g11": "11 дүгээр ангийн дүн",
  "transcript.g12": "12 дугаар ангийн дүн",
  "transcript.marks": "Хичээл, дүн бичсэн мөр",
  school: "Сурсан сургуулийн нэр",
  issuer: "Олгосон байгууллага, олгосон огноо, гэрчилгээний дугаар"
};
var itemMn = (docId, key) => ITEM_MN[`${docCheckKind(docId)}.${key}`] || ITEM_MN[key] || "";
var DC_ERROR_TEXT = {
  empty: ["서류의 글을 붙여 넣어 주세요.", "Paste the document text.", "Баримтын бичвэрийг буулгана уу."],
  short: ["글이 너무 짧아요. 서류의 글을 모두 붙여 넣어 주세요.", "The text is too short. Paste the whole document.", "Бичвэр хэт богино байна. Баримтын бичвэрийг бүтнээр нь буулгана уу."],
  lines: ["줄이 너무 많아요. 80줄까지 한 번에 찾을 수 있어요. 나눠서 찾아 주세요.", "Too many lines. Up to 80 lines at a time. Split the text.", "Мөр хэт олон байна. Нэг удаад дээд тал нь 80 мөр оруулж болно. Хувааж оруулна уу."],
  line: ["300자가 넘는 줄이 있어요. 줄을 나눠 주세요.", "A line is longer than 300 characters. Split it.", "300 тэмдэгтээс урт мөр байна. Мөрийг хуваана уу."],
  total: [`글이 너무 길어요. ${MAX_TOTAL_CHARS.toLocaleString("en-US")}자까지 한 번에 찾을 수 있어요. 나눠서 찾아 주세요.`, `The text is too long. Up to ${MAX_TOTAL_CHARS.toLocaleString("en-US")} characters at a time. Split it.`, `Бичвэр хэт урт байна. Нэг удаад дээд тал нь ${MAX_TOTAL_CHARS} тэмдэгт оруулж болно. Хувааж оруулна уу.`],
  limit: ["오늘은 글에서 찾기를 더 쓸 수 없어요. 울란바토르 시각 08:00(서울 09:00)에 다시 채워져요.", "No more searches today. The count resets at 08:00 Ulaanbaatar time (09:00 Seoul).", "Өнөөдөр бичвэрээс дахин хайх боломжгүй. Улаанбаатарын цагаар 08:00-д (Сөүлийн цагаар 09:00) дахин шинэчлэгдэнэ."],
  busy: ["같은 요청을 처리하고 있어요. 잠시 뒤에 다시 확인해 주세요.", "This request is still being processed. Check again in a moment.", "Ижил хүсэлтийг боловсруулж байна. Хэсэг хүлээгээд дахин шалгана уу."],
  done_before: ["이 요청은 이미 끝났어요. 결과는 저장하지 않아 다시 보여 드리지 못해요. 다시 찾으면 오늘 한 번을 더 써요.", "This request already finished. Results are not stored, so it cannot be shown again. Searching again uses one more of today’s 10.", "Энэ хүсэлт аль хэдийн дууссан. Үр дүн хадгалагддаггүй тул дахин харуулах боломжгүй. Дахин хайвал өнөөдрийн эрхээс нэгийг ашиглана."],
  unavailable: ["글에서 찾기는 잠시 쉬어요. 위의 조건은 그대로 볼 수 있어요.", "Searching the text is paused for now. You can still see the conditions above.", "Бичвэрээс хайх үйлчилгээ түр зогссон байна. Дээрх баримтын нөхцөлийг үзэж болно."],
  refused: ["이 글에서는 찾지 못했어요. 서류의 글이 맞는지 확인해 주세요.", "This text could not be searched. Check that it is the document text.", "Энэ бичвэрээс хайж чадсангүй. Баримтын бичвэр мөн эсэхийг шалгана уу."],
  lost: ["결과를 받지 못했어요. 오늘 한 번이 쓰였을 수 있어요.", "The result did not arrive. One of today’s 10 may have been used.", "Үр дүн ирсэнгүй. Өнөөдрийн нэг удаагийн эрхийг ашигласан байж магадгүй."],
  account: ["계정이 바뀌어 붙여 넣은 글을 지웠어요.", "Your account changed, so the pasted text was cleared.", "Бүртгэл солигдсон тул буулгасан бичвэр устгагдлаа."]
};
var pick32 = (en, a) => en ? a[1] : a[0];
var mnLine2 = (t2) => `<span class="sx-mn" lang="mn">${esc10(t2)}</span>`;
var both2 = (en, a, tag2 = "p", cls = "") => `<${tag2}${cls ? ` class="${cls}"` : ""}><span>${esc10(pick32(en, a))}</span>${mnLine2(a[2])}</${tag2}>`;
var dcMarkKey = (lang, i) => `${lang === "en" ? "en" : "ko"}:${i}`;
var dcCanSend = (dc) => dc.phase !== "sending" && (dc.age === "adult" || dc.age === "teen" && dc.guardian === true) && dc.agree === true && String(dc.text || "").trim().length > 0;
function renderDocCheck(view) {
  const en = view.lang === "en", L7 = (ko, e) => en ? e : ko, P = (a) => pick32(en, a), pick2 = (o) => o ? en ? o.en : o.ko : "";
  const { doc: doc2, src } = view, dc = view.dc || {};
  const line = (label2, o) => o ? `<p class="sx-doc-line"><b>${label2}</b> ${esc10(pick2(o))}</p>` : "";
  const head3 = `<button type="button" class="sx-back" data-action="dcLeave">${BACK5}${L7("내 길", "My path")}</button>
<header class="sx-head"><p class="sx-kicker">${esc10(P(M2.kicker))} · ${esc10(pick2(view.programName))}</p><h1 class="sx-title page-title" id="dc-title" tabindex="-1">${esc10(pick2(doc2.name))}</h1>${both2(en, M2.lead, "p", "sx-lead")}${doc2.only ? line(L7("해당자", "Who"), doc2.only.cond) : ""}${line(L7("구하는 곳", "Where to get it"), doc2.from)}</header>`;
  const band = `<div class="sx-tr-band" role="note"><b>${esc10(P(M2.band))}</b>${mnLine2(M2.band[2])}</div>`;
  const source = `<p class="sx-src"><b>${L7("출처", "Source")}</b> <a href="${esc10(src.source.url)}" target="_blank" rel="noopener noreferrer">${esc10(pick2(src.source.title))}<span class="sr-only"> (${L7("새 탭에서 열림", "opens in new tab")})</span></a> · ${L7("확인", "checked")} ${esc10(src.checkedAt)}${src.term ? ` · ${esc10(pick2(src.term))}` : ""}</p>
${src.status ? `<p class="sx-note is-box">${esc10(pick2(src.status))}</p>` : ""}${isStalePost({ checkedAt: src.checkedAt }, view.now) ? `<p class="sx-note is-box">${L7("확인한 지 90일이 지났어요. 서류는 원문에서 다시 확인하세요.", "This was checked more than 90 days ago. Check the documents in the original.")}</p>` : ""}${line(L7("물을 곳", "Ask"), src.ask)}`;
  const { own, rules } = selfChecks(doc2, src.rules, pick2);
  const marked = (i) => dc.marks?.has?.(dcMarkKey(view.lang, i)) === true;
  const markLine = (text2, i) => `<li><label class="sx-check"><input type="checkbox" id="dc-m-${i}" data-action="dcMark" data-value="${i}"${marked(i) ? " checked" : ""}><span>${esc10(text2)}</span></label></li>`;
  const list = (title, items, from, id) => items.length ? `<section aria-labelledby="${id}"><h2 class="sx-h" id="${id}">${esc10(P(title))}</h2><ul class="sx-dc-list">${items.map((t2, i) => markLine(t2, from + i)).join("")}</ul></section>` : "";
  const checks = own.length || rules.length ? `${both2(en, M2.marks, "p", "sx-fine")}${list(M2.own, own, 0, "sx-dc-own")}${list(M2.rules, rules, own.length, "sx-dc-rules")}` : "";
  const unclear = [doc2.unclear, ...src.unclear || []].filter(Boolean);
  const unclearBox = unclear.length ? `<div class="sx-unclear"><p><b>${L7("요강에서 두 가지로 읽혀요", "The guide can be read two ways")}</b></p>${unclear.map((u) => `<p>${esc10(pick2(u))}</p>`).join("")}<p>${L7("대학에 먼저 물어보세요.", "Ask the university first.")}</p></div>` : "";
  return `<div class="sx sx-tr sx-dc">${head3}${band}${source}${checks}${unclearBox}${docCheckItems(doc2.id) ? renderFind(view, dc, { en, L: L7, P, pick: pick2, band }) : ""}</div>`;
}
function renderFind(view, dc, { en, L: L7, P, pick: pick2, band }) {
  const id = view.doc.id, items = docCheckItems(id);
  const left = Number.isInteger(dc.remaining) && dc.remaining > 0 ? both2(en, [`오늘 ${dc.remaining}번 더 찾을 수 있어요.`, `${dc.remaining} left today.`, `Өнөөдөр дахиад ${dc.remaining} удаа хайж болно.`], "p", "sx-fine") : "";
  if (view.signedIn && dc.phase === "done" && Array.isArray(dc.rows)) {
    const rows = dc.rows.map((r) => `<li class="sx-dc-row"><p class="sx-dc-label">${esc10(pick2(r.label))}</p>${mnLine2(itemMn(id, r.key))}${r.lines.length ? `${both2(en, M2.found, "p", "sx-fine")}<ul class="sx-dc-quote">${r.lines.map((t2) => `<li>${esc10(t2)}</li>`).join("")}</ul>` : both2(en, M2.missing, "p", "sx-fine")}</li>`).join("");
    return `<section class="sx-dc-find" aria-labelledby="dc-result"><h2 class="sx-h" id="dc-result" tabindex="-1">${esc10(P(M2.resultTitle))}</h2>${band}${both2(en, M2.resultNote, "p", "sx-fine")}<ul class="sx-dc-rows">${rows}</ul><div class="sx-row2"><button type="button" class="sx-btn2" data-action="dcEdit">${esc10(P(M2.edit))}</button><button type="button" class="sx-btn2 line" data-action="dcFresh">${esc10(P(M2.fresh))}</button></div>${left}</section>`;
  }
  const what = `<ul class="sx-rules">${items.map((it) => `<li><span>${esc10(pick2(it.label))}</span>${mnLine2(itemMn(id, it.key))}</li>`).join("")}</ul>`;
  const wrap = (body) => `<section class="sx-dc-find" aria-labelledby="sx-dc-find"><h2 class="sx-h" id="sx-dc-find">${esc10(P(M2.findTitle))}</h2>${both2(en, M2.findLead, "p", "sx-lead")}${what}${body}</section>`;
  if (!view.signedIn) return wrap(`${both2(en, M2.signIn, "p", "sx-note is-box")}<button type="button" class="sx-cta" data-action="accountSignIn">${L7("SYNK ID로 로그인", "Sign in with SYNK ID")}</button>`);
  const busy = dc.phase === "sending", dis = busy ? " disabled" : "";
  const errText2 = (k) => DC_ERROR_TEXT[k] || DC_ERROR_TEXT.unavailable;
  const err = dc.error ? `<p class="sx-err" id="dc-err" role="alert"><span>${esc10(P(errText2(dc.error)))}</span>${mnLine2(errText2(dc.error)[2])}</p>` : "";
  const notice = dc.notice ? `<p class="sx-store is-warn" role="status"><span>${esc10(P(errText2(dc.notice)))}</span>${mnLine2(errText2(dc.notice)[2])}</p>` : "";
  const item2 = (k, t2) => `<div class="sx-tr-item"><dt>${esc10(P(CONSENT_TEXT[k]))}</dt><dd><span>${esc10(P(t2))}</span>${mnLine2(t2[2])}</dd></div>`;
  const ages = ["adult", "teen", "under14"].map((a) => `<label class="sx-choice"><input type="radio" id="dc-age-${a}" name="dc-age" value="${a}" data-action="dcAge"${dc.age === a ? " checked" : ""}${dis}><span>${esc10(P(CONSENT_TEXT[a]))}${mnLine2(CONSENT_TEXT[a][2])}</span></label>`).join("");
  const check = (elId, action, on, t2) => `<label class="sx-check"><input type="checkbox" id="${elId}" data-action="${action}"${on ? " checked" : ""}${dis}><span><span>${esc10(P(t2))}</span>${mnLine2(t2[2])}</span></label>`;
  const consent = `<section class="sx-card sx-tr-consent" aria-labelledby="sx-dc-consent-h"><h3 class="sx-h" id="sx-dc-consent-h">${esc10(P(CONSENT_TEXT.consentTitle))}${mnLine2(CONSENT_TEXT.consentTitle[2])}</h3>
<dl class="sx-tr-items">${item2("what", CONSENT_TEXT.whatText)}${item2("who", M2.whoText)}${item2("keep", M2.keepText)}${item2("no", M2.noText)}<div class="sx-tr-item"><dt>${esc10(P(CONSENT_TEXT.ask))}</dt><dd>SYNK · hello@synk.im · <a href="${en ? PRIVACY_URL_EN : PRIVACY_URL3}" target="_blank" rel="noopener noreferrer">${L7("개인정보 처리방침", "Privacy policy")}<span class="sr-only"> (${L7("새 탭에서 열림", "opens in new tab")})</span></a></dd></div></dl>
<fieldset class="sx-tr-age"><legend>${esc10(P(CONSENT_TEXT.age))}</legend>${ages}</fieldset>
${dc.age === "under14" ? both2(en, CONSENT_TEXT.under14Note, "p", "sx-store is-warn") : ""}${dc.age === "teen" ? check("dc-guardian", "dcGuardian", dc.guardian, CONSENT_TEXT.guardian) : ""}${dc.age && dc.age !== "under14" ? check("dc-agree", "dcAgree", dc.agree, CONSENT_TEXT.agree) : ""}</section>`;
  return wrap(`<div class="sx-tr-how">${both2(en, CONSENT_TEXT.how1, "p", "sx-fine")}${both2(en, CONSENT_TEXT.how2, "p", "sx-fine")}</div>
<div class="sx-field"><label for="dc-text">${esc10(P(M2.textLabel))}</label><textarea id="dc-text" class="sx-tr-text" rows="8" spellcheck="false" autocomplete="off" data-action="dcText"${dc.error ? ' aria-invalid="true" aria-describedby="dc-err dc-count"' : ' aria-describedby="dc-count"'}${busy ? " readonly" : ""}>${esc10(dc.text || "")}</textarea><p class="sx-fine" id="dc-count">${esc10(countText(dc.text, en))}</p>${err}</div>
${consent}
<button type="button" class="sx-cta" data-action="dcSend"${dcCanSend(dc) ? "" : " disabled"}>${esc10(P(M2.send))}</button>
${busy ? `<p class="sx-note is-box" id="dc-wait" tabindex="-1" role="status"><span>${esc10(P(M2.waiting))}</span>${mnLine2(M2.waiting[2])}</p>` : notice}
${both2(en, M2.quota, "p", "sx-fine")}${left}`);
}

// experiences/path-app/settle-shape.mjs
var SETTLE_KEY = "synk-path-settle-v1";
var SETTLE_VERSION = 1;
var GUEST_OWNER2 = "guest";
var DATE_KEYS = Object.freeze(["topikEnd", "stayEnd"]);
var ROW_KEYS = Object.freeze(["topikEnd", "stayEnd", "work"]);
var MAX_TASKS2 = 20;
var MAX_TASK_TEXT = 60;
var MAX_CAP = 168;
var MAX_HALVES = 336;
var PAST_DAYS = 365 * 5;
var FUTURE_DAYS = 365 * 10;
var URGENT_DAYS = 30;
var BAR_DAYS = 365;
var DAY_MS = 864e5;
var TASK_ID_RE = /^t[1-9][0-9]{0,5}$/;
var OWNER_RE2 = /^[A-Za-z0-9][A-Za-z0-9_.:@-]{0,127}$/;
var isObj5 = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
var intIn3 = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
var isDay2 = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v + "T00:00:00Z")) && (/* @__PURE__ */ new Date(v + "T00:00:00Z")).toISOString().slice(0, 10) === v;
var ownerOf2 = (v) => typeof v === "string" && OWNER_RE2.test(v) ? v : null;
function seoulDay(now = /* @__PURE__ */ new Date()) {
  const t2 = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return new Date((Number.isFinite(t2) ? t2 : Date.now()) + 9 * 36e5).toISOString().slice(0, 10);
}
var dayNum = (d) => Math.round(Date.parse(d + "T00:00:00Z") / DAY_MS);
var addDays = (d, n) => new Date((dayNum(d) + n) * DAY_MS).toISOString().slice(0, 10);
var daysLeft = (day, today2) => dayNum(day) - dayNum(today2);
function weekStart(day) {
  const dow = (/* @__PURE__ */ new Date(day + "T00:00:00Z")).getUTCDay();
  return addDays(day, -((dow + 6) % 7));
}
var inRange = (day, today2) => isDay2(day) && isDay2(today2) && daysLeft(day, today2) >= -PAST_DAYS && daysLeft(day, today2) <= FUTURE_DAYS;
function cleanText(s) {
  const flat = String(s ?? "").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim();
  return [...flat].slice(0, MAX_TASK_TEXT).join("").trim();
}
function createSettle() {
  return { v: SETTLE_VERSION, topikEnd: null, stayEnd: null, work: { cap: null, week: null, halves: 0 }, tasks: [] };
}
function cleanTask2(t2) {
  if (!isObj5(t2) || typeof t2.id !== "string" || !TASK_ID_RE.test(t2.id) || typeof t2.text !== "string") return null;
  const text2 = cleanText(t2.text);
  if (!text2) return null;
  return { id: t2.id, text: text2, day: isDay2(t2.day) ? t2.day : null, done: isDay2(t2.done) ? t2.done : null };
}
function normalizeSettle(raw) {
  const out = createSettle();
  if (!isObj5(raw) || raw.v !== SETTLE_VERSION) return out;
  for (const k of DATE_KEYS) if (isDay2(raw[k])) out[k] = raw[k];
  if (isObj5(raw.work)) {
    if (intIn3(raw.work.cap, 1, MAX_CAP)) out.work.cap = raw.work.cap;
    if (isDay2(raw.work.week) && weekStart(raw.work.week) === raw.work.week && intIn3(raw.work.halves, 0, MAX_HALVES)) {
      out.work.week = raw.work.week;
      out.work.halves = raw.work.halves;
    }
  }
  if (Array.isArray(raw.tasks)) for (const t2 of raw.tasks) {
    const c = cleanTask2(t2);
    if (c && !out.tasks.some((x) => x.id === c.id) && out.tasks.length < MAX_TASKS2) out.tasks.push(c);
  }
  return out;
}
function isEmptySettle(settle, today2) {
  const s = normalizeSettle(settle), w = workNow(s, today2);
  return s.topikEnd === null && s.stayEnd === null && w.cap === null && w.halves === 0 && s.tasks.length === 0;
}
function setDate(settle, key, value2, today2) {
  if (!DATE_KEYS.includes(key)) throw new RangeError("key");
  if (!(value2 === null || inRange(value2, today2))) throw new RangeError("day");
  const s = normalizeSettle(settle);
  s[key] = value2;
  return s;
}
function workNow(settle, today2) {
  const s = normalizeSettle(settle), week = weekStart(today2);
  return { cap: s.work.cap, week, halves: s.work.week === week ? s.work.halves : 0 };
}
function setCap(settle, cap) {
  if (!(cap === null || intIn3(cap, 1, MAX_CAP))) throw new RangeError("cap");
  const s = normalizeSettle(settle);
  s.work.cap = cap;
  return s;
}
function addWork(settle, deltaHalves, today2) {
  if (!Number.isInteger(deltaHalves)) throw new RangeError("delta");
  const s = normalizeSettle(settle), cur = workNow(s, today2);
  s.work.week = cur.week;
  s.work.halves = Math.min(MAX_HALVES, Math.max(0, cur.halves + deltaHalves));
  return s;
}
function clearWork(settle) {
  const s = normalizeSettle(settle);
  s.work = { cap: null, week: null, halves: 0 };
  return s;
}
function addTask(settle, entry, today2) {
  const s = normalizeSettle(settle), text2 = cleanText(entry?.text);
  const day = entry?.day === null || entry?.day === void 0 || entry?.day === "" ? null : entry.day;
  if (!text2) throw new RangeError("text");
  if (!(day === null || inRange(day, today2))) throw new RangeError("day");
  if (s.tasks.length >= MAX_TASKS2) return { settle: s, added: false, full: true, id: null };
  const next = s.tasks.reduce((m, t2) => Math.max(m, Number(t2.id.slice(1))), 0) + 1;
  const id = "t" + next;
  if (!TASK_ID_RE.test(id)) return { settle: s, added: false, full: true, id: null };
  s.tasks.push({ id, text: text2, day, done: null });
  return { settle: s, added: true, full: false, id };
}
function toggleTask(settle, id, today2) {
  const s = normalizeSettle(settle);
  s.tasks = s.tasks.map((t2) => t2.id === id ? { ...t2, done: t2.done ? null : today2 } : t2);
  return s;
}
function removeTask(settle, id) {
  const s = normalizeSettle(settle);
  s.tasks = s.tasks.filter((t2) => t2.id !== id);
  return s;
}
function tidySettle(settle, today2) {
  const s = normalizeSettle(settle), week = weekStart(today2);
  s.tasks = s.tasks.filter((t2) => !(t2.done && t2.done < week));
  return s;
}
var ddayText = (left) => left > 0 ? `D-${left}` : left === 0 ? "D-DAY" : `D+${-left}`;
var toneOf = (left) => left < 0 ? "past" : left <= URGENT_DAYS ? "soon" : "plain";
var hoursText = (halves) => halves % 2 ? `${(halves - 1) / 2}.5` : String(halves / 2);
function settleRows(settle, today2) {
  const s = normalizeSettle(settle), w = workNow(s, today2);
  const dateRow2 = (key) => {
    const day = s[key];
    if (!day) return { key, kind: "date", set: false, day: null, left: null, tone: null, bar: 0 };
    const left = daysLeft(day, today2);
    return { key, kind: "date", set: true, day, left, tone: toneOf(left), bar: BAR_DAYS - Math.min(BAR_DAYS, Math.max(0, left)) };
  };
  const set = w.cap !== null || w.halves > 0;
  const over = w.cap !== null && w.halves > w.cap * 2;
  return [
    dateRow2("topikEnd"),
    dateRow2("stayEnd"),
    { key: "work", kind: "work", set, cap: w.cap, halves: w.halves, over, tone: !set ? null : over ? "over" : "plain", bar: w.cap === null ? 0 : Math.min(w.cap * 2, w.halves) }
  ];
}
function nearestKey(settle, today2) {
  const rows = settleRows(settle, today2), dates = rows.filter((r) => r.kind === "date" && r.set).sort((a, b) => a.left - b.left);
  if (dates.length) return dates[0].key;
  return rows[2].set ? "work" : null;
}
function taskList(settle, today2) {
  const s = normalizeSettle(settle), week = weekStart(today2), weekEnd = addDays(week, 6);
  const group = (t2) => t2.day && t2.day < today2 && !t2.done ? 0 : t2.day ? 1 : 2;
  return s.tasks.map((t2, i) => ({ ...t2, overdue: group(t2) === 0, isToday: t2.day === today2, thisWeek: !!t2.day && t2.day >= week && t2.day <= weekEnd, g: group(t2), i })).sort((a, b) => a.g - b.g || (a.day && b.day ? a.day < b.day ? -1 : a.day > b.day ? 1 : 0 : 0) || a.i - b.i).map(({ g, i, ...t2 }) => t2);
}
var icsEscape2 = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
function fold2(line) {
  const enc = new TextEncoder(), out = [];
  let cur = "", bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length, limit = out.length ? 74 : 75;
    if (bytes + b > limit) {
      out.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join("\r\n ");
}
var ICS_TITLE = Object.freeze({
  topikEnd: { ko: "TOPIK 성적 유효기간 마지막 날(내가 넣은 날)", en: "TOPIK score validity: last day (date I entered)" },
  stayEnd: { ko: "체류 기간 만료일(내가 넣은 날)", en: "Period of stay: expiry (date I entered)" }
});
var ICS_AHEAD_DAYS = 30;
function settleIcs(key, day, lang, stamp2 = /* @__PURE__ */ new Date(), url = null) {
  if (!DATE_KEYS.includes(key) || !isDay2(day)) throw new RangeError("ics");
  const en = lang === "en", compact = (d) => d.replace(/-/g, "");
  const at = stamp2 instanceof Date ? stamp2 : new Date(stamp2);
  const dt = at.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const title = ICS_TITLE[key][en ? "en" : "ko"];
  const link = typeof url === "string" && /^https:\/\/[^\s]+$/.test(url) ? url : null;
  const desc = link ? (en ? "A date I entered in PATH. Check the official deadline and conditions here" : "PATH에 내가 넣은 날짜예요. 공식 기한과 조건은 여기서 확인하세요") + ": " + link : en ? "A date I entered in PATH. Check the official deadline and conditions in the official guidance." : "PATH에 내가 넣은 날짜예요. 공식 기한과 조건은 공식 안내에서 확인하세요.";
  const event = (uid, d, summary, alarm) => [
    "BEGIN:VEVENT",
    `UID:${uid}@path.synk.im`,
    `DTSTAMP:${dt}`,
    `DTSTART;VALUE=DATE:${compact(d)}`,
    `DTEND;VALUE=DATE:${compact(addDays(d, 1))}`,
    `SUMMARY:${icsEscape2(summary)}`,
    `DESCRIPTION:${icsEscape2(desc)}`,
    "TRANSP:TRANSPARENT",
    // 종일 일정의 시작(0시)에서 15시간 앞 = 전날 09시.
    ...alarm ? ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${icsEscape2(summary)}`, "TRIGGER:-PT15H", "END:VALARM"] : [],
    "END:VEVENT"
  ];
  const ahead = addDays(day, -ICS_AHEAD_DAYS);
  const aheadTitle = en ? `${ICS_AHEAD_DAYS} days before: ${title}` : `${ICS_AHEAD_DAYS}일 전: ${title}`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//SYNK//PATH settle//" + (en ? "EN" : "KO"),
    "CALSCALE:GREGORIAN",
    ...ahead > seoulDay(at) ? event(`settle-${key}-${compact(day)}-ahead`, ahead, aheadTitle, true) : [],
    ...event(`settle-${key}-${compact(day)}`, day, title, true),
    "END:VCALENDAR"
  ].map(fold2).join("\r\n") + "\r\n";
}
function createSettleStore(storage) {
  let settle = createSettle(), persisted = true, owner = GUEST_OWNER2;
  try {
    const raw = storage.getItem(SETTLE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      settle = normalizeSettle(saved);
      const o = isObj5(saved) ? ownerOf2(saved.owner) : null;
      if (o) owner = o;
      else settle = createSettle();
    }
  } catch {
    persisted = false;
  }
  const hasData = () => JSON.stringify(settle) !== JSON.stringify(createSettle());
  const write = () => {
    try {
      const raw = JSON.stringify({ ...settle, owner });
      storage.setItem(SETTLE_KEY, raw);
      persisted = storage.getItem(SETTLE_KEY) === raw;
    } catch {
      persisted = false;
    }
    return persisted;
  };
  return {
    get: () => normalizeSettle(settle),
    persisted: () => persisted,
    owner: () => owner,
    hasData,
    set(next) {
      settle = normalizeSettle(next);
      write();
      return settle;
    },
    /** 주인을 바꾼다(손님이 넣은 값을 로그인한 계정이 이어받을 때). 넣은 것이 없으면 저장소를 건드리지 않는다. */
    setOwner(next) {
      const o = ownerOf2(next);
      if (!o || o === owner) return;
      owner = o;
      if (hasData()) write();
    },
    clear() {
      settle = createSettle();
      owner = GUEST_OWNER2;
      try {
        storage.removeItem(SETTLE_KEY);
        persisted = storage.getItem(SETTLE_KEY) === null;
      } catch {
        persisted = false;
      }
      return persisted;
    }
  };
}

// experiences/path-app/settle-ui.mjs
var esc11 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var svg5 = (p) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
var GO3 = svg5('<path d="M4 10h11.5M11 5.5 15.5 10 11 14.5"/>');
var BACK6 = svg5('<path d="M12.5 4.5 7 10l5.5 5.5"/>');
var X = svg5('<path d="m5.5 5.5 9 9M14.5 5.5l-9 9"/>');
var GLYPH = {
  topikEnd: svg5('<path d="M5.5 3.5h9v9.5h-9z"/><path d="M8 7h4M8 9.5h4"/><path d="m8.5 13 1.5 3.5 1.5-3.5"/>'),
  stayEnd: svg5('<path d="M4 5.5h12v10.5H4z"/><path d="M4 8.75h12M7.5 3.5v3M12.5 3.5v3"/>'),
  work: svg5('<path d="M10 5v5l3.2 2.2"/><path d="M10 2.8v.9M17.2 10h-.9M10 17.2v-.9M2.8 10h.9"/>')
};
var MON2 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
var WD = { ko: ["일", "월", "화", "수", "목", "금", "토"], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
var p2 = (n) => String(n).padStart(2, "0");
var parts = (d) => d.split("-").map(Number);
var QUICK_TASKS = Object.freeze([
  { ko: "체류 기간 연장 서류 챙기기", en: "Gather papers to extend my stay" },
  { ko: "TOPIK 시험 접수하기", en: "Register for the TOPIK test" },
  { ko: "건강보험료 확인하기", en: "Check my health insurance payment" },
  { ko: "시간제 취업 허가 확인하기", en: "Check my part-time work permit" }
]);
function ctx3(view) {
  const en = view.lang === "en", L7 = (ko, e) => en ? e : ko;
  const today2 = seoulDay(view.now || /* @__PURE__ */ new Date());
  const year = parts(today2)[0];
  const full = (d) => {
    const [y, m, day] = parts(d);
    return en ? `${MON2[m - 1]} ${day}, ${y}` : `${y}년 ${m}월 ${day}일`;
  };
  const short = (d) => {
    const [y, m, day] = parts(d);
    return `${y}.${p2(m)}.${p2(day)}`;
  };
  const when = (d) => {
    const [y, m, day] = parts(d), w = WD[en ? "en" : "ko"][(/* @__PURE__ */ new Date(d + "T00:00:00Z")).getUTCDay()];
    if (y !== year) return short(d);
    return en ? `${w} ${m}/${day}` : `${w} ${p2(m)}.${p2(day)}`;
  };
  const settle = normalizeSettle(view.settle);
  const ui = view.ui || {};
  const links = Array.isArray(view.links) ? view.links.filter((l) => l && typeof l.url === "string" && l.url.startsWith("https://")) : [];
  return { en, L: L7, today: today2, full, short, when, settle, ui, links, waiting: view.waiting === true, persisted: view.persisted !== false, rows: settleRows(settle, today2) };
}
var LABEL = {
  // 줄에서 한 줄에 들어가게 짧게 쓴다(어느 서류의 어느 날인지는 칸의 이름표가 말한다).
  topikEnd: { ko: "TOPIK 유효기간", en: "TOPIK validity" },
  stayEnd: { ko: "체류 기간", en: "Period of stay" },
  work: { ko: "시간제 취업", en: "Part-time work" }
};
var INPUT_LABEL = {
  topikEnd: { ko: "성적증명서에 적힌 유효기간의 마지막 날", en: "Last day of validity on your score report" },
  stayEnd: { ko: "외국인등록증에 적힌 체류 기간 만료일", en: "Expiry date of your period of stay (on your residence card)" },
  work: { ko: "허가서에 적힌 주당 시간", en: "Weekly hours on your permit" }
};
var WORK_CHECK = { ko: "주말 · 방학 · 일하는 곳의 조건은 허가서와 하이코리아에서 확인하세요.", en: "Check your permit and HiKorea for weekend, vacation and workplace conditions." };
var WAITING = { ko: "계정을 확인하는 중이에요. 넣어 둔 날짜는 확인이 끝나면 다시 보여요.", en: "Checking your account. The dates you entered will show again once that is done." };
var label = (T2, key) => T2.L(LABEL[key].ko, LABEL[key].en);
var hoursUnit = (T2, h) => T2.L(`${h}시간`, `${h} h`);
var SETTLE_ERRORS = Object.freeze({
  needDay: { ko: "날짜를 골라 주세요.", en: "Please pick a date." },
  badDay: { ko: "날짜를 다시 확인해 주세요. 5년 전부터 10년 뒤까지 넣을 수 있어요.", en: "Please check the date. You can enter from 5 years ago to 10 years ahead." },
  needCap: { ko: "허가서의 주당 시간을 숫자로 넣어 주세요.", en: "Please enter the weekly hours on your permit." },
  badCap: { ko: `1부터 ${MAX_CAP}까지의 숫자로 넣어 주세요.`, en: `Enter a whole number from 1 to ${MAX_CAP}.` },
  needText: { ko: "할 일을 적어 주세요.", en: "Please write the task." },
  full: { ko: `할 일은 ${MAX_TASKS2}개까지 넣을 수 있어요. 끝낸 일을 지우고 다시 넣어 주세요.`, en: `You can keep up to ${MAX_TASKS2} tasks. Remove finished ones and try again.` }
});
var errText = (T2, code) => SETTLE_ERRORS[code] ? T2.L(SETTLE_ERRORS[code].ko, SETTLE_ERRORS[code].en) : "";
function leftText2(T2, left) {
  const n = Math.abs(left), s = n === 1 ? "" : "s";
  if (left > 0) return T2.en ? { big: String(n), small: ` day${s} left`, say: `${n} day${s} left` } : { big: ddayText(left), small: "", say: `${n}일 남음` };
  if (left === 0) return T2.en ? { big: "Today", small: "", say: "Last day is today" } : { big: ddayText(0), small: "", say: "오늘이 마지막 날" };
  return T2.en ? { big: String(n), small: ` day${s} past`, say: `${n} day${s} past` } : { big: ddayText(left), small: "", say: `${n}일 지남` };
}
function rowValue(T2, r) {
  if (r.kind === "date") {
    const t2 = leftText2(T2, r.left);
    return { show: t2.big + t2.small, say: t2.say };
  }
  const h = hoursText(r.halves), show = r.cap === null ? hoursUnit(T2, h) : T2.L(`${h} / ${r.cap}시간`, `${h} / ${r.cap} h`);
  return { show, say: show };
}
function heroSub(T2, r) {
  if (r.kind === "work") {
    const head3 = r.over ? T2.L(`내가 넣은 ${r.cap}시간보다 많아요.`, `This is more than the ${r.cap} hours you entered.`) : r.cap === null ? T2.L("내가 적은 이번 주(월~일) 시간이에요. 허가서의 주당 시간을 넣으면 나란히 보여요.", "Hours I logged this week (Mon–Sun). Enter the weekly hours on your permit to see them side by side.") : T2.L("내가 적은 이번 주(월~일) 시간이에요.", "Hours I logged this week (Mon–Sun).");
    return `${head3} ${T2.L(WORK_CHECK.ko, WORK_CHECK.en)}`;
  }
  const d = T2.full(r.day);
  if (r.left > 0) return T2.L(`${d}까지 ${r.left}일 남았어요.`, `${r.left} day${r.left === 1 ? "" : "s"} left until ${d}.`);
  if (r.left === 0) return T2.L(`오늘이 마지막 날이에요(${d}).`, `Today is the last day (${d}).`);
  return T2.L(`넣은 날짜가 ${-r.left}일 지났어요(${d}). 공식 안내를 확인하세요.`, `The date you entered passed ${-r.left} day${r.left === -1 ? "" : "s"} ago (${d}). Check the official guidance.`);
}
function heroKey(view) {
  const T2 = ctx3(view), picked = T2.rows.find((r) => r.key === T2.ui.hero && r.set);
  return picked ? picked.key : nearestKey(T2.settle, T2.today);
}
function hero(T2, key) {
  const r = T2.rows.find((x) => x.key === key);
  if (!r) {
    return `<div class="sd-hero" data-tone="none"><span class="sd-obj is-big" data-obj="stayEnd" aria-hidden="true">${GLYPH.stayEnd}</span>
<p class="sd-hero-k">${T2.L("아직 넣은 날짜가 없어요", "No dates yet")}</p><p class="sd-hero-e">${T2.L("체류 기간과 TOPIK 유효기간을 넣어 보세요.", "Add your period of stay and TOPIK validity.")}</p>
<p class="sd-hero-s">${T2.L("넣은 날짜까지 남은 날을 세어 드려요.", "We count the days left until the dates you enter.")}</p>
<div class="sd-hero-act"><button type="button" class="sd-go" id="sd-hero-go" data-action="settleEdit" data-id="stayEnd" data-open="1">${T2.L("날짜 넣기", "Add a date")} ${GO3}</button></div></div>`;
  }
  const lt = r.kind === "date" ? leftText2(T2, r.left) : null;
  const big = lt ? `<span aria-hidden="true">${esc11(lt.big)}${lt.small ? `<small>${esc11(lt.small)}</small>` : ""}</span><span class="sr-only">${esc11(lt.say)}</span>` : `${esc11(hoursText(r.halves))}<small>${r.cap === null ? T2.L("시간", " h") : T2.L(` / ${r.cap}시간`, ` / ${r.cap} h`)}</small>`;
  const act = r.kind === "work" ? `<button type="button" class="sd-go" id="sd-hero-go" data-action="settleWork" data-value="2">${T2.L("+1시간", "+1 hour")}</button>` : r.left < 0 ? `<button type="button" class="sd-go" id="sd-hero-go" data-action="settleEdit" data-id="${r.key}" data-open="1">${T2.L("날짜 고치기", "Edit the date")} ${GO3}</button>` : `<button type="button" class="sd-go" id="sd-hero-go" data-action="settleIcs" data-id="${r.key}">${T2.L("달력에 넣기", "Add to calendar")} ${GO3}</button>`;
  const note = T2.ui.icsNote === r.key ? `<p class="sd-hero-note" role="status">${T2.L("달력 파일 내려받기를 시작했어요. 파일을 열어 달력에 넣고, 일정이 들어갔는지 확인하세요. 안 되면 날짜를 직접 적어 두세요.", "The calendar file download has started. Open it to add the date, then check that it is in your calendar. If it does not work, write the date down yourself.")}</p>` : T2.ui.icsNote === "fail" ? `<p class="sd-hero-note" role="alert">${T2.L("이 브라우저에서는 달력 파일을 내려받지 못했어요. 날짜를 직접 적어 두세요.", "This browser could not download the calendar file. Please write the date down yourself.")}</p>` : "";
  return `<div class="sd-hero" data-tone="${r.tone}"${T2.ui.pop ? " data-pop" : ""}><span class="sd-obj is-big" data-obj="${r.key}" aria-hidden="true">${GLYPH[r.key]}</span>
<p class="sd-hero-k">${esc11(label(T2, r.key))}</p><p class="sd-hero-n">${big}</p><p class="sd-hero-s">${esc11(heroSub(T2, r))}</p>
<div class="sd-hero-act">${act}</div>${note}</div>`;
}
function editor(T2, r) {
  const key = r.key, err = errText(T2, T2.ui.errors?.[key]);
  const errAttr = err ? ` aria-invalid="true" aria-describedby="sd-err-${key}"` : "";
  const errP = err ? `<p class="sd-err" id="sd-err-${key}" role="alert">${esc11(err)}</p>` : "";
  const draft = T2.ui.draft?.[key];
  const close = `<button type="button" class="sd-txt" id="sd-close-${key}" data-action="settleEdit" data-id="${key}">${T2.L("닫기", "Close")}</button>`;
  const unset = r.set ? `<button type="button" class="sd-txt" id="sd-unset-${key}" data-action="settleUnset" data-id="${key}">${T2.L("지우기", "Remove")}</button>` : "";
  const lab = `<label class="sd-lab" for="sd-in-${key}">${T2.L(INPUT_LABEL[key].ko, INPUT_LABEL[key].en)}</label>`;
  if (r.kind === "date") {
    const value3 = typeof draft === "string" ? draft : r.day || "";
    return `<div class="sd-ed" id="sd-ed-${key}">${lab}
<input class="sd-in" type="date" id="sd-in-${key}" data-action="settleDraft" data-id="${key}" value="${esc11(value3)}" min="${addDays(T2.today, -PAST_DAYS)}" max="${addDays(T2.today, FUTURE_DAYS)}"${errAttr}>${errP}
<div class="sd-ed-acts"><button type="button" class="sd-btn" id="sd-save-${key}" data-action="settleSave" data-id="${key}">${T2.L("저장", "Save")}</button>${unset}${close}</div>
<p class="sd-fine">${T2.L("이 탭에만 있어요. 저장한 뒤 「달력에 넣기」로 휴대폰 달력에 남길 수 있어요.", "Kept in this tab only. After saving, use “Add to calendar” to keep it on your phone.")}</p></div>`;
  }
  const value2 = typeof draft === "string" ? draft : r.cap === null ? "" : String(r.cap);
  const h = hoursText(r.halves);
  return `<div class="sd-ed" id="sd-ed-${key}">${lab}
<div class="sd-inrow"><input class="sd-in" type="number" inputmode="numeric" min="1" max="${MAX_CAP}" step="1" id="sd-in-${key}" data-action="settleDraft" data-id="${key}" value="${esc11(value2)}"${errAttr}><span class="sd-unit">${T2.L("시간", "hours")}</span><button type="button" class="sd-btn" id="sd-save-${key}" data-action="settleSave" data-id="${key}">${T2.L("저장", "Save")}</button></div>${errP}
<p class="sd-lab" id="sd-work-h">${T2.L("내가 적은 이번 주(월~일) 시간", "Hours I logged this week (Mon–Sun)")} <b>${esc11(hoursUnit(T2, h))}</b></p>
<div class="sd-steps" role="group" aria-labelledby="sd-work-h"><button type="button" class="sd-step" id="sd-work-m1" data-action="settleWork" data-value="-1"${r.halves === 0 ? " disabled" : ""}>${T2.L("-30분", "-30 min")}</button><button type="button" class="sd-step" id="sd-work-p1" data-action="settleWork" data-value="1">${T2.L("+30분", "+30 min")}</button><button type="button" class="sd-step" id="sd-work-p2" data-action="settleWork" data-value="2">${T2.L("+1시간", "+1 hour")}</button></div>
<p class="sd-fine">${T2.L(`월요일이 되면 0부터 다시 세요. 이 칸은 내가 적는 메모이고 이 탭에만 있어요. ${WORK_CHECK.ko}`, `It starts again from 0 on Monday. This is my own note, kept in this tab only. ${WORK_CHECK.en}`)}</p>
<div class="sd-ed-acts">${unset}${close}</div></div>`;
}
function row(T2, r, on) {
  const open = T2.ui.edit === r.key;
  const obj = `<span class="sd-obj" data-obj="${r.key}" aria-hidden="true">${GLYPH[r.key]}</span>`;
  const editBtn = (text2, fill) => `<button type="button" class="sd-mini${fill ? " is-fill" : ""}" id="sd-edit-${r.key}" data-action="settleEdit" data-id="${r.key}" aria-expanded="${open}"${open ? ` aria-controls="sd-ed-${r.key}"` : ""}>${text2}<span class="sr-only"> · ${esc11(label(T2, r.key))}</span></button>`;
  if (!r.set) {
    return `<li class="sd-row is-empty"><div class="sd-pick is-static">${obj}<span class="sd-row-main"><span class="sd-row-k">${esc11(label(T2, r.key))}</span><span class="sd-row-d">${T2.L("아직 안 넣었어요", "Not entered yet")}</span></span></div>${editBtn(T2.L("넣기", "Add"), true)}${open ? editor(T2, r) : ""}</li>`;
  }
  const sub = r.kind === "date" ? T2.short(r.day) : r.over ? T2.L(`내가 넣은 ${r.cap}시간보다 많아요`, `More than the ${r.cap} h you entered`) : T2.L("이번 주(월~일)", "This week (Mon–Sun)");
  const max = r.kind === "date" ? BAR_DAYS : Math.max(1, (r.cap ?? 0) * 2);
  const bar = r.kind === "date" || r.cap !== null ? `<progress class="sd-bar" max="${max}" value="${r.bar}" aria-hidden="true"></progress>` : "";
  const v = rowValue(T2, r);
  const value2 = v.show === v.say ? `<b class="sd-row-v">${esc11(v.show)}</b>` : `<b class="sd-row-v"><span aria-hidden="true">${esc11(v.show)}</span><span class="sr-only">${esc11(v.say)}</span></b>`;
  return `<li class="sd-row" data-tone="${r.tone}"><button type="button" class="sd-pick" id="sd-pick-${r.key}" data-action="settlePick" data-id="${r.key}" aria-pressed="${on}">${obj}<span class="sd-row-top"><span class="sd-row-main"><span class="sd-row-k">${esc11(label(T2, r.key))}</span><span class="sd-row-d">${esc11(sub)}</span></span>${value2}</span>${bar}</button>${editBtn(T2.L("고치기", "Edit"), false)}${open ? editor(T2, r) : ""}</li>`;
}
function tasks(T2) {
  const list = taskList(T2.settle, T2.today), left = list.filter((t2) => !t2.done).length;
  const count = list.length ? T2.L(`${list.length}개 가운데 ${list.length - left}개 끝냄`, `${list.length - left} of ${list.length} done`) : "";
  const items = list.map((t2) => {
    const when = t2.overdue ? T2.L(`지남 · ${T2.when(t2.day)}`, `Past · ${T2.when(t2.day)}`) : t2.isToday ? T2.L("오늘", "Today") : t2.day ? T2.when(t2.day) : T2.L("날짜 없음", "No date");
    return `<li class="sd-task${t2.done ? " is-done" : ""}${t2.overdue ? " is-overdue" : ""}"><label class="sd-chk"><input type="checkbox" id="sd-chk-${t2.id}" data-action="settleTaskToggle" data-id="${t2.id}"${t2.done ? " checked" : ""}><span class="sd-box" aria-hidden="true"></span><span class="sd-task-when">${esc11(when)}</span><span class="sd-task-t">${esc11(t2.text)}</span></label><button type="button" class="sd-x" id="sd-x-${t2.id}" data-action="settleTaskRemove" data-id="${t2.id}" aria-label="${esc11(T2.L(`「${t2.text}」 지우기`, `Remove “${t2.text}”`))}">${X}</button></li>`;
  }).join("");
  const have = new Set(T2.settle.tasks.map((t2) => t2.text));
  const quick = QUICK_TASKS.map((q, i) => ({ text: T2.L(q.ko, q.en), i, had: have.has(q.ko) || have.has(q.en) })).filter((q) => !q.had).map((q) => `<button type="button" class="sd-quick-btn" id="sd-quick-${q.i}" data-action="settleQuick" data-value="${q.i}"><span aria-hidden="true">+</span> ${esc11(q.text)}</button>`).join("");
  const err = errText(T2, T2.ui.taskError);
  const bad = ' aria-invalid="true" aria-describedby="sd-task-err"';
  const errAttr = T2.ui.taskError === "needText" ? bad : "", dayAttr = T2.ui.taskError === "badDay" ? bad : "";
  return `<section class="sd-sec" aria-labelledby="sd-tasks-h"><h2 class="sd-h" id="sd-tasks-h">${T2.L("할 일", "To do")}${count ? ` <small>${esc11(count)}</small>` : ""}</h2>
${list.length ? `<ul class="sd-tasks">${items}</ul>` : `<p class="sd-empty">${T2.L("이번 주에 할 일을 적어 두면 끝낸 것을 표시할 수 있어요.", "Write what to do this week and tick it off when done.")}</p>`}
<div class="sd-add"><label class="sr-only" for="sd-task-text">${T2.L("할 일", "Task")}</label><input class="sd-in" type="text" id="sd-task-text" data-action="settleTaskText" maxlength="${MAX_TASK_TEXT}" autocomplete="off" enterkeyhint="done" placeholder="${T2.L("할 일을 적어요", "Write a task")}" value="${esc11(T2.ui.taskText || "")}"${errAttr}>
<label class="sd-lab sd-add-lab" for="sd-task-day">${T2.L("날짜(안 넣어도 돼요)", "Date (optional)")}</label><input class="sd-in sd-in-day" type="date" id="sd-task-day" data-action="settleTaskDay" value="${esc11(T2.ui.taskDay || "")}" min="${addDays(T2.today, -PAST_DAYS)}" max="${addDays(T2.today, FUTURE_DAYS)}"${dayAttr}>
<button type="button" class="sd-btn" id="sd-task-add" data-action="settleTaskAdd">${T2.L("넣기", "Add")}</button></div>${err ? `<p class="sd-err" id="sd-task-err" role="alert">${esc11(err)}</p>` : ""}
${quick ? `<div class="sd-quick" role="group" aria-label="${T2.L("자주 넣는 일", "Common tasks")}">${quick}</div>` : ""}</section>`;
}
function renderSettle(view) {
  const T2 = ctx3(view), key = heroKey(view), empty = isEmptySettle(T2.settle, T2.today);
  const head3 = `<button type="button" class="sd-back" id="sd-back" data-action="nav" data-page="today">${BACK6}${T2.L("오늘", "Today")}</button>
<h1 class="sd-title page-title" id="sd-title" tabindex="-1">${T2.L("내 날짜", "My dates")}</h1>`;
  if (T2.waiting) return `<section class="sd" data-lang="${T2.en ? "en" : "ko"}" aria-labelledby="sd-title">${head3}<div class="sd-hero" data-tone="none"><p class="sd-hero-e" role="status">${T2.L(WAITING.ko, WAITING.en)}</p></div></section>`;
  const store = T2.persisted ? T2.L("넣은 값은 이 탭에만 있어요. 탭을 닫거나 로그아웃하면 사라져요. 서버로 보내지 않아요.", "What you enter stays in this tab only. It disappears when you close the tab or sign out. Nothing is sent to a server.") : T2.L("이 브라우저에서는 저장할 수 없어 지금 화면에서만 기억해요. 새로 고치면 사라져요.", "This browser cannot store it, so it is kept on this screen only. It disappears if you reload.");
  const carried = T2.ui.inherited && !empty ? `<div class="sd-carry" role="status"><p>${T2.L("로그인하기 전에 이 탭에서 넣은 날짜와 할 일을 이어받았어요. 내 것이 아니면 지워 주세요.", "We carried over the dates and tasks entered in this tab before you signed in. Remove them if they are not yours.")}</p><div class="sd-ed-acts"><button type="button" class="sd-btn" id="sd-carry-ok" data-action="settleCarryOk">${T2.L("내 것이에요", "They are mine")}</button><button type="button" class="sd-txt" id="sd-carry-clear" data-action="settleClear">${T2.L("모두 지우기", "Remove all")}</button></div></div>` : "";
  const links = T2.links.map((l) => `<li><a href="${esc11(l.url)}" target="_blank" rel="noopener noreferrer">${esc11(T2.L(l.title?.ko, l.title?.en))}<span class="sr-only"> (${T2.L("새 탭에서 열림", "opens in new tab")})</span></a></li>`).join("");
  return `<section class="sd" data-lang="${T2.en ? "en" : "ko"}" aria-labelledby="sd-title">${head3}
${carried}${hero(T2, key)}
<ul class="sd-rows" aria-label="${T2.L("내 날짜 줄", "My date rows")}">${T2.rows.map((r) => row(T2, r, r.key === key)).join("")}</ul>
<p class="sd-fine sd-tone-note">${T2.L(`${URGENT_DAYS}일 안으로 다가온 날과 지난 날은 색이 바뀌어요. 앱의 표시일 뿐 규칙이 아니에요. 색이 그대로라고 미뤄도 된다는 뜻이 아니에요.`, `Dates within ${URGENT_DAYS} days and past dates change color. This is only how the app shows them, not a rule. No color change does not mean you can wait.`)}</p>
${tasks(T2)}
<section class="sd-sec sd-foot" aria-labelledby="sd-foot-h"><h2 class="sd-h" id="sd-foot-h">${T2.L("알아 두세요", "Good to know")}</h2>
<p class="sd-fine">${T2.L("남은 날은 내가 넣은 날짜를 세는 것뿐이에요. 체류나 취업의 조건을 판정하지 않아요. 기한과 조건은 공식 안내에서 확인하세요.", "The countdown only counts the dates you enter. It does not judge any condition of stay or work. Check deadlines and conditions in the official guidance.")}</p>
${links ? `<ul class="sd-links">${links}</ul>` : ""}
<p class="sd-fine sd-store"${T2.persisted ? "" : ' role="status"'}>${store}</p>
${empty ? "" : `<button type="button" class="sd-txt sd-clear" id="sd-clear" data-action="settleClear">${T2.L("내 날짜와 할 일 모두 지우기", "Remove all my dates and tasks")}</button>`}</section></section>`;
}
function renderSettleEntry(view) {
  const T2 = ctx3(view), key = nearestKey(T2.settle, T2.today), r = T2.rows.find((x) => x.key === key);
  const left = T2.settle.tasks.filter((t2) => !t2.done).length;
  const dateSay = (x) => T2.en ? `${label(T2, x.key)}: ${leftText2(T2, x.left).say.replace(/^L/, "l")}` : `${label(T2, x.key)} ${ddayText(x.left)}`;
  let title, sub;
  if (T2.waiting) {
    title = T2.L("계정을 확인하는 중이에요", "Checking your account");
    sub = T2.L("넣어 둔 날짜는 확인이 끝나면 다시 보여요.", "Your dates will show again once that is done.");
  } else if (!r) {
    title = left ? T2.L(`할 일 ${left}개가 남았어요`, `${left} task${left === 1 ? "" : "s"} left`) : T2.L("체류 기간과 TOPIK 유효기간을 넣어 보세요", "Add your period of stay and TOPIK validity");
    sub = T2.L("남은 날을 세어 드려요. 넣은 값은 이 탭에만 있어요.", "We count the days left. What you enter stays in this tab.");
  } else {
    title = r.kind === "date" ? dateSay(r) : r.cap === null ? T2.L(`이번 주 ${hoursText(r.halves)}시간을 적었어요`, `${hoursText(r.halves)} h logged this week`) : T2.L(`이번 주 시간제 ${hoursText(r.halves)} / ${r.cap}시간`, `Part-time this week: ${hoursText(r.halves)} / ${r.cap} h`);
    const others = T2.rows.filter((x) => x.set && x.key !== r.key && x.kind === "date").map(dateSay);
    if (left) others.push(T2.L(`할 일 ${left}개`, `${left} task${left === 1 ? "" : "s"}`));
    sub = others.length ? others.join(" · ") : T2.L("눌러서 고치거나 할 일을 넣어요.", "Tap to edit or add tasks.");
  }
  const tone = !T2.waiting && r && r.tone ? ` data-tone="${r.tone}"` : "";
  const obj = !T2.waiting && r ? r.key : "stayEnd";
  return `<section class="sd-entry" aria-label="${T2.L("내 날짜", "My dates")}"><button type="button" class="sd-entry-btn" id="sd-entry" data-action="settleOpen"${tone}><span class="sd-obj" data-obj="${obj}" aria-hidden="true">${GLYPH[obj]}</span><span class="sd-entry-t"><small>${T2.L("내 날짜 · 내가 직접 넣은 날", "My dates · entered by me")}</small><b>${esc11(title)}</b><span>${esc11(sub)}</span></span><span class="sd-entry-go" aria-hidden="true">${GO3}</span></button></section>`;
}

// experiences/path-app/settle-app.mjs
var freshUi = () => ({ hero: null, edit: null, draft: {}, errors: {}, taskText: "", taskDay: "", taskError: null, icsNote: null, inherited: false, pop: false });
var WORK_STEPS = [-1, 1, 2];
function createSettleController(d) {
  const store = createSettleStore(d.storage);
  let ui = freshUi(), shownDay = null;
  const L7 = (ko, en) => d.lang() === "en" ? en : ko;
  const today2 = () => seoulDay(d.now());
  const ownerNow = () => d.session.status().accountId || GUEST_OWNER2;
  const q = (sel) => d.root.querySelector(sel);
  const focus = (...ids) => {
    for (const id of ids) {
      const el = id && q("#" + id);
      if (el && !el.disabled) {
        el.focus();
        return;
      }
    }
  };
  function sync() {
    const now = ownerNow(), saved = store.owner();
    if (saved === now) return false;
    if (saved === GUEST_OWNER2) {
      const had2 = shows();
      store.setOwner(now);
      if (had2) ui.inherited = true;
      return false;
    }
    if (now === GUEST_OWNER2 && !d.signedOut()) return false;
    const had = store.hasData();
    store.clear();
    if (now !== GUEST_OWNER2) store.setOwner(now);
    ui = freshUi();
    return had;
  }
  const mismatch2 = () => {
    const o = store.owner();
    return o !== GUEST_OWNER2 && o !== ownerNow();
  };
  const shows = () => !isEmptySettle(tidySettle(store.get(), today2()), today2());
  const waiting = () => mismatch2() && shows();
  const mine = () => mismatch2() ? createSettle() : tidySettle(store.get(), today2());
  function write(next) {
    if (waiting()) return false;
    if (mismatch2()) {
      const now = ownerNow();
      store.clear();
      if (now !== GUEST_OWNER2) store.setOwner(now);
    }
    store.set(tidySettle(next, today2()));
    return true;
  }
  const view = () => {
    shownDay = today2();
    const settle = mine();
    if (ui.inherited && isEmptySettle(settle, shownDay)) ui.inherited = false;
    return { lang: d.lang(), settle, now: d.now(), persisted: store.persisted(), waiting: waiting(), links: d.links ? d.links() : [], ui };
  };
  const badInput = (el) => !!(el && el.validity && el.validity.badInput);
  const savedSay = (text2) => d.say(store.persisted() ? text2 : L7("이 브라우저에서는 저장할 수 없어 지금 화면에서만 기억해요.", "This browser cannot store it, so it is kept on this screen only."));
  function saveDate(key) {
    const el = q("#sd-in-" + key), value2 = String((el ? el.value : ui.draft[key]) ?? "").trim();
    if (badInput(el)) {
      ui.errors = { ...ui.errors, [key]: "badDay" };
      d.render(false);
      focus("sd-in-" + key);
      return;
    }
    if (!value2) {
      ui.errors = { ...ui.errors, [key]: "needDay" };
      d.render(false);
      focus("sd-in-" + key);
      return;
    }
    let next;
    try {
      next = setDate(mine(), key, value2, today2());
    } catch {
      ui.errors = { ...ui.errors, [key]: "badDay" };
      ui.draft = { ...ui.draft, [key]: value2 };
      d.render(false);
      focus("sd-in-" + key);
      return;
    }
    if (!write(next)) return;
    ui = { ...ui, edit: null, hero: key, draft: {}, errors: {}, icsNote: null, pop: true };
    d.render(false);
    focus("sd-edit-" + key);
    savedSay(L7("날짜를 저장했어요.", "Date saved."));
  }
  function saveCap() {
    const el = q("#sd-in-work"), raw = String((el ? el.value : ui.draft.work) ?? "").trim();
    let next;
    try {
      if (raw === "" && !badInput(el) && mine().work.cap === null) {
        ui.errors = { ...ui.errors, work: "needCap" };
        ui.draft = { ...ui.draft, work: raw };
        d.render(false);
        focus("sd-in-work");
        return;
      }
      if (badInput(el) || raw !== "" && !/^\d{1,3}$/.test(raw)) throw new RangeError("cap");
      next = setCap(mine(), raw === "" ? null : Number(raw));
    } catch {
      ui.errors = { ...ui.errors, work: "badCap" };
      ui.draft = { ...ui.draft, work: raw };
      d.render(false);
      focus("sd-in-work");
      return;
    }
    if (!write(next)) return;
    const { work: _w, ...draft } = ui.draft, { work: _e, ...errors } = ui.errors;
    ui = { ...ui, draft, errors, hero: "work", icsNote: null, pop: true };
    d.render(false);
    focus("sd-save-work");
    savedSay(raw === "" ? L7("허가 시간을 비웠어요.", "Permit hours cleared.") : L7(`허가 시간을 ${Number(raw)}시간으로 저장했어요.`, `Permit hours saved as ${Number(raw)}.`));
  }
  function addOne(text2, day, backTo) {
    let r;
    try {
      r = addTask(mine(), { text: text2, day: day || null }, today2());
    } catch (err) {
      ui.taskError = err?.message === "day" ? "badDay" : "needText";
      d.render(false);
      focus(err?.message === "day" ? "sd-task-day" : "sd-task-text");
      return false;
    }
    if (r.full) {
      ui.taskError = "full";
      d.render(false);
      focus(backTo, "sd-task-text");
      return false;
    }
    if (!write(r.settle)) return false;
    ui.taskError = null;
    return true;
  }
  function taskDayTyped(el) {
    ui.taskDay = el.value;
    if (ui.taskError === "badDay") {
      ui.taskError = null;
      el.removeAttribute("aria-invalid");
      el.removeAttribute("aria-describedby");
      q("#sd-task-err")?.remove();
    }
  }
  const actions = {
    settleOpen() {
      ui = { ...freshUi(), inherited: ui.inherited };
      d.go("settle");
    },
    settlePick(el) {
      if (!ROW_KEYS.includes(el.dataset.id)) return;
      ui.pop = ui.hero !== el.dataset.id;
      ui.hero = el.dataset.id;
      ui.icsNote = null;
      d.render(false);
      focus("sd-pick-" + el.dataset.id);
    },
    settleEdit(el) {
      const key = el.dataset.id;
      if (!ROW_KEYS.includes(key) || waiting()) return;
      if (el.dataset.open === "1" && ui.edit === key) {
        focus("sd-in-" + key);
        return;
      }
      const open = ui.edit !== key;
      ui = { ...ui, edit: open ? key : null, draft: {}, errors: {} };
      d.render(false);
      if (open) focus("sd-in-" + key);
      else focus("sd-edit-" + key);
    },
    settleSave(el) {
      const key = el.dataset.id;
      if (DATE_KEYS.includes(key)) saveDate(key);
      else if (key === "work") saveCap();
    },
    settleUnset(el) {
      const key = el.dataset.id;
      if (!ROW_KEYS.includes(key)) return;
      if (!write(key === "work" ? clearWork(mine()) : setDate(mine(), key, null, today2()))) return;
      ui = { ...ui, edit: null, draft: {}, errors: {}, hero: ui.hero === key ? null : ui.hero, icsNote: null };
      d.render(false);
      focus("sd-edit-" + key);
      savedSay(L7("지웠어요.", "Removed."));
    },
    settleWork(el) {
      const delta = Number(el.dataset.value);
      if (!WORK_STEPS.includes(delta)) return;
      if (!write(addWork(mine(), delta, today2()))) return;
      ui.pop = ui.hero !== "work";
      ui.hero = "work";
      ui.icsNote = null;
      const id = el.id;
      d.render(false);
      focus(id, "sd-work-p1", "sd-hero-go");
      const h = hoursText(workNow(mine(), today2()).halves);
      savedSay(L7(`이번 주에 적은 시간 ${h}시간`, `${h} hours logged this week`));
    },
    settleIcs(el) {
      const key = el.dataset.id, day = mine()[key];
      if (!DATE_KEYS.includes(key) || !day || day < today2()) return;
      let ok = false;
      const url = key === "stayEnd" ? (d.links ? d.links() : [])[0]?.url ?? null : null;
      try {
        d.download(settleIcs(key, day, d.lang(), d.now(), url), `path-${key === "topikEnd" ? "topik" : "stay"}-${day}.ics`, "text/calendar;charset=utf-8");
        ok = true;
      } catch {
        ok = false;
      }
      ui.icsNote = ok ? key : "fail";
      d.render(false);
      focus("sd-hero-go");
      d.say(ok ? L7("달력 파일 내려받기를 시작했어요. 달력에 일정이 들어갔는지 확인하세요.", "The calendar file download has started. Check that the date is in your calendar.") : L7("이 브라우저에서는 달력 파일을 내려받지 못했어요.", "This browser could not download the calendar file."));
    },
    settleTaskAdd() {
      const dayEl = q("#sd-task-day");
      const text2 = String(q("#sd-task-text")?.value ?? ui.taskText ?? ""), day = String(dayEl?.value ?? ui.taskDay ?? "");
      ui.taskText = text2;
      ui.taskDay = day;
      if (badInput(dayEl)) {
        ui.taskError = "badDay";
        d.render(false);
        focus("sd-task-day");
        return;
      }
      if (!addOne(text2, day, "sd-task-add")) return;
      ui.taskText = "";
      ui.taskDay = "";
      d.render(false);
      focus("sd-task-text");
      savedSay(L7("할 일을 넣었어요.", "Task added."));
    },
    settleQuick(el) {
      const item2 = QUICK_TASKS[Number(el.dataset.value)];
      if (!item2) return;
      if (!addOne(L7(item2.ko, item2.en), null, el.id)) return;
      const at = Number(el.dataset.value), order = QUICK_TASKS.map((_, i) => "sd-quick-" + (at + 1 + i) % QUICK_TASKS.length);
      d.render(false);
      focus(...order, "sd-task-add");
      savedSay(L7("할 일을 넣었어요.", "Task added."));
    },
    settleTaskRemove(el) {
      const id = el.dataset.id, at = mine().tasks.findIndex((t2) => t2.id === id);
      if (at < 0) return;
      const shown = [...d.root.querySelectorAll(".sd-x")].findIndex((b) => b.dataset?.id === id);
      if (!write(removeTask(mine(), id))) return;
      ui.taskError = null;
      d.render(false);
      const rest = [...d.root.querySelectorAll(".sd-x")];
      (rest[Math.min(Math.max(shown, 0), rest.length - 1)] || q("#sd-task-text"))?.focus();
      savedSay(L7("할 일을 지웠어요.", "Task removed."));
    },
    settleCarryOk() {
      ui.inherited = false;
      d.render(false);
      focus("sd-hero-go");
    },
    settleClear() {
      if (waiting() || isEmptySettle(mine(), today2())) return;
      if (!d.confirm(L7("이 탭에 넣은 내 날짜와 할 일을 모두 지울까요?", "Remove all the dates and tasks you entered in this tab?"))) return;
      store.clear();
      sync();
      ui = freshUi();
      d.render(false);
      focus("sd-hero-go");
      d.say(L7("모두 지웠어요.", "All removed."));
    }
  };
  return {
    actions,
    sync,
    page() {
      const html = renderSettle(view());
      ui.pop = false;
      return html;
    },
    cardHtml: () => renderSettleEntry(view()),
    /** 「이 탭의 PATH 데이터 지우기」가 함께 부른다. */
    clear() {
      store.clear();
      ui = freshUi();
    },
    /** 보이던 화면의 서울 날짜가 지났는지(탭으로 돌아왔을 때 다시 그릴지 정한다). */
    dayChanged: () => shownDay !== null && shownDay !== today2(),
    /** 글자를 넣는 동안에는 다시 그리지 않는다(한글 입력 중에 칸을 덮지 않게). 값은 여기 담아 두어 다른 일로 다시 그려도 남는다. 처리했으면 true. */
    input(el) {
      const a = el?.dataset?.action;
      if (a === "settleTaskText") {
        ui.taskText = el.value;
        if (ui.taskError === "needText" && String(el.value).trim()) {
          ui.taskError = null;
          el.removeAttribute("aria-invalid");
          el.removeAttribute("aria-describedby");
          q("#sd-task-err")?.remove();
        }
        return true;
      }
      if (a === "settleDraft") {
        if (ROW_KEYS.includes(el.dataset.id)) ui.draft = { ...ui.draft, [el.dataset.id]: el.value };
        return true;
      }
      if (a === "settleTaskDay") {
        taskDayTyped(el);
        return true;
      }
      return false;
    },
    change(el) {
      const a = el?.dataset?.action;
      if (a === "settleTaskToggle") {
        const id = el.dataset.id;
        if (!write(toggleTask(mine(), id, today2()))) return true;
        d.render(false);
        focus("sd-chk-" + id);
        const t2 = mine().tasks.find((x) => x.id === id);
        savedSay(t2?.done ? L7("끝냄으로 표시했어요.", "Marked as done.") : L7("끝냄 표시를 풀었어요.", "Marked as not done."));
        return true;
      }
      if (a === "settleDraft") {
        if (ROW_KEYS.includes(el.dataset.id)) ui.draft = { ...ui.draft, [el.dataset.id]: el.value };
        return true;
      }
      if (a === "settleTaskDay") {
        taskDayTyped(el);
        return true;
      }
      return false;
    },
    /** 칸에서 Enter를 누르면 그 칸의 저장 · 넣기를 한다. 한글을 고르는 Enter(isComposing)는 건너뛴다. 처리했으면 true. */
    key(e) {
      if (e.key !== "Enter" || e.isComposing) return false;
      const el = e.target, a = el?.dataset?.action;
      if (a === "settleTaskText" || a === "settleTaskDay") {
        e.preventDefault();
        actions.settleTaskAdd();
        return true;
      }
      if (a === "settleDraft" && ROW_KEYS.includes(el.dataset.id)) {
        e.preventDefault();
        actions.settleSave(el);
        return true;
      }
      return false;
    }
  };
}

// experiences/path-app/care-shape.mjs
var CARE_TEXT_VERSION = "care-v1";
var CARE_VALUES = Object.freeze(["good", "mid", "hard"]);
var CARE_ROWS = Object.freeze(["study", "money", "mind"]);
var HISTORY_MAX = 8;
var CLASS_ID2 = /^[A-Za-z0-9_-]{1,64}$/;
var REVISION = /^[0-9a-f]{32}$/;
var isObj6 = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
var isDay3 = (s) => {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number), t2 = new Date(Date.UTC(y, m - 1, d));
  return t2.getUTCFullYear() === y && t2.getUTCMonth() === m - 1 && t2.getUTCDate() === d;
};
var isMonday = (s) => isDay3(s) && (/* @__PURE__ */ new Date(`${s}T00:00:00Z`)).getUTCDay() === 1;
var value = (v) => CARE_VALUES.includes(v) ? v : null;
var cleanName = (s) => typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60) : "";
function readClasses(data) {
  if (!isObj6(data) || data.ok !== true || !Array.isArray(data.classes)) return null;
  const seen = /* @__PURE__ */ new Set(), out = [];
  for (const row2 of data.classes) {
    if (!isObj6(row2) || row2.role !== "learner" || typeof row2.id !== "string" || !CLASS_ID2.test(row2.id) || seen.has(row2.id)) continue;
    seen.add(row2.id);
    out.push({ id: row2.id, name: cleanName(row2.name) });
    if (out.length >= 20) break;
  }
  return out;
}
function readConsent(v) {
  if (!isObj6(v) || typeof v.version !== "string" || !v.version || v.version.length > 40) return null;
  return { version: v.version, under18: v.under18 === true };
}
function readCare(data, classId) {
  if (!isObj6(data) || data.ok !== true || typeof classId !== "string" || !CLASS_ID2.test(classId)) return null;
  if (!isMonday(data.week) || typeof data.consentRevision !== "string" || !REVISION.test(data.consentRevision) || !Array.isArray(data.textVersions)) return null;
  const textVersions = data.textVersions.filter((x) => typeof x === "string" && x.length <= 40).slice(0, 10);
  const consent = isObj6(data.consent) ? data.consent : {};
  const checkin = readConsent(consent.checkin);
  const mind = checkin ? readConsent(consent.mind) : null;
  let answer = null;
  const a = data.answer;
  if (isObj6(a) && a.week === data.week && value(a.study) && value(a.money) && Number.isSafeInteger(a.revision) && a.revision >= 1) {
    answer = { week: a.week, study: a.study, money: a.money, mind: mind ? value(a.mind) : null, revision: a.revision };
  }
  const history2 = (Array.isArray(data.history) ? data.history : []).filter((h) => isObj6(h) && isMonday(h.week) && h.week < data.week && value(h.study) && value(h.money)).map((h) => ({ week: h.week, study: h.study, money: h.money, mind: value(h.mind) })).sort((x, y) => x.week < y.week ? 1 : x.week > y.week ? -1 : 0).filter((h, i, list) => i === 0 || list[i - 1].week !== h.week).slice(0, HISTORY_MAX);
  return { classId, week: data.week, textVersions, consentRevision: data.consentRevision, consent: { checkin, mind }, answer, history: history2 };
}
var knowsText = (care) => !!care && care.textVersions.includes(CARE_TEXT_VERSION);
var consentCurrent = (c) => !!c && c.version === CARE_TEXT_VERSION;
var AGES = Object.freeze(["adult", "teen", "under14"]);
function consentBody({ scopes, age, guardian = false, care }) {
  if (!care || !Array.isArray(scopes) || !scopes.length) throw new RangeError("scopes");
  const set = [...new Set(scopes)];
  if (set.some((s) => s !== "checkin" && s !== "mind")) throw new RangeError("scopes");
  if (set.includes("mind") && !set.includes("checkin") && !consentCurrent(care.consent.checkin)) throw new RangeError("scopes");
  if (!AGES.includes(age) || age === "under14") throw new RangeError("age");
  const wasMinor = !!(care.consent.checkin?.under18 || care.consent.mind?.under18);
  const under18 = age === "teen";
  if ((under18 || wasMinor) && guardian !== true) throw new RangeError("guardian");
  return { action: "consent", scopes: set.sort((x, y) => CARE_ROWS.indexOf(x) - CARE_ROWS.indexOf(y)), textVersion: CARE_TEXT_VERSION, under18, guardianAck: under18 || wasMinor ? true : guardian === true, consentRevision: care.consentRevision };
}
function withdrawBody({ scopes, care }) {
  if (!care || !Array.isArray(scopes) || !scopes.length || scopes.some((s) => s !== "checkin" && s !== "mind")) throw new RangeError("scopes");
  return { action: "withdraw", scopes: [...new Set(scopes)], consentRevision: care.consentRevision };
}
function checkinBody({ pick: pick2, care, lang }) {
  if (!care || !consentCurrent(care.consent.checkin)) throw new RangeError("consent");
  if (!isObj6(pick2) || !value(pick2.study) || !value(pick2.money)) throw new RangeError("pick");
  const mind = consentCurrent(care.consent.mind) ? value(pick2.mind) : null;
  return { action: "checkin", week: care.week, study: pick2.study, money: pick2.money, mind, lang: lang === "en" ? "en" : "ko", consentRevision: care.consentRevision, baseRevision: care.answer ? care.answer.revision : 0 };
}
function checkinLanded(body, fresh) {
  const a = fresh?.answer;
  return !!(a && body && a.week === body.week && a.study === body.study && a.money === body.money && (a.mind ?? null) === (body.mind ?? null) && a.revision === body.baseRevision + 1);
}
function consentLanded(body, fresh) {
  if (!body || !fresh) return false;
  const c = fresh.consent;
  if (body.action === "consent") return body.scopes.every((s) => consentCurrent(c[s]));
  if (body.action === "withdraw") return body.scopes.every((s) => c[s] === null) && (!body.scopes.includes("checkin") || c.mind === null);
  return false;
}
function careErrorKind(error) {
  const code = typeof error?.code === "string" ? error.code : "", status = Number(error?.status) || 0;
  if (["CARE_UNAVAILABLE", "CARE_NOT_SHARED", "CLASSROOM_AUTH", "PRODUCT_FORBIDDEN", "OAUTH_CLIENT_UNREGISTERED", "AUTH_REQUIRED", "AUTH_SESSION_MISSING", "SESSION_REVOKED", "ACCOUNT_CHANGED", "CLASSROOM_UNSUPPORTED", "PATH_SESSION_DISPOSED"].includes(code)) return "hide";
  if (code === "CONSENT_STALE" || code === "CHECKIN_STALE") return "stale";
  if (code === "CONSENT_REQUIRED") return "consent";
  if (code === "GUARDIAN_REQUIRED") return "guardian";
  if (code === "WEEK_CLOSED") return "week";
  if (code === "INVALID_CARE" || code === "INVALID_REQUEST") return "invalid";
  if (status === 401 || status === 403 || status === 404) return "hide";
  return "retry";
}

// experiences/path-app/emergency.mjs
var EMERGENCY_CHECKED = "2026-11-27";
var C = (country, number2, ko, en, mn, whatKo, whatEn, hours, source) => Object.freeze({ country, number: number2, label: Object.freeze({ ko, en, mn }), what: Object.freeze({ ko: whatKo, en: whatEn }), hours, source });
var CONTACTS = Object.freeze([
  C("MN", "102", "경찰", "Police", "Цагдаа", "범죄 · 위험 신고", "Report a crime or danger", null, "https://crc.gov.mn/en/information-communication-network-and-service"),
  C("MN", "103", "구급차", "Ambulance", "Түргэн тусламж", "아프거나 다쳤을 때", "Medical emergency", null, "https://crc.gov.mn/en/information-communication-network-and-service"),
  C("MN", "101", "소방", "Fire", "Гал түймэр унтраах алба", "불이 났을 때", "Fire", null, "https://crc.gov.mn/en/information-communication-network-and-service"),
  C("MN", "108", "아동 · 청소년 긴급 도움", "Child helpline", "Хүүхдийн тусламжийн утас", "아동 · 청소년 보호 긴급 도움", "Child protection emergency help", null, "https://mlsp.gov.mn/eng/content/detail/2016"),
  C("KR", "112", "경찰", "Police", "Цагдаа", "범죄 · 위험 신고(영어 · 중국어 통역)", "Report a crime or danger (English, Chinese interpreting)", "24h", "https://www.korea.net/NewsFocus/policies/view?articleId=248494"),
  C("KR", "119", "화재 · 구조 · 구급", "Fire, rescue, ambulance", "Гал түймэр унтраах, аврах, түргэн тусламж", "불, 사고, 아프거나 다쳤을 때", "Fire, accidents, medical emergencies", "24h", "https://nfa.go.kr/nfa/news/pressrelease/press/?boardId=bbs_0000000000000010&mode=view&cntId=561"),
  C("KR", "1345", "외국인종합안내센터", "Immigration Contact Center", "Гадаадын иргэдийн лавлах төв", "체류 · 생활 상담(평일 09~22시, 몽골어는 18시까지, 18시 뒤는 한국어 · 영어 · 중국어)", "Stay and daily-life help (weekdays 9:00-22:00; Mongolian until 18:00, then Korean, English and Chinese)", "weekdays 09:00-22:00 (Mongolian until 18:00)", "https://moj.go.kr/immigration/1530/subview.do"),
  C("KR", "1366", "여성긴급전화", "Women's emergency hotline", "Эмэгтэйчүүдийн яаралтай утас", "가정폭력 · 성폭력 · 스토킹 · 교제폭력", "Domestic or sexual violence, stalking, dating violence", "24h", "https://www.mogef.go.kr/cc/wcc/cc_wcc_f001.do"),
  C("KR", "109", "자살예방 상담", "Suicide prevention line", "Амиа хорлолтоос сэргийлэх зөвлөгөөний утас", "마음이 너무 힘들 때", "When you feel overwhelmed or unsafe with yourself", null, "https://www.korea.kr/news/policyNewsView.do?newsId=148921874")
]);
var URGENT_TEXT = Object.freeze({
  ko: "지금 위험하다면 아래 번호로 먼저 연락하세요. 혼자 견디지 않아도 돼요.",
  en: "If you are in danger now, call one of the numbers below first. You do not have to handle this alone.",
  mn: "Хэрэв та яг одоо аюулд байгаа бол доорх дугааруудын аль нэг рүү эхлээд залгаарай. Ганцаараа тэвчих шаардлагагүй."
});

// experiences/path-app/care-ui.mjs
var esc12 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var svg6 = (p) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
var BACK7 = svg6('<path d="M12.5 4.5 7 10l5.5 5.5"/>');
var GO4 = svg6('<path d="M7.5 4.5 13 10l-5.5 5.5"/>');
var ON5 = svg6('<path d="m5 10.4 3.2 3.1L15 6.6"/>');
var HEART = svg6('<path d="M10 16s-5.5-3.3-5.5-7.2A3 3 0 0 1 10 7a3 3 0 0 1 5.5 1.8C15.5 12.7 10 16 10 16Z"/>');
var PRIVACY_URL4 = "https://synk.im/privacy/#synk-id";
var ROW_LABEL = Object.freeze({ study: ["수업", "Classes"], money: ["생활비", "Living costs"], mind: ["몸과 마음", "Body and mind"] });
var VALUE_LABEL = Object.freeze({ good: ["괜찮아요", "Doing fine"], mid: ["그저 그래요", "So-so"], hard: ["힘들어요", "Having a hard time"] });
var SEEN = ["담당 선생님이 보고 필요하면 연락해요. 바로 보지는 않아요. 급하면 아래 긴급 연락처를 보세요.", "Your teacher reads this and gets in touch if needed. It is not read right away. If it is urgent, see the emergency numbers below."];
var CARE_CONSENT_ITEMS = Object.freeze([
  ["저장하는 것", "What is saved", "한 주에 한 번 고른 수업 · 생활비의 상태(괜찮아요 · 그저 그래요 · 힘들어요)와 답한 화면 언어, 동의한 시각이에요. 몸과 마음은 따로 동의할 때만 저장해요.", "Once a week, the state you choose for classes and living costs (doing fine, so-so, having a hard time), the screen language, and when you agreed. Body and mind is saved only if you agree to it separately."],
  ["쓰는 곳", "What it is for", "담당 선생님이 내 상태를 보고 필요하면 먼저 연락하는 데 써요. 성적이나 비자 심사에 쓰지 않아요.", "So your teacher can see how you are and reach out first if needed. It is not used for grades or visa decisions."],
  ["보는 사람", "Who sees it", "내가 든 반에 배정된 SYNK 직원(담당 멘토, 그 지점 원장, 대표)만 봐요. 다른 반 직원, 대학, 부모님은 보지 않아요. 답하지 않은 주는 「답 없음」으로 보여요.", "Only SYNK staff assigned to your class (your mentor, the branch director and the CEO). Staff of other classes, universities and parents do not see it. Weeks you skip show as “no answer”."],
  ["저장하는 곳", "Where it is stored", "SYNK 계정 데이터베이스(Supabase, Inc.)의 싱가포르 서버예요. 정보가 몽골 밖으로 옮겨져요.", "Servers in Singapore for the SYNK account database (Supabase, Inc.). Your information leaves Mongolia."],
  ["보관", "How long", "26주가 지난 답은 지워요. 그만하거나, 반 공유나 계정의 학습 동의를 끄거나, 반을 옮기거나, 계정을 지우면 바로 지워요. 만 18세 미만으로 동의한 표시는 계정을 지울 때까지 남아요.", "Answers older than 26 weeks are deleted. They are deleted right away if you stop, turn off class sharing or learning consent on your account, change class, or delete your account. The under-18 mark stays until you delete your account."],
  ["거부", "Saying no", "하지 않아도 돼요. 하지 않아도 수업과 앱은 그대로 써요. 언제든 이 쪽 아래에서 그만할 수 있어요.", "You do not have to. Classes and the app work the same either way. You can stop at any time at the bottom of this page."]
]);
var L6 = (v) => (ko, en) => v.lang === "en" ? en : ko;
var pair = (v, p) => v.lang === "en" ? p[1] : p[0];
var monthDay2 = (day) => {
  const [, m, d] = day.split("-").map(Number);
  return `${m}월 ${d}일`;
};
var errLine = (ui) => ui.error ? `<p class="sd-err" id="cr-error" role="alert" tabindex="-1">${esc12(ui.error)}</p>` : "";
function head(v) {
  const t2 = L6(v);
  return `<button type="button" class="sd-back" id="cr-back" data-action="nav" data-page="today">${BACK7}${t2("오늘", "Today")}</button>
<h1 class="sd-title page-title" id="cr-title" tabindex="-1">${t2("주간 안부", "Weekly check-in")}</h1>`;
}
function classPick(v) {
  if (!Array.isArray(v.classes) || v.classes.length < 2) return "";
  const t2 = L6(v);
  return `<label class="cr-class"><span>${t2("반", "Class")}</span><select id="cr-class" class="sd-in" data-action="careClass">${v.classes.map((c) => `<option value="${esc12(c.id)}"${c.id === v.classId ? " selected" : ""}>${esc12(c.name || c.id)}</option>`).join("")}</select></label>
<p class="sd-fine">${t2("안부는 반마다 따로예요. 그 반의 선생님만 봐요.", "Check-ins are separate for each class. Only that class’s staff see them.")}</p>`;
}
function emergency(v) {
  const t2 = L6(v), kr = CONTACTS.filter((c) => c.country === "KR");
  const rows = kr.map((c) => `<li><a href="tel:${esc12(c.number)}"><b>${esc12(c.number)}</b> ${esc12(v.lang === "en" ? c.label.en : c.label.ko)}</a><small>${esc12(v.lang === "en" ? c.what.en : c.what.ko)}</small></li>`).join("");
  return `<details class="cr-sos" id="cr-sos" data-fold="cr-sos"><summary><span>${t2("지금 도움이 필요하면", "If you need help now")}</span><span class="cr-sos-ic" aria-hidden="true">${GO4}</span></summary>
<p class="sd-fine">${t2("한국의 긴급 연락처예요. 누르면 전화를 걸어요.", "Emergency numbers in Korea. Tap to call.")}</p>
<ul class="cr-sos-list">${rows}</ul>
<p class="sd-fine">${t2(`번호는 ${EMERGENCY_CHECKED}에 공식 안내에서 확인했어요.`, `Numbers checked against official sources on ${EMERGENCY_CHECKED}.`)}</p></details>`;
}
function consentForm(v) {
  const t2 = L6(v), care = v.care, ui = v.ui || {};
  const wasMinor = !!(care.consent.checkin?.under18 || care.consent.mind?.under18);
  const startMind = consentCurrent(care.consent.checkin);
  const age = ui.age || null, needGuardian = age === "teen" || (wasMinor || ui.guardianNeeded === true) && age !== "under14";
  const ready = age && age !== "under14" && (!needGuardian || ui.guardian === true) && ui.agree === true && !ui.sending;
  const why = !age ? t2("나이를 고르면 시작할 수 있어요.", "Choose your age to start.") : age === "under14" ? t2("만 14세 미만은 주간 안부를 쓸 수 없어요.", "Weekly check-ins are not available under 14.") : needGuardian && ui.guardian !== true ? t2("보호자 확인을 누르면 시작할 수 있어요.", "Tick the guardian check to start.") : ui.agree !== true ? t2("동의 칸을 누르면 시작할 수 있어요.", "Tick the consent box to start.") : "";
  const items = CARE_CONSENT_ITEMS.map(([hk, he, tk, te]) => `<div class="cr-consent-row"><dt>${esc12(t2(hk, he))}</dt><dd>${esc12(t2(tk, te))}</dd></div>`).join("");
  const ageOpt = (id, ko, en) => `<label class="cr-opt"><input type="radio" name="cr-age" id="cr-age-${id}" value="${id}" data-action="careAge"${age === id ? " checked" : ""}><span>${ON5}${esc12(t2(ko, en))}</span></label>`;
  const box = (id, action, checked, ko, en) => `<label class="cr-check"><input type="checkbox" id="${id}" data-action="${action}"${checked ? " checked" : ""}><span>${ON5}</span><span>${esc12(t2(ko, en))}</span></label>`;
  const guardianNote = wasMinor ? `<p class="sd-fine">${t2("예전에 만 18세 미만으로 동의했어요. 계정을 지울 때까지 보호자와 함께 동의해야 해요.", "You agreed as under 18 before. Until you delete your account, a guardian must agree with you.")}</p>` : "";
  return `<section class="cr-sec" aria-labelledby="cr-consent-h">
<h2 class="sd-h" id="cr-consent-h" tabindex="-1">${startMind ? t2("몸과 마음 안부도 할까요?", "Add body and mind?") : t2("주간 안부를 시작할까요?", "Start weekly check-ins?")}</h2>
<p class="sd-fine">${startMind ? t2("수업과 생활비에 더해 몸과 마음이 어떤지도 세 칸 가운데 하나로 골라요. 이 칸은 따로 동의할 때만 저장해요.", "Besides classes and living costs, also pick one of three for body and mind. This is saved only with separate consent.") : t2("한 주에 한 번, 수업과 생활비가 어떤지 세 칸 가운데 하나를 골라요. 담당 선생님이 봐요.", "Once a week, pick one of three for how classes and living costs are going. Your teacher sees it.")}</p>
<dl class="cr-consent">${items}</dl>
<p class="sd-fine"><a href="${PRIVACY_URL4}" target="_blank" rel="noopener noreferrer">${t2("개인정보처리방침", "Privacy policy")}<span class="sr-only"> (${t2("새 탭에서 열림", "opens in new tab")})</span></a> · ${t2("문의: 담당 선생님 또는 hello@synk.im", "Questions: your teacher or hello@synk.im")}</p>
<fieldset class="cr-row"><legend>${t2("나이", "Age")}</legend><div class="cr-opts">${ageOpt("adult", "만 18세 이상", "18 or older")}${ageOpt("teen", "만 14~17세", "14 to 17")}${ageOpt("under14", "만 14세 미만", "Under 14")}</div></fieldset>
${guardianNote}
${needGuardian ? box("cr-guardian", "careGuardian", ui.guardian === true, "보호자가 이 내용을 함께 읽고 동의했어요", "A parent or guardian read this with me and agreed") : ""}
${startMind ? "" : box("cr-mind-on", "careMindOn", ui.mind === true, "몸과 마음 안부도 해요(따로 동의, 안 해도 돼요)", "Also check in on body and mind (separate consent, optional)")}
${box("cr-agree", "careAgree", ui.agree === true, "위 내용을 읽고 동의해요", "I have read the above and agree")}
${errLine(ui)}${ui.note ? `<p class="sd-fine" role="status">${esc12(ui.note)}</p>` : ""}
${why ? `<p class="sd-fine cr-why" id="cr-why">${esc12(why)}</p>` : ""}
<div class="sd-hero-act"><button type="button" class="sd-go" id="cr-consent-go" data-action="careConsent"${why ? ' aria-describedby="cr-why"' : ""}${ready ? "" : ' disabled aria-disabled="true"'}>${ui.sending ? t2("보내는 중…", "Sending…") : startMind ? t2("동의하고 켜기", "Agree and turn on") : t2("동의하고 시작", "Agree and start")}</button>${startMind ? `<button type="button" class="sd-txt" id="cr-mind-cancel" data-action="careMindCancel">${t2("그만두기", "Not now")}</button>` : ""}</div>
</section>`;
}
function checkinForm(v) {
  const t2 = L6(v), care = v.care, ui = v.ui || {}, a = care.answer, editing = !a || ui.edit === true;
  const rows = ["study", "money", ...consentCurrent(care.consent.mind) ? ["mind"] : []];
  const pick2 = ui.pick || {};
  if (!editing) {
    const said = rows.map((r) => `<li><span>${esc12(pair(v, ROW_LABEL[r]))}</span><b>${a[r] ? esc12(pair(v, VALUE_LABEL[a[r]])) : t2("고르지 않음", "Not chosen")}</b></li>`).join("");
    return `<section class="cr-sec" aria-labelledby="cr-week-h"><h2 class="sd-h" id="cr-week-h" tabindex="-1">${t2("이번 주 안부를 보냈어요", "This week’s check-in is sent")}</h2>
<ul class="cr-said">${said}</ul>
${errLine(ui)}${ui.note ? `<p class="sd-fine" role="status">${esc12(ui.note)}</p>` : ""}
<p class="sd-fine">${esc12(pair(v, SEEN))}</p>
<button type="button" class="sd-txt" id="cr-edit" data-action="careEdit">${t2("고치기", "Edit")}</button></section>`;
  }
  const row2 = (r) => `<fieldset class="cr-row"><legend>${esc12(pair(v, ROW_LABEL[r]))}${r === "mind" ? `<small>${t2(" · 비워 둬도 돼요", " · optional")}</small>` : ""}</legend><div class="cr-opts">${CARE_VALUES.map((val) => `<label class="cr-opt"><input type="radio" name="cr-${r}" id="cr-${r}-${val}" value="${val}" data-action="carePick" data-row="${r}"${pick2[r] === val ? " checked" : ""}${ui.sending ? " disabled" : ""}><span>${ON5}${esc12(pair(v, VALUE_LABEL[val]))}</span></label>`).join("")}</div></fieldset>`;
  const ready = pick2.study && pick2.money && !ui.sending;
  const why = !pick2.study || !pick2.money ? t2("수업과 생활비를 고르면 보낼 수 있어요.", "Choose classes and living costs to send.") : "";
  return `<section class="cr-sec" aria-labelledby="cr-week-h"><h2 class="sd-h" id="cr-week-h" tabindex="-1">${t2("이번 주는 어때요?", "How is this week?")}</h2>
<p class="sd-fine">${t2(`${monthDay2(care.week)}에 시작한 주예요.`, `Week starting ${care.week}.`)}</p>
${rows.map(row2).join("")}
${rows.includes("mind") && pick2.mind && !ui.sending ? `<button type="button" class="sd-txt" id="cr-mind-clear" data-action="careMindClear">${t2("몸과 마음 칸 비우기", "Clear body and mind")}</button>` : ""}
<p class="sd-fine">${esc12(pair(v, SEEN))}</p>
${errLine(ui)}${ui.note ? `<p class="sd-fine" role="status">${esc12(ui.note)}</p>` : ""}
${why ? `<p class="sd-fine cr-why" id="cr-why">${esc12(why)}</p>` : ""}
<div class="sd-hero-act"><button type="button" class="sd-go" id="cr-send" data-action="careSend"${why ? ' aria-describedby="cr-why"' : ""}${ready ? "" : ' disabled aria-disabled="true"'}>${ui.sending ? t2("보내는 중…", "Sending…") : ui.retry ? t2("다시 보내기", "Send again") : t2("보내기", "Send")} ${GO4}</button>${a ? `<button type="button" class="sd-txt" id="cr-edit-cancel" data-action="careEditCancel">${t2("그대로 두기", "Keep as sent")}</button>` : ""}</div></section>`;
}
function history(v) {
  const h = v.care.history;
  if (!h.length) return "";
  const t2 = L6(v), rows = ["study", "money", ...consentCurrent(v.care.consent.mind) ? ["mind"] : []];
  return `<section class="cr-sec" aria-labelledby="cr-past-h"><h2 class="sd-h" id="cr-past-h">${t2("지난 안부", "Past check-ins")}</h2>
<ul class="cr-past">${h.map((x) => `<li><span class="cr-past-w">${esc12(t2(`${monthDay2(x.week)} 주`, `Week of ${x.week}`))}</span><span>${rows.map((r) => `${esc12(pair(v, ROW_LABEL[r]))} ${x[r] ? esc12(pair(v, VALUE_LABEL[x[r]])) : "—"}`).join(" · ")}</span></li>`).join("")}</ul></section>`;
}
function stop(v) {
  const t2 = L6(v), c = v.care.consent;
  if (!consentCurrent(c.checkin)) return "";
  return `<section class="cr-sec cr-stop" aria-labelledby="cr-stop-h"><h2 class="sd-h" id="cr-stop-h">${t2("그만하기", "Stop")}</h2>
<p class="sd-fine">${t2("그만하면 그 기록을 바로 지워요. 다시 하려면 처음부터 동의해요.", "Stopping deletes those records right away. To start again, you agree from the beginning.")}</p>
${consentCurrent(c.mind) ? `<button type="button" class="sd-txt" id="cr-stop-mind" data-action="careStop" data-scope="mind">${t2("몸과 마음 안부 그만하기", "Stop body and mind check-ins")}</button>` : `<button type="button" class="sd-txt" id="cr-mind-start" data-action="careMindStart">${t2("몸과 마음 안부도 하기", "Also check in on body and mind")}</button>`}
<button type="button" class="sd-txt sd-clear" id="cr-stop-all" data-action="careStop" data-scope="checkin">${t2("주간 안부 그만하기", "Stop weekly check-ins")}</button></section>`;
}
function renderCare(view) {
  const t2 = L6(view);
  if (view.phase !== "ready" || !view.care) {
    const ui2 = view.ui || {};
    const msg = view.phase === "loading" ? t2("안부를 불러오는 중이에요", "Loading your check-in") : view.phase === "closed" && ui2.note ? ui2.note : t2("지금은 안부를 불러오지 못했어요. 잠시 뒤 다시 들어와 주세요.", "Your check-in could not be loaded right now. Please come back a little later.");
    const again = view.phase === "error" ? `<div class="sd-hero-act"><button type="button" class="sd-go" id="cr-reload" data-action="careReload">${t2("다시 읽기", "Try again")}</button></div>` : "";
    return `<section class="sd cr" data-lang="${view.lang === "en" ? "en" : "ko"}" aria-labelledby="cr-title">${head(view)}<div class="sd-hero" data-tone="none"><p class="sd-hero-e" role="status">${esc12(msg)}</p>${again}</div>${classPick(view)}${emergency(view)}</section>`;
  }
  const care = view.care, ui = view.ui || {};
  const needConsent = !consentCurrent(care.consent.checkin) || ui.mindStart === true;
  const body = needConsent ? consentForm(view) : `${checkinForm(view)}${history(view)}${stop(view)}`;
  return `<section class="sd cr" data-lang="${view.lang === "en" ? "en" : "ko"}" aria-labelledby="cr-title">${head(view)}
<div class="sd-hero cr-hero" data-tone="none"><span class="sd-obj is-big" data-obj="care" aria-hidden="true">${HEART}</span><p class="sd-hero-k">${t2("주간 안부", "Weekly check-in")}</p><p class="sd-hero-e">${needConsent ? t2("한 주에 한 번, 어떤지 골라요", "Once a week, pick how it is going") : care.answer ? t2("이번 주 안부를 보냈어요", "This week’s check-in is sent") : t2("이번 주 안부를 보내 주세요", "Send this week’s check-in")}</p></div>
${classPick(view)}
${body}
${emergency(view)}</section>`;
}
function renderCareEntry(view) {
  if (view.phase !== "ready" || !view.care) return "";
  const t2 = L6(view), care = view.care;
  const title = !consentCurrent(care.consent.checkin) ? t2("주간 안부를 시작해요", "Start weekly check-ins") : care.answer ? t2("이번 주 안부를 보냈어요", "This week’s check-in is sent") : t2("이번 주 안부를 보내 주세요", "Send this week’s check-in");
  const sub = !consentCurrent(care.consent.checkin) ? t2("한 주에 한 번, 수업과 생활비가 어떤지 골라요.", "Once a week, pick how classes and living costs are going.") : t2("담당 선생님이 봐요. 고칠 수도 있어요.", "Your teacher sees it. You can edit it.");
  return `<section class="sd-entry" aria-label="${t2("주간 안부", "Weekly check-in")}"><button type="button" class="sd-entry-btn" id="cr-entry" data-action="careOpen"><span class="sd-obj" data-obj="care" aria-hidden="true">${HEART}</span><span class="sd-entry-t"><small>${t2("주간 안부", "Weekly check-in")}</small><b>${esc12(title)}</b><span>${esc12(sub)}</span></span><span class="sd-entry-go" aria-hidden="true">${GO4}</span></button></section>`;
}

// experiences/path-app/care-app.mjs
var CLASS_CLOSED = /* @__PURE__ */ new Set(["CARE_NOT_SHARED"]);
function createCareController(d) {
  const q = (sel) => d.root.querySelector(sel);
  const focus = (...ids) => {
    for (const id of ids) {
      const el = id && q("#" + id);
      if (el && !el.disabled) {
        el.focus();
        return;
      }
    }
  };
  const L7 = (ko, en) => d.lang() === "en" ? en : ko;
  const freshUi2 = () => ({ pick: {}, edit: false, sending: false, error: null, note: null, retry: false, age: null, guardian: false, agree: false, mind: false, mindStart: false, guardianNeeded: false });
  let owner = null, phase = "idle", classes = [], classId = null, care = null, seq = 0, ui = freshUi2(), lastBody = null, hidden = false, opened = false;
  let readWeek = null, lastOpen = null, retryAt = 0, findSkip = null;
  const RETRY_MS = 6e4;
  const me = () => {
    const s = d.session.status();
    return s.signedIn && s.accountId ? s.accountId : null;
  };
  const thisWeek = () => weekStart(seoulDay(new Date(d.now())));
  const reset = () => {
    seq++;
    phase = "idle";
    classes = [];
    classId = null;
    care = null;
    ui = freshUi2();
    lastBody = null;
    hidden = false;
    opened = false;
    readWeek = null;
    lastOpen = null;
    retryAt = 0;
    findSkip = null;
  };
  const isOpen = () => opened && !hidden;
  const ready = () => phase === "ready" && !!care;
  const view = () => ({ lang: d.lang(), phase, classes, classId, care, ui: { ...ui } });
  const still = (ticket2) => ticket2.seq === seq && ticket2.owner === me();
  const ticket = () => ({ seq: ++seq, owner: me() });
  const notOpenYet = () => L7("이 반은 아직 안부가 열리지 않았어요. 담당 선생님과 반 공유를 켜면 열려요.", "Check-ins are not open for this class yet. They open when class sharing is turned on with your teacher.");
  function hide() {
    phase = "hidden";
    hidden = true;
    opened = false;
    care = null;
    ui = freshUi2();
    lastOpen = null;
  }
  function closeClass() {
    care = null;
    phase = "closed";
    ui = { ...freshUi2(), note: notOpenYet() };
    lastBody = null;
    if (lastOpen && lastOpen.classId === classId) {
      lastOpen = null;
      void findOpen(classId);
    }
  }
  async function findOpen(skip) {
    const t2 = { seq, owner: me() };
    findSkip = null;
    try {
      for (const c of classes) {
        if (c.id === skip) continue;
        const next = await readClass(t2, c.id);
        if (next === "stale") return;
        if (next === "closed") continue;
        lastOpen = { classId: c.id, care: next };
        d.render(false);
        return;
      }
    } catch (err) {
      if (!still(t2)) return;
      if (careErrorKind(err) === "hide") {
        hide();
        d.render(false);
        return;
      }
      findSkip = skip;
      retryAt = d.now() + RETRY_MS;
    }
  }
  async function refreshLast() {
    const t2 = { seq, owner: me() }, id = lastOpen.classId, before = readWeek, was = lastOpen;
    readWeek = thisWeek();
    const undo = () => {
      if (lastOpen === was) readWeek = before;
    };
    try {
      const next = await readClass(t2, id);
      if (next === "stale") {
        undo();
        return;
      }
      if (next === "closed") {
        lastOpen = null;
        await findOpen(id);
        d.render(false);
        return;
      }
      lastOpen = { classId: id, care: next };
      d.render(false);
    } catch (err) {
      if (!still(t2)) {
        undo();
        return;
      }
      if (careErrorKind(err) === "hide") {
        hide();
        d.render(false);
        return;
      }
      readWeek = before;
      retryAt = d.now() + RETRY_MS;
    }
  }
  const manyClasses = () => opened && classes.length > 1;
  function accept(next, id) {
    care = next;
    classId = id;
    phase = "ready";
    opened = true;
    readWeek = thisWeek();
    lastOpen = { classId: id, care: next };
    retryAt = 0;
    ui = { ...ui, sending: false };
  }
  async function readClass(t2, id) {
    let data;
    try {
      data = await d.session.classroom("GET", "care", { classId: id });
    } catch (err) {
      if (!still(t2)) return "stale";
      if (CLASS_CLOSED.has(err?.code)) return "closed";
      throw err;
    }
    if (!still(t2)) return "stale";
    const next = readCare(data, id);
    if (!next || !knowsText(next)) throw Object.assign(new Error("text"), { code: "CARE_UNAVAILABLE" });
    return next;
  }
  async function load({ keepPick = false, switching = false } = {}) {
    const t2 = ticket();
    if (!t2.owner || !d.eligible()) {
      phase = "idle";
      return;
    }
    if (!ready()) phase = "loading";
    try {
      const list = readClasses(await d.session.classroom("GET", "classes"));
      if (!still(t2)) return;
      if (!list || !list.length) {
        hide();
        d.render(false);
        return;
      }
      classes = list;
      const order = classes.some((c) => c.id === classId) && (switching || opened) ? [classId] : classes.map((c) => c.id);
      let next = "closed";
      for (const id of order) {
        next = await readClass(t2, id);
        if (next === "stale") return;
        if (next !== "closed") {
          classId = id;
          break;
        }
      }
      if (next === "closed") {
        if (!opened) {
          hide();
          d.render(false);
          return;
        }
        closeClass();
        d.render(false);
        if (switching) {
          focus("cr-class");
          d.say(ui.note);
        }
        return;
      }
      accept(next, classId);
      if (!keepPick) ui.pick = {};
      d.render(false);
      if (switching) focus("cr-class");
    } catch (err) {
      if (!still(t2)) return;
      if (careErrorKind(err) === "hide") {
        hide();
        d.render(false);
        return;
      }
      retryAt = d.now() + RETRY_MS;
      ui = { ...ui, sending: false };
      if (care) {
        phase = "ready";
        ui.error = L7("지금은 안부를 다시 읽지 못했어요. 잠시 뒤 다시 해 주세요.", "Could not refresh your check-in. Please try again shortly.");
      } else phase = "error";
      d.render(false);
      if (switching) focus("cr-class");
    }
  }
  async function reread(t2, keepPick) {
    let next;
    try {
      next = await readClass(t2, classId);
    } catch (err) {
      if (careErrorKind(err) === "hide") {
        hide();
        return null;
      }
      throw err;
    }
    if (next === "stale") return "stale";
    if (next === "closed") {
      if (manyClasses()) {
        closeClass();
        return "closed";
      }
      hide();
      return null;
    }
    accept(next, classId);
    if (!keepPick) ui.pick = {};
    return next;
  }
  async function post2(body, { kind }) {
    if (ui.sending || !care) return;
    const t2 = ticket();
    ui = { ...ui, sending: true, error: null, note: null };
    d.render(false);
    try {
      const data = await d.session.classroom("POST", "care", { classId, body });
      if (!still(t2)) return;
      const next = readCare(data, classId);
      if (!next) throw Object.assign(new Error("response"), { code: "INVALID_RESPONSE" });
      accept(next, classId);
      lastBody = null;
      done(kind);
    } catch (err) {
      if (!still(t2)) return;
      await failed(err, body, kind, t2);
    }
  }
  function done(kind) {
    ui = { ...freshUi2(), note: kind === "checkin" ? L7("이번 주 안부를 보냈어요.", "This week’s check-in is sent.") : kind === "withdraw" ? L7("그만했어요. 그 기록을 지웠어요.", "Stopped. Those records are deleted.") : L7("동의했어요.", "Agreed.") };
    d.render(false);
    d.say(ui.note);
    focus(kind === "checkin" ? "cr-edit" : "cr-week-h", "cr-consent-h", "cr-title");
  }
  const gone = () => {
    d.go("today");
    d.say(L7("지금은 안부를 보낼 수 없어요.", "Check-ins are not available right now."));
  };
  const showClosed = () => {
    d.render(false);
    d.say(ui.note);
    focus("cr-class", "cr-title");
  };
  async function failed(err, body, kind, t2) {
    const k = careErrorKind(err);
    ui = { ...ui, sending: false };
    if (err?.code === "CARE_NOT_SHARED" && manyClasses()) {
      closeClass();
      showClosed();
      return;
    }
    if (k === "hide") {
      hide();
      gone();
      return;
    }
    try {
      if (k === "stale") {
        const fresh = await reread(t2, true);
        if (fresh === "stale") return;
        if (fresh === "closed") {
          showClosed();
          return;
        }
        if (!fresh) {
          gone();
          return;
        }
        const landed = body.action === "checkin" ? checkinLanded(body, fresh) : consentLanded(body, fresh);
        if (landed) {
          lastBody = null;
          done(kind);
          return;
        }
        if (!consentCurrent(fresh.consent.mind)) {
          const { mind: _m, ...rest } = ui.pick;
          ui.pick = rest;
        }
        if (body.action === "checkin") ui = { ...ui, edit: true };
        ui.error = L7("다른 기기에서 바뀌었어요. 확인하고 다시 보내 주세요.", "It changed on another device. Please check and send again.");
      } else if (k === "retry") {
        lastBody = body;
        ui = { ...ui, retry: body.action === "checkin", error: L7("보내지 못했어요. 연결을 확인하고 다시 보내 주세요.", "Could not send. Check your connection and send again.") };
      } else if (k === "week") {
        const fresh = await reread(t2, false);
        if (fresh === "stale") return;
        if (fresh === "closed") {
          showClosed();
          return;
        }
        if (!fresh) {
          gone();
          return;
        }
        ui = { ...ui, edit: false, note: L7("새 주가 시작됐어요. 이번 주 안부를 골라 주세요.", "A new week has started. Please choose for this week.") };
      } else if (k === "consent") {
        const fresh = await reread(t2, false);
        if (fresh === "stale") return;
        if (fresh === "closed") {
          showClosed();
          return;
        }
        if (!fresh) {
          gone();
          return;
        }
        ui = { ...freshUi2(), note: L7("동의가 바뀌어 다시 동의가 필요해요.", "Your consent changed, so please agree again.") };
      } else if (k === "guardian") {
        ui = { ...ui, guardianNeeded: true, error: L7("예전에 만 18세 미만으로 동의했어요. 보호자와 함께 다시 동의해 주세요.", "You agreed as under 18 before. Please agree again with a guardian.") };
      } else {
        ui = { ...ui, error: L7("보내지 못했어요. 앱을 새로 고친 뒤 다시 해 주세요.", "Could not send. Please reload the app and try again.") };
      }
    } catch (again) {
      if (!still(t2)) return;
      if (careErrorKind(again) === "hide") {
        hide();
        gone();
        return;
      }
      lastBody = body;
      ui = { ...ui, retry: body.action === "checkin", error: L7("보내지 못했어요. 연결을 확인하고 다시 보내 주세요.", "Could not send. Check your connection and send again.") };
    }
    d.render(false);
    if (ui.error) d.say(ui.error);
    else if (ui.note) d.say(ui.note);
    focus("cr-error", "cr-send", "cr-consent-go", "cr-title");
  }
  const samePick = (body, pick2) => !!body && body.study === pick2.study && body.money === pick2.money && (body.mind ?? null) === (pick2.mind ?? null);
  async function resend() {
    if (ui.sending || !care || !lastBody) return;
    const t2 = ticket(), body = lastBody;
    ui = { ...ui, sending: true, error: null };
    d.render(false);
    try {
      const fresh = await reread(t2, true);
      if (fresh === "stale") return;
      if (fresh === "closed") {
        showClosed();
        return;
      }
      if (!fresh) {
        gone();
        return;
      }
      ui = { ...ui, sending: false };
      if (checkinLanded(body, fresh) && samePick(body, ui.pick)) {
        lastBody = null;
        done("checkin");
        return;
      }
      let next;
      try {
        next = checkinBody({ pick: ui.pick, care: fresh, lang: d.lang() });
      } catch {
        lastBody = null;
        ui = { ...ui, retry: false };
        d.render(false);
        return;
      }
      lastBody = null;
      ui = { ...ui, retry: false };
      await post2(next, { kind: "checkin" });
    } catch (err) {
      if (!still(t2)) return;
      ui = { ...ui, sending: false };
      if (careErrorKind(err) === "hide") {
        hide();
        gone();
        return;
      }
      ui = { ...ui, retry: true, error: L7("보내지 못했어요. 연결을 확인하고 다시 보내 주세요.", "Could not send. Check your connection and send again.") };
      d.render(false);
      d.say(ui.error);
      focus("cr-send");
    }
  }
  const actions = {
    careOpen() {
      if (!isOpen()) return;
      if (!ready() && lastOpen) {
        classId = lastOpen.classId;
        care = lastOpen.care;
        phase = "ready";
      }
      if (!ready()) return;
      ui = { ...freshUi2() };
      d.go("care");
      void load({ keepPick: true });
    },
    /** 읽기에 실패한 쪽에서 다시 읽는다(검수 F3). */
    careReload() {
      if (!isOpen() || phase === "loading") return;
      phase = care ? "ready" : "loading";
      ui = { ...ui, error: null };
      retryAt = 0;
      d.render(false);
      void load({ keepPick: true, switching: true });
    },
    careSend() {
      if (!ready()) return;
      if (ui.retry && lastBody) {
        void resend();
        return;
      }
      let body;
      try {
        body = checkinBody({ pick: ui.pick, care, lang: d.lang() });
      } catch {
        return;
      }
      lastBody = null;
      void post2(body, { kind: "checkin" });
    },
    careEdit() {
      if (!ready() || !care.answer) return;
      ui = { ...ui, edit: true, note: null, error: null, pick: { study: care.answer.study, money: care.answer.money, ...care.answer.mind ? { mind: care.answer.mind } : {} } };
      d.render(false);
      focus(`cr-study-${care.answer.study}`);
    },
    careEditCancel() {
      ui = { ...ui, edit: false, pick: {}, error: null, retry: false };
      lastBody = null;
      d.render(false);
      focus("cr-edit");
    },
    /** 몸과 마음 칸을 비운다(비워 보낼 수 있다). */
    careMindClear() {
      const { mind: _m, ...rest } = ui.pick;
      ui = { ...ui, pick: rest };
      d.render(false);
      focus("cr-mind-good");
    },
    careConsent() {
      if (!ready()) return;
      const startMind = consentCurrent(care.consent.checkin);
      let body;
      try {
        body = consentBody({ scopes: startMind ? ["mind"] : ["checkin", ...ui.mind ? ["mind"] : []], age: ui.age, guardian: ui.guardian, care });
        if (ui.guardianNeeded && !body.guardianAck) throw new RangeError("guardian");
      } catch {
        return;
      }
      void post2(body, { kind: "consent" });
    },
    careMindStart() {
      if (!ready()) return;
      ui = { ...freshUi2(), mindStart: true };
      d.render(false);
      focus("cr-consent-h");
    },
    careMindCancel() {
      ui = { ...freshUi2() };
      d.render(false);
      focus("cr-mind-start", "cr-title");
    },
    careStop(el) {
      if (!ready()) return;
      const scope = el?.dataset?.scope === "mind" ? "mind" : "checkin";
      const text2 = scope === "mind" ? L7("몸과 마음 안부를 그만할까요? 그 답을 바로 지워요.", "Stop body and mind check-ins? Those answers are deleted right away.") : L7("주간 안부를 그만할까요? 지금까지의 안부를 바로 지우고, 다시 하려면 처음부터 동의해요.", "Stop weekly check-ins? All your check-ins are deleted right away, and you agree again to restart.");
      if (!d.confirm(text2)) return;
      void post2(withdrawBody({ scopes: [scope], care }), { kind: "withdraw" });
    }
  };
  function change(el) {
    const a = el?.dataset?.action;
    if (!a || !a.startsWith("care")) return false;
    if (a === "carePick" && ["study", "money", "mind"].includes(el.dataset.row) && ["good", "mid", "hard"].includes(el.value)) {
      ui.pick = { ...ui.pick, [el.dataset.row]: el.value };
      ui.error = null;
      d.render(false);
      focus(el.id);
      return true;
    }
    if (a === "careAge" && ["adult", "teen", "under14"].includes(el.value)) {
      ui.age = el.value;
      if (el.value !== "teen" && !ui.guardianNeeded) ui.guardian = false;
      d.render(false);
      focus(el.id);
      return true;
    }
    if (a === "careGuardian") {
      ui.guardian = el.checked === true;
      d.render(false);
      focus(el.id);
      return true;
    }
    if (a === "careAgree") {
      ui.agree = el.checked === true;
      d.render(false);
      focus(el.id);
      return true;
    }
    if (a === "careMindOn") {
      ui.mind = el.checked === true;
      d.render(false);
      focus(el.id);
      return true;
    }
    if (a === "careClass" && classes.some((c) => c.id === el.value) && el.value !== classId) {
      classId = el.value;
      care = null;
      ui = freshUi2();
      lastBody = null;
      phase = "loading";
      d.render(false);
      focus("cr-class");
      void load({ switching: true });
      return true;
    }
    return true;
  }
  const weekChanged = () => (ready() || isOpen() && !!lastOpen) && readWeek !== null && readWeek !== thisWeek();
  function sync() {
    const now = me();
    if (now !== owner) {
      owner = now;
      reset();
    }
    if (!now || !d.eligible()) {
      if (phase !== "idle") reset();
      return;
    }
    if (hidden) return;
    if (phase === "idle") {
      void load();
      return;
    }
    if (d.now() < retryAt || phase === "loading") return;
    if (weekChanged()) {
      if (ready()) {
        readWeek = thisWeek();
        void load();
      } else void refreshLast();
      return;
    }
    if (phase === "error" && !care) {
      phase = "loading";
      void load();
      return;
    }
    if (findSkip !== null && !lastOpen && isOpen()) void findOpen(findSkip);
  }
  return {
    actions,
    change,
    sync,
    weekChanged,
    open: isOpen,
    page: () => renderCare(view()),
    cardHtml: () => ready() ? renderCareEntry(view()) : isOpen() && lastOpen ? renderCareEntry({ ...view(), phase: "ready", classId: lastOpen.classId, care: lastOpen.care }) : "",
    clear: reset
  };
}

// experiences/path-app/study-ui.mjs
var STUDY_FILTERS = Object.freeze(["all", "fit", "language", "undergraduate"]);
var GRADE_MAX = 100;
var FUNDS_MAX_MAN = 2e4;
var esc13 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var svg7 = (p) => `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
var GO5 = svg7('<path d="M4 10h11.5M11 5.5 15.5 10 11 14.5"/>');
var BACK8 = svg7('<path d="M12.5 4.5 7 10l5.5 5.5"/>');
var NEXT2 = svg7('<path d="M7.5 4.5 13 10l-5.5 5.5"/>');
var STATUS = { ok: ["맞음", "Met"], lack: ["부족", "Short"], check: ["확인 필요", "To check"] };
var KEY_NAME = { education: ["학력", "Education"], grade: ["성적", "Grades"], topik: ["한국어", "Korean"], finance: ["재정", "Funds"] };
var EDU = { graduated: ["고등학교 졸업", "Finished high school"], expected: ["졸업 예정", "Graduating soon"], none: ["아직 아님", "Not yet"] };
var LEVEL = { language: ["어학 과정", "Language program"], undergraduate: ["학부", "Undergraduate"] };
function ctx4(view) {
  const now = view.now || /* @__PURE__ */ new Date();
  const en = view.lang === "en";
  const L7 = (ko, e) => en ? e : ko;
  const pick2 = (o) => o ? en ? o.en : o.ko : "";
  const pair2 = (a) => en ? a[1] : a[0];
  const won2 = (n) => en ? `₩${n.toLocaleString("en-US")}` : n < 1e4 ? `${n.toLocaleString("ko-KR")}원` : n % 1e4 === 0 ? `${(n / 1e4).toLocaleString("ko-KR")}만 원` : `${Math.floor(n / 1e4).toLocaleString("ko-KR")}만 ${(n % 1e4).toLocaleString("ko-KR")}원`;
  const topik = (n) => n === null || n === void 0 ? L7("아직 안 넣음", "Not entered") : n === 0 ? L7("성적 없음", "No score yet") : L7(`TOPIK ${n}급`, `TOPIK level ${n}`);
  const programs = view.programs || PROGRAMS;
  const rules = view.rules || rulesAt(RULES, now);
  const profile2 = view.profile;
  const allExample = programs.length > 0 && programs.every((p) => p.example);
  const anyPartner = programs.some((p) => p.partner === true);
  const fitText = (n) => allExample ? L7(`개의 예시 과정이 지금 조건에 맞아요 (예시 ${programs.length}개 중)`, `of ${programs.length} example programs fit your conditions`) : L7("개 과정이 지금 조건에 맞아요", n === 1 ? "program fits your conditions" : "programs fit your conditions");
  const needs = countNeeds(programs);
  const needWord = needs.length === 2 ? L7("성적과 한국어를", "your grades and Korean level") : needs[0] === "gradePct" ? L7("성적을", "your grades") : L7("한국어 급수를", "your Korean level");
  const MON3 = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const md = (d) => {
    const [, m, day] = d.split("-").map(Number);
    return L7(`${m}월 ${day}일`, `${MON3[m - 1]} ${day}`);
  };
  return { now, en, L: L7, pick: pick2, pair: pair2, won: won2, topik, programs, rules, profile: profile2, allExample, anyPartner, fitText, needs, needWord, md };
}
var tag = (status, T2) => `<span class="sx-tag is-${status}">${T2.pair(STATUS[status])}</span>`;
var meter = (match, T2) => `<span class="sx-meter" role="img" aria-label="${esc13(match.items.map((i) => `${T2.pair(KEY_NAME[i.key])} ${T2.pair(STATUS[i.status])}`).join(", "))}">${match.items.map((i) => `<i class="is-${i.status}"></i>`).join("")}</span>`;
var exampleTag = (p, T2) => p.example ? `<span class="sx-tag wait">${T2.L("예시", "Example")}</span>` : "";
var image = (p) => p.image ? `<img class="sx-img" src="./assets/${esc13(p.image)}.webp" alt="" width="960" height="640">` : `<span class="sx-cover is-${esc13(p.tone || "lapis")}" aria-hidden="true"><span>${esc13(p.place.en.split(",")[0].toUpperCase())}</span></span>`;
var newTab4 = (T2) => `<span class="sr-only"> (${T2.L("새 탭에서 열림", "opens in new tab")})</span>`;
var sourceLine = (rule, T2) => `<p class="sx-src"><b>${T2.L("출처", "Source")}</b> <a href="${esc13(rule.source.url)}" target="_blank" rel="noopener noreferrer">${esc13(T2.pick(rule.source.title))}${newTab4(T2)}</a> · ${T2.L(`${rule.basis} 시행 · 확인 ${rule.checkedAt}`, `in force from ${rule.basis} · checked ${rule.checkedAt}`)}</p>`;
var promise2 = (T2) => `<p class="sx-fine">${T2.L("이 결과는 입학이나 비자를 약속하지 않아요. 마지막 판단은 대학과 출입국이 해요.", "This comparison does not promise admission or a visa. The university and immigration office make the final decision.")}</p>`;
var inRound = (w, T2) => (ko, en) => w.round ? T2.L(`${w.round}차 ${ko}`, `Round ${w.round} ${en[0].toLowerCase()}${en.slice(1)}`) : T2.L(ko, en);
var opens = (p, T2) => {
  const w = applyWindow(p, T2.now), R = inRound(w, T2);
  if (w.state === "before") return R(`시작 D-${w.days}`, `Opens in ${w.days}d`);
  if (w.state === "open") return w.days === null ? R("접수 중", "Open now") : w.days === 0 ? R("오늘 마감", "Closes today") : R(`마감 D-${w.days}`, `Closes in ${w.days}d`);
  if (w.state === "closed") return T2.L("접수 끝남", "Closed");
  return T2.L("일정 확인 필요", "Check dates");
};
var opensLong = (p, T2) => {
  const w = applyWindow(p, T2.now), R = inRound(w, T2);
  const E = (long, short) => w.round ? short : long;
  const next = w.state === "open" && w.nextOpens ? T2.L(` · ${w.round + 1}차 ${T2.md(w.nextOpens)}부터`, ` · round ${w.round + 1} from ${T2.md(w.nextOpens)}`) : "";
  if (w.state === "before") return R(`접수 시작 D-${w.days}`, E(`Applications open in ${w.days}d`, `Opens in ${w.days}d`));
  if (w.state === "open") return (w.days === null ? R("지금 접수 중", E("Applications open now", "Open now")) : w.days === 0 ? R("오늘 접수 마감", E("Applications close today", "Closes today")) : R(`접수 마감 D-${w.days}`, E(`Applications close in ${w.days}d`, `Closes in ${w.days}d`))) + next;
  if (w.state === "closed") return T2.L("이번 접수 끝남", "Applications closed");
  return T2.L("접수 일정 확인 필요", "Check application dates");
};
var costLabel = (c, T2) => c.missing.length ? T2.L("확인된 비용의 합", "Confirmed costs") : T2.L("내가 낼 돈", "What you pay");
var needKorean = (p, T2) => p.requires.topik ? T2.L(`${p.requires.topik}급`, `Level ${p.requires.topik}`) : T2.L("없어도 됨", "None");
function needText(item2, T2) {
  if (item2.key === "education") return T2.L("고등학교 졸업", "High school graduation");
  if (item2.key === "grade") return item2.need === 0 ? T2.L("조건 없음", "No requirement") : T2.L(`평균 ${item2.need}% 이상`, `Average ${item2.need}% or higher`);
  if (item2.key === "topik") return item2.need === 0 ? T2.L("없어도 됨", "Not required") : T2.L(`TOPIK ${item2.need}급 이상`, `TOPIK level ${item2.need} or higher`);
  return item2.need === null ? T2.L("기준 확인 필요", "Requirement to be checked") : T2.L(`은행 잔고 ${T2.won(item2.need)}`, `Bank balance of ${T2.won(item2.need)}`);
}
function mineText(item2, T2) {
  const none = T2.L("아직 안 넣음", "Not entered");
  if (item2.key === "education") return item2.mine ? T2.pair(EDU[item2.mine]) : none;
  if (item2.key === "grade") return item2.mine === null ? none : `${item2.mine}%`;
  if (item2.key === "topik") return T2.topik(item2.mine);
  return item2.mine === null ? none : T2.won(item2.mine);
}
function uncheckedNote(T2) {
  const fit = T2.programs.map((p) => matchProgram(T2.profile, p, T2.rules)).filter((m) => m.fits);
  const keys = ["education", "finance"].filter((k) => fit.some((m) => m.items.find((i) => i.key === k).status === "check"));
  if (!keys.length) return "";
  const blank = keys.every((k) => (k === "education" ? T2.profile.education : T2.profile.fundsWon) == null);
  const ko = keys.length === 2 ? "학력과 준비한 돈은" : keys[0] === "education" ? "학력은" : "준비한 돈은";
  const many = keys.length === 2 || keys[0] === "finance";
  const en = keys.length === 2 ? "Your education and funds" : keys[0] === "education" ? "Your education" : "Your funds";
  return blank ? T2.L(`${ko} 아직 넣지 않아서 빼지 않고 셌어요.`, `${en} ${many ? "are" : "is"} not entered yet, so no program was ruled out by ${many ? "them" : "it"}.`) : T2.L(`${ko} 아직 맞춰 보지 못해 빼지 않고 셌어요.`, `${en} could not be checked yet, so no program was ruled out by ${many ? "them" : "it"}.`);
}
function filterPrograms(profile2, filter, programs = PROGRAMS, rules = RULES) {
  if (filter === "fit") return readyToCount(profile2, programs) ? programs.filter((p) => matchProgram(profile2, p, rules).fits) : [];
  return programs.filter((p) => filter === "all" || p.level === filter);
}
function studyCountSay(view) {
  const T2 = ctx4(view), n = countFit(T2.profile, T2.programs, T2.rules);
  return n === null ? T2.L(`${T2.needWord} 넣으면 맞는 과정을 세어 줘요.`, `Enter ${T2.needWord} to count the programs that fit.`) : T2.L(`지금 조건에 맞는 과정 ${n}개`, `${n} program${n === 1 ? " fits" : "s fit"} your conditions`);
}
function renderStudyEntry(view) {
  const T2 = ctx4(view), empty = isEmptyProfile(T2.profile), n = countFit(T2.profile, T2.programs, T2.rules);
  const title = T2.allExample ? T2.L("예시 과정으로 내 조건 맞춰 보기", "Try your conditions on example programs") : n === null ? T2.L("내 조건으로 갈 수 있는 대학을 알아봐요", "See which schools fit your conditions") : T2.L(`지금 조건에 맞는 과정 ${n}개`, `${n} program${n === 1 ? " fits" : "s fit"} your conditions`);
  const sub = T2.allExample ? T2.L("협력 대학은 준비 중이에요. 한국어, 성적, 준비한 돈을 넣어 미리 맞춰 볼 수 있어요.", "Partner universities are being prepared. Enter your Korean level, grades and funds to try it in advance.") : n === null ? T2.L("한국어, 성적, 준비한 돈을 넣으면 맞는 과정과 모자란 것을 알려 줘요.", "Enter your Korean level, grades and funds to see what fits and what is missing.") : uncheckedNote(T2) || T2.L("조건을 바꾸면 바로 다시 계산해요.", "Change a condition and it recalculates right away.");
  return `<section class="sx sx-entry" aria-label="${T2.L("대학", "Schools")}"><button type="button" class="sx-entry-btn" data-action="nav" data-page="${empty ? "cond" : "univ"}"><span><b>${esc13(title)}</b><small>${esc13(sub)}</small></span><span class="sx-go" aria-hidden="true">${GO5}</span></button></section>`;
}
var mark = (d) => `<svg class="jb-mk" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><circle cx="8" cy="8" r="8" fill="currentColor"/>${d}</svg>`;
var MARK = {
  ok: mark('<path d="m4.7 8.3 2.2 2.1 4.4-4.6" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>'),
  lack: mark('<path d="M4.9 8h6.2" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>'),
  check: mark('<path d="M6.3 6.4a1.8 1.8 0 1 1 2.5 1.7c-.5.2-.8.6-.8 1.1v.2" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/><circle cx="8" cy="11.7" r="1" fill="#fff"/>')
};
function findHero(T2, n, kicker) {
  const title = T2.L("<span>내 조건으로</span> <span>갈 수 있는 대학</span>", "<span>Schools that fit</span> <span>your conditions</span>");
  const note = n === null ? "" : uncheckedNote(T2);
  const body = n === null ? `<p class="jb-hero-lead">${T2.L(`${T2.needWord} 넣으면 맞는 과정을 세어 줘요.`, `Enter ${T2.needWord} to count the programs that fit.`)}</p>` : `<p class="jb-num"><b>${n}</b><span>${esc13(T2.fitText(n))}</span></p>`;
  return `<section class="jb-hero" aria-labelledby="jb-find-h"><img class="jb-jelly" src="./assets/jelly-study.webp" alt="" width="472" height="598" decoding="async"><div class="jb-hero-in"><p class="jb-hero-k">${kicker}</p><h1 class="sx-title page-title jb-h1" id="jb-find-h" tabindex="-1">${title}</h1>${body}${note ? `<p class="jb-hero-note">${esc13(note)}</p>` : ""}</div></section>`;
}
function condCard(T2) {
  const p = T2.profile, none = T2.L("아직 안 넣음", "Not entered");
  const levels = [[0, T2.L("없음", "None")], ...[1, 2, 3, 4, 5, 6].map((v) => [v, T2.L(`${v}급`, `L${v}`)])];
  const seg = `<div class="sx-seg is-many" role="group" aria-label="${esc13(T2.L("한국어 급수(TOPIK)", "Korean level (TOPIK)"))}">${levels.map(([v, l]) => `<button type="button" aria-pressed="${p.topik === v}" data-action="studySet" data-key="topik" data-id="${v}">${esc13(l)}</button>`).join("")}</div>`;
  const cell = (dt, dd) => `<div><dt>${dt}</dt><dd>${esc13(dd)}</dd></div>`;
  const allSet = p.gradePct !== null && p.education && p.fundsWon !== null;
  return `<section class="jb-card jb-cond" aria-labelledby="jb-cond-h"><div class="jb-ch"><h2 id="jb-cond-h">${T2.L("내 조건", "My conditions")}</h2><span>${T2.L("바꾸면 바로 다시 걸러요", "Change one and the list updates")}</span></div>
<p class="jb-lab"><span>${T2.L("한국어 급수", "Korean level")}</span><b>${esc13(T2.topik(p.topik))}</b></p>${seg}
<dl class="jb-mine">${cell(T2.L("고교 성적", "Grades"), p.gradePct === null ? none : `${p.gradePct}%`)}${cell(T2.L("학력", "Education"), p.education ? T2.pair(EDU[p.education]) : none)}${cell(T2.L("준비한 돈", "Funds"), p.fundsWon === null ? none : T2.L("넣었어요", "Entered"))}</dl>
<button type="button" class="jb-more" data-action="nav" data-page="cond"><span>${allSet ? T2.L("성적 · 학력 · 준비한 돈 바꾸기", "Change grades, education, funds") : T2.L("성적 · 학력 · 준비한 돈 넣기", "Enter grades, education, funds")}</span>${NEXT2}</button></section>`;
}
function freshLine2(items, T2) {
  const f = freshText(items, T2.now);
  return f ? `<p class="sx-fine sx-fresh">${esc13(T2.pick(f))}</p>` : "";
}
function renderUniv(view) {
  const T2 = ctx4(view), profile2 = T2.profile, empty = isEmptyProfile(profile2);
  const f = STUDY_FILTERS.includes(view.filter) ? view.filter : "all";
  const rank = { open: 0, before: 1, unknown: 2, closed: 3 };
  const list = filterPrograms(profile2, f, T2.programs, T2.rules).map((p, i) => [rank[applyWindow(p, T2.now).state], i, p]).sort((x, y) => x[0] - y[0] || x[1] - y[1]).map((x) => x[2]);
  const chip = (id, label2) => `<button type="button" class="sx-chip" aria-pressed="${f === id}" data-action="studyFilter" data-id="${id}">${esc13(label2)}</button>`;
  const openGuide = !T2.allExample && !T2.anyPartner && T2.programs.length > 0;
  const kicker = openGuide ? `${T2.L("대학 공개 모집 요강", "Published admissions guides")} <span class="sx-tag wait">${T2.L("협력 대학 준비 중", "Partners coming soon")}</span>` : T2.anyPartner ? T2.L("협력 대학", "Partner universities") : `${T2.L("협력 대학", "Partner universities")} <span class="sx-tag wait">${T2.L("준비 중", "Coming soon")}</span>`;
  const leadText = T2.allExample ? T2.L("협력 대학은 준비 중이에요. 지금 보이는 과정은 화면을 미리 보이려고 넣은 예시이고, 실제 대학이 아니에요.", "Partner universities are being prepared. The programs below are examples to preview the screen, not real universities.") : openGuide ? T2.L("대학이 공개한 모집 요강에서 옮긴 정보예요. SYNK와 협약한 대학은 아직 없어요. 지원하기 전에 대학 원문을 꼭 확인하세요.", "This information is taken from each university’s published admissions guide. SYNK has no partner universities yet. Always check the university’s original guide before applying.") : "";
  const fresh = T2.allExample ? "" : freshLine2([...T2.programs.filter((p) => !p.example), ...T2.rules], T2);
  if (!T2.programs.length) {
    const head3 = `<header class="sx-head"><p class="sx-kicker">${kicker}</p><h1 class="sx-title page-title" tabindex="-1">${T2.L("내 조건으로 갈 수 있는 대학", "Schools that fit your conditions")}</h1>${leadText ? `<p class="sx-lead">${leadText}</p>` : ""}${fresh}</header>`;
    return `<div class="sx sx-wide">${head3}<section class="sx-card"><h2>${T2.L("협력 대학을 준비하고 있어요.", "Partner universities are being prepared.")}</h2><p>${T2.L("준비되면 여기에서 조건과 비용을 맞춰 볼 수 있어요.", "Once ready, you can compare conditions and costs here.")}</p></section></div>`;
  }
  const n = countFit(profile2, T2.programs, T2.rules);
  const card2 = (p) => {
    const m = matchProgram(profile2, p, T2.rules), on = profile2.compare.includes(p.id), full = profile2.compare.length >= MAX_COMPARE && !on;
    const conds = empty ? `<span class="jb-wait">${T2.L("내 조건을 넣으면 맞춰 봐요", "Enter your conditions to compare")}</span>` : `<span class="jb-conds">${m.items.map((i) => `<span class="jb-c is-${i.status}">${MARK[i.status]}${T2.pair(KEY_NAME[i.key])}<span class="sr-only"> ${T2.pair(STATUS[i.status])},</span></span>`).join(" ")} <span class="sr-only">${T2.L(`내 조건 4개 중 ${m.okCount}개 맞음.`, `${m.okCount} of 4 conditions met.`)}</span></span>`;
    return `<li class="jb-pg${empty ? "" : m.fits ? " is-ok" : " is-short"}"><button type="button" class="jb-pg-main" data-action="univOpen" data-id="${esc13(p.id)}"><span class="jb-tx"><b class="jb-nm">${esc13(T2.pick(p.name))}</b> <small>${exampleTag(p, T2)}${esc13(T2.pick(p.place))} · ${T2.pair(LEVEL[p.level])}${p.term ? ` · ${esc13(T2.pick(p.term))}` : ""}</small> ${conds} <span class="jb-facts"><span>${T2.L("원서", "Apply")} <b>${esc13(opens(p, T2))}</b><span class="sr-only">,</span></span> <span>${T2.L("필요한 한국어", "Korean needed")} <b>${needKorean(p, T2)}</b></span></span></span></button><button type="button" class="jb-cmp" aria-pressed="${on}" data-action="studyCompare" data-id="${esc13(p.id)}"${full ? " disabled" : ""}>${on ? T2.L("비교에 담음", "In compare") : T2.L("비교", "Compare")}<span class="sr-only"> ${esc13(T2.pick(p.name))}</span></button></li>`;
  };
  const group = (cls, title, items, hint = "") => `<h2 class="jb-sec"><span class="${cls}">${title}</span> <b>${T2.L(`${items.length}개`, String(items.length))}</b>${hint ? ` ${hint}` : ""}</h2><ul class="jb-list">${items.map(card2).join("")}</ul>`;
  let body;
  if (!list.length) {
    body = `<section class="jb-card"><h2 class="jb-empty">${f === "fit" && !readyToCount(profile2, T2.programs) ? T2.L(`${T2.needWord} 넣으면 맞는 과정만 골라 볼 수 있어요.`, `Enter ${T2.needWord} to filter by fit.`) : f === "fit" ? T2.L("지금 조건에 맞는 과정이 아직 없어요.", "Nothing fits your conditions yet.") : T2.L("이 갈래의 과정은 아직 없어요.", "No programs in this category yet.")}</h2><p class="jb-empty-p">${T2.L("전체 목록에서 과정을 열면 무엇이 모자란지 볼 수 있어요.", "Open a program in the full list to see what is missing.")}</p><div class="sx-row2"><button type="button" class="sx-btn2" data-action="nav" data-page="cond">${T2.L("내 조건 보기", "My conditions")}</button><button type="button" class="sx-btn2" data-action="studyFilter" data-id="all">${T2.L("전체 보기", "Show all")}</button></div></section>`;
  } else if (n === null) {
    body = group("", T2.allExample ? T2.L("예시 과정", "Example programs") : T2.L("과정", "Programs"), list);
  } else {
    const ok = list.filter((p) => matchProgram(profile2, p, T2.rules).fits), lack = list.filter((p) => !matchProgram(profile2, p, T2.rules).fits);
    let up = null;
    for (let t2 = (profile2.topik ?? 0) + 1; t2 <= 6 && !up; t2++) {
      const k = countFit(profile2, list, T2.rules, t2);
      if (k !== null && k > ok.length) up = { t: t2, more: k - ok.length };
    }
    const hint = up && lack.length ? `<small>${T2.L(`TOPIK ${up.t}급이면 <b>+${up.more}개</b>`, `TOPIK ${up.t}: <b>+${up.more}</b>`)}</small>` : "";
    const unchecked = ok.some((p) => matchProgram(profile2, p, T2.rules).items.some((i) => i.status === "check"));
    body = (ok.length ? group("is-ok", unchecked ? T2.L("넣은 조건에는 맞아요", "Fits what you entered") : T2.L("조건이 맞아요", "Fits your conditions"), ok) : "") + (lack.length ? group("is-short", T2.L("모자란 것이 있어요", "Something is missing"), lack, hint) : "");
  }
  const bar = profile2.compare.length >= 2 ? `<div class="sx-cmpbar"><button type="button" class="sx-cta butter" data-action="nav" data-page="univCompare">${T2.L(`${profile2.compare.length}곳 나란히 보기`, `Compare ${profile2.compare.length} side by side`)} ${GO5}</button></div>` : profile2.compare.length === 1 ? `<p class="sx-fine">${T2.L("한 곳을 더 담으면 나란히 볼 수 있어요.", "Add one more to compare side by side.")}</p>` : "";
  return `<div class="sx sx-wide jb jb-find">${findHero(T2, n, kicker)}
${leadText ? `<p class="jb-lead">${leadText}</p>` : ""}${fresh}
${condCard(T2)}
<div class="sx-chips" role="group" aria-label="${T2.L("거르기", "Filter")}">${chip("all", T2.L(`전체 ${T2.programs.length}`, `All ${T2.programs.length}`))}${chip("fit", T2.L("맞는 과정", "Fits me"))}${chip("language", T2.L("어학 과정", "Language"))}${chip("undergraduate", T2.L("학부", "Undergrad"))}</div>
${body}${bar}${promise2(T2)}</div>`;
}
function financeMore(i, T2, visa) {
  const waiver = announcedRules(T2.rules, "finance-waiver")[0];
  const enter = i.mine === null ? `<button type="button" class="sx-link" data-action="nav" data-page="cond">${T2.L("준비한 돈 넣기", "Enter my funds")}${NEXT2}</button>` : "";
  let note = "";
  if (i.rule && !i.firm) {
    note = `<p class="sx-note">${i.rule.stale ? T2.L("이 금액을 확인한 지 오래돼 다시 확인하고 있어요. 그래서 맞는지 판정하지 않았어요.", "This amount was checked a while ago and is being re-checked, so it is not judged here.") : T2.L(`이 금액은 ${i.rule.basis}에 시행된 기준이에요. 지금 쓰는 안내에서도 같은지 확인하고 있어서 맞는지 판정하지 않았어요.`, `This amount took effect on ${i.rule.basis}. We are confirming it against the current guide, so it is not judged here.`)}${i.mine !== null && i.gap > 0 ? ` ${T2.L(`이 기준으로는 ${T2.won(i.gap)}이 더 필요해요.`, `By this figure, ${T2.won(i.gap)} more would be needed.`)}` : ""}</p>`;
  } else if (i.status === "lack") note = `<p class="sx-note">${T2.L(`${T2.won(i.gap)}이 더 필요해요.`, `${T2.won(i.gap)} more is needed.`)}</p>`;
  const plan = waiver ? `<p class="sx-note plan"><b>${T2.L("계획 발표", "Announced plan")}</b> ${T2.L(`TOPIK ${waiver.topik}급이 있으면 이 증명을 면제하는 계획이 ${waiver.basis}에 발표됐어요. 시작하는 날은 아직 정해지지 않았어요.`, `A plan to waive this proof for TOPIK level ${waiver.topik} was announced on ${waiver.basis}. No start date has been set.`)} <a href="${esc13(waiver.source.url)}" target="_blank" rel="noopener noreferrer">${esc13(T2.pick(waiver.source.title))}${newTab4(T2)}</a></p>` : "";
  const proof = proofRule(T2.rules, visa);
  const how = proof ? `<p class="sx-note">${T2.L(`몽골에서 신청할 때는 본인이나 부모의 몽골 은행 잔고 증명서를 비자 신청일 기준 ${proof.issuedWithinDays}일 안에 발급받아 내고, 이 금액을 ${proof.heldDays}일 이상 유지해야 해요.`, `When applying in Mongolia, submit a balance certificate from your own or a parent’s Mongolian bank account issued within ${proof.issuedWithinDays} days of the visa application, and keep this amount for at least ${proof.heldDays} days.`)} <a href="${esc13(proof.source.url)}" target="_blank" rel="noopener noreferrer">${esc13(T2.pick(proof.source.title))}${newTab4(T2)}</a></p>` : "";
  return enter + note + (i.rule ? sourceLine(i.rule, T2) : "") + how + plan;
}
function renderUnivDetail(view) {
  const T2 = ctx4(view), profile2 = T2.profile, p = programById(T2.programs, view.programId);
  const back = `<button type="button" class="sx-back" data-action="nav" data-page="univ">${BACK8}${T2.L("대학", "Schools")}</button>`;
  if (!p) return `<div class="sx">${back}<h1 class="sx-title page-title" tabindex="-1">${T2.L("과정을 찾지 못했어요.", "Program not found.")}</h1></div>`;
  const m = matchProgram(profile2, p, T2.rules), c = programCost(profile2, p), on = profile2.compare.includes(p.id), full = profile2.compare.length >= MAX_COMPARE && !on;
  const items = m.items.map((i) => {
    let more = "";
    if (i.key === "finance") more = financeMore(i, T2, p.visa);
    else if (i.status === "check") more = `<button type="button" class="sx-link" data-action="nav" data-page="cond">${T2.L("내 조건에 넣기", "Enter it in my conditions")}${NEXT2}</button>`;
    else if (i.key === "topik" && i.status === "lack") more = `<p class="sx-note">${T2.L(`${i.gap}급을 더 올리면 맞아요.`, `${i.gap} more level${i.gap === 1 ? "" : "s"} to meet this.`)}</p>`;
    else if (i.key === "grade" && i.status === "lack") more = `<p class="sx-note">${T2.L(`${i.gap}%가 모자라요.`, `${i.gap}% short.`)}</p>`;
    return `<li><div class="sx-match-top"><b>${T2.pair(KEY_NAME[i.key])}</b>${tag(i.status, T2)}</div><dl class="sx-match-grid"><div><dt>${T2.L("필요한 것", "Needed")}</dt><dd>${esc13(needText(i, T2))}</dd></div><div><dt>${T2.L("내 것", "Mine")}</dt><dd>${esc13(mineText(i, T2))}</dd></div></dl>${more}</li>`;
  }).join("");
  const pct = Math.round(c.rate * 100);
  const schNote = c.scholarship ? c.stepTopik === 0 ? T2.L(`신입생 모두에게 주는 장학금 ${T2.won(c.scholarship)}을 뺀 값이에요.`, `After the ${T2.won(c.scholarship)} scholarship every freshman receives.`) : c.rate === null ? T2.L(`한국어 ${c.stepTopik}급 장학금 ${T2.won(c.scholarship)}을 뺀 값이에요.`, `After the ${T2.won(c.scholarship)} scholarship for TOPIK level ${c.stepTopik}.`) : T2.L(`한국어 ${c.stepTopik}급 장학금 ${pct}%를 뺀 값이에요.`, `After the ${pct}% scholarship for TOPIK level ${c.stepTopik}.`) : !p.scholarship.length ? T2.L("이 과정은 한국어 급수 장학금이 없어요.", "This program has no Korean-level scholarship.") : profile2.topik === null ? T2.L("한국어 급수를 넣으면 장학금을 빼서 보여 줘요.", "Enter your Korean level to subtract the scholarship.") : p.scholarshipNote ? T2.L("지금 급수로 정해진 장학금은 없어요. 아래 장학금 안내를 확인하세요.", "No fixed scholarship at your current level. See the scholarship note below.") : T2.L("지금 급수로는 장학금이 없어요.", "No scholarship at your current level.");
  const next = c.nextLevel ? `<section class="sx-card meadow"><p class="sx-k">${T2.L("급수를 올리면", "If you raise your level")}</p><h2>${T2.L(`${c.nextLevel.topik}급이면 ${c.missing.length ? "확인된 비용의 합이" : "내가 낼 돈이"} ${T2.won(c.nextLevel.total)}으로 줄어요.`, `At level ${c.nextLevel.topik}, ${c.missing.length ? "the confirmed costs drop" : "what you pay drops"} to ${T2.won(c.nextLevel.total)}.`)}</h2></section>` : "";
  const unknownCost = (key) => key === "dorm" ? T2.L("합계에 없음 · 아래 안내", "Not in total · see note") : T2.L("대학이 안내하지 않음", "Not stated by the university");
  const note = (o) => o ? `<p class="sx-note">${esc13(T2.pick(o))}</p>` : "";
  const small = (o) => o ? `<p class="sx-note is-small">${esc13(T2.pick(o))}</p>` : "";
  const missingNote = c.missing.length ? `<p class="sx-note">${T2.L(`합계에는 ${c.missing.length === 2 ? "기숙사비와 생활비가" : c.missing[0] === "dorm" ? "기숙사비가" : "생활비가"} 빠져 있어요.`, `The total does not include ${c.missing.map((k) => k === "dorm" ? "dormitory fees" : "living costs").join(" or ")}.`)}</p>` : "";
  const realSource = !p.example && p.source ? `<p class="sx-src"><b>${T2.L("출처", "Source")}</b> <a href="${esc13(p.source.url)}" target="_blank" rel="noopener noreferrer">${esc13(T2.pick(p.source.title))}${newTab4(T2)}</a> · ${T2.L("확인", "checked")} ${esc13(p.checkedAt)}</p>` : "";
  return `<div class="sx">${back}
<div class="sx-photo is-hero">${image(p)}<span class="sx-photo-top">${exampleTag(p, T2)}<span class="sx-tag white">${esc13(opensLong(p, T2))}</span></span><span class="sx-photo-body"><small>${esc13(T2.pick(p.place))} · ${T2.pair(LEVEL[p.level])} · ${esc13(T2.pick(p.majors))}${p.term ? ` · ${esc13(T2.pick(p.term))}` : ""}</small></span></div>
<h1 class="sx-title page-title" tabindex="-1">${esc13(T2.pick(p.name))}</h1>
${p.example ? `<p class="sx-lead">${T2.L("화면을 미리 보이려고 넣은 예시 과정이에요. 금액, 일정, 입학 조건은 실제 대학의 것이 아니에요.", "An example program to preview the screen. The amounts, dates and admission conditions are not from a real university.")}</p>` : `${p.partner ? "" : `<p class="sx-lead">${T2.L("대학이 공개한 모집 요강에서 옮긴 정보예요. SYNK와 협약한 대학은 아니에요. 지원하기 전에 원문을 꼭 확인하세요.", "Taken from the university’s published admissions guide. This is not a SYNK partner university. Check the original before applying.")}</p>`}${realSource}`}
${p.applyNote ? `<p class="sx-note is-box"><b>${T2.L("원서 접수", "Applications")}</b> ${esc13(T2.pick(p.applyNote))}</p>` : ""}${view.pathPick || ""}
<h2 class="sx-h">${T2.L("내 조건과 맞춰 보기", "Compare with my conditions")} ${meter(m, T2)}</h2><ul class="sx-match">${items}</ul>${note(p.requiresNote)}
<h2 class="sx-h">${T2.L("한 해에 드는 돈", "Cost for one year")} ${exampleTag(p, T2)}</h2>
<div class="sx-hero-num"><small>${costLabel(c, T2)}</small><b>${T2.won(c.total)}</b><small>${esc13(schNote)}</small></div>
<ul class="sx-money"><li><span>${p.level === "language" ? T2.L("수업료", "Tuition") : T2.L("등록금", "Tuition")}</span><span>${T2.won(c.tuition)}</span></li><li${c.dorm === null ? ' class="is-unknown"' : ""}><span>${T2.L("기숙사", "Dormitory")}${p.dormLabel && c.dorm !== null ? `<small>${esc13(T2.pick(p.dormLabel))}</small>` : ""}</span><span>${c.dorm === null ? unknownCost("dorm") : T2.won(c.dorm)}</span></li><li${c.living === null ? ' class="is-unknown"' : ""}><span>${T2.L("생활비", "Living costs")}</span><span>${c.living === null ? unknownCost("living") : T2.won(c.living)}</span></li>${c.scholarship ? `<li class="minus"><span>${T2.L("장학금", "Scholarship")}</span><span>− ${T2.won(c.scholarship)}</span></li>` : ""}</ul>${missingNote}${small(p.costsNote)}${small(p.scholarshipNote)}${next}
<div class="sx-row2"><button type="button" class="sx-btn2" data-action="nav" data-page="cond">${T2.L("내 조건 바꿔 보기", "Change my conditions")}</button><button type="button" class="sx-btn2" aria-pressed="${on}" data-action="studyCompare" data-id="${esc13(p.id)}"${full ? " disabled" : ""}>${on ? T2.L("비교에 담음", "In compare") : T2.L("비교에 담기", "Add to compare")}</button></div>
${profile2.compare.length >= 2 ? `<button type="button" class="sx-cta butter" data-action="nav" data-page="univCompare">${T2.L(`${profile2.compare.length}곳 나란히 보기`, `Compare ${profile2.compare.length} side by side`)} ${GO5}</button>` : ""}${promise2(T2)}</div>`;
}
function renderUnivCompare(view) {
  const T2 = ctx4(view), profile2 = T2.profile, list = profile2.compare.map((id) => programById(T2.programs, id)).filter(Boolean);
  const back = `<button type="button" class="sx-back" data-action="nav" data-page="univ">${BACK8}${T2.L("대학", "Schools")}</button>`;
  const title = `<h1 class="sx-title page-title" tabindex="-1">${T2.L("나란히 보기", "Side by side")}</h1>`;
  if (list.length < 2) return `<div class="sx">${back}${title}<section class="sx-card"><h2>${T2.L("두 곳 이상 담으면 나란히 볼 수 있어요.", "Add at least two programs to compare.")}</h2><button type="button" class="sx-cta" data-action="nav" data-page="univ">${T2.L("대학 보기", "Browse schools")} ${GO5}</button></section></div>`;
  const row2 = (h, fn) => `<tr><th scope="row">${h}</th>${list.map((p) => `<td>${fn(p)}</td>`).join("")}</tr>`;
  const anyMissing = list.some((p) => programCost(profile2, p).missing.length);
  const costsWord = anyMissing ? T2.L("확인된 비용의 합", "Confirmed costs") : T2.L("내가 낼 돈", "What you pay");
  return `<div class="sx sx-wide">${back}${title}
<div class="sx-cmp-wrap" role="region" tabindex="0" aria-label="${T2.L("나란히 보기 표", "Comparison table")}"><table class="sx-cmp" data-cols="${list.length}"><thead><tr><td></td>${list.map((p) => `<th scope="col"><button type="button" class="sx-cmp-head" data-action="univOpen" data-id="${esc13(p.id)}">${image(p)}<span>${esc13(T2.pick(p.name))}</span></button></th>`).join("")}</tr></thead><tbody>
${row2(T2.L("지역", "Region"), (p) => esc13(T2.pick(p.place)))}${row2(T2.L("과정", "Program"), (p) => T2.pair(LEVEL[p.level]))}${row2(T2.L("한 해 등록금 · 수업료", "Tuition per year"), (p) => T2.won(p.costs.tuition))}
${row2(T2.L("한 해 기숙사", "Dormitory per year"), (p) => p.costs.dorm === null ? `<span class="sx-cmp-miss">${T2.L("합계에 없음", "Not in total")}</span>` : `${T2.won(p.costs.dorm)}${p.dormLabel ? `<small>${esc13(T2.pick(p.dormLabel))}</small>` : ""}`)}
${row2(T2.L("지금 급수 장학금", "Scholarship at your level"), (p) => {
    const c = programCost(profile2, p);
    return c.scholarship ? `− ${T2.won(c.scholarship)}` : T2.L("없음", "None");
  })}
${row2(costsWord, (p) => {
    const c = programCost(profile2, p);
    return `<b>${T2.won(c.total)}</b>${c.missing.length ? `<small>${esc13(T2.L(`${c.missing.length === 2 ? "기숙사 · 생활비" : c.missing[0] === "dorm" ? "기숙사비" : "생활비"} 빠짐`, `excludes ${c.missing.map((k) => k === "dorm" ? "dormitory" : "living costs").join(" and ")}`))}</small>` : ""}`;
  })}${row2(T2.L("필요한 한국어", "Korean needed"), (p) => needKorean(p, T2))}
${row2(T2.L("필요한 성적", "Grades needed"), (p) => p.requires.gradePct ? `${p.requires.gradePct}%` : T2.L("조건 없음", "None"))}${row2(T2.L("잔고 증명", "Proof of funds"), (p) => {
    const i = matchProgram(profile2, p, T2.rules).items[3];
    return i.need === null ? T2.L("확인 필요", "To check") : T2.won(i.need);
  })}
${row2(T2.L("원서 접수", "Applications"), (p) => esc13(opens(p, T2)))}${row2(T2.L("내 조건", "My conditions"), (p) => {
    const m = matchProgram(profile2, p, T2.rules);
    return `${m.okCount} / 4${meter(m, T2)}`;
  })}
${row2(`<span class="sr-only">${T2.L("비교에서 빼기", "Remove from compare")}</span>`, (p) => `<button type="button" class="sx-link" data-action="studyCompare" data-id="${esc13(p.id)}">${T2.L("빼기", "Remove")}<span class="sr-only"> ${esc13(T2.pick(p.name))}</span></button>`)}</tbody></table></div>
<p class="sx-fine">${anyMissing ? T2.L("「확인된 비용의 합」은 한 해 금액을 알 수 있는 비용만 더하고 지금 급수의 장학금을 뺀 값이에요. 빠진 비용이 과정마다 달라서, 합계만 보지 말고 칸마다 견주어 보세요.", "“Confirmed costs” adds only the yearly costs that are known and subtracts the scholarship at your current level. Missing costs differ by program, so compare row by row rather than by the total alone.") : T2.L("「내가 낼 돈」은 지금 내 한국어 급수의 장학금을 뺀 값이에요.", "“What you pay” subtracts the scholarship for your current Korean level.")}${list.some((p) => p.example) ? ` ${T2.L("예시 과정의 금액은 실제 대학의 것이 아니에요.", "Amounts for example programs are not from a real university.")}` : ""}</p>${promise2(T2)}</div>`;
}
function condHint(lang, key, error) {
  const en = lang === "en", max = key === "gradePct" ? GRADE_MAX : FUNDS_MAX_MAN;
  if (error) return en ? `Enter a whole number from 0 to ${max.toLocaleString("en-US")}.` : `0부터 ${max.toLocaleString("ko-KR")}까지 소수점 없는 숫자로 적어 주세요.`;
  if (key === "gradePct") return en ? "Your average on a 100-point scale, rounded. Example: 82" : "100점 만점으로 바꾼 평균을 반올림해 적어요. 예: 82";
  return en ? "Money you can show as a bank balance, in units of ₩10,000. Example: 1600" : "잔고 증명에 쓸 수 있는 돈을 만 원 단위로 적어요. 예: 1600";
}
function renderCondResult(view) {
  const T2 = ctx4(view), profile2 = T2.profile;
  const n = countFit(profile2, T2.programs, T2.rules), r = routes(profile2, T2.programs, T2.rules, T2.now);
  let up = null;
  if (n !== null) for (let t2 = profile2.topik + 1; t2 <= 6 && !up; t2++) {
    const k = countFit(profile2, T2.programs, T2.rules, t2);
    if (k > n) up = { t: t2, k };
  }
  const lead = n === null ? "" : up ? T2.allExample ? T2.L(`${up.t}급이면 예시 과정 ${up.k}개가 맞아요.`, `With level ${up.t}, ${up.k} example programs fit.`) : T2.L(`${up.t}급을 따면 ${up.k}개 과정으로 늘어요.`, `With level ${up.t} it becomes ${up.k} programs.`) : n === 0 ? T2.L("모자란 조건은 과정마다 달라요. 대학을 열어 무엇이 모자란지 확인하세요.", "What is missing differs by program. Open a school to see it.") : T2.L("과정을 열면 조건 넷을 하나씩 맞춰 볼 수 있어요.", "Open a program to check all four conditions one by one.");
  const top = n === null ? `<section class="sx-card lapis jb-count"><h2>${T2.L(`${T2.needWord} 넣으면 맞는 과정을 세어 줘요.`, `Enter ${T2.needWord} to count the programs that fit.`)}</h2>${T2.needs.length === 2 ? `<p>${T2.L("둘 중 하나라도 비어 있으면 세지 않아요.", "Nothing is counted while either one is empty.")}</p>` : ""}<button type="button" class="sx-cta" data-action="nav" data-page="univ">${T2.L("대학 보기", "Browse schools")} ${GO5}</button></section>` : `<section class="sx-card lapis jb-count"><p class="sx-k">${T2.L("지금 조건으로", "With your conditions now")}</p><p class="sx-big"><b>${n}</b><span>${esc13(T2.fitText(n))}</span></p>${uncheckedNote(T2) ? `<p>${esc13(uncheckedNote(T2))}</p>` : ""}<p>${esc13(lead)}</p><button type="button" class="sx-cta" data-action="nav" data-page="univ">${T2.L("대학 보기", "Browse schools")} ${GO5}</button></section>`;
  const route = (title, x, visa, body) => {
    const st = x.status === "none" ? "" : x.status === "ok" ? `<span class="sx-tag is-ok">${T2.L("조건 맞음", "Fits")}</span>` : tag(x.status, T2);
    return `<section class="sx-card line"><div class="sx-match-top"><h3>${esc13(title)}</h3>${st}</div><p>${esc13(body)}</p><p class="sx-src"><b>${T2.L("비자", "Visa")}</b> ${esc13(visa)}</p></section>`;
  };
  const unit = (c) => T2.allExample ? T2.L(`${c}개(예시)`, `${c} example program${c === 1 ? "" : "s"}`) : T2.L(`${c}개`, `${c} program${c === 1 ? "" : "s"}`);
  const none = T2.L("준비된 과정이 아직 없어요.", "No programs are ready yet.");
  const openText = (x) => x.open === x.count ? "" : x.open ? T2.L(` 그 가운데 지금 접수 중이거나 곧 접수가 열리는 곳은 ${x.open}개예요.`, ` ${x.open} of them ${x.open === 1 ? "is" : "are"} open now or opening soon.`) : T2.L(" 다만 지금은 모두 이번 접수가 끝났어요.", " However, applications for all of them have closed for now.");
  const lackText = (x, kind) => x.academic > 0 ? T2.L("성적과 한국어가 맞는 과정은 있지만 학력이나 준비한 돈이 모자라요. 과정을 열어 무엇이 모자란지 확인하세요.", "Some programs fit your grades and Korean, but your education or funds fall short. Open a program to see what is missing.") : x.topikGap ? T2.L(`가장 낮은 곳이 TOPIK ${x.lowestTopik}급을 요구해요. ${x.topikGap}급을 더 올리면 열려요.`, `The lowest requirement is TOPIK level ${x.lowestTopik}. ${x.topikGap} more level${x.topikGap === 1 ? "" : "s"} opens it.`) : kind === "language" ? T2.L("성적 조건이 맞는 어학 과정이 없어요.", "No language program matches your grades.") : T2.L("성적 조건이 맞는 학부 과정이 없어요.", "No undergraduate program matches your grades.");
  const checkText = T2.L(`${T2.needWord} 넣으면 맞는 과정을 알려 줘요.`, `Enter ${T2.needWord} to see which programs fit.`);
  const directBody = r.direct.status === "none" ? none : r.direct.status === "ok" ? T2.L(`조건이 맞는 학부 과정이 ${unit(r.direct.count)} 있어요.`, `${unit(r.direct.count)} for undergraduate study ${r.direct.count === 1 ? "fits" : "fit"} your conditions.`) + openText(r.direct) : r.direct.status === "check" ? checkText : lackText(r.direct, "undergraduate");
  const langBody = r.languageFirst.status === "none" ? none : r.languageFirst.status === "ok" ? T2.L(`한국에서 한국어를 먼저 배운 뒤 학부에 들어가요. 조건이 맞는 어학 과정이 ${unit(r.languageFirst.count)} 있어요.`, `Learn Korean in Korea first, then enter an undergraduate program. ${unit(r.languageFirst.count)} for language study ${r.languageFirst.count === 1 ? "fits" : "fit"} your conditions.`) + openText(r.languageFirst) : r.languageFirst.status === "check" ? T2.L(`한국어 성적이 없어도 지원할 수 있는 과정이 많아요. ${checkText}`, `Many programs accept you without a Korean score. ${checkText}`) : lackText(r.languageFirst, "language");
  return `${top}
<h2 class="sx-h">${T2.L("갈 수 있는 길", "Routes you can take")}</h2>
${route(T2.L("어학 과정 먼저, 그다음 학부", "Language program first, then undergraduate"), r.languageFirst, T2.L("어학연수(D-4) → 유학(D-2)", "Language training (D-4) → Study (D-2)"), langBody)}
${route(T2.L("바로 학부 입학", "Straight into undergraduate"), r.direct, T2.L("유학(D-2)", "Study (D-2)"), directBody)}
${isEmptyProfile(profile2) ? "" : `<p class="sx-fine"><button type="button" class="sx-link" data-action="studyClear">${T2.L("조건 모두 지우기", "Clear all conditions")}</button></p>`}`;
}
function renderCond(view) {
  const T2 = ctx4(view), profile2 = T2.profile, { persisted = true, text: text2 = {}, errors = {}, store = "tab", storeNote: storeNote2 = "" } = view;
  const seg = (key, options, label2) => `<div class="sx-seg${options.length > 4 ? " is-many" : ""}" role="group" aria-label="${esc13(label2)}">${options.map(([v, l]) => `<button type="button" aria-pressed="${profile2[key] === v}" data-action="studySet" data-key="${key}" data-id="${esc13(v)}">${esc13(l)}</button>`).join("")}</div>`;
  const field2 = (id, key, label2, unit, value2) => `<div class="sx-field"><label for="${id}">${esc13(label2)}</label><div class="sx-input"><input id="${id}" type="text" inputmode="numeric" autocomplete="off" maxlength="7" data-action="studyInput" data-key="${key}" value="${esc13(value2)}" aria-describedby="${id}-hint"${errors[key] ? ' aria-invalid="true"' : ""}><span aria-hidden="true">${esc13(unit)}</span></div><p class="sx-hint${errors[key] ? " is-error" : ""}" id="${id}-hint">${esc13(condHint(view.lang, key, !!errors[key]))}</p></div>`;
  const gradeText = text2.gradePct ?? (profile2.gradePct === null ? "" : String(profile2.gradePct));
  const fundsText = text2.fundsWon ?? (profile2.fundsWon === null ? "" : String(Math.round(profile2.fundsWon / 1e4)));
  return `<div class="sx jb jb-condpage"><button type="button" class="sx-back" data-action="nav" data-page="univ">${BACK8}${T2.L("대학", "Schools")}</button>
<header class="sx-head"><h1 class="sx-title page-title" tabindex="-1">${T2.L("내 조건", "My conditions")}</h1><p class="sx-lead">${T2.L("넣거나 바꾸면 갈 수 있는 길과 맞는 과정이 바로 따라 바뀌어요.", "Enter or change a value and the routes and matches update right away.")}</p></header>
${(store === "blocked" || store === "wait") && storeNote2 ? `<p class="sx-store is-warn" role="status">${esc13(storeNote2)}</p>` : store === "account" ? `<p class="sx-store" role="status">${T2.L("이 조건은 계정에 저장돼요. 다른 기기에서도 보이고, 내 정보에서 지울 수 있어요.", "These conditions are saved to your account. You can see them on other devices and delete them on the Profile page.")}</p>` : `<p class="sx-store${persisted ? "" : " is-warn"}" role="status">${persisted ? T2.L("이 조건은 이 탭에만 저장돼요. 계정에는 저장되지 않고, 탭을 닫거나 로그아웃하면 사라져요.", "These conditions are kept in this tab only. They are not saved to your account and disappear when you close the tab or sign out.") : T2.L("이 브라우저에서는 저장할 수 없어서 지금 화면에서만 기억해요. 새로 고치면 사라져요.", "This browser cannot store them, so they are remembered on this screen only and are lost on reload.")}</p>`}
<div class="sx-field"><span class="sx-label">${T2.L("한국어", "Korean")} <b>${esc13(T2.topik(profile2.topik))}</b></span>${seg("topik", [[0, T2.L("없음", "None")], ...[1, 2, 3, 4, 5, 6].map((v) => [v, T2.L(`${v}급`, `L${v}`)])], T2.L("한국어 급수(TOPIK)", "Korean level (TOPIK)"))}</div>
<div class="sx-field"><span class="sx-label">${T2.L("학력", "Education")} <b>${esc13(profile2.education ? T2.pair(EDU[profile2.education]) : T2.L("아직 안 넣음", "Not entered"))}</b></span>${seg("education", Object.keys(EDU).map((k) => [k, T2.pair(EDU[k])]), T2.L("학력", "Education"))}</div>
${field2("sx-grade", "gradePct", T2.L("고등학교 성적 평균", "High school grade average"), "%", gradeText)}
${field2("sx-funds", "fundsWon", T2.L("준비한 돈", "Funds prepared"), T2.L("만 원", "× ₩10,000"), fundsText)}
<p class="sx-fine">${T2.L("누른 칸을 한 번 더 누르면 「아직 안 넣음」으로 돌아가요.", "Press a selected option again to clear it.")}</p>
<div id="sx-cond-result">${renderCondResult(view)}</div>
${promise2(T2)}</div>`;
}

// experiences/path-app/app.mjs
var root = document.getElementById("app");
var announcer = document.getElementById("announcer");
var DICT = {
  langLabel: ["언어", "Language"],
  navLabel: ["주요 메뉴", "Main menu"],
  today: ["오늘", "Today"],
  channels: ["채널", "News"],
  univ: ["대학", "Schools"],
  explore: ["찾기", "Explore"],
  prepare: ["준비", "Prepare"],
  help: ["도움", "Help"],
  profile: ["나", "Me"],
  signIn: ["가입 · 로그인", "Sign in"],
  myAccount: ["내 계정", "My account"],
  q1: ["지금, 어떤 준비를 하고 있나요?", "What are you preparing for right now?"],
  obT1: ["한국에서 쓸", "Pick the first card"],
  obT2: ["첫 카드를 고르세요.", "you’ll carry in Korea."],
  obLead: ["지금, 어떤 준비를 하고 있나요? 맞는 카드를 고르면 첫 화면이 그 준비에 맞춰져요.", "What are you preparing for right now? Pick a card and your first screen will match it."],
  startCard: ["이 카드로 시작", "Start with this card"],
  browse: ["둘러보기만 할게요", "Just browse for now"],
  obFine: ["고른 카드는 나중에 바꿀 수 있어요.", "You can change your card later."],
  fineTune: ["조금 더 맞추기", "Fine-tune"],
  obHint: ["카드를 누르면 앞으로 나와요.", "Tap a card to bring it forward."],
  picked: ["고른 카드", "Your card"],
  step2: ["선택 · 조금 더 맞추기", "Optional · Fine-tune"],
  next: ["다음", "Next"],
  skip: ["건너뛰기", "Skip"],
  back: ["이전", "Back"],
  cancel: ["취소", "Cancel"],
  start: ["이 카드로 시작", "Start with this card"],
  save: ["저장", "Save"],
  q2: ["조금 더 알려 주세요.", "Tell us a little more."],
  q2lead: ["모두 선택 사항이에요.", "Everything here is optional."],
  interests: ["관심 있는 것", "Interests"],
  secondary: ["함께 보고 싶은 목표", "Other goals to follow"],
  location: ["지금 있는 곳", "Where you are now"],
  locHint: ["카드에 맞춰 미리 골라 두었어요. 바꿀 수 있어요.", "Pre-selected from your card. You can change it."],
  abroad: ["해외", "Abroad"],
  korea: ["한국", "Korea"],
  unknown: ["정하지 않음", "Not decided"],
  myCard: ["내 카드", "Your card"],
  changeCard: ["카드 바꾸기", "Change card"],
  pickCard: ["카드 고르기", "Pick a card"],
  nextStep: ["다음 한 걸음", "Next step"],
  hNone1: ["오늘은 여기부터예요.", "Start here today."],
  hNone2: ["기회를 둘러보고 하나를 골라요.", "Browse and pick one to prepare."],
  hDraft1: ["첫 도장을 받았어요.", "You got your first stamp."],
  hDraft2: ["이제 자료를 준비할 차례예요.", "Now it’s time to prepare your materials."],
  hDone1: ["도장 세 개를 모두 받았어요.", "All three stamps collected."],
  hDone2: ["이제 공식 창구에 낼 차례예요.", "Now it’s time to submit through the official channel."],
  doneNext: ["다른 기회도 하나 더 준비해 볼까요?", "Prepare for one more opportunity?"],
  nT1: ["어디서부터 시작할까요?", "Where would you like to start?"],
  nT2: ["하나를 고르면 맞는 예시가 열려요.", "Pick one to open matching examples."],
  stampsLabel: ["준비의 세 칸", "Three steps"],
  sDone: ["마침", "Done"],
  sNow: ["지금", "Now"],
  sNext: ["다음", "Next"],
  j1: ["기회 찾기", "Find opportunities"],
  j2: ["자료 준비", "Prepare materials"],
  j3: ["직접 확인", "Check it yourself"],
  n1: ["실제 정보와 연습용 예시를 구분해 둘러봐요.", "Browse real information and practice examples, clearly labeled."],
  n2: ["내 말로 답변 초안을 적어 두어요.", "Draft your answers in your own words."],
  n3: ["내가 확인하고, 실제 제출은 공식 경로로 해요.", "Review it yourself; submit only through official channels."],
  resume: ["이어서 쓰기", "Continue writing"],
  resumeS: ["작성 중 · 아직 확인하지 않았어요", "Drafting · not reviewed yet"],
  viewPrep: ["내 준비 보기", "View my preparation"],
  homeOpps: ["연습 예시", "Practice examples"],
  demoSub: ["실제 기관이나 공고가 아니에요", "Not real institutions or postings"],
  offSub: ["새 탭에서 열려요", "Opens in a new tab"],
  jobsOff: ["채용 공고 연결을 준비하고 있어요. 지금 공고는 공식 사이트에서 확인해 주세요.", "We are preparing to connect job listings. For current openings, please check the official sites."],
  demoNote: ["연습용 예시예요. 실제 기관이나 공고가 아니니, 실제 정보는 공식 안내에서 확인하세요.", "Practice examples only, not real institutions or postings. Check official sources for real details."],
  tools: ["SYNK의 다른 체험", "Other SYNK experiences"],
  official: ["공식 안내", "Official links"],
  officialBadge: ["공식", "Official"],
  demo: ["예시", "Example"],
  checked: ["확인일", "Checked"],
  openNew: ["새 탭에서 열기", "opens in new tab"],
  exploreTitle: ["기회 둘러보기", "Explore opportunities"],
  exploreT2: ["공고와 연습 예시를 구분해서 봐요.", "Real postings and practice examples, kept apart."],
  all: ["전체", "All"],
  filter: ["목표로 거르기", "Filter by goal"],
  practice: ["연습 예시", "Practice examples"],
  details: ["자세히", "Details"],
  compareAdd: ["비교에 담기", "Add to compare"],
  compareOn: ["비교 중", "Comparing"],
  compareTitle: ["비교", "Comparison"],
  compareMax: ["최대 3개까지 비교할 수 있어요.", "You can compare up to 3."],
  clearCompare: ["비교 비우기", "Clear comparison"],
  requirements: ["준비할 내용", "What to prepare"],
  prepareThis: ["이것 준비하기", "Prepare for this"],
  backList: ["목록으로", "Back to list"],
  prepareTitle: ["내 준비", "My preparation"],
  prepareT2: ["쓰던 준비를 이어서 해요.", "Pick up where you left off."],
  noTasks: ["아직 시작한 준비가 없어요. 찾기에서 하나를 골라 보세요.", "No preparation yet. Pick one in Explore."],
  open: ["열기", "Open"],
  draft: ["작성 중", "Drafting"],
  done: ["준비 완료 · 미제출", "Ready · Not submitted"],
  source: ["출처", "Source"],
  srcK: ["지금 쓰는 준비", "Now writing"],
  srcNote: ["연습용 예시예요. 실제 기관이나 공고가 아니에요.", "A practice example, not a real institution or posting."],
  liveNote: ["공식 채용 공고에서 가져왔어요. 조건은 원문에서 확인하세요.", "From an official job posting. Check the original for conditions."],
  reopen: ["다시 보기", "View again"],
  edEyebrow: ["자료 준비", "Prepare"],
  backPrep: ["내 준비", "My preparation"],
  body: ["내 답변", "Your answer"],
  savedGuest: ["이 탭에만 저장돼요", "Stored only in this tab"],
  savedAccount: ["계정과 동기화돼요", "Syncs with your account"],
  sealSlot: ["확인", "Check"],
  confirmNote: ["준비 완료는 제출이 아니에요. 아무 곳에도 보내지 않아요.", "Ready is not a submission. Nothing is sent anywhere."],
  confirmCheck: ["내용을 직접 확인했고 실제 제출은 공식 경로로 한다는 것을 이해했어요", "I reviewed this myself and understand real submission happens through official channels"],
  confirm: ["준비 완료로 표시", "Mark as ready"],
  needBody: ["내용을 먼저 적어 주세요.", "Please write something first."],
  needCheck: ["확인 칸에 표시해 주세요.", "Please tick the confirmation box."],
  confirmed: ["준비 완료로 표시했어요. 아무 곳에도 제출되지 않았어요.", "Marked as ready. Nothing was submitted anywhere."],
  nextAction: ["다음 준비로", "Go to next task"],
  exploreMore: ["다른 기회 보기", "See other opportunities"],
  editInvalid: ["내용이 바뀌어 다시 확인이 필요해요.", "Content changed; please confirm again."],
  result: ["정리된 내용", "Your summary"],
  missing: ["찾을 수 없는 항목이에요.", "Item not found."],
  helpTitle: ["도움 받기", "Get help"],
  helpT2: ["물어볼 것을 정리해요.", "Draft what to ask."],
  helpLead: ["공식 기관에 물어볼 질문을 정리해요. 답을 대신 판단하지 않아요.", "Draft a question for official sources. PATH does not judge answers."],
  topic: ["주제", "Topic"],
  general: ["일반 체류 안내", "General stay info"],
  template: ["질문 틀", "Question template"],
  copy: ["복사하기", "Copy"],
  copied: ["복사했어요.", "Copied."],
  copyFail: ["복사하지 못했어요. 아래 글을 직접 선택해 복사하세요.", "Copy failed. Select the text below and copy it manually."],
  profileTitle: ["내 정보", "Profile"],
  profileT2: ["계정 · 카드 · 언어 · 저장", "Account, card, language and storage"],
  goal: ["내 카드", "Your card"],
  none: ["고르지 않음", "Not selected"],
  lang: ["언어", "Language"],
  changeGoal: ["카드 바꾸기", "Change card"],
  storage: ["저장 방식", "Storage"],
  storageText: ["로그인하지 않으면 작성 내용은 이 탭에만 저장돼요. 로그인하면 이 탭의 자료를 계정으로 가져올지, 계정에 저장된 자료를 쓸지 고를 수 있어요. 공용 기기라면 사용 후 데이터를 지워 주세요.", "Without signing in, drafts are saved only in this tab. When you sign in, you can choose to import this tab’s data into your account or use the data saved in your account. On a shared device, clear the data when you are done."],
  deleteFail: ["저장된 데이터를 지우지 못했어요. 지금 상태는 그대로 두었어요.", "Could not delete saved data. Your current state was kept as is."],
  clear: ["이 탭의 PATH 데이터 지우기", "Clear PATH data in this tab"],
  clearAsk: ["이 탭에 저장된 PATH 데이터를 지울까요?", "Clear PATH data saved in this tab?"],
  cleared: ["지웠어요.", "Cleared."],
  blocked: ["저장된 데이터를 읽을 수 없어 저장을 멈췄어요. 원본은 그대로 두었고 지금 화면은 메모리로만 동작해요.", "Saved data could not be read, so saving is paused. The original is untouched; this screen runs in memory only."],
  reset: ["저장 데이터 초기화", "Reset saved data"],
  resetAsk: ["읽을 수 없는 저장 데이터를 지우고 새로 시작할까요?", "Delete unreadable saved data and start fresh?"],
  storeFail: ["이 탭에 저장하지 못했어요. 작성 내용은 화면에 남아 있어요.", "Could not save in this tab. Your text stays on screen."],
  pageAnn: ["페이지", "page"],
  datesStore: ["「다가오는 날」은 계정에 저장되지 않고 이 탭에만 있어요. 탭을 닫거나 로그아웃하면 사라져요.", "“Coming up” dates are not saved to your account; they stay in this tab only and disappear when you close the tab or sign out."],
  studyStore: ["「내 조건」(한국어 · 성적 · 준비한 돈)과 「다가오는 날」은 계정에 저장되지 않고 이 탭에만 있어요. 탭을 닫거나 로그아웃하면 사라져요.", "“My conditions” (Korean level, grades, funds) and “Coming up” dates are not saved to your account; they stay in this tab only and disappear when you close the tab or sign out."],
  settleStore: ["「내 날짜」(체류 기간 · TOPIK 유효기간 · 시간제 취업 시간 · 할 일)는 계정에 저장되지 않고 이 탭에만 있어요. 탭을 닫거나 로그아웃하면 사라져요.", "“My dates” (period of stay, TOPIK validity, part-time hours, tasks) are not saved to your account; they stay in this tab only and disappear when you close the tab or sign out."],
  toolsLead: ["공식 안내와 별개인 SYNK 페이지예요. 새 탭에서 열리고 PATH 저장 내용과 분리돼요.", "Separate SYNK pages, not official sources. They open in a new tab, apart from PATH data."]
};
var t = (k) => (DICT[k] || [k, k])[state.lang === "en" ? 1 : 0];
var pick = (o) => o ? o[state.lang] ?? o.ko : "";
var esc14 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
var goalById = (id) => GOALS.find((g) => g.id === id);
var oppById = (id) => {
  const demo = OPPORTUNITIES.find((o) => o.id === id);
  if (demo) return demo;
  const saved = (session.document()?.savedJobs || []).find((j) => j.id === id);
  return saved ? jobOpportunity(saved) : void 0;
};
var say = (m) => {
  announcer.textContent = "";
  setTimeout(() => {
    announcer.textContent = m;
  }, 30);
};
var RM = typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;
var MOTION = typeof requestAnimationFrame === "function" && !(RM && RM.matches);
var bodies = /* @__PURE__ */ new Map();
var raf = 0;
var lastTs = 0;
function sway() {
  if (!MOTION) return;
  for (const el of [...bodies.keys()]) if (!root.contains(el)) bodies.delete(el);
  root.querySelectorAll(".hang").forEach((el) => {
    if (!bodies.has(el)) bodies.set(el, { a: (Math.random() - 0.5) * 4, v: 0, amp: 0.8, ph: Math.random() * 6.283 });
  });
  if (bodies.size && !raf) {
    lastTs = 0;
    raf = requestAnimationFrame(tick);
  }
}
function tick(ts) {
  const dt = Math.min(0.034, lastTs ? (ts - lastTs) / 1e3 : 0.016);
  lastTs = ts;
  for (const [el, b] of bodies) {
    const target = b.amp * Math.sin(ts / 1e3 * 1.3 + b.ph);
    b.v += (-36 * (b.a - target) - 2.4 * b.v) * dt;
    b.a += b.v * dt;
    el.style.setProperty("--a", `${b.a.toFixed(3)}deg`);
    el.style.setProperty("--shx", `${(12 + b.a * 1.8).toFixed(1)}px`);
  }
  raf = bodies.size ? requestAnimationFrame(tick) : 0;
}
var kick = (goal, v) => {
  if (MOTION) {
    for (const [el, b] of bodies) if (el.dataset.goal === goal) b.v += v;
  }
};
var state;
var blocked = false;
var storageError = false;
var localMutation = false;
var hadDoc = false;
var activeOwner = null;
var wasOnboarded = false;
var composingEl = null;
var composingOwner = null;
var deferredRender = false;
var deferredFocus = false;
var compTimer = null;
var pendingBackup = null;
function cancelComposition() {
  composingEl = null;
  composingOwner = null;
  deferredRender = false;
  deferredFocus = false;
  if (compTimer) {
    clearTimeout(compTimer);
    compTimer = null;
  }
}
var ownerKey = () => {
  const st = session.status();
  return `${st.mode ?? ""}:${st.accountId ?? ""}`;
};
var ownerAccount = (key) => {
  const s = String(key ?? "");
  return s.slice(s.indexOf(":") + 1);
};
function resetForDoc(doc2) {
  cancelComposition();
  pendingBackup = null;
  S.workHours = {};
  resetPathDraft(null);
  S.tr = null;
  S.dc = null;
  S.taskId = null;
  S.oppId = null;
  S.compare = [];
  S.step = 1;
  S.error = null;
  S.draft = newDraft();
  S.filter = state.primaryGoal || "all";
  S.help = state.primaryGoal || "study";
  if (!doc2?.state) S.page = "profile";
  else if (!state.onboarded) S.page = session.status().canImportGuest ? "profile" : "onboard";
  else S.page = "today";
}
var PUBLIC_WEB = (() => {
  try {
    return document.querySelector?.('meta[name="synk-path-runtime"]')?.getAttribute("content") === "public-web";
  } catch {
    return false;
  }
})();
var STUDY_PROGRAMS = programsFor(PROGRAMS, PUBLIC_WEB);
var STUDY_ON = STUDY_PROGRAMS.length > 0;
var STUDY_IDS = STUDY_PROGRAMS.map((p) => p.id);
var CHANNEL_POSTS = allPosts(STUDY_PROGRAMS);
var CHANNEL_ON = POSTS.length > 0;
var study = createProfileStore((() => {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
})());
var studySettled = false;
var studyOwnerNow = () => session.status().accountId || GUEST_OWNER;
function syncStudyOwner() {
  const now = studyOwnerNow(), saved = study.owner();
  if (saved === now) return false;
  if (saved === GUEST_OWNER) {
    study.setOwner(now);
    return false;
  }
  if (now === GUEST_OWNER && !studySettled) return false;
  study.clear();
  if (now !== GUEST_OWNER) study.setOwner(now);
  S.studyText = {};
  S.studyErrors = {};
  S.univId = null;
  S.univFilter = "all";
  return true;
}
var CONSENT_SEEN_KEY = "synk-path-study-consent-seen";
var tabStorage = () => {
  try {
    return sessionStorage;
  } catch {
    return null;
  }
};
var seenGet = () => {
  try {
    return tabStorage()?.getItem(CONSENT_SEEN_KEY) || null;
  } catch {
    return null;
  }
};
var seenSet = (id) => {
  try {
    if (id) tabStorage()?.setItem(CONSENT_SEEN_KEY, id);
    else tabStorage()?.removeItem(CONSENT_SEEN_KEY);
  } catch {
  }
};
var CONSENT_REFUSED_KEY = "synk-path-study-consent-refused";
var refusedGet = () => {
  try {
    return tabStorage()?.getItem(CONSENT_REFUSED_KEY) || null;
  } catch {
    return null;
  }
};
var refusedSet = (id) => {
  try {
    if (id) tabStorage()?.setItem(CONSENT_REFUSED_KEY, id);
    else tabStorage()?.removeItem(CONSENT_REFUSED_KEY);
  } catch {
  }
};
var studyAcctId = null;
var studyCompared = null;
var studyGone = false;
var studyAcct = createStudyAccount({ request: (op, v) => session.studyRequest(op, v), storage: tabStorage(), onChange: (sn) => {
  if (!studyAcctId) return;
  if (sn?.deletedElsewhere && !studyGone) {
    S.flash = null;
    S.consentAsk = false;
    S.consentRefused = true;
    refusedSet(studyAcctId);
    const op = studyAcct.takeOrphan();
    if (op && session.status().accountId === studyAcctId) {
      const base = tabStudyProfile();
      if (study.owner() !== studyAcctId) {
        study.clear();
        study.setOwner(studyAcctId);
      }
      try {
        study.set(op(base));
      } catch {
      }
    }
  }
  studyGone = !!sn?.deletedElsewhere;
  if (sn?.phase === "none") {
    if (seenGet() === studyAcctId) seenSet(null);
    studyCompared = null;
    S.studyChoice = false;
  }
  if (sn?.phase === "choose") seenSet(studyAcctId);
  if (sn?.phase === "consented" && studyCompared !== studyAcctId && !S.consentBusy) settleStudy(sn);
  render(false);
} });
function settleStudy(sn) {
  studyCompared = studyAcctId;
  seenSet(studyAcctId);
  const tabP = tabStudyProfile();
  if (hasStudyData(tabP)) {
    if (sameStudy(tabP, sn.profile)) {
      study.clear();
      study.setOwner(studyAcctId);
    } else S.studyChoice = true;
  }
}
try {
  globalThis.addEventListener?.("online", () => {
    if (studyAcctId && studyAcct.snapshot().pending) void studyAcct.retry();
  });
} catch {
}
var STUDY_SCALARS = ["topik", "gradePct", "fundsWon", "education", "target"];
var STUDY_LISTS = { compare: (x) => x, channelsOff: (x) => x, dates: (x) => x.id, docs: (x) => x.id };
var hasStudyData = (p) => STUDY_SCALARS.some((k) => p[k] !== null && p[k] !== void 0) || Object.keys(STUDY_LISTS).some((k) => (p[k] || []).length > 0);
var sameStudy = (a, b) => JSON.stringify(normalizeProfile({ ...a, v: 1 })) === JSON.stringify(normalizeProfile({ ...b, v: 1 }));
function studyDiff(before, after) {
  return (base) => {
    const out = { ...base };
    for (const k of STUDY_SCALARS) if (before[k] !== after[k]) out[k] = after[k];
    for (const [k, id] of Object.entries(STUDY_LISTS)) {
      const b = new Map((before[k] || []).map((x) => [id(x), x])), a = new Map((after[k] || []).map((x) => [id(x), x]));
      let list = (base[k] || []).filter((x) => !(b.has(id(x)) && !a.has(id(x))));
      for (const [key, v] of a) if (!b.has(key) || JSON.stringify(b.get(key)) !== JSON.stringify(v)) {
        const i = list.findIndex((y) => id(y) === key);
        if (i >= 0) list[i] = v;
        else list.push(v);
      }
      out[k] = list;
    }
    return normalizeProfile({ ...out, v: 1 });
  };
}
function tabStudyProfile() {
  const o = study.owner();
  return o === GUEST_OWNER || o === studyOwnerNow() ? study.get() : createProfile();
}
function studyStore() {
  if (!studyAcctId) return "tab";
  const phase = studyAcct.snapshot().phase;
  if (phase === "consented") return "account";
  if (phase === "choose") return "blocked";
  if (seenGet() === studyAcctId && phase === "loading") return "wait";
  if (seenGet() === studyAcctId && ["paused", "error"].includes(phase)) return "blocked";
  return "tab";
}
var studyLocked = () => ["blocked", "wait"].includes(studyStore());
var STUDY_WRITE_ACTS = /* @__PURE__ */ new Set(["channelShow", "dateToggle", "dateConfirm", "datesClean", "studySet", "studyClear", "pathPick", "docToggle", "studyCompare"]);
function studyStoreNote() {
  const where = studyStore();
  if (where === "wait") return accL("계정에 저장한 조건을 불러오는 중이에요.", "Loading the conditions saved to your account.");
  if (where === "blocked") return studyAcct.snapshot().phase === "choose" ? accL("계정에 올라가지 않은 변경이 남아 있어요. 위에서 어느 쪽을 쓸지 고르면 조건을 고칠 수 있어요.", "Some changes never reached your account. Choose which to use above, then you can change conditions.") : accL("계정에 저장한 조건을 지금 불러오지 못해 고칠 수 없어요. 위의 「다시 시도」를 눌러 주세요.", "Your saved conditions could not be loaded, so they cannot be changed right now. Press Retry above.");
  return "";
}
function syncStudyAccount() {
  const id = session.status().accountId || null;
  if (id === studyAcctId) return;
  studyAcctId = id;
  studyCompared = null;
  S.consentAsk = false;
  S.studyChoice = false;
  if (refusedGet() && refusedGet() !== id) refusedSet(null);
  S.consentRefused = !!id && refusedGet() === id;
  if (!id) {
    studyAcct.close();
    seenSet(null);
    refusedSet(null);
    return;
  }
  void studyAcct.open(id).then(() => {
    if (studyAcctId === id) render(false);
  });
}
function studyWrite(next) {
  const where = studyStore();
  if (where === "blocked" || where === "wait") return studyProfile();
  if (where === "account") {
    if (S.studyChoice) {
      study.clear();
      study.setOwner(studyAcctId);
      S.studyChoice = false;
    }
    const before = studyProfile(), after = normalizeProfile({ ...next, v: 1 });
    try {
      studyAcct.write(after, studyDiff(before, after));
    } catch {
    }
    return after;
  }
  if (study.owner() !== studyOwnerNow()) {
    study.clear();
    study.setOwner(studyOwnerNow());
  }
  const out = study.set(next);
  if (studyAcctId && studyAcct.snapshot().phase === "none" && !S.consentRefused && hasStudyData(out)) S.consentAsk = true;
  return out;
}
function studyProfile() {
  const where = studyStore();
  if (where === "blocked" || where === "wait") return createProfile();
  const p = where === "account" ? normalizeProfile({ ...studyAcct.snapshot().profile, v: 1 }) : study.owner() !== studyOwnerNow() ? null : study.get();
  if (!p) return createProfile();
  return { ...p, compare: p.compare.filter((id) => STUDY_IDS.includes(id)) };
}
var STUDY_PAGES = ["today", "path", "univ", "univDetail", "univCompare", "cond", "channels", "post"];
function studyNoticesHtml() {
  if (!STUDY_ON || !studyAcctId || !STUDY_PAGES.includes(S.page)) return "";
  const sn = studyAcct.snapshot();
  return renderStudyNotices({ lang: state.lang, ask: S.consentAsk && sn.phase === "none", choice: S.studyChoice && sn.phase === "consented", drafts: sn.phase === "choose", deleted: sn.deletedElsewhere, blocked: studyStore() === "blocked" && sn.phase !== "choose", pending: sn.phase === "consented" && sn.sendFailed });
}
var session = createPathSession({
  configUrl: "./config.json",
  onDocument(doc2) {
    state = doc2?.state || createInitialState(state?.lang || "ko");
    const owner = ownerKey(), ready = !!doc2?.state, onb = !!state.onboarded;
    const changed = activeOwner !== null && (owner !== activeOwner || ready && !hadDoc || wasOnboarded && !onb);
    activeOwner = owner;
    hadDoc = ready;
    wasOnboarded = onb;
    if (changed) resetForDoc(doc2);
    if (!localMutation) render(false);
  },
  onStatus() {
    if (!localMutation) render(false);
  }
});
state = session.document()?.state || createInitialState("ko");
hadDoc = !!session.document()?.state;
var S = { consentAsk: false, consentRefused: false, consentMinor: null, consentGuardian: false, consentBusy: false, consentError: "", consentReturn: null, studyChoice: false, page: state.onboarded ? "today" : "onboard", step: 1, draft: null, filter: state.primaryGoal || "all", compare: [], oppId: null, taskId: null, help: state.primaryGoal || "study", flash: null, copyMsg: null, error: null, drop: MOTION, practiceOpen: false, univId: null, univFilter: "all", studyText: {}, studyErrors: {}, channelId: null, postId: null, dateNote: null, docFull: false };
activeOwner = ownerKey();
wasOnboarded = !!state.onboarded;
S.workHours = {};
resetPathDraft(null);
function commit(next) {
  if (!next) return false;
  if (!session.status().canEdit) {
    const err = session.status().error;
    const m = err ? getAccountErrorMessage(err, state.lang) : state.lang === "en" ? "You can't change data right now. Please check the save status in Profile." : "현재는 자료를 바꿀 수 없어요. 내 정보에서 저장 상태를 확인해 주세요.";
    S.flash = esc14(m);
    say(m);
    return false;
  }
  localMutation = true;
  try {
    session.updateState(next);
    state = session.document().state;
    return true;
  } catch (e) {
    state = session.document()?.state || state;
    const m = getAccountErrorMessage(e, state.lang);
    S.flash = esc14(m);
    say(m);
    return false;
  } finally {
    localMutation = false;
  }
}
function newDraft() {
  return { primaryGoal: state.primaryGoal, interests: [...state.interests || []], secondaryGoals: [...state.secondaryGoals || []], location: state.location || "unknown" };
}
var svg8 = (box, sw, p) => `<svg viewBox="0 0 ${box} ${box}" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${p}</svg>`;
var ICON2 = {
  arrow: svg8(20, 1.7, '<path d="M4 10h11.5M11 5.5 15.5 10 11 14.5"/>'),
  back: svg8(20, 1.7, '<path d="M16 10H4.5M9 5.5 4.5 10 9 14.5"/>'),
  out: svg8(20, 1.7, '<path d="M6 14 14 6M7.5 6H14v6.5"/>'),
  check: svg8(20, 2.4, '<path d="m5 10.4 3.2 3.1L15 6.6"/>')
};
var TAB_ICON = {
  today: svg8(24, 1.6, '<rect x="4" y="5.5" width="16" height="14.5" rx="2.5"/><path d="M4 10.2h16M8.5 3.5v4M15.5 3.5v4"/><path d="M11.9 14.9h.2" stroke-width="2.6"/>'),
  explore: svg8(24, 1.6, '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>'),
  prepare: svg8(24, 1.6, '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  channels: svg8(24, 1.6, '<rect x="4" y="5" width="13" height="14.5" rx="2"/><path d="M17 9h3v8.5a2 2 0 0 1-2 2H6"/><path d="M7.5 9h6M7.5 12.5h6M7.5 16h4"/>'),
  univ: svg8(24, 1.6, '<path d="M3.5 9.6 12 4.6l8.5 5"/><path d="M6 11v7.5M10 11v7.5M14 11v7.5M18 11v7.5M3.5 19.5h17"/>'),
  help: svg8(24, 1.6, '<path d="M4.5 5.5h15v10h-8l-4 3.5v-3.5h-3z"/><path d="M10.4 8.9a1.7 1.7 0 1 1 2.3 1.6c-.5.2-.7.6-.7 1.1M12 13.4v.1"/>'),
  profile: svg8(24, 1.6, '<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c1.2-3.6 4-5.4 7-5.4s5.8 1.8 7 5.4"/>')
};
var SYMBOL = {
  study: svg8(48, 1.6, '<rect x="11" y="3.5" width="26" height="41" rx="13"/><rect x="15.5" y="8" width="17" height="32" rx="8.5"/><path d="M15.6 16.8h16.8"/><path d="M24 16.8v2.6"/><path d="M16 32.4c4.6-3 11.2-4.6 16.2-2.9"/><circle cx="27.6" cy="24.2" r="1.7"/>'),
  student: svg8(48, 1.6, '<path d="M24 14.2c-4.7-3.3-11.1-4-17.2-2.7v24.4c6.1-1.3 12.5-.6 17.2 2.7 4.7-3.3 11.1-4 17.2-2.7V11.5c-6.1-1.3-12.5-.6-17.2 2.7z"/><path d="M24 14.2v24.4"/><path d="M11.2 18.6c3-.4 6.1 0 8.6 1M11.2 23.6c3-.4 6.1 0 8.6 1M28.2 19.6c2.5-1 5.6-1.4 8.6-1"/>'),
  job: svg8(48, 1.6, '<rect x="6.5" y="15.5" width="35" height="25" rx="3.6"/><path d="M18 15.5v-3.4a2.6 2.6 0 0 1 2.6-2.6h6.8a2.6 2.6 0 0 1 2.6 2.6v3.4"/><path d="M6.5 26.5h13.5M28 26.5h13.5"/><rect x="20" y="23.6" width="8" height="6" rx="1.4"/>')
};
var CARD_NO = { study: "01", student: "02", job: "03" };
var CLIP = '<svg class="clip" viewBox="0 0 22 38" aria-hidden="true" focusable="false"><path d="M5.5 0h11v6.6a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2z" fill="url(#metal)"/><path d="M7.4 2.2h7.2" stroke="rgba(0,0,0,.18)" stroke-width=".8"/><circle cx="11" cy="12.6" r="3.8" fill="none" stroke="url(#metal)" stroke-width="2"/><rect x="9" y="16.1" width="4" height="4.6" rx="1.2" fill="url(#metal)"/><path d="M11 20.6v6.1a4.6 4.6 0 1 0 4.6-4.6" fill="none" stroke="url(#metal)" stroke-width="2.2" stroke-linecap="round"/></svg>';
function seal(n = 0) {
  const txt = state.lang === "en" ? '<text x="60" y="69" text-anchor="middle" font-family="Inter Tight, SUIT Variable, sans-serif" font-weight="800" font-size="25" letter-spacing="1" fill="#c43a2b">DONE</text>' : '<text x="60" y="56" text-anchor="middle" font-family="SUIT Variable, sans-serif" font-weight="800" font-size="27" fill="#c43a2b">완</text><text x="60" y="86" text-anchor="middle" font-family="SUIT Variable, sans-serif" font-weight="800" font-size="27" fill="#c43a2b">료</text>';
  return `<svg class="seal" viewBox="0 0 120 120" aria-hidden="true" focusable="false"><g filter="url(#ink${n % 3 ? n % 3 + 1 : ""})"><circle cx="60" cy="60" r="52.5" fill="none" stroke="#c43a2b" stroke-width="5.6"/><circle cx="60" cy="60" r="45" fill="none" stroke="#c43a2b" stroke-width="1.4"/>${txt}</g></svg>`;
}
function hang(goal, { i = 0, slot = "mid", radio = false, on = false, action = "", kicker = "", name = "", desc = null, mode = "goal" } = {}) {
  const g = goalById(goal);
  const nm = name || pick(g.label), ds = desc ?? pick(g.description);
  const bottom = `${kicker ? `<span class="pass-kicker">${esc14(kicker)}</span>` : ""}<span class="pass-name">${esc14(nm)}</span>${ds ? `<span class="pass-desc">${esc14(ds)}</span>` : ""}`;
  const face = `<span class="pass-band" aria-hidden="true"></span><span class="pass-face" aria-hidden="true"><span class="pass-top"><span class="pass-brand">PATH</span><span class="pass-no">No.${CARD_NO[goal]}</span></span><span class="pass-symbol">${SYMBOL[goal]}</span><span class="pass-bottom">${bottom}</span></span><span class="pick-mark" aria-hidden="true">${ICON2.check}</span>`;
  const card2 = radio ? `<button type="button" class="pass goal-choice" role="radio" aria-checked="${on}" tabindex="${on || !S.draft?.primaryGoal && i === 0 ? 0 : -1}" data-action="pickGoal" data-id="${goal}" data-mode="${mode}" aria-label="${esc14(`${pick(g.label)} — ${pick(g.description)}`)}">${face}</button>` : action ? `<button type="button" class="pass" data-action="${action}" data-id="${goal}" data-mode="${mode}" aria-label="${esc14(ds ? `${nm} — ${ds}` : nm)}">${face}</button>` : `<div class="pass" data-mode="${mode}" role="img" aria-label="${esc14(ds ? `${nm} — ${ds}` : nm)}">${face}</div>`;
  return `<div class="hang${S.drop ? " is-drop" : ""}${on ? " is-on" : ""}" data-goal="${goal}" data-i="${i}" data-slot="${slot}"><div class="strap" aria-hidden="true"><span class="strap-print">PATH PATH PATH PATH PATH PATH PATH PATH</span></div>${CLIP}<div class="card-wrap"><span class="card-shadow" aria-hidden="true"></span>${card2}</div></div>`;
}
var sec = (title, sub, body, cls = "") => `<section class="sec${cls ? ` ${cls}` : ""}"><div class="sec-h"><h2>${title}</h2>${sub ? `<span>${sub}</span>` : ""}</div>${body}</section>`;
var head2 = (title, eyebrow, lead, title2) => `<header class="page-head">${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ""}<h1 class="title page-title" tabindex="-1"><span>${title}</span>${title2 ? ` <span class="title-2">${title2}</span>` : ""}</h1>${lead ? `<p class="lead">${lead}</p>` : ""}</header>`;
function demoBadge(o) {
  if (o?.source === "live") return `<span class="badge">${state.lang === "en" ? "Official job posting" : "공식 채용 공고"}</span>`;
  return `<span class="badge">${t("demo")}</span>`;
}
var liveLink = (o) => o?.source === "live" && o.url ? `<p><a href="${esc14(o.url)}" target="_blank" rel="noopener noreferrer">${state.lang === "en" ? "View original posting (opens in new tab)" : "원문 공고 보기 (새 탭)"}</a></p>` : "";
var findJobEntry = (id) => (jobsFeed.snapshot().jobs || []).find((j) => j.id === id) || (session.document()?.savedJobs || []).find((j) => j.id === id);
var oppRow = (o) => `<li><button type="button" class="row" data-action="detail" data-id="${esc14(o.id)}"><span><b>${demoBadge(o)}${esc14(pick(o.title))}</b><small>${esc14(pick(o.summary))}</small></span><span class="row-go" aria-hidden="true">${ICON2.arrow}</span></button></li>`;
var TABS = ["today", "channels", "univ", "explore", "prepare", "help", "profile"].filter((p) => (p !== "univ" || STUDY_ON) && (p !== "channels" || CHANNEL_ON));
var UNIV_PAGES = ["cond", "univDetail", "univCompare"];
function shell(main) {
  const nav = state.onboarded && S.page !== "onboard";
  const acctSt = session.status();
  const acct = acctSt.signedIn ? `<button type="button" class="account" data-action="nav" data-page="profile"${S.page === "profile" ? ' aria-current="page"' : ""}>${t("myAccount")}</button>` : `<button type="button" class="account" data-action="accountSignIn">${t("signIn")}</button>`;
  const cur = (p) => navActive(p) ? ' aria-current="page"' : "";
  const tabs = TABS.map((p) => `<button type="button" data-action="nav" data-page="${p}"${cur(p)}>${t(p)}</button>`).join("");
  const bar = TABS.map((p) => `<button type="button" data-action="nav" data-page="${p}"${cur(p)}>${TAB_ICON[p]}<span>${t(p)}</span></button>`).join("");
  const lang = `<div class="lang" role="group" aria-label="${t("langLabel")}"><button type="button" data-action="setLang" data-id="ko" aria-pressed="${state.lang !== "en"}" lang="ko">한국어</button><span class="lang-sep" aria-hidden="true"></span><button type="button" data-action="setLang" data-id="en" aria-pressed="${state.lang === "en"}" lang="en">English</button></div>`;
  return `<div class="app-shell${nav ? " has-nav" : ""}" data-page="${S.page}"><header class="bar">
<button type="button" class="logo" data-action="${nav ? "nav" : "noop"}" data-page="today" aria-label="PATH"><span class="logo-mark" aria-hidden="true"></span>PATH</button>
${nav ? `<nav class="tabs" aria-label="${t("navLabel")}">${tabs}</nav>` : ""}<div class="bar-right">${lang}${acct}</div></header>
${main}${nav ? `<nav class="tabbar" aria-label="${t("navLabel")}">${bar}</nav>` : ""}</div>`;
}
function navActive(p) {
  return S.page === p || p === "explore" && S.page === "detail" || p === "prepare" && S.page === "editor" || p === "univ" && UNIV_PAGES.includes(S.page) || p === "channels" && S.page === "post" || p === "today" && (S.page === "path" || S.page === "settle" || S.page === "care");
}
function notices(quiet = false, noFlash = false) {
  const accSt = session.status();
  blocked = !!accSt.guestBlocked;
  storageError = accSt.error?.code === "LOCAL_STORAGE_UNAVAILABLE";
  const guestStore = storageError && !accSt.signedIn;
  const plainGuest = !accSt.signedIn && !accSt.error;
  let h = guestStore || quiet && plainGuest ? "" : renderAccountNotice(accSt, state.lang) || "";
  if (S.page === "studyConsent" && h.includes('data-state="saved"')) h = "";
  if (blocked) h += `<div class="notice error" role="alert"><p>${t("blocked")}</p><div class="actions"><button type="button" class="secondary" data-action="reset">${t("reset")}</button></div></div>`;
  h += `<div id="store-note" class="notice error" role="status"${storageError ? "" : " hidden"}><span>${t("storeFail")}</span>${guestStore ? ` <button type="button" class="text-button" data-action="accountRetry">${accL("다시 시도", "Retry")}</button>` : ""}</div>`;
  h += studyNoticesHtml();
  if (S.flash && !noFlash) h += `<div id="flash" class="notice" role="status">${S.flash}</div>`;
  return `<div class="notices">${h}</div>`;
}
function onboard() {
  const d = S.draft;
  if (S.step === 1) {
    const cards = GOALS.map((g3, i) => hang(g3.id, { i, slot: ["left", "mid", "right"][i], radio: true, on: d.primaryGoal === g3.id })).join("");
    const g2 = goalById(d.primaryGoal);
    return `<main class="ob" id="main"><div class="ob-title">${notices(true)}<h1 class="title page-title" id="q1" tabindex="-1"><span>${t("obT1")}</span> <span class="title-2">${t("obT2")}</span></h1></div>
<div class="ob-lead"><p class="lead" id="ob-lead" aria-live="polite">${g2 ? `<b class="lead-pick">${esc14(pick(g2.label))}</b>${esc14(pick(g2.note))}` : t("obLead")}</p></div>
<div class="stage ob-stage${d.primaryGoal ? " has-pick" : ""}" role="radiogroup" aria-label="${t("q1")}"><div class="rod" aria-hidden="true"></div>${cards}</div>
<div class="ob-actions"><button type="button" class="btn" data-action="finish"${d.primaryGoal ? "" : " disabled"}>${t("startCard")} ${ICON2.arrow}</button><button type="button" class="link" data-action="skip">${t("browse")}</button>${state.onboarded ? `<button type="button" class="link" data-action="cancelOnboard">${t("cancel")}</button>` : ""}</div>
<p class="fine ob-fine">${t("obFine")}${d.primaryGoal ? ` <button type="button" class="link link-sm" data-action="step2">${t("fineTune")}</button>` : ""}</p></main>`;
  }
  const g = goalById(d.primaryGoal);
  const chips = (list, key) => list.map((x) => `<button type="button" class="chip" aria-pressed="${d[key].includes(x.id)}" data-action="toggle" data-key="${key}" data-id="${x.id}">${esc14(pick(x.label))}</button>`).join("");
  const locs = ["abroad", "korea", "unknown"].map((l) => `<option value="${l}"${d.location === l ? " selected" : ""}>${t(l)}</option>`).join("");
  return `<main class="ob2" id="main"><div class="ob2-card">${hang(g.id, { slot: "mid" })}</div><div class="ob2-main">${notices(true)}<p class="eyebrow">${t("step2")}</p><h1 class="title page-title" tabindex="-1"><span>${t("q2")}</span> <span class="title-2">${t("q2lead")}</span></h1>
<fieldset class="field"><legend>${t("interests")}</legend><div class="chips">${chips(g.interests, "interests")}</div></fieldset>
<fieldset class="field"><legend>${t("secondary")}</legend><div class="chips">${chips(GOALS.filter((x) => x.id !== g.id), "secondaryGoals")}</div></fieldset>
<div class="field"><label for="loc">${t("location")}</label><span class="hint" id="loc-hint">${t("locHint")}</span><select id="loc" class="select" aria-describedby="loc-hint" data-action="loc">${locs}</select></div>
<div class="actions"><button type="button" class="btn" data-action="finish">${t("start")} ${ICON2.arrow}</button><button type="button" class="link" data-action="step1">${t("back")}</button>${state.onboarded ? `<button type="button" class="link" data-action="cancelOnboard">${t("cancel")}</button>` : ""}</div></div></main>`;
}
function stamps(states, descs) {
  const names = ["j1", "j2", "j3"];
  return `<ol class="stamps" aria-label="${t("stampsLabel")}">${states.map((s, i) => `<li class="stamp is-${s}"${s === "now" ? ' aria-current="step"' : ""}><span class="slot" aria-hidden="true">${s === "done" ? seal(i) : s === "now" ? t("sNow") : `<span class="slot-num">${i + 1}</span>`}</span><h3>${t(names[i])} <span class="stamp-state">${t(s === "done" ? "sDone" : s === "now" ? "sNow" : "sNext")}</span></h3><p>${esc14(descs[i])}</p></li>`).join("")}</ol>`;
}
function today() {
  const g = goalById(state.primaryGoal);
  if (!g) {
    const cards = GOALS.map((x, i) => hang(x.id, { i, slot: ["left", "mid", "right"][i], action: "exploreGoal" })).join("");
    return `<main class="home" id="main"><aside class="stage home-stage is-three" aria-label="${t("pickCard")}"><div class="rod" aria-hidden="true"></div>${cards}<div class="home-cap"><span></span><button type="button" class="link" data-action="changeGoal">${t("pickCard")}</button></div></aside>
<div class="home-main">${notices()}<p class="eyebrow">${t("today")}</p><h1 class="title page-title" tabindex="-1"><span>${t("nT1")}</span> <span class="title-2">${t("nT2")}</span></h1>
<ul class="goal-list">${GOALS.map((x) => `<li><button type="button" class="goal-row" data-action="exploreGoal" data-id="${x.id}"><span class="goal-sym" data-goal="${x.id}">${SYMBOL[x.id]}</span><span class="goal-txt"><b>${esc14(pick(x.label))}</b><small>${esc14(pick(x.description))}</small></span><span class="row-go" aria-hidden="true">${ICON2.arrow}</span></button></li>`).join("")}</ul>
${pathHtml()}${upcomingHtml()}${newsHtml()}<div class="home-grid">${sec(t("official"), t("offSub"), officialList("all"))}${sec(t("tools"), "", toolRows())}</div></div></main>`;
  }
  const mine = state.tasks.filter((x) => x.goal === g.id);
  const nt = getNextTask(state);
  const task = nt && nt.goal === g.id && !nt.confirmedAt ? nt : null;
  const allDone = !task && mine.length > 0 && mine.every((x) => x.confirmedAt);
  const st = task ? ["done", "now", "next"] : allDone ? ["done", "done", "done"] : ["now", "next", "next"];
  const [h1a, h1b] = task ? [t("hDraft1"), t("hDraft2")] : allDone ? [t("hDone1"), t("hDone2")] : [t("hNone1"), t("hNone2")];
  let card2;
  if (task) {
    const so = oppById(task.sourceId);
    card2 = `<section class="resume" aria-label="${t("resume")}"><div><span class="resume-k">${t("resume")}</span><span class="resume-t">${so ? `${demoBadge(so)}${esc14(pick(so.title))}` : t("missing")}</span><span class="resume-s"><i aria-hidden="true"></i>${t("resumeS")}</span></div><button type="button" class="btn" data-action="openTask" data-id="${esc14(task.id)}">${t("resume")} ${ICON2.arrow}</button></section>`;
  } else if (allDone) {
    card2 = `<section class="resume is-done"><div><span class="resume-k">${t("nextStep")}</span><span class="resume-t">${t("doneNext")}</span></div><div class="resume-acts"><button type="button" class="btn" data-action="exploreGoal" data-id="${g.id}">${t("exploreMore")} ${ICON2.arrow}</button><button type="button" class="link" data-action="nav" data-page="prepare">${t("viewPrep")}</button></div></section>`;
  } else {
    card2 = `<section class="resume is-start"><div><span class="resume-k">${t("nextStep")}</span><span class="resume-t">${esc14(pick(g.homeTitle))}</span><span class="resume-s">${esc14(pick(g.steps[0]))}</span></div><button type="button" class="btn" data-action="exploreGoal" data-id="${g.id}">${esc14(pick(g.homeAction))} ${ICON2.arrow}</button></section>`;
  }
  const opps = OPPORTUNITIES.filter((o) => o.goal === g.id).slice(0, 2);
  const off = g.id === "job" && jobsFeed.snapshot().status === "disabled" ? `<p class="off"><i aria-hidden="true"></i>${t("jobsOff")}</p>` : "";
  return `<main class="home" id="main"><aside class="stage home-stage" aria-label="${t("myCard")}"><div class="rod" aria-hidden="true"></div>${hang(g.id, { kicker: t("myCard"), mode: "next" })}<div class="home-cap"><span></span><button type="button" class="link" data-action="changeGoal">${t("changeCard")}</button></div></aside>
<div class="home-main">${notices()}<p class="eyebrow">${t("today")}</p><h1 class="title page-title" tabindex="-1"><span>${h1a}</span> <span class="title-2">${h1b}</span></h1>
${stamps(st, g.steps.map(pick))}${card2}${g.id === "study" && STUDY_ON ? renderStudyEntry(studyView()) : ""}${g.id === "student" ? settleCtl.cardHtml() + careCtl.cardHtml() : ""}${pathHtml()}${upcomingHtml()}${newsHtml()}
<div class="home-grid">${sec(t("homeOpps"), t("demoSub"), `<ul class="rows">${opps.map(oppRow).join("")}</ul>`)}${sec(t("official"), t("offSub"), officialList(g.id) + off)}</div></div></main>`;
}
function officialList(goal) {
  const list = OFFICIAL_LINKS.filter((l) => goal === "all" || l.goal === goal || l.goal === null);
  return `<ul class="rows">${list.map((l) => `<li><a class="row" href="${esc14(l.url)}" target="_blank" rel="noopener noreferrer"><span><b><span class="badge official">${t("officialBadge")}</span>${esc14(pick(l.title))}</b><small>${esc14(pick(l.summary))} · ${t("checked")} ${esc14(l.checkedAt)}</small></span><span class="row-go" aria-hidden="true">${ICON2.out}</span><span class="sr-only"> (${t("openNew")})</span></a></li>`).join("")}</ul>${freshHome(list)}`;
}
function freshHome(items) {
  const f = freshText(items, /* @__PURE__ */ new Date());
  return f ? `<p class="fresh">${esc14(pick(f))}</p>` : "";
}
var toolRows = () => `<ul class="rows">${EXISTING_TOOLS.map((x) => `<li><a class="row" href="${esc14(x.url)}" target="_blank" rel="noopener noreferrer"><span><b>${esc14(pick(x.title))}</b><small>${esc14(pick(x.summary))}</small></span><span class="row-go" aria-hidden="true">${ICON2.out}</span><span class="sr-only"> (${t("openNew")})</span></a></li>`).join("")}</ul>`;
function explore() {
  const f = S.filter;
  const filt = ["all", ...GOALS.map((g) => g.id)].map((id) => `<button type="button" class="chip" aria-pressed="${f === id}" data-action="filter" data-id="${id}">${id === "all" ? t("all") : esc14(pick(goalById(id).description))}</button>`).join("");
  const list = OPPORTUNITIES.filter((o) => f === "all" || o.goal === f);
  const full = S.compare.length >= 3;
  let h = head2(t("exploreTitle"), t("explore"), "", t("exploreT2"));
  h += `<div role="group" aria-label="${t("filter")}" class="chips filters">${filt}</div>`;
  if (["all", "job", "student"].includes(f)) h += jobsHtml(jobsFeed.snapshot());
  h += `<details class="practice"${S.practiceOpen ? " open" : ""}><summary><span>${t("practice")}</span><small>${t("demoSub")}</small></summary><p class="meta">${t("demoNote")}</p>`;
  h += `<ul class="rows opp-rows">${list.map((o) => {
    const on = S.compare.includes(o.id);
    return `<li class="opp"><div class="opp-text"><b>${demoBadge(o)}${esc14(pick(o.title))}</b><small>${esc14(pick(o.summary))}</small></div><div class="opp-acts"><button type="button" class="btn-line" data-action="detail" data-id="${o.id}">${t("details")}</button><button type="button" class="chip" aria-pressed="${on}" data-action="compare" data-id="${o.id}"${full && !on ? " disabled" : ""}>${on ? t("compareOn") : t("compareAdd")}</button></div></li>`;
  }).join("")}</ul>`;
  if (full) h += `<p class="meta">${t("compareMax")}</p>`;
  if (S.compare.length) {
    h += `<div class="sec-h compare-h"><h2>${t("compareTitle")} (${S.compare.length}/3)</h2><button type="button" class="text-button" data-action="clearCompare">${t("clearCompare")}</button></div><div class="compare-grid">${S.compare.map(oppById).map((o) => `<div class="compare-item">${demoBadge(o)}<h3>${esc14(pick(o.title))}</h3><ol class="reqs">${o.requirements.map((r, i) => `<li><b>${i + 1}</b>${esc14(pick(r))}</li>`).join("")}</ol></div>`).join("")}</div>`;
  }
  h += "</details>";
  h += sec(t("official"), t("offSub"), officialList(f));
  return h;
}
function detail() {
  const o = oppById(S.oppId);
  if (!o) return head2(t("missing")) + `<button type="button" class="btn-line" data-action="nav" data-page="explore">${t("backList")}</button>`;
  return `<article class="detail"><button type="button" class="back" data-action="nav" data-page="explore">${ICON2.back}${t("backList")}</button><p class="eyebrow">${demoBadge(o)} ${esc14(pick(goalById(o.goal)?.label))}</p><h1 class="title page-title" tabindex="-1"><span>${esc14(pick(o.title))}</span></h1><p class="lead">${esc14(pick(o.summary))}</p>${liveLink(o)}
<h2 class="h2">${t("requirements")}</h2><ol class="reqs">${o.requirements.map((r, i) => `<li><b>${i + 1}</b>${esc14(pick(r))}</li>`).join("")}</ol>
<div class="actions"><button type="button" class="btn" data-action="${o.source === "live" ? "prepareJob" : "prepareThis"}" data-id="${esc14(o.id)}">${t("prepareThis")} ${ICON2.arrow}</button></div></article>
${sec(t("official"), t("offSub"), officialList(o.goal))}`;
}
var statusHtml = (task) => `<span class="status" data-state="${task.confirmedAt ? "done" : "draft"}">${task.confirmedAt ? t("done") : t("draft")}</span>`;
function prepare() {
  let h = head2(t("prepareTitle"), t("prepare"), "", t("prepareT2"));
  if (!state.tasks.length) return h + `<p class="empty">${t("noTasks")}</p><div class="actions"><button type="button" class="btn" data-action="nav" data-page="explore">${t("exploreTitle")} ${ICON2.arrow}</button></div>`;
  for (const g of GOALS) {
    const ts = state.tasks.filter((x) => x.goal === g.id);
    if (!ts.length) continue;
    h += sec(esc14(pick(g.label)), "", `<ul class="rows">${ts.map((x) => {
      const so = oppById(x.sourceId);
      return `<li><button type="button" class="row" data-action="openTask" data-id="${esc14(x.id)}"><span><b>${demoBadge(so)}${so ? esc14(pick(so.title)) : t("missing")}</b><small>${statusHtml(x)}</small></span><span class="row-go" aria-hidden="true">${ICON2.arrow}</span></button></li>`;
    }).join("")}</ul>`);
  }
  return h;
}
var countText2 = (v) => `${String(v || "").length.toLocaleString(state.lang === "en" ? "en-US" : "ko-KR")} / 6,000${state.lang === "en" ? "" : "자"}`;
function editor2() {
  const task = state.tasks.find((x) => x.id === S.taskId);
  const o = task && oppById(task.sourceId);
  if (!o) return `<main class="content" id="main">${notices()}${head2(t("missing"))}<button type="button" class="btn-line" data-action="nav" data-page="prepare">${t("prepare")}</button></main>`;
  const goal = goalById(task.goal) ? task.goal : "job";
  const st = session.status(), signed = st.signedIn;
  const savedOk = st.canEdit && !st.error;
  let h = `<main class="ed" id="main"><aside class="stage ed-stage" aria-label="${t("source")}"><div class="rod" aria-hidden="true"></div>${hang(goal, { kicker: t("srcK"), name: pick(o.title), desc: "", mode: "source" })}
<div class="ed-src"><b>${t("source")}</b><p>${demoBadge(o)}<span>${esc14(pick(o.title))}</span></p><small>${o.source === "live" ? t("liveNote") : t("srcNote")}</small>${liveLink(o)}<button type="button" class="link" data-action="detail" data-id="${esc14(o.id)}">${t("reopen")}</button></div></aside>
<div class="ed-main">${notices(false, true)}<button type="button" class="back" data-action="nav" data-page="prepare">${ICON2.back}${t("backPrep")}</button>
<p class="eyebrow">${t("edEyebrow")}</p><h1 class="title page-title" tabindex="-1"><span>${esc14(pick(o.prompt))}</span></h1>
<ol class="reqs" aria-label="${t("requirements")}">${o.requirements.map((r, i) => `<li><b>${i + 1}</b>${esc14(pick(r))}</li>`).join("")}</ol>
<section class="editor"><div class="field"><label for="body" class="field-label">${t("body")}</label>
<textarea id="body" maxlength="6000" aria-describedby="body-hint edit-err" data-action="body"${S.error === "needBody" ? ' aria-invalid="true"' : ""}>${esc14(task.body)}</textarea>
<div class="field-meta" id="body-hint"><span class="count" id="count">${countText2(task.body)}</span>${savedOk ? `<span class="saved">${ICON2.check}${signed ? t("savedAccount") : t("savedGuest")}</span>` : ""}</div></div>
<p id="task-status" class="task-status">${statusHtml(task)}</p>
<label class="check"><input type="checkbox" id="ack"${task.confirmedAt ? " checked" : ""}><span class="box" aria-hidden="true">${ICON2.check}</span><span>${t("confirmCheck")}</span></label>
<p id="edit-err" class="err" role="alert">${S.error ? t(S.error) : ""}</p>
<div class="confirm-row"><button type="button" class="btn" data-action="confirm">${t("confirm")}</button><span class="slot slot-sm${task.confirmedAt ? " is-sealed" : ""}" id="seal-slot" aria-hidden="true">${task.confirmedAt ? seal() : t("sealSlot")}</span></div>
${S.flash ? `<div id="flash" class="notice flash-inline" role="status">${S.flash}</div>` : ""}<p class="fine">${t("confirmNote")}</p></section>`;
  if (task.confirmedAt) {
    const nx = getNextTask(state);
    h += `<div id="confirmed-result" class="result"><div class="sec-h"><h2>${t("result")}</h2>${demoBadge(o)}</div><div class="result-body">${esc14(task.body)}</div>
<div class="actions">${nx && nx.id !== task.id && !nx.confirmedAt ? `<button type="button" class="btn" data-action="openTask" data-id="${esc14(nx.id)}">${t("nextAction")} ${ICON2.arrow}</button>` : ""}<button type="button" class="btn-line" data-action="exploreGoal" data-id="${task.goal}">${t("exploreMore")}</button></div></div>`;
  }
  return h + "</div></main>";
}
function helpTemplate(topic) {
  const g = goalById(topic);
  const subj = g ? pick(g.label) : t("general");
  return state.lang === "en" ? `Hello,
I am contacting you about: ${subj}.
My current location: ${t(state.location || "unknown")}.

1. What official requirements apply to my situation?
2. Which documents should I prepare, and where can I find the official list?
3. Is there an official page or contact I should check first?

Thank you.` : `안녕하세요.
다음 주제로 문의드립니다: ${subj}
현재 있는 곳: ${t(state.location || "unknown")}

1. 제 상황에 적용되는 공식 요건은 무엇인가요?
2. 준비해야 할 서류와 공식 목록은 어디에서 확인할 수 있나요?
3. 먼저 확인해야 할 공식 페이지나 문의처가 있을까요?

감사합니다.`;
}
function help() {
  const opts = [...GOALS.map((g) => [g.id, pick(g.label)]), ["general", t("general")]].map(([id, l]) => `<option value="${id}"${S.help === id ? " selected" : ""}>${esc14(l)}</option>`).join("");
  return head2(t("helpTitle"), t("help"), t("helpLead"), t("helpT2")) + `<div class="field field-inline"><label for="topic" class="field-label">${t("topic")}</label><select id="topic" class="select" data-action="topic">${opts}</select></div>
<section class="sec"><div class="sec-h"><h2>${t("template")}</h2><button type="button" class="btn-line" data-action="copy">${t("copy")}</button></div>
${S.copyMsg ? `<p class="notice${S.copyMsg === "copyFail" ? " error" : ""}" role="status">${t(S.copyMsg)}</p>` : ""}<pre class="result-body" id="tpl">${esc14(helpTemplate(S.help))}</pre></section>
${sec(t("official"), t("offSub"), officialList(S.help === "general" ? "none" : S.help))}
${sec(t("tools"), t("offSub"), `<p class="meta">${t("toolsLead")}</p>${toolRows()}`)}`;
}
function profile() {
  const g = goalById(state.primaryGoal);
  const accSt = session.status();
  return head2(t("profileTitle"), t("profile"), "", t("profileT2")) + renderAccountPanel(accSt, state.lang, { pendingBackup: !!pendingBackup && !!accSt.canConfirmBackup && pendingBackup.owner === ownerKey(), useRemote: !!pendingBackup?.useRemote }) + `<div class="settings">
<section class="settings-group"><h2>${t("goal")}</h2><p>${g ? esc14(pick(g.label)) : t("none")}</p><button type="button" class="btn-line" data-action="changeGoal">${t("changeGoal")}</button></section>
<section class="settings-group"><h2>${t("location")}</h2><p>${t(state.location || "unknown")}</p></section>
<section class="settings-group"><h2>${t("lang")}</h2><p>${state.lang === "en" ? "English" : "한국어"}</p></section>
<section class="settings-group"><h2>${t("storage")}</h2>${accSt.signedIn ? `<p>${state.lang === "en" ? "Syncs to your account. Please check the save status above." : "계정에 동기화합니다. 위의 저장 상태를 확인해 주세요."}</p>` : `<p>${t("storageText")}</p><button type="button" class="btn-line danger" data-action="clear">${t("clear")}</button>`}${STUDY_ON ? studyStore() === "tab" ? `<p>${t("studyStore")}</p>` : "" : CHANNEL_ON ? `<p>${t("datesStore")}</p>` : ""}${settleOn() ? `<p>${t("settleStore")}</p>` : ""}</section>${STUDY_ON && accSt.signedIn ? renderStudyAccountSettings({ lang: state.lang, phase: studyAcct.snapshot().phase, consent: studyAcct.snapshot().consent, store: studyStore(), errorCode: studyAcct.snapshot().error?.code || null }) : ""}</div>`;
}
var studyView = () => ({ lang: state.lang, profile: studyProfile(), programs: STUDY_PROGRAMS, rules: rulesAt(RULES, /* @__PURE__ */ new Date()), now: /* @__PURE__ */ new Date(), store: studyStore(), storeNote: studyStoreNote() });
var condView = () => ({ ...studyView(), persisted: study.persisted(), text: S.studyText, errors: S.studyErrors });
var DATE_NOTES = {
  full: ["다가오는 날이 서른 개라 더 넣을 수 없어요. 다가오는 날에서 하나를 뺀 뒤 넣어 주세요.", "Coming up already has 30 dates. Remove one first."],
  ics: ["이 브라우저에서는 달력 파일을 만들 수 없어요. 날짜를 직접 적어 두세요.", "This browser cannot create the calendar file. Please note the date yourself."]
};
var dateNoteText = () => DATE_NOTES[S.dateNote] ? accL(...DATE_NOTES[S.dateNote]) : "";
var channelView = () => ({ ...studyView(), posts: CHANNEL_POSTS, condOn: STUDY_ON, persisted: study.persisted(), note: dateNoteText() });
var channels = () => renderChannels({ ...channelView(), channelId: S.channelId });
var post = () => renderPost({ ...channelView(), postId: S.postId, workHours: S.workHours });
var upcomingHtml = () => CHANNEL_ON ? renderUpcoming(channelView()) : "";
var newsHtml = () => CHANNEL_ON ? renderNews(channelView()) : "";
var univ = () => renderUniv({ ...studyView(), filter: S.univFilter });
var univDetail = () => {
  const v = { ...channelView(), programId: S.univId };
  return renderUnivDetail({ ...v, pathPick: renderPathPick(v, STUDY_PROGRAMS.find((p) => p.id === S.univId)) });
};
function resetPathDraft(target) {
  S.admission = {};
  S.serviceFees = {};
  S.pathDraftTarget = target;
}
function pathView() {
  const view = channelView();
  if (S.pathDraftTarget !== view.profile.target) resetPathDraft(view.profile.target);
  return { ...view, admission: S.admission, serviceFees: S.serviceFees, docFull: S.docFull };
}
var path = () => renderPath(pathView());
var pathHtml = () => STUDY_ON ? renderPathCard(pathView()) : "";
var univCompare = () => renderUnivCompare(studyView());
var cond = () => renderCond(condView());
var studyConsent = () => renderStudyConsent({ lang: state.lang, minor: S.consentMinor, guardian: S.consentGuardian, busy: S.consentBusy, error: S.consentError });
var trDoc = () => {
  const t2 = S.tr && pathTarget(pathView());
  const d = t2 ? t2.set.all.find((x) => x.id === S.tr.docId) : null;
  if (d) return { doc: d, rules: d.stage === "visa" ? t2.set.visa.rules || [] : [...t2.set.program.rules || [], ...t2.set.program.unclear || []] };
  if (!S.tr?.loginReturn || t2?.plan.status !== "available") return null;
  const doc2 = docsFor(t2.program)?.visa?.docs.find((item2) => item2.id === S.tr.docId);
  return doc2 ? { doc: doc2, rules: [{
    ko: "비자 제출용 번역 기준은 국적과 신청 국가에 따라 달라요. 내 길에서 두 항목을 선택해 확인하세요.",
    en: "Visa translation requirements depend on your nationality and where you apply. Select both in My path to check the guide."
  }] } : null;
};
var translate = () => {
  const found = trDoc();
  return renderTranslate({ lang: state.lang, signedIn: session.status().signedIn === true, docName: found?.doc.name, rules: found?.rules || [], kindChoice: Boolean(S.tr && translateKindChoice(S.tr.docId)), tr: S.tr || {} });
};
var trMsg = (key) => (ERROR_TEXT[key] || ERROR_TEXT.unavailable)[state.lang === "en" ? 1 : 0];
var trHidden = () => state.lang === "en" ? "[hidden number]" : "[가린 번호]";
var newTr = (docId) => ({
  owner: ownerKey(),
  docId,
  kind: translateKindOf(docId) || "grad",
  text: "",
  age: null,
  guardian: false,
  agree: false,
  phase: "edit",
  error: null,
  notice: null,
  remaining: null,
  rows: null,
  drafts: null,
  sent: null,
  check: "idle",
  compared: false,
  onlyFlagged: false,
  seq: 0
});
var trConsent = (tr) => ({ v: TRANSLATE_CONSENT_VERSION, age: tr.age, guardian: tr.age === "teen", lang: state.lang === "en" ? "en" : "ko" });
var trCanSend = (tr) => tr.phase !== "sending" && (tr.age === "adult" || tr.age === "teen" && tr.guardian) && tr.agree === true && String(tr.text || "").trim().length > 0;
function trFailKey(err) {
  const code = err?.code || "";
  if (code === "NETWORK" || code === "INVALID_TRANSLATE_REPLY" || code === "INVALID_RESPONSE") return "lost";
  if (code === "NOT_MONGOLIAN") return "language";
  return "unavailable";
}
var trStale = (tr, seq) => S.tr !== tr || tr.seq !== seq || tr.owner !== ownerKey();
async function trSend() {
  const tr = S.tr;
  if (!tr || !trCanSend(tr)) return;
  const split = splitPasted(tr.text);
  if (split.error) {
    tr.error = split.error;
    render(false);
    root.querySelector("#tr-text")?.focus();
    say(trMsg(split.error));
    return;
  }
  const { lines, slots } = maskLines(split.lines);
  let body;
  try {
    body = validateTranslateRequest({ action: "translate", request_id: crypto.randomUUID(), kind: tr.kind, lines, consent: trConsent(tr) });
  } catch (err) {
    if (err?.code === "NOT_MONGOLIAN") {
      tr.error = "language";
      render(false);
      root.querySelector("#tr-text")?.focus();
      say(trMsg(tr.error));
      return;
    }
    tr.notice = "unavailable";
    render(false);
    say(trMsg(tr.notice));
    return;
  }
  const seq = ++tr.seq;
  Object.assign(tr, { phase: "sending", error: null, notice: null });
  render(false);
  say(accL("한국어로 옮기는 중이에요. 1분쯤 걸려요. 이 화면을 열어 두세요.", "Translating into Korean. This takes about a minute. Keep this screen open."));
  let reply = null, failed = null;
  try {
    reply = validateTranslateReply(await session.translate(body), lines.length);
  } catch (err) {
    failed = err;
  }
  if (trStale(tr, seq)) return;
  if (reply && reply.remaining !== null) tr.remaining = reply.remaining;
  if (failed || reply.status !== "done") {
    tr.phase = "edit";
    tr.notice = failed ? trFailKey(failed) : reply.status;
    render(false);
    root.querySelector('[data-action="trSend"]')?.focus();
    say(trMsg(tr.notice));
    return;
  }
  Object.assign(tr, { phase: "draft", sent: { lines, slots, kind: body.kind }, drafts: reply.lines, rows: draftRows(lines, reply.lines, null, slots, trHidden()), check: "idle", compared: false, copied: null });
  render(false);
  root.querySelector(".page-title")?.focus();
  say(accL("번역 초안이 나왔어요. 번역본이 아니에요. 이어서 다시 몽골어로 옮겨 견줘요.", "The translation draft is ready. It is not a translation for submission. Next, it is translated back into Mongolian for a check."));
  void trRunCheck(tr);
}
var dcDoc = () => {
  const t2 = S.dc && pathTarget(pathView());
  const doc2 = t2 ? t2.set.all.find((x) => x.id === S.dc.docId && x.stage !== "visa") : null;
  return doc2 ? { doc: doc2, src: t2.set.program, program: t2.program } : null;
};
var doccheck = () => {
  const found = dcDoc();
  return found ? renderDocCheck({ lang: state.lang, signedIn: session.status().signedIn === true, now: /* @__PURE__ */ new Date(), doc: found.doc, src: found.src, programName: found.program.name, dc: S.dc }) : "";
};
var dcMsg = (key) => (DC_ERROR_TEXT[key] || DC_ERROR_TEXT.unavailable)[state.lang === "en" ? 1 : 0];
var newDc = (docId) => ({ owner: ownerKey(), docId, text: "", age: null, guardian: false, agree: false, phase: "edit", error: null, notice: null, remaining: null, rows: null, marks: /* @__PURE__ */ new Set(), seq: 0 });
async function dcSend() {
  const dc = S.dc;
  if (!dc || !docCheckItems(dc.docId) || !dcCanSend(dc)) return;
  const split = splitPasted(dc.text);
  if (split.error && split.error !== "language") {
    dc.error = split.error;
    render(false);
    root.querySelector("#dc-text")?.focus();
    say(dcMsg(split.error));
    return;
  }
  let body;
  try {
    body = validateDocCheckRequest({
      action: "doc_check",
      request_id: crypto.randomUUID(),
      doc: dc.docId,
      lines: maskLines(split.lines).lines,
      consent: { v: DOC_CHECK_CONSENT_VERSION, age: dc.age, guardian: dc.age === "teen", lang: state.lang === "en" ? "en" : "ko" }
    });
  } catch {
    dc.notice = "unavailable";
    render(false);
    root.querySelector('[data-action="dcSend"]')?.focus();
    say(dcMsg(dc.notice));
    return;
  }
  const seq = ++dc.seq;
  Object.assign(dc, { phase: "sending", error: null, notice: null });
  render(false);
  root.querySelector("#dc-wait")?.focus();
  say(accL("글에서 찾는 중이에요. 이 화면을 열어 두세요.", "Looking through the text. Keep this screen open."));
  let reply = null, failed = null;
  try {
    reply = validateDocCheckReply(await session.translate(body), dc.docId, body.lines.length);
  } catch (err) {
    failed = err;
  }
  if (S.dc !== dc || dc.seq !== seq || dc.owner !== ownerKey()) return;
  if (reply && reply.remaining !== null) dc.remaining = reply.remaining;
  if (failed || reply.status !== "done") {
    dc.phase = "edit";
    dc.notice = failed ? ["NETWORK", "INVALID_DOC_CHECK_REPLY", "INVALID_RESPONSE"].includes(failed.code) ? "lost" : "unavailable" : reply.status;
    render(false);
    root.querySelector('[data-action="dcSend"]')?.focus();
    say(dcMsg(dc.notice));
    return;
  }
  Object.assign(dc, { phase: "done", rows: docCheckRows(dc.docId, reply.items, split.lines) });
  render(false);
  root.querySelector("#dc-result")?.focus();
  say(accL("글에서 찾은 줄이 나왔어요. 대학의 확인이 아니에요. 종이 서류와 맞춰 보세요.", "The lines found in the text are ready. This is not a check by the university. Compare with the paper document."));
}
function trFocusTarget(el) {
  if (!el || !root.contains(el) || el.id || !el.getAttribute("data-action")) return null;
  const parts2 = ["data-action", "data-page", "data-id"].filter((a) => el.getAttribute(a) !== null).map((a) => [a, el.getAttribute(a)]);
  if (!parts2.every(([, v]) => /^[\w-]+$/.test(v))) return null;
  const sel = parts2.map(([a, v]) => `[${a}="${v}"]`).join("");
  const at = [...root.querySelectorAll(sel)].indexOf(el);
  return at < 0 ? null : { sel, at };
}
function trRender() {
  const target = trFocusTarget(document.activeElement);
  render(false);
  if (target) [...root.querySelectorAll(target.sel)][target.at]?.focus();
}
var TR_RETURN_KEY = "synk-path-translate-return";
var TR_RETURN_MS = 10 * 60 * 1e3;
var trReturnSet = (id, to) => {
  try {
    tabStorage()?.setItem(TR_RETURN_KEY, JSON.stringify(to ? { id, at: Date.now(), to } : { id, at: Date.now() }));
  } catch {
  }
};
var trReturnClear = () => {
  try {
    tabStorage()?.removeItem(TR_RETURN_KEY);
  } catch {
  }
};
var TR_WAIT_PAGES = ["today", "onboard", "profile", "studyConsent", "translate", "doccheck"];
function trReturnGet() {
  let raw = null;
  try {
    raw = tabStorage()?.getItem(TR_RETURN_KEY) ?? null;
  } catch {
    return null;
  }
  if (raw === null) return null;
  try {
    const v = JSON.parse(raw), age = Date.now() - v.at;
    const known = typeof v.id === "string" && (v.to === "doccheck" ? docCheckItems(v.id) : v.to === void 0 && translateKindOf(v.id));
    if (known && Number.isFinite(age) && age >= 0 && age <= TR_RETURN_MS) return { id: v.id, to: v.to === "doccheck" ? "doccheck" : "translate" };
  } catch {
  }
  trReturnClear();
  return null;
}
function trResume() {
  if (S.page === "translate" || S.page === "doccheck") {
    if (session.status().signedIn) trReturnClear();
    return false;
  }
  if (S.tr || S.dc || S.page !== "today" || !session.status().signedIn || !session.document()?.state || !state.onboarded) return false;
  const back = trReturnGet();
  if (!back || studyLocked() || studyAcct.snapshot().phase === "loading") return false;
  trReturnClear();
  if (back.to === "doccheck") {
    S.dc = newDc(back.id);
    if (!dcDoc()) {
      S.dc = null;
      return false;
    }
  } else {
    S.tr = newTr(back.id);
    S.tr.loginReturn = true;
    if (!trDoc()) {
      S.tr = null;
      return false;
    }
  }
  S.page = back.to;
  return true;
}
async function trRunCheck(tr) {
  if (!tr?.sent || !tr.drafts) return;
  const seq = ++tr.seq;
  tr.check = "checking";
  render(false);
  let reply = null, failed = null;
  try {
    const body = validateTranslateRequest({ action: "check", request_id: crypto.randomUUID(), kind: tr.sent.kind, lines: tr.sent.lines, drafts: tr.drafts.map((d) => d.ko), consent: trConsent(tr) });
    reply = validateCheckReply(await session.translate(body), tr.sent.lines.length);
  } catch (err) {
    failed = err;
  }
  if (trStale(tr, seq)) return;
  if (failed || reply.status !== "done") {
    tr.check = "failed";
    trRender();
    say(accL("다시 옮겨 견주지 못했어요. 초안은 이 화면에 남아 있으니 원문과 직접 견줘 보세요.", "The back-translation check did not finish. The draft stays on this screen; compare it with the original yourself."));
    return;
  }
  Object.assign(tr, { check: "done", compared: reply.compared, rows: draftRows(tr.sent.lines, tr.drafts, reply.lines, tr.sent.slots, trHidden()) });
  trRender();
  const n = tr.rows.filter((r) => r.verdict === "differs" || r.verdict === "unsure").length;
  say(reply.compared ? accL(`견주기를 마쳤어요. 뜻이 달라 보이는 줄 ${n}곳.`, `Check finished. ${n} line(s) may differ in meaning.`) : accL("자동 대조를 하지 못했어요. 원문과 다시 옮긴 몽골어를 직접 견줘 보세요.", "The automatic check did not run. Compare the original and the back-translation yourself."));
}
var PAGES = { today, path, channels, post, univ, univDetail, univCompare, cond, explore, detail, prepare, editor: editor2, help, profile, studyConsent, translate, doccheck, settle: () => settleCtl.page(), care: () => careCtl.page() };
var LOCKED_ACTIONS = ["pickGoal", "step2", "toggle", "finish", "skip", "prepareThis", "confirm", "body", "loc", "setLang", "changeGoal", "prepareJob", "saveJob", "removeJob"];
function render(focus = true) {
  if (composingEl && root.contains(composingEl) && document.activeElement === composingEl) {
    deferredRender = true;
    deferredFocus = deferredFocus || focus;
    return;
  }
  composingEl = null;
  syncStudyOwner();
  syncStudyAccount();
  settleCtl.sync();
  if (S.page === "settle" && !settleOn()) S.page = "today";
  careCtl.sync();
  if (S.page === "care" && (!settleOn() || !careCtl.open())) S.page = "today";
  if (!STUDY_ON && (S.page === "univ" || UNIV_PAGES.includes(S.page))) S.page = "today";
  if (!CHANNEL_ON && (S.page === "channels" || S.page === "post")) S.page = "today";
  if (S.tr && S.tr.owner !== ownerKey()) {
    const had = S.tr.phase !== "edit" || S.tr.text;
    const sameAccount = ownerAccount(S.tr.owner) !== "" && ownerAccount(S.tr.owner) === ownerAccount(ownerKey());
    if (had) {
      S.tr = null;
      if (S.page === "translate") S.flash = esc14(trMsg("account"));
    } else S.tr = { ...newTr(S.tr.docId), ...S.tr.loginReturn && sameAccount ? { loginReturn: true } : {} };
  }
  if (S.page === "translate" && (!S.tr || !trDoc())) {
    S.tr = null;
    S.page = STUDY_ON ? "path" : "today";
  }
  if (S.dc && S.dc.owner !== ownerKey()) {
    const had = S.dc.phase !== "edit" || S.dc.text;
    if (had) {
      S.dc = null;
      if (S.page === "doccheck") S.flash = esc14(dcMsg("account"));
    } else S.dc = newDc(S.dc.docId);
  }
  if (S.page === "doccheck" && (!S.dc || !dcDoc())) {
    S.dc = null;
    S.page = STUDY_ON ? "path" : "today";
  }
  if (trResume()) focus = true;
  const accSt = session.status();
  const ae = document.activeElement;
  const keepId = !focus && ae && root.contains(ae) ? ae.id : "";
  let selS = null, selE = null;
  if (keepId) {
    try {
      selS = ae.selectionStart;
      selE = ae.selectionEnd;
    } catch {
      selS = selE = null;
    }
  }
  if (accSt.signedIn && !session.document()?.state) {
    S.page = "profile";
    S.draft = null;
  }
  if (!S.draft) S.draft = newDraft();
  document.documentElement.lang = state.lang;
  const main = S.page === "onboard" ? onboard() : S.page === "today" ? today() : S.page === "editor" ? editor2() : `<main class="content" id="main">${notices(S.page === "profile")}${PAGES[S.page]()}</main>`;
  const openFolds = focus ? [] : [...root.querySelectorAll("[data-fold]")].filter((d) => d.open).map((d) => d.getAttribute("data-fold"));
  root.innerHTML = shell(main);
  for (const f of openFolds) {
    const d = root.querySelector(`[data-fold="${f}"]`);
    if (d) d.open = true;
  }
  S.drop = false;
  if (!accSt.canEdit) {
    root.querySelectorAll("[data-action]").forEach((c) => {
      if (LOCKED_ACTIONS.includes(c.dataset.action) && "disabled" in c) c.disabled = true;
    });
    const ackLock = root.querySelector("#ack");
    if (ackLock) ackLock.disabled = true;
  }
  if (keepId) {
    const n = document.getElementById(keepId);
    if (n && !n.disabled) {
      n.focus();
      if (selS != null && typeof n.setSelectionRange === "function") {
        try {
          n.setSelectionRange(selS, selE ?? selS);
        } catch {
        }
      }
    }
  }
  const h1 = root.querySelector("h1");
  const h1Text = h1 ? h1.textContent.replace(/\s+/g, " ").trim() : "";
  document.title = `${h1Text} · PATH`;
  if (focus && h1) {
    h1.focus();
    say(h1Text);
  }
  sway();
}
var toTop = () => {
  try {
    if (typeof scrollTo === "function") scrollTo(0, 0);
  } catch {
  }
};
function go(page) {
  if (S.page === "translate" && page !== "translate") {
    if (S.tr?.phase === "draft" && !confirm(state.lang === "en" ? "Leaving this page deletes the draft. It is not stored anywhere. Leave?" : "이 화면을 떠나면 초안이 지워져요. 어디에도 저장하지 않아요. 떠날까요?")) return;
    if (S.tr?.phase === "sending" && !confirm(state.lang === "en" ? "The draft is still being made. If you leave, it is discarded and one of today’s 10 may still be used. Leave?" : "초안을 만드는 중이에요. 지금 떠나면 초안은 버려지고 오늘 한 장이 쓰일 수 있어요. 떠날까요?")) return;
    S.tr = null;
    trReturnClear();
  } else if (S.page === "doccheck" && page !== "doccheck") {
    if (S.dc?.phase === "done" && !confirm(accL("이 화면을 떠나면 찾은 줄과 붙여 넣은 글이 지워져요. 어디에도 저장하지 않아요. 떠날까요?", "Leaving this page deletes the result and the pasted text. They are not stored anywhere. Leave?"))) return;
    if (S.dc?.phase === "sending" && !confirm(accL("글에서 찾는 중이에요. 지금 떠나면 결과는 버려지고 오늘 한 번이 쓰일 수 있어요. 떠날까요?", "The search is still running. If you leave, the result is discarded and one of today’s 10 may still be used. Leave?"))) return;
    S.dc = null;
    trReturnClear();
  } else if (!TR_WAIT_PAGES.includes(page)) trReturnClear();
  if (S.page === "path" && page !== "path") S.serviceFees = {};
  S.drop = MOTION && page !== S.page && (page === "onboard" || page === "today");
  S.page = page;
  S.flash = null;
  S.dateNote = null;
  S.docFull = false;
  S.error = null;
  S.copyMsg = null;
  S.studyText = {};
  S.studyErrors = {};
  render();
  toTop();
}
function ensureTask(oppId) {
  const o = oppById(oppId);
  if (!o || !session.status().canEdit) return null;
  const id = o.goal + "-" + o.id;
  if (!state.tasks.some((x) => x.id === id) && !commit(upsertTask(state, { id, goal: o.goal, sourceId: o.id, body: "" }))) return null;
  return id;
}
function jobsHtml(feed) {
  return renderJobs({
    feed,
    lang: state.lang,
    savedJobs: session.document()?.savedJobs || [],
    query: S.jobQuery ?? "",
    queryText: S.jobQueryText,
    board: S.jobBoard || "all",
    onlySaved: !!S.onlySaved,
    page: S.jobPage || 0,
    canEdit: session.status().canEdit
  });
}
var jobsFeed = createJobsFeed({
  configUrl: "./config.json",
  autoRefresh: true,
  onChange(feed) {
    const homeNoticeChanged = S.page === "today" && state.primaryGoal === "job" && Boolean(root.querySelector("p.off")) !== (feed.status === "disabled");
    const jobs = root.querySelector("section.jobs");
    if (homeNoticeChanged) return render(false);
    if (!jobs) return;
    const active = document.activeElement;
    const hadJobFocus = jobs.contains(active);
    const fragment = document.createElement("div");
    fragment.innerHTML = jobsHtml(feed);
    const replacement = fragment.querySelector("section.jobs");
    const refresh = jobs.querySelector("#job-refresh");
    const nextRefresh = replacement.querySelector("#job-refresh");
    if (refresh && nextRefresh) {
      jobs.setAttribute("aria-busy", replacement.getAttribute("aria-busy"));
      refresh.setAttribute("aria-disabled", nextRefresh.getAttribute("aria-disabled"));
      if (refresh.textContent !== nextRefresh.textContent) refresh.textContent = nextRefresh.textContent;
      updateJobSections(jobs, replacement);
    } else {
      if (hadJobFocus && active === composingEl) return render(false);
      jobs.replaceWith(replacement);
    }
    if (!hadJobFocus || root.contains(active)) return;
    const control = active.id && document.getElementById(active.id);
    const next = control && !control.disabled ? control : root.querySelector("#jobs-heading");
    next?.focus({ preventScroll: true });
  }
});
var resumeJobsRefresh = () => {
  if (!document.hidden) void jobsFeed.refreshIfDue();
};
document.addEventListener?.("visibilitychange", resumeJobsRefresh);
globalThis.addEventListener?.("pageshow", resumeJobsRefresh);
var SETTLE_LINKS = OFFICIAL_LINKS.filter((l) => l.id === "hikorea").map((l) => ({ title: l.title, url: l.url }));
var settleOn = () => state.primaryGoal === "student";
var settleCtl = createSettleController({
  root,
  session,
  storage: tabStorage(),
  render,
  go,
  say,
  lang: () => state.lang,
  confirm: (m) => confirm(m),
  now: () => Date.now(),
  // 시작 직후(studySettled 전)와 계정 확인이 실패한 동안은 로그아웃으로 보지 않는다: 계정 주인의 값을 지우지 않고 가린다.
  signedOut: () => studySettled && ["signed-out", "unconfigured"].includes(session.status().accountStatus),
  links: () => SETTLE_LINKS,
  download(text2, filename, type) {
    const url = URL.createObjectURL(new Blob([text2], { type }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3e4);
  }
});
var careCtl = createCareController({
  root,
  session,
  render,
  go,
  say,
  lang: () => state.lang,
  confirm: (m) => confirm(m),
  now: () => Date.now(),
  eligible: () => settleOn() && studySettled
});
try {
  const settleAgain = () => {
    if (!document.hidden && settleCtl.dayChanged() | careCtl.weekChanged()) render(false);
  };
  document.addEventListener?.("visibilitychange", settleAgain);
  globalThis.addEventListener?.("pageshow", settleAgain);
} catch {
}
var ACT = {
  noop() {
  },
  async refreshJobs(el) {
    if (el.getAttribute("aria-disabled") !== "true") await jobsFeed.load();
  },
  searchJobs() {
    const v = root.querySelector("#job-query")?.value ?? S.jobQueryText ?? "";
    S.jobQueryText = v;
    S.jobQuery = v;
    S.jobPage = 0;
    render(false);
    root.querySelector("#job-query")?.focus();
  },
  jobPage(el) {
    const n = Number(el.dataset.value ?? el.dataset.page);
    if (!Number.isInteger(n) || n < 0) return;
    S.jobPage = n;
    render(false);
  },
  saveJob(el) {
    const entry = findJobEntry(el.dataset.id);
    if (!entry || !session.status().canEdit) return;
    localMutation = true;
    try {
      session.saveJob(entry);
      state = session.document().state;
    } finally {
      localMutation = false;
    }
    render(false);
  },
  removeJob(el) {
    if (!session.status().canEdit) return;
    localMutation = true;
    try {
      session.removeJob(el.dataset.id);
      state = session.document().state;
    } finally {
      localMutation = false;
    }
    render(false);
  },
  prepareJob(el) {
    const entry = findJobEntry(el.dataset.id);
    if (!entry || !session.status().canEdit) return;
    localMutation = true;
    try {
      session.saveJob(entry);
      state = session.document().state;
    } finally {
      localMutation = false;
    }
    const id = ensureTask(entry.id);
    if (id == null) {
      render(false);
      return;
    }
    S.taskId = id;
    go("editor");
  },
  nav: (el) => {
    if (el.dataset.page === "channels") S.channelId = null;
    if (el.dataset.page !== "today" && S.page !== "translate" && S.page !== "doccheck") trReturnClear();
    go(el.dataset.page);
  },
  univOpen(el) {
    S.univId = el.dataset.id;
    go("univDetail");
  },
  channelOpen(el) {
    S.channelId = el.dataset.id || null;
    go("channels");
  },
  postOpen(el) {
    S.postId = el.dataset.id;
    go("post");
  },
  channelShow(el) {
    const id = el.dataset.id, next = studyWrite(toggleChannel(studyProfile(), id));
    render(false);
    root.querySelector(`[data-action="channelShow"][data-id="${id}"]`)?.focus();
    say(next.channelsOff.includes(id) ? accL("오늘 화면의 새 소식에서 뺐어요.", "Removed from Latest news on Today.") : accL("오늘 화면의 새 소식에 보여요.", "Shown in Latest news on Today."));
  },
  dateToggle(el) {
    const id = el.dataset.id, hit = findDate(CHANNEL_POSTS, id);
    if (!hit) return;
    const cur = studyProfile(), now = /* @__PURE__ */ new Date();
    let msg;
    if (cur.dates.some((x) => x.id === id)) {
      studyWrite(removeDate(cur, id));
      S.dateNote = null;
      msg = accL("다가오는 날에서 뺐어요.", "Removed from Coming up.");
    } else {
      const st = dateStatus(hit.date, now).state;
      if (st === "past" || st === "cancelled") return;
      let base = cur;
      if (base.dates.length >= MAX_DATES) base = keepDates(base, base.dates.filter((x) => {
        const h = findDate(CHANNEL_POSTS, x.id);
        const s2 = h && dateStatus(h.date, now).state;
        return h && s2 !== "past" && s2 !== "cancelled";
      }).map((x) => x.id));
      const r = addDate(base, { id, start: hit.date.start, end: endDay(hit.date) });
      if (r.full) {
        S.dateNote = "full";
        msg = dateNoteText();
      } else {
        S.dateNote = null;
        studyWrite(r.profile);
        msg = studyStore() === "account" ? accL("다가오는 날에 넣었어요. 계정에 저장돼요.", "Added to Coming up. Saved to your account.") : study.persisted() ? accL("이 탭의 다가오는 날에 넣었어요.", "Added to Coming up in this tab.") : accL("이 브라우저에서는 저장할 수 없어 지금 화면에서만 기억해요.", "This browser cannot store it, so it is kept on this screen only.");
      }
    }
    render(false);
    (root.querySelector(`[data-action="dateToggle"][data-id="${id}"]`) || root.querySelector("#sx-dates-h") || root.querySelector(".page-title"))?.focus();
    say(msg);
  },
  dateConfirm(el) {
    const hit = findDate(CHANNEL_POSTS, el.dataset.id);
    if (!hit) return;
    studyWrite(confirmDate(studyProfile(), { id: hit.date.id, start: hit.date.start, end: endDay(hit.date) }));
    render(false);
    const row2 = root.querySelector(`.sx-dayrow-btn[data-date="${hit.date.id}"]`), fold3 = row2 && row2.closest("details");
    if (fold3) fold3.open = true;
    (row2 || root.querySelector("#sx-up-h"))?.focus();
    say(accL("바뀐 날짜를 확인했어요.", "Changed date confirmed."));
  },
  datesClean() {
    const cur = studyProfile();
    studyWrite(keepDates(cur, cur.dates.filter((x) => findDate(CHANNEL_POSTS, x.id)).map((x) => x.id)));
    render(false);
    (root.querySelector("#sx-up-h") || root.querySelector(".page-title"))?.focus();
    say(accL("글에서 빠진 날을 목록에서 지웠어요.", "Removed dates that are no longer in the posts."));
  },
  dateIcs(el) {
    const hit = findDate(CHANNEL_POSTS, el.dataset.id);
    if (!hit) return;
    try {
      const url = URL.createObjectURL(new Blob([icsText(hit.post, hit.date, state.lang)], { type: "text/calendar;charset=utf-8" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `${hit.date.id}.ics`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 3e4);
      if (S.dateNote) {
        S.dateNote = null;
        render(false);
        root.querySelector(`[data-action="dateIcs"][data-id="${hit.date.id}"]`)?.focus();
      }
      say(accL("달력 파일을 내려받았어요. 파일을 열어 달력에 넣으세요.", "Calendar file downloaded. Open it to add the date to your calendar."));
    } catch {
      S.dateNote = "ics";
      render(false);
      root.querySelector(`[data-action="dateIcs"][data-id="${hit.date.id}"]`)?.focus();
      say(dateNoteText());
    }
  },
  studyFilter(el) {
    S.univFilter = STUDY_FILTERS.includes(el.dataset.id) ? el.dataset.id : "all";
    render(false);
    root.querySelector(`[data-action="studyFilter"][data-id="${S.univFilter}"]`)?.focus();
  },
  studySet(el) {
    const key = el.dataset.key, id = el.dataset.id;
    const value2 = key === "topik" ? Number(id) : id;
    const cur = studyProfile();
    studyWrite(setField(cur, key, cur[key] === value2 ? null : value2));
    render(false);
    root.querySelector(`[data-action="studySet"][data-key="${key}"][data-id="${id}"]`)?.focus();
    sayStudyCount();
  },
  studyClear() {
    const cur = studyProfile();
    studyWrite({ ...createProfile(), compare: cur.compare, dates: cur.dates, channelsOff: cur.channelsOff, target: cur.target, docs: cur.docs });
    S.studyText = {};
    S.studyErrors = {};
    render(false);
    root.querySelector('[data-action="studySet"]')?.focus();
    say(accL("조건을 모두 지웠어요.", "All conditions cleared."));
  },
  pathPick(el) {
    const id = el.dataset.id, program = STUDY_PROGRAMS.find((p) => p.id === id), cur = studyProfile();
    if (!program) return;
    let msg;
    if (cur.target === id) {
      studyWrite(setTarget(cur, null).profile);
      msg = accL("이 과정 준비를 그만했어요. 서류 표시는 남겨 둬요.", "Stopped preparing for this program. Your marks are kept.");
    } else {
      const set = docsFor(program, cur), keep = set ? set.all.map((d) => d.id) : [];
      const drop = cur.docs.filter((d) => !keep.includes(d.id)).length;
      if (drop && !confirm(accL(`앞 과정에서 표시한 서류 ${drop}개를 지우고 이 과정으로 바꿀까요?`, `Remove ${drop} mark${drop === 1 ? "" : "s"} from the previous program and switch to this one?`))) return;
      studyWrite(setTarget(cur, id, keep).profile);
      msg = drop ? accL(`이 과정으로 준비해요. 앞 과정의 표시 ${drop}개를 지웠어요.`, `Now preparing for this program. Removed ${drop} earlier mark${drop === 1 ? "" : "s"}.`) : accL("이 과정으로 준비해요. 오늘 화면의 「내 길」에서 서류를 챙길 수 있어요.", "Now preparing for this program. Track the documents in “My path” on Today.");
    }
    resetPathDraft(studyProfile().target);
    render(false);
    (root.querySelector(`[data-action="pathPick"][data-id="${id}"]`) || root.querySelector(".page-title"))?.focus();
    say(msg);
  },
  trOpen(el) {
    const id = el.dataset.id;
    if (!translateKindOf(id)) return;
    S.tr = newTr(id);
    go("translate");
  },
  dcOpen(el) {
    S.dc = newDc(el.dataset.id);
    if (!dcDoc()) {
      S.dc = null;
      return;
    }
    go("doccheck");
  },
  dcLeave() {
    go(STUDY_ON ? "path" : "today");
  },
  dcSend: () => dcSend(),
  dcEdit() {
    if (S.dc?.phase !== "done") return;
    Object.assign(S.dc, { phase: "edit", rows: null, notice: null, seq: S.dc.seq + 1 });
    render(false);
    root.querySelector("#dc-text")?.focus();
  },
  dcFresh() {
    if (S.dc?.phase !== "done") return;
    Object.assign(S.dc, { phase: "edit", rows: null, notice: null, text: "", agree: false, guardian: false, seq: S.dc.seq + 1 });
    render(false);
    root.querySelector("#dc-text")?.focus();
  },
  // 면접 연습은 다른 쪽이다. 같은 탭에서 옮겨야 로그인이 이어진다. 넘기는 것은 고른 과정과 TOPIK 급수뿐이다.
  interviewOpen(el) {
    const program = el.dataset.id;
    if (!Object.hasOwn(INTERVIEW_PROGRAMS, program)) return;
    const topik = studyProfile().topik;
    try {
      tabStorage()?.setItem("synk-path-interview", JSON.stringify({ program, topik: Number.isInteger(topik) ? topik : 0 }));
    } catch {
    }
    location.assign("../interview/study/");
  },
  trLeave() {
    go(STUDY_ON ? "path" : "today");
  },
  trSend: () => trSend(),
  // 「다시 견주기」 단추는 다시 그리면 사라지므로 초점을 쪽 제목에 먼저 둔다(제목은 id가 있어 다시 그려도 남는다).
  trRecheck: () => {
    if (S.tr?.phase !== "draft") return;
    root.querySelector("#tr-title")?.focus();
    say(accL("다시 몽골어로 옮겨 원문과 견주는 중이에요.", "Translating back into Mongolian to compare again."));
    return trRunCheck(S.tr);
  },
  trFlagged() {
    if (!S.tr) return;
    S.tr.onlyFlagged = !S.tr.onlyFlagged;
    render(false);
    root.querySelector('[data-action="trFlagged"]')?.focus();
  },
  async trCopy() {
    const found = trDoc();
    if (!S.tr?.rows || !found) return;
    const tr = S.tr;
    try {
      await navigator.clipboard.writeText(draftText(tr.rows, found.doc.name));
      tr.copied = "copied";
    } catch {
      tr.copied = "copyFail";
    }
    if (S.tr !== tr) return;
    render(false);
    root.querySelector('[data-action="trCopy"]')?.focus();
    say(tr.copied === "copied" ? accL("초안을 복사했어요. 맨 위와 맨 아래에 「번역 초안」 표시가 함께 들어가요.", "Copied the draft. The “translation draft” label is included at the top and bottom.") : accL("복사하지 못했어요. 「초안 내려받기」를 써 주세요.", "Could not copy. Use “Download draft”."));
  },
  trDownload() {
    const found = trDoc();
    if (!S.tr?.rows || !found) return;
    const kind = S.tr.sent?.kind === "transcript" ? "성적증명서" : "졸업증명서";
    const url = URL.createObjectURL(new Blob([draftText(S.tr.rows, found.doc.name)], { type: "text/plain;charset=utf-8" }));
    let a = null;
    try {
      a = document.createElement("a");
      a.href = url;
      a.download = `번역초안_${kind}_${accStamp()}.txt`;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
    } finally {
      a?.remove();
      setTimeout(() => URL.revokeObjectURL(url), 6e4);
    }
  },
  trEdit() {
    if (!S.tr) return;
    if (S.tr.phase === "draft" && !confirm(accL("초안이 지워져요. 붙여 넣은 글은 남겨요. 글을 고칠까요?", "The draft will be deleted. The pasted text stays. Edit the text?"))) return;
    Object.assign(S.tr, { phase: "edit", rows: null, drafts: null, sent: null, check: "idle", compared: false, onlyFlagged: false, notice: null, copied: null, seq: S.tr.seq + 1 });
    render(false);
    root.querySelector("#tr-text")?.focus();
  },
  trFresh() {
    if (!S.tr) return;
    if ((S.tr.phase === "draft" || S.tr.text) && !confirm(accL("붙여 넣은 글과 초안을 모두 지울까요?", "Delete the pasted text and the draft?"))) return;
    const id = S.tr.docId, keep = { age: S.tr.age, remaining: S.tr.remaining, loginReturn: S.tr.loginReturn };
    S.tr = { ...newTr(id), remaining: keep.remaining, age: keep.age, ...keep.loginReturn ? { loginReturn: true } : {} };
    render(false);
    root.querySelector("#tr-text")?.focus();
  },
  docToggle(el) {
    const id = el.dataset.id, cur = studyProfile(), r = toggleDoc(cur, id, /* @__PURE__ */ new Date());
    if (r.full) {
      S.docFull = true;
      render(false);
      root.querySelector(`[data-action="docToggle"][data-id="${id}"]`)?.focus();
      say(accL("표시가 예순 개라 더 넣을 수 없어요. 다른 과정의 표시를 뺀 뒤 넣어 주세요.", "You already have 60 marks. Remove some from another program first."));
      return;
    }
    S.docFull = false;
    const next = studyWrite(r.profile), t2 = pathTarget({ ...pathView(), profile: next });
    render(false);
    const btn2 = root.querySelector(`[data-action="docToggle"][data-id="${id}"]`), fold3 = btn2 && btn2.closest("details");
    if (fold3) fold3.open = true;
    btn2?.focus();
    const doc2 = t2 && t2.set.mine.find((d) => d.id === id), c = doc2 ? stageCounts(t2.set, next)[doc2.stage] : null;
    const count = c ? accL(` 이 묶음 ${c.n}/${c.total}.`, ` ${c.n} of ${c.total} in this group.`) : "";
    say((r.on ? accL("준비했어요로 표시했어요.", "Marked as ready.") : accL("표시를 뺐어요.", "Mark removed.")) + count);
  },
  studyCompare(el) {
    const id = el.dataset.id, cur = studyProfile(), before = cur.compare.length;
    const next = studyWrite(toggleCompare(cur, id, STUDY_IDS));
    render(false);
    (root.querySelector(`[data-action="studyCompare"][data-id="${id}"]`) || root.querySelector("h1"))?.focus();
    const n = next.compare.length;
    say(n === before ? accL("세 곳까지 담을 수 있어요.", "You can compare up to 3.") : n < before ? accL(`비교에서 뺐어요. 지금 ${n}곳을 담았어요.`, `Removed from compare. ${n} in compare now.`) : accL(`비교에 담았어요. 지금 ${n}곳을 담았어요.`, `Added to compare. ${n} in compare now.`));
  },
  setLang(el) {
    const id = el.dataset.id === "en" ? "en" : "ko";
    const back = () => {
      const same2 = root.querySelector(`[data-action="setLang"][data-id="${id}"]`);
      (same2 && same2.offsetParent !== null ? same2 : root.querySelector('[data-action="setLang"][aria-pressed="false"]') || same2)?.focus();
    };
    if (!session.status().canEdit) {
      render(false);
      back();
      return;
    }
    const ok = commit(updateProfile(state, { lang: id }));
    if (ok) S.flash = null;
    render(false);
    back();
    if (ok) say(t("langLabel"));
  },
  pickGoal(el) {
    if (!session.status().canEdit) return;
    const g = goalById(el.dataset.id);
    S.draft.primaryGoal = g.id;
    S.draft.location = g.defaultLocation;
    S.draft.interests = S.draft.interests.filter((i) => g.interests.some((x) => x.id === i));
    S.draft.secondaryGoals = S.draft.secondaryGoals.filter((x) => x !== g.id);
    render(false);
    root.querySelector(`[data-action="pickGoal"][data-id="${g.id}"]`)?.focus();
    say(pick(g.label));
    kick(g.id, 70);
  },
  step2() {
    if (S.draft.primaryGoal) {
      S.step = 2;
      render();
      toTop();
    }
  },
  step1() {
    S.step = 1;
    render();
    toTop();
  },
  skip() {
    if (!session.status().canEdit) return;
    if (!commit(updateProfile(state, { onboarded: true, primaryGoal: null }))) {
      render(false);
      return;
    }
    S.filter = "all";
    go("today");
  },
  cancelOnboard() {
    S.draft = newDraft();
    if (state.onboarded) go("profile");
    else {
      S.step = 1;
      render();
    }
  },
  toggle(el) {
    if (!session.status().canEdit) return;
    const arr = S.draft[el.dataset.key], id = el.dataset.id, i = arr.indexOf(id);
    if (i < 0) arr.push(id);
    else arr.splice(i, 1);
    el.setAttribute("aria-pressed", String(i < 0));
  },
  finish() {
    if (!session.status().canEdit || !S.draft.primaryGoal) return;
    if (!commit(updateProfile(state, { ...S.draft, onboarded: true }))) {
      render(false);
      return;
    }
    S.step = 1;
    S.filter = state.primaryGoal || "all";
    S.help = state.primaryGoal || "study";
    go("today");
  },
  exploreGoal(el) {
    S.filter = el.dataset.id;
    S.practiceOpen = true;
    go("explore");
  },
  filter(el) {
    S.filter = el.dataset.id;
    render(false);
    root.querySelector(`[data-action="filter"][data-id="${el.dataset.id}"]`)?.focus();
  },
  compare(el) {
    const id = el.dataset.id, i = S.compare.indexOf(id);
    if (i >= 0) S.compare.splice(i, 1);
    else if (S.compare.length < 3) S.compare.push(id);
    else return say(t("compareMax"));
    render(false);
    root.querySelector(`[data-action="compare"][data-id="${id}"]`)?.focus();
    say(`${t("compareTitle")} ${S.compare.length}/3`);
  },
  clearCompare() {
    S.compare = [];
    render(false);
    say(t("clearCompare"));
  },
  detail(el) {
    S.oppId = el.dataset.id;
    go("detail");
  },
  prepareThis(el) {
    const id = ensureTask(el.dataset.id);
    if (id == null) {
      render(false);
      return;
    }
    S.taskId = id;
    go("editor");
  },
  openTask(el) {
    S.taskId = el.dataset.id;
    go("editor");
  },
  confirm() {
    const body = root.querySelector("#body").value, ack = root.querySelector("#ack").checked;
    const err = !body.trim() ? "needBody" : !ack ? "needCheck" : null;
    if (err) {
      S.error = err;
      render(false);
      root.querySelector(err === "needBody" ? "#body" : "#ack").focus();
      return;
    }
    if (!session.status().canEdit) return;
    if (!saveBody(body)) {
      render(false);
      return;
    }
    const next = confirmTask(state, S.taskId);
    if (!next) return;
    if (!commit(next)) {
      render(false);
      return;
    }
    S.error = null;
    S.flash = t("confirmed");
    render();
    say(t("confirmed"));
    kick(state.tasks.find((x) => x.id === S.taskId)?.goal, 90);
  },
  copy() {
    const txt = helpTemplate(S.help);
    const done = (m) => {
      S.copyMsg = m;
      render(false);
      say(t(m));
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(txt).then(() => done("copied"), () => done("copyFail"));
    else done("copyFail");
  },
  changeGoal() {
    if (!session.status().canEdit) return;
    S.draft = newDraft();
    S.step = 1;
    go("onboard");
  },
  clear() {
    return ACT.clearGuest();
  },
  reset() {
    return ACT.clearGuest();
  }
};
for (const [k, f] of Object.entries(settleCtl.actions)) {
  if (Object.hasOwn(ACT, k)) throw new Error("settle action name clash: " + k);
  ACT[k] = f;
}
for (const [k, f] of Object.entries(careCtl.actions)) {
  if (Object.hasOwn(ACT, k)) throw new Error("care action name clash: " + k);
  ACT[k] = f;
}
function sayStudyCount() {
  say(studyCountSay(studyView()));
}
var studySayTimer = null;
function studyInput(el) {
  const key = el.dataset.key;
  if (key !== "gradePct" && key !== "fundsWon") return;
  const v = parseWhole(el.value, 0, key === "gradePct" ? GRADE_MAX : FUNDS_MAX_MAN);
  S.studyText = { ...S.studyText, [key]: el.value };
  if (v === void 0) S.studyErrors = { ...S.studyErrors, [key]: true };
  else {
    const { [key]: _gone, ...rest } = S.studyErrors;
    S.studyErrors = rest;
    if (!studyLocked()) studyWrite(setField(studyProfile(), key, v === null ? null : key === "fundsWon" ? v * 1e4 : v));
  }
  const bad = !!S.studyErrors[key];
  if (bad) el.setAttribute("aria-invalid", "true");
  else el.removeAttribute("aria-invalid");
  const hint = root.querySelector(`#${el.id}-hint`);
  if (hint) {
    hint.textContent = condHint(state.lang, key, bad);
    hint.setAttribute("class", bad ? "sx-hint is-error" : "sx-hint");
  }
  const result = root.querySelector("#sx-cond-result");
  if (result) result.innerHTML = renderCondResult(condView());
  const note = root.querySelector(".sx-store");
  if (note && !study.persisted() && !/is-warn/.test(note.getAttribute("class") || "")) {
    render(false);
    return;
  }
  if (studySayTimer) clearTimeout(studySayTimer);
  studySayTimer = setTimeout(() => {
    studySayTimer = null;
    if (S.page !== "cond") return;
    if (S.studyErrors[key]) say(condHint(state.lang, key, true));
    else sayStudyCount();
  }, 900);
}
function saveBody(body) {
  const task = state.tasks.find((x) => x.id === S.taskId);
  if (!task) return false;
  if (task.body === body) return true;
  if (!session.status().canEdit) return false;
  let next = upsertTask(state, { id: task.id, goal: task.goal, sourceId: task.sourceId, body });
  if (!next) return false;
  if (task.confirmedAt) next = { ...next, tasks: next.tasks.map((x) => x.id === task.id ? { ...x, confirmedAt: null } : x) };
  if (!commit(next)) return false;
  const ackEl = root.querySelector("#ack");
  if (ackEl) ackEl.checked = false;
  if (task.confirmedAt) {
    const st = root.querySelector("#task-status");
    if (st) st.innerHTML = statusHtml({ confirmedAt: null });
    S.flash = null;
    root.querySelector("#flash")?.remove();
    root.querySelector("#confirmed-result")?.remove();
    const sl = root.querySelector("#seal-slot");
    if (sl) {
      sl.textContent = t("sealSlot");
      sl.classList?.remove("is-sealed");
    }
    say(t("editInvalid"));
  }
  return true;
}
function downloadPath(data, filename) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  let a = null;
  try {
    a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
  } finally {
    a?.remove();
    setTimeout(() => URL.revokeObjectURL(url), 6e4);
  }
}
function requestCurrentBackup(useRemote, name) {
  pendingBackup = null;
  const snap = session.exportCurrent();
  downloadPath(snap, name);
  if (snap && snap.backupToken) pendingBackup = { snap, useRemote, owner: ownerKey() };
  return !!pendingBackup;
}
var accL = (ko, en) => state.lang === "en" ? en : ko;
var accOk = (r) => r !== false && r?.ok !== false;
var accStamp = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
Object.assign(ACT, {
  studyConsentOpen() {
    S.consentReturn = S.page === "studyConsent" ? S.consentReturn : S.page;
    S.consentMinor = null;
    S.consentGuardian = false;
    S.consentError = "";
    go("studyConsent");
  },
  consentAge(el) {
    if (S.consentBusy) return;
    S.consentMinor = el.dataset.id === "minor";
    if (!S.consentMinor) S.consentGuardian = false;
    S.consentError = "";
    render(false);
    root.querySelector(`[data-action="consentAge"][data-id="${el.dataset.id}"]`)?.focus();
  },
  consentGuardian() {
    if (S.consentBusy) return;
    S.consentGuardian = !S.consentGuardian;
    render(false);
    root.querySelector('[data-action="consentGuardian"]')?.focus();
  },
  async consentSave() {
    if (S.consentBusy || S.consentMinor === null || S.consentMinor && !S.consentGuardian) return;
    S.consentBusy = true;
    S.consentError = "";
    render(false);
    const id = studyAcctId, ok = await studyAcct.give({ profile: tabStudyProfile(), minor: S.consentMinor, lang: state.lang === "en" ? "en" : "ko" });
    S.consentBusy = false;
    if (ok === "exists" && id === studyAcctId) {
      S.consentAsk = false;
      studyCompared = null;
      settleStudy(studyAcct.snapshot());
      go(STUDY_PAGES.includes(S.consentReturn) || S.consentReturn === "profile" ? S.consentReturn : "today");
      S.flash = accL("이 계정에는 이미 계정에 저장한 조건이 있어요. 그 조건을 이어서 써요.", "This account already has saved conditions. Continuing with them.");
      render(false);
      say(S.flash);
      return;
    }
    if (ok !== true || id !== studyAcctId) {
      S.consentError = accL("계정에 저장하지 못했어요. 조건은 이 탭에 그대로 있어요. 잠시 뒤 다시 시도해 주세요.", "Could not save to your account. Your conditions are still in this tab. Please try again later.");
      render(false);
      say(S.consentError);
      return;
    }
    seenSet(id);
    refusedSet(null);
    S.consentRefused = false;
    studyCompared = id;
    study.clear();
    study.setOwner(id);
    S.consentAsk = false;
    S.studyChoice = false;
    const back = STUDY_PAGES.includes(S.consentReturn) || S.consentReturn === "profile" ? S.consentReturn : "today";
    go(back);
    S.flash = accL("계정에 저장했어요. 다른 기기에서도 이어서 볼 수 있어요.", "Saved to your account. You can continue on other devices.");
    render(false);
    say(S.flash);
  },
  consentRefuse() {
    if (S.consentBusy) return;
    S.consentRefused = true;
    refusedSet(studyAcctId);
    S.consentAsk = false;
    if (S.page === "studyConsent") go(STUDY_PAGES.includes(S.consentReturn) || S.consentReturn === "profile" ? S.consentReturn : "today");
    S.flash = accL("이 탭에만 둘게요. 내 정보에서 언제든 계정에 저장할 수 있어요.", "Kept in this tab only. You can save to your account any time on the Profile page.");
    render(false);
    say(S.flash);
  },
  async studyAccountDelete() {
    if (!confirm(accL("계정에 저장한 「내 조건」 · 「다가오는 날」 · 고른 과정 · 서류 표시를 지우고 동의를 거둬요. 지울까요?", "Delete the conditions, upcoming dates, program and marks saved to your account and withdraw your consent?"))) return;
    const ok = await studyAcct.remove();
    if (ok) {
      seenSet(null);
      S.consentRefused = true;
      refusedSet(studyAcctId);
      S.studyChoice = false;
      studyCompared = null;
      studyAcct.clearNotice();
    }
    S.flash = ok ? accL("계정의 유학 준비 자료를 지웠어요. 이제 넣는 조건은 이 탭에만 남아요.", "Deleted your study data from the account. Conditions you add now stay in this tab only.") : accL("지우지 못했어요. 잠시 뒤 다시 시도해 주세요.", "Could not delete. Please try again later.");
    render(false);
    say(S.flash);
  },
  async studyAccountRetry() {
    await studyAcct.retry();
    render(false);
  },
  studyUseAccount() {
    study.clear();
    if (studyAcctId) study.setOwner(studyAcctId);
    S.studyChoice = false;
    S.flash = accL("계정에 저장된 조건을 써요.", "Using the conditions saved to your account.");
    render(false);
    say(S.flash);
  },
  studyUseTab() {
    const tabP = tabStudyProfile();
    if (!hasStudyData(tabP)) {
      ACT.studyUseAccount();
      return;
    }
    const next = normalizeProfile({ ...tabP, v: 1 });
    try {
      studyAcct.write(next, () => next);
    } catch {
      return;
    }
    study.clear();
    if (studyAcctId) study.setOwner(studyAcctId);
    S.studyChoice = false;
    S.flash = accL("이 탭의 조건으로 계정을 바꿨어요.", "Replaced your account conditions with this tab.");
    render(false);
    say(S.flash);
  },
  studyNoticeClose() {
    studyAcct.clearNotice();
    render(false);
  },
  async studyDraftAccount() {
    await studyAcct.useAccount();
    S.flash = accL("계정에 저장된 조건을 써요.", "Using the conditions saved to your account.");
    render(false);
    say(S.flash);
  },
  async studyDraftPick() {
    const d = studyAcct.snapshot().localDrafts[0];
    if (!d) return;
    const ok = await studyAcct.pickDraft(d.id);
    S.flash = ok ? accL("남은 변경을 계정에 올려요.", "Sending the unsent changes to your account.") : accL("남은 변경을 찾지 못했어요. 계정 것을 써요.", "Could not find the unsent changes. Using the account.");
    render(false);
    say(S.flash);
  },
  accountSignIn: async () => {
    if (S.page === "translate" && S.tr) trReturnSet(S.tr.docId);
    else if (S.page === "doccheck" && S.dc && docCheckItems(S.dc.docId)) trReturnSet(S.dc.docId, "doccheck");
    try {
      if (!await session.signIn()) trReturnClear();
    } catch (err) {
      trReturnClear();
      throw err;
    }
  },
  accountSignOut: async () => {
    if (studyAcct.snapshot().pending) {
      await studyAcct.retry();
      if (studyAcct.snapshot().pending) {
        if (!confirm(accL("계정에 아직 올라가지 않은 조건 변경이 있어요. 로그아웃하면 이 변경은 지워져요. 로그아웃할까요?", "Some condition changes are not in your account yet. Signing out deletes them. Sign out?"))) return;
      }
    }
    const studyId = studyAcctId;
    trReturnClear();
    const r = await session.signOut();
    if (!accOk(r)) {
      render(false);
      return;
    }
    studyAcct.discardLocal(studyId);
    S.flash = accL("로그아웃했습니다.", "Signed out.");
    render(false);
    say(S.flash);
  },
  accountRetry: async () => {
    await session.retry();
    render(false);
  },
  accountImport: async () => {
    const r = await session.importGuest();
    if (accOk(r)) {
      S.flash = accL("이 탭의 경로를 계정으로 가져왔습니다.", "Imported this tab's path into your account.");
      say(S.flash);
    }
    render(false);
  },
  accountUseRemote: async () => {
    const st0 = session.status();
    if (st0.signedIn && !st0.loaded && st0.syncStatus === "local-conflict") {
      pendingBackup = null;
      const owner0 = ownerKey();
      const acct0 = st0.accountId;
      const draft0 = S.draft;
      const ok = confirm(accL("이 기기에 보존된 로컬 복구 자료는 지우지 않고 그대로 남아 있어요. 계정에 저장된 자료를 불러올까요?", "The preserved local recovery data on this device is kept and stays available. Load the version saved in your account?"));
      if (!ok) {
        render(false);
        return;
      }
      const st1 = session.status();
      if (S.draft !== draft0 || ownerKey() !== owner0 || st1.accountId !== acct0 || !(st1.signedIn && !st1.loaded && st1.syncStatus === "local-conflict")) {
        S.flash = accL("계정 상태가 바뀌었어요. 내 정보에서 계정 상태를 확인한 뒤 다시 시도해 주세요.", "Your account status changed. Check your account status in Profile and try again.");
        say(S.flash);
        render(false);
        return;
      }
      let r;
      try {
        r = await session.useRemote();
      } catch (e) {
        r = false;
      }
      if (ownerKey() !== owner0 || session.status().accountId !== acct0) {
        S.flash = accL("계정이 바뀌어 작업을 마치지 않았어요. 계정 상태를 확인한 뒤 다시 시도해 주세요.", "The account changed, so the action was not completed. Check your account status and try again.");
      } else if (accOk(r) && session.status().loaded) {
        S.flash = accL("계정 자료를 불러왔어요. 로컬 복구 자료는 이 기기에 그대로 남아 있어요.", "Loaded the account version. The local recovery data is still kept on this device.");
      } else {
        S.flash = accL("계정 자료를 불러오지 못했어요. 연결과 계정 상태를 확인한 뒤 다시 시도해 주세요.", "Could not load the account version. Check your connection and account status, then try again.");
      }
      say(S.flash);
      render(false);
      return;
    }
    if (requestCurrentBackup(true, `path-backup-${accStamp()}.json`)) {
      S.flash = accL("백업 파일 저장을 요청했어요. 파일이 저장된 것을 직접 확인한 뒤 내 정보의 확인 버튼을 누르면 계정 자료를 불러와요.", "A backup file download was requested. After you check the file is saved, use the confirmation button in Profile to load the account version.");
      say(S.flash);
    } else {
      S.flash = accL("아직 계정 자료를 불러올 준비가 되지 않았어요. 잠시 후 다시 시도하거나 계정 상태를 확인해 주세요.", "Not ready to load the account version yet. Try again shortly or check your account status.");
      say(S.flash);
    }
    render(false);
  },
  accountConfirmBackup: async () => {
    const p = pendingBackup;
    if (!p || p.owner !== ownerKey() || !session.status().canConfirmBackup) {
      pendingBackup = null;
      render(false);
      return;
    }
    if (p.useRemote && !confirm(accL("백업 파일이 저장된 것을 확인했다고 표시하고, 계정에 저장된 경로를 불러올까요? 현재 화면의 자료는 바뀝니다.", "Mark that you checked the backup file is saved, and load the path saved in your account? The current view will be replaced."))) {
      render(false);
      return;
    }
    if (!session.confirmBackup(p.snap)) {
      pendingBackup = null;
      S.flash = accL("자료가 바뀌어 이 백업 확인은 더 이상 유효하지 않아요. 다시 내보내 주세요.", "Your data changed, so this backup confirmation is no longer valid. Please export again.");
      render(false);
      say(S.flash);
      return;
    }
    pendingBackup = null;
    if (p.useRemote) {
      const r = await session.useRemote();
      if (accOk(r)) {
        S.flash = accL("계정에 저장된 경로를 불러왔습니다.", "Loaded the path saved in your account.");
        say(S.flash);
      }
    } else {
      S.flash = accL("백업 파일을 확인했다고 표시했어요.", "Marked that you checked the backup file.");
      say(S.flash);
    }
    render(false);
  },
  accountRecover: async (el) => {
    const r = await session.chooseRecovery(el.dataset.id);
    if (accOk(r)) {
      S.flash = accL("선택한 경로로 복구했습니다.", "Restored the selected path.");
      say(S.flash);
    }
    render(false);
  },
  accountExport: () => {
    if (requestCurrentBackup(false, `path-${accStamp()}.json`)) {
      S.flash = accL("백업 파일 저장을 요청했어요. 파일이 저장된 것을 직접 확인했다면 내 정보에서 확인 버튼을 눌러 주세요.", "A backup file download was requested. If you checked the file is saved, use the confirmation button in Profile.");
      say(S.flash);
    }
    render(false);
  },
  accountExportGuest: () => {
    downloadPath(session.exportGuest(), `path-device-${accStamp()}.json`);
    render(false);
  },
  accountExportRemote: async () => {
    downloadPath(await session.exportRemote(), `path-account-${accStamp()}.json`);
    render(false);
  },
  accountExportRecovery: () => {
    downloadPath(session.exportRecovery(), `path-recovery-${accStamp()}.json`);
    render(false);
  },
  clearGuest: () => {
    if (!confirm(accL("이 탭에 저장된 게스트 자료를 지울까요? 계정에 저장된 자료에는 영향이 없습니다.", "Clear the guest data saved in this tab? Data saved in your account is not affected."))) return;
    const r = session.clearGuest();
    if (accOk(r)) {
      study.clear();
      settleCtl.clear();
      S.workHours = {};
      resetPathDraft(null);
      S.studyText = {};
      S.studyErrors = {};
      S.flash = accL("이 탭의 게스트 자료를 지웠습니다.", "Cleared guest data in this tab.");
      say(S.flash);
    }
    render(false);
  }
});
root.addEventListener("click", (e) => {
  const el = e.target.closest("button[data-action]");
  if (!el || el.disabled || !ACT[el.dataset.action]) return;
  if (STUDY_WRITE_ACTS.has(el.dataset.action) && studyLocked()) {
    const m = studyStoreNote();
    S.flash = esc14(m);
    render(false);
    say(m);
    return;
  }
  const fail5 = (err) => {
    const m = getAccountErrorMessage(err, state.lang);
    S.flash = esc14(m);
    render(false);
    say(m);
  };
  try {
    Promise.resolve(ACT[el.dataset.action](el)).catch(fail5);
  } catch (err) {
    fail5(err);
  }
});
function feeEvent(event) {
  return S.page === "path" && root.contains(event.target) && handleServiceFeesEvent(event, { lang: state.lang, serviceFees: S.serviceFees });
}
root.addEventListener("toggle", (e) => {
  if (feeEvent(e)) return;
  if (e.target?.classList?.contains("practice")) S.practiceOpen = !!e.target.open;
}, true);
root.addEventListener("compositionstart", (e) => {
  if (!root.contains(e.target)) return;
  if (compTimer) {
    clearTimeout(compTimer);
    compTimer = null;
  }
  composingEl = e.target;
  composingOwner = ownerKey();
});
root.addEventListener("compositionend", (e) => {
  const el = e.target;
  if (el !== composingEl) return;
  if (compTimer) clearTimeout(compTimer);
  compTimer = setTimeout(() => {
    compTimer = null;
    if (composingEl !== el) return;
    composingEl = null;
    composingOwner = null;
    if (deferredRender) {
      const f = deferredFocus;
      deferredRender = false;
      deferredFocus = false;
      render(f);
    }
  }, 0);
});
root.addEventListener("input", (e) => {
  if (!root.contains(e.target)) return;
  if (e.isComposing) {
    if (composingEl !== e.target) {
      composingEl = e.target;
      composingOwner = ownerKey();
    }
  }
  if (composingEl === e.target && composingOwner !== ownerKey()) return;
  if (feeEvent(e)) return;
  if (e.target.dataset.action === "jobQuery") {
    S.jobQueryText = e.target.value;
    return;
  }
  if (settleCtl.input(e.target)) return;
  if (e.target.dataset.action === "trText") {
    if (!S.tr || S.tr.phase === "sending") return;
    S.tr.text = e.target.value;
    const cnt = root.querySelector("#tr-count");
    if (cnt) cnt.textContent = countText(S.tr.text, state.lang === "en");
    const btn2 = root.querySelector('[data-action="trSend"]');
    if (btn2) btn2.disabled = !trCanSend(S.tr);
    if (S.tr.error) {
      S.tr.error = null;
      e.target.removeAttribute("aria-invalid");
      e.target.setAttribute("aria-describedby", "tr-count");
      root.querySelector("#tr-err")?.remove();
    }
    return;
  }
  if (e.target.dataset.action === "dcText") {
    if (!S.dc || S.dc.phase === "sending") return;
    S.dc.text = e.target.value;
    const cnt = root.querySelector("#dc-count");
    if (cnt) cnt.textContent = countText(S.dc.text, state.lang === "en");
    const btn2 = root.querySelector('[data-action="dcSend"]');
    if (btn2) btn2.disabled = !dcCanSend(S.dc);
    if (S.dc.error) {
      S.dc.error = null;
      e.target.removeAttribute("aria-invalid");
      e.target.setAttribute("aria-describedby", "dc-count");
      root.querySelector("#dc-err")?.remove();
    }
    return;
  }
  if (e.target.dataset.action === "studyInput") {
    try {
      studyInput(e.target);
    } catch (err) {
      const m = getAccountErrorMessage(err, state.lang);
      S.flash = esc14(m);
      render(false);
      say(m);
    }
    return;
  }
  if (e.target.dataset.action === "body") {
    const v = e.target.value, ss = e.target.selectionStart, se = e.target.selectionEnd;
    if (!saveBody(v)) {
      render(false);
      const b = root.querySelector("#body");
      if (b && b.value !== v) {
        b.value = v;
        if (document.activeElement === b) {
          try {
            b.setSelectionRange(ss, se);
          } catch {
          }
        }
      }
      return;
    }
    const cnt = root.querySelector("#count");
    if (cnt) cnt.textContent = countText2(v);
    if (S.error === "needBody" && e.target.value.trim()) {
      S.error = null;
      e.target.removeAttribute("aria-invalid");
      const err = root.querySelector("#edit-err");
      if (err) err.textContent = "";
    }
  }
});
root.addEventListener("change", (e) => {
  const a = e.target.dataset.action;
  if (feeEvent(e)) return;
  if (a === "workHoursChange" && S.page === "post") {
    S.workHours[e.target.dataset.key] = e.target.value;
    render(false);
    const result = root.querySelector("[data-work-result]")?.querySelector("strong");
    if (result) say(result.textContent);
    return;
  }
  if (e.target.dataset.admissionField && S.page === "path") {
    const key = e.target.dataset.admissionField;
    S.admission[key] = e.target.value;
    if (key === "targetTerm") delete S.admission.roundStart;
    render(false);
    const summary = pathPlanSay(pathView());
    if (summary) say(summary);
    return;
  }
  if (settleCtl.change(e.target)) return;
  if (careCtl.change(e.target)) return;
  if (a === "loc") {
    if (session.status().canEdit) S.draft.location = e.target.value;
  } else if (a === "jobBoard") {
    S.jobBoard = e.target.value || "all";
    S.jobPage = 0;
    render(false);
    root.querySelector('[data-action="jobBoard"]')?.focus();
  } else if (a === "savedJobs") {
    S.onlySaved = !!e.target.checked;
    S.jobPage = 0;
    render(false);
    root.querySelector('[data-action="savedJobs"]')?.focus();
  } else if (a === "topic") {
    S.help = e.target.value;
    S.copyMsg = null;
    render(false);
    root.querySelector("#topic")?.focus();
  } else if (S.dc && a === "dcMark") {
    const i = Number(e.target.dataset.value);
    if (Number.isInteger(i) && i >= 0) {
      const key = dcMarkKey(state.lang, i);
      if (e.target.checked) S.dc.marks.add(key);
      else S.dc.marks.delete(key);
    }
  } else if (S.dc && S.dc.phase !== "sending" && ["dcAge", "dcGuardian", "dcAgree"].includes(a)) {
    if (a === "dcAge" && ["adult", "teen", "under14"].includes(e.target.value)) {
      S.dc.age = e.target.value;
      if (S.dc.age !== "teen") S.dc.guardian = false;
      if (S.dc.age === "under14") S.dc.agree = false;
    } else if (a === "dcGuardian") S.dc.guardian = !!e.target.checked;
    else if (a === "dcAgree") S.dc.agree = !!e.target.checked;
    const id = e.target.id;
    render(false);
    if (id) root.querySelector("#" + id)?.focus();
  } else if (S.tr && S.tr.phase !== "sending" && ["trKind", "trAge", "trGuardian", "trAgree"].includes(a)) {
    if (a === "trKind" && translateKindChoice(S.tr.docId) && ["grad", "transcript"].includes(e.target.value)) S.tr.kind = e.target.value;
    else if (a === "trAge" && ["adult", "teen", "under14"].includes(e.target.value)) {
      S.tr.age = e.target.value;
      if (S.tr.age !== "teen") S.tr.guardian = false;
      if (S.tr.age === "under14") S.tr.agree = false;
    } else if (a === "trGuardian") S.tr.guardian = !!e.target.checked;
    else if (a === "trAgree") S.tr.agree = !!e.target.checked;
    const id = e.target.id;
    render(false);
    if (id) root.querySelector("#" + id)?.focus();
  }
});
root.addEventListener("pointerover", (e) => {
  if (!MOTION || e.pointerType !== "mouse") return;
  const h = e.target.closest?.(".hang"), b = h && bodies.get(h);
  if (b && !b.hot) {
    b.v += (e.movementX >= 0 ? -1 : 1) * 22;
    b.hot = true;
    setTimeout(() => {
      b.hot = false;
    }, 600);
  }
});
root.addEventListener("submit", (e) => {
  if (feeEvent(e)) return;
  if (!e.target.classList?.contains("jobs-filters")) return;
  e.preventDefault();
  ACT.searchJobs();
});
root.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target.id === "job-query") {
    e.preventDefault();
    ACT.searchJobs();
    return;
  }
  if (settleCtl.key(e)) return;
  const el = e.target.closest?.(".goal-choice");
  if (!el || !["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft"].includes(e.key)) return;
  e.preventDefault();
  const all = [...root.querySelectorAll(".goal-choice")], i = all.indexOf(el);
  const n = all[(i + (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : all.length - 1)) % all.length];
  ACT.pickGoal(n);
});
S.draft = newDraft();
render(false);
void session.init().catch((err) => {
  const m = getAccountErrorMessage(err, state.lang);
  S.flash = esc14(m);
  render(false);
  say(m);
}).finally(() => {
  studySettled = true;
  if (["signed-out", "unconfigured"].includes(session.status().accountStatus)) trReturnClear();
  const studyCleared = syncStudyOwner(), settleShown = settleOn() && (S.page === "today" || S.page === "settle");
  if (settleCtl.sync() || studyCleared || settleShown) render(false);
});
void jobsFeed.load();
