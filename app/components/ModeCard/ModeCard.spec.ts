import { mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ModeCard from './ModeCard.vue'
import type { ModeCardProps } from './ModeCard.types'

const runtimeConfig = { app: { baseURL: '/' } }

vi.stubGlobal('useRuntimeConfig', () => runtimeConfig)

const BASE_PROPS: ModeCardProps = {
  title: 'Швидкий квіз',
  description: 'Десять випадкових питань.',
  facts: ['10 питань', '10 хв'],
  ctaLabel: 'Почати квіз',
  to: '/quiz',
  imageSrc: 'modes/quiz.webp',
}

const mountCard = (overrides: Partial<ModeCardProps> = {}) =>
  mount(ModeCard, {
    props: { ...BASE_PROPS, ...overrides },
    global: { stubs: { NuxtLink: RouterLinkStub } },
  })

describe('ModeCard', () => {
  beforeEach(() => {
    runtimeConfig.app.baseURL = '/'
  })

  // The link is named by its content: a shorter aria-label would drop visible text (WCAG 2.5.3 Label in Name)
  it('is one link to the mode, with title, description and CTA inside', () => {
    const link = mountCard().findComponent(RouterLinkStub)

    expect(link.props('to')).toBe('/quiz')
    expect(link.attributes('aria-label')).toBeUndefined()
    expect(link.attributes('aria-labelledby')).toBeUndefined()
    expect(link.find('.mode-card__title').text()).toBe('Швидкий квіз')
    expect(link.find('.mode-card__description').text()).toBe('Десять випадкових питань.')
    expect(link.find('.mode-card__cta').text()).toBe('Почати квіз')
  })

  it('lists the facts', () => {
    const facts = mountCard().findAll('.mode-card__fact')
    expect(facts.map((fact) => fact.text())).toEqual(['10 питань', '10 хв'])
  })

  it('shows a decorative image with a fixed size', () => {
    const image = mountCard().find('img')
    expect(image.attributes('src')).toBe('/modes/quiz.webp')
    expect(image.attributes('alt')).toBe('')
    expect(image.attributes('width')).toBe('128')
    expect(image.attributes('height')).toBe('128')
  })

  it('prefixes the image with a sub-path base URL', () => {
    runtimeConfig.app.baseURL = '/repo/pr-preview/pr-56/'
    expect(mountCard().find('img').attributes('src')).toBe('/repo/pr-preview/pr-56/modes/quiz.webp')
  })

  it('shows a hint inside the link', () => {
    const link = mountCard({ hint: 'Підказка' }).findComponent(RouterLinkStub)
    expect(link.find('.mode-card__hint').text()).toBe('Підказка')
  })

  it('renders a disabled card as plain content with its hint, not a link', () => {
    const wrapper = mountCard({ isDisabled: true, hint: 'Помилок поки немає' })
    expect(wrapper.findComponent(RouterLinkStub).exists()).toBe(false)
    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.classes()).toContain('mode-card--disabled')
    expect(wrapper.attributes('to')).toBeUndefined()
    expect(wrapper.find('.mode-card__hint').text()).toBe('Помилок поки немає')
  })

  it('renders no hint element without a hint', () => {
    expect(mountCard().find('.mode-card__hint').exists()).toBe(false)
  })
})
