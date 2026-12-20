import type { FinishReason } from '~/api/generated/model'

export interface AttemptFinishInfoProps {
  readonly finishReason: FinishReason
  /** Missing on legacy attempts: then nothing is shown for a submitted attempt. */
  readonly startedAt?: string
  readonly completedAt: string
}

export interface AttemptDurationDisplay {
  /** `4:12` */
  readonly clock: string
  /** `PT4M12S` */
  readonly isoDuration: string
  /** `4 хвилини 12 секунд` */
  readonly spoken: string
}
