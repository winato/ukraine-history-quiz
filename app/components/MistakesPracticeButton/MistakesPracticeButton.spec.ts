import { mount, RouterLinkStub } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import MistakesPracticeButton from './MistakesPracticeButton.vue'
import type { MistakesPracticeButtonProps } from './MistakesPracticeButton.types'

const mountButton = (props: MistakesPracticeButtonProps) =>
  mount(MistakesPracticeButton, { props, global: { stubs: { NuxtLink: RouterLinkStub } } })

describe('MistakesPracticeButton', () => {
  it('links to a mistakes attempt and shows the count', () => {
    const wrapper = mountButton({ mistakeCount: 3, hasLoadFailed: false })
    const link = wrapper.findComponent(RouterLinkStub)
    expect(link.props('to')).toBe('/quiz/take?mode=mistakes')
    expect(link.text()).toBe('Робота над помилками (3)')
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('is disabled with a hint when there are no mistakes', () => {
    const wrapper = mountButton({ mistakeCount: 0, hasLoadFailed: false })
    const button = wrapper.find('button')
    const hint = wrapper.find('.mistakes-practice__hint')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.text()).toBe('Робота над помилками (0)')
    expect(button.attributes('aria-describedby')).toBe(hint.attributes('id'))
    expect(hint.text()).toContain('неправильно')
    expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(false)
  })

  it('is disabled without a count or hint while loading', () => {
    const wrapper = mountButton({ hasLoadFailed: false })
    expect(wrapper.find('button').text()).toBe('Робота над помилками')
    expect(wrapper.find('button').attributes('aria-describedby')).toBeUndefined()
    expect(wrapper.find('.mistakes-practice__hint').exists()).toBe(false)
  })

  it('says so when the count failed to load', () => {
    const wrapper = mountButton({ hasLoadFailed: true })
    expect(wrapper.find('button').attributes('disabled')).toBeDefined()
    expect(wrapper.find('.mistakes-practice__hint').text()).toBe('Не вдалося завантажити помилки')
  })
})
