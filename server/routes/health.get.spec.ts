import { beforeEach, describe, expect, it, vi } from 'vitest'
import '~~/tests/unit/server/nitro-globals'

const { mockConnectToDatabase, mockPing, mockConnection } = vi.hoisted(() => {
  const ping = vi.fn()
  return {
    mockConnectToDatabase: vi.fn(),
    mockPing: ping,
    mockConnection: { db: { admin: () => ({ ping }) } as { admin: () => { ping: typeof ping } } | undefined },
  }
})

vi.mock('~~/server/utils/db', () => ({ connectToDatabase: mockConnectToDatabase }))
vi.mock('mongoose', () => ({ default: { connection: mockConnection } }))

const { default: healthHandler } = await import('./health.get')

const callHealth = (): Promise<unknown> => (healthHandler as unknown as () => Promise<unknown>)()

describe('GET /health', () => {
  beforeEach(() => {
    mockConnectToDatabase.mockReset().mockResolvedValue(undefined)
    mockPing.mockReset().mockResolvedValue({ ok: 1 })
    mockConnection.db = { admin: () => ({ ping: mockPing }) }
  })

  it('answers ok once the database responds to a ping', async () => {
    await expect(callHealth()).resolves.toEqual({ status: 'ok' })
    expect(mockPing).toHaveBeenCalledOnce()
  })

  it('answers 503 when the database cannot be reached', async () => {
    mockConnectToDatabase.mockRejectedValue(new Error('connect ECONNREFUSED'))
    await expect(callHealth()).rejects.toMatchObject({ statusCode: 503, statusMessage: 'Database unavailable' })
  })

  it('answers 503 when the ping fails', async () => {
    mockPing.mockRejectedValue(new Error('not primary'))
    await expect(callHealth()).rejects.toMatchObject({ statusCode: 503 })
  })

  it('answers 503 when the database does not answer in time', async () => {
    vi.useFakeTimers()
    mockPing.mockReturnValue(new Promise(() => {}))
    const healthResponse = callHealth()
    const assertion = expect(healthResponse).rejects.toMatchObject({ statusCode: 503 })
    await vi.advanceTimersByTimeAsync(3000)
    await assertion
    vi.useRealTimers()
  })

  it('answers 503 when there is no database handle', async () => {
    mockConnection.db = undefined
    await expect(callHealth()).rejects.toMatchObject({ statusCode: 503 })
  })
})
