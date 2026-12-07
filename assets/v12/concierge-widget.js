// SYNK AI 컨시어지 위젯 로더 (지연 로드 · Shadow DOM 격리 · 한국어/영어/몽골어 자동 맞춤)
// 초기 페이지 로딩에는 외부 스크립트를 불러오지 않고, 방문자가 버튼을 누를 때만 공식 위젯을 마운트한다.
const AGENT_ID = 'agent_1101m98f053qfbzs7t3k1epcyb0r';
const EMBED_SRC = 'https://unpkg.com/@elevenlabs/convai-widget-embed';
const SESSION_KEY = 'synk_ai_concierge_active_v1';
const LOAD_TIMEOUT_MS = 12000;

const COPY = {
  ko: {
    label: 'AI 상담',
    sub: '음성 · 채팅',
    loading: '연결 중…',
    aria: 'SYNK AI 컨시어지 서진과 음성 또는 채팅으로 상담하기',
    errTitle: 'AI 상담 창을 불러오지 못했습니다',
    errBody: '네트워크나 차단 확장 프로그램 영향일 수 있습니다. 아래에서 바로 문의하실 수 있습니다.',
    retry: '다시 시도',
    email: 'hello@synk.im 메일 문의',
    fit: '60초 광고 방향·견적 진단',
    close: '닫기',
  },
  en: {
    label: 'AI Concierge',
    sub: 'Voice & Chat',
    loading: 'Connecting…',
    aria: 'Speak or chat with SYNK AI Concierge Seojin',
    errTitle: 'Could not load AI Concierge',
    errBody: 'A network issue or blocker may be active. You can still reach us directly below.',
    retry: 'Try again',
    email: 'Email hello@synk.im',
    fit: '60-sec free ad diagnosis',
    close: 'Close',
  },
  mn: {
    label: 'AI зөвлөх',
    sub: 'Дуу & Чат',
    loading: 'Холбогдож байна…',
    aria: 'SYNK AI зөвлөх Сожинтой ярих эсвэл бичих',
    errTitle: 'AI зөвлөх ачаалж чадсангүй',
    errBody: 'Сүлжээ эсвэл хөтчийн хориглолт нөлөөлсөн байж магадгүй. Доорх холбоосоор шууд холбогдоорой.',
    retry: 'Дахин оролдох',
    email: 'hello@synk.im имэйл',
    fit: '60 секундийн үнэгүй шалгалт',
    close: 'Хаах',
  },
};

function detectLang() {
  const htmlLang = (document.documentElement.lang || '').trim().toLowerCase();
  const path = (location.pathname || '').toLowerCase();
  if (htmlLang.startsWith('mn') || path.startsWith('/ub/') || path.includes('/mn/')) return 'mn';
  if (htmlLang.startsWith('en') || path.startsWith('/en/') || path.includes('/en/')) return 'en';
  return 'ko';
}

function hasBottomDock() {
  return Boolean(document.querySelector('.ub-dock, .ck-dock, .ck-bar, [data-mobile-dock]'));
}

function loadEmbedScript() {
  if (customElements.get('elevenlabs-convai')) return Promise.resolve();
  const existing = document.querySelector(`script[src="${EMBED_SRC}"]`);
  if (existing) {
    return Promise.race([
      customElements.whenDefined('elevenlabs-convai'),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), LOAD_TIMEOUT_MS)),
    ]);
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), LOAD_TIMEOUT_MS);
    const s = document.createElement('script');
    s.src = EMBED_SRC;
    s.async = true;
    s.onload = () => {
      customElements.whenDefined('elevenlabs-convai').then(() => {
        clearTimeout(timer);
        resolve();
      });
    };
    s.onerror = () => {
      clearTimeout(timer);
      reject(new Error('script_error'));
    };
    document.head.appendChild(s);
  });
}

