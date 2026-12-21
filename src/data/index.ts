import type { TrackingAdapter } from '../types/tracking';
import { createHttpTrackingAdapter } from './http-tracking-adapter';
import { mockTrackingAdapter } from './mock-tracking-adapter';

export { createHttpTrackingAdapter } from './http-tracking-adapter';
export {
  createMockTrackingAdapter,
  demoScenarios,
  mockTrackingAdapter,
  TrackingAdapterError,
} from './mock-tracking-adapter';
export type { TrackingAdapterErrorCode } from './mock-tracking-adapter';

/**
 * `VITE_TRACKING_API=http` talks to the BFF at /api/tracking; anything else,
 * the default, runs the demo in the browser with fictional jobs.
 */
export const isDemoMode = import.meta.env.VITE_TRACKING_API !== 'http';

export const trackingAdapter: TrackingAdapter = isDemoMode ? mockTrackingAdapter : createHttpTrackingAdapter();
