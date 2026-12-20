import { beforeEach, describe, expect, it, vi } from 'vitest'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { registeredUserSchema } from '#shared/contract/auth'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import { getFakeAttempts, insertFakeAttempt, resetFakeModels } from '~~/tests/unit/server/fake-models'

interface StoredUser {
  readonly _id: mongoose.Types.ObjectId
  readonly email: string
  readonly passwordHash: string
}

const mockConnectToDatabase = vi.fn()
const fakeUserModel = {
  exists: vi.fn(),
  create: vi.fn(),
}

vi.mock('~~/server/utils/db', () => ({ connectToDatabase: mockConnectToDatabase }))
vi.mock('~~/server/models/TestAttempt', async () => ({
  TestAttempt: (await import('~~/tests/unit/server/fake-models')).fakeTestAttemptModel,
}))
vi.mock('~~/server/models/User', () => ({ User: fakeUserModel }))

const { default: registerHandler } = await import('./register.post')

const FAKE_EVENT = {} as Parameters<typeof registerHandler>[0]
const EMAIL = 'student@example.com'
const PASSWORD = 'correct-horse'
const DUPLICATE_KEY_ERROR = Object.assign(new Error('E11000 duplicate key error'), { code: 11000 })

const register = (body: unknown): ReturnType<typeof registerHandler> => {
  nitroGlobals.readBody.mockResolvedValue(body)
  return registerHandler(FAKE_EVENT)
}

const storeCreatedUser = async (userInput: Omit<StoredUser, '_id'>): Promise<StoredUser> => ({
  _id: new mongoose.Types.ObjectId(),
  ...userInput,
})

describe('POST /api/auth/register', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    resetFakeModels()
    nitroGlobals.getCookie.mockReset()
    fakeUserModel.exists.mockResolvedValue(null)
    fakeUserModel.create.mockImplementation(storeCreatedUser)
  })

  it('creates the user and returns its id and email only', async () => {
    const registeredUser = await register({ email: EMAIL, password: PASSWORD })

    expect(registeredUserSchema.strict().safeParse(registeredUser).error?.issues).toBeUndefined()
    expect(registeredUser.email).toBe(EMAIL)
    expect(mockConnectToDatabase).toHaveBeenCalledOnce()
  })

  it('stores a bcrypt hash, never the plain password', async () => {
    await register({ email: EMAIL, password: PASSWORD })

    const [createdUserInput] = (fakeUserModel.create.mock.calls[0] ?? []) as Array<Omit<StoredUser, '_id'>>
    const passwordHash = createdUserInput?.passwordHash ?? ''
    expect(passwordHash).not.toContain(PASSWORD)
    expect(await bcrypt.compare(PASSWORD, passwordHash)).toBe(true)
  })

  it.each([
    ['an invalid email', { email: 'not-an-email', password: PASSWORD }],
    ['a short password', { email: EMAIL, password: 'short' }],
    ['a missing body', undefined],
  ])('rejects %s with 400 before touching the database', async (_case, body) => {
    await expect(register(body)).rejects.toMatchObject({ statusCode: 400 })
    expect(mockConnectToDatabase).not.toHaveBeenCalled()
    expect(fakeUserModel.create).not.toHaveBeenCalled()
  })

  it('answers 409 with a user-facing message for a taken email, without hashing or creating', async () => {
    fakeUserModel.exists.mockResolvedValue({ _id: new mongoose.Types.ObjectId() })

    await expect(register({ email: EMAIL, password: PASSWORD })).rejects.toMatchObject({
      statusCode: 409,
      message: 'Email already registered',
    })
    expect(fakeUserModel.exists).toHaveBeenCalledWith({ email: EMAIL })
    expect(fakeUserModel.create).not.toHaveBeenCalled()
  })

  it('answers 409 when a parallel registration takes the email first (unique index)', async () => {
    fakeUserModel.create.mockRejectedValue(DUPLICATE_KEY_ERROR)

    await expect(register({ email: EMAIL, password: PASSWORD })).rejects.toMatchObject({
      statusCode: 409,
      message: 'Email already registered',
    })
  })

  it('rethrows other database errors unchanged', async () => {
    const databaseError = new Error('connection reset')
    fakeUserModel.create.mockRejectedValue(databaseError)

    await expect(register({ email: EMAIL, password: PASSWORD })).rejects.toBe(databaseError)
  })

  describe('with a guest cookie', () => {
    const GUEST_ID = 'guest-1'

    beforeEach(() => {
      nitroGlobals.getCookie.mockReturnValue('sealed-cookie')
      nitroGlobals.unsealSession.mockResolvedValue({ data: { guestId: GUEST_ID, expiresAt: '2026-03-08T10:00:00.000Z' } })
    })

    it('moves the guest\'s attempts to the new user and clears the cookie', async () => {
      insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })
      insertFakeAttempt({ guestId: 'guest-2', status: 'completed' })

      const registeredUser = await register({ email: EMAIL, password: PASSWORD })

      const [claimedAttempt, otherGuestAttempt] = getFakeAttempts()
      expect(claimedAttempt?.userId?.toString()).toBe(registeredUser.id)
      expect(claimedAttempt).not.toHaveProperty('guestId')
      expect(otherGuestAttempt).toMatchObject({ guestId: 'guest-2' })
      expect(nitroGlobals.deleteCookie).toHaveBeenCalledWith(FAKE_EVENT, 'uhq-guest', expect.anything())
    })

    it('claims nothing when the email is taken, so the guest keeps the cookie and attempts', async () => {
      insertFakeAttempt({ guestId: GUEST_ID, status: 'completed' })
      fakeUserModel.exists.mockResolvedValue({ _id: new mongoose.Types.ObjectId() })

      await expect(register({ email: EMAIL, password: PASSWORD })).rejects.toMatchObject({ statusCode: 409 })

      expect(getFakeAttempts()[0]).toMatchObject({ guestId: GUEST_ID })
      expect(nitroGlobals.deleteCookie).not.toHaveBeenCalled()
    })
  })

  it('leaves the cookies alone without a guest cookie', async () => {
    await register({ email: EMAIL, password: PASSWORD })
    expect(nitroGlobals.deleteCookie).not.toHaveBeenCalled()
  })
})
