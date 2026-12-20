import type {
  ExamChoice,
  ExamImage,
  ExamImageBlock,
  ExamQuoteBlock,
  ExamTextBlock,
} from './exam-data.types'

/** Option letters as printed in НМТ papers (Ґ is never used). */
export const EXAM_OPTION_LETTERS: ReadonlyArray<string> = ['А', 'Б', 'В', 'Г', 'Д']

const IMAGE_OPTION_SUFFIXES: ReadonlyArray<string> = ['a', 'b', 'c', 'd']

const toOptionIndex = (letter: string): number => {
  const optionIndex = EXAM_OPTION_LETTERS.indexOf(letter)
  if (optionIndex === -1) throw new Error(`Unknown option letter "${letter}"`)
  return optionIndex
}

// Keys are written exactly as on the PDF's answer page, so each data file can be checked against it by eye

/** `'В'` → 2 */
export const keyLetter = (letter: string): number => toOptionIndex(letter)

/** `'ВАБГ'` → [2, 0, 1, 3]: matching (item → option) and ordering (position → event) keys. */
export const keyLetters = (letters: string): Array<number> => [...letters].map(toOptionIndex)

/** `'124'` → [0, 1, 3]: the 1-based digits of a three-of-seven key. */
export const keyDigits = (digits: string): Array<number> => [...digits].map((digit) => Number(digit) - 1)

export const text = (value: string): ExamTextBlock => ({ kind: 'text', text: value })

export const quote = (value: string): ExamQuoteBlock => ({ kind: 'quote', text: value })

export const createImageFactory =
  (variantSlug: string) =>
  (fileName: string, alt: string): ExamImage => ({ src: `exams/${variantSlug}/${fileName}.webp`, alt })

type ImageFactory = ReturnType<typeof createImageFactory>

export const imageBlock = (image: ExamImage): ExamImageBlock => ({ kind: 'image', image })

const padTaskNumber = (taskNumber: number): string => String(taskNumber).padStart(2, '0')

/** The task's own stimulus image: `task-NN.webp`. */
export const taskImage = (image: ImageFactory, taskNumber: number, alt: string): ExamImageBlock =>
  imageBlock(image(`task-${padTaskNumber(taskNumber)}`, alt))

/** Four image options `task-NN-a…d.webp`, optionally with the caption printed under each. */
export const imageChoices = (
  image: ImageFactory,
  taskNumber: number,
  noun: string,
  captions: ReadonlyArray<string | undefined> = [],
): Array<ExamChoice> =>
  IMAGE_OPTION_SUFFIXES.map((suffix, optionIndex) => {
    const caption = captions[optionIndex]
    const choiceImage = image(`task-${padTaskNumber(taskNumber)}-${suffix}`, `${noun} ${EXAM_OPTION_LETTERS[optionIndex]}`)
    return caption === undefined ? { image: choiceImage } : { image: choiceImage, text: caption }
  })

export const textChoices = (...texts: ReadonlyArray<string>): Array<ExamChoice> =>
  texts.map((choiceText) => ({ text: choiceText }))
