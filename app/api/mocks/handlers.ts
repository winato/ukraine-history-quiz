import type { RequestHandler } from 'msw'
import { getAuthMock } from '~/api/generated/endpoints/auth/auth.msw'
import { getExamsMock, getStartExamAttemptMockHandler } from '~/api/generated/endpoints/exams/exams.msw'
import { getGuestMock } from '~/api/generated/endpoints/guest/guest.msw'
import {
  getListTestAttemptsMockHandler,
  getListTestAttemptsResponseMock,
  getStartTestAttemptMockHandler,
  getStartTestAttemptResponseMock,
  getTestsMock,
} from '~/api/generated/endpoints/tests/tests.msw'
import type { AttemptMode, StartTestAttemptPayload, TestAttemptPage, TestAttemptSession } from '~/api/generated/model'
import { buildMockExamSession } from '~/api/mocks/exam-session'

const MOCK_QUIZ_DURATION_MILLISECONDS = 600_000
const MOCK_HISTORY_PAGE_COUNT = 3
const MOCK_HISTORY_PAGE_SIZE = 10

const readRequestedMode = async (request: Request): Promise<AttemptMode> => {
  // The client sends no body for a default attempt
  const bodyText = await request.text()
  if (bodyText === '') return 'random'
  const startPayload = JSON.parse(bodyText) as StartTestAttemptPayload
  return startPayload.mode ?? 'random'
}

// Generated random dates would give the attempt a deadline in the past or days ahead, and generated saved
// answers point at question ids that aren't in the attempt: a fresh, coherent attempt instead
const buildFreshAttemptSession = async ({ request }: { readonly request: Request }): Promise<TestAttemptSession> => {
  const now = new Date()
  return getStartTestAttemptResponseMock({
    mode: await readRequestedMode(request),
    savedAnswers: [],
    startedAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + MOCK_QUIZ_DURATION_MILLISECONDS).toISOString(),
    serverNow: now.toISOString(),
  })
}

// Several full pages, so the preview shows the history's infinite scroll; the cursor is just the page number
const buildHistoryPage = ({ request }: { readonly request: Request }): TestAttemptPage => {
  const pageNumber = Number(new URL(request.url).searchParams.get('cursor') ?? 1)
  // A generated page has at least 4 attempts, so three of them always fill a page of 10
  const mockAttempts = Array.from({ length: 3 }, () => getListTestAttemptsResponseMock().items).flat()
  return {
    items: mockAttempts.slice(0, MOCK_HISTORY_PAGE_SIZE),
    nextCursor: pageNumber < MOCK_HISTORY_PAGE_COUNT ? String(pageNumber + 1) : null,
  }
}

/** Default MSW handlers for every contract endpoint, shared by unit tests and the mock preview. */
export const createApiMockHandlers = (): Array<RequestHandler> => [
  // Before the generated handlers: MSW uses the first matching one
  getStartTestAttemptMockHandler(buildFreshAttemptSession),
  getListTestAttemptsMockHandler(buildHistoryPage),
  getStartExamAttemptMockHandler(({ params }) => buildMockExamSession(params.slug)),
  ...getTestsMock(),
  ...getExamsMock(),
  ...getAuthMock(),
  ...getGuestMock(),
]
