import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useIsGuest } from './useIsGuest'

const authStatus = ref('unauthenticated')
vi.stubGlobal('useAuth', () => ({ status: authStatus }))

describe('useIsGuest', () => {
  it.each([
    ['unauthenticated', true],
    ['authenticated', false],
    ['loading', false],
  ])('for the session status "%s" returns %s', (status: string, expected: boolean) => {
    authStatus.value = status
    expect(useIsGuest().value).toBe(expected)
  })

  it('follows the session', () => {
    authStatus.value = 'unauthenticated'
    const isGuest = useIsGuest()
    authStatus.value = 'authenticated'
    expect(isGuest.value).toBe(false)
  })
})
