export interface ModeCardProps {
  readonly title: string
  readonly description: string
  /** Short facts under the description, e.g. `30 завдань`, `60 хв`. */
  readonly facts: ReadonlyArray<string>
  readonly ctaLabel: string
  readonly to: string
  /** Path under `public/`, without the leading slash; prefixed with `app.baseURL`. The image is decorative. */
  readonly imageSrc: string
  /** A disabled card is not a link; `hint` then says why. */
  readonly isDisabled?: boolean
  readonly hint?: string
}
