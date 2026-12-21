/** Shape of a tracking code, checked before a one-time code is asked for. Whether the job exists is only told by code + OTP together. */
export const TRACKING_CODE_FORMAT = /^CT-[A-Z0-9]{4}-[A-Z0-9]{4}$/
