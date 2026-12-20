import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import ExamTaskStem from './ExamTaskStem.vue'
import type { ExamTaskStemProps } from './ExamTaskStem.types'

const PROPS: ExamTaskStemProps = {
  blocks: [
    { kind: 'text', text: 'Прочитайте уривок з джерела.' },
    { kind: 'quote', text: '«Ми, гетьман…»' },
    { kind: 'image', image: { src: 'exams/nmt-2026-demo/task-04.webp', alt: 'Ілюстрація до завдання 4' } },
  ],
}

describe('ExamTaskStem', () => {
  it('renders text, a blockquote for a source and an image, in order', () => {
    const wrapper = mount(ExamTaskStem, {
      props: PROPS,
      global: { stubs: { ExamImage: { props: ['image'], template: '<img :alt="image.alt">' } } },
    })

    expect(wrapper.find('.exam-task-stem__text').text()).toBe('Прочитайте уривок з джерела.')
    expect(wrapper.find('blockquote').text()).toBe('«Ми, гетьман…»')
    expect(wrapper.find('img').attributes('alt')).toBe('Ілюстрація до завдання 4')
    expect(wrapper.element.children[2]?.tagName).toBe('IMG')
  })
})
