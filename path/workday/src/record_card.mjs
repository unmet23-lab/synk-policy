// "My live shift record" card of the hotel front. Drawing, saving and sharing live in path-vr-shared/job_record_card.mjs.
import { defineJobRecordCard } from '../shared/job_record_card.mjs?v=68c4519b0a81';
import { personName, tr } from './i18n_hints.mjs?v=30a1ea811181';

export * from '../shared/job_record_card.mjs?v=68c4519b0a81';

export const { buildRecordCardModel } = defineJobRecordCard({ tr, personName });
