import type { AttachmentKind, JobStatus, StageKey, StageState, TrackingProjection } from '../types/tracking';

/*
 * Checks a value against the customer snapshot (TrackingProjection,
 * docs/api-contract.md schemaVersion "0") field by field: every field there,
 * of the right kind, and nothing else. Tests use it on the snapshots the ERP
 * really sends (fixtures/erp, and the ERP's own tests when this checkout sits
 * next to it), so a change on either side shows as a list of problems rather
 * than a page that breaks. It imports types only, so Node can load it as is.
 */

const STATUSES: JobStatus[] = ['INTAKE', 'INSPECTED', 'CONTRACTED', 'IN_REPAIR', 'READY', 'LISTED', 'RESERVED', 'DELIVERED', 'SOLD', 'SETTLED', 'PAID', 'RETURNED'];
const STAGES: StageKey[] = ['INSPECTION', 'AGREEMENT', 'SERVICE', 'LISTING', 'SALE', 'PAYOUT'];
const STAGE_STATES: StageState[] = ['DONE', 'CURRENT', 'SKIPPED', 'UPCOMING'];
const KINDS: AttachmentKind[] = ['INTAKE', 'INSPECTION', 'REPAIR', 'QC', 'CONTRACT', 'OTHER'];

const TOP_KEYS: Array<keyof TrackingProjection> = [
  'schemaVersion', 'projectionVersion', 'sourceUpdatedAt', 'publishedAt', 'fetchedAt', 'trackingCode', 'ownerEmailMasked', 'watch',
  'currentStatus', 'statusLabel', 'statusReason', 'milestones', 'timeline', 'attachments', 'finance', 'listing',
];
const WATCH_KEYS = ['brand', 'model', 'reference', 'serialMasked', 'imageAttachmentId'];
const EVENT_KEYS = ['eventId', 'type', 'label', 'occurredAt', 'description', 'stage', 'attachmentIds', 'correctsEventIds'];
const ATTACHMENT_KEYS = ['attachmentId', 'eventId', 'kind', 'name', 'mimeType', 'availability'];
const FINANCE_KEYS = ['currency', 'amountScope', 'approvedNetAmount', 'liabilityStatus', 'allocationStatus', 'cashTransferredAmount', 'withholdingTaxAmount'];

/** The tracking code's shape: CT- then two groups of four from the ERP's alphabet (no 0, 1, I or O). */
const TRACKING_CODE = /^CT-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
/** A time with its offset, as the ERP (+07:00) and the BFF (Z) write them. */
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;
/** Money as a decimal string with two places; null means not known, never zero. */
const AMOUNT = /^-?\d+\.\d{2}$/;

type Problems = string[];
type Obj = Record<string, unknown>;

const isObject = (value: unknown): value is Obj => typeof value === 'object' && value !== null && !Array.isArray(value);

function exactKeys(problems: Problems, path: string, value: Obj, keys: readonly string[]) {
  for (const key of keys) if (!(key in value)) problems.push(`${path}.${key} is missing`);
  for (const key of Object.keys(value)) if (!keys.includes(key)) problems.push(`${path}.${key} is not in the contract`);
}

// A field that is missing has been named by exactKeys already: the checks below leave it out.

function text(problems: Problems, path: string, value: unknown, { empty = false } = {}) {
  if (value === undefined) return;
  if (typeof value !== 'string' || (!empty && !value.trim())) problems.push(`${path} should be ${empty ? 'a string' : 'a non-empty string'}`);
}

function textOrNull(problems: Problems, path: string, value: unknown) {
  if (value !== null) text(problems, path, value);
}

function oneOf<T>(problems: Problems, path: string, value: unknown, allowed: readonly T[], { nullable = false } = {}) {
  if (value === undefined || (nullable && value === null)) return;
  if (!allowed.includes(value as T)) problems.push(`${path} should be one of ${allowed.join(', ')}${nullable ? ' or null' : ''}, not ${JSON.stringify(value)}`);
}

