// "My live shift record" card of the export trade. Drawing, saving and sharing live in path-vr-shared/job_record_card.mjs.
import { defineJobRecordCard } from '../shared/job_record_card.mjs?v=3bd8a2f193c2';
import { personName, tr } from './i18n_hints.mjs?v=1af22fa272b3';

export * from '../shared/job_record_card.mjs?v=3bd8a2f193c2';

export const { buildRecordCardModel } = defineJobRecordCard({ tr, personName });
