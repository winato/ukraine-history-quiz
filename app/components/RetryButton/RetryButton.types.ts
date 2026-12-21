import type { AppButtonProps } from '~/components/AppButton/AppButton.types'

export interface RetryButtonProps {
  /** `danger` by default, as it usually sits in an error message. */
  readonly variant?: AppButtonProps['variant']
}
