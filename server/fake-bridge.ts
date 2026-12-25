import { demoScenarios, getDemoJobFixture } from '../src/data/fixtures.js'
import type { AttachmentKind, TrackingProjection } from '../src/types/tracking.js'
import { BridgeError, type BridgeClient, type BridgeFile } from './bridge.js'

type FakeJob = {
  ownerEmail: string | null
  accessVersion: number
  projection: TrackingProjection
  files: Map<string, Pick<BridgeFile, 'name' | 'mimeType' | 'base64'>>
}

export interface FakeFile {
  attachmentId: string
  kind: AttachmentKind
  name: string
  mimeType: string
  base64: string
  /** Type of the timeline event the file belongs to, such as INTAKE; none leaves it unattached. */
  eventType?: string
}

/**
 * The demo fixture as the ERP publishes it today: without the fields only the
 * frontend demo has, and with no files until the shop allows evidence kinds.
 */
function toProjection(trackingCode: string): TrackingProjection {
  const scenario = demoScenarios.find((item) => item.trackingCode === trackingCode)!
  const { isDemo: _isDemo, demoScenario: _demoScenario, watch, attachments: _attachments, timeline, ...job } = getDemoJobFixture(scenario.key)
  const { imageUrl: _imageUrl, imageUrls: _imageUrls, ...publishedWatch } = watch
  return { ...job, watch: publishedWatch, timeline: timeline.map((event) => ({ ...event, attachmentIds: [] })), attachments: [] }
}

/**
 * A stand-in for the ERP bridge built from the demo fixtures, for tests and
 * the local dev server. Tests can change an owner's email or sign a job out
 * (both raise its access version, as the ERP does), publish files, drop jobs,
 * or make the ERP unreachable.
 */
export class FakeBridge implements BridgeClient {
  private readonly jobs = new Map<string, FakeJob>()
  private readonly now: () => number
  unavailable = false

  constructor(now: () => number = Date.now) {
    this.now = now
    for (const scenario of demoScenarios) {
      this.jobs.set(scenario.trackingCode, {
        ownerEmail: scenario.ownerEmail,
        accessVersion: 1,
        projection: toProjection(scenario.trackingCode),
        files: new Map(),
      })
    }
  }

  private find(trackingCode: string) {
    if (this.unavailable) throw new BridgeError('UNAVAILABLE')
    const job = this.jobs.get(trackingCode)
    if (!job) throw new BridgeError('NOT_FOUND')
    return job
  }

  /** Adds a job as the ERP bridge answers it, such as one kept in fixtures/erp (`readErpFixtures`). */
  addJob({ ownerEmail, accessVersion, projection }: { ownerEmail: string | null; accessVersion: number | string; projection: TrackingProjection }) {
    this.jobs.set(projection.trackingCode, { ownerEmail, accessVersion: Number(accessVersion), projection, files: new Map() })
  }

  setOwnerEmail(trackingCode: string, email: string | null) {
    const job = this.jobs.get(trackingCode)!
    job.ownerEmail = email
    job.accessVersion += 1
  }

  signOut(trackingCode: string) {
    this.jobs.get(trackingCode)!.accessVersion += 1
  }

  remove(trackingCode: string) {
    this.jobs.delete(trackingCode)
  }

  /** Publishes a file: listed in the snapshot (under its event when given) and served by `file`. */
  addFile(trackingCode: string, { attachmentId, kind, name, mimeType, base64, eventType }: FakeFile) {
    const job = this.jobs.get(trackingCode)!
    const event = eventType ? job.projection.timeline.find((item) => item.type === eventType) : undefined
    event?.attachmentIds.push(attachmentId)
    job.projection.attachments.push({ attachmentId, eventId: event?.eventId ?? null, kind, name, mimeType, availability: 'AVAILABLE' })
    job.files.set(attachmentId, { name, mimeType, base64 })
  }

  async access(trackingCode: string) {
    const job = this.find(trackingCode)
    return { ownerEmail: job.ownerEmail, accessVersion: String(job.accessVersion) }
  }

  async job(trackingCode: string) {
    const job = this.find(trackingCode)
    return {
      ownerEmail: job.ownerEmail,
      accessVersion: String(job.accessVersion),
      projection: { ...job.projection, fetchedAt: new Date(this.now()).toISOString() },
    }
  }

  async file(trackingCode: string, attachmentId: string) {
    const job = this.find(trackingCode)
    const file = job.files.get(attachmentId)
    if (!file) throw new BridgeError('NOT_FOUND')
    return {
      ...file,
      attachmentId,
      size: atob(file.base64).length,
      ownerEmail: job.ownerEmail,
      accessVersion: String(job.accessVersion),
    }
  }
}
