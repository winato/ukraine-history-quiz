import { beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'
import { answerDetailSchema, sharedResultSchema, shareLinkSchema, type SharedResult, type ShareLink } from '#shared/contract/tests'
import {
  FAKE_EVENT,
  GUEST_ID,
  NOW,
  resetHandlerSpec,
  secondsFromNow,
  signOut,
  USER_ID,
  withGuestCookie,
} from '~~/tests/unit/server/handler-harness'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import { buildFakeQuestions, getFakeAttempts, insertFakeAttempt } from '~~/tests/unit/server/fake-models'
import type { TestAttemptRecord } from '~~/server/models/TestAttempt'

const { default: shareHandler } = await import('./share.post')
const { default: revokeHandler } = await import('./share.delete')
const { default: deleteAttemptHandler } = await import('../[id].delete')
const { default: getSharedResultHandler } = await import('../../shared-results/[token].get')

const QUESTIONS = buildFakeQuestions(2)
const [FIRST_QUESTION, SECOND_QUESTION] = QUESTIONS

const strictSharedResultSchema = sharedResultSchema
  .extend({
    answers: z.array(
      answerDetailSchema.extend({ options: z.array(z.strictObject({ text: z.string() })) }).strict(),
    ),
  })
  .strict()

const setAttemptParam = (attempt: TestAttemptRecord): void => {
  nitroGlobals.getRouterParams.mockReturnValue({ id: attempt._id.toString() })
}

const shareAttempt = (attempt: TestAttemptRecord): Promise<ShareLink> => {
  setAttemptParam(attempt)
  return shareHandler(FAKE_EVENT)
}

const revokeShare = (attempt: TestAttemptRecord): Promise<null> => {
  setAttemptParam(attempt)
  return revokeHandler(FAKE_EVENT)
}

const openSharedResult = (token: string): Promise<SharedResult> => {
  nitroGlobals.getRouterParams.mockReturnValue({ token })
  return getSharedResultHandler(FAKE_EVENT)
}

const insertOwnAttempt = (): TestAttemptRecord =>
  insertFakeAttempt({
    userId: USER_ID,
    score: 1,
    totalQuestions: 2,
    completedAt: NOW,
    answers: [
      { questionId: FIRST_QUESTION!._id, selectedOptionIndex: 0, isCorrect: true },
      { questionId: SECOND_QUESTION!._id, selectedOptionIndex: 2, isCorrect: false },
    ],
  })

const NOT_FOUND_ERROR = { statusCode: 404, data: { code: 'SHARED_RESULT_NOT_FOUND' } }

describe('sharing a test attempt', () => {
  beforeEach(() => {
    resetHandlerSpec(QUESTIONS)
  })

  it('returns an unguessable token, the same one when shared again', async () => {
    const attempt = insertOwnAttempt()

    const shareLink = await shareAttempt(attempt)

    expect(shareLinkSchema.strict().safeParse(shareLink).error?.issues).toBeUndefined()
    expect(shareLink.token).toMatch(/^[\w-]{32}$/)
    expect(await shareAttempt(attempt)).toEqual(shareLink)
  })

  it('shows the score, date and answers, and nothing else, to a signed-out visitor', async () => {
    const { token } = await shareAttempt(insertOwnAttempt())
    signOut()

    const sharedResult = await openSharedResult(token)

    expect(strictSharedResultSchema.safeParse(sharedResult).error?.issues).toBeUndefined()
    expect(sharedResult).toMatchObject({
      score: 1,
      totalQuestions: 2,
      percentage: 50,
      completedAt: NOW.toISOString(),
      answers: [
        { questionText: FIRST_QUESTION!.text, selectedOptionIndex: 0, correctOptionIndex: 0, isCorrect: true },
        { questionText: SECOND_QUESTION!.text, selectedOptionIndex: 2, correctOptionIndex: 0, isCorrect: false },
      ],
    })
  })

  it('kills the link for good on revoke: sharing again creates another one', async () => {
    const attempt = insertOwnAttempt()
    const { token: revokedToken } = await shareAttempt(attempt)

    await revokeShare(attempt)

    expect(nitroGlobals.setResponseStatus).toHaveBeenCalledWith(FAKE_EVENT, 204)
    await expect(openSharedResult(revokedToken)).rejects.toMatchObject(NOT_FOUND_ERROR)
    const { token: newToken } = await shareAttempt(attempt)
    expect(newToken).not.toBe(revokedToken)
    await expect(openSharedResult(revokedToken)).rejects.toMatchObject(NOT_FOUND_ERROR)
  })

  it('accepts revoking an attempt that is not shared', async () => {
    await expect(revokeShare(insertOwnAttempt())).resolves.toBeNull()
  })

  it('kills the link when the attempt is deleted', async () => {
    const attempt = insertOwnAttempt()
    const { token } = await shareAttempt(attempt)
    setAttemptParam(attempt)

    await deleteAttemptHandler(FAKE_EVENT)

    await expect(openSharedResult(token)).rejects.toMatchObject(NOT_FOUND_ERROR)
  })

  it('answers 404 for an unknown token', async () => {
    insertOwnAttempt()
    await expect(openSharedResult('unknown')).rejects.toMatchObject(NOT_FOUND_ERROR)
  })

  it('answers 404 for another user\'s attempt and leaves it as it is', async () => {
    const attempt = insertFakeAttempt({ shareToken: 'their-token' })

    await expect(shareAttempt(attempt)).rejects.toMatchObject({ statusCode: 404 })
    await expect(revokeShare(attempt)).rejects.toMatchObject({ statusCode: 404 })

    expect(getFakeAttempts()).toEqual([attempt])
  })

  it('answers 409 while the attempt is in progress', async () => {
    const attempt = insertFakeAttempt({ userId: USER_ID, status: 'in_progress', expiresAt: secondsFromNow(60) })
    await expect(shareAttempt(attempt)).rejects.toMatchObject({ statusCode: 409, data: { code: 'ATTEMPT_IN_PROGRESS' } })
  })

  it('answers 401 to a guest, even for their own attempt', async () => {
    signOut()
    withGuestCookie()
    const attempt = insertFakeAttempt({ guestId: GUEST_ID })

    await expect(shareAttempt(attempt)).rejects.toMatchObject({ statusCode: 401 })
    await expect(revokeShare(attempt)).rejects.toMatchObject({ statusCode: 401 })
  })
})
