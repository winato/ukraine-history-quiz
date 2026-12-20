import type mongoose from 'mongoose'
import type { Model } from 'mongoose'
import { apiError } from '~~/server/utils/api-errors'
import { afterHistoryCursor, decodeHistoryCursor, encodeHistoryCursor } from '~~/server/utils/history-cursor'

interface CompletedAttemptRef {
  readonly _id: mongoose.Types.ObjectId
  readonly completedAt: Date
}

export interface HistoryPage<Item> {
  readonly items: Array<Item>
  readonly nextCursor: string | null
}

interface HistoryPageInput<Doc, StoredRecord, CompletedRecord extends CompletedAttemptRef, Item> {
  readonly model: Model<Doc>
  /** Owner and status scope of the list; the cursor condition is added here. */
  readonly filter: Readonly<Record<string, unknown>>
  /** Fields the list reads, so the bulk of each document (answers) stays in the database. */
  readonly fields: ReadonlyArray<string>
  readonly pageSize: number
  /** The `cursor` query parameter as received, before decoding. */
  readonly cursor: string | undefined
  /** Narrows a stored record to a completed one (throws on missing grading data). */
  readonly toCompleted: (storedRecord: StoredRecord) => CompletedRecord
  readonly toItem: (completedRecord: CompletedRecord) => Item
}

/**
 * One page of completed attempts, newest first. Keyset paging on `completedAt` + `_id`, so deletes and new
 * attempts don't shift pages; 400 for a cursor the server didn't issue.
 */
export const loadHistoryPage = async <Doc, StoredRecord, CompletedRecord extends CompletedAttemptRef, Item>({
  model,
  filter,
  fields,
  pageSize,
  cursor: encodedCursor,
  toCompleted,
  toItem,
}: HistoryPageInput<Doc, StoredRecord, CompletedRecord, Item>): Promise<HistoryPage<Item>> => {
  const cursor = encodedCursor === undefined ? undefined : decodeHistoryCursor(encodedCursor)
  if (cursor === null) throw apiError('INVALID_CURSOR')

  // One extra document tells whether another page exists without a separate count query
  const storedAttempts = await model
    .find({ ...filter, ...(cursor ? afterHistoryCursor(cursor) : {}) })
    .sort({ completedAt: -1, _id: -1 })
    .limit(pageSize + 1)
    .select([...fields])
    .lean<Array<StoredRecord>>()

  const pageAttempts = storedAttempts.slice(0, pageSize).map(toCompleted)
  const lastPageAttempt = pageAttempts.at(-1)
  const hasNextPage = storedAttempts.length > pageSize && lastPageAttempt !== undefined

  return {
    items: pageAttempts.map(toItem),
    nextCursor: hasNextPage
      ? encodeHistoryCursor({ completedAt: lastPageAttempt.completedAt, attemptId: lastPageAttempt._id })
      : null,
  }
}
