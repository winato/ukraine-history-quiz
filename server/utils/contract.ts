import { z } from 'zod'
import type { H3Event } from 'h3'
import { apiError } from '~~/server/utils/api-errors'

const validationError = (statusMessage: string, validationFailure: z.ZodError): Error =>
  apiError('VALIDATION_FAILED', {
    statusMessage,
    // The first issue is user-facing (e.g. shown on the registration form); `data.issues` keeps all of them
    message: validationFailure.issues[0]?.message ?? statusMessage,
    issues: z.flattenError(validationFailure),
  })

/** Reads the JSON body and validates it against a contract schema, responding 400 on mismatch. */
export const parseRequestBody = async <Schema extends z.ZodType>(
  event: H3Event,
  schema: Schema,
): Promise<z.output<Schema>> => {
  const parsedBody = schema.safeParse(await readBody(event))
  if (!parsedBody.success) throw validationError('Invalid request body', parsedBody.error)
  return parsedBody.data
}

/** Validates route params (e.g. `/api/tests/:id`) against a contract schema, responding 400 on mismatch. */
export const parseRouterParams = <Schema extends z.ZodType>(
  event: H3Event,
  schema: Schema,
  statusMessage: string,
): z.output<Schema> => {
  const parsedParams = schema.safeParse(getRouterParams(event))
  if (!parsedParams.success) throw validationError(statusMessage, parsedParams.error)
  return parsedParams.data
}

/** Validates the query string against a contract schema, responding 400 on mismatch. */
export const parseRequestQuery = <Schema extends z.ZodType>(
  event: H3Event,
  schema: Schema,
  statusMessage: string,
): z.output<Schema> => {
  const parsedQuery = schema.safeParse(getQuery(event))
  if (!parsedQuery.success) throw validationError(statusMessage, parsedQuery.error)
  return parsedQuery.data
}
