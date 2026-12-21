const encoder = new TextEncoder()

const toHex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, '0')).join('')

/** Hex HMAC-SHA256 of `message` keyed with `secret`, as the ERP bridge signs and as codes and session tokens are stored. */
export async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(message)))
}

/** Compares two strings in time that does not depend on where they first differ. */
export function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let difference = 0
  for (let index = 0; index < a.length; index += 1) difference |= a.charCodeAt(index) ^ b.charCodeAt(index)
  return difference === 0
}

/** `bytes` random bytes as base64url, for session tokens and nonces. */
export function randomToken(bytes = 32) {
  const binary = String.fromCharCode(...crypto.getRandomValues(new Uint8Array(bytes)))
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * The 32 characters of tracking and one-time codes: capital letters and
 * digits without the easily confused 0/O and 1/I. 256 is a multiple of 32, so
 * each random byte maps onto one evenly.
 */
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function randomCode(length = 6) {
  return [...crypto.getRandomValues(new Uint8Array(length))].map((byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join('')
}
