import { z } from 'zod'

export const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/, 'Invalid ObjectId')
  .meta({ description: 'MongoDB ObjectId', example: '665f1c2b9a1e4b0012a3b4c5' })

// `format: date-time` already describes the value; Zod's generated regex would only bloat the spec
// and make mock generators produce strings from it instead of real dates
export const isoDateTimeSchema = z.iso
  .datetime()
  .meta({ example: '2026-01-15T10:30:00.000Z', override: { pattern: undefined } })

/** Machine-readable reason of an error: clients branch on it, never on the HTTP status alone. */
export const API_ERROR_CODES = [
  'UNAUTHORIZED',
  'VALIDATION_FAILED',
  'INVALID_CURSOR',
  'INVALID_SUBMISSION',
  'NOT_FOUND',
  'ATTEMPT_NOT_FOUND',
  'EXAM_VARIANT_NOT_FOUND',
  'SHARED_RESULT_NOT_FOUND',
  'ATTEMPT_IN_PROGRESS',
  'ATTEMPT_EXPIRED',
  'ATTEMPT_COMPLETED',
  'ACTIVE_ATTEMPT_CONFLICT',
  'ALREADY_SIGNED_IN',
  'EMAIL_TAKEN',
  'GUEST_LIMIT_REACHED',
  'NO_MISTAKES',
  'TOO_MANY_REQUESTS',
  'DATA_MISSING',
  'NO_QUESTIONS',
  'DATABASE_UNAVAILABLE',
] as const

export const apiErrorCodeSchema = z.enum(API_ERROR_CODES).meta({ id: 'ApiErrorCode' })

export type ApiErrorCode = z.infer<typeof apiErrorCodeSchema>

/**
 * Body of every error response; mirrors what h3 `createError` serializes. The code sits in `data` because
 * h3 / Nitro drop any other top-level field from the error body.
 */
export const errorResponseSchema = z
  .object({
    statusCode: z.number().int(),
    statusMessage: z.string().optional(),
    message: z.string(),
    data: z.object({
      code: apiErrorCodeSchema,
      issues: z.unknown().optional().meta({ description: 'Every validation issue (flattened Zod error), for `VALIDATION_FAILED`' }),
    }),
  })
  .meta({ id: 'ErrorResponse' })

export type ErrorResponse = z.infer<typeof errorResponseSchema>
