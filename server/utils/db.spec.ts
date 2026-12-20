import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'

const mockConnect = vi.fn()

vi.mock('mongoose', () => ({ default: { connect: mockConnect } }))

const MONGODB_URI = 'mongodb://localhost:27017/ukraine-quiz-test'
const FAKE_CONNECTION = { connection: 'fake' }

// The connection is cached at module level, so each spec loads a fresh copy of the module
const loadConnectToDatabase = async (): Promise<typeof import('./db').connectToDatabase> => {
  vi.resetModules()
  return (await import('./db')).connectToDatabase
}

describe('connectToDatabase', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockConnect.mockResolvedValue(FAKE_CONNECTION)
    nitroGlobals.useRuntimeConfig.mockReturnValue({ quizDurationSeconds: 600, mongodbUri: MONGODB_URI } as never)
  })

  it('connects with the runtime URI and command buffering off', async () => {
    const connectToDatabase = await loadConnectToDatabase()

    expect(await connectToDatabase()).toBe(FAKE_CONNECTION)
    expect(mockConnect).toHaveBeenCalledWith(MONGODB_URI, { bufferCommands: false })
  })

  it('reuses one connection for sequential and concurrent calls', async () => {
    const connectToDatabase = await loadConnectToDatabase()

    await Promise.all([connectToDatabase(), connectToDatabase()])
    await connectToDatabase()

    expect(mockConnect).toHaveBeenCalledOnce()
  })

  it('throws when the URI is not configured', async () => {
    nitroGlobals.useRuntimeConfig.mockReturnValue({ quizDurationSeconds: 600, mongodbUri: '' } as never)
    const connectToDatabase = await loadConnectToDatabase()

    await expect(connectToDatabase()).rejects.toThrow('MONGODB_URI is not defined in runtime config')
    expect(mockConnect).not.toHaveBeenCalled()
  })
})
