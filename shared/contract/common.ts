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

/** Body of every error response; mirrors what h3 `createError` serializes. */
export const errorResponseSchema = z
  .object({
    statusCode: z.number().int(),
    statusMessage: z.string().optional(),
    message: z.string(),
    data: z.unknown().optional(),
  })
  .meta({ id: 'ErrorResponse' })

export type ErrorResponse = z.infer<typeof errorResponseSchema>
