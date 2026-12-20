import { computed, ref } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import type { AttemptAnswer, QuestionResponse, SavedAnswer } from '~/api/generated/model'

export interface QuizProgress {
  readonly currentQuestionIndex: Ref<number>
  readonly selectedAnswers: Ref<Readonly<Record<string, number>>>
  readonly currentQuestion: ComputedRef<QuestionResponse | undefined>
  readonly questionIds: ComputedRef<Array<string>>
  readonly answeredQuestionIds: ComputedRef<ReadonlySet<string>>
  readonly unansweredQuestionCount: ComputedRef<number>
  readonly isLastQuestion: ComputedRef<boolean>
  readonly hasAnsweredCurrentQuestion: ComputedRef<boolean>
  readonly hasAnsweredAllQuestions: ComputedRef<boolean>
  readonly selectAnswer: (questionId: string, optionIndex: number) => void
  readonly restoreAnswers: (savedAnswers: ReadonlyArray<SavedAnswer>) => void
  readonly goToQuestion: (questionIndex: number) => void
  readonly goToPrevious: () => void
  readonly goToNext: () => void
  readonly goToFirstUnanswered: () => void
  readonly toAttemptAnswers: () => Array<AttemptAnswer>
}

const toSelectedAnswers = (savedAnswers: ReadonlyArray<SavedAnswer>): Record<string, number> =>
  savedAnswers.reduce<Record<string, number>>(
    (answersByQuestionId, { questionId, selectedOptionIndex }) =>
      selectedOptionIndex === null ? answersByQuestionId : { ...answersByQuestionId, [questionId]: selectedOptionIndex },
    {},
  )

/**
 * Client-side state of an attempt: which question is shown and which options are picked.
 * Saving and submitting stay with the caller.
 */
export const useQuizProgress = (questions: Ref<ReadonlyArray<QuestionResponse> | undefined>): QuizProgress => {
  const currentQuestionIndex = ref(0)
  const selectedAnswers = ref<Readonly<Record<string, number>>>({})

  const currentQuestion = computed(() => questions.value?.[currentQuestionIndex.value])
  const questionIds = computed((): Array<string> => questions.value?.map((question) => question.id) ?? [])

  const answeredQuestionIds = computed(
    (): ReadonlySet<string> =>
      new Set(questionIds.value.filter((questionId) => selectedAnswers.value[questionId] !== undefined)),
  )
  const unansweredQuestionCount = computed((): number => questionIds.value.length - answeredQuestionIds.value.size)

  const isLastQuestion = computed((): boolean => currentQuestionIndex.value === questionIds.value.length - 1)
  const hasAnsweredCurrentQuestion = computed(
    (): boolean => currentQuestion.value !== undefined && answeredQuestionIds.value.has(currentQuestion.value.id),
  )
  const hasAnsweredAllQuestions = computed(
    (): boolean => questionIds.value.length > 0 && unansweredQuestionCount.value === 0,
  )

  const selectAnswer = (questionId: string, optionIndex: number): void => {
    selectedAnswers.value = { ...selectedAnswers.value, [questionId]: optionIndex }
  }

  const restoreAnswers = (savedAnswers: ReadonlyArray<SavedAnswer>): void => {
    selectedAnswers.value = toSelectedAnswers(savedAnswers)
  }

  const goToQuestion = (questionIndex: number): void => {
    currentQuestionIndex.value = questionIndex
  }

  const goToPrevious = (): void => {
    if (currentQuestionIndex.value > 0) goToQuestion(currentQuestionIndex.value - 1)
  }

  const goToNext = (): void => {
    if (!isLastQuestion.value) goToQuestion(currentQuestionIndex.value + 1)
  }

  const goToFirstUnanswered = (): void => {
    const firstUnansweredQuestionIndex = questionIds.value.findIndex(
      (questionId) => !answeredQuestionIds.value.has(questionId),
    )
    if (firstUnansweredQuestionIndex !== -1) goToQuestion(firstUnansweredQuestionIndex)
  }

  // The server grades exactly the issued questions, so every one of them is sent; a gap is `null`
  const toAttemptAnswers = (): Array<AttemptAnswer> =>
    questionIds.value.map((questionId) => ({
      questionId,
      selectedOptionIndex: selectedAnswers.value[questionId] ?? null,
    }))

  return {
    currentQuestionIndex,
    selectedAnswers,
    currentQuestion,
    questionIds,
    answeredQuestionIds,
    unansweredQuestionCount,
    isLastQuestion,
    hasAnsweredCurrentQuestion,
    hasAnsweredAllQuestions,
    selectAnswer,
    restoreAnswers,
    goToQuestion,
    goToPrevious,
    goToNext,
    goToFirstUnanswered,
    toAttemptAnswers,
  }
}
