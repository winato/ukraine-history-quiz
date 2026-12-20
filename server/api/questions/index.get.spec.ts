import { describe, it, expect, vi, beforeEach } from 'vitest'
import mongoose from 'mongoose'
import { questionListResponseSchema, questionResponseSchema } from '#shared/contract/questions'

interface HttpErrorInput {
  readonly statusCode: number
  readonly statusMessage: string
}

const mockGetServerSession = vi.fn()
const mockFindLean = vi.fn()

vi.mock('#auth', () => ({ getServerSession: mockGetServerSession }))
vi.mock('~~/server/utils/db', () => ({ connectToDatabase: vi.fn() }))
vi.mock('~~/server/models/Question', () => ({
  Question: { find: () => ({ lean: mockFindLean }) },
}))

vi.stubGlobal('defineEventHandler', <Handler>(handler: Handler): Handler => handler)
vi.stubGlobal('createError', (errorInput: HttpErrorInput) =>
  Object.assign(new Error(errorInput.statusMessage), errorInput),
)

const { default: listQuestionsHandler } = await import('./index.get')

const FAKE_EVENT = {} as Parameters<typeof listQuestionsHandler>[0]

const buildQuestionDocument = (questionNumber: number): Record<string, unknown> => ({
  _id: new mongoose.Types.ObjectId(),
  text: `Питання ${questionNumber}`,
  options: [
    { text: 'Варіант А', isCorrect: true },
    { text: 'Варіант Б', isCorrect: false },
  ],
  category: 'Козацька доба',
  difficulty: 'medium',
  createdAt: new Date(),
  __v: 0,
})

describe('GET /api/questions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetServerSession.mockResolvedValue({ user: { id: 'user-1' } })
    mockFindLean.mockResolvedValue(
      Array.from({ length: 12 }, (_unused, questionIndex) => buildQuestionDocument(questionIndex + 1)),
    )
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockGetServerSession.mockResolvedValue(null)
    await expect(listQuestionsHandler(FAKE_EVENT)).rejects.toMatchObject({ statusCode: 401 })
  })

  // A strict schema fails on any extra key, so leaked Mongo fields (`_id`, `__v`) or `isCorrect`
  // are caught here even though TypeScript accepts extra keys in the handler's return value
  it('responds with exactly the contract shape', async () => {
    const strictQuestionSchema = questionResponseSchema.strict()
    const responseBody = await listQuestionsHandler(FAKE_EVENT)

    const parsedResponse = questionListResponseSchema.safeParse(responseBody)
    expect(parsedResponse.error?.issues).toBeUndefined()
    responseBody.forEach((question) => {
      expect(strictQuestionSchema.safeParse(question).success).toBe(true)
      question.options.forEach((option) => expect(Object.keys(option)).toEqual(['text']))
    })
  })

  it('returns at most 10 questions', async () => {
    const responseBody = await listQuestionsHandler(FAKE_EVENT)
    expect(responseBody).toHaveLength(10)
  })
})
