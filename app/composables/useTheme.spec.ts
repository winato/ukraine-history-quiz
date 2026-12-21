import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { useTheme } from './useTheme'

const colorMode = reactive({ preference: 'system' })
vi.stubGlobal('useColorMode', () => colorMode)

describe('useTheme', () => {
  beforeEach(() => {
    colorMode.preference = 'system'
  })

  it('follows the stored preference', () => {
    const { themePreference } = useTheme()
    expect(themePreference.value).toBe('system')

    colorMode.preference = 'dark'
    expect(themePreference.value).toBe('dark')
  })

  it('stores the picked theme', () => {
    useTheme().setThemePreference('light')
    expect(colorMode.preference).toBe('light')
  })

  it('treats an unknown stored value as the system theme', () => {
    colorMode.preference = 'sepia'
    expect(useTheme().themePreference.value).toBe('system')
  })
})
