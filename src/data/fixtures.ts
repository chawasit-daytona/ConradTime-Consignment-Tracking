import type {
  AttachmentDemoType,
  AttachmentKind,
  DemoScenario,
  DemoScenarioKey,
  JobStatus,
  StageKey,
  StageState,
  TrackingAttachment,
  TrackingEvent,
  TrackingFinance,
  TrackingJob,
} from '../types/tracking.js';
import { ILLUSTRATIVE_IMAGES } from './illustrative-images.js';

/** Two fictional owners: most demo jobs belong to the first, the exceptions to the second. */
const OWNER_A = { ownerId: 'demo-owner-a', ownerEmail: 'somchai.demo@example.com' };
const OWNER_B = { ownerId: 'demo-owner-b', ownerEmail: 'malee.demo@example.com' };

/** Everything in this file is fictional and public demo material. */
export const demoScenarios: DemoScenario[] = [
  {
    key: 'listed',
    label: 'วางจำหน่าย',
    description: 'ผ่านการตรวจและทำข้อตกลงแล้ว ไม่ต้องซ่อม เผยแพร่ขึ้นเว็บไซต์แล้ว',
    trackingCode: 'CT-DEMA-2345',
    ...OWNER_A,
  },
  {
    key: 'servicing',
    label: 'ซ่อมบำรุง',
    description: 'ทำข้อตกลงแล้ว อยู่ระหว่างดูแลให้นาฬิกาพร้อมขาย',
    trackingCode: 'CT-DEMF-2345',
    ...OWNER_A,
  },
  {
    key: 'selling',
    label: 'กำลังขาย',
    description: 'ซ่อมบำรุงและวางจำหน่ายแล้ว มีผู้ซื้ออยู่ระหว่างดำเนินการขาย',
    trackingCode: 'CT-DEMG-2345',
    ...OWNER_A,
  },
  {
    key: 'settled',
    label: 'รอโอนเงิน',
    description: 'ขายและรับชำระครบแล้ว สรุปยอดผู้ฝากเรียบร้อย รอการจ่าย',
    trackingCode: 'CT-DEMB-2345',
    ...OWNER_A,
  },
  {
    key: 'paid',
    label: 'ชำระครบแล้ว',
    description: 'ตัวอย่างภาระจ่ายปิดครบ จ่ายรวมทั้งใบสรุปยอดจึงไม่แยกยอดโอนรายเรือน',
    trackingCode: 'CT-DEMC-2345',
    ...OWNER_A,
  },
  {
    key: 'returned',
    label: 'คืนเจ้าของ',
    description: 'ตัวอย่างการถอนฝากขายและคืนเรือนก่อนทำข้อตกลง',
    trackingCode: 'CT-DEMD-2345',
    ...OWNER_B,
  },
  {
    key: 'reversed',
    label: 'ปรับปรุงยอดจ่าย',
    description: 'กลับรายการจ่ายในบัญชีแล้ว ยังไม่ยืนยันว่ามีการเรียกคืนเงินสด',
    trackingCode: 'CT-DEME-2345',
    ...OWNER_B,
  },
];

/**
 * The ERP statuses each customer-facing stage covers, in stage order and with
 * the status that finishes the stage last. The ERP records the condition check
 * on the intake form, so a job opens at INSPECTED; INTAKE is only an older job
 * still waiting for its check.
 */
const stageStatuses: Record<StageKey, JobStatus[]> = {
  INSPECTION: ['INTAKE', 'INSPECTED'],
  AGREEMENT: ['CONTRACTED'],
  SERVICE: ['IN_REPAIR', 'READY'],
  LISTING: ['LISTED'],
  SALE: ['RESERVED', 'DELIVERED', 'SOLD'],
  PAYOUT: ['SETTLED', 'PAID'],
};
const stageOrder = Object.keys(stageStatuses) as StageKey[];
const statusOrder = stageOrder.flatMap((stage) => stageStatuses[stage]);

/**
 * Each stage's state for a job at `status`: stages before it are done, the
 * stage it is in is done once its last status is reached, and service is
 * skipped once a job that needed no repair is ready or has moved past it.
 */
function stagesFor(status: JobStatus, serviced: boolean): TrackingJob['milestones'] {
  const at = stageOrder.findIndex((stage) => stageStatuses[stage].includes(status));
  const finished = stageStatuses[stageOrder[at]!].at(-1) === status;
  return stageOrder.map((key, index): { key: StageKey; state: StageState } => ({
    key,
    state: key === 'SERVICE' && !serviced && (index < at || (index === at && finished)) ? 'SKIPPED'
      : index < at || (index === at && finished) ? 'DONE'
      : index === at ? 'CURRENT'
      : 'UPCOMING',
  }));
}

