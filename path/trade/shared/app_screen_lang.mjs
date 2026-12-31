// Language kit of the hotel front and the export trade desk: the whole screen follows the chosen language,
// and the address keeps it (?lang=). Words come from the workplace's i18n_hints.mjs.
import { htmlLang, make } from './workplace_app.mjs?v=52573c441d05';

const JOB_TAB_KEY = { hub: 'hubTab', hotel: 'hotelTab', trade: 'tradeTab', medical: 'medicalTab', kbeauty: 'kbeautyTab', cafe: 'cafeTab', startup: 'startupTab', airport: 'airportTab' };

/**
 * words: i18n_hints.mjs. card: record_card.mjs. slug: public folder. reserveFrom: id on the reserve link.
 * text: { titleTab, lead, rush, start, badges, switchId, switchText } screen words (Korean keys).
 * applyOwn(app): the workplace's own labels. noticeSelector: where the pilot notice sits.
 * personMeta(app, item, raw): the closing card's meta line for one person.
 */
export function screenLanguage({ words, card, slug, reserveFrom, text, applyOwn = () => {}, noticeSelector = '.notice', personMeta }) {
  const { LANGS, captionLines, common, langFromSearch, normalizeLang, personName, tipTranslation, tr, voiceHintView, withLang } = words;

  // Stage support can arrive before the language kit is attached.
  // Refresh the same control on both language and headset changes.
  function labelHeadset(btn, lang, presenting, longLabel) {
    const action = common(lang, presenting ? 'headsetEnd' : 'headset');
    if (longLabel) {
      const label = btn.firstElementChild || document.createElement('span');
      if (!label.parentNode) btn.replaceChildren(label);
      label.textContent = common(lang, presenting ? 'vrExit' : 'vrEnter');
      btn.dataset.compact = presenting ? 'VR ×' : 'VR';
    }
    btn.title = action;
    btn.setAttribute('aria-label', btn.textContent.trim() + ', ' + action);
  }

  function create(app) {
    const koreanTitle = document.title;
    const { $, pilot, state, sfx, stage, ui, render, renderDebrief, setCaptions, setMuted, withBoothQuery, me } = app;
    const shared = me?.lang();
    if (!new URLSearchParams(location.search).has('lang') && LANGS.includes(shared)) ui.lang = shared;
    const { view } = app.job;
    const T = (ko) => tr(ui.lang, ko);
    app.common = (key) => common(ui.lang, key);
    // Keep identifiers intact even if a customer name happens to be a translated label.
    const literal = new Set(['성명', '여권 번호', '바이어', '수하인', '문서 번호']);
    app.paperValue = (key, value) => literal.has(key) ? value : T(value);
    app.orderLabel = (o) => [o.no, T(o.status), T(o.note)].filter(Boolean).join(' ');

    const LINKS = [...document.querySelectorAll('nav.job-switch a.job-tab'), $(text.switchId), $('btn-other-jobs')];
    LINKS.forEach((a) => { a.dataset.href = a.getAttribute('href'); });

    function syncAddress() {
      const url = new URL(location.href);
      if (ui.lang === 'ko') url.searchParams.delete('lang');
      else url.searchParams.set('lang', ui.lang);
      if (url.href !== location.href) {
        try { history.replaceState(history.state, '', url.href); } catch { /* read-only history */ }
      }
    }

    function applyLang(lang, { push = false } = {}) {
      ui.lang = normalizeLang(lang);
      const L = ui.lang;
      document.documentElement.lang = htmlLang(L);
      document.querySelectorAll('.lang-opt').forEach((b) => b.setAttribute('aria-pressed', b.dataset.lang === L ? 'true' : 'false'));
      if (push) {
        me?.pick('lang', L);
        syncAddress();
      }
      $('lang-switch').setAttribute('aria-label', T('언어 선택'));
      document.querySelectorAll('.job-tab[data-job]').forEach((el) => { el.textContent = common(L, JOB_TAB_KEY[el.dataset.job]); });
      document.querySelector('nav.job-switch').setAttribute('aria-label', T('직무 선택'));
      LINKS.forEach((a) => a.setAttribute('href', withBoothQuery(withLang(a.dataset.href, L))));
      $('btn-reserve-path').setAttribute('href', `/reserve/path/?from=${reserveFrom}&lang=${L}`);
      document.querySelector('.title-copy h1').textContent = common(L, text.titleTab);
      document.title = L === 'ko' ? koreanTitle : 'SYNK PATH | ' + common(L, text.titleTab);
      $('stage').setAttribute('aria-label', common(L, app.job.key === 'hotel' ? 'hotelScene' : 'tradeScene'));
      document.querySelector('.top-toolbar').setAttribute('aria-label', common(L, 'toolbar'));
      $('look-left').setAttribute('aria-label', common(L, 'lookLeft'));
      $('look-right').setAttribute('aria-label', common(L, 'lookRight'));
      $('title-bar').setAttribute('aria-label', common(L, 'intro'));
      $('voice-dock').setAttribute('aria-label', common(L, 'speak'));
      if ($('erp-panel')) $('erp-panel').setAttribute('aria-label', T('무역 ERP 선적 현황'));
      labelHeadset($('btn-vr'), L, ui.xrPresenting, app.job.vrButtonText);
      app.labelVoice();
      document.querySelector('.title-copy p').textContent = T(text.lead);
      document.querySelector('.mode-toggle').setAttribute('aria-label', T('근무 방식'));
      document.querySelectorAll('.mode-opt').forEach((b) => { b.textContent = T(b.dataset.mode === 'rush' ? text.rush : '기본 근무'); });
      ui.startText = T(text.start);
      document.querySelectorAll(noticeSelector).forEach((el) => { el.textContent = common(L, 'notice'); });
      $('btn-cc').textContent = common(L, 'cc');
      $('done-badges').setAttribute('aria-label', T(text.badges));
      $('btn-replay').textContent = common(L, 'replay');
      $('btn-save-record').textContent = common(L, 'saveRecord');
      if ($('btn-share-record')) $('btn-share-record').textContent = common(L, 'shareRecord');
      $('btn-reserve-path').textContent = common(L, 'reserve');
      $(text.switchId).textContent = T(text.switchText);
      $('btn-other-jobs').textContent = common(L, 'otherJobsLink');
      applyOwn(app);
      // A student who picked their own language gets captions, unless they already chose for themselves.
      if (L !== 'ko' && !ui.captions && !ui.captionsChosen) setCaptions(true, { auto: true });
      else setCaptions(ui.captions, { auto: true });
      setMuted(ui.muted);
      app.forgetPaper();
      render();
      if (state.snapshot().phase === 'complete') renderDebrief();
    }

    // ---------- record card ----------
    function showSaveToast(message) {
      const el = $('save-toast');
      el.textContent = message;
      el.classList.add('show');
      clearTimeout(ui.saveTimer);
      ui.saveTimer = setTimeout(() => el.classList.remove('show'), 2800);
    }

    const cardModel = () => card.buildRecordCardModel({ job: app.job.key, debriefView: ui.recordView, lang: ui.lang, dateText: card.formatCardDate(new Date()) });

    async function shareRecord() {
      if (ui.sharing || !ui.recordView) return { ok: false };
      ui.sharing = true;
      const btn = $('btn-share-record');
      if (btn) btn.disabled = true;
      try {
        const shareUrl = `https://synk.im/path/${slug}/${ui.lang !== 'ko' ? `?lang=${ui.lang}` : ''}`;
        const res = await card.shareRecordCard(cardModel(), shareUrl);
        const said = { 'file-share': 'recordShared', 'download-and-copy': 'recordSavedCopied', 'download-only': 'recordSaved' }[res.mode];
        if (said) { sfx.playTap(); showSaveToast(common(ui.lang, said)); }
        return res;
      } finally {
        ui.sharing = false;
        if (btn) btn.disabled = false;
      }
    }

    async function saveRecord() {
      if (!ui.recordView) return { ok: false };
      const model = cardModel();
      const res = await card.downloadRecordCard(model, model.filename);
      if (res.ok) {
        sfx.playTap();
        showSaveToast(common(ui.lang, 'recordSaved'));
      }
      return res;
    }

    return {
      T,
      // Reuse the screen labels in the headset. The learner's own speech stays verbatim.
      labelPanel(panel, snap, raw, live) {
        if (!panel || (ui.lang === 'ko' && !snap.orders?.length)) return panel;
        const entries = snap.rooms || snap.orders || [];
        const label = button => {
          const { id } = button;
          if (id === 'start') return button.label;
          if (id === 'mode-rush') return T(text.rush);
          if (id === 'voice-skip' && snap.voiceSkipLabel) return T(snap.voiceSkipLabel);
          if (id === 'voice') return $('voice-label').textContent;
          if (id.startsWith('perk-')) {
            const perk = snap.perkOptions?.find(o => 'perk-' + o.id === id);
            if (perk) return (perk.on ? '✓  ' : '○  ') + T(perk.label);
          }
          const entry = entries.find(o => 'order-' + o.no === id || 'room-' + o.no === id);
          return entry ? app.orderLabel(entry) : T(button.label);
        };
        const buttons = panel.buttons.map(button => {
          const next = { ...button, label: ui.lang === 'ko' ? button.label : label(button) };
          const order = snap.orders?.find(o => 'order-' + o.no === button.id);
          if (order?.status && order.note) next.labelRows = [order.no + ' ' + T(order.status), T(order.note)];
          return next;
        });
        if (ui.lang === 'ko') return { ...panel, buttons };
        if (panel.id === 'title') {
          return { ...panel, title: common(ui.lang, text.titleTab), lines: [T(text.lead)], buttons };
        }
        if (panel.id === 'complete' && raw) {
          const view = this.debrief(raw);
          const lines = [[view.modeLabel, view.total].filter(Boolean).join('  ')];
          for (const c of view.cards) lines.push([c.name, c.meta[0], c.reaction].filter(Boolean).join('  '));
          if (view.badges.length) lines.push(view.badges.join(', '));
          return { ...panel, title: view.title, lines, buttons };
        }
        const paper = panel.id === 'docs' ? snap.docCard
          : (panel.id === 'passport' || panel.id === 'vipcard') ? snap.idCard : null;
        const lines = paper
          ? paper.rows.flatMap(([k, v]) => {
            const value = app.paperValue(k, v);
            const prefix = T(k) + '  ';
            // One more row fits above the 110px confirmation button. Keep the three terms in order.
            if (panel.id === 'docs' && k === '필수 요청' && paper.rows.length < 6 && buttons.length === 1) {
              const cut = value.indexOf(', ');
              if (cut > 0) return [prefix + value.slice(0, cut + 1), value.slice(cut + 2)];
            }
            return [prefix + value];
          })
          : panel.lines.map(line => line === live ? line : line.split('  ').map(T).join('  '));
        return { ...panel, title: T(panel.title), lines, buttons };
      },
      mutedIsPressed: true,
      dockClass: () => '',
      bodyClass: () => (ui.lang !== 'ko' ? ' lang-hint' : ''),
      // Two lines: the Korean line as spoken on film, then the chosen language under it.
      syncCaption(snap) {
        const line = view.captionText(snap, ui.captions, pilot);
        const lines = captionLines(snap.clip, line, ui.lang);
        const ko = make('span', 'cap-ko');
        ko.lang = 'ko';
        ko.textContent = lines.ko;
        const trLine = make('span', 'cap-tr');
        trLine.lang = htmlLang(ui.lang);
        trLine.textContent = lines.tr;
        trLine.classList.toggle('hidden', !lines.tr);
        $('caption').replaceChildren(ko, trLine);
        $('caption').classList.toggle('hidden', !line);
        stage.setXrCaption(lines.tr ? lines.ko + '\n' + lines.tr : lines.ko);
      },
      // Speaking helper for every hint language: what to do in the student's language and a Korean line to say.
      renderVoiceHint(snap) {
        const help = voiceHintView(ui.lang, snap, pilot);
        $('voice-hint-box').classList.toggle('hidden', !help);
        if (!help) return;
        $('vh-label').textContent = help.label;
        $('vh-guide').textContent = help.guide;
        $('vh-example').textContent = help.example;
        $('vh-example-tr').textContent = help.exampleTr;
      },
      debrief(raw) {
        const v = view.debriefView(raw, pilot);
        ui.recordView = v;
        return {
          modeLabel: T(v.modeLabel),
          title: T(v.title),
          total: v.total ? T(`근무 시간 ${v.total}`) : '',
          badges: v.badges.map(T),
          altMode: v.altMode,
          altModeLabel: T(v.altModeLabel),
          cards: (v.cases || v.guests).map((c, i) => {
            const cls = v.cases ? 'case' : 'guest';
            const tip = make('p', `${cls}-tip`, c.tip);
            tip.lang = 'ko';
            const tips = [tip];
            const meaning = tipTranslation(ui.lang, c.id);
            if (meaning) {
              const p = make('p', 'case-tip-tr', meaning);
              p.lang = htmlLang(ui.lang);
              tips.push(p);
            }
            return { id: c.id, name: personName(ui.lang, c.id, c.name), reaction: T(c.reaction), meta: personMeta(app, c, raw, i), spoken: c.spoken, tips };
          })
        };
      },
      bindControls() {
        document.querySelectorAll('.lang-opt').forEach((b) => b.addEventListener('click', () => applyLang(b.dataset.lang, { push: true })));
      },
      syncAddress,
      begin() { applyLang(ui.lang); },
      shareRecord,
      saveRecord,
      handle: {
        setLang: (lang) => { applyLang(lang, { push: true }); return ui.lang; },
        langs: LANGS,
        recordModel: () => (ui.recordView ? cardModel() : null),
        saveRecord
      }
    };
  }

  return {
    normalizeLang,
    labelHeadset,
    failText: (ko) => tr(langFromSearch(location.search), ko),
    fields: () => ({ lang: langFromSearch(location.search), saveTimer: 0, recordView: null }),
    create
  };
}
