import { examAttemptIdParamsSchema } from '#shared/contract/exams'
import { parseRouterParams } from '~~/server/utils/contract'
import { defineExamAttemptHandler } from '~~/server/utils/exam-attempt-handler'
import { examAttemptNotFound } from '~~/server/utils/exam-attempts'
import { ExamAttempt } from '~~/server/models/ExamAttempt'

// Also deletes an in-progress attempt: that is how a user abandons it
export default defineExamAttemptHandler(async (event, { userId }): Promise<null> => {
  const { id: attemptId } = parseRouterParams(event, examAttemptIdParamsSchema, 'Invalid attempt ID')

  // Scoped to the user, so another user's attempt is a 404 and its existence isn't revealed
  const { deletedCount } = await ExamAttempt.deleteOne({ _id: attemptId, userId })
  if (deletedCount === 0) throw examAttemptNotFound()

  setResponseStatus(event, 204)
  return null
})
