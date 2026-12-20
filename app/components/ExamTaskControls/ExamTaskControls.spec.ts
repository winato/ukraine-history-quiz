import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ExamTaskControls from './ExamTaskControls.vue'
import type { ExamTaskControlsProps } from './ExamTaskControls.types'

const PROPS: ExamTaskControlsProps = {
  canGoBack: true,
  canGoNext: true,
  isSubmitting: false,
  hasSubmitFailed: false,
  isDisabled: false,
}

const mountControls = (propsOverride: Partial<ExamTaskControlsProps> = {}) =>
  mount(ExamTaskControls, { props: { ...PROPS, ...propsOverride } })

const findButton = (wrapper: ReturnType<typeof mountControls>, label: string) => {
  const button = wrapper.findAll('button').find((candidate) => candidate.text() === label)
  if (!button) throw new Error(`No button "${label}"`)
  return button
}

describe('ExamTaskControls', () => {
  it('emits previous, next and finish', async () => {
    const wrapper = mountControls()
    await findButton(wrapper, '← Попереднє').trigger('click')
    await findButton(wrapper, 'Наступне →').trigger('click')
    await findButton(wrapper, 'Завершити тест').trigger('click')
    expect(Object.keys(wrapper.emitted())).toEqual(expect.arrayContaining(['previous', 'next', 'finish']))
  })

  it('disables previous on the first task and next on the last', () => {
    const wrapper = mountControls({ canGoBack: false, canGoNext: false })
    expect(findButton(wrapper, '← Попереднє').attributes('disabled')).toBeDefined()
    expect(findButton(wrapper, 'Наступне →').attributes('disabled')).toBeDefined()
    expect(findButton(wrapper, 'Завершити тест').attributes('disabled')).toBeUndefined()
  })

  it('shows a failed submit with a retry', async () => {
    const wrapper = mountControls({ hasSubmitFailed: true })
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    await findButton(wrapper, 'Спробувати знову').trigger('click')
    expect(wrapper.emitted('retry')).toHaveLength(1)
  })

  it('shows the submit in progress', () => {
    expect(mountControls({ isSubmitting: true, isDisabled: true }).text()).toContain('Відправляємо…')
  })
})
