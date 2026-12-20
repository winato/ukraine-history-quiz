export interface MistakesPracticeButtonProps {
  /** `undefined` while the count is loading or after it failed to load. */
  readonly mistakeCount?: number
  readonly hasLoadFailed: boolean
}
