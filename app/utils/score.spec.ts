import { describe, expect, it } from 'vitest'
import { toScoreLevel } from './score'

describe('toScoreLevel', () => {
  it.each([
    [100, 'high'],
    [80, 'high'],
    [79, 'mid'],
    [50, 'mid'],
    [49, 'low'],
    [0, 'low'],
  ] as const)('maps %i%% to %s', (percentage, expectedLevel) => {
    expect(toScoreLevel(percentage)).toBe(expectedLevel)
  })
})
