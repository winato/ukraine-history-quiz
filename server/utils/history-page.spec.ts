import { beforeEach, describe, expect, it } from 'vitest'
import mongoose from 'mongoose'
import type { Model } from 'mongoose'
import '~~/tests/unit/server/nitro-globals'
import { fakeTestAttemptModel, insertFakeAttempt, resetFakeModels } from '~~/tests/unit/server/fake-models'
import type { TestAttemptDocument, TestAttemptRecord } from '~~/server/models/TestAttempt'
import { loadHistoryPage } from './history-page'

const USER_ID = new mongoose.Types.ObjectId()
// The fake answers the queries the pager sends; it isn't a full Mongoose model
const ATTEMPT_MODEL = fakeTestAttemptModel as unknown as Model<TestAttemptDocument>
const PAGE_SIZE = 2

type ListedAttempt = Pick<TestAttemptRecord, '_id' | 'score' | 'completedAt'>

interface CompletedListedAttempt {
  readonly _id: mongoose.Types.ObjectId
  readonly completedAt: Date
  readonly score: number
}

const toCompleted = (attempt: ListedAttempt): CompletedListedAttempt => ({
  _id: attempt._id,
  completedAt: attempt.completedAt ?? new Date(0),
  score: attempt.score ?? 0,
})

const loadPage = (cursor?: string) =>
  loadHistoryPage({
    model: ATTEMPT_MODEL,
    filter: { userId: USER_ID, status: 'completed' },
    fields: ['score', 'completedAt'],
    pageSize: PAGE_SIZE,
    cursor,
    toCompleted,
    toItem: (attempt: CompletedListedAttempt): number => attempt.score,
  })

const insertCompletedAttempt = (score: number, completedAt: string, attempt: Partial<TestAttemptRecord> = {}): void => {
  insertFakeAttempt({ userId: USER_ID, status: 'completed', score, completedAt: new Date(completedAt), ...attempt })
}

describe('loadHistoryPage', () => {
  beforeEach(() => {
    resetFakeModels()
    insertCompletedAttempt(1, '2026-03-01T10:00:00.000Z')
    insertCompletedAttempt(2, '2026-03-02T10:00:00.000Z')
    insertCompletedAttempt(3, '2026-03-03T10:00:00.000Z')
    insertCompletedAttempt(9, '2026-03-04T10:00:00.000Z', { userId: new mongoose.Types.ObjectId() })
    insertCompletedAttempt(8, '2026-03-05T10:00:00.000Z', { status: 'in_progress' })
  })

  it('returns the filtered attempts newest first, one page at a time, with a cursor to the next page', async () => {
    const firstPage = await loadPage()
    expect(firstPage.items).toEqual([3, 2])
    expect(firstPage.nextCursor).toEqual(expect.any(String))

    const secondPage = await loadPage(firstPage.nextCursor ?? undefined)
    expect(secondPage).toEqual({ items: [1], nextCursor: null })
  })

  it('has no next cursor when the page holds the last attempts exactly', async () => {
    resetFakeModels()
    insertCompletedAttempt(1, '2026-03-01T10:00:00.000Z')
    insertCompletedAttempt(2, '2026-03-02T10:00:00.000Z')

    expect(await loadPage()).toEqual({ items: [2, 1], nextCursor: null })
  })

  it('answers 400 with INVALID_CURSOR for a cursor the server did not issue', async () => {
    await expect(loadPage('not-a-cursor')).rejects.toMatchObject({
      statusCode: 400,
      data: { code: 'INVALID_CURSOR' },
    })
  })
})
