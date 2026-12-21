/** Paths of the app's pages. Specs use literal paths instead, so a typo here fails them. */
export const ROUTES = {
  landing: '/',
  login: '/login',
  register: '/register',
  dashboard: '/dashboard',
  quiz: '/quiz',
  quizTake: '/quiz/take',
  mistakesTake: '/quiz/take?mode=mistakes',
  exam: '/exam',
} as const

export const toQuizResultPath = (attemptId: string): string => `/quiz/results/${attemptId}`

/** Public page of a shared quiz result. */
export const toSharedResultPath = (shareToken: string): string => `/r/${shareToken}`

export const toExamResultPath = (attemptId: string): string => `/exam/results/${attemptId}`

export const toExamTakePath = (variantSlug: string): string => `/exam/take?variant=${variantSlug}`
