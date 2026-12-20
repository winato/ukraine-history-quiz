import { describe, it, expect } from 'vitest'
import { ref } from 'vue'
import type { QuestionResponse } from '~/api/generated/model'
import { useQuizProgress } from './useQuizProgress'

const buildQuestion = (questionId: string): QuestionResponse => ({
  id: questionId,
  text: `Питання ${questionId}`,
  difficulty: 'medium',
  category: 'НМТ 2026',
  options: [{ text: 'А' }, { text: 'Б' }, { text: 'В' }, { text: 'Г' }],
})

const setup = (questionIds: ReadonlyArray<string> = ['q1', 'q2', 'q3']) =>
  useQuizProgress(ref(questionIds.map(buildQuestion)))

describe('useQuizProgress', () => {
  it('starts on the first question with nothing answered', () => {
    const progress = setup()
    expect(progress.currentQuestion.value?.id).toBe('q1')
    expect(progress.unansweredQuestionCount.value).toBe(3)
    expect(progress.hasAnsweredCurrentQuestion.value).toBe(false)
    expect(progress.hasAnsweredAllQuestions.value).toBe(false)
  })

  it('tracks selected answers', () => {
    const progress = setup()
    progress.selectAnswer('q1', 2)

    expect(progress.selectedAnswers.value).toEqual({ q1: 2 })
    expect(progress.answeredQuestionIds.value).toEqual(new Set(['q1']))
    expect(progress.hasAnsweredCurrentQuestion.value).toBe(true)
  })

  it('restores saved answers, skipping null gaps', () => {
    const progress = setup()
    progress.restoreAnswers([
      { questionId: 'q1', selectedOptionIndex: 0 },
      { questionId: 'q2', selectedOptionIndex: null },
    ])
    expect(progress.selectedAnswers.value).toEqual({ q1: 0 })
  })

  it('moves between questions without leaving the range', () => {
    const progress = setup()
    progress.goToPrevious()
    expect(progress.currentQuestionIndex.value).toBe(0)

    progress.goToQuestion(2)
    expect(progress.isLastQuestion.value).toBe(true)
    progress.goToNext()
    expect(progress.currentQuestionIndex.value).toBe(2)

    progress.goToPrevious()
    expect(progress.currentQuestionIndex.value).toBe(1)
  })

  it('jumps to the first unanswered question', () => {
    const progress = setup()
    progress.selectAnswer('q1', 0)
    progress.goToQuestion(2)

    progress.goToFirstUnanswered()
    expect(progress.currentQuestionIndex.value).toBe(1)
  })

  it('collects every issued question for submit, with null for gaps', () => {
    const progress = setup()
    progress.selectAnswer('q2', 3)
    expect(progress.toAttemptAnswers()).toEqual([
      { questionId: 'q1', selectedOptionIndex: null },
      { questionId: 'q2', selectedOptionIndex: 3 },
      { questionId: 'q3', selectedOptionIndex: null },
    ])
  })

  it('counts all answered only when there are questions', () => {
    expect(setup([]).hasAnsweredAllQuestions.value).toBe(false)

    const progress = setup(['q1'])
    progress.selectAnswer('q1', 1)
    expect(progress.hasAnsweredAllQuestions.value).toBe(true)
  })
})