function matches(problems: Problems, path: string, value: unknown, pattern: RegExp, { nullable = false } = {}) {
  if (value === undefined || (nullable && value === null)) return;
  if (typeof value !== 'string' || !pattern.test(value)) problems.push(`${path} does not have the right shape: ${JSON.stringify(value)}`);
}

function stringList(problems: Problems, path: string, value: unknown) {
  if (value === undefined) return;
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || !item)) problems.push(`${path} should be a list of ids`);
}

/** Everything wrong with the value as a customer snapshot; empty when it is one. */
export function projectionProblems(value: unknown): string[] {
  const problems: Problems = [];
  if (!isObject(value)) return ['the snapshot should be an object'];
  exactKeys(problems, 'snapshot', value, TOP_KEYS);

  if ('schemaVersion' in value && value.schemaVersion !== '0') problems.push(`snapshot.schemaVersion should be "0", not ${JSON.stringify(value.schemaVersion)}`);
  if ('projectionVersion' in value && !Number.isInteger(value.projectionVersion) || (value.projectionVersion as number) < 1) problems.push('snapshot.projectionVersion should be a whole number from 1');
  for (const key of ['sourceUpdatedAt', 'publishedAt', 'fetchedAt'] as const) matches(problems, `snapshot.${key}`, value[key], TIME);
  matches(problems, 'snapshot.trackingCode', value.trackingCode, TRACKING_CODE);
  textOrNull(problems, 'snapshot.ownerEmailMasked', value.ownerEmailMasked);
  if (typeof value.ownerEmailMasked === 'string' && /^[^•@]+@/.test(value.ownerEmailMasked)) problems.push('snapshot.ownerEmailMasked shows the whole name before @');
  oneOf(problems, 'snapshot.currentStatus', value.currentStatus, STATUSES);
  text(problems, 'snapshot.statusLabel', value.statusLabel);
  textOrNull(problems, 'snapshot.statusReason', value.statusReason);

  if (!isObject(value.watch)) { if ('watch' in value) problems.push('snapshot.watch should be an object'); }
  else {
    exactKeys(problems, 'watch', value.watch, WATCH_KEYS);
    for (const key of ['brand', 'model', 'reference', 'serialMasked'] as const) text(problems, `watch.${key}`, value.watch[key], { empty: true });
    textOrNull(problems, 'watch.imageAttachmentId', value.watch.imageAttachmentId);
  }

  if (!Array.isArray(value.milestones)) { if ('milestones' in value) problems.push('snapshot.milestones should be a list'); }
  else {
    const keys = value.milestones.map((item: unknown) => (isObject(item) ? item.key : undefined));
    if (keys.join(' ') !== STAGES.join(' ')) problems.push(`snapshot.milestones should be the six stages in order, not ${keys.join(' ')}`);
    value.milestones.forEach((item: unknown, index: number) => {
      if (!isObject(item)) return problems.push(`milestones[${index}] should be an object`);
      exactKeys(problems, `milestones[${index}]`, item, ['key', 'state']);
      oneOf(problems, `milestones[${index}].state`, item.state, STAGE_STATES);
    });
  }

  const attachmentIds = new Set<string>();
  if (!Array.isArray(value.attachments)) { if ('attachments' in value) problems.push('snapshot.attachments should be a list'); }
  else value.attachments.forEach((item: unknown, index: number) => {
    const path = `attachments[${index}]`;
    if (!isObject(item)) return problems.push(`${path} should be an object`);
    exactKeys(problems, path, item, ATTACHMENT_KEYS);
    text(problems, `${path}.attachmentId`, item.attachmentId);
    if (typeof item.attachmentId === 'string') {
      if (attachmentIds.has(item.attachmentId)) problems.push(`${path}.attachmentId ${item.attachmentId} is listed twice`);
      attachmentIds.add(item.attachmentId);
    }
    textOrNull(problems, `${path}.eventId`, item.eventId);
    oneOf(problems, `${path}.kind`, item.kind, KINDS);
    text(problems, `${path}.name`, item.name);
    text(problems, `${path}.mimeType`, item.mimeType);
    oneOf(problems, `${path}.availability`, item.availability, ['AVAILABLE', 'UNAVAILABLE']);
  });

  const eventIds = new Set<string>();
  if (!Array.isArray(value.timeline)) { if ('timeline' in value) problems.push('snapshot.timeline should be a list'); }
  else {
    value.timeline.forEach((item: unknown, index: number) => {
      if (isObject(item) && typeof item.eventId === 'string') {
        if (eventIds.has(item.eventId)) problems.push(`timeline[${index}].eventId ${item.eventId} is listed twice`);
        eventIds.add(item.eventId);
      }
    });
    value.timeline.forEach((item: unknown, index: number) => {
      const path = `timeline[${index}]`;
      if (!isObject(item)) return problems.push(`${path} should be an object`);
      exactKeys(problems, path, item, EVENT_KEYS);
      for (const key of ['eventId', 'type', 'label', 'description'] as const) text(problems, `${path}.${key}`, item[key]);
      matches(problems, `${path}.occurredAt`, item.occurredAt, TIME);
      oneOf(problems, `${path}.stage`, item.stage, STAGES, { nullable: true });
      stringList(problems, `${path}.attachmentIds`, item.attachmentIds);
      stringList(problems, `${path}.correctsEventIds`, item.correctsEventIds);
      if (Array.isArray(item.attachmentIds)) for (const id of item.attachmentIds) {
        if (typeof id === 'string' && !attachmentIds.has(id)) problems.push(`${path} points at attachment ${id}, which the snapshot does not list`);
      }
      if (Array.isArray(item.correctsEventIds)) for (const id of item.correctsEventIds) {
        if (typeof id === 'string' && !eventIds.has(id)) problems.push(`${path} corrects event ${id}, which the timeline does not have`);
      }
    });
    const times = value.timeline.map((item: unknown) => (isObject(item) ? Date.parse(String(item.occurredAt)) : NaN));
    if (times.some((time: number, index: number) => index > 0 && time < times[index - 1]!)) problems.push('snapshot.timeline is not in time order');
  }
  if (Array.isArray(value.attachments)) value.attachments.forEach((item: unknown, index: number) => {
    if (isObject(item) && typeof item.eventId === 'string' && !eventIds.has(item.eventId)) {
      problems.push(`attachments[${index}] belongs to event ${item.eventId}, which the timeline does not have`);
    }
  });
  if (isObject(value.watch) && typeof value.watch.imageAttachmentId === 'string' && !attachmentIds.has(value.watch.imageAttachmentId)) {
    problems.push(`watch.imageAttachmentId ${value.watch.imageAttachmentId} is not a listed attachment`);
  }

  if (value.finance !== null && value.finance !== undefined) {
    if (!isObject(value.finance)) problems.push('snapshot.finance should be an object or null');
    else {
      const finance = value.finance;
      exactKeys(problems, 'finance', finance, FINANCE_KEYS);
      oneOf(problems, 'finance.currency', finance.currency, ['THB']);
      oneOf(problems, 'finance.amountScope', finance.amountScope, ['JOB']);
      matches(problems, 'finance.approvedNetAmount', finance.approvedNetAmount, AMOUNT);
      oneOf(problems, 'finance.liabilityStatus', finance.liabilityStatus, ['OPEN', 'PARTIAL', 'CLOSED'], { nullable: true });
      oneOf(problems, 'finance.allocationStatus', finance.allocationStatus, ['ALLOCATED', 'UNALLOCATED', 'NOT_APPLICABLE']);
      matches(problems, 'finance.cashTransferredAmount', finance.cashTransferredAmount, AMOUNT, { nullable: true });
      matches(problems, 'finance.withholdingTaxAmount', finance.withholdingTaxAmount, AMOUNT, { nullable: true });
    }
  }

  if (value.listing !== null && value.listing !== undefined) {
    if (!isObject(value.listing)) problems.push('snapshot.listing should be an object or null');
    else {
      exactKeys(problems, 'listing', value.listing, ['url']);
      matches(problems, 'listing.url', value.listing.url, /^https:\/\/\S+$/);
    }
  }
  return problems;
}
