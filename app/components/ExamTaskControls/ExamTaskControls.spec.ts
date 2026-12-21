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
  it('offers only "Далі" as the next step before the last task', async () => {
    const wrapper = mountControls()
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['Назад', 'Далі'])
    await findButton(wrapper, 'Назад').trigger('click')
    await findButton(wrapper, 'Далі').trigger('click')
    expect(wrapper.emitted('previous')).toHaveLength(1)
    expect(wrapper.emitted('next')).toHaveLength(1)
    expect(wrapper.emitted('finish')).toBeUndefined()
  })

  it('offers only "Завершити тест" as the next step on the last task', async () => {
    const wrapper = mountControls({ canGoNext: false })
    expect(wrapper.findAll('button').map((button) => button.text())).toEqual(['Назад', 'Завершити тест'])
    await findButton(wrapper, 'Завершити тест').trigger('click')
    expect(wrapper.emitted('finish')).toHaveLength(1)
    expect(wrapper.emitted('next')).toBeUndefined()
  })

  it('keeps the same primary button when the last task opens, so focus is not lost', async () => {
    const wrapper = mountControls()
    const primaryButton = findButton(wrapper, 'Далі').element
    await wrapper.setProps({ canGoNext: false })
    expect(findButton(wrapper, 'Завершити тест').element).toBe(primaryButton)
  })

  it('disables previous on the first task', () => {
    const wrapper = mountControls({ canGoBack: false })
    expect(findButton(wrapper, 'Назад').attributes('disabled')).toBeDefined()
    expect(findButton(wrapper, 'Далі').attributes('disabled')).toBeUndefined()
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
