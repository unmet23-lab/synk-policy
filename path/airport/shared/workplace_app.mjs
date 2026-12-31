// The screen engine every PATH workplace runs: film, props, patience, voice, booth kiosk and controls.
// A workplace passes its own parts (src/app.mjs):
//   key               stamp id; also the prefix of its debug handle
//   pilotUrl          its script data
//   createState, createStage, createVoiceMic, createVrSfx, view (its *_ui.mjs)
//   lang              language kit: app_hint_lang.mjs (hint lines) or app_screen_lang.mjs (whole screen translated)
//   panels            the paper card, the list on the monitor and the progress line: app_desk_panels.mjs or its own
//   sounds            { sound name from the state: sfx method }
// and optional switches, each explained where it is used below.

const $ = (id) => document.getElementById(id);
const PATIENCE_TICK_MS = 400;
const CONTINUE = { ko: '이어서 하기', mn: 'Үргэлжлүүлэх', en: 'Continue', vi: 'Tiếp tục', 'zh-Hans': '继续', uz: 'Davom etish' };
const STAMP_STORAGE_KEY = 'synk-path-vr-stamps';
const BOOTH_SESSION_KEY = 'synk-path-vr-booth';
// Every desk that remembers a hint language. A kiosk clears all of them between visitors.
export const ALL_HINT_LANG_KEYS = ['synk-path-airport-hint-lang', 'synk-path-medical-hint-lang', 'synk-path-kbeauty-hint-lang', 'synk-path-cafe-hint-lang', 'synk-path-startup-hint-lang'];

/** The lang attribute for a language: Chinese is Simplified, so the browser picks Simplified glyphs. */
export const htmlLang = (code) => (code === 'zh' ? 'zh-Hans' : code);

export function recordCompletionStamp(jobId, meta = {}, boothKiosk = null) {
  try {
    const storage = boothKiosk?.enabled ? sessionStorage : localStorage;
    const raw = storage.getItem(STAMP_STORAGE_KEY);
    const prev = raw ? JSON.parse(raw) : {};
    const next = prev && typeof prev === 'object' && !Array.isArray(prev) ? { ...prev } : {};
    const d = new Date();
    const doneAt = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    next[jobId] = { doneAt, ...meta };
    storage.setItem(STAMP_STORAGE_KEY, JSON.stringify(next));
  } catch {}
}

/** Booth mode from ?booth= or this tab's session: { enabled, idleSec, baseLang } or null. */
export function readBoothKiosk(params, normalizeLang) {
  const raw = String(params.get('booth') || '').trim().toLowerCase();
  if (raw === '0' || raw === 'false' || raw === 'off') {
    try { sessionStorage.removeItem(BOOTH_SESSION_KEY); } catch {}
    return null;
  }
  let saved = null;
  try { saved = JSON.parse(sessionStorage.getItem(BOOTH_SESSION_KEY) || 'null'); } catch {}
  if (raw === '1' || raw === 'true' || raw === 'on') {
    const n = Number(params.get('idle'));
    const idleSec = Number.isFinite(n) && n > 0 ? Math.min(300, Math.max(10, Math.round(n))) : 30;
    // Keep the kiosk's own language; a visitor arriving with ?lang= must not replace it.
    const baseLang = saved?.enabled && saved?.baseLang
      ? normalizeLang(saved.baseLang)
      : normalizeLang(params.get('lang') || params.get('hint') || 'ko');
    try { sessionStorage.setItem(BOOTH_SESSION_KEY, JSON.stringify({ enabled: true, idleSec, baseLang })); } catch {}
    return { enabled: true, idleSec, baseLang };
  }
  try {
    if (saved && saved.enabled) {
      const n = Number(saved.idleSec);
      return { enabled: true, idleSec: Number.isFinite(n) && n > 0 ? Math.min(300, Math.max(10, Math.round(n))) : 30, baseLang: normalizeLang(saved.baseLang || 'ko') };
    }
  } catch {}
  return null;
}

/** Arrow keys move through a radio group; pick(button) applies the choice. */
export function arrowKeyGroup(buttons, pick) {
  buttons.forEach((b, idx) => {
    b.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
      e.preventDefault();
      e.stopPropagation();
      const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1;
      const next = buttons[(idx + step + buttons.length) % buttons.length];
      if (next) {
        pick(next);
        next.focus();
      }
    });
  });
}

