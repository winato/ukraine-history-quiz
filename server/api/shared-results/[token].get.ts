import { sharedResultParamsSchema, type SharedResult } from '#shared/contract/tests'
import { apiError } from '~~/server/utils/api-errors'
import { parseRouterParams } from '~~/server/utils/contract'
import { connectToDatabase } from '~~/server/utils/db'
import { loadAnswerDetails, SHARED_RESULT_FIELDS, type SharedResultRecord } from '~~/server/utils/quiz-attempts'
import { toSharedResult } from '~~/server/utils/quiz-mappers'
import { TestAttempt } from '~~/server/models/TestAttempt'

// Public: the token is the only thing checked, so nobody has to be signed in
export default defineEventHandler(async (event): Promise<SharedResult> => {
  const { token } = parseRouterParams(event, sharedResultParamsSchema, 'Invalid share token')

  await connectToDatabase()

  const attempt = await TestAttempt.findOne({ shareToken: token })
    .select([...SHARED_RESULT_FIELDS])
    .lean<SharedResultRecord>()

  if (!attempt) throw apiError('SHARED_RESULT_NOT_FOUND')

  return toSharedResult(attempt, await loadAnswerDetails(attempt.answers))
})
