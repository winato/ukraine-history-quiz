export interface MistakesHintInput {
  /** `undefined` while the count is loading or after it failed to load. */
  readonly mistakeCount?: number
  readonly hasLoadFailed: boolean
}

/** Why mistakes practice can't be started; `undefined` when it can or while the count is loading. */
export const toMistakesHint = ({ mistakeCount, hasLoadFailed }: MistakesHintInput): string | undefined => {
  if (hasLoadFailed) return 'Не вдалося завантажити помилки'
  if (mistakeCount === 0) return "Тут з'являться питання, на які ви відповіли неправильно"
  return undefined
}
