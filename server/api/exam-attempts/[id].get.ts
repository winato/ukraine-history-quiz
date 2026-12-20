import { examAttemptIdParamsSchema, type ExamAttemptDetail } from '#shared/contract/exams'
import { parseRouterParams } from '~~/server/utils/contract'
import { defineExamAttemptHandler } from '~~/server/utils/exam-attempt-handler'
import {
  findOwnedExamAttempt,
  isExamAttemptInProgress,
  toCompletedExamAttempt,
  toExamAttemptDetail,
} from '~~/server/utils/exam-attempts'

export default defineExamAttemptHandler(async (event, { userId }): Promise<ExamAttemptDetail> => {
  const { id: attemptId } = parseRouterParams(event, examAttemptIdParamsSchema, 'Invalid attempt ID')

  const attempt = await findOwnedExamAttempt(attemptId, userId)

  // The detail reveals the keys, so it must not be readable before the attempt is finished
  if (isExamAttemptInProgress(attempt)) {
    throw createError({ statusCode: 409, statusMessage: 'Exam attempt in progress' })
  }

  return toExamAttemptDetail(toCompletedExamAttempt(attempt))
})
