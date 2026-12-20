import { useQuery, useMutation, useQueryClient } from '@tanstack/vue-query'

export interface QuestionOption {
  text: string
}

export interface Question {
  id: string
  text: string
  options: Array<QuestionOption>
  category: string
  difficulty: string
}

export interface TestAttemptSummary {
  id: string
  score: number
  totalQuestions: number
  percentage: number
  completedAt: string
}

export interface SubmitAnswer {
  questionId: string
  selectedOptionIndex: number
}

export interface SubmitTestPayload {
  answers: Array<SubmitAnswer>
}

export interface SubmitTestResult {
  id: string
  score: number
  totalQuestions: number
  percentage: number
}

const fetchQuestions = async (): Promise<Array<Question>> => {
  const fetchResponse = await $fetch<Array<Question>>('/api/questions')
  return fetchResponse
}

const fetchTestHistory = async (): Promise<Array<TestAttemptSummary>> => {
  const fetchResponse = await $fetch<Array<TestAttemptSummary>>('/api/tests')
  return fetchResponse
}

const submitTest = async (payload: SubmitTestPayload): Promise<SubmitTestResult> => {
  const submitResponse = await $fetch<SubmitTestResult>('/api/tests', {
    method: 'POST',
    body: payload,
  })
  return submitResponse
}

const deleteTestAttempt = async (attemptId: string): Promise<void> => {
  await $fetch(`/api/tests/${attemptId}`, { method: 'DELETE' })
}

export const useQuizQuestions = () =>
  useQuery({
    queryKey: ['quiz-questions'],
    queryFn: fetchQuestions,
    // Questions are refetched each time the user starts a new quiz
    staleTime: 0,
  })

export const useTestHistory = () =>
  useQuery({
    queryKey: ['test-history'],
    queryFn: fetchTestHistory,
    staleTime: 30_000,
  })

export const useSubmitTest = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: submitTest,
    onSuccess: () => {
      // Invalidate history so it re-fetches after a new attempt is saved
      queryClient.invalidateQueries({ queryKey: ['test-history'] })
    },
  })
}

export const useDeleteTestAttempt = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: deleteTestAttempt,
    onSuccess: (_unused: void, attemptId: string) => {
      queryClient.setQueryData<Array<TestAttemptSummary>>(['test-history'], (cachedHistory) =>
        cachedHistory?.filter((attempt) => attempt.id !== attemptId),
      )
      queryClient.removeQueries({ queryKey: ['test-attempt', attemptId] })
      queryClient.invalidateQueries({ queryKey: ['test-history'] })
    },
  })
}
