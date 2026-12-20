import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ExamImage from './ExamImage.vue'
import type { ExamImageProps } from './ExamImage.types'

const runtimeConfig = { app: { baseURL: '/' } }

vi.stubGlobal('useRuntimeConfig', () => runtimeConfig)

const PROPS: ExamImageProps = { image: { src: 'exams/nmt-2026-demo/task-01.webp', alt: 'Картосхема до завдання 1' } }

const mountImage = () => mount(ExamImage, { props: PROPS, global: { stubs: { Teleport: true } } })

describe('ExamImage', () => {
  beforeEach(() => {
    runtimeConfig.app.baseURL = '/'
  })

  it('prefixes the relative src with the app base URL', () => {
    runtimeConfig.app.baseURL = '/repo/pr-preview/pr-7/'
    const image = mountImage().find('img')
    expect(image.attributes('src')).toBe('/repo/pr-preview/pr-7/exams/nmt-2026-demo/task-01.webp')
    expect(image.attributes('alt')).toBe('Картосхема до завдання 1')
  })

  it('opens an enlarged copy on click and closes it with Esc or the close button', async () => {
    const wrapper = mountImage()
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)

    await wrapper.find('.exam-image').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(true)

    await wrapper.find('[role="dialog"]').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)

    await wrapper.find('.exam-image').trigger('click')
    await wrapper.find('.exam-image__close').trigger('click')
    expect(wrapper.find('[role="dialog"]').exists()).toBe(false)
  })
})
