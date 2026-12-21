/** `secondary`: blue outline; `neutral`: grey outline; `success`: green, for finishing a quiz. */
export type AppButtonVariant = 'primary' | 'secondary' | 'neutral' | 'danger' | 'success'

export type AppButtonSize = 'sm' | 'md' | 'lg'

export interface AppButtonProps {
  /** `primary` by default. */
  readonly variant?: AppButtonVariant
  /** `md` by default. */
  readonly size?: AppButtonSize
  /** Makes it a link, unless it is disabled: a link can't be. */
  readonly to?: string
  readonly isDisabled?: boolean
  /** `button` by default, so it never submits a form by accident. */
  readonly type?: 'button' | 'submit'
}