const statusLabels: Record<JobStatus, string> = {
  INTAKE: 'รับนาฬิกาฝากขาย',
  INSPECTED: 'ตรวจสอบสภาพนาฬิกา',
  CONTRACTED: 'เอกสารข้อตกลงยอดสุทธิผู้ฝาก',
  IN_REPAIR: 'อยู่ระหว่างซ่อมบำรุง',
  READY: 'ดูแลให้นาฬิกาพร้อมขาย',
  LISTED: 'ทำการตลาดเผยแพร่ขึ้นเว็บไซต์',
  RESERVED: 'อยู่ระหว่างดำเนินการขาย',
  DELIVERED: 'อยู่ระหว่างดำเนินการขาย',
  SOLD: 'ขายสำเร็จ',
  SETTLED: 'สรุปยอด รอโอนเงิน',
  PAID: 'ชำระยอดผู้ฝากสำเร็จ',
  RETURNED: 'คืนเจ้าของแล้ว',
};

/** Where each demo job has got, and whether its watch went through service. */
const scenarioSetup: Record<DemoScenarioKey, { status: JobStatus; serviced: boolean }> = {
  listed: { status: 'LISTED', serviced: false },
  servicing: { status: 'IN_REPAIR', serviced: true },
  selling: { status: 'RESERVED', serviced: true },
  settled: { status: 'SETTLED', serviced: true },
  paid: { status: 'PAID', serviced: true },
  // Taken in, then handed back before an agreement.
  returned: { status: 'RETURNED', serviced: false },
  // Paid, then the payout was reversed, so it is back to waiting for payment.
  reversed: { status: 'SETTLED', serviced: true },
};

/** "somchai.demo@example.com" becomes "s•••@example.com". */
function maskEmail(email: string) {
  const [name = '', domain = ''] = email.split('@');
  return `${name.slice(0, 1)}•••@${domain}`;
}

/** The ERP Kind each demo evidence would be filed under. */
const attachmentKinds: Record<AttachmentDemoType, AttachmentKind> = {
  intake: 'INTAKE',
  contract: 'CONTRACT',
  service: 'REPAIR',
  listing: 'OTHER',
  sale: 'OTHER',
  settlement: 'OTHER',
  payout: 'OTHER',
};

const attachmentNames: Record<AttachmentDemoType, string> = {
  intake: 'ภาพรับฝาก · ตัวอย่าง',
  contract: 'เอกสารข้อตกลง · ตัวอย่าง',
  service: 'ภาพหลังซ่อมบำรุง · ตัวอย่าง',
  listing: 'ประกาศจำหน่าย · ตัวอย่าง',
  sale: 'รายละเอียดการขาย · ตัวอย่าง',
  settlement: 'ใบสรุปยอด · ตัวอย่าง',
  payout: 'สรุปการจ่าย · ตัวอย่าง',
};

