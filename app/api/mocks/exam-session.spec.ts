import { describe, expect, it } from 'vitest'
import { examAttemptSessionSchema } from '#shared/contract/exams'
import { buildMockExamSession } from './exam-session'

describe('buildMockExamSession', () => {
  it('builds a contract-valid attempt in the НМТ layout with a fresh one-hour deadline', () => {
    const session = buildMockExamSession('nmt-2025-demo')

    expect(examAttemptSessionSchema.safeParse(session).error?.issues).toBeUndefined()
    expect(session.variant).toEqual({ slug: 'nmt-2025-demo', title: 'НМТ 2025. Демонстраційний варіант', year: 2025 })
    expect(session.tasks.map((task) => task.number)).toEqual(Array.from({ length: 30 }, (_unused, taskIndex) => taskIndex + 1))
    expect(session.tasks.reduce((total, task) => total + task.maxPoints, 0)).toBe(54)
    expect(session.savedAnswers).toEqual([])
    expect(Date.parse(session.expiresAt) - Date.parse(session.serverNow)).toBe(3_600_000)
  })
})
