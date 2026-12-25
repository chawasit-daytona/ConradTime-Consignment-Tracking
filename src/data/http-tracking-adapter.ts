import type {
  CodeRequest,
  TrackingAdapter,
  TrackingAttachment,
  TrackingJob,
  TrackingProjection,
  TrackingSession,
  TrackingSessionInput,
} from '../types/tracking';
import { ILLUSTRATIVE_IMAGES } from './illustrative-images';
import { tabSessionStorage, TrackingAdapterError, type TrackingAdapterErrorCode } from './mock-tracking-adapter';

const API = '/api/tracking';
/** Not a credential: only when the HttpOnly session cookie expires, so a reload knows to load the job again. */
const STORAGE_KEY = 'ct-tracking-session-expiry';
const ADAPTER_ERRORS: TrackingAdapterErrorCode[] = ['AUTH_FAILED', 'SESSION_EXPIRED', 'NOT_FOUND', 'OTP_REQUIRED', 'RATE_LIMITED'];

type SessionStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** The snapshot as the page shows it: an illustrative image, no file fetched yet, not a demo. */
export function toTrackingJob(projection: TrackingProjection): TrackingJob {
  if (projection?.schemaVersion !== '0') throw new Error('Unsupported tracking snapshot');
  return {
    ...projection,
    // Shown beside the details until the ERP publishes a photograph of the watch itself.
    watch: { ...projection.watch, imageUrl: ILLUSTRATIVE_IMAGES[0]!, imageUrls: ILLUSTRATIVE_IMAGES },
    attachments: projection.attachments.map((attachment) => ({ ...attachment, assetUrl: null })),
    isDemo: false,
    demoScenario: null,
  };
}

/**
 * Talks to the tracking BFF on the site's own origin. The session lives in an
 * HttpOnly cookie the page cannot read; the adapter keeps only its expiry in
 * the tab's sessionStorage. The contract's error codes come back as
 * TrackingAdapterError; anything else (the ERP down, a bad request, no
 * network) as a plain Error, which the page reports as a failure to retry.
 * A file is fetched (access checked again) when opened and shown from a blob
 * URL, released when the next one opens or the session ends.
 */
export function createHttpTrackingAdapter(
  fetchImpl: typeof fetch = (input, init) => fetch(input, init),
  store: SessionStore | null = tabSessionStorage(),
): TrackingAdapter {
  let expiresAt = readExpiry();
  let lastJob: TrackingJob | null = null;
  let blobUrl: string | null = null;

  function readExpiry() {
    try {
      const value = Number(store?.getItem(STORAGE_KEY));
      return Number.isFinite(value) && value > Date.now() ? value : null;
    } catch {
      return null;
    }
  }

  function setExpiry(next: number | null) {
    expiresAt = next;
    try {
      if (next) store?.setItem(STORAGE_KEY, String(next));
      else store?.removeItem(STORAGE_KEY);
    } catch {
      // Storage blocked: the session still works until the next reload.
    }
  }

  function releaseFile() {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
    blobUrl = null;
  }

  async function call(path: string, init: RequestInit = {}) {
    let response: Response;
    try {
      response = await fetchImpl(`${API}${path}`, {
        ...init,
        credentials: 'same-origin',
        headers: init.body ? { 'Content-Type': 'application/json', ...init.headers } : init.headers,
      });
    } catch {
      throw new Error('Network request failed');
    }
    if (response.ok) return response;
    let error: { code?: unknown; message?: unknown } = {};
    try {
      error = ((await response.json()) as { error?: typeof error }).error ?? {};
    } catch {
      // Not the API's JSON (a proxy page, say): a plain failure below.
    }
    const code = ADAPTER_ERRORS.find((item) => item === error.code);
    if (code === 'SESSION_EXPIRED') setExpiry(null);
    if (code) throw new TrackingAdapterError(code, typeof error.message === 'string' ? error.message : code);
    throw new Error(`Tracking API answered ${response.status}`);
  }

  const post = (path: string, body: unknown, method = 'POST') => call(path, { method, body: JSON.stringify(body) });

  return {
    async requestCode(trackingCode: string): Promise<CodeRequest> {
      const { data } = (await (await post('/codes', { trackingCode })).json()) as { data: CodeRequest };
      return { expiresAt: data.expiresAt, resendAfter: data.resendAfter };
    },

    async createSession(input: TrackingSessionInput): Promise<TrackingSession> {
      const { data } = (await (await post('/sessions', input)).json()) as { data: TrackingSession };
      setExpiry(Date.parse(data.expiresAt));
      return { expiresAt: data.expiresAt };
    },

    async getJob() {
      const { data } = (await (await call('/job')).json()) as { data: TrackingProjection };
      lastJob = toTrackingJob(data);
      return lastJob;
    },

    async getAttachment(attachmentId: string): Promise<TrackingAttachment> {
      const listed = lastJob?.attachments.find((item) => item.attachmentId === attachmentId);
      if (!listed || listed.availability !== 'AVAILABLE') throw new TrackingAdapterError('NOT_FOUND', 'ไม่พบหลักฐานที่เปิดดูได้สำหรับงานนี้');
      const response = await call(`/attachments/${encodeURIComponent(attachmentId)}`);
      const blob = await response.blob();
      releaseFile();
      blobUrl = URL.createObjectURL(blob);
      return { ...listed, mimeType: blob.type || listed.mimeType, assetUrl: blobUrl };
    },

    async switchJob(trackingCode: string): Promise<TrackingSession> {
      const { data } = (await (await post('/sessions/current/job', { trackingCode }, 'PUT')).json()) as { data: TrackingSession };
      return { expiresAt: data.expiresAt };
    },

    currentSession() {
      if (!expiresAt || expiresAt <= Date.now()) return null;
      return { expiresAt: new Date(expiresAt).toISOString() };
    },

    clearSession() {
      setExpiry(null);
      lastJob = null;
      releaseFile();
      // The server ends the session and clears the cookie; the page has already moved on, so a failure here only means it lapses on its own.
      void fetchImpl(`${API}/sessions/current`, { method: 'DELETE', credentials: 'same-origin', keepalive: true }).catch(() => undefined);
    },
  };
}
