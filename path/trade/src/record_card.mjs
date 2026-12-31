// "My live shift record" card of the export trade. Drawing, saving and sharing live in path-vr-shared/job_record_card.mjs.
import { defineJobRecordCard } from '../shared/job_record_card.mjs?v=243457fd112c';
import { personName, tr } from './i18n_hints.mjs?v=c89165904cfd';

export * from '../shared/job_record_card.mjs?v=243457fd112c';

export const { buildRecordCardModel } = defineJobRecordCard({ tr, personName });