/** Small element helper: tag, class and text. */
export function make(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/** Put a panel beside a filmed prop, inside the left third of a wide screen or centred on a narrow one. */
function placeBesideProp(el, p, side) {
  const r = el.getBoundingClientRect();
  const w = r.width || 260;
  const h = r.height || 240;
  const narrow = window.innerWidth <= 720;
  const minLeft = narrow ? 16 : 64;
  let left = narrow ? (window.innerWidth - w) / 2 : (side === 'right' ? p.x + 24 : p.x - w / 2);
  left = Math.max(minLeft, Math.min(left, narrow ? window.innerWidth - w - 16 : Math.max(minLeft, window.innerWidth * 0.34 - 8), window.innerWidth - w - 16));
  const top = narrow
    ? Math.max(64, window.innerHeight - h - 24)
    : Math.max(64, Math.min(p.y - h / 2, window.innerHeight - h - 24));
  return { left, top };
}

/** Restart the tab's idle countdown on activity. Keep the staff's booth configuration. */
export function createBoothTimer(boothKiosk, isMediaBusy) {
  let timer;
  return function scheduleBoothReturn() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (isMediaBusy()) { scheduleBoothReturn(); return; }
      try {
        sessionStorage.removeItem(STAMP_STORAGE_KEY);
        sessionStorage.removeItem('synk-path-vr-practiced');
        sessionStorage.removeItem('synk-path-vr-daily');
        for (const key of ALL_HINT_LANG_KEYS) sessionStorage.removeItem(key);
      } catch {}
      const q = new URLSearchParams({ booth: '1', attract: '1' });
      if (boothKiosk.idleSec !== 30) q.set('idle', String(boothKiosk.idleSec));
      if (boothKiosk.baseLang && boothKiosk.baseLang !== 'ko') q.set('lang', boothKiosk.baseLang);
      location.replace(`/path/vr/?${q.toString()}`);
    }, boothKiosk.idleSec * 1000);
  };
}

