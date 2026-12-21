export interface AppHeaderProps {
  /** Where the back link leads; without it there is no link (e.g. for guests). Ignored with a `left` slot. */
  readonly backTo?: string
  /** Text of the back link, without the arrow. */
  readonly backLabel?: string
  /** No background and border, for a page with its own backdrop behind the header. */
  readonly isTransparent?: boolean
}
