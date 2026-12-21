import { describe, it, expect } from 'vitest'
import {
  formatDate,
  formatDuration,
  formatSpokenDuration,
  getAttemptDurationSeconds,
  pluralize,
  toIsoDuration,
  type PluralForms,
} from './format'

const STARTED_AT = '2026-01-15T10:00:00.000Z'

describe('getAttemptDurationSeconds', () => {
  it.each([
    ['2026-01-15T10:00:00.000Z', 0],
    ['2026-01-15T10:00:59.000Z', 59],
    ['2026-01-15T10:04:12.000Z', 252],
    ['2026-01-15T10:10:00.000Z', 600],
  ])('counts whole seconds until %s', (completedAt: string, expectedSeconds: number) => {
    expect(getAttemptDurationSeconds(STARTED_AT, completedAt)).toBe(expectedSeconds)
  })

  it('floors partial seconds', () => {
    expect(getAttemptDurationSeconds(STARTED_AT, '2026-01-15T10:04:12.999Z')).toBe(252)
  })

  it('clamps a completion before the start to 0', () => {
    expect(getAttemptDurationSeconds(STARTED_AT, '2026-01-15T09:59:00.000Z')).toBe(0)
  })

  it('returns null without a start date', () => {
    expect(getAttemptDurationSeconds(undefined, STARTED_AT)).toBeNull()
  })

  it.each([
    ['not-a-date', STARTED_AT],
    [STARTED_AT, 'not-a-date'],
  ])('returns null for an invalid date (%s, %s)', (startedAt: string, completedAt: string) => {
    expect(getAttemptDurationSeconds(startedAt, completedAt)).toBeNull()
  })
})

describe('duration formatting', () => {
  it.each([
    [0, '0:00', 'PT0M0S', '0 секунд'],
    [1, '0:01', 'PT0M1S', '1 секунда'],
    [59, '0:59', 'PT0M59S', '59 секунд'],
    [60, '1:00', 'PT1M0S', '1 хвилина'],
    [122, '2:02', 'PT2M2S', '2 хвилини 2 секунди'],
    [252, '4:12', 'PT4M12S', '4 хвилини 12 секунд'],
    [321, '5:21', 'PT5M21S', '5 хвилин 21 секунда'],
    [600, '10:00', 'PT10M0S', '10 хвилин'],
  ])('%i seconds → %s, %s, "%s"', (totalSeconds: number, clock: string, isoDuration: string, spoken: string) => {
    expect(formatDuration(totalSeconds)).toBe(clock)
    expect(toIsoDuration(totalSeconds)).toBe(isoDuration)
    expect(formatSpokenDuration(totalSeconds)).toBe(spoken)
  })
})

describe('pluralize', () => {
  const YEAR_FORMS: PluralForms = { zero: 'років', one: 'рік', two: 'роки', few: 'роки', many: 'років', other: 'року' }

  it.each([
    [0, '0 років'],
    [1, '1 рік'],
    [2, '2 роки'],
    [5, '5 років'],
    [11, '11 років'],
    [12, '12 років'],
    [21, '21 рік'],
    [22, '22 роки'],
    [111, '111 років'],
  ])('%i → %s', (count, expectedText) => {
    expect(pluralize(count, YEAR_FORMS)).toBe(expectedText)
  })
})

describe('formatDate', () => {
  it('writes the date out in Ukrainian', () => {
    const formattedDate = formatDate('2026-01-15T12:00:00.000Z')
    expect(formattedDate).toContain('15 січня 2026')
  })
})