function mountConvaiWidget(lang, { expand = true } = {}) {
  let widget = document.querySelector('elevenlabs-convai');
  if (!widget) {
    widget = document.createElement('elevenlabs-convai');
    widget.setAttribute('agent-id', AGENT_ID);
    widget.setAttribute('override-language', lang);
    widget.setAttribute('language', lang);
    widget.setAttribute('variant', 'compact');
    widget.setAttribute('placement', 'bottom-right');
    widget.setAttribute('avatar-orb-color-1', '#D4A359');
    widget.setAttribute('avatar-orb-color-2', '#F4E4C1');
    widget.setAttribute('markdown-link-allowed-hosts', 'synk.im');
    widget.setAttribute('markdown-link-include-www', 'true');
    widget.setAttribute('mobile-fullscreen', 'true');
    widget.setAttribute('transcript', 'true');
    widget.setAttribute('text-input', 'true');
    widget.setAttribute('mic-muting', 'true');
    widget.setAttribute('persistent-session', 'true');
    if (expand) widget.setAttribute('default-expanded', 'true');
    document.body.appendChild(widget);
  }
  return widget;
}

function init() {
  if (document.getElementById('synk-ai-concierge-root') || document.querySelector('elevenlabs-convai')) return;
  const lang = detectLang();
  const t = COPY[lang] || COPY.ko;
  const dockOffset = hasBottomDock();

  // 이전 페이지에서 이미 위젯을 열어 둔 세션이면 자연스럽게 복원(접힌 상태로)
  try {
    if (sessionStorage.getItem(SESSION_KEY) === '1') {
      loadEmbedScript()
        .then(() => mountConvaiWidget(lang, { expand: false }))
        .catch(() => renderLauncher(lang, t, dockOffset));
      return;
    }
  } catch {
    /* sessionStorage 차단 환경 무시 */
  }
  renderLauncher(lang, t, dockOffset);
}

