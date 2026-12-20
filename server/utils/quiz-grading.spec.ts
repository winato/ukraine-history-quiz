import { describe, expect, it } from 'vitest'
import mongoose from 'mongoose'
import { buildFakeQuestions } from '~~/tests/unit/server/fake-models'
import { gradeAnswers } from './quiz-grading'

const QUESTIONS = buildFakeQuestions(4)

describe('gradeAnswers', () => {
  it('grades every issued question in order, a missing, null or out-of-range answer as incorrect', () => {
    const gradedAnswers = gradeAnswers(QUESTIONS, [
      { questionId: QUESTIONS[3]!._id.toString(), selectedOptionIndex: 0 },
      { questionId: QUESTIONS[0]!._id.toString(), selectedOptionIndex: 0 },
      { questionId: QUESTIONS[1]!._id.toString(), selectedOptionIndex: null },
      { questionId: QUESTIONS[2]!._id.toString(), selectedOptionIndex: 9 },
      { questionId: new mongoose.Types.ObjectId().toString(), selectedOptionIndex: 0 },
    ])

    expect(gradedAnswers.map(({ selectedOptionIndex, isCorrect }) => ({ selectedOptionIndex, isCorrect }))).toEqual([
      { selectedOptionIndex: 0, isCorrect: true },
      { selectedOptionIndex: null, isCorrect: false },
      { selectedOptionIndex: 9, isCorrect: false },
      { selectedOptionIndex: 0, isCorrect: true },
    ])
    expect(gradedAnswers.map((answer) => answer.questionId)).toEqual(QUESTIONS.map((question) => question._id))
  })

  it('stores an unanswered question as null', () => {
    const [gradedAnswer] = gradeAnswers(QUESTIONS.slice(0, 1), [])
    expect(gradedAnswer).toMatchObject({ selectedOptionIndex: null, isCorrect: false })
  })
})
