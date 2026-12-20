import type mongoose from 'mongoose'
import { Question } from '~~/server/models/Question'
import { TestAttempt } from '~~/server/models/TestAttempt'

interface LatestAnswerGroup {
  _id: mongoose.Types.ObjectId
  isCorrect?: boolean
}

/**
 * Questions whose latest graded answer by the user is incorrect (`null` / unanswered included), across all
 * completed attempts, legacy ones too. Questions deleted from the DB are left out, so the count matches what
 * a mistakes attempt can issue.
 */
export const findMistakeQuestionIds = async (
  userId: mongoose.Types.ObjectId,
): Promise<Array<mongoose.Types.ObjectId>> => {
  const latestAnswers = await TestAttempt.aggregate<LatestAnswerGroup>([
    // `$ne`, not `completed`: legacy attempts have no status
    { $match: { userId, status: { $ne: 'in_progress' } } },
    // Sorting before `$unwind` keeps the `{ userId, status, completedAt, _id }` index usable; `$first` then
    // takes each question's answer from the newest attempt
    { $sort: { completedAt: -1, _id: -1 } },
    { $unwind: '$answers' },
    { $group: { _id: '$answers.questionId', isCorrect: { $first: '$answers.isCorrect' } } },
    { $match: { isCorrect: { $ne: true } } },
  ])

  if (latestAnswers.length === 0) return []

  const existingQuestions = await Question.find({ _id: { $in: latestAnswers.map((answer) => answer._id) } })
    .select(['_id'])
    .lean<Array<{ _id: mongoose.Types.ObjectId }>>()

  return existingQuestions.map((question) => question._id)
}
