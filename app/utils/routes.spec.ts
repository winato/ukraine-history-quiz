import { describe, expect, it } from 'vitest'
import { ROUTES, toExamResultPath, toExamTakePath, toQuizResultPath } from './routes'

describe('routes', () => {
  it('lists the paths of the pages', () => {
    expect(ROUTES).toEqual({
      landing: '/',
      login: '/login',
      register: '/register',
      dashboard: '/dashboard',
      quiz: '/quiz',
      quizTake: '/quiz/take',
      mistakesTake: '/quiz/take?mode=mistakes',
      exam: '/exam',
    })
  })

  it('builds the paths with a parameter', () => {
    expect(toQuizResultPath('abc')).toBe('/quiz/results/abc')
    expect(toExamResultPath('abc')).toBe('/exam/results/abc')
    expect(toExamTakePath('nmt-2025-demo')).toBe('/exam/take?variant=nmt-2025-demo')
  })
})