async function boot(job) {
  $('btn-start').disabled = true;
  const params = new URLSearchParams(location.search);
  const FAST = params.get('fast') === '1';
  const NO_VIDEO = FAST || params.get('novideo') === '1';
  const { view } = job;

  const pilot = await (await fetch(job.pilotUrl, { cache: 'no-cache' })).json();
  let paused = null, idleMs = 0, inTurn = false, warmup;
  const now = () => (paused?.at ?? Date.now()) - idleMs;
  const freshState = () => job.createState(pilot, { now });
  const state = freshState();
  const sfx = job.createVrSfx();
  const boothKiosk = readBoothKiosk(params, job.lang.normalizeLang);
  const me = boothKiosk?.enabled ? null : globalThis.SynkMe?.start('desk6');
  if (me?.ready) await me.ready();
  let working = false;
  window.addEventListener('pagehide', () => { if (working) { working = false; me?.did({ act: 'quit' }); } });
  let savedMode; try { if (me) savedMode = localStorage.getItem(`synk-path-${job.key}-mode`); } catch {}
  const pace = savedMode || ({ slow: 'standard', fast: 'rush' }[me?.seat('처음 권하는 빠르기')?.value]);
  if (pace) state.setMode(pace);
  // 늘 어려운 쪽을 고르시는 분께 골라 둔 까닭. 이 일터에서 직접 고르시면 거둔다
  let handed = !savedMode && pace === 'rush' ? me.seat('처음 권하는 빠르기') : null, handedLine = null;
  let touchBoothIdle = () => {};

  const ui = {
    startText: $('btn-start').textContent,
    captions: false,
    captionsChosen: false, // the visitor pressed the caption button themselves
    videoFallback: false,
    muted: false,
    playingClip: null,
    lastPhase: null,
    lastSnap: null,
    activeProp: null,
    hintTimer: 0,
    toastTimer: 0,
    voiceListening: false,
    voiceBusy: '',
    voiceCode: null,
    voiceToken: 0,
    activeVoiceToken: 0,
    voicePhase: null,
    pulsed: {},
    ...job.phone?.fields?.(),
    ...(job.phone ? {} : { rushPhoneRung: {} }),
    ...job.lang.fields(boothKiosk),
    xrPresenting: false
  };

  // The mic is wanted now. The hotel state names the kind of words it waits for instead of a flag.
  const voiceWanted = job.voiceWanted || ((snap) => snap.voiceOn);
  const fitPanels = job.key === 'hotel' || job.key === 'trade';
  const actionBtn = () => $(job.actionButtonId || 'prop-exec-btn');

  let stage = null;
  stage = job.createStage({
    canvas: $('stage'),
    pilot,
    timeScale: FAST ? 0.12 : 1,
    videoEnabled: !NO_VIDEO,
    reducedMotion: globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches || me?.calm() === true,
    onProp: handleProp,
    onXrAction: handleXrAction,
    onVideoFallback: handleVideoFallback,
    onXrState: ({ supported, presenting }) => {
      const btn = $('btn-vr');
      btn.classList.toggle('hidden', !supported);
      btn.setAttribute('aria-pressed', presenting ? 'true' : 'false');
      if (job.lang.labelHeadset) job.lang.labelHeadset(btn, ui.lang, presenting, job.vrButtonText);
      else if (job.vrButtonText) btn.textContent = presenting ? job.vrButtonText.exit : job.vrButtonText.enter;
      else btn.title = presenting ? '헤드셋 보기 마치기' : '헤드셋으로 보기';
      if (stage) syncXrPanel(state.snapshot());
      ui.xrPresenting = Boolean(presenting);
      touchBoothIdle();
    }
  });

  const voice = job.createVoiceMic({
    onLevel: (lvl) => $('voice-dock').style.setProperty('--lvl', lvl.toFixed(3)),
    onPartial: (text) => {
      if (!ui.activeVoiceToken || state.snapshot().phase !== ui.voicePhase) return;
      $('voice-live').textContent = text;
      if (stage) syncXrPanel(state.snapshot());
    },
    onModel: (status) => {
      // A recording that waited for the model is now being recognised.
      if (status === 'ready' && ui.voiceCode === 'model-loading') ui.voiceCode = null;
      // The hotel keeps its status line as it is when the model fails.
      else if (job.showModelFailure !== false && status === 'failed' && (ui.voiceCode === 'model-loading' || ui.voiceListening)) ui.voiceCode = 'model-failed';
      if (voiceWanted(state.snapshot())) {
        refreshVoice();
      }
    },
    onFinal: (result) => handleVoiceFinal(result)
  });

  // What the language kit and the panels work with.
  const app = {
    job, $, pilot, state, sfx, stage, voice, ui, boothKiosk, me, now,
    hint, toast, render, renderDebrief, syncCaption, labelVoice, setCaptions, setMuted, withBoothQuery, act
  };
  const lang = job.lang.create(app);

  // A reload can leave our extra history entry, but its in-memory turn is gone.
  // Read the language first and settle on the original title before accepting Start.
  if (!boothKiosk && globalThis.history?.state?.synkWorkplace === job.key && history.length > 1) {
    await new Promise(resolve => {
      function ready() {
        clearTimeout(timer);
        window.removeEventListener('popstate', ready);
        resolve();
      }
      const timer = setTimeout(ready, 600);
      window.addEventListener('popstate', ready);
      try { history.go(-1); } catch { ready(); }
    });
    lang.syncAddress?.();
  }
  const { T } = lang;
  app.T = T;
  const panels = job.panels(app);
  app.forgetPaper = panels.forget;

  // ---------- small helpers ----------
  function hint(text, ms = 2600) {
    const el = $('hint');
    el.textContent = text ? T(text) : '';
    el.classList.toggle('show', Boolean(text));
    clearTimeout(ui.hintTimer);
    if (text) ui.hintTimer = setTimeout(() => el.classList.remove('show'), ms);
  }

  function toast(text, { badge = true } = {}) {
    const el = $('badge-toast');
    el.textContent = T(text);
    el.classList.toggle('plain', !badge);
    el.classList.add('show');
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
    if (badge) sfx.playBadge();
  }

  function syncCaption(snap = state.snapshot()) {
    lang.syncCaption(snap);
  }

  function placeNear(el, propId, side) {
    const p = stage.propScreen(propId);
    if (!p) return;
    const { left, top } = (job.placeBesideProp || placeBesideProp)(el, p, side);
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  /** Run one state action, play its sound and draw the result. */
  function act(res) {
    if (res.ok) sfx.playTap();
    render(res.snapshot);
    return res;
  }

  // ---------- render ----------
  function render(snap = state.snapshot()) {
    const prev = ui.lastSnap;
    const phaseChanged = snap.phase !== ui.lastPhase;
    const voiceOn = Boolean(voiceWanted(snap));
    document.body.className = `phase-${snap.phase.replace(/_/g, '-')}${ui.voiceListening ? ' voice-on' : ''}${voiceOn ? ' dock-on' : ''}${voiceOn ? lang.dockClass(snap) : ''}${panels.isOpen(snap) ? ' panel-open' : ''}${lang.bodyClass()}`;

    // Film: play only when the phase (or an interruption) asks for a different clip.
    if (snap.clip !== ui.playingClip) {
      ui.playingClip = snap.clip;
      if (snap.clip) stage.playClip(snap.clip, { onEnded: handleClipEnded, onProgress: handleClipProgress });
      else stage.stopVideo();
    }
    stage.setPoster(snap.poster);
    syncCaption(snap);

    if (snap.activeProp !== ui.activeProp) {
      ui.activeProp = snap.activeProp;
      stage.setActiveProp(snap.activeProp);
    }
    stage.setInteractiveProps(snap.interactiveProps);
    renderPropAction(snap);
    panels.renderProgress(snap);
    renderMode(snap);

    $('title-bar').classList.toggle('hidden', snap.phase !== 'title');
    const paper = fitPanels ? $(job.key === 'hotel' ? 'passport-slip' : 'doc-card') : null;
    const paperWasHidden = paper?.classList.contains('hidden');
    panels.renderPaper(snap);

    const list = $(panels.listPanelId);
    const listWasHidden = list.classList.contains('hidden');
    const listOpen = panels.isListOpen(snap);
    list.classList.toggle('hidden', !listOpen);
    if (fitPanels) {
      const paperOpen = !paper.classList.contains('hidden');
      document.body.classList.toggle('task-open', voiceOn || listOpen || paperOpen);
      // The card becomes a scroll container only in task-open. Leave an open reader in place.
      if (paperWasHidden && paperOpen) paper.scrollTop = 0;
      if (listWasHidden && listOpen) {
        const choices = list.querySelector('.desk-choices') || list;
        choices.scrollTop = 0;
      }
    }
    if (listOpen) {
      panels.renderList(snap);
      if (listWasHidden && !fitPanels) {
        requestAnimationFrame(() => {
          placeNear(list, panels.listProp, 'right');
          if (job.focusPanels) (list.querySelector('.order-btn:not(.is-locked)') || list.querySelector('.order-btn'))?.focus();
        });
      }
    }

    const dock = $('voice-dock');
    const dockWasHidden = dock.classList.contains('hidden');
    dock.classList.toggle('hidden', !voiceOn);
    if (voiceOn && phaseChanged) {
      $('voice-live').textContent = '';
      ui.voiceCode = null;
    }
    if (voiceOn) {
      renderVoice(snap);
      if (fitPanels && (dockWasHidden || phaseChanged)) {
        dock.tabIndex = 0;
        dock.scrollTop = 0;
      }
      // focusPanels: keyboard focus follows each panel as it opens (airport).
      if (job.focusPanels && dockWasHidden) $('voice-orb')?.focus();
    }
    if (!voiceOn && (ui.voiceListening || ui.voiceBusy || ui.activeVoiceToken)) {
      ui.activeVoiceToken = 0;
      ui.voicePhase = null;
      ui.voiceListening = false;
      ui.voiceBusy = '';
      void voice.cancel();
    }

    const done = snap.phase === 'complete';
    $('complete-card').classList.toggle('hidden', !done);
    if (done && phaseChanged) {
      if (working) { working = false; me?.did({ act: 'done', post: job.key }); }
      // The hotel lets its last badge finish over the closing card and leaves the focus alone.
      if (!job.toastOverDone) {
        clearTimeout(ui.toastTimer);
        $('badge-toast').classList.remove('show');
      }
      recordCompletionStamp(job.key, { mode: snap.mode, ...(job.stampBadges ? { badges: snap.badges.length } : {}) }, boothKiosk);
      renderDebrief();
      if (!job.toastOverDone) $('done-title')?.focus();
    }

    if (phaseChanged) {
      // quietColdEnd: no success chime when the person leaves disappointed (hotel).
      if (snap.step === 'end' && !(job.quietColdEnd && snap.phase.endsWith('_cold'))) sfx.playSuccess();
      if (snap.step !== prev?.step || panels.isNewPerson?.(prev, snap)) stage.setTension(0);
    }
    const t = prev ? panels.toastFor(prev, snap) : null;
    if (t && (!done || job.toastOverDone)) toast(t.text, { badge: t.badge });

    ui.lastPhase = snap.phase;
    ui.lastSnap = snap;
    syncXrPanel(snap);
  }

  function renderPropAction(snap) {
    const btn = actionBtn();
    const action = view.currentPropAction(snap);
    btn.classList.toggle('hidden', !action);
    btn.textContent = action ? T(action.label) : '';
    btn.dataset.prop = action ? action.id : '';
  }

  function renderMode(snap) {
    document.querySelectorAll('.mode-opt').forEach((b) => b.setAttribute('aria-checked', b.dataset.mode === snap.mode ? 'true' : 'false'));
    const lang = document.documentElement.lang;
    $('btn-start').textContent = canContinue(snap) ? (CONTINUE[lang] || CONTINUE.ko) : ui.startText;
    if (handed ? handedLine?.lang === lang : !handedLine) return;
    handedLine?.remove();
    handedLine = handed && me.line?.(handed, { lang, done: () => { handed = null; act(state.setMode('standard')); document.querySelector('.mode-opt[data-mode="standard"]')?.focus(); } });
    if (handedLine) {
      handedLine.lang = lang; Object.assign(handedLine.style, { display: 'inline-flex', justifyContent: 'center' }); // 휴대폰에서는 제목을 따라 가운데로 온다
      document.querySelector('.title-copy')?.append(handedLine);
    }
  }

  function labelVoice() {
    const orb = $('voice-orb');
    const label = T(ui.voiceBusy === 'starting'
      ? '마이크 여는 중'
      : ui.voiceBusy === 'processing'
        ? '인식하는 중'
        : ui.voiceListening
          ? '말하기 마침'
          : '말하기 시작');
    orb.setAttribute('aria-pressed', ui.voiceListening ? 'true' : 'false');
    orb.setAttribute('aria-label', label);
    if (job.orbTitle !== false) orb.title = label;
    orb.disabled = Boolean(ui.voiceBusy);
    $('voice-label').textContent = label;
  }

  function renderVoice(snap) {
    $('voice-prompt').textContent = T(snap.voicePrompt);
    $('btn-voice-skip').textContent = T(snap.voiceSkipLabel);
    labelVoice();
    const status = $('voice-status');
    const next = T(view.voiceStatusText(ui.voiceCode, snap));
    const changed = status.textContent !== next;
    if (changed) status.textContent = next;
    const stuck = view.VOICE_STUCK.includes(ui.voiceCode);
    $('btn-voice-skip').classList.toggle('emphasis', stuck);
    lang.renderVoiceHint(snap);
    if (fitPanels && changed) $('voice-dock').scrollTop = 0;
  }

  // The closing card: one article per person met.
  function renderDebrief() {
    const { modeLabel, title, total, badges, cards, altMode, altModeLabel } = lang.debrief(state.buildDebrief());
    $('done-mode').textContent = modeLabel;
    $('done-title').textContent = title;
    $('done-total').textContent = total;
    const badgeBox = $('done-badges');
    badgeBox.textContent = '';
    for (const label of badges) badgeBox.append(make('span', 'badge-chip', label));
    const cls = panels.cardClass;
    const box = $(panels.doneBoxId);
    box.textContent = '';
    for (const c of cards) {
      const card = make('article', `${cls}-card`);
      if (panels.markCards) card.dataset.case = c.id;
      const head = make('div', `${cls}-card-head`);
      head.append(make('span', `${cls}-name`, c.name), make('span', `${cls}-reaction`, c.reaction));
      const meta = make('div', `${cls}-meta`);
      for (const part of c.meta) {
        if (part) meta.append(make('span', '', part));
      }
      card.append(head, meta);
      for (const line of c.spoken) card.append(make('p', `${cls}-said`, `“${line}”`));
      card.append(...c.tips);
      box.append(card);
    }
    const altBtn = $('btn-replay-rush');
    altBtn.textContent = altModeLabel;
    altBtn.dataset.mode = altMode;
    altBtn.classList.remove('hidden');
    $('complete-card').scrollTop = 0;
  }

  // ---------- patience, pressure and the phone ----------
  // The rush phone rings once per case; job.phone replaces it with a ring of its own.
  function ringRushPhone(snap, p, mode) {
    if (view.shouldRingRushPhone({ modePhone: Boolean(mode?.phone), ratio: p.ratio, waiting: p.waiting, speaking: false, rung: Boolean(ui.rushPhoneRung[snap.caseId]), caseId: snap.caseId, phoneCases: mode?.phoneCases })) {
      ui.rushPhoneRung[snap.caseId] = true;
      sfx.playPhoneRing();
    }
  }

  function patienceTick() {
    const snap = state.snapshot();
    const p = state.patience();
    const level = p.waiting ? view.tensionLevel(p.ratio) : 0;
    for (const id of job.tensionIds || ['tension-bar', 'tension-tint']) {
      const el = $(id);
      el.classList.toggle('on', level > 0);
      el.style.setProperty('--tension', level.toFixed(2));
    }
    stage.setTension(level * 0.8);
    const speakingNow = Boolean(ui.voiceListening || ui.voiceBusy);
    if (!p.waiting || speakingNow) return;
    const key = `${panels.caseId(snap)}:${snap.impatientCount}`;
    if (p.ratio >= view.PULSE_AT && !ui.pulsed[key]) {
      ui.pulsed[key] = true;
      sfx.playTensionPulse();
    }
    // The waiting person presses once on film when the wait runs out; never while the microphone records.
    if (p.ratio >= 1) {
      const res = state.triggerImpatience();
      if (res.ok) {
        render(res.snapshot);
        if (!job.phone) return;
      }
    }
    const mode = pilot.modes?.[snap.mode];
    if (job.phone) job.phone.tick(app, snap, mode);
    else ringRushPhone(snap, p, mode);
  }
  setInterval(patienceTick, PATIENCE_TICK_MS);

  // ---------- events from the stage ----------
  function handleClipEnded(clip) {
    const reading = state.snapshot().phase === 'orient_speak';
    const res = state.clipEnded(clip);
    if (reading && res.ok) me?.did({ act: 'read' });
    if (res.ok) render(res.snapshot);
  }

  function handleClipProgress(clip, ratio) {
    const snap = state.clipProgress(clip, ratio);
    if (snap.activeProp !== ui.activeProp) {
      ui.activeProp = snap.activeProp;
      stage.setActiveProp(snap.activeProp);
      renderPropAction(snap);
    }
  }

  // The film could not play (missing file, codec, autoplay): keep the lines readable on the poster.
  function handleVideoFallback() {
    ui.videoFallback = true;
    if (!ui.captionsChosen && !ui.captions) setCaptions(true, { auto: true });
  }

  function handleProp(id) {
    touchBoothIdle();
    const reading = state.snapshot().phase === 'orient_speak';
    const res = state.triggerProp(id);
    if (reading && res.ok) me?.did({ act: 'skip' });
    const sound = job.sounds[res.sound];
    if (sound) sfx[sound]();
    else if (panels.paperNames.includes(res.opened)) sfx[panels.paperSound]();
    else if (res.ok) sfx.playTap();
    if (res.hint) hint(view.hintText(res.hint, res.caseId));
    if (res.ok || res.sound) render(res.snapshot);
  }

  // ---------- voice ----------
  // The headset has no HTML mic button to read while start/stop waits for the device.
  function refreshVoice() {
    const snap = state.snapshot();
    renderVoice(snap);
    if (stage) syncXrPanel(snap);
  }

  async function toggleVoice() {
    if (!voiceWanted(state.snapshot()) || ui.voiceBusy) return;
    if (ui.voiceListening) {
      ui.voiceBusy = 'processing';
      refreshVoice();
      await voice.stop('user');
      return;
    }
    const phase = state.snapshot().phase;
    const tok = ++ui.voiceToken;
    ui.activeVoiceToken = tok;
    ui.voicePhase = phase;
    ui.voiceBusy = 'starting';
    ui.voiceCode = null;
    $('voice-live').textContent = '';
    refreshVoice();
    const res = await voice.start();
    if (ui.activeVoiceToken !== tok || state.snapshot().phase !== phase) {
      if (res.ok) void voice.cancel();
      return;
    }
    ui.voiceBusy = '';
    if (!res.ok) {
      ui.activeVoiceToken = 0;
      ui.voicePhase = null;
      ui.voiceCode = res.code === 'cancelled' ? null : res.code;
      ui.voiceListening = false;
    } else {
      ui.voiceListening = true;
      ui.voiceCode = res.recognizing ? null : res.code;
    }
    render();
  }

  function handleVoiceFinal(result, { direct = false } = {}) {
    const stale = !direct && (!ui.activeVoiceToken || state.snapshot().phase !== ui.voicePhase);
    ui.voiceListening = false;
    ui.voiceBusy = '';
    ui.activeVoiceToken = 0;
    ui.voicePhase = null;
    if (stale || !voiceWanted(state.snapshot())) return;
    const text = result?.text || '';
    if (!text) {
      ui.voiceCode = result?.code === 'model-loading' || result?.code === 'model-failed' ? result.code : 'empty';
      render();
      return;
    }
    $('voice-live').textContent = text;
    const res = state.submitVoice(text);
    if (!res.ok) ui.voiceCode = res.match?.reason || 'noise';
    render(res.snapshot);
  }

  function dropVoice() {
    if (ui.voiceListening || ui.voiceBusy || ui.activeVoiceToken) {
      ui.activeVoiceToken = 0;
      ui.voicePhase = null;
      void voice.cancel();
    }
    ui.voiceListening = false;
    ui.voiceBusy = '';
  }

  function skipVoice() {
    dropVoice();
    sfx.playTap();
    render(state.skipVoice().snapshot);
  }

  // ---------- start / replay ----------
  function setMode(mode) {
    handed = null;
    const ok = act(state.setMode(mode)).ok;
    if (ok) { me?.did({ act: 'mode', pick: mode === 'rush' ? 'hard' : 'easy' }); try { if (me) localStorage.setItem(`synk-path-${job.key}-mode`, mode); } catch {} }
    return ok;
  }

  // Only the workplace id belongs in history. A paused turn stays in this document.
  function canContinue(snap) {
    return paused && !paused.done && snap.mode === paused.mode;
  }

  function openTurn() {
    if (boothKiosk || inTurn) return;
    try {
      if (history.state?.synkWorkplace !== job.key) {
        history.pushState({ ...history.state, synkWorkplace: job.key }, '');
      }
      inTurn = true;
    } catch { /* The practice still works without the History API. */ }
  }

  function clearStage() {
    dropVoice();
    ui.voiceCode = null;
    ui.playingClip = null;
    ui.lastSnap = null;
    $('voice-live').textContent = '';
    clearTimeout(warmup);
    clearTimeout(ui.toastTimer);
    $('badge-toast').classList.remove('show');
    hint('');
    panels.forget();
    stage.stopVideo();
    stage.setTension(0);
    stage.lookYaw(0);
  }

  function showTitle() {
    const snap = state.snapshot();
    if (snap.phase === 'title') return;
    paused = { at: Date.now(), mode: snap.mode, done: snap.phase === 'complete', turn: { ...state } };
    clearStage();
    sfx.stopAmbience();
    // Panels hold this object. Keep its identity and swap only the state machine's methods.
    Object.assign(state, freshState());
    state.setMode(snap.mode);
    render();
    $('btn-start').focus({ preventScroll: true });
  }

  function continueTurn() {
    idleMs += Date.now() - paused.at;
    Object.assign(state, paused.turn);
    paused = null;
    const snap = state.snapshot();
    working = snap.phase !== 'complete';
    if (working) startMedia();
    // A held frame, an earned badge and the closing stamp have already been seen.
    if (snap.clipHold) ui.playingClip = snap.clip;
    ui.lastSnap = snap;
    ui.lastPhase = snap.phase;
    render(snap);
    if (!working) renderDebrief();
  }

  if (!boothKiosk) window.addEventListener('popstate', event => {
    const forward = event.state?.synkWorkplace === job.key;
    if (forward === inTurn || (forward && !paused)) return;
    inTurn = forward;
    lang.syncAddress?.();
    if (forward) continueTurn();
    else showTitle();
  });

  function startMedia() {
    sfx.startAmbience();
    warmup = setTimeout(() => { void voice.warmup(); }, 600);
  }

  function start() {
    if (state.snapshot().phase !== 'title') return;
    openTurn();
    sfx.playTap();
    if (canContinue(state.snapshot())) return continueTurn();
    if (paused && working) me?.did({ act: 'quit' });
    paused = null;
    startMedia();
    ui.pulsed = {};
    if (job.phone) Object.assign(ui, job.phone.fields());
    else ui.rushPhoneRung = {};
    const res = state.start();
    if (res.ok) working = true;
    render(res.snapshot);
  }

  function replay(mode) {
    if (working) me?.did({ act: 'quit' }); working = false;
    me?.did({ act: 'again' });
    paused = null;
    clearStage();
    state.reset(typeof mode === 'string' ? mode : undefined);
    if (typeof mode === 'string') setMode(mode);
    start();
  }

  // ---------- booth kiosk ----------
  /** Keep ?booth= on links to the other workplaces. */
  function withBoothQuery(href) {
    if (!boothKiosk?.enabled || !href || /(?:^|[?&])booth=/.test(href)) return href;
    const extra = boothKiosk.idleSec !== 30 ? `booth=1&idle=${boothKiosk.idleSec}` : 'booth=1';
    return `${href}${href.includes('?') ? '&' : '?'}${extra}`;
  }

  if (boothKiosk?.enabled) {
    let lastMoveAt = 0;
    const isMediaBusy = () => Boolean(ui.xrPresenting || ui.voiceListening || ui.voiceBusy || [...document.querySelectorAll('video')].some((v) => !v.paused && !v.ended && !v.loop));
    const scheduleBoothReturn = createBoothTimer(boothKiosk, isMediaBusy);
    for (const ev of ['pointerdown', 'keydown', 'touchstart', 'wheel']) window.addEventListener(ev, scheduleBoothReturn, { passive: true });
    window.addEventListener('pointermove', () => {
      const now = Date.now();
      if (now - lastMoveAt < 1000) return;
      lastMoveAt = now;
      scheduleBoothReturn();
    }, { passive: true });
    scheduleBoothReturn();
    touchBoothIdle = scheduleBoothReturn;
  }

  // ---------- VR panel ----------
  function syncXrPanel(snap) {
    const debrief = snap.phase === 'complete' ? state.buildDebrief() : null;
    const voiceLive = $('voice-live').textContent;
    const panel = view.xrPanelSpec(snap, {
      pilot, debrief, voiceListening: ui.voiceListening, voiceLive, voiceCode: ui.voiceCode
    });
    const begin = panel?.buttons?.find(button => button.id === 'start');
    if (begin) begin.label = $('btn-start').textContent;
    const mic = panel?.buttons?.find(button => button.id === 'voice');
    if (mic && (!lang.labelPanel || ui.lang === 'ko')) mic.label = $('voice-label').textContent;
    stage.setXrPanel(lang.labelPanel ? lang.labelPanel(panel, snap, debrief, voiceLive) : panel);
  }

  function handleXrAction(id) {
    touchBoothIdle();
    if (id === 'start') start();
    else if (id === 'mode-standard') setMode('standard');
    else if (id === 'mode-rush') setMode('rush');
    else if (panels.handleXrAction(id)) return;
    else if (id === 'voice') void toggleVoice();
    else if (id === 'voice-skip') skipVoice();
    else if (id === 'replay') replay();
    else if (id === 'replay-rush') replay('rush');
    else if (id === 'replay-standard') replay('standard');
  }

  // ---------- controls ----------
  function setCaptions(on, { auto = false } = {}) {
    ui.captions = Boolean(on);
    if (!auto) ui.captionsChosen = true;
    if (!auto && on) me?.did({ act: 'help' });
    const btn = $('btn-cc');
    const label = T(ui.captions ? '자막 끄기' : '자막 켜기');
    btn.setAttribute('aria-pressed', ui.captions ? 'true' : 'false');
    if (job.captionAriaLabel) btn.setAttribute('aria-label', label);
    btn.title = label;
    syncCaption();
  }

  function setMuted(on) {
    ui.muted = Boolean(on);
    sfx.setMuted(ui.muted);
    if (paused) sfx.stopAmbience();
    stage.setMuted(ui.muted);
    const btn = $('btn-sound');
    // Hint-language desks read "sound on" as pressed; the translated screens read "muted" as pressed.
    btn.setAttribute('aria-pressed', ui.muted === lang.mutedIsPressed ? 'true' : 'false');
    btn.title = T(ui.muted ? '소리 켜기' : '소리 끄기');
  }

  const stepLook = (dir) => stage.nudgeStep(dir);

  $('btn-start').addEventListener('click', start);
  const modeBtns = [...document.querySelectorAll('.mode-opt')];
  modeBtns.forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  arrowKeyGroup(modeBtns, (b) => setMode(b.dataset.mode));
  lang.bindControls();
  $('btn-save-record').addEventListener('click', () => { void lang.saveRecord(); });
  if ($('btn-share-record')) $('btn-share-record').addEventListener('click', () => { void lang.shareRecord(); });
  $('btn-replay').addEventListener('click', () => replay());
  $('btn-replay-rush').addEventListener('click', () => replay($('btn-replay-rush').dataset.mode || 'rush'));
  $('btn-cc').addEventListener('click', () => setCaptions(!ui.captions));
  $('btn-sound').addEventListener('click', () => { setMuted(!ui.muted); me?.pick('sound', !ui.muted); });
  $('btn-vr').addEventListener('click', () => {
    if ($('btn-vr').getAttribute('aria-pressed') === 'true') void stage.exitXr();
    else void stage.enterXr();
  });
  $('look-left').addEventListener('click', () => stepLook(-1));
  $('look-right').addEventListener('click', () => stepLook(1));
  $(panels.confirmButtonId).addEventListener('click', panels.confirmPaper);
  $('voice-orb').addEventListener('click', () => { void toggleVoice(); });
  $('btn-voice-skip').addEventListener('click', skipVoice);
  actionBtn().addEventListener('click', () => {
    const id = actionBtn().dataset.prop;
    if (id) stage.triggerProp(id);
  });
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') { stepLook(-1); e.preventDefault(); return; }
    if (e.key === 'ArrowRight') { stepLook(1); e.preventDefault(); return; }
    const id = view.shortcutProp(e, state.snapshot());
    if (id) {
      e.preventDefault();
      stage.triggerProp(id);
    }
  });
  window.addEventListener('resize', () => {
    const list = $(panels.listPanelId);
    if (!fitPanels && !list.classList.contains('hidden')) placeNear(list, panels.listProp, 'right');
  });

  lang.begin();
  $('btn-start').disabled = false;
  if (me?.quiet()) { setMuted(true); setCaptions(true, { auto: true }); }

  // Debug handle for automated browser checks.
  return {
    ready: true,
    fast: FAST,
    state: () => state.snapshot(),
    stage: () => stage.getDebugState(),
    getDebugState: () => ({ state: state.snapshot(), stage: stage.getDebugState(), ui: { ...ui, lastSnap: undefined, voiceModel: voice.modelStatus } }),
    start,
    replay,
    reset: replay,
    setMode,
    patience: () => state.patience(),
    buildDebrief: () => state.buildDebrief(),
    triggerProp: (id) => stage.triggerProp(id),
    lookYaw: (deg) => stage.lookYaw(deg),
    nudgeYaw: (deg) => stage.nudgeYaw(deg),
    nudgeStep: (dir) => stage.nudgeStep(dir),
    playClip: (key) => stage.playClip(key, { onEnded: handleClipEnded, onProgress: handleClipProgress }),
    endClip: (key) => handleClipEnded(key || state.snapshot().clip),
    triggerImpatience: () => {
      const res = state.triggerImpatience();
      if (res.ok) render(res.snapshot);
      return res.ok;
    },
    submitVoice: (text) => handleVoiceFinal({ text: String(text || ''), code: null }, { direct: true }),
    skipVoice,
    setCaptions,
    setMuted,
    lang: () => ui.lang,
    propScreen: (id) => stage.propScreen(id),
    voiceStatus: () => ({ model: voice.modelStatus, listening: ui.voiceListening, code: ui.voiceCode, recognizing: voice.recognizing }),
    ...panels.handle,
    ...lang.handle
  };
}

/** Start one workplace. handleName is the window property automated checks use. */
export function startWorkplace(job, handleName) {
  boot(job).then((handle) => { window[handleName] = handle; }).catch((err) => {
    console.error(err);
    const el = document.getElementById('hint');
    if (el) {
      el.textContent = job.lang.failText('화면을 불러오지 못했어요. 새로 고침해 주세요');
      el.classList.add('show');
    }
  });
}
