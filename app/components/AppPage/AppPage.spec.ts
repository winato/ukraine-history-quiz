import { mount } from '@vue/test-utils'
import type { ComponentMountingOptions } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import AppPage from './AppPage.vue'

const mountPage = (options: Pick<ComponentMountingOptions<typeof AppPage>, 'props' | 'slots'> = {}) =>
  mount(AppPage, {
    ...options,
    global: { stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } },
  })

describe('AppPage', () => {
  it('puts the content in the only main landmark', () => {
    const wrapper = mountPage({ slots: { default: '<h1>Заголовок</h1>' } })

    expect(wrapper.findAll('main')).toHaveLength(1)
    expect(wrapper.get('main h1').text()).toBe('Заголовок')
  })

  it('shows the back link and the label in the header', () => {
    const wrapper = mountPage({ props: { backTo: '/quiz', backLabel: 'Всі тести', headerLabel: 'Результати' } })

    expect(wrapper.get('header a').attributes('href')).toBe('/quiz')
    expect(wrapper.get('header a').text()).toContain('Всі тести')
    expect(wrapper.get('.app-page__header-label').text()).toBe('Результати')
  })

  it('shows neither without the props', () => {
    const wrapper = mountPage()

    expect(wrapper.find('header a').exists()).toBe(false)
    expect(wrapper.find('.app-page__header-label').exists()).toBe(false)
  })

  it('lets the slots fill the header, the left one instead of the back link', () => {
    const wrapper = mountPage({
      props: { backTo: '/quiz', headerLabel: 'Питання 1' },
      slots: { 'header-left': '<span class="logo" />', 'header-right': '<span class="timer" />' },
    })

    expect(wrapper.find('header .logo').exists()).toBe(true)
    expect(wrapper.find('header a').exists()).toBe(false)
    expect(wrapper.find('header .app-page__header-label + .timer').exists()).toBe(true)
  })
})
