// SYNK PATH Incheon International Airport Terminal 2 check-in shift: senior manager orientation, then three
// live-action passengers (power-bank safety separation, transfer fragile equipment claim, VIP lounge & priority tag)
// and closing debrief.
// The engine is path-vr-shared/workplace_app.mjs; this file names the parts of this workplace.
import { createAirportState } from './airport_state.mjs?v=cf1f31238c53';
import { createAirportStage } from './airport_stage.mjs?v=b0766aee52a8';
import { createVoiceMic } from './voice_mic.mjs?v=cf1f31238c53';
import { createVrSfx } from './sfx_vr.mjs?v=cf1f31238c53';
import * as hints from './hint_lang.mjs?v=d23e159c87d1';
import * as card from './record_card.mjs?v=aa319f84991d';
import * as view from './airport_ui.mjs?v=da2fee459e86';
import { startWorkplace } from '../shared/workplace_app.mjs?v=b1dde025e4fe';
import { deskPanels } from '../shared/app_desk_panels.mjs?v=e9c75756f19c';
import { hintLanguage } from '../shared/app_hint_lang.mjs?v=8acb9c97c34c';

startWorkplace({
  key: 'airport',
  pilotUrl: 'data/airport_pilot.json',
  createState: createAirportState,
  createStage: createAirportStage,
  createVoiceMic,
  createVrSfx,
  view,
  sounds: { phone: 'playPhoneClick', tag: 'playTag' },
  panels: deskPanels({
    listName: 'pos',
    listTitle: view.posTitle,
    paper: 'card',
    confirmText: '안전 규정표 확인',
    mono: ['확인 예약', '확인 품번', '주문 번호'],
    alert: ['주의 사항', '필수 제외']
  }),
  lang: hintLanguage({
    hints,
    card,
    rememberEverywhere: true, // a pick here follows the visitor to every desk
    quickCard: true,
    slug: 'airport'
  }),
  stampBadges: true,
  focusPanels: true
}, '__SYNK_AIRPORT_VR__');
