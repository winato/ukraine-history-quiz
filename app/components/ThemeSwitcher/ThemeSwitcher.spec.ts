import { mount } from '@vue/test-utils'
import type { VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, reactive } from 'vue'
import ThemeSwitcher from './ThemeSwitcher.vue'

const colorMode = reactive({ preference: 'system' })
vi.stubGlobal('useColorMode', () => colorMode)

const mountedSwitchers = new Set<VueWrapper>()

// Attached to the document: focus only works there
const mountSwitcher = (): VueWrapper => {
  const wrapper = mount(ThemeSwitcher, { attachTo: document.body })
  mountedSwitchers.add(wrapper)
  return wrapper
}

const getButton = (wrapper: VueWrapper) => wrapper.get('[aria-haspopup="menu"]')

const openMenu = async (wrapper: VueWrapper): Promise<void> => {
  await getButton(wrapper).trigger('click')
  await nextTick()
}

const isMenuOpen = (wrapper: VueWrapper): boolean => wrapper.find('[role="menu"]').exists()

const pressKey = async (wrapper: VueWrapper, key: string): Promise<void> => {
  await wrapper.get('[role="menu"]').trigger('keydown', { key })
}

const getFocusedText = (): string => document.activeElement?.textContent?.replace('✓', '').trim() ?? ''

describe('ThemeSwitcher', () => {
  beforeEach(() => {
    colorMode.preference = 'system'
  })

  afterEach(() => {
    mountedSwitchers.forEach((wrapper) => wrapper.unmount())
    mountedSwitchers.clear()
  })

  it.each([
    ['system', 'Тема: системна'],
    ['light', 'Тема: світла'],
    ['dark', 'Тема: темна'],
  ])('names the button after the current theme "%s"', (preference: string, expectedName: string) => {
    colorMode.preference = preference
    expect(getButton(mountSwitcher()).attributes('aria-label')).toBe(expectedName)
  })

  it('opens and closes with the button', async () => {
    const wrapper = mountSwitcher()
    expect(isMenuOpen(wrapper)).toBe(false)
    expect(getButton(wrapper).attributes('aria-expanded')).toBe('false')

    await openMenu(wrapper)
    expect(isMenuOpen(wrapper)).toBe(true)
    expect(getButton(wrapper).attributes('aria-expanded')).toBe('true')

    await getButton(wrapper).trigger('click')
    expect(isMenuOpen(wrapper)).toBe(false)
  })

  it('marks only the current option and focuses it on open', async () => {
    colorMode.preference = 'light'
    const wrapper = mountSwitcher()
    await openMenu(wrapper)

    const checkedItems = wrapper.findAll('[role="menuitemradio"][aria-checked="true"]')
    expect(wrapper.findAll('[role="menuitemradio"]')).toHaveLength(3)
    expect(checkedItems).toHaveLength(1)
    expect(checkedItems[0]?.text()).toContain('Світла')
    expect(getFocusedText()).toBe('Світла')
  })

  it('changes the theme, closes and returns focus to the button', async () => {
    const wrapper = mountSwitcher()
    await openMenu(wrapper)
    await wrapper.findAll('[role="menuitemradio"]')[2]?.trigger('click')

    expect(colorMode.preference).toBe('dark')
    expect(isMenuOpen(wrapper)).toBe(false)
    expect(getButton(wrapper).attributes('aria-label')).toBe('Тема: темна')
    expect(document.activeElement).toBe(getButton(wrapper).element)
  })

  it('opens with ArrowDown on the button', async () => {
    const wrapper = mountSwitcher()
    await getButton(wrapper).trigger('keydown', { key: 'ArrowDown' })
    expect(isMenuOpen(wrapper)).toBe(true)
  })

  it('moves between the options with the arrows, Home and End, wrapping around', async () => {
    const wrapper = mountSwitcher()
    await openMenu(wrapper)

    await pressKey(wrapper, 'ArrowDown')
    expect(getFocusedText()).toBe('Світла')
    await pressKey(wrapper, 'End')
    expect(getFocusedText()).toBe('Темна')
    await pressKey(wrapper, 'ArrowDown')
    expect(getFocusedText()).toBe('Системна')
    await pressKey(wrapper, 'ArrowUp')
    expect(getFocusedText()).toBe('Темна')
    await pressKey(wrapper, 'Home')
    expect(getFocusedText()).toBe('Системна')
  })

  it('closes on Escape and returns focus to the button', async () => {
    const wrapper = mountSwitcher()
    await openMenu(wrapper)
    await pressKey(wrapper, 'Escape')

    expect(isMenuOpen(wrapper)).toBe(false)
    expect(document.activeElement).toBe(getButton(wrapper).element)
    expect(colorMode.preference).toBe('system')
  })

  it('closes on a click outside, not on one inside', async () => {
    const wrapper = mountSwitcher()
    await openMenu(wrapper)

    await wrapper.get('[role="menu"]').trigger('pointerdown')
    expect(isMenuOpen(wrapper)).toBe(true)

    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await nextTick()
    expect(isMenuOpen(wrapper)).toBe(false)
  })

  it('closes when focus moves to another control', async () => {
    const wrapper = mountSwitcher()
    await openMenu(wrapper)
    await wrapper.get('[role="menu"]').trigger('focusout', { relatedTarget: document.body })
    expect(isMenuOpen(wrapper)).toBe(false)
  })
})
