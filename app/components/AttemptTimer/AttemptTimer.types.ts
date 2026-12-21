export interface AttemptTimerProps {
  /** Whole seconds left; 0 means time is up. */
  readonly remainingSeconds: number
}

/** `normal` ≥ 3:00, `warning` < 3:00, `danger` < 1:00, `critical` ≤ 0:10. */
export type AttemptTimerState = 'normal' | 'warning' | 'danger' | 'critical'
