import type { ExamStemBlock } from '~/api/generated/model'

export interface ExamTaskStemProps {
  readonly blocks: ReadonlyArray<ExamStemBlock>
}
