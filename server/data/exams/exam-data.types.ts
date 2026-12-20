/**
 * Source data of the full НМТ exams (УЦОЯО demo variants), as transcribed from the published PDFs.
 * Answer keys live here and never reach the client before the attempt is graded.
 */

export type ExamTaskType = 'single' | 'matching' | 'ordering' | 'multiple'

/** `src` is relative to the app's base URL: the client prefixes it, so sub-path deployments keep working. */
export interface ExamImage {
  readonly src: string
  // Neutral on purpose ("Варіант А"): a descriptive alt could give the answer away
  readonly alt: string
}

export interface ExamTextBlock {
  readonly kind: 'text'
  readonly text: string
}

/** A quoted historical source, shown as a blockquote. */
export interface ExamQuoteBlock {
  readonly kind: 'quote'
  readonly text: string
}

export interface ExamImageBlock {
  readonly kind: 'image'
  readonly image: ExamImage
}

export type ExamStemBlock = ExamTextBlock | ExamQuoteBlock | ExamImageBlock

/** An option or event: text, an image, or an image with its caption. */
export interface ExamChoice {
  readonly text?: string
  readonly image?: ExamImage
}

interface ExamTaskBase {
  readonly number: number
  readonly stem: ReadonlyArray<ExamStemBlock>
}

/** Tasks 1–20: four options А–Г, one correct. */
export interface SingleChoiceTask extends ExamTaskBase {
  readonly type: 'single'
  readonly options: ReadonlyArray<ExamChoice>
  readonly answer: number
}

/** Tasks 21–24: items 1–4, each matched with one of the options А–Д. `answer[item]` = option index. */
export interface MatchingTask extends ExamTaskBase {
  readonly type: 'matching'
  readonly items: ReadonlyArray<string>
  readonly options: ReadonlyArray<string>
  readonly answer: ReadonlyArray<number>
}

/** Tasks 25–27: events А–Г put in chronological order. `answer[position]` = event index. */
export interface OrderingTask extends ExamTaskBase {
  readonly type: 'ordering'
  readonly events: ReadonlyArray<ExamChoice>
  readonly answer: ReadonlyArray<number>
}

/** Tasks 28–30: seven options, exactly three correct. `answer` = their indexes, ascending. */
export interface MultipleChoiceTask extends ExamTaskBase {
  readonly type: 'multiple'
  readonly options: ReadonlyArray<string>
  readonly answer: ReadonlyArray<number>
}

export type ExamTask = SingleChoiceTask | MatchingTask | OrderingTask | MultipleChoiceTask

export interface ExamVariantData {
  readonly slug: string
  readonly title: string
  readonly year: number
  readonly source: string
  readonly tasks: ReadonlyArray<ExamTask>
}
