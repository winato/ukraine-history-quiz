import { describe, it, expect } from 'vitest'
import mongoose from 'mongoose'
import { Question } from '../../../server/models/Question'

describe('Question model', () => {
  it('creates a valid question document', () => {
    const questionData = {
      text: 'In what year did Ukraine declare independence?',
      options: [
        { text: '1989', isCorrect: false },
        { text: '1991', isCorrect: true },
        { text: '1993', isCorrect: false },
        { text: '1995', isCorrect: false },
      ],
      category: 'Modern History',
      difficulty: 'easy' as const,
    }

    const question = new Question(questionData)

    expect(question.text).toBe(questionData.text)
    expect(question.options).toHaveLength(4)
    expect(question.difficulty).toBe('easy')
    expect(question.options.filter((opt) => opt.isCorrect)).toHaveLength(1)
  })

  it('rejects a question with no correct answer', async () => {
    const invalidQuestion = new Question({
      text: 'What is the capital of Ukraine?',
      options: [
        { text: 'Lviv', isCorrect: false },
        { text: 'Odesa', isCorrect: false },
      ],
      category: 'Geography',
      difficulty: 'easy',
    })

    const validationError = invalidQuestion.validateSync()
    expect(validationError).toBeDefined()
    expect(validationError?.errors['options']).toBeDefined()
  })

  it('rejects an invalid difficulty value', () => {
    const invalidQuestion = new Question({
      text: 'Sample question',
      options: [
        { text: 'Option A', isCorrect: true },
        { text: 'Option B', isCorrect: false },
      ],
      category: 'General',
      difficulty: 'extreme',
    })

    const validationError = invalidQuestion.validateSync()
    expect(validationError).toBeDefined()
    expect(validationError?.errors['difficulty']).toBeDefined()
  })

  it('converts ObjectId to string correctly', () => {
    const question = new Question({
      text: 'Sample question',
      options: [
        { text: 'Correct', isCorrect: true },
        { text: 'Wrong', isCorrect: false },
      ],
      category: 'General',
      difficulty: 'medium',
    })

    expect(mongoose.Types.ObjectId.isValid(question._id.toString())).toBe(true)
  })
})
