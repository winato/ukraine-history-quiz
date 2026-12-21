import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ActiveAttemptChoice from './ActiveAttemptChoice.vue'
import type { ActiveAttemptChoiceProps } from './ActiveAttemptChoice.types'

const TITLE = 'У вас є незавершений тест'

const mountChoice = (props: ActiveAttemptChoiceProps) => mount(ActiveAttemptChoice, { props })

const findButton = (wrapper: ReturnType<typeof mountChoice>, label: string) => {
  const button = wrapper.findAll('button').find((candidate) => candidate.text() === label)
  if (!button) throw new Error(`No button "${label}"`)
  return button
}

describe('ActiveAttemptChoice', () => {
  it('labels the section with the given title', () => {
    const wrapper = mountChoice({ title: TITLE, isPending: false })
    const title = wrapper.find('h2')
    expect(title.text()).toBe(TITLE)
    expect(wrapper.find('section').attributes('aria-labelledby')).toBe(title.attributes('id'))
  })

  it('emits the chosen action', async () => {
    const wrapper = mountChoice({ title: TITLE, isPending: false })
    await findButton(wrapper, 'Продовжити незавершений').trigger('click')
    await findButton(wrapper, 'Завершити й почати новий').trigger('click')
    expect(wrapper.emitted('continueActive')).toHaveLength(1)
    expect(wrapper.emitted('finishActive')).toHaveLength(1)
  })

  it('disables both actions while a request is pending', () => {
    const wrapper = mountChoice({ title: TITLE, isPending: true })
    expect(wrapper.findAll('button').every((button) => button.attributes('disabled') !== undefined)).toBe(true)
  })
})
