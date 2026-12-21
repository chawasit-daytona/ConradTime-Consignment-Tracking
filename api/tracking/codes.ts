import { handle } from '../../server/vercel.js'

/** POST /api/tracking/codes: send a one-time code to the job's owner. */
export const POST = handle
