import { describe, expect, it } from 'vitest'
import { toMistakesHint } from './mistakes'

describe('toMistakesHint', () => {
  it('says so when the count failed to load', () => {
    expect(toMistakesHint({ hasLoadFailed: true })).toBe('Не вдалося завантажити помилки')
  })

  it('explains an empty list', () => {
    expect(toMistakesHint({ mistakeCount: 0, hasLoadFailed: false })).toBe(
      "Тут з'являться питання, на які ви відповіли неправильно",
    )
  })

  it.each([undefined, 3])('gives no hint for a count of %j', (mistakeCount: number | undefined) => {
    expect(toMistakesHint({ mistakeCount, hasLoadFailed: false })).toBeUndefined()
  })
})
