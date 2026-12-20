export const formatDate = (isoString: string): string =>
  new Intl.DateTimeFormat('uk-UA', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(isoString))

/** Color band of a score: `high` from 80%, `mid` from 50%, otherwise `low`. */
export type ScoreLevel = 'high' | 'mid' | 'low'

const HIGH_SCORE_MIN_PERCENTAGE = 80
const MID_SCORE_MIN_PERCENTAGE = 50

/** `85` → `high`, `50` → `mid`, `49` → `low`. */
export const toScoreLevel = (percentage: number): ScoreLevel => {
  if (percentage >= HIGH_SCORE_MIN_PERCENTAGE) return 'high'
  if (percentage >= MID_SCORE_MIN_PERCENTAGE) return 'mid'
  return 'low'
}

const MILLISECONDS_PER_SECOND = 1000
const SECONDS_PER_MINUTE = 60

const UKRAINIAN_PLURAL_RULES = new Intl.PluralRules('uk-UA')

const MINUTE_FORMS: Record<Intl.LDMLPluralRule, string> = {
  zero: 'хвилин',
  one: 'хвилина',
  two: 'хвилини',
  few: 'хвилини',
  many: 'хвилин',
  other: 'хвилини',
}

const SECOND_FORMS: Record<Intl.LDMLPluralRule, string> = {
  zero: 'секунд',
  one: 'секунда',
  two: 'секунди',
  few: 'секунди',
  many: 'секунд',
  other: 'секунди',
}

const splitMinutesAndSeconds = (totalSeconds: number): { readonly minutes: number; readonly seconds: number } => ({
  minutes: Math.floor(totalSeconds / SECONDS_PER_MINUTE),
  seconds: totalSeconds % SECONDS_PER_MINUTE,
})

const pluralizeUnit = (count: number, forms: Record<Intl.LDMLPluralRule, string>): string =>
  `${count} ${forms[UKRAINIAN_PLURAL_RULES.select(count)]}`

/**
 * Whole seconds between the start and the end of an attempt; `null` when the start is unknown
 * (legacy attempts) or either date doesn't parse. Clock skew can't make it negative.
 */
export const getAttemptDurationSeconds = (startedAt: string | undefined, completedAt: string): number | null => {
  if (!startedAt) return null
  const startedAtMilliseconds = Date.parse(startedAt)
  const completedAtMilliseconds = Date.parse(completedAt)
  if (Number.isNaN(startedAtMilliseconds) || Number.isNaN(completedAtMilliseconds)) return null
  return Math.max(0, Math.floor((completedAtMilliseconds - startedAtMilliseconds) / MILLISECONDS_PER_SECOND))
}

/** `252` → `4:12`. */
export const formatDuration = (totalSeconds: number): string => {
  const { minutes, seconds } = splitMinutesAndSeconds(totalSeconds)
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/** `252` → `PT4M12S`, for `<time datetime>`. */
export const toIsoDuration = (totalSeconds: number): string => {
  const { minutes, seconds } = splitMinutesAndSeconds(totalSeconds)
  return `PT${minutes}M${seconds}S`
}

/** `252` → `4 хвилини 12 секунд`, for screen readers; zero units are left out, except a zero total. */
export const formatSpokenDuration = (totalSeconds: number): string => {
  const { minutes, seconds } = splitMinutesAndSeconds(totalSeconds)
  const spokenParts = [
    minutes > 0 ? pluralizeUnit(minutes, MINUTE_FORMS) : null,
    seconds > 0 || minutes === 0 ? pluralizeUnit(seconds, SECOND_FORMS) : null,
  ]
  return spokenParts.filter((spokenPart): spokenPart is string => spokenPart !== null).join(' ')
}
