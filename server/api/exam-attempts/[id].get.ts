import { examAttemptIdParamsSchema, type ExamAttemptDetail } from '#shared/contract/exams'
import { apiError } from '~~/server/utils/api-errors'
import { defineAttemptHandler } from '~~/server/utils/attempt-handler'
import { parseRouterParams } from '~~/server/utils/contract'
import {
  finalizeExpiredExamAttempts,
  findOwnedExamAttempt,
  isExamAttemptInProgress,
  toCompletedExamAttempt,
  toExamAttemptDetail,
} from '~~/server/utils/exam-attempts'

export default defineAttemptHandler(async (event, { owner }): Promise<ExamAttemptDetail> => {
  const { id: attemptId } = parseRouterParams(event, examAttemptIdParamsSchema, 'Invalid attempt ID')

  const attempt = await findOwnedExamAttempt(attemptId, owner.userId)

  // The detail reveals the keys, so it must not be readable before the attempt is finished
  if (isExamAttemptInProgress(attempt)) {
    throw apiError('ATTEMPT_IN_PROGRESS', { statusMessage: 'Exam attempt in progress' })
  }

  return toExamAttemptDetail(toCompletedExamAttempt(attempt))
}, { finalize: finalizeExpiredExamAttempts })
