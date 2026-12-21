import type { ExamTask } from '~/api/generated/model'

type ExamTaskOf<Type extends ExamTask['type']> = Extract<ExamTask, { type: Type }>

/** Stands in for `ExamImage`, which needs Nuxt's runtime config. */
export const EXAM_IMAGE_STUB = { props: ['image'], template: '<img :alt="image.alt">' }

const STEM: ExamTask['stem'] = [{ kind: 'text', text: 'Умова завдання' }]

// One task of each type as the client gets them, without the key; spread one to change its number or add an answer
export const SINGLE_TASK: ExamTaskOf<'single'> = {
  number: 1,
  type: 'single',
  stem: STEM,
  maxPoints: 1,
  options: [{ text: 'снем.' }, { text: 'погост.' }, { text: 'закуп.' }, { text: 'полюддя.' }],
}

export const MATCHING_TASK: ExamTaskOf<'matching'> = {
  number: 21,
  type: 'matching',
  stem: STEM,
  maxPoints: 4,
  items: ['Пункт 1', 'Пункт 2', 'Пункт 3', 'Пункт 4'],
  options: ['Варіант А', 'Варіант Б', 'Варіант В', 'Варіант Г', 'Варіант Д'],
}

export const ORDERING_TASK: ExamTaskOf<'ordering'> = {
  number: 25,
  type: 'ordering',
  stem: STEM,
  maxPoints: 3,
  events: [{ text: 'Подія А' }, { text: 'Подія Б' }, { text: 'Подія В' }, { text: 'Подія Г' }],
}

export const MULTIPLE_TASK: ExamTaskOf<'multiple'> = {
  number: 28,
  type: 'multiple',
  stem: STEM,
  maxPoints: 3,
  options: ['1', '2', '3', '4', '5', '6', '7'].map((optionNumber) => `Варіант ${optionNumber}`),
}
