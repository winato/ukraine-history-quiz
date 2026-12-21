import type { AttemptNavProps } from '~/types/attempt-nav'

export type ExamTaskControlsProps = AttemptNavProps

export type ExamTaskControlsEmits = {
  previous: []
  next: []
  finish: []
  retry: []
}
