import { describe, expect, it } from 'vitest'
import { buildApiError } from '~~/tests/unit/api-error'
import { getApiErrorCode, isApiError } from './api-error'

describe('getApiErrorCode', () => {
  it('reads data.code of the error body', () => {
    expect(getApiErrorCode(buildApiError(409, 'ALREADY_SIGNED_IN'))).toBe('ALREADY_SIGNED_IN')
  })

  it.each([
    ['null', null],
    ['a network error', new TypeError('Failed to fetch')],
    ['a body without data', { status: 500, data: { statusCode: 500, message: 'Server Error' } }],
    ['a non-string code', { data: { data: { code: 42 } } }],
  ])('is undefined for %s', (_description, error) => {
    expect(getApiErrorCode(error)).toBeUndefined()
  })
})

describe('isApiError', () => {
  it('matches the code, not the status', () => {
    const activeAttemptConflict = buildApiError(409, 'ACTIVE_ATTEMPT_CONFLICT')

    expect(isApiError(activeAttemptConflict, 'ACTIVE_ATTEMPT_CONFLICT')).toBe(true)
    expect(isApiError(activeAttemptConflict, 'ALREADY_SIGNED_IN')).toBe(false)
  })
})
