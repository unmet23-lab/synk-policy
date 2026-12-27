// SYNK PATH international clinic desk shift: the head coordinator's orientation, then three live-action
// patients (a 10 am allergy chart check, a 40 minute wait claim with no interpreter, a follow-up visit's
// two requests) and her closing words. The film leads; pressure is felt (a hairline, a pulse), not counted.
// Hint languages sit under the Korean lines for international students.
// The engine is path-vr-shared/workplace_app.mjs; this file names the parts of this workplace.
import { createMedicalState } from './medical_state.mjs?v=2c8503c45fa7';
import { createMedicalStage } from './medical_stage.mjs?v=836cd62744c0';
import { createVoiceMic } from './voice_mic.mjs?v=2c8503c45fa7';
import { createVrSfx } from './sfx_vr.mjs?v=2c8503c45fa7';
import * as hints from './hint_lang.mjs?v=2ae0baf676b6';
import * as card from './record_card.mjs?v=005b24bd149c';
import * as view from './medical_ui.mjs?v=25adf1ca1727';
import { startWorkplace } from '../shared/workplace_app.mjs?v=2c8503c45fa7';
import { deskPanels } from '../shared/app_desk_panels.mjs?v=2c8503c45fa7';
import { hintLanguage } from '../shared/app_hint_lang.mjs?v=2c8503c45fa7';

startWorkplace({
  key: 'medical',
  pilotUrl: 'data/medical_pilot.json',
  createState: createMedicalState,
  createStage: createMedicalStage,
  createVoiceMic,
  createVrSfx,
  view,
  sounds: { phone: 'playPhoneClick', card: 'playCard' },
  panels: deskPanels({
    listName: 'emr',
    listTitle: view.emrTitle,
    paper: 'chart',
    confirmText: '접수표 확인',
    mono: ['예약 번호'],
    alert: ['알레르기 주의']
  }),
  lang: hintLanguage({
    hints,
    card,
    slug: 'medical'
  })
}, '__SYNK_MEDICAL_VR__');
