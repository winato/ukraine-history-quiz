import mongoose from 'mongoose'

/** Position of the last attempt on a history page: the next page starts strictly after it. */
export interface HistoryCursor {
  readonly completedAt: Date
  readonly attemptId: mongoose.Types.ObjectId
}

const CURSOR_SEPARATOR = '_'

// `_id` breaks ties between attempts completed in the same millisecond, so no attempt is skipped or repeated
export const encodeHistoryCursor = ({ completedAt, attemptId }: HistoryCursor): string =>
  Buffer.from(`${completedAt.getTime()}${CURSOR_SEPARATOR}${attemptId.toString()}`).toString('base64url')

/** `null` for anything the server didn't issue, so the handler can answer 400. */
export const decodeHistoryCursor = (encodedCursor: string): HistoryCursor | null => {
  const [timestampPart, attemptIdPart, ...extraParts] = Buffer.from(encodedCursor, 'base64url')
    .toString('utf8')
    .split(CURSOR_SEPARATOR)
  const completedAt = new Date(Number(timestampPart))
  const isValidCursor =
    extraParts.length === 0 &&
    /^\d+$/.test(timestampPart ?? '') &&
    !Number.isNaN(completedAt.getTime()) &&
    attemptIdPart !== undefined &&
    /^[a-f\d]{24}$/.test(attemptIdPart)
  return isValidCursor ? { completedAt, attemptId: new mongoose.Types.ObjectId(attemptIdPart) } : null
}

/** Mongo filter for attempts after the cursor in `{ completedAt: -1, _id: -1 }` order. */
export const afterHistoryCursor = ({ completedAt, attemptId }: HistoryCursor): Record<string, unknown> => ({
  $or: [{ completedAt: { $lt: completedAt } }, { completedAt, _id: { $lt: attemptId } }],
})
