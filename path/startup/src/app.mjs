// SYNK PATH Seoul Seongsu IT startup product studio shift: tech lead orientation, then three
// live-action teammates (morning standup API & multilingual design check, pre-deploy duplicate-click bug stop,
// partner demo staging build & checklist) and closing debrief.
// The engine is path-vr-shared/workplace_app.mjs; this file names the parts of this workplace.
import { createStartupState } from './startup_state.mjs?v=159d3f420f28';
import { createStartupStage } from './startup_stage.mjs?v=e56450c5be4a';
import { createVoiceMic } from './voice_mic.mjs?v=159d3f420f28';
import { createVrSfx } from './sfx_vr.mjs?v=159d3f420f28';
import * as hints from './hint_lang.mjs?v=2d52a9e0f441';
import * as card from './record_card.mjs?v=dd5f07da4279';
import * as view from './startup_ui.mjs?v=744a6b9d9d5d';
import { startWorkplace } from '../shared/workplace_app.mjs?v=52573c441d05';
import { deskPanels } from '../shared/app_desk_panels.mjs?v=490f2402b763';
import { hintLanguage } from '../shared/app_hint_lang.mjs?v=726eabe5a653';

startWorkplace({
  key: 'startup',
  pilotUrl: 'data/startup_pilot.json',
  createState: createStartupState,
  createStage: createStartupStage,
  createVoiceMic,
  createVrSfx,
  view,
  sounds: { phone: 'playPhoneClick', deploy: 'playDeploy' },
  panels: deskPanels({
    listName: 'pos',
    listTitle: view.posTitle,
    paper: 'card',
    confirmText: '체크리스트 확인',
    mono: ['확인 티켓', '확인 품번', '주문 번호'],
    alert: ['주의 사항', '필수 제외']
  }),
  lang: hintLanguage({
    hints,
    card,
    quickCard: true,
    slug: 'startup'
  }),
  stampBadges: true
}, '__SYNK_STARTUP_VR__');
