/** Shape of a tracking code, checked before a one-time code is asked for. Whether the job exists is only told by code + OTP together. */
export const TRACKING_CODE_FORMAT = /^CT-[A-Z0-9]{4}-[A-Z0-9]{4}$/

/**
 * Link that opens the site with a tracking code filled in, as the QR on the
 * consignment agreement carries it (the ERP builds the same link). The code
 * rides after "#", which browsers never send to a server, and the page only
 * fills it in: scanning sends no email, the owner still presses the button.
 */
export const trackLink = (siteUrl: string, trackingCode: string) =>
  `${siteUrl.replace(/\/?$/, '/')}#track=${encodeURIComponent(trackingCode)}`

/** Reads a trackLink's fragment ("#track=CT-XXXX-XXXX"); null for anything else. */
export function readTrackLink(hash: string) {
  let decoded: string
  try {
    decoded = decodeURIComponent(hash)
  } catch {
    return null
  }
  const match = /^#track=(CT-[A-Z0-9]{4}-[A-Z0-9]{4})$/i.exec(decoded)
  return match ? match[1]!.toUpperCase() : null
}
