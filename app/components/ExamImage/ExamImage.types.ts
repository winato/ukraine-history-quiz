import type { ExamImage } from '~/api/generated/model'

export interface ExamImageProps {
  readonly image: ExamImage
  /** Smaller frame for option images in a grid. */
  readonly isCompact?: boolean
}
