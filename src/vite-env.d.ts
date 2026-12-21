/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `http` to use the BFF at /api/tracking; unset (the default) for the in-browser demo. */
  readonly VITE_TRACKING_API?: 'http' | 'mock'
}
