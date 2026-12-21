import { beforeEach, describe, expect, it } from 'vitest'
import { FAKE_EVENT, NOW, resetHandlerSpec, signOut, USER_ID } from '~~/tests/unit/server/handler-harness'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import { buildFakeQuestions, getFakeAttempts, insertFakeAttempt } from '~~/tests/unit/server/fake-models'

const { default: deleteTestAttemptHandler } = await import('./[id].delete')

const QUESTIONS = buildFakeQuestions(2)

const deleteAttempt = (attemptId: string): ReturnType<typeof deleteTestAttemptHandler> => {
  nitroGlobals.getRouterParams.mockReturnValue({ id: attemptId })
  return deleteTestAttemptHandler(FAKE_EVENT)
}

describe('DELETE /api/tests/:id', () => {
  beforeEach(() => {
    resetHandlerSpec(QUESTIONS)
  })

  it('rejects unauthenticated requests with 401', async () => {
    signOut()
    const attempt = insertFakeAttempt({ userId: USER_ID, status: 'completed' })
    await expect(deleteAttempt(attempt._id.toString())).rejects.toMatchObject({ statusCode: 401 })
    expect(getFakeAttempts()).toHaveLength(1)
  })

  it('rejects an invalid attempt ID with 400', async () => {
    await expect(deleteAttempt('not-an-object-id')).rejects.toMatchObject({ statusCode: 400 })
  })

  it('deletes a completed attempt of the current user with 204', async () => {
    const attempt = insertFakeAttempt({ userId: USER_ID, status: 'completed' })

    expect(await deleteAttempt(attempt._id.toString())).toBeNull()

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 204)
    expect(getFakeAttempts()).toHaveLength(0)
  })

  it('abandons an in-progress attempt', async () => {
    const attempt = insertFakeAttempt({
      userId: USER_ID,
      status: 'in_progress',
      questionIds: QUESTIONS.map((question) => question._id),
      startedAt: NOW,
      expiresAt: new Date(NOW.getTime() + 600_000),
    })

    await deleteAttempt(attempt._id.toString())

    expect(getFakeAttempts()).toHaveLength(0)
  })

  it('responds with 404 for another user\'s attempt and keeps it', async () => {
    const attempt = insertFakeAttempt({ status: 'completed' })
    await expect(deleteAttempt(attempt._id.toString())).rejects.toMatchObject({ statusCode: 404 })
    expect(getFakeAttempts()).toHaveLength(1)
    expect(nitroGlobals.setResponseStatus).not.toHaveBeenCalled()
  })
})
