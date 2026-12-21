import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import GuestRegisterPrompt from './GuestRegisterPrompt.vue'

const mountPrompt = (callbackPath = '/quiz/results/abc?x=1&y=2') =>
  mount(GuestRegisterPrompt, {
    props: { title: 'Заголовок', text: 'Опис', callbackPath },
    global: { stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } },
  })

describe('GuestRegisterPrompt', () => {
  it('renders the title and text', () => {
    const wrapper = mountPrompt()
    expect(wrapper.find('h2').text()).toBe('Заголовок')
    expect(wrapper.text()).toContain('Опис')
  })

  it('labels the section by its heading', () => {
    const wrapper = mountPrompt()
    const labelledBy = wrapper.find('section').attributes('aria-labelledby')
    expect(wrapper.find('h2').attributes('id')).toBe(labelledBy)
  })

  it('links to register and login with the encoded callbackUrl', () => {
    const wrapper = mountPrompt()
    const encodedPath = encodeURIComponent('/quiz/results/abc?x=1&y=2')
    expect(wrapper.find('.guest-prompt .app-button--primary').attributes('href')).toBe(`/register?callbackUrl=${encodedPath}`)
    expect(wrapper.find('.guest-prompt .app-button--secondary').attributes('href')).toBe(`/login?callbackUrl=${encodedPath}`)
  })
})
