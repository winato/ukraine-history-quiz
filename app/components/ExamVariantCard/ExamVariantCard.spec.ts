import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import type { ExamVariantSummary } from '~/api/generated/model'
import ExamVariantCard from './ExamVariantCard.vue'

const VARIANT: ExamVariantSummary = {
  slug: 'nmt-2026-demo',
  title: 'НМТ 2026. Демонстраційний варіант',
  year: 2026,
  taskCount: 30,
  maxPoints: 54,
  durationSeconds: 3600,
}

const mountCard = (variantOverride: Partial<ExamVariantSummary> = {}) =>
  mount(ExamVariantCard, {
    props: { variant: { ...VARIANT, ...variantOverride } },
    global: { stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } },
  })

describe('ExamVariantCard', () => {
  it('shows the title, size, duration and points, and links to the take page', () => {
    const wrapper = mountCard()
    expect(wrapper.find('h3').text()).toBe('НМТ 2026. Демонстраційний варіант')
    expect(wrapper.text()).toContain('30 завдань · 60 хв · 54 бали')
    expect(wrapper.text()).toContain('Ще не проходили')
    expect(wrapper.find('a').attributes('href')).toBe('/exam/take?variant=nmt-2026-demo')
    expect(wrapper.find('a').text()).toBe('Почати')
  })

  it('shows the best score', () => {
    expect(mountCard({ bestScore: 41 }).text()).toContain('Найкращий результат: 41 / 54')
  })

  it('offers to continue an active attempt', () => {
    const wrapper = mountCard({ activeAttemptId: '665f1c2b9a1e4b0012a3b4c5', bestScore: 30 })
    expect(wrapper.find('a').text()).toBe('Продовжити')
    expect(wrapper.text()).toContain('Є незавершена спроба')
    expect(wrapper.classes()).toContain('exam-variant-card--active')
  })
})
