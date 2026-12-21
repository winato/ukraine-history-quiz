import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import OptionLetter from './OptionLetter.vue'

describe('OptionLetter', () => {
  it('shows the letter, neutral and medium by default', () => {
    const wrapper = mount(OptionLetter, { props: { letter: 'Б' } })

    expect(wrapper.text()).toBe('Б')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['option-letter--neutral', 'option-letter--md']))
  })

  it.each(['selected', 'correct', 'wrong'] as const)('marks the %s state', (state) => {
    const wrapper = mount(OptionLetter, { props: { letter: 'А', size: 'sm', state } })

    expect(wrapper.classes()).toEqual(expect.arrayContaining([`option-letter--${state}`, 'option-letter--sm']))
  })
})
