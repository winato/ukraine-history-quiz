import { beforeEach, describe, expect, it, vi } from 'vitest'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'

interface AuthUser {
  readonly id: string
  readonly email?: string
}

type AuthToken = Record<string, unknown>

interface AuthSession {
  readonly user?: Record<string, unknown>
  readonly expires: string
}

/** The parts of the next-auth options the handler passes to `NuxtAuthHandler` that these specs call. */
interface CapturedAuthOptions {
  readonly secret: string
  readonly providers: ReadonlyArray<{ readonly authorize: (credentials: unknown) => Promise<AuthUser> }>
  readonly session: { readonly strategy: string }
  readonly pages: { readonly signIn: string }
  readonly callbacks: {
    readonly redirect: (params: { readonly url: string; readonly baseUrl: string }) => string
    readonly jwt: (params: { readonly token: AuthToken; readonly user?: AuthUser }) => Promise<AuthToken>
    readonly session: (params: { readonly session: AuthSession; readonly token: AuthToken }) => Promise<AuthSession>
  }
}

const mockNuxtAuthHandler = vi.fn((authOptions: CapturedAuthOptions) => authOptions)
const mockConnectToDatabase = vi.fn()
const mockFindUserLean = vi.fn()
const mockFindUserSelect = vi.fn(() => ({ lean: mockFindUserLean }))
const fakeUserModel = { findOne: vi.fn(() => ({ select: mockFindUserSelect })) }

vi.mock('#auth', () => ({ NuxtAuthHandler: mockNuxtAuthHandler }))
// The handler calls `CredentialsProvider.default(...)` (CJS interop); here the provider is its options
vi.mock('next-auth/providers/credentials', () => ({
  default: { default: <Options>(providerOptions: Options): Options => providerOptions },
}))
vi.mock('~~/server/utils/db', () => ({ connectToDatabase: mockConnectToDatabase }))
vi.mock('~~/server/models/User', () => ({ User: fakeUserModel }))

nitroGlobals.useRuntimeConfig.mockReturnValue({ quizDurationSeconds: 600, nextauthSecret: 'test-secret' } as never)

await import('./[...]')

const [authOptions] = mockNuxtAuthHandler.mock.calls[0] ?? []
if (!authOptions) throw new Error('The handler did not call NuxtAuthHandler')
const [credentialsProvider] = authOptions.providers
const BASE_URL = 'http://localhost:3000'
const EMAIL = 'student@example.com'
const PASSWORD = 'correct-horse'
const USER_ID = new mongoose.Types.ObjectId()
// Low cost: the spec checks the comparison, not the hashing strength
const PASSWORD_HASH = bcrypt.hashSync(PASSWORD, 4)

describe('next-auth handler', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockFindUserLean.mockResolvedValue({ _id: USER_ID, email: EMAIL, passwordHash: PASSWORD_HASH })
  })

  it('uses the runtime secret, JWT sessions and the /login page', () => {
    expect(authOptions.secret).toBe('test-secret')
    expect(authOptions.session.strategy).toBe('jwt')
    expect(authOptions.pages.signIn).toBe('/login')
  })

  describe('credentials authorize', () => {
    const authorize = (credentials: unknown): Promise<AuthUser> => {
      if (!credentialsProvider) throw new Error('No credentials provider')
      return credentialsProvider.authorize(credentials)
    }

    it('returns the user id and email for a correct password', async () => {
      expect(await authorize({ email: EMAIL, password: PASSWORD })).toEqual({ id: USER_ID.toString(), email: EMAIL })
      expect(mockConnectToDatabase).toHaveBeenCalledOnce()
      expect(fakeUserModel.findOne).toHaveBeenCalledWith({ email: EMAIL })
      expect(mockFindUserSelect).toHaveBeenCalledWith(['email', 'passwordHash'])
    })

    it.each([
      ['a malformed email', { email: 'nope', password: PASSWORD }],
      ['a short password', { email: EMAIL, password: 'short' }],
      ['missing credentials', undefined],
    ])('rejects %s before touching the database', async (_case, credentials) => {
      await expect(authorize(credentials)).rejects.toThrow('Invalid credentials format')
      expect(mockConnectToDatabase).not.toHaveBeenCalled()
    })

    it('rejects an unknown email', async () => {
      mockFindUserLean.mockResolvedValue(null)
      await expect(authorize({ email: EMAIL, password: PASSWORD })).rejects.toThrow('No account found with this email')
    })

    it('rejects a wrong password', async () => {
      await expect(authorize({ email: EMAIL, password: 'wrong-password' })).rejects.toThrow('Incorrect password')
    })
  })

  describe('redirect callback', () => {
    it.each([
      ['a relative path', '/quiz', `${BASE_URL}/quiz`],
      ['a same-origin URL', `${BASE_URL}/quiz/take`, `${BASE_URL}/quiz/take`],
      ['a foreign origin', 'https://evil.example/phish', BASE_URL],
      ['the literal "undefined" sidebase sends', 'undefined', BASE_URL],
    ])('maps %s', (_case, url, expectedUrl) => {
      expect(authOptions.callbacks.redirect({ url, baseUrl: BASE_URL })).toBe(expectedUrl)
    })
  })

  describe('jwt and session callbacks', () => {
    it('copies the user id into the token on sign-in', async () => {
      const token = await authOptions.callbacks.jwt({ token: { email: EMAIL }, user: { id: USER_ID.toString() } })
      expect(token).toEqual({ email: EMAIL, id: USER_ID.toString() })
    })

    it('keeps the token as is on later requests', async () => {
      const existingToken = { email: EMAIL, id: USER_ID.toString() }
      expect(await authOptions.callbacks.jwt({ token: existingToken })).toBe(existingToken)
    })

    it('exposes the token id as session.user.id', async () => {
      const session = await authOptions.callbacks.session({
        session: { user: { email: EMAIL }, expires: '2026-04-01T00:00:00.000Z' },
        token: { id: USER_ID.toString() },
      })
      expect(session).toEqual({
        user: { email: EMAIL, id: USER_ID.toString() },
        expires: '2026-04-01T00:00:00.000Z',
      })
    })
  })
})
