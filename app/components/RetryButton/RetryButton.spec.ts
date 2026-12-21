import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import RetryButton from './RetryButton.vue'

describe('RetryButton', () => {
  it('is a small danger button by default', () => {
    const wrapper = mount(RetryButton)

    expect(wrapper.text()).toBe('Спробувати знову')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['app-button--danger', 'app-button--sm']))
  })

  it('takes another variant', () => {
    expect(mount(RetryButton, { props: { variant: 'primary' } }).classes()).toContain('app-button--primary')
  })

  it('reports one click per press', async () => {
    const handleClick = vi.fn()
    await mount(RetryButton, { attrs: { onClick: handleClick } }).trigger('click')

    expect(handleClick).toHaveBeenCalledOnce()
  })
})
