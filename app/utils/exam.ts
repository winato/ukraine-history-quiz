import type { ExamAnswer, ExamTask, ExamTaskType } from '~/api/generated/model'

/** Option letters as printed in НМТ papers (Ґ is never used). */
export const EXAM_OPTION_LETTERS: ReadonlyArray<string> = ['А', 'Б', 'В', 'Г', 'Д']

/** Matching items and ordering positions: four slots each. */
export const EXAM_SLOT_COUNT = 4

/** Tasks 28–30: three of the seven options. */
export const EXAM_MULTIPLE_MARK_COUNT = 3

export const EXAM_SECTION_TITLES: Readonly<Record<ExamTaskType, string>> = {
  single: 'Одна правильна відповідь',
  matching: 'Встановлення відповідності',
  ordering: 'Встановлення послідовності',
  multiple: 'Три правильні відповіді',
}

/** `answered`: every slot filled; `partial`: some; `empty`: none (or no answer at all). */
export type ExamAnswerState = 'answered' | 'partial' | 'empty'

export interface ExamSection {
  readonly type: ExamTaskType
  readonly firstTaskNumber: number
  readonly lastTaskNumber: number
  readonly taskNumbers: ReadonlyArray<number>
}

const toSlotsState = (filledCount: number, slotCount: number): ExamAnswerState => {
  if (filledCount === 0) return 'empty'
  return filledCount >= slotCount ? 'answered' : 'partial'
}

const countFilledSlots = (slots: ReadonlyArray<number | null>): number =>
  slots.filter((slot) => slot !== null).length

export const getExamAnswerState = (answer: ExamAnswer | undefined): ExamAnswerState => {
  if (answer === undefined) return 'empty'
  if (answer.type === 'single') return answer.optionIndex === null ? 'empty' : 'answered'
  if (answer.type === 'matching') return toSlotsState(countFilledSlots(answer.optionIndexes), EXAM_SLOT_COUNT)
  if (answer.type === 'ordering') return toSlotsState(countFilledSlots(answer.eventIndexes), EXAM_SLOT_COUNT)
  return toSlotsState(answer.markedOptionIndexes.length, EXAM_MULTIPLE_MARK_COUNT)
}

const emptySlots = (): Array<number | null> => Array.from({ length: EXAM_SLOT_COUNT }, () => null)

/** The answer a task starts from: nothing picked. */
export const createEmptyExamAnswer = (task: ExamTask): ExamAnswer => {
  const taskNumber = task.number
  if (task.type === 'single') return { taskNumber, type: 'single', optionIndex: null }
  if (task.type === 'matching') return { taskNumber, type: 'matching', optionIndexes: emptySlots() }
  if (task.type === 'ordering') return { taskNumber, type: 'ordering', eventIndexes: emptySlots() }
  return { taskNumber, type: 'multiple', markedOptionIndexes: [] }
}

/** Runs of same-type tasks, in task order: 1–20, 21–24, 25–27, 28–30 in every НМТ variant. */
export const groupExamSections = (tasks: ReadonlyArray<Pick<ExamTask, 'number' | 'type'>>): Array<ExamSection> =>
  tasks.reduce<Array<ExamSection>>((sections, task) => {
    const currentSection = sections.at(-1)
    if (currentSection?.type !== task.type) {
      return [...sections, { type: task.type, firstTaskNumber: task.number, lastTaskNumber: task.number, taskNumbers: [task.number] }]
    }
    return [
      ...sections.slice(0, -1),
      { ...currentSection, lastTaskNumber: task.number, taskNumbers: [...currentSection.taskNumbers, task.number] },
    ]
  }, [])

/** Image `src` is relative to the app, so previews under a sub-path (`/repo/pr-preview/…/`) keep working. */
export const toExamImageUrl = (baseUrl: string, imageSrc: string): string =>
  `${baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`}${imageSrc}`

export const toOptionLetter = (optionIndex: number | null): string =>
  optionIndex === null ? '—' : (EXAM_OPTION_LETTERS[optionIndex] ?? '?')

/** `1–Г, 2–А, 3–—, 4–Б`: one pair per slot, as on the answer sheet. */
export const formatSlotLetters = (slots: ReadonlyArray<number | null>): string =>
  slots.map((slot, slotIndex) => `${slotIndex + 1}–${toOptionLetter(slot)}`).join(', ')

/** `2, 4, 7`: the 1-based numbers of marked options; `—` when nothing is marked. */
export const formatOptionNumbers = (optionIndexes: ReadonlyArray<number>): string =>
  optionIndexes.length === 0
    ? '—'
    : optionIndexes
        .toSorted((first, second) => first - second)
        .map((optionIndex) => String(optionIndex + 1))
        .join(', ')

/** `5 балів`, `1 бал`, `3 бали`: Ukrainian plural of «бал». */
export const formatPoints = (points: number): string => {
  const lastDigit = points % 10
  const lastTwoDigits = points % 100
  const isTeen = lastTwoDigits >= 11 && lastTwoDigits <= 14
  if (lastDigit === 1 && !isTeen) return `${points} бал`
  if (lastDigit >= 2 && lastDigit <= 4 && !isTeen) return `${points} бали`
  return `${points} балів`
}