function renderLauncher(lang, t, dockOffset) {
  if (document.getElementById('synk-ai-concierge-root')) return;
  const host = document.createElement('div');
  host.id = 'synk-ai-concierge-root';
  const shadow = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    :host {
      all: initial;
      position: fixed;
      right: max(18px, env(safe-area-inset-right));
      bottom: max(18px, env(safe-area-inset-bottom));
      z-index: 2147482000;
      font-family: "SUIT Variable", "SUIT", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Segoe UI", sans-serif;
    }
    @media (max-width: 640px) {
      :host {
        right: max(14px, env(safe-area-inset-right));
        bottom: ${dockOffset ? 'max(82px, calc(env(safe-area-inset-bottom) + 74px))' : 'max(14px, env(safe-area-inset-bottom))'};
      }
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      padding: 11px 16px 11px 13px;
      border-radius: 999px;
      border: 1px solid rgba(212, 163, 89, 0.48);
      background: rgba(14, 14, 18, 0.94);
      color: #F4F1EA;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.08);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      cursor: pointer;
      transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
      line-height: 1.15;
      text-align: left;
    }
    .pill:hover {
      transform: translateY(-2px);
      border-color: rgba(212, 163, 89, 0.85);
      box-shadow: 0 14px 34px rgba(0, 0, 0, 0.42), 0 0 0 1px rgba(212, 163, 89, 0.25);
    }
    .pill:focus-visible {
      outline: 2px solid #D4A359;
      outline-offset: 3px;
    }
    .pill[disabled] {
      opacity: 0.82;
      cursor: wait;
    }
    .orb {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      flex: 0 0 24px;
      background: radial-gradient(circle at 32% 30%, #FFF4D6 0%, #D4A359 54%, #6E4F1D 100%);
      box-shadow: 0 0 12px rgba(212, 163, 89, 0.55);
      position: relative;
    }
    .orb::after {
      content: "";
      position: absolute;
      inset: -3px;
      border-radius: 50%;
      border: 1px solid rgba(212, 163, 89, 0.42);
      animation: synkPulse 2.6s ease-out infinite;
    }
    @keyframes synkPulse {
      0% { transform: scale(0.95); opacity: 0.7; }
      70% { transform: scale(1.28); opacity: 0; }
      100% { transform: scale(1.28); opacity: 0; }
    }
    .txt {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .label {
      font-size: 13.5px;
      font-weight: 650;
      letter-spacing: -0.01em;
      color: #F4F1EA;
      white-space: nowrap;
    }
    .sub {
      font-size: 11px;
      font-weight: 500;
      color: #D4A359;
      letter-spacing: 0.01em;
      white-space: nowrap;
    }
    @media (max-width: 420px) {
      .pill { padding: 10px 13px 10px 11px; gap: 8px; }
      .sub { display: none; }
    }
    @media (prefers-reduced-motion: reduce) {
      .pill, .orb::after { animation: none; transition: none; }
    }
    .fallback {
      width: min(300px, calc(100vw - 32px));
      padding: 16px;
      border-radius: 16px;
      border: 1px solid rgba(212, 163, 89, 0.42);
      background: rgba(14, 14, 18, 0.96);
      color: #F4F1EA;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.48);
      backdrop-filter: blur(14px);
    }
    .fb-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 8px;
    }
    .fb-title {
      font-size: 14px;
      font-weight: 650;
      margin: 0;
    }
    .fb-x {
      background: none;
      border: 0;
      color: #A7A29A;
      font-size: 18px;
      line-height: 1;
      cursor: pointer;
      padding: 2px 4px;
    }
    .fb-body {
      font-size: 12.5px;
      line-height: 1.5;
      color: #C7C2B8;
      margin: 0 0 12px;
    }
    .fb-links {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .fb-btn {
      display: block;
      text-align: center;
      padding: 9px 12px;
      border-radius: 10px;
      font-size: 12.5px;
      font-weight: 600;
      text-decoration: none;
      border: 1px solid rgba(212, 163, 89, 0.42);
      color: #F4F1EA;
      background: rgba(212, 163, 89, 0.14);
      cursor: pointer;
    }
    .fb-btn.primary {
      background: #D4A359;
      color: #111114;
      border-color: #D4A359;
    }
  `;

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'pill';
  btn.setAttribute('aria-label', t.aria);
  btn.setAttribute('data-measure', 'AI 컨시어지 열기');

  const orb = document.createElement('span');
  orb.className = 'orb';
  orb.setAttribute('aria-hidden', 'true');

  const txt = document.createElement('span');
  txt.className = 'txt';
  const lbl = document.createElement('span');
  lbl.className = 'label';
  lbl.textContent = t.label;
  const sub = document.createElement('span');
  sub.className = 'sub';
  sub.textContent = t.sub;
  txt.append(lbl, sub);
  btn.append(orb, txt);

  const showFallback = () => {
    shadow.replaceChildren(style);
    const box = document.createElement('div');
    box.className = 'fallback';
    box.setAttribute('role', 'dialog');

    const head = document.createElement('div');
    head.className = 'fb-head';
    const h = document.createElement('p');
    h.className = 'fb-title';
    h.textContent = t.errTitle;
    const x = document.createElement('button');
    x.type = 'button';
    x.className = 'fb-x';
    x.setAttribute('aria-label', t.close);
    x.textContent = '×';
    x.onclick = () => {
      lbl.textContent = t.label;
      btn.disabled = false;
      shadow.replaceChildren(style, btn);
    };
    head.append(h, x);

    const body = document.createElement('p');
    body.className = 'fb-body';
    body.textContent = t.errBody;

    const links = document.createElement('div');
    links.className = 'fb-links';

    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'fb-btn primary';
    retry.textContent = t.retry;
    retry.onclick = () => {
      shadow.replaceChildren(style, btn);
      openWidget();
    };

    const aEmail = document.createElement('a');
    aEmail.className = 'fb-btn';
    aEmail.href = 'mailto:hello@synk.im';
    aEmail.textContent = t.email;

    const aFit = document.createElement('a');
    aFit.className = 'fb-btn';
    aFit.href = '/studio/fit/';
    aFit.textContent = t.fit;

    links.append(retry, aEmail, aFit);
    box.append(head, body, links);
    shadow.append(box);
  };

  const openWidget = async () => {
    if (btn.disabled) return;
    btn.disabled = true;
    lbl.textContent = t.loading;
    try {
      await loadEmbedScript();
      mountConvaiWidget(lang, { expand: true });
      try {
        sessionStorage.setItem(SESSION_KEY, '1');
      } catch {
        /* noop */
      }
      host.remove();
    } catch {
      btn.disabled = false;
      lbl.textContent = t.label;
      showFallback();
    }
  };

  btn.addEventListener('click', openWidget);
  shadow.append(style, btn);
  document.body.appendChild(host);
}

if (typeof document !== 'undefined' && typeof window !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
}
