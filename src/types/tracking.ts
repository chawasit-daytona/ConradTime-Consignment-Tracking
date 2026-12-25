/** Customer contract v0 plus explicitly marked frontend demonstration fields. */
export type JobStatus =
  | 'INTAKE'
  | 'INSPECTED'
  | 'CONTRACTED'
  | 'IN_REPAIR'
  | 'READY'
  | 'LISTED'
  | 'RESERVED'
  | 'DELIVERED'
  | 'SOLD'
  | 'SETTLED'
  | 'PAID'
  | 'RETURNED';

/**
 * The six main stages the customer sees, in order. Each covers one or more
 * ERP statuses: INSPECTION (INTAKE, INSPECTED), AGREEMENT (CONTRACTED),
 * SERVICE (IN_REPAIR, READY), LISTING (LISTED), SALE (RESERVED, DELIVERED,
 * SOLD) and PAYOUT (SETTLED, PAID).
 */
export type StageKey = 'INSPECTION' | 'AGREEMENT' | 'SERVICE' | 'LISTING' | 'SALE' | 'PAYOUT';

/** SKIPPED is for a stage the job did not need, such as service for a watch that needed no repair. */
export type StageState = 'DONE' | 'CURRENT' | 'SKIPPED' | 'UPCOMING';

export type DemoScenarioKey = 'listed' | 'servicing' | 'selling' | 'settled' | 'paid' | 'returned' | 'reversed';

export interface DemoScenario {
  key: DemoScenarioKey;
  label: string;
  description: string;
  trackingCode: string;
  /** Fictional owner the job belongs to; jobs of the same owner (email) switch without another code. */
  ownerId: string;
  /** Fictional owner email; the job only ever carries it masked. */
  ownerEmail: string;
}

export interface TrackingEvent {
  /** The ERP's EventID (such as "CSE1761615300000001"); stays the same when the job is published again. */
  eventId: string;
  type: string;
  label: string;
  occurredAt: string;
  /** Fixed wording the ERP keeps for each event type, not a note typed by staff. */
  description: string;
  /** Main stage the event belongs to; null for one outside the usual flow, such as a return to the owner. */
  stage: StageKey | null;
  attachmentIds: string[];
  correctsEventIds: string[];
}

export type AttachmentDemoType =
  | 'intake'
  | 'contract'
  | 'service'
  | 'listing'
  | 'sale'
  | 'settlement'
  | 'payout';

/** The ERP's attachment Kind (CS_Attachments). */
export type AttachmentKind = 'INTAKE' | 'INSPECTION' | 'REPAIR' | 'QC' | 'CONTRACT' | 'OTHER';

/** An attachment as the API lists it in a job. */
export interface ProjectionAttachment {
  attachmentId: string;
  eventId: string | null;
  kind: AttachmentKind;
  name: string;
  mimeType: string;
  availability: 'AVAILABLE' | 'UNAVAILABLE';
}

export interface TrackingAttachment extends ProjectionAttachment {
  /** Frontend demo only: the built-in sample the evidence dialog draws. A real file has none. */
  demoType?: AttachmentDemoType;
  /**
   * Where the browser can show the file: null as listed in the job; once
   * opened, a sample image for the demo or a blob URL of the bytes the server
   * just sent after checking access again.
   */
  assetUrl: string | null;
}

export interface TrackingFinance {
  currency: 'THB';
  amountScope: 'JOB';
  approvedNetAmount: string;
  liabilityStatus: 'OPEN' | 'PARTIAL' | 'CLOSED' | null;
  allocationStatus: 'ALLOCATED' | 'UNALLOCATED' | 'NOT_APPLICABLE';
  cashTransferredAmount: string | null;
  withholdingTaxAmount: string | null;
}

/** The customer snapshot as `GET /api/tracking/job` returns it (docs/api-contract.md, schemaVersion "0"). */
export interface TrackingProjection {
  schemaVersion: '0';
  projectionVersion: number;
  sourceUpdatedAt: string;
  publishedAt: string;
  fetchedAt: string;
  trackingCode: string;
  /**
   * The owner's email, masked (such as "s•••@example.com"); jobs under the same
   * email open without another code. Null when the owner has no email on file.
   */
  ownerEmailMasked: string | null;
  watch: {
    brand: string;
    model: string;
    reference: string;
    serialMasked: string;
    imageAttachmentId: string | null;
  };
  currentStatus: JobStatus;
  statusLabel: string;
  /** Why the job needs attention; the ERP sets it only for a reversed payout. */
  statusReason: string | null;
  /** All six stages in order, each with how far the job has got through it. */
  milestones: Array<{ key: StageKey; state: StageState }>;
  timeline: TrackingEvent[];
  attachments: ProjectionAttachment[];
  finance: TrackingFinance | null;
  listing: { url: string } | null;
}

/** A job as the page shows it: the snapshot plus what only the frontend adds. */
export interface TrackingJob extends Omit<TrackingProjection, 'watch' | 'attachments'> {
  watch: TrackingProjection['watch'] & {
    /** Illustrative image shown beside the details, not a photograph of the customer's watch. */
    imageUrl: string;
    /** Every illustrative image, the main one (imageUrl) first; the page lays them out as a pile of photographs. */
    imageUrls: string[];
  };
  attachments: TrackingAttachment[];
  /** True for the built-in demo data, whose wording says it is a sample. */
  isDemo: boolean;
  /** The demo scenario shown; null for a real job. */
  demoScenario: DemoScenarioKey | null;
}

export interface TrackingSessionInput {
  trackingCode: string;
  /** The one-time code (OTP) sent to the owner's email: 6 English letters and digits, read without regard to case. */
  code: string;
}

/** The answer to asking for a code: the same for any tracking code, so it never tells whether the job exists. */
export interface CodeRequest {
  /** When this code stops working. */
  expiresAt: string;
  /** When another code may be asked for. */
  resendAfter: string;
  /** Frontend demo only: the code the email would carry. A real server never returns it. */
  demoCode?: string;
}

export interface TrackingSession {
  expiresAt: string;
}

export interface TrackingAdapter {
  /**
   * Sends a new one-time code to the email of the job's owner. Asked again
   * within a minute, the code already sent stands and nothing new is sent.
   */
  requestCode(trackingCode: string): Promise<CodeRequest>;
  /** Signs in with the latest code for that tracking code; each code works once. */
  createSession(input: TrackingSessionInput): Promise<TrackingSession>;
  getJob(): Promise<TrackingJob>;
  getAttachment(attachmentId: string): Promise<TrackingAttachment>;
  /**
   * Opens another job under the open session when it belongs to the same
   * owner (email), keeping the session's expiry. Any other code, whether
   * another owner's or none at all, fails alike with OTP_REQUIRED.
   */
  switchJob(trackingCode: string): Promise<TrackingSession>;
  /** The session this tab already holds, e.g. after a reload; null once signed out or expired. */
  currentSession(): TrackingSession | null;
  clearSession(): void;
  /** Demo only: opens a scenario's job as if its code had been confirmed. */
  openDemo?(key: DemoScenarioKey): Promise<TrackingSession>;
}
