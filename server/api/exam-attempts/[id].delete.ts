import { examAttemptIdParamsSchema } from '#shared/contract/exams'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { parseRouterParams } from '~~/server/utils/contract'
import { examAttemptNotFound, finalizeExpiredExamAttempts } from '~~/server/utils/exam-attempts'
import { ExamAttempt } from '~~/server/models/ExamAttempt'

// Also deletes an in-progress attempt: that is how a user abandons it
export default defineAttemptHandler(async (event, { owner }): Promise<null> => {
  const { id: attemptId } = parseRouterParams(event, examAttemptIdParamsSchema, 'Invalid attempt ID')

  // Scoped to the user, so another user's attempt is a 404 and its existence isn't revealed
  const { deletedCount } = await ExamAttempt.deleteOne({ _id: attemptId, userId: owner.userId })
  if (deletedCount === 0) throw examAttemptNotFound()

  setResponseStatus(event, 204)
  return null
}, { finalize: finalizeExpiredExamAttempts })
