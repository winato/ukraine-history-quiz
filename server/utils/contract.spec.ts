import { beforeEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { H3Event } from 'h3'
import { nitroGlobals } from '~~/tests/unit/server/nitro-globals'
import { parseRequestBody, parseRouterParams } from './contract'

const FAKE_EVENT = {} as H3Event
const payloadSchema = z.object({
  email: z.email('Enter a valid email'),
  age: z.number().int().min(0, 'Age must not be negative'),
})
const paramsSchema = z.object({ id: z.string().regex(/^[a-f\d]{24}$/, 'Not an ObjectId') })

describe('contract validation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('parseRequestBody', () => {
    it('returns the parsed body', async () => {
      nitroGlobals.readBody.mockResolvedValue({ email: 'a@example.com', age: 20 })
      expect(await parseRequestBody(FAKE_EVENT, payloadSchema)).toEqual({ email: 'a@example.com', age: 20 })
      expect(nitroGlobals.readBody).toHaveBeenCalledWith(FAKE_EVENT)
    })

    it('responds 400 with the first issue as message and all issues in data.issues', async () => {
      nitroGlobals.readBody.mockResolvedValue({ email: 'nope', age: -1 })

      await expect(parseRequestBody(FAKE_EVENT, payloadSchema)).rejects.toMatchObject({
        statusCode: 400,
        statusMessage: 'Invalid request body',
        message: 'Enter a valid email',
        data: {
          code: 'VALIDATION_FAILED',
          issues: { fieldErrors: { email: ['Enter a valid email'], age: ['Age must not be negative'] } },
        },
      })
    })

    it('responds 400 for a missing body', async () => {
      nitroGlobals.readBody.mockResolvedValue(undefined)
      await expect(parseRequestBody(FAKE_EVENT, payloadSchema)).rejects.toMatchObject({ statusCode: 400 })
    })
  })

  describe('parseRouterParams', () => {
    it('returns the parsed params', () => {
      nitroGlobals.getRouterParams.mockReturnValue({ id: 'a'.repeat(24) })
      expect(parseRouterParams(FAKE_EVENT, paramsSchema, 'Invalid ID')).toEqual({ id: 'a'.repeat(24) })
    })

    it('responds 400 with the given status message', () => {
      nitroGlobals.getRouterParams.mockReturnValue({ id: 'nope' })
      expect(() => parseRouterParams(FAKE_EVENT, paramsSchema, 'Invalid ID')).toThrow(
        expect.objectContaining({ statusCode: 400, statusMessage: 'Invalid ID', message: 'Not an ObjectId' }),
      )
    })
  })
})
