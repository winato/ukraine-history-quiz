import { mount } from '@vue/test-utils'
import { describe, it, expect } from 'vitest'
import ConfirmDialog from './ConfirmDialog.vue'
import type { ConfirmDialogProps } from './ConfirmDialog.types'

const DEFAULT_PROPS: ConfirmDialogProps = {
  isOpen: true,
  title: 'Видалити результат?',
  message: 'Результат буде видалено назавжди.',
  confirmLabel: 'Видалити',
}

const mountDialog = (propsOverride: Partial<ConfirmDialogProps> = {}) =>
  mount(ConfirmDialog, {
    props: { ...DEFAULT_PROPS, ...propsOverride },
    global: { stubs: { Teleport: true } },
  })

describe('ConfirmDialog', () => {
  it('renders nothing when closed', () => {
    const wrapper = mountDialog({ isOpen: false })
    expect(wrapper.find('.confirm-dialog').exists()).toBe(false)
  })

  it('renders the title, message and labels when open', () => {
    const wrapper = mountDialog()
    expect(wrapper.find('[role="alertdialog"]').exists()).toBe(true)
    expect(wrapper.find('.confirm-dialog__title').text()).toBe('Видалити результат?')
    expect(wrapper.find('.confirm-dialog__message').text()).toBe('Результат буде видалено назавжди.')
    expect(wrapper.find('.confirm-dialog__btn--danger').text()).toBe('Видалити')
    expect(wrapper.find('.confirm-dialog__btn--cancel').text()).toBe('Скасувати')
  })

  it('emits confirm when the confirm button is clicked', async () => {
    const wrapper = mountDialog()
    await wrapper.find('.confirm-dialog__btn--danger').trigger('click')
    expect(wrapper.emitted('confirm')).toHaveLength(1)
  })

  it('emits cancel from the cancel button, the backdrop and Esc', async () => {
    const wrapper = mountDialog()
    await wrapper.find('.confirm-dialog__btn--cancel').trigger('click')
    await wrapper.find('.confirm-dialog').trigger('click')
    await wrapper.find('.confirm-dialog').trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('cancel')).toHaveLength(3)
  })

  it('does not emit cancel when clicking inside the panel', async () => {
    const wrapper = mountDialog()
    await wrapper.find('.confirm-dialog__panel').trigger('click')
    expect(wrapper.emitted('cancel')).toBeUndefined()
  })

  it('disables both buttons and ignores cancel while pending', async () => {
    const wrapper = mountDialog({ isPending: true })
    expect(wrapper.find('.confirm-dialog__btn--danger').attributes('disabled')).toBeDefined()
    expect(wrapper.find('.confirm-dialog__btn--cancel').attributes('disabled')).toBeDefined()
    await wrapper.find('.confirm-dialog').trigger('keydown', { key: 'Escape' })
    expect(wrapper.emitted('cancel')).toBeUndefined()
  })

  it('shows the error message when provided', () => {
    const wrapper = mountDialog({ errorMessage: 'Не вдалося видалити' })
    expect(wrapper.find('.confirm-dialog__error').text()).toBe('Не вдалося видалити')
  })
})
