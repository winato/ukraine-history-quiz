import { describe, it, expect } from 'vitest'
import { toSafeCallbackPath, withCallbackUrl } from './callback-url'

describe('toSafeCallbackPath', () => {
  it.each(['/quiz/take', '/quiz/results/abc', '/quiz?page=2&x=1'])('keeps the same-origin path %s', (path: string) => {
    expect(toSafeCallbackPath(path)).toBe(path)
  })

  it.each(['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', 'quiz', ''])(
    'falls back to /dashboard for %j',
    (callbackUrl: string) => {
      expect(toSafeCallbackPath(callbackUrl)).toBe('/dashboard')
    },
  )

  it.each([undefined, null, 42, ['/quiz'], { path: '/quiz' }])('falls back to /dashboard for non-string %j', (callbackUrl: unknown) => {
    expect(toSafeCallbackPath(callbackUrl)).toBe('/dashboard')
  })
})

describe('withCallbackUrl', () => {
  it('appends the encoded safe path, including its query', () => {
    expect(withCallbackUrl('/register', '/quiz?page=2&x=1')).toBe(
      `/register?callbackUrl=${encodeURIComponent('/quiz?page=2&x=1')}`,
    )
  })

  it.each(['//evil.example', '/\\evil.example', 'https://evil.example', undefined, ['/quiz']])(
    'returns the bare path for %j',
    (callbackUrl: unknown) => {
      expect(withCallbackUrl('/login', callbackUrl)).toBe('/login')
    },
  )
})
