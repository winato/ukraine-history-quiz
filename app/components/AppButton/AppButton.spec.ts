import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import AppButton from './AppButton.vue'
import type { AppButtonProps } from './AppButton.types'

const mountButton = (props: AppButtonProps = {}, attrs: Record<string, unknown> = {}) =>
  mount(AppButton, { props, attrs, slots: { default: 'Далі' }, global: { stubs: { NuxtLink: RouterLinkStub } } })

describe('AppButton', () => {
  it('is an enabled medium primary button that does not submit forms by default', () => {
    const button = mountButton().get('button')

    expect(button.text()).toBe('Далі')
    expect(button.attributes('type')).toBe('button')
    expect(button.attributes('disabled')).toBeUndefined()
    expect(button.classes()).toEqual(expect.arrayContaining(['app-button--primary', 'app-button--md']))
  })

  it('applies the variant, size and type', () => {
    const button = mountButton({ variant: 'danger', size: 'sm', type: 'submit' }).get('button')

    expect(button.attributes('type')).toBe('submit')
    expect(button.classes()).toEqual(expect.arrayContaining(['app-button--danger', 'app-button--sm']))
  })

  it('is a link when given a path', () => {
    const wrapper = mountButton({ to: '/quiz', variant: 'secondary' })

    expect(wrapper.find('button').exists()).toBe(false)
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toBe('/quiz')
    expect(wrapper.classes()).toContain('app-button--secondary')
  })

  it('is a disabled button, not a link, when disabled with a path', () => {
    const wrapper = mountButton({ to: '/quiz', isDisabled: true })

    expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(false)
    expect(wrapper.get('button').attributes('disabled')).toBeDefined()
  })

  it('passes clicks, classes and aria attributes to the button', async () => {
    const handleClick = vi.fn()
    const wrapper = mountButton({}, { 'onClick': handleClick, 'class': 'quiz-nav__next', 'aria-describedby': 'hint' })
    await wrapper.trigger('click')

    expect(handleClick).toHaveBeenCalledOnce()
    expect(wrapper.classes()).toContain('quiz-nav__next')
    expect(wrapper.attributes('aria-describedby')).toBe('hint')
  })
})
