import type { ApiErrorCode } from '#shared/contract/common'

interface ApiErrorDefinition {
  readonly statusCode: number
  readonly statusMessage: string
  /** User-facing text the client may show; without it h3 falls back to `statusMessage`. */
  readonly message?: string
}

export interface ApiErrorOverrides {
  readonly statusMessage?: string
  readonly message?: string
  /** Validation issues, sent as `data.issues`. */
  readonly issues?: unknown
  readonly cause?: unknown
}

const API_ERRORS = {
  UNAUTHORIZED: { statusCode: 401, statusMessage: 'Unauthorized' },
  VALIDATION_FAILED: { statusCode: 400, statusMessage: 'Invalid request' },
  INVALID_CURSOR: { statusCode: 400, statusMessage: 'Invalid cursor' },
  INVALID_SUBMISSION: { statusCode: 400, statusMessage: 'Invalid submission' },
  NOT_FOUND: { statusCode: 404, statusMessage: 'Not Found' },
  ATTEMPT_NOT_FOUND: { statusCode: 404, statusMessage: 'Test attempt not found' },
  EXAM_VARIANT_NOT_FOUND: { statusCode: 404, statusMessage: 'Exam variant not found' },
  SHARED_RESULT_NOT_FOUND: { statusCode: 404, statusMessage: 'Shared result not found' },
  ATTEMPT_IN_PROGRESS: { statusCode: 409, statusMessage: 'Test attempt in progress' },
  ATTEMPT_EXPIRED: { statusCode: 409, statusMessage: 'Attempt expired' },
  ATTEMPT_COMPLETED: { statusCode: 409, statusMessage: 'Attempt already completed' },
  ACTIVE_ATTEMPT_CONFLICT: {
    statusCode: 409,
    statusMessage: 'Another attempt in progress',
    message: 'Є незавершений тест',
  },
  ALREADY_SIGNED_IN: { statusCode: 409, statusMessage: 'Already signed in' },
  // `message`: the registration form shows it to the user
  EMAIL_TAKEN: { statusCode: 409, statusMessage: 'Email already registered', message: 'Email already registered' },
  // `message`: the quiz page shows it next to the registration prompt
  GUEST_LIMIT_REACHED: {
    statusCode: 403,
    statusMessage: 'Guest attempt limit reached',
    message: 'Зареєструйтесь, щоб продовжити',
  },
  NO_MISTAKES: { statusCode: 422, statusMessage: 'No mistakes to practice', message: 'Помилок немає' },
  TOO_MANY_REQUESTS: {
    statusCode: 429,
    statusMessage: 'Too many guest sessions',
    message: 'Забагато спроб. Спробуйте пізніше або зареєструйтесь',
  },
  DATA_MISSING: { statusCode: 500, statusMessage: 'Test attempt data missing' },
  NO_QUESTIONS: { statusCode: 503, statusMessage: 'No questions available' },
  DATABASE_UNAVAILABLE: { statusCode: 503, statusMessage: 'Database unavailable' },
} as const satisfies Record<ApiErrorCode, ApiErrorDefinition>

/**
 * The h3 error for `code`, with `data.code` set so clients can tell errors apart beyond the status
 * (409, for one, means several things). Every error our handlers throw goes through here.
 */
export const apiError = (code: ApiErrorCode, overrides: ApiErrorOverrides = {}): Error => {
  const definition: ApiErrorDefinition = API_ERRORS[code]
  const { issues, cause } = overrides
  const message = overrides.message ?? definition.message

  return createError({
    statusCode: definition.statusCode,
    statusMessage: overrides.statusMessage ?? definition.statusMessage,
    ...(message === undefined ? {} : { message }),
    data: issues === undefined ? { code } : { code, issues },
    ...(cause === undefined ? {} : { cause }),
  })
}
