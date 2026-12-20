import type mongoose from 'mongoose'
import type { QuestionDocument } from '~~/server/models/Question'
import type { AnswerRecord } from '~~/server/models/TestAttempt'

export interface QuestionRecord extends Pick<QuestionDocument, 'text' | 'options' | 'category' | 'difficulty'> {
  _id: mongoose.Types.ObjectId
}

export interface QuizAnswerInput {
  readonly questionId: string | mongoose.Types.ObjectId
  readonly selectedOptionIndex: number | null
}

/** Grades exactly the issued questions; a missing or `null` answer is incorrect. */
export const gradeAnswers = (
  questions: ReadonlyArray<QuestionRecord>,
  answers: ReadonlyArray<QuizAnswerInput>,
): Array<AnswerRecord> => {
  const selectedOptionByQuestionId = new Map(
    answers.map((answer) => [answer.questionId.toString(), answer.selectedOptionIndex]),
  )

  return questions.map((question) => {
    const selectedOptionIndex = selectedOptionByQuestionId.get(question._id.toString()) ?? null
    const isCorrect =
      selectedOptionIndex !== null && question.options[selectedOptionIndex]?.isCorrect === true
    return { questionId: question._id, selectedOptionIndex, isCorrect }
  })
}
