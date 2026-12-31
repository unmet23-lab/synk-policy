// SYNK PATH Seoul Yeonnam specialty cafe barista shift: manager orientation, then three
// live-action customers (milk allergy oat-milk decaf order, missed tumbler discount & shot error claim,
// regular hand-drip bean grind & gift wrap) and his closing words.
// The engine is path-vr-shared/workplace_app.mjs; this file names the parts of this workplace.
import { createCafeState } from './cafe_state.mjs?v=6d08c68a5215';
import { createCafeStage } from './cafe_stage.mjs?v=adca7e24bca7';
import { createVoiceMic } from './voice_mic.mjs?v=6d08c68a5215';
import { createVrSfx } from './sfx_vr.mjs?v=6d08c68a5215';
import * as hints from './hint_lang.mjs?v=0e1fae4811a6';
import * as card from './record_card.mjs?v=543da780497d';
import * as view from './cafe_ui.mjs?v=ca351cd25c2b';
import { startWorkplace } from '../shared/workplace_app.mjs?v=52573c441d05';
import { deskPanels } from '../shared/app_desk_panels.mjs?v=490f2402b763';
import { hintLanguage } from '../shared/app_hint_lang.mjs?v=726eabe5a653';

startWorkplace({
  key: 'cafe',
  pilotUrl: 'data/cafe_pilot.json',
  createState: createCafeState,
  createStage: createCafeStage,
  createVoiceMic,
  createVrSfx,
  view,
  sounds: { phone: 'playPhoneClick', bean: 'playBean' },
  panels: deskPanels({
    listName: 'pos',
    listTitle: view.posTitle,
    paper: 'card',
    confirmText: '주문표 확인',
    mono: ['확인 주문', '확인 품번', '주문 번호'],
    alert: ['주의 사항', '필수 제외']
  }),
  lang: hintLanguage({
    hints,
    card,
    quickCard: true,
    slug: 'cafe'
  }),
  stampBadges: true
}, '__SYNK_CAFE_VR__');
