import { describe, expect, it } from 'vitest'
import { isDuplicateKeyError } from './db-errors'

describe('isDuplicateKeyError', () => {
  it('recognizes a MongoDB duplicate key error', () => {
    expect(isDuplicateKeyError(Object.assign(new Error('E11000'), { code: 11000 }))).toBe(true)
  })

  it.each([
    ['another MongoDB error code', Object.assign(new Error('timeout'), { code: 50 })],
    ['an error without a code', new Error('boom')],
    ['the code as a string', { code: '11000' }],
    ['null', null],
    ['a primitive', 11000],
  ])('rejects %s', (_case, error) => {
    expect(isDuplicateKeyError(error)).toBe(false)
  })
})
