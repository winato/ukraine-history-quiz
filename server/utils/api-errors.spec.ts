import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import '~~/tests/unit/server/nitro-globals'
import { API_ERROR_CODES, errorResponseSchema } from '#shared/contract/common'
import { apiError } from './api-errors'

interface SerializedError {
  readonly statusCode: number
  readonly statusMessage?: string
  readonly message: string
  readonly data?: unknown
}

// What h3 puts in the response body
const toResponseBody = (error: Error): SerializedError => {
  const { statusCode, statusMessage, data } = error as Error & SerializedError
  return { statusCode, statusMessage, message: error.message, data }
}

const SERVER_DIRECTORY = join(import.meta.dirname, '..')

const SERVER_SOURCES: ReadonlyArray<readonly [string, string]> = readdirSync(SERVER_DIRECTORY, { recursive: true })
  .map(String)
  .filter((relativePath) => relativePath.endsWith('.ts') && !relativePath.endsWith('.spec.ts'))
  .map((relativePath) => [relativePath, readFileSync(join(SERVER_DIRECTORY, relativePath), 'utf8')] as const)

describe('apiError', () => {
  it.each(API_ERROR_CODES)('%s produces a contract-valid error body with data.code', (code) => {
    const responseBody = toResponseBody(apiError(code))

    expect(errorResponseSchema.safeParse(responseBody).error?.issues).toBeUndefined()
    expect(responseBody.data).toEqual({ code })
  })

  it('keeps the catalog status and applies message overrides', () => {
    const error = apiError('INVALID_SUBMISSION', { statusMessage: 'Duplicate task in answers' })

    expect(error).toMatchObject({ statusCode: 400, statusMessage: 'Duplicate task in answers' })
  })

  it('uses the catalog message as the user-facing text', () => {
    expect(apiError('GUEST_LIMIT_REACHED')).toMatchObject({
      statusCode: 403,
      message: 'Зареєструйтесь, щоб продовжити',
    })
  })

  it('sends validation issues under data.issues and keeps the cause', () => {
    const cause = new Error('ping failed')

    expect(apiError('VALIDATION_FAILED', { issues: { formErrors: ['bad'] } })).toMatchObject({
      data: { code: 'VALIDATION_FAILED', issues: { formErrors: ['bad'] } },
    })
    expect(apiError('DATABASE_UNAVAILABLE', { cause })).toMatchObject({ cause })
  })
})

describe('server error sources', () => {
  it('reads the server sources', () => {
    expect(SERVER_SOURCES.length).toBeGreaterThan(10)
  })

  // An error built with `createError` directly would reach the client without `data.code`
  it.each(SERVER_SOURCES.filter(([relativePath]) => !relativePath.endsWith('api-errors.ts')))(
    '%s throws only catalog errors',
    (_relativePath, source) => {
      expect(source).not.toMatch(/\bcreateError\(/)
    },
  )
})