function buildJob(scenario: DemoScenario): TrackingJob {
  const timeline: TrackingEvent[] = [];
  const attachments: TrackingAttachment[] = [];
  const eventId = (key: string) => `evt_demo_${scenario.key}_${key}`;
  const { status, serviced } = scenarioSetup[scenario.key];
  // The furthest status the job's history reaches.
  const reachedStatus: JobStatus = scenario.key === 'returned' ? 'INSPECTED' : scenario.key === 'reversed' ? 'PAID' : status;
  const reached = (step: JobStatus) => statusOrder.indexOf(reachedStatus) >= statusOrder.indexOf(step);

  const addEvent = (
    key: string,
    type: string,
    stage: StageKey | null,
    label: string,
    occurredAt: string,
    description: string,
    demoType?: AttachmentDemoType,
    correctsEventIds: string[] = [],
  ) => {
    const id = eventId(key);
    const attachmentIds: string[] = [];
    if (demoType) {
      const attachmentId = `att_demo_${scenario.key}_${demoType}`;
      attachmentIds.push(attachmentId);
      attachments.push({
        attachmentId,
        eventId: id,
        kind: attachmentKinds[demoType],
        name: attachmentNames[demoType],
        mimeType: 'text/html',
        availability: 'AVAILABLE',
        demoType,
        assetUrl: null,
      });
    }
    timeline.push({
      eventId: id,
      type,
      label,
      occurredAt,
      description,
      stage,
      attachmentIds,
      correctsEventIds,
    });
  };

  addEvent('inspection', 'INSPECT_PASS', 'INSPECTION', 'ตรวจสอบสภาพนาฬิกา', '2026-10-10T10:15:00+07:00',
    'ตรวจตัวเรือน หน้าปัด และการเดินของเครื่องเรือนตัวอย่างแล้ว ข้อมูลทั้งหมดในหน้านี้ใช้สาธิตรูปแบบเว็บไซต์');
  addEvent('intake', 'INTAKE', 'INSPECTION', 'รับนาฬิกาฝากขาย', '2026-10-10T11:00:00+07:00',
    'รับเรือนตัวอย่างเข้าฝากขายและถ่ายภาพบันทึกสภาพไว้ ภาพที่แสดงเป็นภาพประกอบ ไม่ใช่ภาพถ่ายจริง', 'intake');

  if (scenario.key === 'returned') {
    addEvent('return', 'RETURNED', null, 'คืนนาฬิกาให้เจ้าของแล้ว', '2026-10-12T16:00:00+07:00',
      'ผู้ฝากขอรับเรือนคืนก่อนทำข้อตกลงและวางจำหน่าย ปิดงานตัวอย่างโดยไม่มีรายการขายหรือจ่ายเงิน');
  }
  if (reached('CONTRACTED')) {
    addEvent('agreement', 'CONTRACT_APPROVED', 'AGREEMENT', 'เอกสารข้อตกลงยอดสุทธิผู้ฝาก', '2026-10-12T11:00:00+07:00',
      'ตกลงยอดสุทธิผู้ฝากตัวอย่าง 350,000 บาท และแนบเอกสารข้อตกลงไว้ เงื่อนไขนี้ใช้สาธิตเท่านั้น', 'contract');
  }
  // A watch that needed no repair skips service, so it has no event here.
  // The ERP shows the repair's quote and its start, never the amount.
  if (serviced && reached('IN_REPAIR')) {
    addEvent('quote', 'REPAIR_QUOTED', 'SERVICE', 'เสนอราคาซ่อมบำรุง', '2026-10-12T15:20:00+07:00',
      'ร้านประเมินงานซ่อมบำรุงเรือนตัวอย่างและค่าใช้จ่ายแล้ว ร้านโทรขอความยินยอมจากผู้ฝากเอง');
    addEvent('repair', 'REPAIR_STARTED', 'SERVICE', 'เริ่มซ่อมบำรุง', '2026-10-13T09:30:00+07:00',
      'ส่งเรือนตัวอย่างเข้าซ่อมบำรุงแล้ว รายการงานเป็นข้อมูลสมมติ');
  }
  if (serviced && reached('READY')) {
    addEvent('service', 'SERVICE_DONE', 'SERVICE', 'ดูแลให้นาฬิกาพร้อมขาย', '2026-10-14T15:10:00+07:00',
      'ซ่อมบำรุงเรือนตัวอย่างเสร็จ ตรวจคุณภาพผ่าน และถ่ายภาพหลังซ่อมไว้ รายการงานเป็นข้อมูลสมมติ', 'service');
  }
  if (reached('LISTED')) {
    addEvent('presale', 'PRESALE_STARTED', 'LISTING', 'เตรียมประกาศขาย', '2026-10-14T16:30:00+07:00',
      'ถ่ายรูปและเตรียมรายละเอียดเรือนตัวอย่างสำหรับประกาศขาย');
    addEvent('listing', 'LISTED', 'LISTING', 'ทำการตลาดเผยแพร่ขึ้นเว็บไซต์', '2026-10-15T10:00:00+07:00',
      'เผยแพร่ประกาศตัวอย่างบนเว็บไซต์ของร้าน ยังไม่มีประกาศขายจริงหรือลิงก์ภายนอก', 'listing');
  }
  if (reached('RESERVED')) {
    addEvent('reserved', 'RESERVED', 'SALE', 'อยู่ระหว่างดำเนินการขาย', '2026-10-21T13:45:00+07:00',
      'มีผู้ซื้อจองเรือนตัวอย่างแล้ว ขั้นตอนนี้ยังไม่ถือว่าขายหรือรับชำระสำเร็จ');
  }
  if (reached('SOLD')) {
    addEvent('sold', 'SOLD', 'SALE', 'ขายสำเร็จ', '2026-10-23T10:30:00+07:00',
      'ตัวอย่างเอกสารขายที่ Post แล้ว ขั้นตอนนี้ไม่หมายถึงการโอนให้ผู้ฝาก ไม่มีข้อมูลผู้ซื้อจริง', 'sale');
  }
  if (reached('SETTLED')) {
    addEvent('settlement', 'SETTLED', 'PAYOUT', 'สรุปยอด รอโอนเงิน', '2026-10-27T15:30:00+07:00',
      'อนุมัติยอดสุทธิสำหรับเรือนตัวอย่าง 350,000 บาท ยังไม่ถือว่ามีการจ่ายเงิน', 'settlement');
  }
  if (reached('PAID')) {
    addEvent('paid', 'PAID', 'PAYOUT', scenario.key === 'reversed' ? 'เคยบันทึกปิดยอดผู้ฝาก' : 'ชำระยอดผู้ฝากสำเร็จ',
      '2026-10-28T10:00:00+07:00',
      scenario.key === 'reversed'
        ? 'บันทึกเดิมถูกปรับปรุงโดยเหตุการณ์ล่าสุด กรุณาดูสถานะปัจจุบันและหมายเหตุการตรวจสอบยอดจ่าย'
        : 'ภาระจ่ายตัวอย่างตามใบสรุปยอดปิดครบ เงินโอนจ่ายรวมทั้งใบจึงไม่แสดงยอดโอนรายเรือน ไม่ใช่ธุรกรรมจริง',
      scenario.key === 'paid' ? 'payout' : undefined);
  }
  if (scenario.key === 'reversed') {
    addEvent('reversal', 'PAYOUT_REVERSED', 'PAYOUT', 'อยู่ระหว่างตรวจสอบยอดจ่าย', '2026-10-28T16:40:00+07:00',
      'กลับรายการจ่ายในบัญชีแล้ว จึงกลับมารอสรุปการจ่ายอีกครั้ง ยังไม่ยืนยันว่าเงินโอนเดิมถูกเรียกคืน และไม่แสดงยอดเงินสดเป็นศูนย์',
      undefined, [eventId('paid')]);
  }

  const lastEventAt = timeline.at(-1)!.occurredAt;
  // A settlement gathers several watches and is paid as a whole, so even a
  // paid job has no transfer or WHT allocated to its one watch.
  const finance: TrackingFinance | null = !reached('SETTLED') ? null : {
    currency: 'THB',
    amountScope: 'JOB',
    approvedNetAmount: '350000.00',
    liabilityStatus: scenario.key === 'paid' ? 'CLOSED' : 'OPEN',
    allocationStatus: 'UNALLOCATED',
    cashTransferredAmount: null,
    withholdingTaxAmount: null,
  };

  return {
    schemaVersion: '0',
    projectionVersion: timeline.length,
    sourceUpdatedAt: lastEventAt,
    publishedAt: new Date(new Date(lastEventAt).getTime() + 60_000).toISOString(),
    fetchedAt: lastEventAt,
    trackingCode: scenario.trackingCode,
    ownerEmailMasked: maskEmail(scenario.ownerEmail),
    watch: {
      brand: 'ROLEX',
      model: 'Datejust 41',
      reference: '126334',
      serialMasked: '••••2345',
      imageAttachmentId: null,
      imageUrl: ILLUSTRATIVE_IMAGES[0]!,
      imageUrls: ILLUSTRATIVE_IMAGES,
    },
    currentStatus: status,
    statusLabel: scenario.key === 'reversed' ? 'อยู่ระหว่างตรวจสอบยอดจ่าย' : statusLabels[status],
    // The ERP gives a reason only for a reversed payout.
    statusReason: scenario.key === 'reversed' ? 'ข้อมูลสมมติ: กลับรายการจ่ายในบัญชีแล้ว ยังไม่ยืนยันการเรียกคืนเงินสด' : null,
    // A returned job keeps the stages it finished before going back to its owner.
    milestones: stagesFor(status === 'RETURNED' ? reachedStatus : status, serviced),
    timeline,
    attachments,
    finance,
    listing: null,
    isDemo: true,
    demoScenario: scenario.key,
  };
}

/** Internal fixtures are copied by the adapter so UI state cannot mutate later reads. */
export function getDemoJobFixture(key: DemoScenarioKey): TrackingJob {
  const scenario = demoScenarios.find((item) => item.key === key);
  if (!scenario) throw new Error('Unknown fictional demo scenario');
  return buildJob(scenario);
}
