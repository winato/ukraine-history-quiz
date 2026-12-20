import { describe, it, expect, vi, beforeEach } from 'vitest'
import mongoose from 'mongoose'

interface HttpErrorInput {
  readonly statusCode: number
  readonly statusMessage: string
}

const mockGetServerSession = vi.fn()
const mockDeleteOne = vi.fn()
const mockSetResponseStatus = vi.fn()
const mockGetRouterParams = vi.fn()

vi.mock('#auth', () => ({ getServerSession: mockGetServerSession }))
vi.mock('~~/server/utils/db', () => ({ connectToDatabase: vi.fn() }))
vi.mock('~~/server/models/TestAttempt', () => ({ TestAttempt: { deleteOne: mockDeleteOne } }))

vi.stubGlobal('defineEventHandler', <Handler>(handler: Handler): Handler => handler)
vi.stubGlobal('getRouterParams', mockGetRouterParams)
vi.stubGlobal('setResponseStatus', mockSetResponseStatus)
vi.stubGlobal('createError', (errorInput: HttpErrorInput) =>
  Object.assign(new Error(errorInput.statusMessage), errorInput),
)

const { default: deleteTestAttemptHandler } = await import('./[id].delete')

const USER_ID = new mongoose.Types.ObjectId().toString()
const ATTEMPT_ID = new mongoose.Types.ObjectId().toString()
const FAKE_EVENT = {} as Parameters<typeof deleteTestAttemptHandler>[0]

describe('DELETE /api/tests/:id', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetServerSession.mockResolvedValue({ user: { id: USER_ID } })
    mockGetRouterParams.mockReturnValue({ id: ATTEMPT_ID })
    mockDeleteOne.mockResolvedValue({ deletedCount: 1 })
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    await expect(deleteTestAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
    expect(mockDeleteOne).not.toHaveBeenCalled()
  })

  it('rejects an invalid attempt ID with 400', async () => {
    mockGetRouterParams.mockReturnValue({ id: 'not-an-object-id' })
    await expect(deleteTestAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 400 })
    expect(mockDeleteOne).not.toHaveBeenCalled()
  })

  it('deletes only an attempt owned by the current user', async () => {
    await deleteTestAttemptHandler(FAKE_EVENT)
    const [deleteFilter] = mockDeleteOne.mock.calls[0] ?? []
    expect(deleteFilter._id).toBe(ATTEMPT_ID)
    expect(deleteFilter.userId.toString()).toBe(USER_ID)
  })

  it('responds with 204 after a successful delete', async () => {
    const handlerResult = await deleteTestAttemptHandler(FAKE_EVENT)
    expect(handlerResult).toBeNull()
    expect(mockSetResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 204)
  })

  it('responds with 404 when nothing was deleted', async () => {
    mockDeleteOne.mockResolvedValue({ deletedCount: 0 })
    await expect(deleteTestAttemptHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 404 })
    expect(mockSetResponseStatus).not.toHaveBeenCalled()
  })
})
