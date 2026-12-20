import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ActiveAttemptChoice from './ActiveAttemptChoice.vue'
import type { ActiveAttemptChoiceProps } from './ActiveAttemptChoice.types'

const mountChoice = (props: ActiveAttemptChoiceProps) => mount(ActiveAttemptChoice, { props })

const findButton = (wrapper: ReturnType<typeof mountChoice>, label: string) => {
  const button = wrapper.findAll('button').find((candidate) => candidate.text() === label)
  if (!button) throw new Error(`No button "${label}"`)
  return button
}

describe('ActiveAttemptChoice', () => {
  it.each([
    ['random', 'У вас є незавершений тест'],
    ['mistakes', 'У вас є незавершена робота над помилками'],
  ] as const)('names the active %s attempt', (activeMode, expectedTitle) => {
    const wrapper = mountChoice({ activeMode, isPending: false })
    const title = wrapper.find('h2')
    expect(title.text()).toBe(expectedTitle)
    expect(wrapper.find('section').attributes('aria-labelledby')).toBe(title.attributes('id'))
  })

  it('uses a given title instead of the mode\'s', () => {
    const wrapper = mountChoice({ activeMode: 'random', title: 'У вас є незавершений повний тест', isPending: false })
    expect(wrapper.find('h2').text()).toBe('У вас є незавершений повний тест')
  })

  it('emits the chosen action', async () => {
    const wrapper = mountChoice({ activeMode: 'random', isPending: false })
    await findButton(wrapper, 'Продовжити незавершений').trigger('click')
    await findButton(wrapper, 'Завершити й почати новий').trigger('click')
    expect(wrapper.emitted('continueActive')).toHaveLength(1)
    expect(wrapper.emitted('finishActive')).toHaveLength(1)
  })

  it('disables both actions while a request is pending', () => {
    const wrapper = mountChoice({ activeMode: 'random', isPending: true })
    expect(wrapper.findAll('button').every((button) => button.attributes('disabled') !== undefined)).toBe(true)
  })
})
