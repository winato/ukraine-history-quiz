import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import FormField from './FormField.vue'
import type { FormFieldProps } from './FormField.types'

const DEFAULT_PROPS: FormFieldProps = {
  id: 'email',
  label: 'Email',
  type: 'email',
  placeholder: 'you@example.com',
}

const mountField = (propsOverride: Partial<FormFieldProps> = {}, modelValue = '') =>
  mount(FormField, { props: { ...DEFAULT_PROPS, ...propsOverride, modelValue } })

describe('FormField', () => {
  it('links the label to the input by id', () => {
    const wrapper = mountField()
    expect(wrapper.get('label').attributes('for')).toBe('email')
    expect(wrapper.get('input').attributes('id')).toBe('email')
    expect(wrapper.get('label').text()).toBe('Email')
  })

  it('passes the input attributes through and marks the field required', () => {
    const wrapper = mountField({ type: 'password', autocomplete: 'current-password', minlength: 8 })
    const input = wrapper.get('input')

    expect(input.attributes('type')).toBe('password')
    expect(input.attributes('autocomplete')).toBe('current-password')
    expect(input.attributes('minlength')).toBe('8')
    expect(input.attributes('placeholder')).toBe('you@example.com')
    expect(input.attributes('required')).toBeDefined()
  })

  it('defaults to a text input', () => {
    const wrapper = mountField({ type: undefined })
    expect(wrapper.get('input').attributes('type')).toBe('text')
  })

  it('shows the model value and emits updates on input', async () => {
    const wrapper = mountField({}, 'old@example.com')
    expect(wrapper.get('input').element.value).toBe('old@example.com')

    await wrapper.get('input').setValue('new@example.com')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['new@example.com'])
  })
})
