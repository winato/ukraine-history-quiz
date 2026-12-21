import type { H3Event } from 'h3'
import mongoose from 'mongoose'
import { vi } from 'vitest'
import { MILLISECONDS_PER_SECOND, SECONDS_PER_MINUTE } from '#shared/time'
import type { QuestionRecord } from '~~/server/utils/quiz-grading'
import { resetFakeModels } from './fake-models'
import { nitroGlobals } from './nitro-globals'

/**
 * Shared setup of the server specs: session, database and models mocked, a fixed clock and one signed-in user.
 * Importing it is enough for the mocks to apply, as long as the module under test is loaded after it with
 * `await import()`. Call `resetHandlerSpec()` in `beforeEach`.
 */

export const mockGetServerSession = vi.fn()
export const mockConnectToDatabase = vi.fn()

vi.mock('#auth', () => ({ getServerSession: mockGetServerSession }))
vi.mock('~~/server/utils/db', () => ({ connectToDatabase: mockConnectToDatabase }))
vi.mock('~~/server/models/TestAttempt', async () => ({
  TestAttempt: (await import('./fake-models')).fakeTestAttemptModel,
}))
vi.mock('~~/server/models/ExamAttempt', async () => ({
  ExamAttempt: (await import('./fake-models')).fakeExamAttemptModel,
}))
vi.mock('~~/server/models/Question', async () => ({
  Question: (await import('./fake-models')).fakeQuestionModel,
}))

export const NOW = new Date('2026-03-01T10:00:00.000Z')
export const USER_ID = new mongoose.Types.ObjectId()
export const GUEST_ID = 'guest-1'
/** The Nitro globals that would read it are spies, so handlers only pass it around. */
export const FAKE_EVENT = {} as H3Event

/** Negative `seconds` are in the past. */
export const secondsFromNow = (seconds: number): Date => new Date(NOW.getTime() + seconds * MILLISECONDS_PER_SECOND)

export const minutesAgo = (minutes: number): Date => secondsFromNow(-minutes * SECONDS_PER_MINUTE)

export const signInAsUser = (userId: mongoose.Types.ObjectId = USER_ID): void => {
  mockGetServerSession.mockResolvedValue({ user: { id: userId.toString() } })
}

export const signOut = (): void => {
  mockGetServerSession.mockResolvedValue(null)
}

/** The request carries a valid guest cookie. It doesn't sign the user out. */
export const withGuestCookie = (guestId: string = GUEST_ID, expiresAt: Date = secondsFromNow(3600)): void => {
  nitroGlobals.getCookie.mockReturnValue('sealed-cookie')
  nitroGlobals.unsealSession.mockResolvedValue({ data: { guestId, expiresAt: expiresAt.toISOString() } })
}

/** Clean spies and store, `Date` stopped at `NOW`, `USER_ID` signed in, no guest cookie and no query. */
export const resetHandlerSpec = (questions: Array<QuestionRecord> = []): void => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  resetFakeModels(questions)
  signInAsUser()
  nitroGlobals.getCookie.mockReturnValue(undefined)
  nitroGlobals.getQuery.mockReturnValue({})
}
